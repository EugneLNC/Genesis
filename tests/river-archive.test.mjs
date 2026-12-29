import test from 'node:test'
import assert from 'node:assert/strict'
import {serialize,deserialize} from 'node:v8'
import * as codec from 'node:zlib'
const {deflateRawSync,zstdCompressSync,constants:z}=codec
import {spawnSync} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync,mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {expandState,compressState} from '../core/archive-codec.mjs'
import {frame,step} from '../core/sim.mjs'
import {base,game,world,print} from './river-archive-offline.mjs'

test('legacy DEFLATE, GRV1, tiny and multi-MiB frames remain byte exact',()=>{
 const inputs=[Buffer.from('a'),Buffer.alloc(2100000,44),serialize(Array.from({length:22000},(_,i)=>[i%5,i*i,'江岸 '+i]))]
 for(const bytes of inputs){
  assert.deepEqual(expandState(deflateRawSync(bytes)),bytes)
  if(zstdCompressSync){
   const legacy=Buffer.concat([Buffer.from('GRV1'),zstdCompressSync(bytes,{params:{[z.ZSTD_c_compressionLevel]:1}})])
   assert.deepEqual(expandState(legacy),bytes)
  }
  for(const large of [false,true])assert.deepEqual(expandState(compressState(bytes,large)),bytes)
 }
})
test('under 220 still alive, a long roster still certifies the exact 96th hour; all intermediate hours replay',async()=>{
 const g=game()
 try{
  const w=world(25,93)
  assert.ok(frame(w).people.length<220&&w.people.length>=700)
  await g.commit(w,null,'',true)
  const expected=[]
  for(let i=0;i<4;i++){
   await g.tick(false)
   expected.push([g.fid,print(g.w)])
   assert.ok(g.diary.writing)
  }
  let status
  const until=Date.now()+30000
  do{
   status=await g.db('chronology')
   if(status.checkpoints>0||status.rejected)break
   await delay(30)
  }while(Date.now()<until)
  assert.equal(status.rejected,0,status.stopped)
  assert.equal(status.checkpoints,1)
  assert.equal(status.from,96)
  for(const [fid,body]of expected){
   assert.deepEqual(print(await g.db('at',{fid})),body)
   assert.equal((await g.db('replay',{fid})).t,body[0])
  }
  const snapshot=print(g.w)
  await g.checkpoint()
  assert.deepEqual(print(await g.db('load')),snapshot)
  await assert.rejects(g.db('seal',{w:g.w,fid:g.fid-1}),/已经更新/)
  const next=structuredClone(g.w)
  next.title='隔离测试分支'
  await g.commit(next,g.w,'改名前')
  const row=(await g.db('list')).saves[0]
  assert.equal(row.title,'改名前')
  assert.deepEqual(print(await g.db('restore',{snap:row.id})),snapshot)
  assert.deepEqual(print(await g.db('load')),print(g.w))
 }finally{await g.worker.terminate()}
})
test('abrupt process exit, stale clock, cache validation, direct restore and the next hour keep full state',async()=>{
 mkdirSync(base,{recursive:true})
 const dir=mkdtempSync(join(base,'power-'))
 const result=spawnSync(process.execPath,['--disable-warning=ExperimentalWarning',fileURLToPath(new URL('./river-archive-offline.mjs',import.meta.url)),dir],{encoding:'utf8',windowsHide:true})
 assert.equal(result.status,0,result.stderr)
 const file=join(dir,'sim.sqlite')
 const saved=JSON.parse(readFileSync(join(dir,'expected.json'),'utf8'))
 const {id,fid,expected}=saved.at(-1)
 let db=new DatabaseSync(file)
 assert.equal(db.prepare('PRAGMA quick_check').get().quick_check,'ok')
 assert.equal(db.prepare('select count(*) as n from advance').get().n,3)
 assert.equal(db.prepare('select count(*) as n from sealed_head where f=?').get(fid).n,0)
 // A previous release could write a current hour alongside an older body.
 db.prepare('update worlds set hour=? where id=?').run(expected[0],id)
 db.close()
 let g=game(file)
 try{
  g.id=id
  const restored=await g.db('load')
  assert.deepEqual(print(restored),expected)
  for(const row of saved)assert.deepEqual(print(await g.db('at',{fid:row.fid})),row.expected)
  assert.equal(await g.db('latest'),fid)
 }finally{await g.worker.terminate()}
 db=new DatabaseSync(file)
 assert.equal(db.prepare('select f from sealed_head where w=?').get(id).f,fid)
 db.prepare('update sealed_head set checksum=checksum+1 where w=?').run(id)
 db.prepare('update worlds set body=? where id=?').run(Buffer.from('bad seal'),id)
 db.close()
 g=game(file)
 try{
  g.id=id
  const a=await g.db('load'),b=await g.db('load')
  assert.deepEqual(print(a),expected)
  assert.deepEqual(print(b),expected)
  step(a);a.pending=[]
  step(b);b.pending=[]
  assert.deepEqual(print(a),print(b))
 }finally{await g.worker.terminate()}
 db=new DatabaseSync(file)
 // An invalid journal reference cannot hide behind a stale cached clock.
 const {anchor}=db.prepare('select anchor from advance where w=? and f=?').get(id,saved[1].fid)
 db.prepare('update advance set anchor=? where w=? and f=?').run(fid+500,id,saved[1].fid)
 db.close()
 g=game(file)
 try{await assert.rejects(g.db('at',{id,fid}),/缺失演化记录/)}
 finally{
  await g.worker.terminate()
  db=new DatabaseSync(file)
  db.prepare('update advance set anchor=? where w=? and f=?').run(anchor,id,saved[1].fid)
  db.close()
 }
})

