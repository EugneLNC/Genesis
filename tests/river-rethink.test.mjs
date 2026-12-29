import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {seen,decidePlan} from '../core/knowledge.mjs'
import {checkField} from '../core/field-check.mjs'
import {attachLearner,compileLearner} from '../core/autodidact.mjs'
import {candidates,observations,scoreRevision,preferable} from '../core/second-thought.mjs'
import {dist} from '../core/web/land.js'

test('眼前的旧敌可以避让。隔山的、已离世的、不同一生或多日前的不会凭空暴露',()=>{
 const w=openWorld({play:'league',landscape:'banks',seed:791,offline:true},47)
 w.t=70
 const [a,b]=w.people
 const [foe,other]=seen(w,a,[]).nearby
 const action=(p=other.p)=>a.policy={code:'x=>({action:"避战",target:'+p+'})'}
 const choice=challenge=>decidePlan(w,a,[b],{},{},challenge?b:null)
 action()
 b.p=foe.p
 assert.equal(choice(false),undefined)
 assert.equal(choice(true).target,other.p)
 assert.equal(dist(a.p,other.p),1)
 a.links={[b.id]:{enemyLife:b.life,hurt:w.t-24}}
 assert.equal(choice(false).target,other.p)
 action(foe.p)
 assert.equal(choice(true),undefined)
 action(a.p)
 assert.equal(choice(false),undefined)
 action()
 a.links[b.id].hurt--
 assert.equal(choice(false),undefined)
 a.links[b.id].hurt=w.t-1
 b.life++
 assert.equal(choice(false),undefined)
 b.life--;b.dead=true
 assert.equal(choice(false),undefined)
 b.dead=false;b.p=a.p>2304?a.p-2304:a.p+2304
 assert.equal(choice(false),undefined)
 w.river.schema=46;b.p=foe.p
 assert.equal(choice(true),undefined)
})

test('试运行也会试追击和躲避两个分支，修正错误后清除上一稿的报错',()=>{
 for(const when of ['x.challenge','x.inSight&&!x.challenge']){
  assert.throws(()=>checkField('x=>'+when+'?x.missing:{action:"默认"}'),/missing/)
 }
 const e={writerError:{reason:'上一稿失败'}}
 attachLearner(e,{learn:'f=>f.hurt?x=>({action:"默认"}):null'})
 assert.equal(e.writerError,undefined)
 assert.equal(e.writer.changed,128)
})

const score=(hp=95,food=90,work=0)=>({
 score:[[91,50,80],[hp,food,79]],work,delivered:0,relayDelivered:0,
 timeline:['追究 阿河','采木'],hours:1,low:0,dry:0,danger:0,turns:0,wait:0,uses:1
})
test('没有可重现的本人经历就不能改写上次的改法，亲历一致时只改对应的反馈行',()=>{
 const learn='f=>f.hurt&&!f.ate?x=>({action:"探索"}):f.dry?x=>({action:"饮水"}):null'
 const prev=compileLearner(learn)
 const facts={hurt:true}
 const change={from:'V2',facts,source:prev.branches[prev.plan[observations(facts)]],learn}
 const lesson={before:score(86,80),after:score(75,49),reproduced:true}
 const choose=(a={},b=change,c=lesson)=>candidates(a,b,{lesson:c})
 assert.equal(choose({dead:true}).length,0)
 assert.equal(choose({policy:{from:3}}).length,0)
 assert.equal(choose({},{...change,source:'unrelated'}).length,0)
 assert.equal(choose({},change,{...lesson,reproduced:false}).length,0)
 const options=choose()
 assert.equal(options.length,3)
 for(const {proof,proposal} of options){
  assert.equal(proof.changed,128)
  const rev=compileLearner(proposal.learn)
  for(let i=0;i<256;i++){
   const get=pr=>pr.branches[pr.plan[i]]
   if(i&4)assert.match(get(rev),/避战/)
   else assert.equal(get(rev),get(prev))
  }
 }
})
test('先保命再争取产出。表现没有差异或未真正使用的候选不替换原版',()=>{
 const before=score(90,85)
 const rank=after=>scoreRevision({before,after})
 assert.equal(rank(score(84,95,4)),undefined)
 assert.equal(rank({...score(97),uses:0}),undefined)
 assert.equal(rank(before),null)
 assert.ok(preferable(rank(score(97)),rank(score(91,90,8))))
 assert.ok(preferable(rank(score(97,90,2)),rank(score(97))))
})
