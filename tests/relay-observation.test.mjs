import test from 'node:test'
import assert from 'node:assert/strict'
import {relayObservation} from '../core/relay-observation.mjs'

test('a walkable crossing permits contact; isolation does not copy skills even when the teacher succeeds',()=>{
 const {summary,scenes}=relayObservation()
 assert.match(summary,/离线演示/)
 assert.match(summary,/手写/)
 assert.equal(scenes.length,2)
 const [connected,isolated]=scenes
 const founders=s=>s.people.slice(0,4).map(({id,name})=>[id,name])
 assert.deepEqual(founders(connected),founders(isolated))
 for(const scene of scenes){
  const [starter]=scene.people
  assert.equal(starter.stage,'起始者')
  assert(starter.uses>0)
  assert.equal(starter.origin,starter.id)
  assert.equal(starter.from,0)
  assert(scene.events.some(e=>e.text.startsWith(starter.name)&&e.text.includes('完成补给或交接')))
  assert(scene.events.every((e,i)=>e.t>=0&&e.t<=58&&(!i||e.t>=scene.events[i-1].t)))
 }
 assert(connected.people.some(p=>p.stage==='存疑'&&p.uses===0))
 assert(connected.people.some(p=>p.stage==='已验证'&&p.uses>0))
 for(const p of isolated.people.slice(1)){
  assert.equal(p.stage,'未听说')
  assert.equal(p.from,0)
  assert.equal(p.origin,0)
  assert.equal(p.uses,0)
 }
 assert(!isolated.events.some(e=>e.text.includes('听 ')||e.text.includes('当面交给')))
})

test('the event record shows firsthand practice and verification before teaching a previously skeptical resident',()=>{
 const {people,events}=relayObservation().scenes[0]
 const recipient=people.find(a=>a.from&&a.from!==a.origin)
 assert(recipient)
 const intermediary=people.find(a=>a.id===recipient.from)
 assert.equal(intermediary.origin,people[0].id)
 assert.equal(recipient.origin,people[0].id)
 assert.equal(intermediary.stage,'已验证')
 const when=(who,what)=>{
  const event=events.find(e=>e.text.startsWith(who.name)&&e.text.includes(what))
  assert(event,who.name+' · '+what)
  return event.t
 }
 const heard=when(intermediary,'听 '+people[0].name)
 const practiced=when(intermediary,'第一次按')
 const verified=when(intermediary,'已验证')
 const retold=when(recipient,'听 '+intermediary.name)
 assert(heard<practiced&&practiced<verified&&verified<retold)
 assert(when(intermediary,'当面交给')<retold)
 assert(when(recipient,'存疑')<retold)
 assert.equal(recipient.stage,'试用')
 assert.equal(recipient.uses,0)
 assert.match(recipient.why,/尚未执行/)
})

test('the offline observation is deterministic, avoids transport and never shares mutable UI objects',async t=>{
 const mock=t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected external request')})
 const previous=relayObservation()
 const uncached=await import('../core/relay-observation.mjs?independent-run')
 const next=uncached.relayObservation()
 assert.deepEqual(previous,next)
 previous.scenes[0].people[0].uses=-1
 previous.scenes[0].events.length=0
 assert.deepEqual(relayObservation(),next)
 assert.equal(mock.mock.callCount(),0)
})
