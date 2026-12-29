import {DatabaseSync} from 'node:sqlite'
import {deserialize} from 'node:v8'
import {crc32} from 'node:zlib'
import {archiveReader} from './archive.mjs'
import {expandState} from './archive-codec.mjs'
import {frameBytes} from './ledger-codec.mjs'
import {prepareRoster} from './roster.mjs'
import {isGallery,openGallery,mountGallery} from './gallery-session.mjs'
import {step,frame as snapshot} from './sim.mjs'

// The store keeps its short-lived inspection cursor and can repair a broken
// checkpoint. A comparison has neither privilege nor a persistent connection.
export function historyReader(db,{history=archiveReader(db),repairBlock,release}={}){
 const anchor=db.prepare('select anchor from advance where w=? and f=?')
 const advances=db.prepare('select a.f,a.wait,r.t,a.anchor from advance a join frames r on r.id=a.f and r.w=a.w where a.w=? and a.f>? and a.f<=? order by a.f')
 const publicAt=db.prepare('select data from frames where w=? and id=?')
 const matchingSeal=db.prepare('select s.checksum,w.body from sealed_head s join worlds w on w.id=s.w join frames f on f.w=s.w and f.id=s.f and f.t=w.hour where s.w=? and s.f=?')
 const version=db.prepare('PRAGMA data_version')
 let cursor

 function readBase(id,fid,raw=false){
  try{return history.read(id,fid,raw)}
  catch(e){
   const twin=matchingSeal.get(id,fid)
   if(!twin?.body)throw e
   let bytes
   try{bytes=expandState(twin.body)}catch{throw e}
   if(crc32(bytes)!==twin.checksum)throw e
   // Only the store may restore this exact frame. Never repair a foreign
   // frame or chained delta. A read-only worker can use a verified twin.
   if(repairBlock&&repairBlock.run(fid,id,fid,twin.checksum,twin.body).changes!==1)throw e
   return raw?bytes:deserialize(bytes)
  }
 }
 function openBase(id,fid){
  if(!release)return readBase(id,fid)
  const bytes=readBase(id,fid,true)
  release()
  return deserialize(bytes)
 }
 function readAt(id,fid,head=anchor.get(id,fid),inspect=false){
  if(!head)return openBase(id,fid)
  const epoch=inspect&&version.get().data_version
  const prior=inspect&&cursor?.id===id&&cursor.base===head.anchor&&cursor.epoch===epoch&&cursor.fid<=fid?cursor:null
  const known=prior?.world.deref()
  if(known&&prior.fid===fid)return known
  // Do not expose a partially stepped cursor after a failed verification.
  if(inspect)cursor=null
  const from=known?prior.fid:head.anchor
  // A background scribe may retarget advance rows during a comparison.
  // Copy only their instructions and the terminal public proof in the same
  // snapshot as the base, then release the WAL reader before any simulation.
  const rows=release?advances.all(id,from,fid):null
  // A group can share storage with earlier frames. Resolve its exact bytes
  // inside the same read transaction, before the comparison worker detaches.
  const proof=release?frameBytes(db,id,fid,publicAt.get(id,fid).data):null
  const w=known||prepareRoster(openBase(id,head.anchor))
  let end
  for(const row of rows||advances.iterate(id,from,fid)){
   if(w.t+1!==row.t||row.anchor!==head.anchor)throw Error('缺失演化记录')
   step(w,!!row.wait)
   if(row.f===fid){
    const saved=deserialize(proof||frameBytes(db,id,fid,publicAt.get(id,fid).data))
    if(JSON.stringify(snapshot(w))!==JSON.stringify(saved))throw Error('历史推演与记录不同，请从完整快照继续')
   }
   w.pending=[]
   end=row.f
  }
  if(end!==fid)throw Error('没有可复核的历史记录')
  if(inspect&&w?.river&&w.people.length>=700)cursor={id,fid,base:head.anchor,epoch,world:new WeakRef(w)}
  return w
 }
 return {anchor,readAt,readBase,resetCursor(){cursor=null}}
}

// Called synchronously *inside* a comparison worker. Only primitive frame
// coordinates cross the worker boundary. Never select a newer frame by time.
export function readField({path,id,fid,t,seed,gen}){
 const session=isGallery(path)
 if((!session&&(typeof path!=='string'||!path||path===':memory:'))||![id,fid].every(x=>Number.isSafeInteger(x)&&x>0))
  throw Error('缺少可读取的存档或历史帧')
 const db=session?openGallery(path,true):new DatabaseSync(path,{readOnly:true,timeout:1000})
 let closed=false
 try{
  if(session)mountGallery(db,path)
  db.exec('PRAGMA query_only=ON; BEGIN')
  // A LEFT JOIN over a union view can spool every historical blob to temp.
  // Bound the lookups to one primary key before touching the archive.
  const row=db.prepare(session?`select f.t,(select w from advance a where a.f=f.id) as journal,
   (select anchor from advance a where a.f=f.id) as anchor,
   (select w from history1 h where h.f=f.id) as owner
   from frames f join worlds w on w.id=f.w where f.w=? and f.id=?`:
   `select f.t,a.w as journal,a.anchor,h.w as owner
   from frames f join worlds w on w.id=f.w
   left join advance a on a.f=f.id left join history1 h on h.f=f.id
   where f.w=? and f.id=?`).get(id,fid)
  if(!row||t!==undefined&&row.t!==t||row.owner!=null&&row.owner!==id)
   throw Error('存档与请求的历史帧不一致')
  let head,publicBytes
  if(row.journal!=null){
   // A command may have appended another full frame in the very same
   // hour. Crossing it would silently omit a private policy or other edit.
   const base=db.prepare(session?`select f.id from frames f where f.w=? and f.id<? and not exists
    (select 1 from advance a where a.w=f.w and a.f=f.id) order by f.id desc limit 1`:
    `select f.id from frames f left join advance a on a.w=f.w and a.f=f.id
    where f.w=? and f.id<? and a.f is null order by f.id desc limit 1`).get(id,fid)
   if(row.journal!==id||row.owner!=null||!base||base.id!==row.anchor)
    throw Error('历史帧的演化起点不一致')
   head={anchor:row.anchor}
  }else publicBytes=frameBytes(db,id,fid,db.prepare('select data from frames where w=? and id=?').get(id,fid).data)
  const release=()=>{db.exec('COMMIT');db.close();closed=true}
  const w=historyReader(db,{release}).readAt(id,fid,head??null)
  if(w?.t!==row.t||seed!==undefined&&seed!==w.seed||gen!==undefined&&gen!==w.gen)
   throw Error('存档与请求的世界状态不一致')
  if(publicBytes){
   // A full commit has consumed pending events. Its public clock and world
   // must still match the independently CRC-checked private checkpoint.
   const view=deserialize(publicBytes)
   if(view.t!==w.t||view.seed!==w.seed)throw Error('历史帧的地图与存档不一致')
  }
  return prepareRoster(w)
 }finally{
  if(!closed)db.close()
 }
}
