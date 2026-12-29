import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {festivalShift} from '../core/festival.mjs'
import {settleLay,layView,localFaith} from '../core/lay-rites.mjs'
import {progress,record,settleVictory,scoreboard} from '../core/ages.mjs'
import {hash} from '../core/web/land.js'

// Small fixtures supply past receipts and decisions. Each simulated shift
// still passes through the same festival and post-action settlement hooks.
function fixture(){
 const w=openWorld({landscape:'banks',play:'league',seed:916,offline:true},71)
 w.river.schema=74
 w.t=100
 const g=w.civic.groups[1],p=g.p
 g.low=0;g.scarcity=0;g.danger=null
 g.stores=[p]
 w.build[p].counterSerial=45
 w.traffic.points[p]={kind:'store',p,receipts:[]}
 const people=w.people.slice(0,9)
 for(const a of people){
  Object.assign(a,{age:115,life:1,start:0,food:80,hp:91,water:90,p,act:'歇息',bag:0,
   kind:'human',trait:'储备',tribe:1,links:{},memory:[],goal:p})
 }
 return {w,g,p,people}
}
function seed(w,a,k='粮'){
 a.lay={first:80,home:a.tribe,life:a.life,source:{t:79,p:a.p,who:a.id,life:a.life,k,what:'入仓'}}
}
function shift(w,actors,change=()=>{}){
 const plans=actors.map(a=>({a,e:{},target:a.p+1,action:'采木'}))
 change(plans)
 festivalShift(w,plans,a=>actors.filter(b=>b!==a))
 for(const z of plans){z.a.act=z.action;z.a.goal=z.target}
 settleLay(w,record)
 return plans
}
function attendee(w,people,n=1){
 const crowd=people.slice(0,n)
 for(const a of crowd)seed(w,a)
 for(w.t of [100,148,196])shift(w,crowd)
 return crowd
}
function learn(w,a,b,c){
 seed(w,a)
 shift(w,[a])
 w.t=101
 const busy=([,work])=>{work.action='取粮'}
 shift(w,[a,b],busy)
 w.t=137
 shift(w,[a,c],busy)
 return w.civic.groups[1].layRites
}
const credits=w=>Object.keys(w.river.age.civs[1]?.book.民礼||{}).map(Number)

