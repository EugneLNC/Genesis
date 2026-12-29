import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {apply,center,step} from '../core/sim.mjs'
import {trafficDetail,trafficView} from '../core/traffic.mjs'
import {trafficFixture} from './traffic-fixture.mjs'
import {recordIntent,personMoment} from '../core/epoch.mjs'
import {compareBoth} from '../core/compare.mjs'

async function local(t){
 const packets=[]
 const g=new Game(':memory:',m=>packets.push(m))
 t.after(()=>g.worker.terminate())
 await g.init()
 g.cfg.key=''
 return {g,packets}
}

test('historical place and person are resolved in the selected world, at the selected hour, without looking ahead',async t=>{
 const {g,packets}=await local(t)
 await g.commit(trafficFixture(1),null,'',true)
 await g.tick(false)
 const fid=g.fid,world=g.id,p=center-1
 const saved=trafficDetail(g.w,p)
 assert.equal(saved.queue.length,22)
 const id=saved.queue[0].id,life=g.w.people[id-1].life
 for(let i=0;i<12;i++)await g.tick(false)
 assert.equal(trafficDetail(g.w,p).queue.length,0)
 const before=structuredClone(g.w)
 await g.command({op:'traffic',fid,p})
 assert.deepEqual(packets.at(-1).trafficLog,{world,t:1,p,fid,site:saved})
 await g.command({op:'moment',id,life,fid})
 const m=packets.at(-1).moment
 assert.equal(m.intent.t,1)
 assert.equal(m.intent.life,life)
 assert.equal(m.intent.known.stock,48)
 assert(m.route.every(r=>r.fid<=fid&&r.t<=1))
 assert.equal(m.world,world)
 assert.deepEqual(g.w,before)
 await assert.rejects(g.command({op:'moment',id,life:life+1,fid}))
 await g.command({op:'fork',fid})
 assert.notEqual(g.id,world)
 assert.deepEqual(g.w.origin,{map:'empty',play:'sandbox',source:{kind:'frame',world,fid,t:1}})
 await assert.rejects(g.command({op:'traffic',p,fid}))
})

test('first-hand and reported facts stay distinct, and a failed intervention leaves no permanent source tag',()=>{
 const w=trafficFixture(),a=w.people[0]
 a.memory=[{k:'house',building:'store',stock:3,p:center-1,t:0,source:2},{k:'bean',p:center+2,t:0}]
 recordIntent(w,{a,action:'取粮',target:center-1})
 a.memory[0].stock=8
 const m=personMoment(w,a.id)
 assert.equal(m.intent.known.stock,3)
 assert.equal(m.heard[0].source,2)
 assert.equal(m.seen[0].k,'bean')
 assert.throws(()=>apply(w,{op:'missing',p:center}))
 assert(!w.intervention)
 apply(w,{op:'field',enabled:false,p:center})
 assert.equal(w.pending.at(-1).source,'power')
})

test('one ration cannot feed a village, dispersing the queue does not imply that all were served',()=>{
 const results=[]
 for(const depots of [1,2,0]){
  const w=trafficFixture(depots||1)
  if(!depots)w.build[center-1].stock=1
  let first=0,low=0,steps=0
  const delivered=new Set()
  for(let h=1;h<=12;h++){
   const last=w.people.map(a=>a.p)
   step(w)
   for(const [i,a] of w.people.entries()){
    if(a.lastTransit?.t===h&&a.lastTransit.delta<0){
     first||=h
     assert(!delivered.has(a.id))
     delivered.add(a.id)
    }
    steps+=Number(last[i]!==a.p)
    low+=Number(a.food<22)
   }
   const all=Object.values(w.build)
   assert(all.every(b=>b.stock>=0))
   assert.equal(all.reduce((n,b)=>n+b.stock,delivered.size),depots?48:1)
  }
  const traffic=trafficView(w)
  assert.equal(traffic.queues.length,0)
  results.push([first,delivered.size,traffic.waits,low,steps,traffic.rerouted])
 }
 assert.deepEqual(results,[[1,24,132,2,156,0],[1,24,60,0,228,12],[1,1,22,44,266,0]])
})

test('a failed program may be retried against a later one without changing that snapshot or taking any calls',()=>{
 const w=trafficFixture(),copy=structuredClone(w)
 const old={name:'忙时找食物',method:'换一个目标',v:'V1',code:"x=>({action:'觅食'})"}
 const next={name:'改为探索',method:'观察远处',v:'V2',code:"x=>({action:'探索'})"}
 const pair=compareBoth(w,1,next,'V2',old)
 assert.equal(pair.before.name,old.name)
 assert.equal(pair.after.name,next.name)
 assert.equal(pair.at,w.t)
 assert.deepEqual(w,copy)
})
