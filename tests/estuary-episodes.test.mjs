// Natural examples from the v28 field run. No residents, terrain or stocks
// are edited. The optional fork suppresses one person's rule for one hour.
import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {chooseHeir} from '../core/commons.mjs'
import {viewSharing} from '../core/estuary-sharing.mjs'
import {run} from '../core/rules.mjs'
function open(seed,landscape){
 const w=openWorld({seed,landscape,play:'guardian',offline:true},28)
 return w
}
function until(w,t){
 while(w.t<t){
  const {choice,guard}=w.river
  if(choice)chooseHeir(w,choice.options.includes(guard)?guard:choice.options[0])
  step(w);w.pending=[]
 }
 return w
}
const person=(w,id)=>w.people[id-1]
const page=(w,id)=>viewSharing(person(w,id))
const contact=(w,id)=>w.river.mutual?.rows.find(e=>e.t===w.t&&e.ask===id)

test('1012 两岸，阿栗把赶路时的失手用到当面求粮上，第二天之前已来不及重试',()=>{
 const w=until(open(1012,'banks'),300)
 const x=page(w,3).changes.at(-1)
 assert.deepEqual([x.cause,x.t,x.when,x.from,x.to],[298,300,'求助者受伤','走近分粮','继续原路'])
 const held=structuredClone(w)
 held.river.holdSharing={id:3,life:person(w,3).life,t:301}
 for(const branch of [w,held]){
  until(branch,301)
  const e=contact(branch,2)
  assert.deepEqual([e.by,e.p,e.other,e.help],[3,30320,30319,branch===held])
 }
 assert.equal(person(w,3).bag,person(held,3).bag+1)
 assert(person(held,2).food>person(w,2).food+40)
 delete held.river.holdSharing
 until(w,302)
 const correction=page(w,3).changes.at(-1)
 assert.deepEqual([correction.cause,correction.t,correction.to,correction.when],[301,302,'分粮','伸手可及'])
 until(w,310);until(held,310)
 assert.equal(person(w,2).cause,'饥饿')
 assert.equal(person(w,2).deathT,310)
 assert(!person(held,2).dead)
})

test('1014 铜岭，两人先后动身，阿森和阿溪碰面只交一份粮',()=>{
 const w=until(open(1014,'ridge'),460)
 assert.equal(page(w,31).changes.at(-1).to,'上前求粮')
 assert.equal(page(w,6).changes.at(-1).to,'走近分粮')
 until(w,462)
 const before=person(w,6).bag
 // The intent costs an hour even if crossing rough ground keeps him there.
 assert.equal(person(w,31).intentAt.act,'上前求粮')
 assert.equal(person(w,31).act,'跋涉')
 assert.equal(person(w,31).from,person(w,31).p)
 assert.equal(person(w,6).intentAt.act,'走近分粮')
 until(w,463)
 const e=contact(w,31)
 assert.deepEqual([e.p,e.other,e.by,e.help],[31081,31081,6,true])
 assert.equal(person(w,6).bag,before-1)
 assert.equal(page(w,31).walked,3)
 assert.equal(page(w,6).visitHours,2)
 assert.equal(page(w,31).received,1)
 assert.equal(page(w,6).delivered,1)
 until(w,486)
 assert(page(w,6).outcomes.some(v=>v.t===463&&v.end===486&&v.desired))
})

test('1017 铜岭，阿川给出最后一份粮，自己随后挨饿，学会只剩一份时留粮',()=>{
 const w=until(open(1017,'ridge'),88)
 const e=contact(w,17)
 assert.deepEqual([e.by,e.help,person(w,23).bag],[23,true,0])
 until(w,160)
 const s=page(w,23),x=s.changes.at(-1)
 assert.deepEqual([s.costly,x.cause,x.t,x.from,x.to],[1,88,160,'分粮','留粮'])
 assert.equal(run(s.code,{give:true,spare:false,base:true}),false)
 assert.equal(run(s.code,{give:true,spare:true,base:true}),true)
})

test('1018 芦洲，目击拒绝的后果后，阿溪38 愿意从余粮中分一份给另一个人',()=>{
 const w=until(open(1018,'delta'),681)
 assert.equal(contact(w,7).help,false)
 until(w,682)
 const x=page(w,38).changes.at(-1)
 assert.deepEqual([x.cause,x.t,x.from,x.to,x.when],[681,682,'留粮','分粮','给完仍有粮'])
 until(w,683)
 const held=structuredClone(w)
 held.river.holdSharing={id:38,life:person(w,38).life,t:684}
 for(const branch of [w,held]){
  until(branch,684)
  const e=contact(branch,19)
  assert.deepEqual([e.by,e.help],[38,branch===w])
 }
 assert.equal(person(held,38).bag,person(w,38).bag+1)
 assert(person(w,38).bag>=1)
 assert.equal(page(w,38).gave,1)
 until(w,697)
 assert(page(w,38).outcomes.some(e=>e.changed&&e.t===684&&e.end===697&&e.desired))
})

test('1020 铜岭，v28 赶路者把山路歇脚当成失手。只晚一次尝试就能在途中交粮',()=>{
 const w=until(open(1020,'ridge'),161)
 const copy=structuredClone(w)
 copy.river.holdSharing={id:20,life:person(w,20).life,t:162}
 until(w,162);until(copy,162)
 delete copy.river.holdSharing
 assert.equal(person(w,20).intentAt.act,'走近分粮')
 assert.equal(person(copy,20).intentAt.act,'入仓')
 until(w,163)
 assert.equal(person(w,20).intentAt.act,'跋涉')
 assert.equal(person(w,20).from,person(w,20).p)
 const failure=page(w,20).outcomes.at(-1)
 assert.deepEqual([failure.t,failure.end,failure.actual,failure.desired],[162,163,true,false])
 until(w,165);until(copy,165)
 assert(!contact(w,18))
 const received=contact(copy,18)
 assert.deepEqual([received.by,received.help],[20,true])
 until(w,181);until(copy,181)
 assert.equal(person(w,18).deathT,181)
 assert(!person(copy,18).dead)
})
