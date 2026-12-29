import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare} from '../core/compare.mjs'
import {assessField} from '../core/experimenter.mjs'
import {Game} from '../core/game.mjs'
import {readAudit,compileAudit,chooseAudit,experimentName} from '../core/experimenter.mjs'
import {openWorld}from '../core/rivers.mjs'
import {step}from '../core/sim.mjs'
import {acceptPolicy,strategy}from '../core/ai.mjs'
import {registerReview,reviewOrigin,reviewView}from '../core/review.mjs'
import {startWatch}from '../core/learning.mjs'
import {nextReview}from '../core/automation.mjs'
import {compareBoth}from '../core/compare.mjs'
const sample={name:'观望',summary:'等候送粮',method:'观察等候时长',code:"x=>({action:'等待'})",audit:"x=>x.wait?['重想','伤后']:['保留','远行']"}
function setup(schema=31){
 const w=openWorld({map:'valley',n:20,seed:751,offline:true})
 w.river.schema=schema
 const a=w.people[0]
 a.food=92;a.water=96;a.hp=90
 const j=chooseAudit(w,a,sample,{previousVersion:a.method})
 registerReview(w,a,'V1',j)
 acceptPolicy(w,a,sample,'V1')
 startWatch(w,a,sample.name,'旧',sample.summary,'AI','V1')
 return {w,a,record:w.reviewRuns.V1}
}

test('居民按自己的程序复查亲历，只能从已落地的困境提出新一轮，不直接向外请求',()=>{
 const {w,a,record}=setup()
 const evaluated=record.evaluator
 assert.equal(evaluated.source,'AI')
 for(let i=0;i<11;i++)step(w)
 assert.equal(evaluated.last,undefined)
 step(w)
 const row=evaluated.last
 assert.deepEqual([row.end,row.used,row.test,row.action,row.requested],[12,12,'伤后','重想',true])
 assert.deepEqual(row.signals,['等待'])
 assert.equal(nextReview(w)?.reason,undefined)
 step(w);step(w)
 const job=nextReview(w)
 assert.equal(job.reason,experimentName)
 const m={actor:a.name,v:'V1',world:4,person:a.id,life:a.life,code:sample.code}
 const game={w,id:4,methods:[m]}
 const origin=reviewOrigin(game,a,job,job.reason)
 assert.equal(origin.lastAudit.code,sample.audit)
 assert.equal(origin.lastAudit.last.end,12)
 const [,request]=strategy(w,a,job.reason,m,origin)
 assert.equal(JSON.parse(request).lastAudit.last.test,'伤后')
 const view=reviewView(game,m,true)
 assert.equal(view.evaluator.table,undefined)
 assert.equal(view.evaluator.last.used,12)
 const chosen=chooseAudit(w,a,{audit:'x=>["再看","干渴"]'},origin)
 assert.equal(chosen.changed,256)
 assert.equal(chosen.test,'伤后')
 assert.ok(chosen.sample.actual)
 assert.equal(chosen.sample.before.action,'重想')
 assert.equal(chosen.sample.after.action,'再看')
 const copy=JSON.parse(JSON.stringify(w)),again=copy.reviewRuns.V1
 assert.equal(assessField(copy,copy.people[0],again,again.outcome),undefined)
 assert.equal(again.evaluator.last.blocked,'这版已有一次再议')
 const prior=setup(27)
 for(let i=0;i<15;i++)step(prior.w)
 assert.ok(!prior.record.evaluator&&!prior.w.requests.some(r=>r.cause===experimentName))
})

test('验法必须覆盖所有布尔情形，错误的验法不影响已验证行动和前一版的判断',()=>{
 const {w,a,record}=setup()
 const prior=record.evaluator
 assert.equal(compileAudit(sample.audit+';').table.length,256)
 assert.equal(readAudit(prior,{wait:true}).test,'伤后')
 assert.throws(()=>compileAudit("x=>x.hungry&&x.dry&&x.ate&&x.hurt&&x.wait&&x.worked&&x.delivered&&x.turns?null:['再看','干渴']"))
 const broken=chooseAudit(w,a,{audit:'x=>x.hurt?null:1'},{previousVersion:'V1'})
 assert.match(broken.error,/验法/)
 assert.equal(broken.table,prior.table)
 assert.equal(broken.changed,0)
 // An assessor alone cannot manufacture a hardship.
 const row={...record,evaluator:{...prior,...compileAudit('x=>["重想","远行"]')}}
 const r={why:'观察结束',applied:1,t:0,version:'V1',after:{hours:12,low:0,dry:0},assay:{used:2,turns:0,hurt:0,wait:0}}
 assert.equal(assessField(w,a,row,r),undefined)
 assert.equal(row.evaluator.last.blocked,'没有观察到困境')
 a.life++
 assert.equal(chooseAudit(w,a,{}, {previousVersion:'V1'}).source,'本地')
 assert.equal(chooseAudit(w,w.people[1],{}, {previousVersion:'V1'}).source,'本地')
})
test('模拟的神迹换掉人物对象后，两边仍记录真正走到的物理位置与饱食',()=>{
 const w=openWorld({play:'guardian',seed:751,offline:true})
 w.t=11;w.people[0].hp=48
 const x=compare(w,1,sample,'V1',8)
 const expected=structuredClone(w),old=expected.people[0]
 expected.fixedRoutines=true
 for(let i=1;i<=8;i++){
  step(expected)
  if(i===1)assert.notEqual(old,expected.people[0])
  const a=expected.people[0]
  assert.deepEqual(x.before.score[i],[a.hp,a.food,a.water].map(Math.round))
  assert.deepEqual(x.before.route[i],[a.p%256,a.p>>8])
 }
 assert.equal(w.t,11)
})
test('额外试验不能写回原仓，异地试验保留地形 API，旧草稿可作为同一居民下一次反馈',()=>{
 const {w,a}=setup()
 const before=JSON.stringify(w)
 const out={...sample,code:"x=>x.here.land&&Array.isArray(x.nearby)&&Array.isArray(x.crossings)?{action:'默认'}:0"}
 const c=compareBoth(w,1,out,'V2',null,'空仓')
 assert.equal(c.probe.test,'空仓')
 assert.equal(c.probe.at,w.t)
 assert.equal(JSON.stringify(w),before)
 const rejected={world:4,v:'V2',person:1,life:a.life,code:out.code,reason:'饥饿',rejected:'提前离世'}
 const game={w,id:4,methods:[rejected]}
 assert.equal(reviewOrigin(game,a,{},'饥饿').rejectedDraft.reason,rejected.rejected)
 assert.ok(!reviewOrigin(game,a,{},'部落冲突').rejectedDraft)
 assert.ok(!reviewOrigin(game,w.people[1],{},'饥饿').rejectedDraft)
})