test('民礼只在第 74 版的竞争世界启用，老存档与自由世界不添人物和得分字段',()=>{
 for(const kind of ['旧版','沙盒']){
  const {w,g,people:[a]}=fixture()
  if(kind==='旧版')w.river.schema=73
  else w.river.play='sandbox'
  seed(w,a)
  assert.equal(shift(w,[a])[0].action,'采木')
  assert.equal(g.layRites,undefined)
  assert.deepEqual(layView(w,g),{})
  assert(!Object.hasOwn(scoreboard(w).worlds[0],'lay'))
 }
})
test('本人、本次生命、本仓签收，不能拿空手、错人、假数量或商单开宗',()=>{
 for(const choice of ['正例','更少','无实物','他人','旧生','商单','无前次']){
  const {w,g,p,people:[a]}=fixture()
  let t=89
  while(hash(w.seed+t,a.id,'粮'.charCodeAt(0))>.52)t++
  w.t=t+1
  const r=a.lastTransit={t,p,kind:'store',action:'入仓',result:'完成',delta:choice==='无实物'?0:2,wait:0}
  const signed={...r,id:a.id,life:a.life}
  if(choice==='更少')signed.delta=1
  if(choice==='他人')signed.id++
  if(choice==='旧生')signed.life--
  if(choice==='商单')signed.mission=4
  const slips=w.traffic.points[p].receipts
  slips.push(signed)
  if(choice!=='无前次')slips.push({...signed,t:t-8})
  shift(w,[a])
  assert.equal(!!a.lay,choice==='正例',choice)
  assert.equal(g.layRites,undefined)
  if(a.lay){
   assert.equal(a.lay.source.prior,t-8)
   w.t+=5;shift(w,[a])
   assert.equal(a.lay.last,undefined)
   w.t++;a.act='歇息'
   assert.equal(shift(w,[a])[0].action,'谢仓礼')
   assert.equal(g.layRites.hours,1)
   assert.deepEqual(credits(w),[])
  }
 }
})
test('桥上通行可以催生异于仓礼的习俗，仪礼须到场，重建公仓不能冒用原地点',()=>{
 const {w,g,p,people:[a]}=fixture()
 a.trait='探索'
 let t=92
 while(hash(w.seed+t,a.id,'渡'.charCodeAt(0))>.52)t++
 w.t=t+1
 const r=a.lastTransit={t,p:p+2,kind:'bridge',action:'探索',result:'完成',delta:0,wait:3}
 w.traffic.points[p+2]={p:p+2,kind:'bridge',receipts:[{...r,id:a.id,life:a.life}]}
 shift(w,[a])
 assert.equal(a.lay.source.k,'渡')
 a.p=p+8;w.t+=6;a.act='歇息'
 assert.equal(shift(w,[a])[0].action,'采木')
 a.p=p;w.t++;a.act='歇息'
 assert.equal(shift(w,[a])[0].action,'守渡礼')
 assert.equal(a.lay.site,p)
 w.build[p].counterSerial++
 w.t+=48
 assert.equal(shift(w,[a])[0].action,'采木')
 assert.equal(g.layRites.hours,1)
 assert(!a.lay)
})
test('家乡重温河灯节只能成为缘起，外乡文化传人和同一小时不能再计一次',()=>{
 for(const foreign of [true,false]){
  const {w,g,p,people:[a]}=fixture()
  a.trait='互助'
  let t=82
  while(hash(w.seed+t,a.id,'灯'.charCodeAt(0))>.52)t++
  w.t=t+6
  a.festival={origin:g.id,last:t,since:15,count:2,rest:1000}
  g.fairs={receipts:[{by:a.id,t,p,k:'重温',origin:g.id,recognised:foreign}]}
  assert.equal(shift(w,[a])[0].action,'采木')
  assert.equal(!!a.lay,!foreign)
  if(!foreign){
   w.t+=6;a.act='歇息'
   assert.equal(shift(w,[a])[0].action,'传灯礼')
   assert.deepEqual(credits(w),[])
   assert.equal(g.layRites.hours,1)
  }
 }
})
test('三次另择时日的劳动取舍才签名，神明不得平分民礼成果，同人不得重计',()=>{
 const {w,g,people}=fixture()
 const [a]=attendee(w,people)
 assert.deepEqual(credits(w),[a.id])
 assert.equal(g.layRites.hours,3)
 assert.equal(g.layRites.rites,3)
 assert.deepEqual(a.lay.proof.practice.map(q=>q.t),[100,148,196])
 assert.deepEqual(Object.keys(w.river.gods[1].followers),[])
 assert.deepEqual(Object.keys(w.river.shrines),[])
 w.t=244;shift(w,[a])
 assert.equal(g.layRites.hours,4)
 assert.equal(w.river.age.civs[1].examples.民礼.length,1)
 assert.equal(localFaith({book:{传统:{1:1,2:1},民礼:{2:1,3:1}}}),3)
 a.religion={by:1}
 record(w,1,'传统',a.id,1,{by:1})
 settleLay(w,record)
 assert.deepEqual(credits(w),[])
 assert.equal(progress(w.river.age.civs[1],w.river.age.rules).at(-1).checks[0][1],1)
})
test('改信、迁离、死亡、复活和长期没有行动都退出在册名单',()=>{
 for(const reason of ['离开','死亡','复活','改信','久别']){
  const {w,people}=fixture()
  const [a]=attendee(w,people)
  if(reason==='离开')a.tribe=2
  if(reason==='死亡')a.dead=true
  if(reason==='复活')a.life++
  if(reason==='改信')a.religion={by:1}
  if(reason==='久别'){w.t+=144;settleLay(w,record);assert.deepEqual(credits(w),[a.id]);w.t++}
  settleLay(w,record)
  assert.deepEqual(credits(w),[],reason)
 }
})
test('时期交界只留传说，旧仪式不能凑满新一轮的三次',()=>{
 const {w,people:[a]}=fixture()
 seed(w,a)
 shift(w,[a])
 w.t+=48;shift(w,[a])
 w.river.age.number++
 w.river.age.civs={}
 w.river.age.start=w.t
 w.t+=48;shift(w,[a])
 assert.equal(a.lay.practice.length,1)
 assert.deepEqual(credits(w),[])
 w.t+=48;shift(w,[a]);w.t+=48;shift(w,[a])
 assert.deepEqual(credits(w),[a.id])
 assert.equal(a.lay.proof.practice[0].t,196)
})
test('不得覆盖政策、农户急事、军令与紧急求生，也不为未执行的行动记账',()=>{
 const {w,g,people:[a]}=fixture()
 seed(w,a)
 for(const prop of ['sleeping','emergency','guided','policyChoice','decision','mission','cooperate','marketWork','routeNote']){
  assert.equal(shift(w,[a],([z])=>{z[prop]=true})[0].action,'采木',prop)
  a.act='歇息'
 }
 for(const prop of ['duty','exchange','construction','project','supplyTrip','guide','seedTrip','load']){
  a[prop]=true
  assert.equal(shift(w,[a])[0].action,'采木',prop)
  delete a[prop]
  a.act='歇息'
 }
 const z={a,e:{},action:'采木',target:a.p+1}
 festivalShift(w,[z],()=>[])
 a.act='躲避'
 settleLay(w,record)
 assert.equal(g.layRites,undefined)
})
test('两次遇到忙人后改成等人主动问，双方付费；听完不等于后来练过',()=>{
 const {w,g,people:[a,b,c,d]}=fixture()
 const s=learn(w,a,b,c)
 assert.equal(s.hours,3)
 const v=s.versions[0]
 assert(v.question)
 assert.deepEqual(v.failures.map(f=>f.listener),[b.id,c.id])
 w.t=148;shift(w,[a])
 w.t=173
 const denied=shift(w,[a,d],([,z])=>{z.action='取粮'})
 assert.equal(denied[0].action,'采木')
 assert.equal(v.waited,1)
 d.links[a.id]={trust:99}
 w.t=185
 while(hash(w.seed+w.t,d.id,a.id)>.7)w.t++
 assert(w.t<196)
 a.act='歇息'
 const appeal=shift(w,[a,d])
 assert.deepEqual(appeal.map(z=>z.action),['说起谢仓礼','问起谢仓礼'])
 assert.equal(s.hours,6)
 assert.equal(s.students,1)
 assert.equal(v.attempts,1)
 assert.equal(v.agreed,1)
 assert.equal(v.returned,0)
 const view=layView(w,g)
 w.t+=6;shift(w,[d])
 assert.equal(v.returned,1)
 assert.equal(view.lay.versions[0].returned,0)
 assert.equal(s.lastStudent.teacher.id,a.id)
 assert.equal(s.lastStudent.work,'采木')
 assert.deepEqual(credits(w),[])
})
test('亲疏和当场目击会改变询问对象，旧见证不授给复活者',()=>{
 const {w,g,people:[a,b,c,d,f]}=fixture()
 seed(w,a)
 shift(w,[a,f])
 for(const x of [b,c])x.links[a.id]={trust:3}
 w.t=101;shift(w,[a,b])
 w.t=137;shift(w,[a,c])
 const v=g.layRites.versions[0]
 assert(!v.question)
 assert(v.failures.every(q=>q.answer==='不信任'))
 w.t=148;shift(w,[a])
 w.t=173
 const saved=structuredClone(w)
 const answer=shift(w,[a,d,f])
 assert.equal(answer[0].action,'说起谢仓礼')
 const e=g.layRites.receipts.at(-1)
 assert.equal(e.listener,f.id)
 assert.equal(e.seen.t,100)
 assert.equal(e.passed,d.id)
 const prior=saved.people[0],next=saved.people[f.id-1]
 next.life++
 assert.equal(shift(saved,[prior,next])[0].action,'采木')
 assert.equal(saved.civic.groups[1].layRites.versions[0].waited,1)
})
test('旧的在册证词不被近期名单挤掉，撤销当前资格也不抹去已经发生的达标',()=>{
 const {w,g,people}=fixture()
 attendee(w,people,6)
 const book=w.river.age.civs[1]
 book.examples.民礼=[]
 settleVictory(w)
 const first=w.river.age.winner
 assert.equal(first.via,'信仰')
 assert.equal(first.proof.length,6)
 assert(first.proof.every(q=>q.practice.length===3))
 for(const a of people)a.dead=true
 settleLay(w,record)
 assert.equal(localFaith(book),0)
 assert.equal(first.proof.length,6)
 assert.equal(layView(w,g,book).lay.proof,undefined)
})
test('神明与自发民礼可以共同达标，按独立的人给证词，民礼不额外增加神明成绩',()=>{
 const {w,people}=fixture()
 attendee(w,people,4)
 for(const a of people.slice(4,6)){
  a.religion={by:1}
  record(w,1,'传统',a.id,1,{by:1})
  record(w,1,'追随',a.id,1,{origin:1},true)
 }
 settleVictory(w)
 const first=w.river.age.winner
 assert.equal(first.via,'信仰')
 assert.deepEqual(first.checks,[['本土信俗的信奉者',6,6]])
 assert.equal(first.proof.filter(x=>x.k==='民礼').length,4)
 assert.equal(first.proof.filter(x=>x.k==='传统').length,2)
 assert.equal(new Set(first.proof.map(x=>x.id)).size,6)
 assert.equal(Object.keys(w.river.age.gods[1].book.追随).length,2)
})
test('改过的会面方法等不到人也会撤回，不收取未发生的谈话费',()=>{
 const {w,people:[a,b,c,d]}=fixture()
 const s=learn(w,a,b,c)
 for(const t of [148,173,185,196,197,209,221,233]){
  w.t=t
  a.act='歇息'
  shift(w,[a,d],([,z])=>{z.action='取粮'})
 }
 const v=s.versions[0]
 assert(v.waited>=3)
 assert.equal(v.ended,233)
 assert.equal(v.attempts,0)
 assert.equal(s.accepted,0)
 assert.equal(s.hours,s.rites+2)
})
