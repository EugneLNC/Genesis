import test from 'node:test'
import assert from 'node:assert/strict'
import {add} from '../core/world.mjs'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {startAgency,mindOf,invitation,switchNext,note,meetings,nextCircle,publicStudy,
 finishCircle,renewal,bequest,offer} from '../core/agency-circles.mjs'
import {amendment,program,checkMethod} from '../core/agency-methods.mjs'
import {collectiveView} from '../core/agency-view.mjs'
import {sample,yieldRate,practiceBatch,beginWork} from '../core/workbench.mjs'
import {recall} from '../core/common-records.mjs'
import {agencyPlans,agencyContact} from '../core/agency.mjs'
import {record,trial,setLearning} from '../core/learning-study.mjs'
import {readMethod} from '../core/agency-prompt.mjs'
const root={title:'试',idea:'从头试',code:'x=>({pick:0})',learn:'u=>null'}
const later={title:'小组',idea:'试另一种',code:'x=>{if(x.work)return {pick:1};return {pick:0}}'}
function scene(code=root){
 const w=openWorld({map:'empty',offline:true})
 const s=startAgency(w,code)
 const p=w.focus
 for(let i=-20;i<=20;i++){w.tiles[p+i]=4;w.items[p+i]='';w.river.soil[p+i]=10}
 const people=[p,p+1,p+2,p+16].map(q=>add(w,'human',q))
 const minds=people.map(a=>mindOf(w,a))
 const talk=(i,detail={})=>note(w,minds[i],{study:{question:'怎么办',report:'这批不好',seek:true,...detail}},minds[i].v)
 const gather=()=>meetings(w,people.map(a=>({a})),()=>people)
 return {w,s,p,people,minds,talk,gather}
}
test('cosmetic edits, parameter tuning, sample tables and new programs have separate meanings',()=>{
 const compare=(a,b)=>amendment(program({...root,code:a}),program({...root,code:b}))
 assert.equal(compare('x=>({pick:x.draw<.8?1:0,why:"一般"})','m=>({pick:m.draw<.3?2:0,why:"着急"})').changed,false)
 assert.equal(compare('x=>({pick:0})','x=>({pick:0}) /* hello */').changed,false)
 const a='x=>{const found=[];return {pick:0}}'
 const b=a.replace('[]','[{"wood":"leaf","score":4}]')
 const d=compare(a,b)
 assert.ok(d.changed&&d.exampleChanged&&!d.decisionChanged&&!d.learnChanged)
 assert.equal(compare(b,b.replace('4','6')).changed,false)
 assert.equal(compare(a,later.code).decisionChanged,true)
 const f=t=>program({...root,code:'x=>({pick:x.work?x.work.options.indexOf("'+t+'"):0})'})
 assert.equal(amendment(f('摘'),f('摇')).changed,false)
 const voted=amendment(f('摘'),f('摇'),[{samples:[{what:'摇'}]}])
 assert.equal(voted.exampleChanged,true);assert.equal(voted.decisionChanged,false)
 const r=amendment(program(root),program({...root,learn:'y=>{if(!y.notes.length)return null;return null}'}))
 assert.equal(r.decisionChanged,false);assert.equal(r.learnChanged,true)
 assert.throws(()=>program({...root,code:'x=>{return fetch("hello")}'}))
 assert.throws(()=>checkMethod(program({...root,code:'x=>({pick:940})'})))
 assert.throws(()=>checkMethod(program({...root,code:'x=>({pick:0,memory:{constructor:12}})'})))
})
test('incomplete, duplicated and truncated protocol replies do not create partial programs',()=>{
 const response=(content,finish_reason='stop')=>({choices:[{message:{content},finish_reason}]})
 const m=['[TITLE]',root.title,'[IDEA]',root.idea,'[DECIDE]',root.code,'[LEARN]',root.learn,'[END]'].join('\n')
 assert.deepEqual(readMethod(response(m)),root)
 assert.throws(()=>readMethod(response(m,'length')))
 assert.throws(()=>readMethod(response(m.slice(0,-5))))
 assert.throws(()=>readMethod(response(m.replace('[TITLE]','[DECIDE]'))))
 assert.throws(()=>readMethod(response(m+'\n[END]')))
 assert.deepEqual(readMethod(response('[DECLINE] 证据不足')),{decline:'证据不足'})
})
test('two voluntary witnesses in range are required; a reply is an offer, not a global installation',()=>{
 const {w,s,people:[a,b,c,d],minds:[h,j],talk,gather}=scene()
 h.memory={private:'不能进入公开研究'}
 h.practice=[{kind:'采集',what:'折',pick:0,quality:62,sign:'干'}];h.fresh=1
 talk(0);talk(3);gather()
 assert.equal(s.meet,0)
 talk(1);gather()
 const r=nextCircle(w)
 assert.equal(r.members.length,2);assert.equal(r.notes[0].samples.length,1)
 assert.equal(h.fresh,0)
 assert.equal(nextCircle(w,x=>x===r),undefined)
 const text=JSON.stringify(publicStudy(w,r))
 for(const word of ['不能进入','members','memory',a.name,b.name,c.name,d.name])assert.ok(!text.includes(word))
 const ans=finishCircle(w,r,later,{name:'offline'})
 assert.equal(ans.offers,2);assert.equal(s.counts.branches,1);assert.equal(s.counts.learns,0)
 assert.equal(invitation(w,h),null);assert.equal(h.v,1)
 assert.equal(c.agency.offers,undefined);assert.equal(d.agency.offers,undefined)
 assert.equal(finishCircle(w,r,later).id,undefined)
 w.t++
 switchNext(w,h,invitation(w,h),{adopt:true})
 switchNext(w,j,invitation(w,j),{})
 assert.equal(h.v,2);assert.equal(j.v,1)
 assert.equal(s.counts.accepted,1);assert.equal(s.counts.declined,1)
 assert.equal(s.counts.starts,0)
 practiceBatch(w,a,a.p,'tree',3,3)
 assert.equal(s.counts.starts,1)
 assert.equal(s.books[2].results.n,1)
 assert.equal(s.craft.recent[0].pick,1)
 assert.equal(s.craft.recent[0].formerHand,'削薄片')
 switchNext(w,h,null,{drop:true})
 assert.equal(h.v,1)
 assert.equal(s.counts.drops,1)
 const view=JSON.stringify(collectiveView(w,2))
 assert.ok(!view.includes('不能进入')&&!view.includes('members'))
})
test('the same group may decline outside study and keep their findings local',()=>{
 const {w,s,talk,gather,people}=scene()
 talk(0,{seek:false,retell:false});talk(1,{seek:false})
 gather()
 assert.equal(s.counts.met,1)
 assert.equal(nextCircle(w),undefined)
 assert.equal(s.records[0].notes.length,1)
 assert.deepEqual(recall(w,[people[2]],[]),[])
 w.t=1
 assert.equal(recall(w,[people[0],people[1]],[]).length,1)
 w.t=130;assert.equal(recall(w,[people[1]],[]).length,0)
})
test('no late method can be given to a new life, a deceased person or a stranger',()=>{
 const {w,s,talk,gather,people}=scene()
 talk(0);talk(1);gather()
 const job=nextCircle(w)
 people[0].life++;renewal(w,people[0],'none')
 people[1].dead=true
 assert.equal(nextCircle(w),undefined)
 assert.throws(()=>publicStudy(w,job))
 assert.equal(finishCircle(w,job,later).id,undefined)
 assert.equal(s.counts.stale,1)
 assert.equal(s.seq,1)
})
test('retaining a method and retaining autobiographical memory are independent',()=>{
 const {w,s,minds:[h],people:[a,b],talk,gather}=scene()
 talk(0);talk(2);gather()
 finishCircle(w,nextCircle(w),later)
 w.t++
 switchNext(w,h,invitation(w,h),{adopt:true})
 h.memory={private:'一段见闻'}
 bequest(w,b,[a]);assert.equal(b.agency.offers?.length,undefined)
 h.uses=2
 bequest(w,b,[a])
 assert.equal(b.agency.offers[0].source,'家传')
 assert.equal(b.agency.v,1);assert.deepEqual(b.agency.memory,{})
 a.life++;renewal(w,a,'strategy')
 assert.equal(a.agency.v,2);assert.deepEqual(a.agency.memory,{})
 assert.equal(s.counts.carried,1)
})
test('a faulty candidate cannot freeze a real hour, even after it passed the interface tests',()=>{
 const {w,s,people:[a],minds:[h],talk,gather}=scene()
 talk(0);talk(1);gather()
 const ans=finishCircle(w,nextCircle(w),{...later,code:'x=>x.marker||x.memory.breakIt?{pick:700}:({pick:0})'})
 assert.equal(ans.id,2)
 w.t++;switchNext(w,h,invitation(w,h),{adopt:true})
 h.memory={breakIt:true}
 const plan={a,e:{},action:'探索',target:a.p}
 const list=[plan]
 agencyPlans(w,list,()=>[])
 assert.equal(list[0],plan)
 assert.equal(h.v,1);assert.equal(s.counts.errors,1)
 assert.ok(s.books[2].error)
 w.t=10
 assert.equal(offer(w,a,2,'传信'),true)
 w.t++;switchNext(w,h,invitation(w,h),{adopt:true})
 h.memory={breakIt:true}
 const got=practiceBatch(w,a,a.p,'rock',2,2)
 assert.ok(got>0&&got<=2)
 assert.equal(h.v,1);assert.equal(s.craft.n,0);assert.equal(s.craft.errors,1)
})

