// The frame and its replay instruction are durable before a background
// checkpoint is requested. A lagging or failed replica loses no actions:
// stop using it, write a synchronous full state, and retain the old journal.
import {Worker,isMarkedAsUntransferable} from 'node:worker_threads'
import {anchorInstaller} from './anchor-codec.mjs'
export function chronology(db){
 const anchor=db.prepare('select anchor from advance where w=? and f=?')
 const head=db.prepare('select id from frames where w=? order by id desc limit 1')
 // When the current seal is a full checkpoint, seed the replica from
 // the same verified history block used to open the game. A separate
 // ordinary-hour seal has no such block and supplies its own body.
 const body=db.prepare(`select w.hour,coalesce((
  select h.data from sealed_head s join history1 h on h.w=s.w and h.f=s.f and h.base=h.f
  where s.w=w.id and s.f=? and h.checksum=s.checksum
 ),w.body) as body from worlds w where w.id=?`)
 const remember=db.prepare('insert or replace into sealed_head values(?,?,?)')
 const install=db.prepare('insert into main.history1 values(?,?,?,?,?)')
 const current=db.prepare('update main.worlds set hour=?,body=? where id=? and hour<=?')
 const retarget=db.prepare('update main.advance set anchor=? where w=? and anchor=? and f>?')
 const release=db.prepare('delete from main.advance where w=? and f=?')
 const compactor=anchorInstaller(db)
 let compacted=0,savedBytes=0,compactError=''
 let open=null,stopped='',count=0,lastMs=0,lastBytes=0,rejected=0
 function end(){
  const old=open
  open=null
  if(old)old.worker.terminate().catch(()=>{})
 }
 function fail(reason){
  end()
  stopped=String(reason).slice(0,180)
  rejected++
 }
 function checkpoint(stream,m){
  if(stream!==open)return
  if(m.error)return fail(m.error)
  const {id}=stream
  if(!m.block||m.t<=stream.from||m.t>stream.hour||anchor.get(id,m.fid)?.anchor!==stream.base||
    anchor.get(id,head.get(id)?.id)?.anchor!==stream.base)return fail('锚点已改变')
  try{
   db.exec('BEGIN IMMEDIATE')
   install.run(m.fid,id,m.fid,m.checksum,m.block)
   release.run(id,m.fid)
   retarget.run(m.fid,id,stream.base,m.fid)
   let saved=0
   if(current.run(m.t,m.block,id,m.t).changes){
    remember.run(id,m.fid,m.checksum)
    saved=compactor.install(stream,m.fid,m.prior)
   }
   db.exec('COMMIT')
   if(saved){compacted++;savedBytes+=saved}
   if(m.compactError)compactError=m.compactError
   stream.from=m.t;stream.base=m.fid;count++;lastMs=m.ms;lastBytes=m.raw
  }catch(e){
   if(db.isTransaction)db.exec('ROLLBACK')
   fail(e.message)
  }
 }
 function append({id,base,t,fid,wait,publicBytes}){
  if(stopped)return
  try{
   let first
   if(!open){
    const prev=body.get(base,id)
    if(prev?.hour!==t-1||!prev.body)return fail('从未封存的历史接续，恢复定期同步快照')
    first=prev.body
    const worker=new Worker(new URL('scribe.mjs',import.meta.url),{workerData:id})
    const stream=open={worker,id,base,from:t-1,hour:t-1,epoch:compactor.epoch()}
    worker.on('error',e=>{if(stream===open)fail(e.message)})
    worker.on('exit',()=>{if(stream===open)fail('快照线程已离开')})
    worker.on('message',m=>checkpoint(stream,m))
   }
   if(open.id!==id||open.hour!==t-1||base!==open.base)return fail('时间线发生变化')
   open.hour=t
   const proof=t%96===0?publicBytes:null
   const transfer=[]
   // Both inputs have already been committed. Hand off the isolated
   // buffers without cloning an entire multi-MB save into the replica.
   for(const b of [first,proof])if(b&&b.byteOffset===0&&b.byteLength===b.buffer.byteLength&&
     !isMarkedAsUntransferable(b.buffer))transfer.push(b.buffer)
   open.worker.postMessage({first,t,wait:!!wait,fid,proof},transfer)
  }catch(e){fail(e.message)}
 }
 function status(){
  return {writing:!!open,checkpoints:count,lag:open?open.hour-open.from:null,from:open?.from,
   lastMs,lastBytes,rejected,stopped,compacted,savedBytes,compactError,resync:!open||open.hour-open.from>=240}
 }
 return {end,append,status,reset(){end();stopped=''}}
}
