import test from 'node:test'
import assert from 'node:assert/strict'
import {neighbours,helpShown} from '../core/meal-circle.mjs'
import {seekSharing,viewSharing,sharingChoice,sharingCode} from '../core/estuary-sharing.mjs'
import {run} from '../core/rules.mjs'
import {openWorld} from '../core/rivers.mjs'
import {riverPage} from '../core/river-view.mjs'
import {revive} from '../core/world.mjs'

function fixture(){
 const people=[1,2,3,4].map(id=>({id,life:1,name:'邻居'+id,p:31000,age:240,kind:'human',hp:100,
  food:0,water:85,sight:4,bag:0,links:{},parents:[],stories:[],trait:'探索'}))
 const [a,b,c,d]=people,w={t:600,offline:true,people,events:[],river:{schema:28}}
 Object.assign(b,{p:a.p+3,food:88,bag:1,trait:'互助'})
 return {w,a,b,c,d}
}
const ordinary=a=>({a,e:{},action:'探索',target:a.p+1})
const plan=(w,a,b)=>seekSharing(w,a,ordinary(a),[b])
const meet=(w,...actors)=>neighbours(w,actors.map(a=>a.action?a:ordinary(a)))
function passed(){
 const {w,a,b,c,d}=fixture()
 assert.equal(plan(w,a,b),undefined)
 meet(w,a,b);w.t++
 assert.equal(plan(w,a,b),undefined)
 meet(w,a,b)
 assert.equal(viewSharing(a).version,1)
 assert.equal(a.food,0)
 w.t++
 return {w,a,b,c,d}
}
function compare(s){
 const keys=['empty','winter','lost','hurt','near','known','refused','spare','strong','waiting','give','base']
 const props=keys.map((k,i)=>k+':!!(i&'+(1<<i)+')').join(',')
 const text=sharingCode(s.rules)
 for(let start=0;start<4096;start+=512){
  const rows=Array.from({length:512},(_,i)=>start+i)
  const code=run('rows=>rows.map(i=>+('+text+')({'+props+'}))',rows)
  const expected=rows.map(i=>Number(sharingChoice(s.rules,Object.fromEntries(keys.map((k,j)=>[k,!!(i&1<<j)])))))
  assert.deepEqual(code,expected)
 }
}

test('错过带粮者后仍空腹才改做法。实际走到身边才会交接，存取不改变求援过程',()=>{
 const {w,a,b}=passed()
 const pre=JSON.parse(JSON.stringify(w))
 pre.river.holdSharing={id:a.id,life:a.life,t:w.t}
 assert.equal(plan(pre,...pre.people),undefined)
 const z=plan(w,a,b)
 assert.equal(z.target,b.p)
 assert.equal(z.action,'上前求粮')
 a.p++;meet(w,z,b)
 assert.equal(b.bag,1);assert.equal(a.food,0)
 const other=JSON.parse(JSON.stringify(w))
 for(const state of [w,other]){
  const [recipient,donor]=state.people
  state.t++
  const next=plan(state,recipient,donor)
  recipient.p++
  meet(state,next,donor)
  assert.equal(donor.bag,0)
  assert.equal(recipient.food,44)
  assert.equal(helpShown(state).given,1)
  const s=viewSharing(recipient)
  assert.deepEqual([s.attempts,s.walked,s.received],[1,2,1])
  assert.equal(s.outcomes.at(-1).changed,true)
 }
 compare(a.assistance.lesson)
 assert.deepEqual(viewSharing(a),viewSharing(other.people[0]))
})

test('带粮者走远不能隔空给粮，求援失手能使居民撤回原来的猜测',()=>{
 const {w,a,b}=passed()
 const first=plan(w,a,b)
 const trial=a.assistance.lesson.ask
 a.p++;b.p+=10
 meet(w,first,b)
 w.t++;assert.equal(plan(w,a,b),undefined)
 meet(w,a,b)
 const s=viewSharing(a)
 assert.equal(a.food,0);assert.equal(b.bag,1)
 assert.equal(s.received,0)
 assert.equal(s.version,2)
 assert.equal(s.changes.at(-1).to,'继续原路')
 assert.equal(s.outcomes.at(-1).t,trial.t)
 assert.equal(s.outcomes.at(-1).actual,true)
 assert.equal(s.outcomes.at(-1).desired,false)
 compare(a.assistance.lesson)
})

