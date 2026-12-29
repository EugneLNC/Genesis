import test from 'node:test'
import assert from 'node:assert/strict'
import {pupilReview,pupilEdition,borrowed,ownObservation,finishPupil,blankWriter} from '../core/pupil.mjs'
import {nextLife,startWatch} from '../core/learning.mjs'
import {incident} from '../core/review.mjs'
import {localRevision,compileLearner,revisionRisk} from '../core/autodidact.mjs'
import {nextReview} from '../core/automation.mjs'
import {offerTurn,settleTurn} from '../core/opportunity.mjs'
import {candidates} from '../core/second-thought.mjs'

function testClass(lesson=true,schema=72){
 const f={teacher:'阿留',teacherLife:4,version:'V4',from:2,stage:'试用',confidence:80}
 const p={since:50,from:2,origin:8,originLife:1,name:'过冬',uses:lesson?3:0,code:'x=>({action:"探索"})'}
 const a={id:1,kind:'human',life:2,act:'探索',stories:[],hp:85,food:12,water:76,p:517,method:'V4',policy:p,beliefs:[f]}
 const w={river:{schema},epoch:1,people:[a],requests:[],events:[],pending:[],t:100}
 const r={source:'同伴',why:'观察结束',life:2,version:'V4',applied:lesson?92:0,
  assay:{used:p.uses,hurt:lesson?15:0,turns:0,wait:0,ate:0,course:Array(12).fill([517,'探索',85,12,76]),handoffs:{food:4,water:0}},
  opportunity:{used:p.uses,delegated:4},after:{hours:12,low:7,dry:0}}
 return {w,a,p,f,r}
}
function draft(lesson=true){
 const z=testClass(lesson),{w,a,r}=z
 const ask=pupilReview(w,a,r)
 assert.ok(ask.localOnly)
 incident(w,a,'试行受挫',ask)
 w.t+=2
 assert.equal(nextReview(w),undefined)
 const {change}=localRevision(w)
 return {...z,x:change,record:{at:w.t,local:change,comparison:{pupilDeclined:true}}}
}

test('同伴只传行动。学徒从空白开始，凭自己的后果写第一段学法',()=>{
 const {a,x}=draft()
 const q=blankWriter(a,x)
 assert.ok(q&&!q.branches.length)
 assert.throws(()=>compileLearner(x.learn))
 const origin=ownObservation(a,x.pupil,x.from,x.at)
 assert.equal(origin.used,3)
 const b={timeline:['探索','探索'],low:7,score:[[100,18],[85,12]]}
 const plans=candidates(a,x,{lesson:{origin,reproduced:true,before:b,after:b}})
 assert.ok(plans.length)
 for(const p of plans){
  const writer=compileLearner(p.proposal.learn)
  assert.notEqual(writer.plan,q.plan)
  assert.ok(writer.plan.includes('-'))
  assert.equal(writer.branches.some(s=>s===a.policy.code),false)
  assert.equal(p.proposal.code.includes('517'),false)
 }
 assert.equal(a.method,'V4')
})

test('学徒遇见反复放手也会重想，不把没做过的事当作实绩',()=>{
 const {w,a,x}=draft(false)
 const h=ownObservation(a,x.pupil,x.from,x.at)
 assert.equal(h.used,0)
 assert.deepEqual(h.miss,{hungry:true,dry:false,times:4})
 assert.ok(h.detail.includes('没用上'))
 assert.equal(pupilEdition(w,a,{...w.requests[0],localOnly:false}),undefined)
 assert.match(revisionRisk({lesson:{before:{low:7},after:{uses:0,delegated:4,low:1},reproduced:true,origin:h,first:{}}}),/放手/)
})

test('老师、授课时刻、原作者和本人生次必须和当时相同，复活后不接续旧试验',()=>{
 const {a,x}=draft()
 const mark=x.pupil
 for(const k of ['person','life','since','teacher','author','originLife']){
  const other={...mark,[k]:mark[k]+1}
  assert.equal(borrowed(a,other,x.from),false)
  assert.equal(ownObservation(a,other,x.from,x.at),undefined)
 }
 assert.equal(ownObservation(a,mark,'V5',x.at),undefined)
 assert.equal(ownObservation(a,mark,x.from,x.at+1),undefined)
 nextLife(a,false)
 assert.equal(a.policy.study,undefined)
})

test('有意放手和没有机会必须分开。尚有粮、水、正在战斗或排班未轮到时不启动',()=>{
 const {w,a}=testClass(false)
 const both=()=>Object.assign(offerTurn(w,a),{delegated:true,need:3})
 const settle=()=>settleTurn(w,a,{before:[11,76]},startWatch)
 settle()
 both().opponent=true;settle()
 both().need=0;settle()
 both().delegated=false;settle()
 assert.equal(a.evidence,undefined)
 both();settle()
 assert.equal(a.evidence.source,'同伴')
 assert.deepEqual(a.evidence.assay.handoffs,{food:1,water:1})
 assert.equal(a.evidence.opportunity.used,0)
})

test('中断、授课前、已撤回和非连续短缺不构成学习样本，旧版规则不变',()=>{
 for(const except of [z=>z.r.assay.handoffs.food=1,z=>z.w.fixedRoutines=true,z=>z.w.river.schema=71,
  z=>z.r.why='被新计划替代',z=>z.a.guide={},z=>z.r.assay.course.pop(),z=>z.a.life++,z=>z.p.since=89,
  z=>z.p.off=true,z=>z.a.hp=0,z=>z.a.food=28,z=>z.r.opportunity.delegated=2,z=>z.f.retracted=true]){
  const z=testClass(false)
  except(z)
  assert.equal(pupilReview(z.w,z.a,z.r),undefined)
 }
 const {w,a,r}=testClass()
 assert.ok(pupilReview(w,a,r))
 assert.equal(pupilReview(w,a,r),undefined)
 w.t+=145
 assert.ok(pupilReview(w,a,r))
})

test('复盘结束可以另创，失败不会替老师撤回原说法',()=>{
 const {w,a,record,f,p}=draft()
 finishPupil(w,a,record,'V9','')
 assert.equal(f.stage,'自行改写')
 assert.equal(record.pupilResult.at,100)
 assert.equal(f.reconsider.next,'V9')
 assert.equal(p.study.course,undefined)
 finishPupil(w,a,record,'V10','重复')
 assert.equal(f.reconsider.next,'V9')
 assert.equal(f.retracted,undefined)
})

test('仅完整试验且没有后续新实践才可放弃。过期或出错的报告不得覆盖本人行动',()=>{
 for(const except of [z=>z.record.evaluated=false,z=>z.w.t+=73,z=>z.p.uses++,z=>z.a.fallback={},z=>z.a.guide={},
   z=>z.a.idea={},z=>z.a.evidence={},z=>z.a.dead=true,z=>z.record.comparison={} ]){
  const z=draft()
  z.record.evaluated=true
  except(z)
  finishPupil(z.w,z.a,z.record,'V8','未采用')
  assert.equal(z.a.method,'V4')
  assert.ok(!z.record.personalDecision)
 }
 const {w,a,record,f}=draft()
 record.evaluated=true
 finishPupil(w,a,record,'V8','控制组更好')
 assert.ok(record.personalDecision)
 assert.equal(f.reconsider.back,true)
 assert.equal(a.method,'root')
 assert.equal(f.stage,'不合用')
 assert.equal(f.retracted,undefined)
})