async function certified(g,count=1){
 const until=Date.now()+45000
 let status
 do{
  status=await g.db('chronology')
  if(status.checkpoints>=count||status.rejected)break
  await delay(30)
 }while(Date.now()<until)
 assert.equal(status.rejected,0,status.stopped)
 assert.equal(status.checkpoints,count)
 return status
}
test('redundant background block, independent prior anchor, interrupted checkpoint and isolated same-hour forks',async()=>{
 mkdirSync(base,{recursive:true})
 const file=join(mkdtempSync(join(base,'anchor-')),'sim.sqlite')
 const w=world(25,93)
 let before
 let id,fid,past,expected,early
 let g=game(file)
 try{
  await g.commit(w,null,'',true)
  before=print(g.w)
  id=g.id
  for(let t=94;t<=96;t++){
   await g.tick(false)
   if(t===95){past=g.fid;early=print(g.w)}
  }
  fid=g.fid
  expected=print(g.w)
  assert.equal((await certified(g)).from,96)
  assert.equal((await g.db('list')).worlds[0].hour,96)
 }finally{await g.worker.terminate()} // no explicit seal
 let db=new DatabaseSync(file)
 const clock=db.prepare('select hour,body from worlds where id=?').get(id)
 assert.equal(clock.hour,96)
 assert.deepEqual(print(deserialize(expandState(clock.body))),expected)
 const journal=db.prepare('select * from sealed_head where f=? and w=?').get(fid,id)
 const anchor=db.prepare('select * from history1 where f=? and w=?').get(fid,id)
 assert.equal(journal.checksum,anchor.checksum)
 assert.equal(journal.f,fid)
 assert.equal(db.prepare('select count(*) n from history1 where w=?').get(id).n,2)
 db.prepare('update history1 set data=? where w=? and f=?').run(Buffer.from('unreadable'),id,fid)
 db.prepare('update worlds set body=? where id=?').run(Buffer.from('bad mirror'),id)
 db.close()
 g=game(file)
 try{await assert.rejects(g.db('load',{id}),/校验失败/)}
 finally{
  await g.worker.terminate()
  db=new DatabaseSync(file)
  db.prepare('update worlds set body=? where id=?').run(clock.body,id)
  db.close()
 }
 g=game(file)
 try{
  // Exercise the real reopen path. It also asks the store to confirm
  // the exact seal before the first ordinary hour can reuse a replica.
  await g.command({op:'open',id})
  assert.equal(g.fid,fid)
  assert.equal(g.sealedFid,fid)
  assert.deepEqual(print(g.w),expected)
  assert.deepEqual(print(await g.db('at',{fid:fid-3})),before)
  assert.deepEqual(print(await g.db('at',{fid})),expected)
  assert.deepEqual(print(await g.db('at',{fid:past})),early)
  await g.tick(false)
  assert.equal(g.diary.writing,true)
  assert.deepEqual(print(await g.db('at',{fid:g.fid})),print(g.w))
  const old=print(g.w)
  await g.command({op:'fork',fid:past})
  assert.notEqual(g.id,id)
  const fork=g.id
  assert.equal(g.w.t,95)
  assert.equal(g.w.parent.world,id)
  await assert.rejects(g.db('at',{fid}),/旧历史/)
  await g.command({op:'open',id})
  assert.deepEqual(print(g.w),old)
  await g.command({op:'save'})
  const save=(await g.db('list')).saves[0].id
  assert.deepEqual(print(await g.db('restore',{snap:save})),old)
  await g.command({op:'open',id:fork})
  await assert.rejects(g.db('restore',{snap:save}),/未找到/)
  await g.command({op:'open',id})
  await g.command({op:'restore',id:save})
  assert.notEqual(g.id,id)
  assert.notEqual(g.id,fork)
  assert.equal(g.w.parent.world,id)
 }finally{
  await g.worker.terminate()
  db=new DatabaseSync(file)
  assert.deepEqual(db.prepare('select data from history1 where w=? and f=?').get(id,fid).data,anchor.data)
  db.close()
 }
 // A later mirror is never valid for this earlier, now damaged, frame.
 db=new DatabaseSync(file)
 db.prepare('update history1 set checksum=-1 where w=? and f=?').run(id,fid)
 db.close()
 g=game(file)
 try{await assert.rejects(g.db('at',{id,fid}),/校验失败/)}
 finally{
  await g.worker.terminate()
  db=new DatabaseSync(file)
  db.prepare('update history1 set checksum=? where w=? and f=?').run(anchor.checksum,id,fid)
  db.close()
 }
})

