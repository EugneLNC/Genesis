import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {frame,step} from '../core/sim.mjs'
import {mkdtempSync,readdirSync,rmdirSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'

function sample(t){
 const dir=mkdtempSync(join(tmpdir(),'genesis-journal-')),file=join(dir,'sample.sqlite')
 const messages=[],workers=[]
 process.env.GENESIS_ENV=join(dir,'offline')
 delete process.env.DEEPSEEK_API_KEY
 t.after(async()=>{
  for(const worker of workers)await worker.terminate()
  for(const name of readdirSync(dir))if(/^sample\.sqlite(?:-(wal|shm|journal))?$/.test(name))unlinkSync(join(dir,name))
  rmdirSync(dir)
 })
 const open=async()=>{
  const g=new Game(file,m=>messages.push(m))
  workers.push(g.worker)
  await g.init();g.cfg.key=''
  return g
 }
 return {file,messages,open}
}
test('large worlds replay between checkpoints after interruption, editing, pause and restart',async t=>{
 const {file,messages,open}=sample(t)
 let g=await open()
 await g.command({op:'new',mode:'tribe',n:110,seed:750,automatic:false})
 let tiles=messages.at(-1).state.changes
 let ref,refId,patch=false
 for(let i=1;i<=37;i++){
  const from=messages.length
  if(i===10)await g.command({op:'place',kind:'bean',p:34001})
  await g.tick(false)
  for(const {state:s} of messages.slice(from))if(s){
   if(!s.delta)tiles={...s.changes}
   else{
    patch=true
    for(const [k,v] of Object.entries(s.changes))if(v===null)delete tiles[k];else tiles[k]=v
   }
  }
  assert.deepEqual(tiles,frame(g.w).changes)
  if(i===22){ref=structuredClone(g.w);refId=g.fid}
 }
 assert.ok(patch)
 const original=structuredClone(g.w),fid=g.fid
 const db=new DatabaseSync(file,{readOnly:true})
 const n=db.prepare('select count(*) as n from advance where w=?').get(g.id).n
 db.close()
 assert.ok(n>=30)
 await g.worker.terminate()
 g=await open()
 assert.equal(g.fid,fid)
 assert.deepEqual(g.w,original)
 assert.deepEqual(await g.db('at',{fid:refId}),ref)
 const snap=await g.db('replay',{fid:refId})
 assert.ok(snap.complete)
 assert.equal(snap.t,22)
 await g.command({op:'pause'})
 await g.tick(false)
 await g.command({op:'pause'})
 step(original)
 original.pending=[]
 assert.deepEqual(g.w,original)
 await g.worker.terminate()
 g=await open()
 assert.deepEqual(g.w,original)
 await g.command({op:'fork',fid:refId})
 assert.equal(g.w.t,22)
 assert.equal(g.w.offline,true)
 assert.deepEqual(g.w.people,ref.people)
 assert.ok(g.paused)
})
test('default settings, world-specific local mode and daily timeline are independent of AI budgets',async t=>{
 const {open,messages}=sample(t),g=await open()
 assert.ok(g.status().automation.enabled)
 await g.command({op:'new',mode:'valley',n:23,longRun:true,seed:750})
 assert.ok(g.w.livingHistory)
 assert.equal(g.status().automation.enabled,true)
 assert.equal(frame(g.w).population.human,20)
 const id=g.id
 await g.command({op:'automatic',enabled:false})
 for(let i=0;i<48;i++)await g.tick()
 await g.command({op:'population'})
 const log=messages.at(-1).populationLog
 assert.deepEqual(log.recent.map(a=>a.t),[0,24,48])
 for(const sample of log.recent)assert.equal((await g.db('replay',{fid:sample.f})).population.human,sample.human)
 await g.command({op:'new',mode:'journey'})
 assert.equal(g.w.offline,false)
 await g.command({op:'open',id})
 assert.equal(g.w.offline,true)
 const before=structuredClone(g.w)
 await g.command({op:'relay'})
 assert.equal(messages.at(-1).review.comparison.after.relayDelivered,4)
 assert.deepEqual(g.w,before)
 assert.deepEqual(g.budget.entries,[])
})

test('current craft teaching and village rules run without relying on the archived schedule',async t=>{
 const {open}=sample(t),g=await open()
 await g.command({op:'new',mode:'craft',seed:755,automatic:false})
 assert.equal(g.w.livingHistory,true)
 while(!g.paused&&g.w.t<600)await g.tick(false)
 assert.ok(g.w.observed&&g.paused)
 assert.ok(g.w.events.some(e=>e.type==='era'&&e.t===g.w.t&&e.detail.old===1&&e.detail.grade===2))
 for(const mode of ['frontier','plenty']){
  await g.command({op:'new',mode,automatic:false})
  await g.tick(false)
  assert.ok(g.w.demography)
 }
})
test('stopping while storage commits prevents fresh automatic work',async t=>{
 const {open}=sample(t),g=await open()
 g.paused=false
 let sent=0
 g.auto=()=>sent++
 const commit=g.commit.bind(g)
 g.commit=async(...args)=>{g.paused=true;return commit(...args)}
 await g.tick()
 assert.equal(sent,0)
})
test('offline comparison is read-only and includes a fair accounting of effort and first arrival',async t=>{
 const {open,messages}=sample(t),g=await open()
 const before=structuredClone(g.w)
 await g.command({op:'relay'})
 const pair=messages.at(-1).review.comparison
 assert.ok(pair.before.firstDelivery<pair.after.firstDelivery)
 assert.ok(pair.before.carrierHours<pair.after.carrierHours)
 await g.command({op:'transmission'})
 const [crossing,blocked]=messages.at(-1).transmission.scenes
 assert.ok(crossing.people.some(p=>p.from&&p.from!==p.origin))
 assert.ok(!blocked.people.some(p=>p.from))
 assert.deepEqual(g.w,before)
 assert.equal(g.budget.entries.length,0)
})

test('learning events stay in their own world, including voluntary handoffs',async t=>{
 const {open}=sample(t),g=await open()
 const id=g.id
 const w=g.w
 w.pending=[{seq:++w.eventNo,t:w.t,type:'trade',id:1,msg:'接过口粮',detail:{peer:4}}]
 await g.commit(w,null,'')
 assert.ok((await g.db('learning')).some(e=>e.msg==='接过口粮'))
 assert.ok((await g.db('growth',{person:1})).some(e=>e.msg==='接过口粮'))
 await g.command({op:'new',mode:'empty',automatic:false})
 assert.notEqual(g.id,id)
 assert.deepEqual(await g.db('learning'),[])
})
