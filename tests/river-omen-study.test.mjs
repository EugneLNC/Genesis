import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {step,apply} from '../core/sim.mjs'
import {openWorld} from '../core/rivers.mjs'
import {firstFord} from '../core/first-ford.mjs'
import {future,testedOmen} from '../core/omen-study.mjs'
import {touchAlmanac} from '../core/almanac.mjs'
import {initialBudget} from '../core/ai.mjs'
const q={kind:'ford',radius:4,p:32896,hours:4}
function mock(w){
 const packets=[]
 const game=Object.assign(Object.create(Game.prototype),{
  packets,id:22,w,paused:true,busy:false,fid:12,methods:[],speed:1,budget:initialBudget(),
  db:()=>assert.fail('forecast used persistent data'),cfg:{},send:r=>packets.push(r),
  async commit(v,prev,label,newWorld,methods,hour){
   assert.ok(!newWorld&&!methods)
   if(hour==null)touchAlmanac(v)
   v.pending=[]
   this.w=v;this.fid++
  }
 })
 return game
}
async function predict(g,c){
 const fid=g.fid
 await g.command({...c,op:'omenFuture',request:823,world:g.id,fid})
 if(g.studyRunner)await new Promise(resolve=>g.studyRunner.worker.once('exit',resolve))
 return g.packets.at(-1).omenFuture
}
test('traveller crossing, alternative meal and leaving the world alone follow from the map',()=>{
 const w=firstFord(),before=structuredClone(w)
 const x=future(w,q),r=x.cases[0]
 assert.equal(r.without.ate,false)
 assert.ok(r.without.food<20)
 assert.ok(r.with.ate&&r.with.food>40&&r.with.p===q.p+2)
 assert.deepEqual(r.with.path,[q.p-2,q.p-1,q.p,q.p+1,q.p+2])
 const rain=future(w,{...q,kind:'rain',p:q.p-3})
 assert.equal(rain.cases[0].without.food,r.without.food)
 assert.ok(rain.cases[0].with.ate)
 assert.ok(rain.cases[0].with.p<q.p+2||((rain.cases[0].with.p&255)<128))
 assert.deepEqual(w,before)
 assert.equal(w.people[0].guide,undefined)
})
test('all four forecasts exactly match separately advancing an ordinary world under the same action',()=>{
 for(const [kind,dx] of [['rain',-3],['spring',-5],['meteor',-3],['ford',0]]){
  const a=firstFord(829),c={...q,p:q.p+dx,kind}
  const b=structuredClone(a)
  const r=future(a,c)
  apply(b,testedOmen(b,c).action);touchAlmanac(b)
  for(let k=1;k<=4;k++)for(const world of [a,b]){world.pending=[];step(world)}
  const f=r.cases[0]
  for(const [world,seen] of [[a,f.without],[b,f.with]]){
   const actor=world.people[0]
   assert.equal(seen.alive,!actor.dead)
   if(!actor.dead)assert.equal(seen.food,Math.floor(actor.food))
   assert.equal(seen.p,actor.p)
   assert.deepEqual(Object.keys(seen).sort(),['act','alive','ate','bag','drank','food','hp','p','path','water'])
  }
 }
})
test('restricted to sandbox, supported duration, validated terrain and known actions',()=>{
 assert.throws(()=>testedOmen(openWorld({play:'guardian',offline:true}),q))
 const w=firstFord()
 for(const bad of [{kind:'anything'},{hours:999},{radius:-1},{p:-2},{p:q.p+5}])
  assert.throws(()=>testedOmen(w,{...q,...bad}))
})
test('offline worker leaves the original in place until consent and follows either decision for exactly four ticks',async()=>{
 for(const cast of [false,true]){
  const g=mock(firstFord()),original=structuredClone(g.w),id=1
  const out=await predict(g,q)
  assert.equal(out.world,g.id);assert.ok(out.result,out.error)
  assert.deepEqual(original,g.w);assert.equal(g.fid,12)
  const choice={op:'followOmen',cast,id,request:823}
  await assert.rejects(g.command({...choice,request:3}))
  await g.command(choice)
  assert.equal(g.fid,12+Number(cast))
  assert.equal(g.paused,false)
  assert.equal(g.stopAt,4)
  await assert.rejects(g.command(choice))
  for(let i=0;i<4;i++)await g.tick(false)
  assert.equal(g.paused,true)
  assert.equal(g.w.t,4)
  assert.ok(!g.stopAt&&!g.followingOmen)
  const end=g.packets.at(-1).omenOutcome
  assert.deepEqual(end.seen,out.result.cases[0][cast?'with':'without'])
  assert.equal(g.budget.entries.length,0)
 }
})
test('a future is invalidated by a same-hour world change, including another power',async()=>{
 const g=mock(firstFord()),out=await predict(g,q)
 assert.ok(out.result,out.error)
 await g.command({op:'omen',kind:'rain',radius:4,p:q.p-4})
 assert.equal(g.w.t,0);assert.equal(g.paused,true)
 await assert.rejects(g.command({op:'followOmen',cast:true,request:823}))
 assert.equal(g.w.tiles[q.p],1)
})