test('second promotion recovers even if missing and clean hold at an exact checkpoint refreshes the external seal',async()=>{
 mkdirSync(base,{recursive:true})
 const file=join(mkdtempSync(join(base,'chain-')),'sim.sqlite')
 let id,fid,expected,first,earliest,g=game(file)
 try{
  await g.commit(world(25,95),null,'',true)
  id=g.id
  for(let t=96;t<=192;t++){
   await g.tick(false)
   if(t===96){first=g.fid;earliest=print(g.w);await certified(g)}
   if(t===167)assert.deepEqual(print(await g.db('at',{fid:g.fid})),print(g.w))
  }
  fid=g.fid
  expected=print(g.w)
  assert.equal((await certified(g,2)).from,192)
  await g.checkpoint()
 }finally{await g.worker.terminate()}
 let db=new DatabaseSync(file)
 const clock=db.prepare('select hour,body from worlds where id=?').get(id)
 assert.equal(clock.hour,192)
 assert.deepEqual(print(deserialize(expandState(clock.body))),expected)
 const proof=db.prepare('select f from sealed_head where w=? and f=?').get(id,fid)
 assert.equal(proof.f,fid)
 // Temporarily hide the block only in this generated QA file.
 db.prepare('update history1 set f=f+10000 where w=? and f=?').run(id,fid)
 db.close()
 g=game(file)
 try{
  g.id=id
  assert.deepEqual(print(await g.db('load')),expected)
  assert.deepEqual(print(await g.db('at',{fid})),expected)
  assert.deepEqual(print(await g.db('at',{fid:first})),earliest)
  assert.equal((await g.db('replay',{fid})).complete,true)
 }finally{
  await g.worker.terminate()
  db=new DatabaseSync(file)
  assert.equal(db.prepare('select count(*) n from history1 where w=? and f=?').get(id,fid).n,1)
  db.close()
 }
})