test('验法不能把未提供的处境默当否定，也不能丢掉待修复的草稿',()=>{
 const {w,a,record}=setup()
 for(const condition of ["x.sites&&x.sites.length","x.hurt&&x.low","'life' in x","x.ate&&x['sto'+'ck']","(()=>{try{return x.score}catch{return false}})()"]){
  const audit="x=>"+condition+"?['再看','伤后']:['保留','空仓']"
  assert.throws(()=>compileAudit(audit),/验法未提供线索/)
  const v=chooseAudit(w,a,{...sample,audit},{previousVersion:'V1'})
  assert.equal(v.table,record.evaluator.table)
  assert.equal(v.rejected,audit)
  assert.equal(v.changed,0)
  assert.match(v.error,/验法未提供线索/)
 }
 const repaired=compileAudit("({hurt,hungry})=>hurt&&hungry?['重想','伤后']:['再看','远行']")
 assert.equal(readAudit(repaired,{hurt:true,hungry:true}).action,'重想')
 assert.equal(readAudit(repaired,{hurt:true}).action,'再看')
})

import {recallLesson,selectLesson,evidence} from '../core/rehearsal.mjs'
import {reviewRisk} from '../core/learning.mjs'
test('亲历试行可回到本人另一个时刻的起点检验，新旧程序都不知道今后发生的事',async()=>{
 const {w,a}=setup(33)
 const g=new Game(':memory:',()=>{})
 try{
  // Run in the same world as the origin. A new branch clears reviewRuns.
  await g.init(openWorld({offline:true}))
  await g.commit(w)
  const m={world:g.id,v:'V1',code:sample.code,person:a.id,life:a.life}
  g.methods=[m]
  for(let i=0;i<14;i++)await g.tick(false)
  const actor=g.w.people[0]
  const origin=reviewOrigin(g,actor,nextReview(g.w),experimentName)
  const {lesson}=origin
  assert.ok(lesson)
  assert.equal(lesson.v,'V1')
  assert.equal(lesson.at,0)
  assert.equal(lesson.end,12)
  assert.equal(lesson.used,12)
  const recall=await recallLesson(g,g.id,lesson)
  assert.equal(recall.source.t,0)
  assert.equal(recall.source.people[0].method,'V1')
  assert.equal(recall.source.reviewRuns.V1.evaluator.last,undefined)
  const testMethod={...sample,code:"x=>({action:'默认'})"}
  const before=JSON.stringify(g.w)
  const c=compareBoth(g.w,actor.id,testMethod,'V2',null,'伤后',recall)
  assert.equal(c.lesson.at,0)
  assert.equal(c.at,14)
  assert.equal(c.lesson.before.timeline.length,13)
  assert.equal(c.lesson.before.uses,12)
  assert.equal(c.lesson.after.timeline.length,13)
  assert.notDeepEqual(c.lesson.after.timeline,c.lesson.before.timeline)
  assert.equal(JSON.stringify(g.w),before)
  const record=evidence(c)
  assert.equal(record.rows[0].label,'旧困境')
  assert.equal(record.rows[0].first.old,'等待')
  assert.equal(record.rows[0].first.hour,1)
  assert.ok(!JSON.stringify(record).includes('"route"'))
  m.comparison=c
  const next=reviewOrigin(g,actor,nextReview(g.w),experimentName)
  const [prompt,body]=strategy(g.w,actor,experimentName,m,next)
  assert.match(prompt,/旧|亲历/)
  assert.deepEqual(JSON.parse(body).priorTests,{v:'V1',...record})
  // The old catastrophe still vetoes harm even when all newer scenes pass.
  const now={before:c.after,after:c.after}
  assert.equal(reviewRisk(now),'')
  assert.match(reviewRisk({...now,lesson:{before:c.lesson.before,after:{hours:3,cause:'危险'}}}),/旧困境/)
  await assert.rejects(recallLesson(g,g.id,{...lesson,life:actor.life+1}),/本人/)
  assert.equal(selectLesson(g.w,{...actor,life:actor.life+1},origin),undefined)
  g.w.river.schema=31
  assert.equal(selectLesson(g.w,actor,origin),undefined)
 }finally{await g.worker.terminate()}
})
