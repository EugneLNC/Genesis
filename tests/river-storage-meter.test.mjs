import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,statSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {StorageMeter} from '../core/storage-meter.mjs'
import {game} from './river-archive-offline.mjs'
import {openWorld} from '../core/rivers.mjs'
import {crc32} from 'node:zlib'
const stamp=w=>crc32(Buffer.from(JSON.stringify(w)))
const start=()=>openWorld({map:'valley',n:23,seed:751,offline:true},78)
const storage=async g=>{
 let reply
 g.send=m=>{reply=m}
 await g.command({op:'storage',world:g.id})
 return reply.storage
}

test('growth samples run asynchronously, remain bounded, and never follow another world',async()=>{
 let reads=0,now=1000,n=100
 const meter=new StorageMeter({file:'sample',gallery:'big.sqlite'},async file=>{
  assert.equal(file,'sample')
  reads++
  return {main:n,logs:50,bytes:n+50}
 },()=>now)
 const g={id:1,w:{t:0,people:[]},speed:3,rate:5,paused:false}
 for(let i=0;i<100;i++)meter.observe(1,0,false)
 assert.equal(reads,1)
 const opening=await meter.report(g)
 assert.equal(reads,1)
 assert.equal(opening.measured,false)
 assert.equal(opening.temporary,true)
 assert.equal(opening.bytes,150)
 n+=32000;now+=7000;g.w.t=32
 meter.observe(1,32,false)
 const current=await meter.report(g)
 assert.equal(current.measured,true)
 assert.equal(current.growth,32000)
 assert.equal(current.perMinute,300000)
 await meter.begin(1,32,1)
 n+=1200000
 assert.equal((await meter.report({...g,idle:100})).added,1200000)
 assert.ok(meter.stopReason(1))
 assert.equal(meter.stopReason(2),undefined)
 const fresh=await meter.report({...g,id:2})
 assert.equal(fresh.limit,0)
 assert.equal(fresh.growth,0)
 assert.equal(fresh.hours,0)
})

test('capacity is optional, a new plan has its own baseline, a failing meter cannot stop ordinary play',async()=>{
 let n=1000,fail=false
 const meter=new StorageMeter('sample',async()=>{
  if(fail)throw Error('offline')
  return {main:n,logs:0,bytes:n}
 })
 const g={id:3,w:{t:1,people:[]},speed:1,paused:true}
 await assert.rejects(meter.begin(3,1,-3),/非负整数/)
 await meter.begin(3,1,1)
 n+=1200000
 await meter.report(g)
 assert.ok(meter.stopReason(3))
 await meter.begin(3,1,1)
 assert.equal(meter.stopReason(3),undefined)
 fail=true
 await meter.report(g);await meter.report(g)
 assert.match(meter.stopReason(3),/无法读取/)
 await meter.begin(3,1,0)
 assert.equal(meter.stopReason(3),undefined)
 await assert.rejects(meter.begin(3,1,1),/无法测量/)
 assert.equal((await meter.report(g)).unavailable,true)
})

test('closing the panel does not disable the cap and an old cap cannot stop a later plan',async()=>{
 let now=0,bytes=3000,calls=0
 const g=game()
 g.meter=new StorageMeter('test',async()=>{calls++;return {main:bytes,logs:0,bytes}},()=>now)
 try{
  await g.commit(start(),null,'',true)
  await g.command({op:'idle',minutes:30,addedMB:1})
  const initial=calls
  now=500;bytes+=1100000
  await g.tick(false)
  assert.equal(calls,initial)
  now=1000
  await g.tick(false)
  assert.equal(calls,initial+1)
  await g.meter.run.pending
  const hour=g.w.t
  await g.tick(false)
  assert.ok(g.paused&&!g.idle)
  assert.equal(g.w.t,hour)
  await g.command({op:'idle',minutes:60})
  bytes+=4500000;now=9000
  await g.tick(false)
  await g.meter.run.pending
  await g.tick(false)
  assert.equal(g.w.t,hour+2)
  assert.ok(!g.paused&&g.idle>Date.now())
  await g.command({op:'idle',minutes:0})
  assert.ok(g.paused&&!g.idle)
 }finally{await g.worker.terminate()}
})

test('a measured cap seals the last acknowledged hour, survives reopening and does not override crisis or pause',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'genesis-space-')),path=join(dir,'世界.sqlite')
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:60}))
 const g=game(path)
 let id,expected
 try{
  await g.commit(start(),null,'',true)
  id=g.id
  const first=await storage(g)
  const total=['','-wal','-shm'].reduce((sum,suffix)=>sum+(statSync(path+suffix,{throwIfNoEntry:false})?.size??0),0)
  assert.equal(first.bytes,total)
  assert.ok(first.free>0)
  await g.command({op:'idle',minutes:5,addedMB:1})
  assert.equal(g.paused,false)
  let used=0
  for(let i=0;i<96&&!g.paused;i++){
   const current=await storage(g)
   used=current.added
   if(used>=1e6)break
   await g.tick(false)
  }
  assert.ok(used>=1e6)
  const hour=g.w.t
  expected=stamp(g.w)
  await g.tick(false)
  assert.equal(g.w.t,hour)
  assert.equal(g.paused,true)
  assert.equal(g.idle,0)
  assert.equal(g.fid,g.sealedFid)
  assert.equal(stamp(await g.db('at',{fid:g.fid})),expected)
  t.diagnostic(JSON.stringify({hour,used}))
 }finally{await g.worker.terminate()}
 const next=game(path)
 try{
  await next.command({op:'open',id})
  assert.equal(stamp(next.w),expected)
  assert.equal(next.idle,0)
  await next.command({op:'idle',minutes:5})
  assert.equal((await storage(next)).limit,0)
  await next.command({op:'pause'})
  assert.ok(next.paused&&!next.idle)
  await next.command({op:'idle',minutes:5,addedMB:2})
  next.w.river.choice={waiting:true}
  next.meter.stopReason=()=>{throw Error('crisis has priority')}
  await next.tick(false)
  assert.ok(next.paused&&!next.idle)
 }finally{await next.worker.terminate()}
})
