import assert from 'node:assert/strict'
import {test} from 'node:test'
import {serialize,deserialize} from 'node:v8'
import {crc32,zstdCompressSync,deflateRawSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {MessageChannel,receiveMessageOnPort,markAsUntransferable} from 'node:worker_threads'
import {anchorSeries,expandAnchor,anchorInstaller} from '../core/anchor-codec.mjs'
import {archiveReader} from '../core/archive.mjs'
import {compressState,expandState,stateHint,transferState} from '../core/archive-codec.mjs'
import {game,world,print} from './river-archive-offline.mjs'
import {setTimeout as delay} from 'node:timers/promises'

const opts={skip:!zstdCompressSync}
function fixed(n,value=721){
 const data=Buffer.alloc(n)
 for(let i=0;i<n;i++){
  value=Math.imul(value,1664525)+1013904223|0
  data[i]=value>>>24
 }
 return data
}
function sample(fid,raw,id=17){
 return {f:fid,w:id,base:fid,data:compressState(raw,true),checksum:crc32(raw)}
}
const feed=(s,r,raw)=>s(r.w,r.f,r.f*96,raw,r.data,r.checksum)

test('旧 GRA1 与新 GRA2 在同一世界混读。任一历史损坏时首尾完整件仍能独立恢复',opts,()=>{
 // Captured from the previous writer with fixed(1048576+11), last byte XOR 1.
 const legacy=Buffer.from('R1JBMSchZ7AAAAAAAAAxQAAAAAAAAABAAAAAAAAA8D8LABAA+3sGOQsAEABtSwFOCwAAAAEBAQEBAQEBAQEBAQEBAQEAGAAAAEdSVjEotS/9IAtZAACd1vQ2bmqJfI1LHw==','base64')
 const before=fixed(1048576+11),after=Buffer.from(before)
 after[after.length-1]^=1
 const a=sample(1,before),b=sample(2,after),c=sample(3,before),d=sample(4,after),e=sample(5,before)
 const s=anchorSeries()
 feed(s,c,before);feed(s,d,after)
 const patch=feed(s,e,before)
 assert.equal(patch.data.subarray(0,4).toString(),'GRA2')
 const db=new DatabaseSync(':memory:')
 try{
  db.exec('create table history1(f integer primary key,w integer,base integer,checksum integer,data blob)')
  const save=db.prepare('insert into history1 values (?,?,?,?,?)')
  for(const r of [a,{...b,data:legacy},c,{...d,data:patch.data},e])save.run(r.f,r.w,r.f,r.checksum,r.data)
  const reader=archiveReader(db),read=f=>reader.read(17,f,true)
  for(const f of [2,4,1,3,5])assert.ok(read(f).equals(f%2?before:after))
  assert.throws(()=>reader.read(2,4,true))
  db.exec('update history1 set data=substr(data,1,length(data)-1) where f=2')
  assert.throws(()=>read(2),/校验失败/)
  assert.ok(read(4).equals(after))
  db.exec('update history1 set data=zeroblob(length(data)) where f=3')
  assert.throws(()=>read(4),/校验失败/)
  assert.ok(read(1).equals(before))
  assert.ok(read(5).equals(before))
 }finally{db.close()}
})

test('拒绝被截短、跨存档或伪造长度及偏移的 GRA2。来源变化与参照链均不可用',opts,()=>{
 const s=anchorSeries(),before=fixed(2*1048576),after=Buffer.from(before)
 after[0]^=1;after[after.length-1]^=1
 const a=sample(1,before),b=sample(2,after),c=sample(3,before)
 feed(s,a,before);feed(s,b,after)
 const {data}=feed(s,c,before)
 const source={get:(id,f)=>id===a.w&&f===a.f?a:null}
 const read=body=>expandAnchor({...b,data:body},source)
 assert.ok(read(data).equals(after))
 for(const n of [4,7,75,76,data.length-1])assert.throws(()=>read(data.subarray(0,n)))
 for(const [field,value] of [[32,0],[40,513*1048576],[48,4],[56,129*1048576],[64,0xffffffff],[68,0xffffffff],[72,0]]){
  const copy=Buffer.from(data)
  copy.writeUInt32LE(value,field)
  copy.writeUInt32LE(crc32(copy.subarray(8)),4)
  assert.throws(()=>read(copy),/档案参照/)
 }
 const wrong=Buffer.from(a.data)
 wrong[wrong.length-1]^=1
 assert.throws(()=>expandAnchor({...b,data},{get:()=>({...a,data:wrong})}),/档案参照/)
 assert.throws(()=>expandAnchor({...b,data},{get:()=>({...a,checksum:0})}),/档案参照/)
 const reset=anchorSeries()
 assert.ok(!feed(reset,a,before));assert.ok(!feed(reset,b,after))
 assert.ok(!feed(reset,{...c,w:19},before))
 const stop=anchorSeries()
 feed(stop,a,before);feed(stop,b,after)
 assert.ok(!feed(stop,{...c,f:4},before))
})

test('多段窗口的完整块可直接解码。显著不相似时仍保持完整块',opts,()=>{
 const raw=fixed(9*1048576),a=sample(1,raw),other=fixed(1048576,13)
 assert.equal(stateHint(a.data),raw.length)
 assert.ok(expandState(a.data).equals(raw))
 assert.throws(()=>expandState(a.data.subarray(0,a.data.length-1)))
 const s=anchorSeries()
 feed(s,a,raw);feed(s,sample(2,other),other)
 assert.ok(!feed(s,{...a,f:3},raw))
})

test('仅解压器原件可携带一个清零尾字节移交。切片、失效标志和受保护的分配不分离',opts,()=>{
 const same=fixed(1048576+777),raw=serialize({first:same,alias:same})
 const packet=compressState(raw,true),decoded=expandState(packet)
 const extra=decoded.buffer.byteLength-decoded.length
 assert.ok(extra===0||extra===1)
 const partial=decoded.subarray(1)
 assert.notEqual(transferState(partial).buffer,decoded.buffer)
 if(extra){
  const fake=decoded.subarray()
  assert.notEqual(transferState(fake).buffer,decoded.buffer)
  new Uint8Array(decoded.buffer)[decoded.length]=251
 }
 const spare=Buffer.alloc(raw.length+1),similar=spare.subarray(0,raw.length)
 assert.notEqual(transferState(similar).buffer,spare.buffer)
 const locked=expandState(packet)
 markAsUntransferable(locked.buffer)
 const isolated=transferState(locked)
 assert.notEqual(isolated.buffer,locked.buffer)
 assert.ok(raw.equals(isolated)&&raw.equals(locked))
 const {port1,port2}=new MessageChannel()
 try{
  const bytes=transferState(decoded)
  assert.equal(bytes,decoded)
  if(extra)assert.notEqual(transferState(decoded).buffer,decoded.buffer)
  port1.postMessage({bytes},[bytes.buffer])
  assert.equal(decoded.byteLength,0)
  assert.throws(()=>transferState(decoded),/已移交/)
  const received=receiveMessageOnPort(port2).message.bytes
  assert.ok(raw.equals(received))
  if(extra)assert.equal(new Uint8Array(received.buffer)[received.length],0)
  const world=deserialize(received)
  assert.equal(world.first,world.alias)
  assert.ok(world.first.equals(same))
 }finally{port1.close();port2.close()}
})

test('锚点可增减、跨 2 MiB 变更段或完全重复。只直连完整基准并保留原始引用',opts,()=>{
 const prefix=fixed(2*1048576)
 const whole=serialize({prefix,same:prefix,tail:456})
 const a=sample(1,whole),lookup={get:(id,fid)=>fid===1&&id===17?a:null}
 for(const tail of [null,fixed(2*1048576+391,18),fixed(913)]){
  const s=anchorSeries(),raw=tail?serialize({prefix,same:prefix,tail}):whole
  const b=sample(2,raw),c=sample(3,whole),d=sample(4,whole)
  assert.ok(!feed(s,a,whole))
  assert.ok(!feed(s,b,raw))
  const saved=feed(s,c,whole)
  assert.equal(saved.base,1)
  assert.equal(saved.fid,2)
  const image={...b,data:saved.data}
  const bytes=expandAnchor(image,lookup)
  assert.ok(bytes.equals(raw))
  const w=deserialize(bytes)
  assert.equal(w.prefix,w.same)
  const second=feed(s,d,whole)
  assert.equal(second.base,1)
  assert.equal(second.fid,3)
  assert.ok(expandAnchor({...c,data:second.data},lookup).equals(whole))
  assert.throws(()=>expandAnchor({...image,w:1},lookup))
  assert.throws(()=>expandAnchor({...image,f:4},lookup))
  assert.throws(()=>expandAnchor(image,{get:()=>null}))
  assert.throws(()=>expandAnchor(image,{get:()=>image}))
  const damaged=Buffer.from(image.data)
  damaged[damaged.length-1]^=1
  assert.throws(()=>expandAnchor({...image,data:damaged},lookup))
  assert.ok(!feed(s,sample(5,whole),whole))
 }
 assert.ok(expandAnchor({...a,data:deflateRawSync(whole)},lookup).equals(whole))
})

test('新完整锚点未落库、基准已变、回滚或切档时均保留完整原件',opts,()=>{
 const db=new DatabaseSync(':memory:')
 try{
  db.exec('create table history1(f integer primary key,w integer,base integer,checksum integer,data blob);create table sealed_head(w integer primary key,f integer,checksum integer)')
  const s=anchorSeries(),writer=anchorInstaller(db),body=fixed(1048576+23)
  const a=sample(1,body),b=sample(2,body),c=sample(3,body)
  for(const r of [a,b,c])db.prepare('insert into history1 values (?,?,?,?,?)').run(r.f,r.w,r.f,r.checksum,r.data)
  feed(s,a,body);feed(s,b,body)
  const edit=feed(s,c,body)
  assert.ok(edit)
  const target={id:17,base:2,epoch:writer.epoch()}
  const table=db.prepare('select * from history1 where w=? and f=? and base=f')
  const current=()=>table.get(17,2)
  db.exec('begin immediate')
  assert.equal(writer.install(target,3,edit),0)
  db.exec('insert into sealed_head values(17,3,0)')
  assert.equal(writer.install({...target,id:8},3,edit),0)
  assert.equal(writer.install({...target,epoch:0},3,edit),0)
  assert.equal(writer.install(target,3,{...edit,baseSum:0}),0)
  assert.ok(writer.install(target,3,edit)>0)
  db.exec('rollback')
  assert.ok(b.data.equals(current().data))
  db.exec('begin immediate;insert into sealed_head values(17,3,0)')
  assert.ok(writer.install(target,3,edit)>0)
  db.exec('commit')
  assert.ok(expandAnchor(current(),table).equals(body))
  assert.ok(a.data.equals(table.get(17,1).data))
  assert.ok(c.data.equals(table.get(17,3).data))
  assert.ok(!feed(s,sample(4,body,18),body))
 }finally{db.close()}
})

test('SQLite 空间耗尽时整次封存回滚，原有完整件和封印均保留',opts,()=>{
 const db=new DatabaseSync(':memory:')
 try{
  db.exec('pragma page_size=4096;create table history1(f integer primary key,w integer,base integer,checksum integer,data blob);create table sealed_head(w integer primary key,f integer,checksum integer)')
  const writer=anchorInstaller(db),s=anchorSeries(),raw=fixed(1048576+13)
  const a=sample(1,raw),b=sample(2,raw),c=sample(3,raw)
  feed(s,a,raw);feed(s,b,raw)
  const edit=feed(s,c,raw)
  const save=db.prepare('insert into history1 values(?,?,?,?,?)')
  for(const r of [a,b])save.run(r.f,r.w,r.f,r.checksum,r.data)
  db.prepare('insert into sealed_head values(17,2,?)').run(b.checksum)
  const count=db.prepare('pragma page_count').get().page_count
  db.exec('pragma max_page_count='+(count+320))
  const stream={id:17,base:2,epoch:writer.epoch()}
  db.exec('begin immediate')
  save.run(c.f,c.w,c.f,c.checksum,c.data)
  db.exec('update sealed_head set f=3')
  assert.ok(writer.install(stream,3,edit)>0)
  assert.throws(()=>db.exec('insert into history1 values(4,17,4,0,zeroblob(4194304))'),err=>err.errcode===13)
  if(db.isTransaction)db.exec('rollback')
  assert.equal(db.prepare('select f from sealed_head').get().f,2)
  assert.equal(db.prepare('select max(f) as f from history1').get().f,2)
  assert.ok(b.data.equals(db.prepare('select data from history1 where f=2').get().data))
  assert.ok(archiveReader(db).read(17,2,true).equals(raw))
 }finally{db.close()}
})

test('25 位在世居民跨三次后台封存。第一和第三份独立，中间一份可逐时重演并从原时刻分支',opts,async t=>{
 const g=game(),prefix=fixed(2*1048576),points=[]
 const mark=w=>print({...w,prefix:null})
 try{
  await g.commit({prefix,...world(25,95)},null,'',true)
  for(let i=0;i<193;i++){
   await g.tick(false)
   assert.ok(g.recordTimings.advance)
   if([96,192,193,288].includes(g.w.t))points.push({fid:g.fid,stamp:mark(g.w)})
  }
  const until=Date.now()+20000
  let journal
  do{
   journal=await g.db('chronology')
   if(journal.rejected||journal.checkpoints>=3)break
   await delay(40)
  }while(Date.now()<until)
  t.diagnostic(JSON.stringify(journal))
  assert.equal(journal.stopped,'')
  assert.equal(journal.checkpoints,3)
  assert.equal(journal.compactError,'')
  assert.equal(journal.compacted,1)
  assert.ok(journal.savedBytes>=1048576)
  for(const {fid,stamp} of points){
   const w=await g.db('at',{fid})
   assert.ok(prefix.equals(w.prefix))
   assert.deepEqual(mark(w),stamp)
  }
  assert.deepEqual(mark(await g.db('load')),points.at(-1).stamp)
  await g.command({op:'fork',fid:points[1].fid})
  assert.equal(g.w.t,192)
  assert.ok(prefix.equals(g.w.prefix))
 }finally{await g.worker.terminate()}
})
