import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {add,plan} from '../core/world.mjs'
import {restPlan} from '../core/rhythm.mjs'
import {acceptPolicy} from '../core/ai.mjs'
import {chooseAudit} from '../core/experimenter.mjs'
import {registerReview} from '../core/review.mjs'
import {decidePlan} from '../core/knowledge.mjs'
import {startWatch,markAction,observeResult} from '../core/learning.mjs'
import {beginShift,turnDue} from '../core/opportunity.mjs'

const wait="x=>'等待'",pass="x=>'默认'"
function valley(schema=54){
 const w=openWorld({map:'valley',n:20,offline:true,seed:751})
 w.river.schema=schema
 const a=w.people[0]
 a.hp=90;a.food=92;a.water=96
 return w
}
function teach(w,code=wait){
 const a=w.people[0],out={name:'守候',summary:'等候同行者',method:'核对等待',code,
  audit:"x=>x.wait?['重想','伤后']:['保留','干渴']"}
 registerReview(w,a,'V1',chooseAudit(w,a,out,{}))
 acceptPolicy(w,a,out,'V1')
 startWatch(w,a,out.name,'本能',out.summary,'AI','V1')
 return a
}
function sum(s,h){
 assert.equal(s.hours,h)
 assert.equal(s.hours,s.skipped+s.missed+s.offered)
 assert.equal(s.offered,s.delegated+s.overruled+s.failed+s.used)
}
function settle(w,a,z){
 z.e??={}
 a.act=z.action
 markAction(w,a,z)
 observeResult(w,a,z)
}

test('同一位居民、同样的活人负荷，逝者不再让他每天只能想一次；旧世界沿用原班次',()=>{
 for(const schema of [53,54]){
  const w=valley(schema),a=teach(w)
  // No other actor is simulated here. These rows model old census entries only.
  for(let i=0;i<2500;i++)w.people.push({id:i+100,dead:true})
  for(w.t=1;w.t<=12;w.t++)settle(w,a,plan(w,a,[]))
  const entry=w.reviewRuns.V1
  assert.equal(entry.evaluator.last.used,schema===54?12:1)
  if(schema===53){
   assert.equal(a.policy.opportunity,undefined)
   assert.equal(entry.outcome.opportunity,undefined)
  }else{
   sum(entry.outcome.opportunity,12)
   assert.equal(entry.outcome.opportunity.used,12)
   assert.equal(entry.evaluator.last.requested,true)
  }
 }
})

test('2482 人排班，先吃随身粮，下一次自然决策补试；只等两次不够提出重想',()=>{
 const w=valley(),a=teach(w),entry=w.reviewRuns.V1
 for(w.t=1;w.t<=12;w.t++){
  beginShift(w,2482)
  a.bag=w.t===1?1:0;a.food=w.t===1?34:92
  const z=plan(w,a,[])
  if(w.t===1)assert.equal(z.action,'进食')
  settle(w,a,z)
  if(w.t<12)assert.equal(entry.evaluator.last,undefined)
 }
 const s=entry.outcome.opportunity
 sum(s,12)
 assert.deepEqual([s.firstOffer,s.firstUse,s.lastOffer,s.used,s.missed,s.skipped],[2,2,7,2,1,9])
 assert.equal(entry.evaluator.last.used,s.used)
 assert.equal(entry.evaluator.last.facts.wait,false)
 assert.equal(entry.evaluator.last.requested,undefined)
 assert.equal(entry.evaluator.last.course.length,12)
 assert.deepEqual(entry.opportunity,s)
 assert.equal(a.lastResult.after.hours,12)
})

test('大城错过夜班后保留机会，判断后不重复占位，新生命重新排班',()=>{
 const w=valley(),a=teach(w)
 w.t=24;beginShift(w,3000)
 settle(w,a,plan(w,a,[]))
 for(w.t=25;w.t<=30;w.t++){
  beginShift(w,3000)
  assert.equal(turnDue(w,a),true)
  settle(w,a,{action:'就寝',sleeping:true})
 }
 beginShift(w,3000)
 settle(w,a,plan(w,a,[]))
 assert.equal(a.policy.opportunity.used,2)
 assert.equal(a.policy.opportunity.missed,6)
 w.t++;beginShift(w,3000)
 assert.equal(turnDue(w,a),false)
 a.life++
 assert.equal(turnDue(w,a),true)
 settle(w,a,plan(w,a,[]))
 sum(a.policy.opportunity,1)
 assert.equal(w.reviewRuns.V1.opportunity.used,2)
})

