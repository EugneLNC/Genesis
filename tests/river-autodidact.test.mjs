import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {localRevision,attachLearner,compileLearner,revisionRisk} from '../core/autodidact.mjs'
import {chooseAudit} from '../core/experimenter.mjs'
import {acceptPolicy} from '../core/ai.mjs'
import {registerReview} from '../core/review.mjs'
import {startWatch} from '../core/learning.mjs'
import {step} from '../core/sim.mjs'
import {seen,decidePlan} from '../core/knowledge.mjs'
import {near} from '../core/web/land.js'
import {walk} from '../core/world.mjs'

process.env.GENESIS_ENV='test-results/rivers/no-network'
const policy={name:'等大家',summary:'等候接应',method:'查看是否等太久',
 code:"x=>({action:'等待'})",audit:"x=>x.wait?['重想','伤后']:['保留','干渴']",
 learn:"f=>f.wait&&!f.ate?x=>({action:'默认'}):f.dry?x=>x.choices.饮水!=null?{action:'饮水'}:null:null"}
function example(learn=policy.learn){
 const w=openWorld({map:'valley',n:20,offline:true,seed:751})
 w.river.schema=37
 const a=w.people[0]
 a.hp=90;a.food=92;a.water=96
 const j=chooseAudit(w,a,policy,{})
 attachLearner(j,{learn})
 registerReview(w,a,'V1',j)
 acceptPolicy(w,a,policy,'V1')
 startWatch(w,a,policy.name,'此前看路',policy.summary,'AI','V1')
 return w
}
test('改法只能从实际经历产生，条件不同会生成不同的后备程序',()=>{
 const q=compileLearner(policy.learn)
 assert.equal(q.plan.length,256)
 assert.equal(q.plan[0],'-')
 assert.equal(q.branches.length,2)
 assert.match(q.branches[q.plan[16]],/默认/)
 assert.match(q.branches[q.plan[2]],/饮水/)
 for(const bad of ['f=>false','f=>f.hp?x=>null:null','f=>x=>({action:"等待"})','f=>null'])assert.throws(()=>compileLearner(bad))
 const v={};attachLearner(v,{learn:'f=>f.stock?1:null'},{writer:q})
 assert.equal(v.writer.code,q.code)
 assert.match(v.writerError.reason,/未提供/)
 assert.equal(v.writer.changed,0)
 const w=example()
 for(let i=0;i<12;i++)step(w)
 assert.ok(!localRevision(w))
 for(let i=0;i<2;i++)step(w)
 const next=localRevision(w)
 assert.equal(next.change.from,'V1')
 assert.equal(next.change.at,12)
 assert.equal(next.change.facts.wait,true)
 assert.match(next.change.source,/默认/)
 assert.ok(!next.change.source.includes('饮水'))
 w.people[0].life++
 assert.ok(!localRevision(w))
})
test('有方向的探路使用视野、近期脚印和真实通行代价',()=>{
 const w=example(),a=w.people[0]
 const nearSite=near(a.p).find(q=>walk(w,q))
 a.trail=[nearSite,a.p]
 const view=seen(w,a,w.people)
 const q=view.nearby.find(s=>s.p===nearSite)
 assert.ok(q&&q.recent)
 assert.equal(q.fresh,0)
 assert.ok(view.laps>0)
 const far=a.p+33
 const memory=JSON.stringify(view)
 w.items[far]='bean';w.build[far]={kind:'store',stock:60}
 assert.equal(JSON.stringify(seen(w,a,w.people)),memory)
 a.policy.code='x=>({action:"探路",target:'+far+'})'
 assert.equal(decidePlan(w,a,[],{},{}),undefined)
 a.policy.code='x=>({action:"探路",target:x.nearby.find(y=>y.recent).p})'
 const from=a.p
 step(w)
 assert.equal(a.p,nearSite)
 assert.equal(a.trail[0],from)
 assert.equal(a.act,'探路')
})

