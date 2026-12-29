import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseAudit,assessField} from '../core/experimenter.mjs'
import {attachLearner,localRevision,revisionRisk} from '../core/autodidact.mjs'
import {registerReview,incident,reviewOrigin} from '../core/review.mjs'
import {nextReview} from '../core/automation.mjs'
import {selectLesson} from '../core/rehearsal.mjs'
import {offerTurn,settleTurn} from '../core/opportunity.mjs'
import {reviewRisk,startWatch} from '../core/learning.mjs'

function setup(schema=60){
 const a={id:1,p:689,life:1,food:11,water:84,hp:81,name:'阿原',act:'探索',kind:'human',method:'V2',policy:{since:15},stories:[]}
 const w={t:68,epoch:3,river:{schema},requests:[],people:[a],events:[],pending:[],reviewRuns:{}}
 const out={audit:'x=>["再看","空仓"]',learn:'f=>f.hungry?x=>x.bag?{action:"进食"}:null:null'}
 const audit=chooseAudit(w,a,out,{})
 attachLearner(audit,out)
 registerReview(w,a,a.method,audit)
 const entry=w.reviewRuns.V2
 return {a,w,entry,j:entry.evaluator}
}
const record=()=>({source:'AI',version:'V2',why:'观察结束',before:{low:1,dry:0},after:{hours:12,low:7,dry:0,wood:0,stone:0,delivered:0,handoffs:0},
 opportunity:{delegated:5,used:0},assay:{used:0,handoffs:{food:4,water:0},turns:0,wait:0,ate:0,hurt:0}})
test('饥饿时确实被问到且放手才开始观察。错过轮次、受阻和战斗不能代填',()=>{
 const {a,w}=setup()
 const offer=()=>Object.assign(offerTurn(w,a),{need:1,delegated:true})
 const settle=()=>settleTurn(w,a,{before:[13,84]},startWatch)
 settle()
 offer().opponent=true;settle()
 offer().delegated=false;settle()
 offer().need=0;settle()
 assert.equal(a.evidence,undefined)
 offer();settle()
 assert.equal(a.evidence.opportunity.delegated,1)
 assert.equal(a.evidence.assay.handoffs.food,1)
 assert.equal(a.evidence.assay.used,0)
 assert.equal(a.evidence.assay.food,13)
 assert.equal(a.evidence.applied,undefined)
})
test('短缺没有解除才可复查放手时机。不能串用同伴、前世或旧规则的记录',()=>{
 for(const change of [
  ({w})=>w.river.schema=59,({w})=>w.fixedRoutines=true,({j})=>j.life++,({a})=>a.policy.from=6,
  ({a})=>a.food=40,({r})=>r.opportunity.delegated=2,({r})=>r.assay.handoffs.food=1,({r})=>r.after.low=3,
  ({a})=>a.guide={},({a})=>a.dead=true,({r})=>r.opportunity.used=1,({r})=>r.applied=1]){
  const x=setup(),r=record();change({...x,r})
  assert.equal(assessField(x.w,x.a,x.entry,r),undefined)
  assert.equal(x.j.last,undefined)
 }
})
test('独立失利两次，保留原判断，只用本人留下的程序复查；请求精确指向本次，第三次放手不会串案',()=>{
 const {w,a,j,entry}=setup()
 const assess=()=>assessField(w,a,entry,record())
 assert.equal(assess(),undefined)
 assert.equal(j.last.used,0);assert.ok(j.last.miss)
 assert.equal(j.notebook,undefined)
 assert.equal(selectLesson(w,a,{previousVersion:a.method}),undefined)
 w.t+=24
 const ask=assess()
 assert.equal(ask.localOnly,true)
 assert.equal(j.last.reconsidered,true)
 incident(w,a,'试行受挫',ask)
 w.t+=3
 assert.equal(nextReview(w),undefined)
 const c=localRevision(w)
 assert.equal(c.change.at,92)
 assert.equal(c.change.from,'V2')
 w.t=116
 assess()
 const info=reviewOrigin({id:1,w,methods:[]},a,c,'试行受挫')
 assert.equal(info.lesson.end,92)
 assert.equal(info.lesson.miss.times,4)
 assert.equal(info.lesson.used,0)
 assert.equal(info.lesson.action,'再看')
})
test('候选须在原处境实际出手并缓解短缺，不能只靠改变路径或多一个工时过关',()=>{
 const before={low:6,dry:0,danger:6,score:[[60,12,70]],hours:12,turns:1,wait:1,delivered:0,relayDelivered:0,work:0}
 const compare=after=>({before,after:before,lesson:{first:{hour:1},reproduced:true,origin:{miss:{hungry:true}},before,after:{...before,uses:1,...after}}})
 assert.ok(revisionRisk(compare({low:4,uses:0,delegated:1})))
 assert.ok(revisionRisk(compare({turns:0,work:6})))
 assert.equal(revisionRisk(compare({low:4,danger:4})),'')
 const control={hours:12,score:[[70,22,44]]},risk={...control,score:[[70,15,44],[70,15,44]]}
 assert.equal(reviewRisk({before:control,after:risk}),'')
 assert.match(reviewRisk({before:control,after:risk,length:12,city:true}),/超过 1 小时/)
})