test('实况睡眠不受试用干扰，主动放手保留本能，不算成功也不送给验法',()=>{
 const original=openWorld({map:'empty',offline:true,seed:751})
 original.river.schema=54
 const b=add(original,'human',original.focus)
 b.food=96;b.water=95;b.hp=94
 original.t=47
 b.intentAt={t:47,life:b.life,target:b.p,tribe:b.tribe||0}
 const w=structuredClone(original),a=teach(w,pass)
 assert.equal(restPlan({...w,t:48},a)?.sleeping,true)
 for(let i=0;i<12;i++){
  step(w);step(original)
  if(!i)assert.match(a.act,/就寝|歇息/)
  assert.deepEqual([a.act,a.p,a.food,a.bag],[b.act,b.p,b.food,b.bag])
 }
 const entry=w.reviewRuns.V1,s=entry.outcome.opportunity
 sum(s,12)
 assert.ok(s.missed>0&&s.delegated>0)
 assert.equal(s.used,0)
 assert.equal(s.status,'主动放手')
 assert.equal(entry.evaluator.last,undefined)
 assert.equal(entry.outcome.applied,undefined)
 assert.equal(a.policy.uses,undefined)
})

test('第一次实际使用迟到，重新从落地当时记录连续 12 小时，存读档不丢失进度',()=>{
 const w=valley(),a=teach(w,"x=>x.hour<13?'默认':'等待'")
 for(let i=0;i<12;i++)step(w)
 const first=w.reviewRuns.V1.outcome.opportunity
 assert.equal(first.used,0)
 assert.equal(first.delegated,12)
 for(let i=0;i<5;i++)step(w)
 assert.equal(a.evidence.applied,13)
 const resumed=structuredClone(w)
 for(let i=0;i<7;i++){
  step(w);step(resumed)
  assert.deepEqual(w.reviewRuns,resumed.reviewRuns)
  assert.deepEqual(a.policy,resumed.people[0].policy)
  if(i<6)assert.equal(w.reviewRuns.V1.evaluator.last,undefined)
 }
 const entry=w.reviewRuns.V1,s=entry.outcome.opportunity
 sum(s,12);sum(entry.opportunity,24)
 assert.equal(entry.evaluator.last.begin,12)
 assert.equal(entry.evaluator.last.end,24)
 assert.equal(s.firstUse,13)
 assert.equal(s.used,entry.evaluator.last.used)
 assert.equal(first.used,0)
})

test('改去处理急事、执行受阻、不可达目标、主动交还本能分别记账',()=>{
 const w=valley(),a=teach(w)
 w.t=1
 a.food=15;a.bag=0;a.memory=[{p:a.p,k:'bean',t:1}]
 const urgent=plan(w,a,[])
 assert.equal(urgent.action,'觅食')
 settle(w,a,urgent)
 w.t++
 decidePlan(w,a,[],{},{});settle(w,a,{action:'交接',before:[15,96,0,2,0],policyChoice:false})
 w.t++
 a.policy.code="x=>({action:'采木',target:23})"
 assert.equal(decidePlan(w,a,[],{},{}),undefined)
 settle(w,a,{action:'探索'})
 w.t++
 a.policy.code=pass
 decidePlan(w,a,[],{},{});settle(w,a,{action:'探索'})
 const s=a.policy.opportunity
 sum(s,4)
 assert.deepEqual([s.overruled,s.failed,s.delegated,s.used],[1,2,1,0])
 assert.equal(a.evidence.applied,undefined)
})

test('亲历危险后主动撤回保留真实使用次数，下一版不顶替旧版的责任',()=>{
 const w=valley(),a=teach(w),p=a.policy
 a.fallback={policy:{code:pass,name:'本能',since:0},method:'V0'}
 for(w.t=1;w.t<=12;w.t++){
  a.food=16
  decidePlan(w,a,[],{},{})
  settle(w,a,{action:'等待',policyChoice:true})
 }
 const entry=w.reviewRuns.V1,s=entry.outcome.opportunity
 sum(s,12)
 assert.equal(s.used,12)
 assert.equal(s.withdrawn,1)
 assert.equal(s.status,'已撤回')
 assert.equal(entry.opportunity.withdrawn,1)
 assert.equal(p.opportunity.withdrawn,1)
 assert.equal(a.method,'V0')
 assert.equal(a.policy.opportunity,undefined)
 assert.equal(w.events.findLast(e=>e.type==='outcome').detail.opportunity.status,'已撤回')
 assert.ok(entry.rollback)
})

test('程序失效仅归给实际出错的版本；回退后的计划仍有首班',()=>{
 const w=valley(),a=teach(w)
 a.fallback={policy:{code:pass,name:'本能',since:0},method:'V0'}
 a.policy.code="x=>{throw Error('测试')}"
 w.t=1
 settle(w,a,plan(w,a,[]))
 const entry=w.reviewRuns.V1
 assert.deepEqual([entry.opportunity.failed,entry.opportunity.withdrawn],[1,1])
 assert.equal(a.method,'V0')
 assert.equal(a.policy.opportunity,undefined)
 assert.equal(turnDue(w,a),true)
})
