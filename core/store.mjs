import {DatabaseSync} from 'node:sqlite'
import {parentPort,workerData} from 'node:worker_threads'
import {serialize,deserialize} from 'node:v8'
import {deflateRawSync,inflateRawSync,crc32} from 'node:zlib'
import {historyReader} from './field-source.mjs'
import {archive} from './archive.mjs'
import {compressState,expandState,transferState} from './archive-codec.mjs'
import {frameBytes,readNotes,ledgerWriter} from './ledger-codec.mjs'
import {chronology} from './chronology.mjs'
import {daybook} from './daybook.mjs'
import {valleyAlbum} from './valley-album.mjs'
import {personMoment} from './epoch.mjs'
import {observe} from './observation.mjs'
import {revealed} from './divinity.mjs'
import {galleryAnswer} from './gallery-map.mjs'
import {isGallery,openGallery,mountGallery} from './gallery-session.mjs'
import {frame as snapshot} from './sim.mjs'
const session=isGallery(workerData)
const db=session?openGallery(workerData):new DatabaseSync(workerData)
const reserve=session?'AUTOINCREMENT':''
db.exec(`PRAGMA main.journal_mode=WAL;
CREATE TABLE IF NOT EXISTS worlds(id INTEGER PRIMARY KEY,title TEXT,hour INTEGER,body BLOB);
CREATE TABLE IF NOT EXISTS frames(id INTEGER PRIMARY KEY ${reserve},w INTEGER,t INTEGER,data BLOB);
CREATE INDEX IF NOT EXISTS trail ON frames(w,id);
CREATE TABLE IF NOT EXISTS terrain_history(w INTEGER,f INTEGER,data BLOB,PRIMARY KEY(w,f));
CREATE TABLE IF NOT EXISTS notes(w INTEGER,f INTEGER,seq INTEGER,t INTEGER,type TEXT,person INTEGER,tribe INTEGER,data TEXT);
CREATE INDEX IF NOT EXISTS volume ON notes(w,f);
CREATE INDEX IF NOT EXISTS craft_notes ON notes(w,f,seq) WHERE type in ('craft','era');
CREATE INDEX IF NOT EXISTS civic_notes ON notes(w,f,seq) WHERE type='civic';
CREATE TABLE IF NOT EXISTS saves(id INTEGER PRIMARY KEY ${reserve},w INTEGER,title TEXT,t INTEGER,body BLOB);
CREATE TABLE IF NOT EXISTS saved_frame(s INTEGER PRIMARY KEY,f INTEGER);
CREATE TABLE IF NOT EXISTS sealed_head(w INTEGER PRIMARY KEY,f INTEGER,checksum INTEGER);
CREATE TABLE IF NOT EXISTS advance(f INTEGER PRIMARY KEY,w INTEGER,anchor INTEGER,wait INTEGER);
CREATE INDEX IF NOT EXISTS advance_range ON advance(w,f);
CREATE TABLE IF NOT EXISTS census(w INTEGER,f INTEGER PRIMARY KEY,t INTEGER,human INTEGER,births INTEGER,deaths INTEGER,hungry INTEGER,stock REAL);
CREATE INDEX IF NOT EXISTS census_view ON census(w,f);
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,body BLOB);`)
const sql=s=>db.prepare(s)
const pack=v=>deflateRawSync(serialize(v),{level:1})
const unpack=b=>b?deserialize(expandState(b)):null
const publicView=(id,fid,data)=>deserialize(frameBytes(db,id,fid,data))
const get=k=>unpack(sql('select body from kv where k=?').get(k)?.body)
const set=(k,v)=>sql('insert or replace into main.kv values(?,?)').run(k,pack(v))
const history=archive(db)
const checkGallery=session?mountGallery(db,workerData,true):null
const ledger=ledgerWriter(db)
const journal=chronology(db)
const headByWorld=sql('select id,t from frames where w=? order by id desc limit 1')
const last=id=>headByWorld.get(id)?.id??null
// Inspecting a gallery hour must not create a multi-MB private checkpoint
// just because a chapter was closed. Its original journal already survives.
const recorded=session?sql('select 1 from original.frames where w=? and id=?'):null
const worldHour=sql('select hour from worlds where id=?')
const worldBody=sql('select body from worlds where id=?')
const priorSeal=sql('select checksum from sealed_head where w=? and f=?')
const rememberSeal=sql('insert or replace into sealed_head values(?,?,?)')
const writeSeal=sql('update main.worlds set hour=?,body=? where id=?')
// The two copies of a full checkpoint are already written atomically.
// Index their exact frame and checksum so a damaged history block can be
// restored from its verified twin, never from an earlier or later world.
const copyFull=sql('insert or replace into sealed_head select w,f,checksum from history1 where w=? and f=? and f=base')
const repairBlock=sql('insert into main.history1 values(?,?,?,?,?) on conflict(f) do update set checksum=excluded.checksum,data=excluded.data where history1.w=excluded.w and history1.base=excluded.f')
const hasBase=(id,fid)=>history.exists(id,fid)||!!priorSeal.get(id,fid)
const addSample=sql('insert into main.census values(?,?,?,?,?,?,?,?)')
const addAdvance=sql('insert into main.advance values(?,?,?,?)')
const {anchor,readAt,readBase,resetCursor}=historyReader(db,{history,repairBlock})
// Large, verified snapshots can go straight to the consumer. Rehydrating
// every individual here and then cloning them to Game used to double peak
// memory. For a journal hour we still run the full verification in readAt.
class PackedWorld{
 constructor(bytes){this.bytes=bytes}
}
// A sealed ordinary hour is a cache of the *verified* head. Legacy worlds
// may update worlds.hour even when worlds.body is still an older checkpoint;
// a timestamp alone must never certify the cached graph.
function sealLarge(id,fid,t,raw){
 const body=compressState(raw,true),checksum=crc32(raw)
 db.exec('BEGIN IMMEDIATE')
 try{
  writeSeal.run(t,body,id)
  rememberSeal.run(id,fid,checksum)
  db.exec('COMMIT')
 }catch(e){
  if(db.isTransaction)db.exec('ROLLBACK')
  throw e
 }
}
const big=w=>w?.river&&w.people.length>=700
const asWorld=w=>big(w)?new PackedWorld(serialize(w)):w
// Read-only panels share at most one reclaimable frame. A branch, a local
// write (including replacing the head) or a write on another connection
// invalidates it. Returned panels are cloned by the worker transport.
const inspection=sql('select t, total_changes() as writes, data_version as epoch from frames, pragma_data_version where w=? and id=?')
let viewed
function inspect(id,fid){
 const row=inspection.get(id,fid)
 if(!row)throw Error('没有这段历史')
 if(viewed?.id===id&&viewed.fid===fid&&viewed.writes===row.writes&&viewed.epoch===row.epoch){
  const known=viewed.state.deref()
  if(known&&known.t===row.t)return known
 }
 viewed=null
 const parent=anchor.get(id,fid)
 let w
 if(parent&&last(id)===fid&&worldHour.get(id)?.hour===row.t){
  const seal=priorSeal.get(id,fid)
  if(seal){
   // A full private checkpoint of this exact journal hour avoids replaying
   // the same interval to read a single person. A corrupt seal is optional.
   try{
    const raw=expandState(worldBody.get(id).body)
    if(crc32(raw)===seal.checksum){
     const saved=deserialize(raw)
     const visible=publicView(id,fid,sql('select data from frames where w=? and id=?').get(id,fid).data)
     // Seals are written after the public events leave the pending queue.
     if(saved.t===row.t&&JSON.stringify(snapshot({...saved,pending:visible.events}))===JSON.stringify(visible))w=saved
    }
   }catch{}
  }
 }
 w??=readAt(id,fid,parent,true)
 if(w.t!==row.t)throw Error('历史时刻与存档不一致')
 if(w.river&&w.people.length>=150)viewed={id,fid,...row,state:new WeakRef(w)}
 return w
}
const methods={
 chronology(){return journal.status()},
 latest({id}){return last(id)},
 durable({id,fid}){
  if(!fid||last(id)!==fid)throw Error('存档已经更新')
  return !anchor.get(id,fid)||!!priorSeal.get(id,fid)
 },
 daybook({id,fid,who,life,clan}){return daybook(db,id,fid,publicView,{who,life,clan})},
 album({id,fid,clan}){return valleyAlbum(db,id,fid,publicView,clan)},
 population({id}){
  const recent=sql('select * from census where f in (select max(f) from census where w=? and t%24=0 group by t order by t desc limit 56) order by f desc').all(id).reverse()
  const losses=sql('select * from (select *,lag(human) over(order by f)-human as loss from census where w=?) where loss>0 order by loss desc,f desc limit 5').all(id)
  const deaths=sql("select f, data from notes where w=? and type='death' and coalesce(json_extract(data,'$.detail.kind'),'human')='human' order by f desc,seq desc limit 10").all(id).map(r=>({...JSON.parse(r.data),fid:r.f}))
  return {recent,losses,deaths}
 },
 at({id,fid}){
  const parent=anchor.get(id,fid)
  if(parent)return asWorld(readAt(id,fid,parent,true))
  return new PackedWorld(readBase(id,fid,true))
 },
 earliest({id}){
  const first=sql('select id from frames where w=? order by id limit 1').get(id)
  if(!first)throw Error('没有找到本局开头。')
  return {fid:first.id}
 },
 frameAt({id,t}){
  const found=sql('select id from frames where w=? and t=? order by id desc limit 1').get(id,t)
  if(!found)throw Error('试行起点落在此存档之外')
  return {fid:found.id}
 },
 time({id,t,early}){
  const found=sql('select id from frames where w=? and t=? order by id '+(early?'asc':'desc')+' limit 1').get(id,t)
  if(!found)throw Error('这个时刻位于分支起点之前或尚未发生')
  return methods.replay({id,fid:found.id})
 },
 locate({id,person,life,seq,t}){
  const found=seq?sql('select f,seq,data from notes where w=? and person=? and t=? and seq=?').get(id,person,t,seq):
   sql('select id as f from frames where w=? and t=? order by id limit 1').get(id,t)
  if(!found||life&&found.data&&readNotes(db,id,[found])[0].life!==life)throw Error('本分支未保存这个时刻')
  const publicFrame=publicView(id,found.f,sql('select data from frames where w=? and id=?').get(id,found.f).data)
  if(!publicFrame.people.some(a=>a[0]===person&&(!life||a[6]===life))&&
     !readAt(id,found.f,undefined,true).people.some(a=>a.id===person&&(!life||a.life===life)))throw Error('此时不属于这次生命')
  return found.f
 },
 observe({id,fid,query,current,catalog}){
  if(current&&last(id)!==fid)throw Error('回放已经更新，请重新打开')
  if(catalog&&catalog===last(id)){
   const result=galleryAnswer(db,id,fid,query,current)
   if(result)return result
  }
  const w=inspect(id,fid)
  if(current&&(!w.offline||w.seed!==current.seed||w.t!==current.t))throw Error('回放与存档不一致，已停止接管')
  return observe(w,id,query)
 },
 moment({id,fid,person,life,current}){
  const w=inspect(id,fid)
  if(current&&(last(id)!==fid||!w.offline||w.seed!==current.seed||w.t!==current.t))throw Error('回放已经更新，请重新打开')
  if(!revealed(w,person,life))throw Error('当时尚未洞察此人的见闻')
  const moment=personMoment(w,person)
  if(life&&life!==moment.life)throw Error('这一刻不属于这次生命')
  // Decode just the selected person's recent public route, with private state
  // restored only once. Never read past the selected frame.
  const route=[]
  for(const r of sql('select id,t,data from frames where w=? and id<=? order by id desc limit 12').iterate(id,fid)){
   const a=publicView(id,r.id,r.data).people.find(p=>p[0]===person)
   if(!a){if(!route.length&&moment.dead)continue;break}
   if(a[6]!==moment.life)break
   route.push({fid:r.id,t:r.t,p:a[1],act:a[5]})
  }
  const events=readNotes(db,id,sql('select f,seq,data from notes where w=? and f>=? and f<=? and person=? order by f desc,seq desc limit 12')
   .all(id,route.at(-1)?.fid??fid,fid,person)).filter(e=>e.life===moment.life)
  return {...moment,route,events,world:id,fid}
 },
 chapterErase({id}){sql('delete from kv where k=? or k=?').run('tale:'+id,'ribbon:'+id)},
 chapterRead({id}){
  const value=get('tale:'+id)
  return value&&value.fid===last(id)?value:null
 },
 chapterWrite({id,fid,receipt,label}){
  if(!fid||fid!==last(id))throw Error('世界已经改变，不能给旧进度补写故事。')
  set('tale:'+id,{fid,receipt})
  // A tiny, stable caption for the save shelf. Never inflate the observation,
  // all of its alternative routes, or a world just to list the player's saves.
  if(label)set('ribbon:'+id,label)
 },
 init(){return {id:get('current'),dawn:session?get('dawn'):undefined,budget:get('budget'),methods:get('methods'),idle:get('idle')}},
 // Older method records have no mode. Read just the opening public frame,
 // never a private world, even for a long campaign. An absent or unreadable
 // source cannot grant permission to another world.
 publicSources({sources}){
  const first=sql('select id,data from frames where w=? order by id limit 1')
  return sources.filter(id=>{
   const row=first.get(id)
   if(!row)return false
   try{
    const s=publicView(id,row.id,row.data)
    return s.river?s.river.play==='sandbox':s.epoch!==3&&(!s.origin?.play||['sandbox','story'].includes(s.origin.play))
   }catch{return false}
  })
 },
 setting({key,value}){set(key,value)},
 list({id}){
  // Session frame IDs are always newer. Look up two indexed heads rather
  // than building a temporary sort of all public frames for the directory.
  const worlds=sql(session?`select id,title,coalesce(
   (select t from main.frames where w=worlds.id order by id desc limit 1),
   (select t from original.frames where w=worlds.id order by id desc limit 1),hour)
   as hour from worlds order by id desc`:
   'select id,title,coalesce((select t from frames where w=worlds.id order by id desc limit 1),hour) as hour from worlds order by id desc').all()
  if(!session){
   const captions=new Map(sql("select k,body from kv where k glob 'ribbon:*'").all().map(x=>[Number(x.k.slice(7)),x.body]))
   for(const v of worlds)if(captions.has(v.id)){
    try{v.ribbon=unpack(captions.get(v.id))}catch{} // optional UI note
   }
  }
  return {worlds,saves:sql('select id,title,t from saves where w=? order by id desc limit 30').all(id)}
 },
 seal({id,w,fid,bytes,large}){
   const head=headByWorld.get(id)
   if(head?.id!==fid||head.t!==w.t)throw Error('存档已经更新')
   journal.end()
   if(anchor.get(id,fid)&&!recorded?.get(id,fid)){
    if(bytes&&large)sealLarge(id,fid,w.t,bytes)
    else writeSeal.run(w.t,bytes?compressState(bytes,false):pack(w),id)
   }
 },
 preview({id,fid}){
   if(headByWorld.get(id)?.id!==fid)return
   const view=methods.replay({id,fid})
   if(!view.complete||!view.river||!view.atlas)return
   ledger.reset()
   resetCursor()
   journal.reset()
   set('current',id)
   return view
 },
 load({id}){
   ledger.reset()
   resetCursor()
   journal.reset()
   const clock=worldHour.get(id)
   if(!clock)throw Error('存档不存在')
   const head=headByWorld.get(id),fid=head?.id,parent=fid&&anchor.get(id,fid)
   if(fid&&!parent&&hasBase(id,fid)){
    const raw=readBase(id,fid,true)
    set('current',id)
    return new PackedWorld(raw)
   }
   // When the journal is ahead we already know the old body is obsolete.
   // Rehydrate exactly one anchor, verify the target, then reuse its bytes
   // for both the durable seal and transfer to the running simulation.
   if(!parent||clock.hour===head.t){
    const {body}=worldBody.get(id)
    const sealed=parent&&priorSeal.get(id,fid)
    if(sealed){
     let raw
     // A bad optional cache must not hide an intact, verifiable journal.
     if(body)try{raw=expandState(body)}catch{}
     if(raw&&crc32(raw)===sealed.checksum){
      set('current',id)
      return new PackedWorld(raw)
     }
     // Discard a stale seal and rebuild only from the verified journal.
    }else{
     if(!body)throw Error('存档不存在')
     const raw=expandState(body),w=deserialize(raw)
     if(!parent||w.t===head.t){
      set('current',id)
      return big(w)?new PackedWorld(raw):w
     }
    }
   }
   const current=readAt(id,fid,parent)
   if(big(current)){
    const raw=serialize(current)
    if(!recorded?.get(id,fid))sealLarge(id,fid,current.t,raw)
    set('current',id);return new PackedWorld(raw)
   }
   set('current',id);return current},
 restore({id,snap}){
   const row=sql('select a.body,a.t,b.f from saves a left join saved_frame b on a.id=b.s where a.w=? and a.id=?').get(id,snap)
   const w=row?.f?readAt(id,row.f):unpack(row?.body)
   if(!w||w.t!==row.t)throw Error('未找到对应时刻的快照')
   return asWorld(w)
 },
 commit({id,w,bytes,frame,publicBytes,before,label,methods,advance,wait,atlas,large,defer,packHours,previous,sameHour}){
  const a0=performance.now()
  // A large population can shrink below the live-frame transfer threshold.
  // Continue certifying checkpoints while the roster still contains its dead.
  // A small town can pack ordinary frames before it needs a background
  // scribe. Leave worlds.hour on the real checkpoint, not a stale body.
  const compact=!!(advance&&!session&&(packHours||defer))
  const proof=publicBytes||(compact||defer&&advance?serialize(frame):null)
  const data=proof?compressState(proof,!!publicBytes):pack(frame)
  const raw=advance?null:(bytes?Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength):serialize(w)),state=advance?null:compressState(raw,large)
  const packed=performance.now()
  const prior=advance?last(id):0
  const base=advance?(anchor.get(id,prior)?.anchor||prior):0
  if(advance&&(!history.exists(id,base)||before||methods))throw Error('找不到演化起点')
  db.exec('BEGIN IMMEDIATE')
  try{
   if(!id){
    id=sql('insert into main.worlds(title,hour,body) values(?,?,?)').run(w.title,w.t,state).lastInsertRowid
    set('current',id)
   }else if(advance){
    // The indexed frame head is the transaction's exact clock. Touching the
    // checkpoint row for a timestamp alone copies its multi-MB SQLite blob.
    if(!proof)sql('update main.worlds set hour=? where id=?').run(frame.t,id)
   }else sql('update main.worlds set title=?,hour=?,body=? where id=?').run(w.title,w.t,state,id)
   if(methods)set('methods',methods)
   if(previous){
    const head=headByWorld.get(id)
    if(!head||head.id!==previous||head.t!==frame.t-(sameHour?0:1)||!history.exists(id,previous)&&!anchor.get(id,previous))throw Error('找不到操作前的存档')
    const s=sql('insert into main.saves(w,title,t,body) values(?,?,?,NULL)').run(id,label,head.t)
    sql('insert into main.saved_frame values(?,?)').run(s.lastInsertRowid,previous)
   }
   if(before)sql('insert into main.saves(w,title,t,body) values(?,?,?,?)').run(id,label,before.t,pack(before))
   const fid=sql('insert into main.frames(w,t,data) values(?,?,?)').run(id,frame.t,data).lastInsertRowid
   if(atlas)sql('insert into main.terrain_history values(?,?,?)').run(id,fid,deflateRawSync(Buffer.from(atlas,'base64'),{level:1}))
   if(advance)addAdvance.run(fid,id,base,Number(!!wait))
   const publish=advance?null:history.write(id,fid,raw,state)
   if(large&&!advance)copyFull.run(id,fid)
   const c=frame.population
   if(c&&(frame.t%24===0||frame.events.some(e=>e.type==='death'||e.type==='impact')))addSample.run(id,fid,frame.t,c.human,c.births,c.deaths,c.hungry,c.stock)
   ledger.notes(id,fid,frame.events,compact)
   ledger.append(id,fid,frame.t,compact?proof:null,data)
   const written=performance.now()
   db.exec('COMMIT')
   publish?.()
   if(defer&&advance&&proof)journal.append({id,base,t:frame.t,fid,wait,publicBytes:proof})
   else journal.end()
   return {id,fid,diary:journal.status(),compress:packed-a0,write:written-packed,flush:performance.now()-written}
  }catch(e){ledger.reset();db.exec('ROLLBACK');throw e}
 },
 learning({id}){
  const filter="(type='trade' and json_extract(data,'$.detail.peer') is not null) or type in ('inherit','adapt','policy','share','lesson','skill','invent','discovery','outcome','practice','reflection','intention')"
  return readNotes(db,id,sql('select f,seq,data from notes where w=? and ('+filter+') order by f desc,seq desc limit 36').all(id))
 },
 civic({id,mission=0,before=Number.MAX_SAFE_INTEGER,seq=0,major=false}){
  const filter=mission?"json_extract(data,'$.detail.mission')=?":major?"json_extract(data,'$.detail.kind') in ('立族','贸易','结盟','掠夺','开战','议和','投降','赔偿','安置','援军','违约','离散','停战信','授徒','成村','建城','衰退','立约','建国','调粮','推举','入盟','交接','退出盟约','解体','赈济','失约')":'1'
  return sql("select f,data from notes where w=? and type='civic' and (f<? or (f=? and seq<?)) and "+filter+" order by f desc,seq desc limit 40")
   .all(id,before,before,seq,...(mission?[mission]:[])).map(r=>({...JSON.parse(r.data),fid:r.f}))
 },
 craft({id,design=0,person=0,all=false,before=Number.MAX_SAFE_INTEGER,seq=0}){
  const filter=design?"json_extract(data,'$.detail.design')=?":person?'person=?':all?'1':"(type='era' or json_extract(data,'$.first')=1 or json_extract(data,'$.detail.kind') in ('loss','return','heir'))"
  return sql("select f,data from notes where w=? and type in ('craft','era') and (f<? or (f=? and seq<?)) and "+filter+" order by f desc,seq desc limit 36")
   .all(id,before,before,seq,...(design||person?[design||person]:[])).map(r=>({...JSON.parse(r.data),fid:r.f}))
 },
 growth({id,person,before=Number.MAX_SAFE_INTEGER,seq=0}){
  return readNotes(db,id,sql("select f,seq,data from notes where w=? and person=? and ((type='trade' and json_extract(data,'$.detail.peer') is not null) or type in ('adapt','policy','practice','intention','reflection','revive','death','outcome','share','family')) and (f<? or (f=? and seq<?)) order by f desc,seq desc limit 30")
   .all(id,person,before,before,seq))
 },
 notes({id,person=0,tribe=0,before=Number.MAX_SAFE_INTEGER,seq=0}){
  const filter=person?'person=?':tribe?'tribe=?':"(type in ('age','victory','works','constitution','goal','apostle','ritual','grace','ice','succession','testimony','era','law','opening','lesson','story','impact','omen','discovery','study','invent','death','tribe','build','feud','policy','chapter','rule','firework','ruin','terrain','observation','error','farm','flock','harvest','delivery') or (type='civic' and json_extract(data,'$.detail.kind') in ('贸易','开战','结盟','掠夺','议和','投降','安置','赔偿','建城','建国','调粮','推举','立约','交接','解体')))"
  return readNotes(db,id,sql('select f,seq,data from notes where w=? and (f<? or (f=? and seq<?)) and '+filter+' order by f desc,seq desc limit 100').all(id,before,before,seq,...(person||tribe?[person||tribe]:[])))
 },
 replay({id,fid,dir=0}){
  const row=sql('select id,data from frames where w=? and id'+(dir<0?'<? order by id desc':dir>0?'>? order by id':'=?')+' limit 1').get(id,fid)
  if(!row)throw Error('已到这段记录的边界')
  const s=publicView(id,row.id,row.data)
  if(s.river){
   const entry=sql('select data from terrain_history where w=? and f<=? order by f desc limit 1').get(id,row.id)
   if(entry)s.atlas=inflateRawSync(entry.data).toString('base64')
  }
  return {...s,fid:row.id,complete:history.exists(id,row.id)||!!anchor.get(id,row.id)}
 }
}
parentPort.on('message',({i,op,arg})=>{
 try{
  checkGallery?.()
  const data=methods[op](arg)
  if(data instanceof PackedWorld){
   const bytes=transferState(data.bytes)
   parentPort.postMessage({i,bytes},[bytes.buffer])
  }else parentPort.postMessage({i,data})
 }
 catch(e){parentPort.postMessage({i,error:e.message})}
})
