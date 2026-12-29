import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,step,center} from '../core/sim.mjs'
import {add,tick,plan} from '../core/world.mjs'
import {bond} from '../core/social.mjs'
import {acceptPolicy,strategy} from '../core/ai.mjs'
import {compareBoth} from '../core/compare.mjs'
import {seen,hearPolicy,tryLesson} from '../core/knowledge.mjs'
import {startWatch} from '../core/learning.mjs'
import {relayTrial} from './offline-relay.mjs'

const proposal=code=>({name:'择机分运',summary:'背重时寻找同行者，靠近后交接',method:'比较实际入仓和负重',code})
const relay=proposal(`x=>{
 if(x.exchange?.stage==='送出'){
  const b=x.peers.find(p=>p.id===x.exchange.peer)
  if(b?.d<=1)return {action:'交接',peer:b.id,quantity:2,state:{sent:true}}
  return {action:'等待'}
 }
 const b=x.peers.find(p=>p.space>=2&&p.d<=2)
 if(!x.state.sent&&x.bag>=2&&b)return {action:'邀请',peer:b.id,quantity:2}
 return {action:'默认'}
}`)
function arena(){
 const w=fresh('empty',753)
 w.livingHistory=true
 for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
  const p=center+i+256*j
  w.tiles[p]=4;w.items[p]=''
 }
 const a=add(w,'human',center),b=add(w,'human',center+1)
 a.food=b.food=81;b.trait='互助'
 return {w,a,b}
}
const idle=(a,friend)=>({a,friend,target:a.p,action:'休息',e:{}})
const run=(w,n)=>{for(let i=0;i<n;i++)step(w)}

test('a program can choose a second known site; private coordinates are not an action capability',()=>{
 const {w,a}=arena()
 w.items[center+1]='bean';w.items[center+3]='bean'
 acceptPolicy(w,a,proposal('x=>{const b=x.sites.find(s=>s.k==="bean"&&s.d===3);return b?{action:"觅食",target:b.p}:{action:"默认"}}'),'V1')
 step(w)
 assert.equal(a.goal,center+3)
 assert.equal(a.policy.uses,1)
 acceptPolicy(w,a,proposal('x=>({action:"前往",target:9128})'),'V2')
 step(w)
 assert.notEqual(a.goal,9128)
 assert(!a.policy.uses)
 assert.throws(()=>acceptPolicy(w,a,proposal('x=>({action:"交接",quantity:-2})'),'V3'),/数量/)
 assert.match(strategy(w,a,'行动',{})[0],/x.sites/)
})

test('a local invitation, voluntary promise and physical handoff survive reload; recipient actually delivers',()=>{
 const {w,a,b}=arena()
 a.bag=2
 w.build[center+4]={kind:'store',stock:0,by:b.id}
 acceptPolicy(w,a,relay,'V1')
 step(w)
 assert.equal(a.exchange.stage,'送出')
 assert.equal(b.exchange.stage,'接应')
 assert.equal(a.bag,2)
 const copy=structuredClone(w)
 run(w,10);run(copy,10)
 assert.deepEqual(copy,w)
 assert.equal(a.bag+b.bag,0)
 assert.equal(w.build[center+4].stock,2)
 assert.equal(a.policy.state.sent,true)
 assert.equal(a.recent.reduce((n,r)=>n+r[7],0),2)
 assert.equal(b.recent.reduce((n,r)=>n+r[8],0),2)
 assert.equal(b.recent.reduce((n,r)=>n+r[6],0),2)
})

test('hunger or distrust can veto help; a distant or reincarnated helper cannot receive a promised load',()=>{
 for(const reason of ['hungry','distrust','away','revived']){
  const {w,a,b}=arena()
  a.bag=2
  if(reason==='hungry')b.food=30
  if(reason==='distrust')bond(w,b,a,0,-36,0,'拒绝')
  acceptPolicy(w,a,relay,'V1')
  tick(w,(w,c,o)=>c===b?idle(c):plan(w,c,o))
  if(['hungry','distrust'].includes(reason))assert(!a.exchange)
  else{
   assert(a.exchange)
   if(reason==='away')b.p+=7
   else b.life++
   tick(w,(w,c,o)=>c===b?idle(c):plan(w,c,o))
   for(let i=0;i<6;i++)tick(w,(w,c,o)=>c===b?idle(c):plan(w,c,o))
  }
  assert.equal(b.bag,0)
  assert.equal(a.bag,2)
  assert(!a.policy.state?.sent)
 }
})

test('a report preserves old stock and its timestamp until direct observation',()=>{
 const {w,a,b}=arena()
 const p=center+10
 w.t=8
 w.build[p]={kind:'store',by:b.id,stock:0}
 b.memory.push({k:'house',p,t:2,stock:8,building:'store',source:0})
 tick(w,(_w,c)=>idle(c,c===a?b:a))
 let site=seen(w,a,[]).sites.find(m=>m.p===p)
 assert.equal(site.age,7)
 assert.equal(site.stock,8)
 assert.equal(site.source,b.id)
 assert(site.actions.includes('取粮'))
 a.p=p
 tick(w,(_w,c)=>idle(c))
 site=seen(w,a,[]).sites.find(m=>m.p===p)
 assert.equal(site.source,0)
 assert.equal(site.stock,0)
 assert(!site.actions.includes('取粮'))
 assert(w.events.some(e=>e.msg.includes('亲眼核对')))
})

