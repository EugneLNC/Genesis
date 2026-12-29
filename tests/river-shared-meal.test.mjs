import test from 'node:test'
import assert from 'node:assert/strict'
import {candidates} from '../core/second-thought.mjs'
import {visibleCompany,narrowLesson,reviewMeal} from '../core/shared-meal-review.mjs'
import {run} from '../core/rules.mjs'
import {compileLearner} from '../core/autodidact.mjs'
import {abstainInReplay,neighbours,foregoRequest} from '../core/meal-circle.mjs'
import {openWorld} from '../core/rivers.mjs'
import {compare} from '../core/compare.mjs'
const tip=(at,people=[],used=true)=>({at,used,input:{peers:people},output:{action:'探路'}})
const near={trust:30,bag:1,id:8345},far={trust:27,bag:2},empty={...near,bag:0}
const prospect={food:8,nearby:[{p:456,fresh:2,exits:1}],choices:{探索:1},bag:0,peers:[near]}
const notes=[tip(10,[far,near]),tip(11,[empty]),tip(12,[])]
const proposal={code:'x=>({action:"默认"})'}
const change={from:'V7',facts:{hungry:true,ate:false},learn:'f=>f.hurt?x=>({action:"等待"}):null',source:null}
const subject={id:1,policy:proposal}
function row(hp,extra={}){
 return {timeline:['探索','探路'],route:[[1,1],[2,1]],score:[[100,2,65],[hp,0,64]],hours:1,low:1,dry:0,danger:1,uses:1,work:0,delivered:0,relayDelivered:0,turns:0,wait:0,...extra}
}
const old=row(75),helped=row(95,{gifts:[11]})
const plan=candidates(subject,change,{lesson:{before:old,after:old,reproduced:true}})[1].proposal
test('只看本人走出且获赠前的决定，不能拿后来的人作条件',()=>{
 const s=visibleCompany(notes,11)
 assert.equal(s.count,1)
 assert.equal(s.carrying,false)
 assert.equal(s.steps,2)
 assert.equal(visibleCompany(notes,12),undefined)
 assert.equal(visibleCompany([tip(10,[far])],11),undefined)
 assert.equal(visibleCompany([tip(10,[near]),tip(11,[],false)],11).carrying,true)
 assert.doesNotMatch(s.guard,/8345|\.id|\.p\b|hour/)
})
test('行动和改法一起收窄，没受影响的经历逐项保留。不能把冒名分支装进行动',()=>{
 const scoped=narrowLesson(plan,change,visibleCompany(notes,11),78)
 const a=compileLearner(plan.learn),b=compileLearner(scoped.learn)
 const pick=(u,i)=>u.branches[u.plan[i]]||null
 assert.equal(run(scoped.code,prospect).action,'探路')
 assert.equal(run(scoped.code,{...prospect,peers:[far]}).action,'默认')
 assert.equal(run(pick(b,1),{...prospect,peers:[]}),null)
 assert.equal(run(pick(b,1),prospect).target,456)
 assert.notEqual(pick(a,1),pick(b,1))
 for(let i=0;i<256;i++)if(!(i&1)||i&32)assert.equal(pick(a,i),pick(b,i))
 assert.throws(()=>narrowLesson({...plan,code:proposal.code},change,visibleCompany(notes,11),78),/一一对应/)
})
test('赠粮与改进同时出现，但不求助照样受益则保留原方法',()=>{
 const note={}
 const scene={before:old,after:helped}
 assert.equal(reviewMeal(scene,plan,change,note,78,(_,f)=>{
  assert(f.alone)
  return {before:old,after:row(84,{skipped:1})}
 }),plan)
 assert.equal(note.meal.independent,true)
 assert.throws(()=>reviewMeal(scene,plan,change,{},78,()=>({before:old,after:row(70,{skipped:1})})),/伤害/)
 assert.throws(()=>reviewMeal(scene,plan,change,{},78,()=>({before:old,after:row(75,{skipped:0})})),/隔离/)
})
test('落在他人分粮上才有效，收窄后两条复演都得重走，任一偏离就中止',()=>{
 const full={before:old,after:helped}
 const make=fail=>(p,flags)=>{
  if(flags.alone)return {before:old,after:row(75,{skipped:2})}
  if(flags.notes)flags.notes.push(...notes)
  if(fail&&p!==plan)return {before:old,after:row(78,{gifts:[11]})}
  return full
 }
 const trace={}
 assert.notEqual(reviewMeal(full,plan,change,trace,78,make(false)).learn,plan.learn)
 assert.equal(trace.meal.applied,true)
 assert.equal(trace.meal.without.skipped,2)
 assert.throws(()=>reviewMeal(full,plan,change,{},78,make(true)),/保住/)
})
test('隔离只作用于复演本人及本世，复制后失效，单次错过不等于全程不开口',()=>{
 const w=openWorld({offline:true},78),[a,b]=w.people
 a.food=a.bag=0
 a.age=b.age=188
 b.p=a.p;b.food=97;b.bag=2
 a.links??={}
 a.links[b.id]={trust:95,hate:0,friend:77,family:true}
 const run=world=>neighbours(world,[{a:world.people[0]},{a:world.people[1]}])
 const session=abstainInReplay(w,a.id,a.life)
 run(w);w.t++;run(w)
 assert.equal(session.skipped,2)
 assert.equal(a.food,0)
 const copy=structuredClone(w)
 const once=foregoRequest(copy,{id:a.id,life:a.life,at:w.t,by:b.id})
 run(copy)
 assert(once.used)
 assert.equal(copy.people[0].food,0)
 copy.t++
 run(copy)
 assert.equal(copy.river.mutual.offers,1)
 assert.equal(session.skipped,2)
 a.life++
 run(w)
 assert.equal(w.river.mutual.offers,1)
 assert.equal(session.skipped,2)
})
test('忽略求助不能用于普通世界或超过本段，试验也不留存在世界里',()=>{
 const w=openWorld({offline:true},78),v={name:'等候',code:proposal.code,summary:'先观察',method:'先观察'}
 const raw=JSON.stringify(w)
 const run=(n,t)=>compare(w,w.people[0].id,v,'trial',n,null,t,null,null,null,{alone:true})
 assert.throws(()=>run(13,true),/求助对照/)
 assert.throws(()=>run(2,false),/求助对照/)
 assert.equal(typeof run(2,true).after.skipped,'number')
 assert.equal(JSON.stringify(w),raw)
})
