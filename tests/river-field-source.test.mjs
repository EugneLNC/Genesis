import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
import {existsSync,mkdirSync,mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {deserialize,serialize} from 'node:v8'
import {compressState,expandState} from '../core/archive-codec.mjs'
import {readField} from '../core/field-source.mjs'
import {base,game,world,print} from './river-archive-offline.mjs'
import {openWorld} from '../core/rivers.mjs'

function file(){
 mkdirSync(base,{recursive:true})
 return join(mkdtempSync(join(base,'field-')),'test.sqlite')
}
const pin=(path,g)=>({path,id:g.id,fid:g.fid,t:g.w.t,seed:g.w.seed,gen:g.w.gen})

test('只读入口不会初始化空库，不接管内存库或回退到当前世界',()=>{
 const path=file()
 assert.throws(()=>readField({path,id:1,fid:1}))
 assert.equal(existsSync(path),false)
 assert.throws(()=>readField({path:':memory:',id:1,fid:1}),/存档/)
 assert.throws(()=>readField({path,id:1,fid:0}),/存档/)
})

test('同小时连续改动与旧链式增量能逐帧读取，错误的世界、时钟、种子、世代全部拒绝',async()=>{
 const path=file(),g=game(path)
 try{
  await g.commit(openWorld({map:'valley',offline:true,n:25}),null,'',true)
  const frames=[]
  for(let i=0;i<3;i++){
   const w=structuredClone(g.w)
   w.privateNote='同一帧面貌下的私有状态 '+i
   await g.commit(w)
   frames.push(pin(path,g))
  }
  await g.tick(false)
  const journal=pin(path,g),saved=structuredClone(g.w)
  assert.equal(g.recordTimings.advance,true)
  await g.commit(openWorld({map:'valley',offline:true,n:25}),null,'',true)
  const second=pin(path,g)
  const db=new DatabaseSync(path)
  try{
   const current=()=>db.prepare("select body from kv where k='current'").get().body
   const key=current(),version=()=>db.prepare('pragma data_version').get().data_version,before=version()
   assert.ok(db.prepare('select count(*) as n from history1 where base<>f').get().n)
   for(const [i,ref] of frames.entries())assert.equal(readField(ref).privateNote,'同一帧面貌下的私有状态 '+i)
   assert.deepEqual(readField(journal),saved)
   const {id,fid,t}=journal
   assert.deepEqual(readField({path,id,fid,t}),saved)
   for(const wrong of [{id:second.id},{fid:second.fid},{t:t+1},{seed:journal.seed+1},{gen:journal.gen+1},{fid:second.fid+1}])
    assert.throws(()=>readField({...journal,...wrong}),/不一致/)
   assert.equal(version(),before)
   assert.deepEqual(current(),key)
   // The older anchor has the same public clock and visible state. Crossing
   // it would nevertheless erase a real private edit.
   db.prepare('update advance set anchor=? where f=?').run(frames[0].fid,fid)
   assert.throws(()=>readField(journal),/演化起点/)
   db.prepare('update advance set anchor=? where f=?').run(frames[2].fid,fid)
   const view=deserialize(expandState(db.prepare('select data from frames where id=?').get(fid).data))
   view.title='不属于此时的记录'
   db.prepare('update frames set data=? where id=?').run(compressState(serialize(view),false),fid)
   assert.throws(()=>readField(journal),/历史推演与记录不同/)
  }finally{db.close()}
 }finally{await g.worker.terminate()}
})

test('WAL 写入中由独立 worker 锁定旧 fid，后续提交、同小时编辑和最新帧不影响复盘',async()=>{
 const path=file(),g=game(path)
 g.synchronous=true
 const reader=new Worker(new URL('./river-field-reader.mjs',import.meta.url))
 try{
  const [ready]=await once(reader,'message')
  assert.equal(ready.ready,true)
  const w=world(27,10);w.privateNote='原始城'
  await g.commit(w,null,'',true)
  for(let i=0;i<5;i++)await g.tick(false)
  assert.equal(g.recordTimings.advance,true)
  const ref=pin(path,g),[t,crc]=print(g.w)
  const answer={t,crc,note:'原始城'}
  async function load(whileReading){
   const start=once(reader,'message')
   reader.postMessage(ref)
   assert.equal((await start)[0].started,true)
   const done=once(reader,'message')
   await whileReading?.()
   assert.deepEqual((await done)[0],answer)
  }
  const db=new DatabaseSync(path)
  try{
   assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode,'wal')
   db.exec('BEGIN IMMEDIATE')
   db.prepare('update frames set t=t+12 where id=?').run(ref.fid)
   await load()
   db.exec('ROLLBACK')
  }finally{db.close()}
  await load(async()=>{
   const edit=structuredClone(g.w)
   edit.privateNote='另一版'
   await g.commit(edit)
   await g.tick(false)
   assert.ok(g.fid>ref.fid&&g.w.t>ref.t)
  })
  await load()
  assert.equal(readField(pin(path,g)).privateNote,'另一版')
  assert.deepEqual(print(await g.db('at',{fid:ref.fid})),[t,crc])
 }finally{await reader.terminate();await g.worker.terminate()}
})

test('历史块损坏可借用精确封存副本，但只读线程不修库，两个副本不合格则停止',async()=>{
 const path=file(),g=game(path)
 try{
  await g.commit(world(26),null,'',true)
  const ref=pin(path,g),expected=print(g.w)
  const db=new DatabaseSync(path)
  try{
   const broken=Buffer.from('坏块')
   db.prepare('update history1 set data=? where f=?').run(broken,ref.fid)
   const check=()=>Buffer.from(db.prepare('select data from history1 where f=?').get(ref.fid).data)
   assert.deepEqual(print(readField(ref)),expected)
   assert.deepEqual(check(),broken)
   db.prepare('update sealed_head set checksum=checksum+1 where w=?').run(ref.id)
   assert.throws(()=>readField(ref),/历史状态校验失败/)
   assert.deepEqual(check(),broken)
   db.prepare('update sealed_head set checksum=checksum-1 where w=?').run(ref.id)
   assert.deepEqual(print(await g.db('at',{fid:ref.fid})),expected)
   assert.notDeepEqual(check(),broken)
  }finally{db.close()}
 }finally{await g.worker.terminate()}
})