test('trust, temperament and physical success govern learning; private state, recipe and testimony are not copied',()=>{
 const {w,a,b}=arena()
 b.trait='储备'
 acceptPolicy(w,a,proposal('x=>x.bag?{action:"进食",state:{used:true}}:{action:"默认"}'),'V1')
 a.policy.state={secret:321}
 a.policy.recipe={name:'个人配方'}
 w.t=1
 hearPolicy(w,b,a)
 assert(!b.beliefs)
 a.policy.uses=1;a.policy.practiced=true
 hearPolicy(w,b,a)
 assert.equal(b.beliefs[0].stage,'存疑')
 assert.equal(b.policy,null)
 const c=add(w,'human',center+1)
 bond(w,c,a,40,40,0,'同行')
 c.bag=1
 hearPolicy(w,c,a)
 assert.equal(c.beliefs[0].stage,'想试')
 tryLesson(w,c,startWatch)
 assert.equal(c.beliefs[0].stage,'试用')
 assert.deepEqual(c.policy.state,{})
 assert(!c.policy.recipe)
 assert(!c.policy.practiced)
 run(w,12)
 assert.equal(c.beliefs[0].stage,'已验证')
 assert.equal(c.beliefs[0].from,a.id)
 assert.equal(c.policy.practiced,true)
 assert.equal(c.policy.state.used,true)
 assert.equal(a.policy.state.secret,321)
})

test('a broken rumour is corrected locally and a previous policy resumes',()=>{
 const {w,a,b}=arena()
 acceptPolicy(w,b,proposal('x=>({action:"默认"})'),'original')
 const flawed=proposal('x=>x.trait==="互助"?{action:"未知"}:{action:"探索"}')
 acceptPolicy(w,a,flawed,'V2')
 w.t=1
 a.policy.uses=2;a.policy.practiced=true
 bond(w,b,a,40,40,0,'同行')
 hearPolicy(w,b,a);tryLesson(w,b,startWatch)
 assert.equal(b.method,'V2')
 step(w)
 assert.equal(b.method,'original')
 assert.equal(b.beliefs[0].stage,'已更正')
 assert(!a.policy.off)
})

test('a previous skeptic may reconsider after trust changes; retractions travel by actual contact',()=>{
 const {w,a,b}=arena()
 b.trait='储备'
 const c=add(w,'human',center+10)
 acceptPolicy(w,a,proposal('x=>({action:"等待"})'),'V1')
 a.policy.practiced=true;a.policy.uses=2;w.t=1
 hearPolicy(w,b,a)
 assert.equal(b.beliefs[0].stage,'存疑')
 bond(w,b,a,20,40,0,'同行')
 hearPolicy(w,b,a)
 assert.equal(b.beliefs.length,1)
 assert.equal(b.beliefs[0].stage,'想试')
 tryLesson(w,b,startWatch)
 a.retracted='V1';a.policy.off=true
 a.p=center+10
 tick(w,(_w,x)=>idle(x))
 assert.equal(b.method,'V1')
 assert.equal(b.beliefs[0].stage,'试用')
 a.p=b.p;w.t=9
 tick(w,(_w,x)=>idle(x,x===b?a:null))
 assert.equal(b.beliefs[0].stage,'已更正')
 assert(b.policy.off)
 assert(!c.beliefs)
})

test('offline demonstration is deterministic and separates handoff from verified delivery in unfamiliar terrain',()=>{
 const review=relayTrial()
 assert.deepEqual(review,relayTrial())
 assert.match(review.summary,/离线示例/)
 const c=review.comparison
 for(const pair of [c,c.scarcity,c.unfamiliar]){
  assert(pair.after.handoffs>0)
  assert(pair.after.relayDelivered>0)
  assert(pair.after.relayDelivered<=pair.after.handoffs)
  assert.equal(pair.before.handoffs,0)
 }
 assert.equal(c.assessment.status,'有改善')
})

test('old, empty and candidate policies are compared in the same three scenes without mutating the world',()=>{
 const {w,a}=arena()
 a.bag=2;w.build[center+4]={kind:'store',stock:0,by:a.id}
 acceptPolicy(w,a,proposal('x=>({action:"等待"})'),'wait')
 const original=structuredClone(w)
 const pair=compareBoth(w,a.id,relay,'relay')
 assert.deepEqual(original,w)
 for(const set of [pair,pair.scarcity,pair.unfamiliar]){
  assert.deepEqual(set.neutral.route[0],set.before.route[0])
  assert.deepEqual(set.after.route[0],set.before.route[0])
  assert.equal(set.neutral.name,'本地本能')
  assert.equal(set.before.name,'择机分运')
  // A fatal last action counts as a use, but has no surviving frame.
  assert(set.before.actions.等待>0)
  assert(set.before.uses===set.before.actions.等待||set.before.cause&&set.before.uses===set.before.actions.等待+1)
  assert.equal(set.neutral.uses,0)
 }
 assert.equal(pair.after.handoffs,2)
 assert.notDeepEqual(pair.after.route[0],pair.unfamiliar.after.route[0])
 assert(pair.assessment.opportunities>0)
 const unused=compareBoth(w,a.id,proposal('x=>({action:"默认"})'),'never')
 assert.equal(unused.assessment.status,'尚未验证')
})

test('secondhand inventory has one original source and sighting time until personal verification',()=>{
 const {w,a,b}=arena()
 const c=add(w,'human',center+2),p=center+10
 w.t=8
 w.build[p]={kind:'store',by:b.id,stock:1}
 b.memory.push({k:'house',p,t:2,stock:8,building:'store',source:0})
 for(let i=0;i<3;i++)tick(w,(_w,x)=>idle(x,x===c?a:b))
 const news=()=>seen(w,c,[]).sites.find(s=>s.p===p)
 assert.equal(news().origin,b.id)
 assert.equal(news().source,a.id)
 assert.equal(news().age,9)
 assert.equal(news().stock,8)
 c.p=p
 tick(w,(_w,x)=>idle(x))
 assert.equal(news().origin,0)
 assert.equal(news().stock,1)
 assert.equal(news().age,0)
})
