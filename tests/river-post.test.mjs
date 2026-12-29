import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {add} from '../core/world.mjs'
import {dispatchStudy,deliverStudy,mindOf,note,meetings,startAgency,nextCircle,
 invitation,switchNext,renewal} from '../core/agency-circles.mjs'
import {collectiveView} from '../core/agency-view.mjs'
import {setLearning} from '../core/learning-study.mjs'
import {program} from '../core/agency-methods.mjs'
const base={code:'x=>({pick:0})',learn:'u=>null',title:'走',idea:'试试看'}
const other={...base,code:'x=>({pick:x.work?0:0})',title:'看'}
const method={...base,code:'x=>{if(x.work)return {pick:1};return {pick:0}}',learn:'u=>{if(!u.notes.length)return null;return null}',title:'换个试法'}
function scene(){
 const w=openWorld({map:'empty',offline:true})
 const s=startAgency(w,base)
 const people=[1,2,3].map(i=>add(w,'human',w.focus+i))
 for(const a of people.slice(0,2)){
  const h=mindOf(w,a)
  h.memory={omit:'私密内容'}
  note(w,h,{study:{seek:true,question:'怎样选',report:'可以交换'}},h.v)
 }
 meetings(w,people.map(a=>({a})),()=>people)
 const job=nextCircle(w)
 const ticket=dispatchStudy(w,job,34)
 return {w,s,people,ticket,job}
}
const reply=(w,t)=>deliverStudy(w,t,34,method,{name:'local',cost:0})
test('a real-time letter can follow the original witnesses after 240 hours, with no forced adoption',()=>{
 const {w,s,people:[a,b,c],ticket}=scene()
 assert(!JSON.stringify(ticket).includes('私密内容'))
 s.queue=[]
 w.t=482
 s.books[2]={...s.books[1],...program(other),id:++s.seq}
 a.agency.v=2
 const v=structuredClone(w)
 const r=reply(v,ticket)
 assert.equal(r.offers,2)
 assert.equal(v.people[0].agency.v,2)
 assert.equal(v.people[1].agency.v,1)
 assert(!c.agency)
 assert(!v.people[2].agency)
 assert.equal(invitation(v,v.people[0].agency),null)
 assert.equal(v.river.agency.counts.accepted,0)
 assert.equal(v.river.agency.books[r.id].posted,0)
 assert.equal(v.river.agency.books[r.id].t,482)
 v.t++
 const h=v.people[0].agency
 switchNext(v,h,invitation(v,h),{adopt:true})
 assert.equal(h.v,r.id)
 assert.equal(h.previous,2)
 switchNext(v,h,null,{drop:true})
 assert.equal(h.v,2)
 assert.throws(()=>reply(v,ticket))
 assert.equal(v.river.agency.counts.answers,1)
 const p=collectiveView(v).letters
 assert.equal(p[0].t,482)
 assert(!JSON.stringify(p).includes('members'))
 assert(!JSON.stringify(p).includes('私密内容'))
})
test('after time has passed, no delivery to the dead, new lives or newcomers',()=>{
 const {w,people:[a,b],ticket}=scene()
 w.t=330
 a.dead=true
 b.life++
 renewal(w,b,'none')
 assert.equal(reply(w,ticket).id,undefined)
 assert.equal(w.river.agency.seq,1)
 assert.equal(w.river.agency.lastAnswer.here,0)
})
test('no delivery into a fork, counterfactual trial or mock ticket',()=>{
 for(const k of ['fork','counter','fake']){
  const {w,ticket}=scene()
  if(k==='counter')setLearning(w,'personal')
  assert.throws(()=>deliverStudy(w,k==='fake'?structuredClone(ticket):ticket,k==='fork'?35:34,method,{}))
  assert(!w.river.agency.postcards)
 }
})
test('a full inbox keeps its outstanding invitations, consent still required',()=>{
 const {w,s,people:[a],ticket}=scene()
 for(let i=2;i<=4;i++)s.books[i]={...s.books[1],id:++s.seq}
 a.agency.offers=[2,3,4].map(id=>({id,source:'传信',t:w.t}))
 const r=reply(w,ticket)
 assert.equal(r.offers,2)
 assert.equal(a.agency.letter.id,r.id)
 assert.deepEqual(a.agency.offers.map(q=>q.id),[2,3,4])
 w.t++
 for(const id of [2,3,4,r.id]){
  const q=invitation(w,a.agency)
  assert.equal(q.id,id)
  switchNext(w,a.agency,q,{})
 }
 assert.equal(a.agency.v,1)
 assert.equal(s.counts.declined,4)
})
test('no delivery bypasses guest validation, declined or invalid mail still leaves an outcome',()=>{
 for(const out of [{decline:'证据不足'}, {...method,code:'x=>({pick:77})'}]){
  const {w,ticket,s}=scene()
  const r=deliverStudy(w,ticket,34,out,{name:'local'})
  assert(!r.id)
  assert.equal(s.counts.answers,1)
  assert.equal(s.postcards[0].result,r.result)
  assert.equal(s.seq,1)
 }
})