function declined(){
 const {w,a,b,c,d}=fixture()
 b.trait='储备';b.p=a.p+1
 meet(w,a,b)
 assert.equal(b.bag,1);assert.equal(helpShown(w).refused,1)
 assert.equal(viewSharing(b),undefined)
 w.t++;a.p+=15;meet(w,a,b)
 assert.equal(viewSharing(b),undefined)
 w.t++;a.p-=15;meet(w,a,b)
 assert.equal(viewSharing(b).version,1)
 assert.equal(b.bag,1)
 w.t+=5
 return {w,a,b,c,d}
}
test('亲眼看见婉拒后对方仍然断粮，后来愿意给。分掉最后一份后自己断粮，下一回保留口粮',()=>{
 const {w,b,c,d}=declined()
 const old=JSON.parse(JSON.stringify(w))
 old.river.holdSharing={id:b.id,life:b.life,t:w.t}
 meet(old,old.people[1],old.people[2])
 assert.equal(old.people[1].bag,1)
 assert.equal(old.people[2].food,0)
 meet(w,b,c,d)
 assert.equal(c.food,44)
 assert.equal(d.food,0)
 assert.equal(b.bag,0)
 assert.equal(viewSharing(b).gave,1)
 assert.equal(helpShown(w).given,1)
 assert(!/rules|version|proof|base|code/.test(JSON.stringify(helpShown(w))))
 w.t+=82;b.food=0;meet(w,b)
 assert.equal(viewSharing(b).version,2)
 assert.equal(viewSharing(b).costly,1)
 assert.equal(viewSharing(b).changes.at(-1).to,'留粮')
 w.t+=16;Object.assign(b,{food:87,bag:1,trait:'互助'})
 meet(w,b,d)
 assert.equal(d.food,0)
 assert.equal(b.bag,1)
 assert.equal(viewSharing(b).retained,1)
 compare(b.assistance.lesson)
 b.life++
 assert.equal(viewSharing(b),undefined)
})

test('照护幼儿、携运、敌对、健康、行动冲突等硬限制在学会分粮后仍生效',()=>{
 for(const k of ['youngest','hostile','food','hp','age','load','duty','guide','supplyTrip','fishing','sleeping']){
  const {w,b,c,d}=declined()
  const plan=ordinary(b)
  if(k==='youngest'){b.youngest=d.id;d.age=40}
  else if(k==='hostile')b.links[c.id]={trust:70,hate:52}
  else if(k==='food'||k==='hp'||k==='age')b[k]=27
  else if(k==='fishing')plan.angling=1
  else if(k==='sleeping')plan.sleeping=true
  else b[k]=true
  meet(w,plan,c)
  assert.equal(c.food,0,k)
  assert.equal(b.bag,1,k)
 }
 for(const k of ['duty','guide','exchange','project','wayfinding','close','hidden','action']){
  const {w,a,b}=passed()
  const z=ordinary(a)
  if(k==='wayfinding')a.wayfinding={trip:{}}
  else if(k==='close')Object.assign(z,{action:'取粮',target:a.p+2})
  else if(k==='hidden')b.p+=4
  else if(k==='action')z.e.action='探索'
  else a[k]=true
  assert.equal(seekSharing(w,a,z,[b]),undefined,k)
 }
})

test('关闭学习对照仍能正常相助，旧版和固定习惯不会留下互助程序',()=>{
 for(const mode of ['held','old','fixed']){
  const {a,b,w}=fixture()
  if(mode==='held')w.river.holdSharing={all:true}
  if(mode==='old')w.river.schema=27
  if(mode==='fixed')w.fixedRoutines=true
  for(let i=0;i<5;i++){assert.equal(plan(w,a,b),undefined);meet(w,a,b);w.t++}
  b.p=a.p+1
  meet(w,a,b)
  if(mode==='held')assert.equal(a.assistance.lesson.version,0)
  else assert(!a.assistance?.lesson&&!b.assistance?.lesson)
  assert.equal(a.food,mode==='fixed'?0:44)
 }
})

