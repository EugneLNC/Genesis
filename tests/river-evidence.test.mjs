import test from 'node:test'
import assert from 'node:assert/strict'
import {add} from '../core/world.mjs'
import {openWorld} from '../core/rivers.mjs'
import {reviewWriter,reviewView} from '../core/learning-evidence.mjs'
import {program,checkMethod} from '../core/agency-methods.mjs'
import {startAgency,mindOf} from '../core/agency-circles.mjs'
import {practiceBatch,beginWork,testHands} from '../core/workbench.mjs'
import {agencyPlans} from '../core/agency.mjs'

const code='x=>({pick:0})'
const build=(id,raw,parent=1,extra={})=>({...program({title:'试法',idea:'先看看',code,learn:'u=>null',...raw}),id,parent,source:'会面',depth:1,paired:0,distinct:0,uses:0,choices:0,...extra})
function settlement(){
 const w=openWorld({map:'empty',offline:true})
 const s=startAgency(w,build(1))
 const a=add(w,'human',w.focus)
 const h=mindOf(w,a)
 return {w,a,s,h}
}
const validate=m=>{checkMethod(m);testHands(m)}
test('the shadow cannot peek at the outcome just added to the actor’s experience',()=>{
 const {w,a,s,h}=settlement()
 // This parent spots an in-place change even for a full rolling history.
 const old='x=>({pick:x.work&&x.practice.some(z=>z.kind==="伐木")?2:0})'
 s.books[2]=build(2,{code:old})
 s.books[3]=build(3,{code:'x=>({pick:x.work?2:0})'},2,{model:{name:'offline'}})
 h.v=3;h.practice=Array.from({length:12},()=>({kind:'收割',pick:0}))
 beginWork(w)
 const real=practiceBatch(w,a,a.p,'tree',3,3)
 const result=reviewView(s)
 const b=result.work[0]
 assert.equal(b.before,'削薄片')
 assert.equal(b.after,'楔开厚料')
 assert.equal(b.qty,real)
 assert.equal(h.practice.length,12)
 assert.equal(h.practice.filter(q=>q.kind==='伐木').length,1)
 assert.deepEqual(result.drafts.map(m=>[m.parentTest.n,m.parentTest.changed]),[[1,1]])
 practiceBatch(w,a,a.p,'tree',3,3)
 assert.equal(s.books[3].parentTest.changed,1)
 assert.equal(s.books[3].parentTest.n,2)
})
test('the two learners see exactly the same notes and decision source, not each other’s future outcomes',()=>{
 const {w,a,s,h}=settlement()
 const old=build(2,{learn:'u=>u.notes[0]?.report==="看见三次"?{code:"x=>({pick:x.work?1:0})",title:"切",idea:"先切"}:null'})
 const revised=build(3,{learn:'u=>({code:"x=>({pick:x.work?2:0})",title:"劈",idea:"先劈"})'},2,{model:{name:'offline'},learnChanged:true})
 const product=build(4,{code:'x=>({pick:x.work?2:0})'},3)
 Object.assign(s.books,{2:old,3:revised,4:product})
 reviewWriter(w,product,revised,{p:a.p,notes:[{report:'看见三次'}],returns:[]},validate)
 assert.equal(s.inspection.writers[0].status,'different')
 assert.equal(product.teacher,3)
 assert.equal(revised.generated,1)
 h.v=4
 beginWork(w)
 const real=practiceBatch(w,a,a.p,'field',3,3)
 const v=reviewView(s)
 const r=v.work.find(x=>x.kind==='writer')
 assert.equal(r.after,'连秆打')
 assert.equal(r.before,'齐腰割')
 assert.equal(r.qty,real)
 assert.equal(v.work.find(x=>x.kind==='parent').before,'兜穗收')
 assert.equal(s.craft.n,1)
 assert.equal(s.craft.store.cargo,real)
 assert.equal(h.practice.length,1)
 assert(!JSON.stringify(v).includes('x.work'))
})
test('a malformed prior writer cannot create an advantage and does not block a valid proposal',()=>{
 const {w,s}=settlement()
 s.books[2]=build(2,{learn:'u=>{throw 1}'})
 s.books[3]=build(3,{},2,{learnChanged:true})
 const m=s.books[4]=build(4,{code:'x=>({pick:x.work?1:0})'},3)
 reviewWriter(w,m,s.books[3],{notes:[],returns:[]},validate)
 assert.equal(s.inspection.writers[0].status,'incompatible')
 assert.equal(s.inspection.twins.length,0)
 assert.equal(s.counts.errors,0)
})
test('an ordinary decision can be compared too without actually executing a second action or disclosing a private thought',()=>{
 const {w,s,h,a}=settlement()
 s.books[2]=build(2,{code:'x=>({pick:x.work?0:1,why:"private thought"})'},1,{model:{name:'offline'}})
 const p=[{a,action:'觅食',target:a.p}]
 h.v=2
 agencyPlans(w,p,()=>[])
 const v=reviewView(s)
 assert.equal(p[0].action,'等待')
 assert.equal(v.acts[0].before,'觅食')
 assert.equal(v.acts[0].after,'等待')
 assert.equal(s.counts.choices,1)
 assert(!JSON.stringify(v).includes('private thought'))
})