test('legacy schema without the seal index, stale clock, intervening worlds and an old DEFLATE root',async()=>{
 mkdirSync(base,{recursive:true})
 const file=join(mkdtempSync(join(base,'legacy-')),'sim.sqlite')
 let db=new DatabaseSync(file)
 db.exec(`create table worlds(id integer primary key,title text,hour integer,body blob);
 create table frames(id integer primary key,w integer,t integer,data blob);
 create table history1(f integer primary key,w integer,base integer,checksum integer,data blob);
 create table advance(f integer primary key,w integer,anchor integer,wait integer)`)
 const w=world(25,42),legacy=bytes=>deflateRawSync(bytes,{level:1})
 const first=frame(w)
 w.pending=[]
 const raw=serialize(w),body=legacy(raw),origin=print(w)
 db.prepare('insert into worlds values(17,?,45,?)').run(w.title,body)
 db.prepare('insert into frames values(1,17,42,?)').run(legacy(serialize(first)))
 db.prepare('insert into history1 values(1,17,1,?,?)').run(codec.crc32(raw),body)
 const expected=[]
 for(let fid=2;fid<=6;fid+=2){
  step(w,false)
  const f=frame(w)
  w.pending=[]
  expected.push([fid,print(w)])
  db.prepare('insert into frames values(?,17,?,?)').run(fid,w.t,legacy(serialize(f)))
  db.prepare('insert into advance values(?,17,1,0)').run(fid)
  db.prepare('insert into frames values(?,29,?,?)').run(fid+1,w.t,legacy(serialize(f)))
 }
 db.close()
 const g=game(file)
 try{
  g.id=17
  assert.deepEqual(print(await g.db('load')),expected.at(-1)[1])
  assert.deepEqual(print(await g.db('at',{fid:1})),origin)
  for(const [fid,saved]of expected)assert.deepEqual(print(await g.db('at',{fid})),saved)
  await assert.rejects(g.db('load',{id:29}),/存档不存在/)
 }finally{await g.worker.terminate()}
 db=new DatabaseSync(file)
 try{
  assert.equal(db.prepare('select f from sealed_head where w=17').get().f,6)
  assert.equal(db.prepare('select count(*) n from advance where w=17').get().n,3)
 }finally{db.close()}
})
test('a same-hour command cannot accidentally seed the replica from the preceding revision',async()=>{
 const g=game()
 try{
  await g.commit(world(25,95),null,'',true)
  const old=g.fid,original=print(g.w)
  const next=structuredClone(g.w)
  next.recoveryTest.left.tag='分支里的新记忆'
  await g.commit(next,g.w,'干预前')
  const fresh=g.fid
  assert.notEqual(fresh,old)
  assert.equal((await g.db('time',{t:95,early:true})).fid,old)
  assert.equal((await g.db('time',{t:95,early:false})).fid,fresh)
  assert.deepEqual(print(await g.db('at',{fid:old})),original)
  assert.deepEqual(print(await g.db('at',{fid:fresh})),print(g.w))
  await g.tick(false)
  assert.equal((await certified(g)).from,96)
  assert.deepEqual(print(await g.db('at',{fid:g.fid})),print(g.w))
  assert.equal((await g.db('load')).recoveryTest.right.tag,'分支里的新记忆')
 }finally{await g.worker.terminate()}
})

test('dossier reads never leak world edits and reject a broken prefix even on a warm cursor',async()=>{
 mkdirSync(base,{recursive:true})
 const file=join(mkdtempSync(join(base,'inspect-')),'sim.sqlite')
 const g=game(file)
 g.synchronous=true
 try{
  await g.commit(world(25,61),null,'',true)
  const entries=[]
  for(let i=0;i<3;i++){
   await g.tick(false)
   entries.push({fid:g.fid,expected:print(g.w)})
  }
  const [one,two,three]=entries
  const changed=await g.db('at',{fid:two.fid})
  changed.recoveryTest.right.tag='阅读者的临时修改'
  assert.deepEqual(print(await g.db('at',{fid:two.fid})),two.expected)
  for(const item of [two,three,one,two]){
   const moment=await g.db('moment',{fid:item.fid,person:1})
   assert.equal(moment.t,item.expected[0])
   assert.deepEqual(print(await g.db('at',{fid:item.fid})),item.expected)
  }
  const db=new DatabaseSync(file)
  const {anchor}=db.prepare('select anchor from advance where f=?').get(one.fid)
  try{
   db.prepare('update advance set anchor=-1 where f=?').run(one.fid)
   await assert.rejects(g.db('at',{fid:three.fid}),/缺失演化记录/)
  }finally{
   db.prepare('update advance set anchor=? where f=?').run(anchor,one.fid)
   db.close()
  }
  assert.deepEqual(print(await g.db('at',{fid:three.fid})),three.expected)
 }finally{await g.worker.terminate()}
})