test('an unworkable counterfactual cannot replace a successful choice or reset the worker',()=>{
 const {w,s,minds:[h],people:[a],talk,gather}=scene({...root,code:'x=>({pick:x.memory.bad?70:0})'})
 talk(0);talk(1);gather()
 finishCircle(w,nextCircle(w),later)
 w.t++;switchNext(w,h,invitation(w,h),{adopt:true})
 h.memory={bad:1}
 beginWork(w)
 practiceBatch(w,a,a.p,'tree',3,3)
 assert.equal(h.v,2);assert.equal(h.practice.at(-1).pick,1)
 assert.equal(h.memory.bad,1)
 assert.equal(s.craft.n,0)
 assert.equal(s.craft.shadowErrors,1)
})
test('three whole histories are repeatable, bounded and cannot modify the observed world',()=>{
 const w=openWorld({seed:123,agency:true,offline:true})
 for(let t=0;t<11;t++)step(w)
 const before=structuredClone(w)
 const r=trial(w,25)
 assert.equal(r.start,11);assert.equal(r.end,36)
 assert.equal(r.branches.length,3)
 assert.equal(r.branches[0].writes,0);assert.equal(r.branches[1].writes,0)
 for(const c of r.branches){
  assert.equal(c.misses,0);assert.equal(c.t,36)
  assert.equal(c.quality,c.n?Math.round(100*c.kept/c.n)/100:null)
 }
 assert.deepEqual(w,before)
 assert.deepEqual(trial(w,25),r)
 assert.throws(()=>setLearning(w,'not-a-mode'))
})
test('material properties vary by place and season; shadows cost no physical units',()=>{
 const {w,s,p,people:[a],minds:[h]}=scene({...root,code:'x=>({pick:x.work&&x.practice.length?2:0})'})
 const first=sample(w,p,'tree')
 assert.ok(first.work.kind&&first.work.options.length>=3)
 for(let i=0;i<3;i++)assert.ok(yieldRate(first,i)>=0&&yieldRate(first,i)<=100)
 w.t=170
 assert.deepEqual(first,sample(w,p,'tree'))
 let varied=false
 for(let t=0;t<8;t++){
  if(sample({...w,t:t*168},p,'field').resistance!==sample(w,p,'field').resistance)varied=true
 }
 assert.ok(varied)
 const prior=record(w)
 beginWork(w)
 let total=0
 for(let i=0;i<8;i++)total+=practiceBatch(w,a,p,'tree',3,3)
 assert.equal(a.wood,0)
 assert.equal(s.craft.n,7);assert.equal(s.craft.recalled,1)
 assert.ok(total>=8&&total<=24)
 assert.equal(h.practice.length,8)
 assert.equal(h.practice[0].pick,0)
 assert.equal(h.practice[1].pick,2)
 assert.equal(record(w).n-prior.n,7)
 assert.equal(s.craft.store.cargo,s.craft.recent.reduce((sum,r)=>sum+r.qty,0))
 assert.equal(s.craft.store.cn,s.craft.recent.reduce((sum,r)=>sum+r.expected,0))
 assert.equal(s.craft.before,7*yieldRate(first,0))
 assert.equal(s.craft.kept,yieldRate(first,0)+6*yieldRate(first,2))
})
test('food passes only between live neighbors and cannot be double-spent',()=>{
 const {w,s,people:[a,b]}=scene()
 a.bag=1
 const z={a,thought:{life:a.life,v:1},action:'分食',peer:b.id,life:b.life}
 b.p+=10;agencyContact(w,z);assert.equal(a.bag,1)
 b.p-=10;b.life++;agencyContact(w,z);assert.equal(a.bag,1)
 b.life--
 agencyContact(w,z);agencyContact(w,z)
 assert.equal(a.bag,0);assert.equal(b.bag,1);assert.equal(s.counts.gifts,1)
})
