import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hungryReport,followMeal,sequel} from '../core/aftercare.mjs'
import {longerRoutes,continueLesson,inspectTail,verifyContinuation} from '../core/outlook.mjs'
import {compileLearner} from '../core/autodidact.mjs'
import {describeAudit,compileAudit} from '../core/experimenter.mjs'
import {compileRefuge} from '../core/refuge.mjs'
import {run} from '../core/rules.mjs'
import {checkField} from '../core/field-check.mjs'
import {reviewRisk} from '../core/learning.mjs'

test('真实追踪独立于假想路线，存读档和死亡都不把经验交给继任者',()=>{
 const j={person:1,life:1,version:'V1'}
 let w={t:42,river:{schema:50},reviewRuns:{V1:{evaluator:j}}},a={life:1,id:1,food:16,water:80,hp:90,act:'等候'}
 const past={used:5,begin:30,end:42,facts:{hungry:true,ate:false}}
 hungryReport(w,a,j,past)
 for(w.t=43;w.t<=78;w.t++){
  if(w.t===51){a.act='领粮';a.food=52}
  if(w.t===55)[w,a]=structuredClone([w,a])
  followMeal(w,a)
 }
 const end=sequel(w.reviewRuns.V1.evaluator)
 assert.equal(end.elapsed,36)
 assert.equal(end.meal,21)
 assert.equal(end.low,8)
 assert.equal(end.how,'领粮')
 assert.equal(end.done,'看满两天')
 assert.equal(a.aftermath,undefined)
 w.t=85;hungryReport(w,a,j,{...past,begin:73,end:85})
 a.life++;w.t++;followMeal(w,a)
 assert.equal(a.aftermath,undefined)
 assert.equal(j.follow.through,85)
})
test('具有可执行验法但缺说明时仅按编译结果计算，未知选项即使重复仍拒绝',()=>{
 const compiled=compileAudit('f=>f.dry?["重想","干渴"]:["再看","伤后"]')
 assert.match(describeAudit(compiled),/128 种会提议重想，128 种会继续观察/)
 assert.equal(describeAudit({...compiled,error:'上一稿'}),undefined)
 const receipt={}
 assert.deepEqual(compileRefuge('x=>["回营","回营","回营","回仓","沿水","求助"]',receipt),
  compileRefuge('x=>["回营","回仓","沿水","求助"]'))
 assert.equal(receipt.repeated,128)
 assert.throws(()=>compileRefuge('x=>["回仓","回仓","任意"]',{}))
 assert.throws(()=>checkField('x=>x.inSight?x.unknownNearby:{action:"默认"}'))
 checkField('x=>x.inSight&&x.separation<2?{action:"避战",target:x.nearby[0].p}:{action:"默认"}')
})
const learn='f=>f.hungry&&!f.ate?x=>({action:"探索"}):null'
const change={learn,source:compileLearner(learn).branches[0],from:'V5',facts:{hungry:true,ate:false}}
test('本人重写一次短行程，停止条件与候选程序无关，不能凭空找到粮仓',()=>{
 const routes=longerRoutes({id:1},change)
 assert.equal(routes.length,3)
 const {proposal,proof}=routes[0]
 const x={state:{},sites:[],food:18,water:30,choices:{},hour:30}
 const invoke=()=>run(proposal.code,x)
 assert.equal(invoke().action,'默认')
 x.sites.push({k:'store',actions:['避寒'],d:6,p:1025})
 assert.equal(invoke().action,'默认')
 x.sites[0].actions.push('入仓')
 assert.equal(invoke().target,1025)
 x.state=invoke().state
 x.hour+=12
 assert.equal(invoke().action,'默认')
 assert.equal(proof.changed,64)
 assert.equal(longerRoutes({id:1,policy:{from:4}},change).length,0)
})

function journey(meal,step,hours=48){
 const timeline=[],route=[],score=[]
 for(let i=0;i<=hours;i++){
  timeline.push(i===meal?'进食':'寻找')
  route.push([step*i,4])
  score.push([100,meal<=i?70:15,90])
 }
 return {hours,danger:Math.min(meal,hours),low:Math.min(meal,hours),dry:0,turns:0,wait:0,work:0,delivered:0,
  relayDelivered:0,score,route,timeline,uses:5}
}
test('十二小时内打平，可以追踪后果。晚出发时输掉的提案不得采纳，没经历的未来不能参加选法',()=>{
 const owner={id:1,life:1,method:'V5',policy:{off:true}}
 const source={river:{schema:50},t:150,people:[owner]}
 const old={reproduced:true,at:100,length:12,before:journey(27,0,12),after:journey(27,0,12)}
 const recall={source:{t:100,people:[{...owner,policy:{}}]},lesson:{v:'V5'}}
 const report={},advance=w=>w.t++
 let calls=0
 const walk=(w,id,d,v,h)=>{
  calls++
  assert.equal(h,48)
  return {at:w.t,before:journey(27,0),neutral:journey(29,1),after:journey(w.t===100?22:45,2)}
 }
 const evaluate=()=>continueLesson(source,1,change,old,recall,report,'v',walk,advance)
 source.t=148
 assert.equal(evaluate(),undefined)
 assert.equal(calls,0)
 source.t=149
 assert.equal(evaluate(),undefined)
 assert.match(report.later.rejected,/晚一小时/)
 assert.equal(report.later.shift.after.meal,45)
 assert.equal(report.later.runs.length,3)
 const later=walk(recall.source,1,null,null,48)
 const lesson={...old,after:journey(22,2,12)}
 assert.ok(verifyContinuation({later},lesson))
 lesson.after.route[3][0]+=2
 assert.equal(verifyContinuation({later},lesson),false)
 assert.equal(inspectTail(lesson.after).meal,null)
 lesson.after.withdrawn={at:112}
 assert.match(reviewRisk(lesson),/放弃/)
})
