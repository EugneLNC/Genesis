import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Game} from '../core/game.mjs'
import {fresh,step,center} from '../core/sim.mjs'
import {compareBoth} from '../core/compare.mjs'
import {acceptPolicy} from '../core/ai.mjs'
import {tile} from '../core/web/land.js'
const script=readFileSync(new URL('../core/peach.txt',import.meta.url),'utf8')
const sample=JSON.parse(readFileSync(new URL('../core/peach-trial.json',import.meta.url),'utf8'))
const play=(w,n)=>{for(let i=0;i<n;i++)step(w)}
test('the fisher meets the elder and loses the passage only on the return trip',()=>{
 const w=fresh('story',753,20,script)
 assert.equal(w.people.length,8)
 assert.equal(tile(w,center),1)
 play(w,16)
 assert.equal(tile(w,center),3)
 assert.match(w.script.caption,/老人邀他/)
 assert(!w.events.some(e=>e.msg.includes('记号')))
 play(w,42)
 assert.equal(tile(w,center),1)
 assert.equal(w.lost.length,0)
 assert(!w.people.some(a=>a.guide?.scripted))
 assert(w.events.some(e=>e.type==='story'&&e.t>32&&e.msg.includes('记号')))
 play(w,110)
 assert(w.people.some(a=>a.generation>1))
})
test('visual fireworks do not alter the story, time, budget or saved state, scripted ones replay',async t=>{
 const msgs=[],g=new Game(':memory:',m=>msgs.push(m))
 t.after(()=>g.worker.terminate());await g.init();g.cfg.key=''
 await g.command({op:'new',mode:'story',text:script+'\n2 烟花 5 1'})
 const before=structuredClone(g.w)
 await g.command({op:'local',p:center,text:'放烟花'})
 assert.equal(msgs.at(-1).firework,center)
 assert.deepEqual(g.w,before)
 for(let i=0;i<16;i++)await g.command({op:'step'})
 const note=(await g.db('notes')).find(e=>e.type==='firework')
 const past=await g.db('replay',{fid:note.fid})
 assert(past.events.some(e=>e.type==='firework'&&e.p===center+261))
 await g.command({op:'council'})
 const learned=msgs.at(-1).council.learning
 assert(learned.length&&learned[0].fid)
 await g.command({op:'example'})
 assert.equal(msgs.at(-1).review.raw.code,sample.code)
 assert.equal(g.budget.entries.length,0)
})
test('starving carrier eats before delivering to a distant granary',()=>{
 const w=fresh()
 const a=w.people[0]
 a.food=0;a.hp=8;a.load='小麦';a.bag=3
 step(w)
 assert.equal(a.act,'进食')
 assert(a.food>40&&a.bag===2&&!a.dead)
})
test('saved strategy and both 48 hour comparisons are reproducible without network',()=>{
 const w=fresh('story',753,20,script)
 play(w,58)
 const before=structuredClone(w)
 const result=compareBoth(w,1,sample.raw,'V1')
 assert.deepEqual(w,before)
 // Every field in the saved recording must match, including the original
 // action counts, routes and hourly scores. New arms are checked separately.
 for(const [actual,expected] of [[result,sample.comparison],[result.scarcity,sample.comparison.scarcity]]){
  assert.equal(actual.at,expected.at)
  for(const arm of ['before','after']){
   const {delivered,handoffs,received,work,low,danger,relayDelivered,carrierHours,firstDelivery,...recording}=actual[arm]
   assert.deepEqual(recording,expected[arm])
  }
  assert.deepEqual(actual.neutral,actual.before)
 }
 assert.equal(result.unfamiliar.before.hours,48)
 assert.notDeepEqual(result.unfamiliar.after.route[0],result.after.route[0])
 assert.equal(result.after.uses,0)
 assert(result.scarcity.after.uses>0)
 assert.notDeepEqual(result.scarcity.before.timeline,result.scarcity.after.timeline)
})
test('both supported decision formats work and invalid proposals retain the old policy',()=>{
 const w=fresh(),a=w.people[0]
 acceptPolicy(w,a,{...sample.raw,code:'x=>"默认"'},'text')
 step(w);assert(!a.policy.off)
 assert.throws(()=>acceptPolicy(w,a,{...sample.raw,code:'x=>({action:"错误"})'},'bad'))
 assert.equal(a.method,'text')
})