function witness(){
 const {w,a,b,c,d}=fixture()
 b.trait='储备'
 assert.equal(plan(w,b,a),undefined)
 meet(w,a,b)
 w.t++;a.p-=10
 meet(w,a,b)
 assert.equal(viewSharing(b),undefined)
 w.t++;a.p+=10
 meet(w,a,b)
 assert.equal(viewSharing(b).version,1)
 assert.equal(viewSharing(b).changes[0].to,'走近分粮')
 assert.equal(b.bag,1)
 w.t++
 return {w,a,b,c,d}
}
test('带粮者记得目睹邻人仍在挨饿。走近要花时间，见面再决定，实际分粮只能一份',()=>{
 const {w,a,b,c}=witness()
 const copy=structuredClone(w)
 copy.river.holdSharing={id:b.id,life:b.life,t:w.t}
 assert.equal(plan(copy,copy.people[1],copy.people[0]),undefined)
 const z=plan(w,b,a)
 assert.equal(z.action,'走近分粮')
 b.p--;meet(w,z,a)
 assert.equal(w.river.mutual,undefined)
 w.t++
 const next=plan(w,b,a)
 b.p--;meet(w,next,a,c)
 assert.equal(a.food,44)
 assert.equal(c.food,0)
 assert.equal(b.bag,0)
 const s=viewSharing(b)
 assert.deepEqual([s.visits,s.visitHours,s.delivered,s.gave],[1,2,1,1])
 assert.equal(w.river.mutual.given,1)
 compare(b.assistance.lesson)
})

test('送粮不追失去视野的目标，不因外地的死讯编写规则，也不挤占家庭照护',()=>{
 for(const k of ['lost','death','family','reserved','cooldown','newLife']){
  const {w,a,b,c}=witness()
  if(k==='family'){c.parents=[b.id];assert.equal(seekSharing(w,b,ordinary(b),[a,c]),undefined);continue}
  if(k==='reserved'){b.youngest=c.id;c.age=30;assert.equal(plan(w,b,a),undefined);continue}
  if(k==='cooldown'){b.assistance.events.unshift({other:a.id,otherLife:a.life,t:w.t-8,result:'谢绝'});assert.equal(plan(w,b,a),undefined);continue}
  const z=plan(w,b,a)
  b.p--;meet(w,z,a);w.t++
  if(k==='lost')a.p-=10
  if(k==='death')a.dead=true
  if(k==='newLife')a.life++
  assert.equal(plan(w,b,a),undefined,k)
  meet(w,b,a)
  assert.equal(b.bag,1,k)
  assert.equal(viewSharing(b).delivered,0,k)
  assert.equal(viewSharing(b).changes.at(-1).to,'继续原路',k)
 }
})

test('个人面板遵守原有观察权限。复生保留一般记忆时也会清掉前世的互助规则',()=>{
 const {a}=passed(),w=openWorld({seed:731,landscape:'delta',play:'guardian',offline:true},28)
 const resident=w.people.find(p=>p.kind==='human'),id=resident.id
 const page=()=>riverPage(w,{page:'学法',id})
 resident.assistance={...a.assistance,life:resident.life}
 assert.equal(page().hidden,true)
 assert(!page().sharing)
 w.river.gods[1].insights[id]={life:resident.life,at:w.t,until:w.t+8}
 assert.equal(page().sharing.code,viewSharing(a).code)
 assert.equal(riverPage(w,{page:'营造'}).sharing,undefined)
 resident.dead=true
 assert(revive(w,resident,{p:'here',cost:0,times:1,memory:'all'},'witness'))
 assert.equal(resident.assistance,undefined)
 assert.equal(viewSharing(resident),undefined)
})
