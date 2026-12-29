// Isolated, offline saves. An interrupted game closes without calling checkpoint.
import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {crc32} from 'node:zlib'
import {historyReader,readField} from '../core/field-source.mjs'
import {openWorld} from '../core/rivers.mjs'
import {invalidateRoster} from '../core/roster.mjs'
import {game,world,print} from './river-archive-offline.mjs'

function isolated(t){
 const dir=mkdtempSync(join(tmpdir(),'genesis-growth-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:60}))
 return join(dir,'世界.sqlite')
}
const digest=w=>crc32(Buffer.from(JSON.stringify(w)))
const stay=async(file,fn)=>{
 const g=game(file)
 try{await fn(g)}finally{await g.worker.terminate()}
}

test('synchronous recordings retain individually movable frames, even in small towns',async()=>{
 await stay(':memory:',async g=>{
  g.synchronous=true
  await g.commit(openWorld({map:'valley',n:23,seed:753,offline:true},67),null,'',true)
  await g.tick(false)
  assert.equal(g.recordTimings.advance,false)
  assert.equal(digest(await g.db('at',{fid:g.fid})),digest(g.w))
 })
})

test('old individual hours and a new packet can share a timeline and fork independently',async t=>{
 const file=isolated(t),hours=[]
 let id
 async function play(g){
  for(let i=0;i<8;i++){
   await g.tick(false)
   assert.ok(g.recordTimings.advance)
   hours.push({t:g.w.t,fid:g.fid,stamp:digest(g.w)})
  }
 }
 // This setting produces the ordinary ungrouped format, including its
 // old clock value when the public roster has fewer than 220 people.
 await stay(file,async g=>{
  g.synchronous=true
  await g.commit(openWorld({map:'valley',n:176,seed:751,offline:true},67),null,'',true)
  id=g.id
  await play(g)
 })
 await stay(file,async g=>{
  await g.command({op:'open',id})
  assert.equal(digest(g.w),hours.at(-1).stamp)
  await play(g)
 })
 const db=new DatabaseSync(file)
 try{
  const rows=db.prepare('select id,t,length(data) bytes,hex(substr(data,1,4)) tag from frames where w=? order by id').all(id)
  assert.equal(rows.length,17)
  assert.ok(rows.slice(0,9).every(x=>x.tag!=='47525032'))
  const packed=rows.slice(9)
  assert.ok(packed.every(x=>x.tag==='47525032'))
  const size=a=>a.reduce((n,x)=>n+x.bytes,0)
  t.diagnostic(JSON.stringify({legacy:size(rows.slice(1,9)),group:size(packed)}))
  // Corrupt only the unsaved transaction in this isolated fixture.
  const reader=historyReader(db)
  db.exec('begin')
  try{
   db.prepare('update frames set data=zeroblob(length(data)) where id=?').run(packed[0].id)
   assert.throws(()=>reader.readAt(id,packed.at(-1).id),/校验失败/)
   assert.equal(digest(reader.readAt(id,hours[7].fid)),hours[7].stamp)
  }finally{db.exec('rollback')}
 }finally{db.close()}
 await stay(file,async g=>{
  await g.command({op:'open',id})
  assert.equal(digest(g.w),hours.at(-1).stamp)
  for(const {fid,t,stamp} of hours){
   assert.equal(digest(readField({path:file,id,fid,t})),stamp)
   assert.equal((await g.db('replay',{fid})).t,t)
  }
  await g.command({op:'fork',fid:hours[10].fid})
  assert.notEqual(g.id,id)
  assert.equal(g.w.t,11)
  await g.tick(false)
  await g.command({op:'open',id})
  assert.equal(digest(g.w),hours.at(-1).stamp)
 })
})

test('twenty settlers keep hourly history and need only periodic full snapshots',async t=>{
 const file=isolated(t),old=isolated(t),hours=[],reference=[]
 function start(){
  const w=openWorld({map:'valley',n:23,seed:751,offline:true},78)
  assert.equal(w.people.filter(a=>a.kind==='human').length,20)
  for(const a of w.people)a.age=64
  return w
 }
 // Synchronous export keeps the former per-hour archive for this small roster.
 await stay(old,async g=>{
  g.synchronous=true
  await g.commit(start(),null,'',true)
  for(let i=1;i<=68;i++){
   await g.tick(false)
   assert.equal(g.recordTimings.advance,false)
   reference.push(digest(g.w))
  }
 })
 let id
 await stay(file,async g=>{
  await g.commit(start(),null,'',true)
  id=g.id
  for(let i=1;i<=68;i++){
   await g.tick(false)
   assert.ok(g.w.people.length<25)
   assert.equal(digest(g.w),reference[i-1])
   assert.equal(g.recordTimings.advance,i%32!==0)
   if([1,9,31,32,33,63,64,67,68].includes(i))hours.push({fid:g.fid,t:i,stamp:digest(g.w)})
  }
 })
 const db=new DatabaseSync(file,{readOnly:true})
 try{
  assert.equal(db.prepare('pragma quick_check').get().quick_check,'ok')
  assert.equal(db.prepare('select count(*) n from advance').get().n,66)
  const h=db.prepare('select count(*) n,sum(length(data)) bytes from history1').get()
  assert.equal(h.n,3)
  assert.equal(db.prepare('select count(*) n from frames').get().n,69)
  const before=statSync(old).size,size=statSync(file).size
  assert.ok(size<before)
  t.diagnostic(JSON.stringify({anchors:h.n,anchorBytes:h.bytes,before,size}))
 }finally{db.close()}
 await stay(file,async g=>{
  await g.command({op:'open',id})
  assert.equal(digest(g.w),hours.at(-1).stamp)
  for(const {fid,t,stamp} of hours){
   assert.equal(digest(await g.db('at',{fid})),stamp)
   assert.equal((await g.db('replay',{fid})).t,t)
   assert.equal(digest(readField({path:file,id,fid,t})),stamp)
  }
  await g.command({op:'fork',fid:hours[2].fid})
  assert.notEqual(g.id,id)
  assert.equal(g.w.t,31)
  await g.tick(false)
  assert.equal(g.w.t,32)
  await g.command({op:'open',id})
  assert.equal(digest(g.w),hours.at(-1).stamp)
 })
})

for(const live of [25,225])test('natural birth crosses a 699-person roster mid-journal with '+live+' living residents',async t=>{
 const file=isolated(t),saved=[]
 let id
 await stay(file,async g=>{
  const w=world(live,87)
  w.people.length=w.seq=699
  w.lost=w.lost.filter(x=>x.id<=w.seq)
  invalidateRoster(w)
  // Two adults share an island. The simulation chooses parenthood at hour 89.
  const [a,b]=w.people
  a.age=b.age=450
  a.p=b.p=a.from=b.from=w.focus
  for(const p of [w.focus,w.focus-1,w.focus+1,w.focus+256,w.focus-256])w.tiles[p]=p===w.focus?4:1
  await g.commit(w,null,'',true)
  id=g.id
  for(let i=88;i<=99;i++){
   await g.tick(false)
   assert.equal(g.recordTimings.advance,i!==89)
   if(i===89)assert.deepEqual(g.w.people[699].parents,[1,2])
   if(i>89)assert.ok(g.diary.writing)
   saved.push({fid:g.fid,t:i,stamp:print(g.w)})
  }
  const until=Date.now()+15000
  let status
  do{
   status=await g.db('chronology')
   if(status.checkpoints||status.rejected)break
   await delay(20)
  }while(Date.now()<until)
  assert.equal(status.stopped,'')
  assert.equal(status.rejected,0)
  assert.equal(status.from,96)
 })
 const db=new DatabaseSync(file,{readOnly:true})
 try{
  assert.equal(db.prepare('pragma quick_check').get().quick_check,'ok')
  const anchors=db.prepare('select t from frames join history1 h on h.f=frames.id where h.w=? order by t').all(id)
  assert.deepEqual(anchors.map(x=>x.t),[87,89,96])
 }finally{db.close()}
 await stay(file,async g=>{
  await g.command({op:'open',id})
  assert.deepEqual(print(g.w),saved.at(-1).stamp)
  for(const {fid,t,stamp} of saved){
   assert.deepEqual(print(await g.db('at',{fid})),stamp)
   assert.equal((await g.db('replay',{fid})).t,t)
   assert.deepEqual(print(readField({path:file,id,fid,t})),stamp)
  }
  await g.tick(false)
  assert.equal(g.w.t,100)
  assert.equal(g.diary.stopped,'')
  assert.ok(g.diary.writing)
 })
})