for(const [tag,learn]of [['新行动',policy.learn],['文字不同，仍然等待',"f=>f.wait?x=>({action:'等待',reason:'等得更久'}):null"]]){
 test('零预算复盘 · '+tag,async()=>{
  const messages=[]
  const g=new Game(':memory:',m=>{if(m.error)messages.push(m.error)})
  try{
   await g.init(openWorld({offline:true}))
   const w=example(learn)
   const m={world:g.id,v:'V1',person:1,life:1,at:0,t:0,...policy,learn}
   await g.commit(w,null,'',false,[m])
   g.cfg={key:'',model:'offline'}
   g.budget={entries:[],total:0,cap:0,reserve:0}
   let job
   const run=g.generate.bind(g)
   g.generate=(c,auto)=>{assert.ok(c.change);job=run(c,auto);return job}
   for(let i=0;i<15&&!job;i++)await g.tick()
   assert.ok(job,'亲历后自动启动')
   await job
   assert.equal(g.budget.entries.length,0)
   assert.equal(g.methods.length,2)
   const v=g.methods.at(-1)
   assert.equal(v.v,'V2')
   assert.equal(v.cost,0)
   assert.equal(v.local.from,'V1')
   assert.equal(v.source,'亲历修订')
   const c=v.comparison
   assert.ok(c,messages.join(','))
   assert.equal(c.lesson.reproduced,true)
   assert.equal(c.lesson.length,12)
   assert.equal(c.lesson.before.wait,12)
   if(learn===policy.learn){
    assert.equal(c.lesson.first.hour,1)
    assert.equal(c.lesson.after.wait,0)
    assert.equal(c.lesson.after.uses,0)
    assert.ok(c.lesson.after.delegated>0)
    assert.equal(revisionRisk(c),'')
    assert.equal(v.rejected,undefined)
    assert.equal(g.w.people[0].method,'V2')
    assert.equal(g.w.reviewRuns.V2.evaluator.writer.code,learn)
    assert.match(revisionRisk({...c,lesson:{...c.lesson,reproduced:false}}),/重现/)
    const weakened=structuredClone(c)
    weakened.scarcity.after.low=weakened.scarcity.before.low+1
    assert.match(revisionRisk(weakened),/其他处境/)
   }else{
    assert.match(v.rejected,/没有改变/)
    assert.equal(g.w.people[0].method,'V1')
    assert.equal(g.w.requests.filter(r=>r.cause==='试行受挫').length,1)
   }
   assert.equal(g.w.reviewRuns.V1.evaluator.writer.attempt.next,'V2')
   await g.checkpoint()
   const restored=await g.db('load')
   const saved=restored.reviewRuns.V1.evaluator
   assert.equal(saved.writer.attempt.next,'V2')
   assert.deepEqual(saved.last.course,g.w.reviewRuns.V1.evaluator.last.course)
   for(let i=0;i<6;i++)step(restored)
   assert.equal(localRevision(restored),undefined)
  }finally{await g.worker.terminate()}
 })
}

import {checkField} from '../core/field-check.mjs'
import {incident} from '../core/review.mjs'
test('行动与将来的改法都提前查验世界时钟和作用域，重开无需电脑时钟',()=>{
 const w=example(),a=w.people[0]
 w.river.schema=38
 const clock="x=>x.failure?.cause==='取用受阻'&&x.hour>0?{action:'等待'}:{action:'默认'}"
 checkField(clock)
 assert.throws(()=>checkField("x=>({action:Date.now()?'等待':'默认'})"),/x.hour/)
 assert.throws(()=>checkField("x=>x.sightings?{action:'等待'}:{action:'默认'}"),/sightings/)
 assert.throws(()=>compileLearner("f=>f.hurt?x=>f.hurt?{action:'等待'}:null:null"),/f/)
 assert.equal(seen(w,a,w.people).failure,null)
 incident(w,a,'取用受阻')
 w.t++
 assert.equal(seen(w,a,w.people).failure.age,1)
 a.policy.code=clock
 assert.equal(decidePlan(w,a,[],{},{}).action,'等待')
 assert.equal(seen(w,w.people[1],w.people).failure,null)
 a.life++
 assert.equal(seen(w,a,w.people).failure,null)
 a.life--
 w.t+=24
 assert.equal(seen(w,a,w.people).failure,null)
})
