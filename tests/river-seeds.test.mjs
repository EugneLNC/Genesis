import {test} from 'node:test'
import assert from 'node:assert/strict'
import {run} from '../core/rules.mjs'
import {openWorld} from '../core/rivers.mjs'
import {death,revive} from '../core/world.mjs'
import {recognize} from '../core/society.mjs'
import {markAction} from '../core/learning.mjs'
import {riverPage} from '../core/river-view.mjs'
import {discern} from '../core/divinity.mjs'
import {depotView} from '../core/stockbook.mjs'
import {farmPlan,settleFarm} from '../core/farm.mjs'
import {requestSeed,issueSeed,afterSeedTrip,returnSeedTrip,resumeSeed,glimpseSteps,viewSeedTrips,seedChoice,seedRecipe,receiptRecipe,trustsReceipt} from '../core/seed-trips.mjs'
import {atCounter,beginTraffic,endTraffic} from '../core/traffic.mjs'
import {xy} from '../core/web/land.js'
const depot=xy(120,120),coop=depot+1,field=depot+3
const task=(target,action,reason)=>({target,action,reason,farmJob:true})
const officer=(w,a)=>w.civic.groups[a.tribe]
function village(schema=36){
 const w=openWorld({play:'guardian',landscape:'ridge',seed:947,offline:true},schema)
 w.t=18
 const a=w.people[0]
 Object.assign(a,{age:91,p:depot,from:depot,bag:0,food:91,hp:95,water:80,sight:5,wood:1})
 w.tiles[depot]=4;w.tiles[field]=4;w.tiles[coop]=4
 const b=w.build[depot]={kind:'store',clan:a.tribe,stock:7}
 const f=w.build[field]={kind:'field',seeded:false,crop:'bean',moisture:60,stock:0,growth:0,harvests:0,clan:a.tribe}
 const c=w.build[coop]={kind:'pen',animal:'hen',flock:[100,100],feed:1,grass:17,stock:0,clan:a.tribe}
 a.memory=[{p:depot,k:'house',building:'store',stock:7},{p:coop,k:'farm'},{p:field,k:'farm'}]
 const z={a,action:'采木',e:{},target:depot-1}
 return {w,a,b,c,f,z,s:()=>a.seedLedger}
}
function pickup({w,a,z,b},feeding=true){
 const job=requestSeed(w,a,z,{p:depot,stock:b.stock},feeding?coop:field,feeding?'添饲料':'播种',task,new Set())
 assert.equal(job.action,feeding?'取饲料':'取种')
 const stock=b.stock
 settleFarm(w,a,depot,job.action)
 afterSeedTrip(w,{a,...job},[0])
 assert.equal(a.bag,1)
 assert.equal(b.stock,stock-1)
 assert.equal(a.seedTrip.picked,w.t)
}
function record(w,a,p,action){
 const before=[a.bag,a.wood,a.stone,a.hand?.made||0]
 const z={a,action,target:p,stockBefore:w.build[p].stock}
 settleFarm(w,a,p,action)
 afterSeedTrip(w,z,before)
 recognize(w,z,before)
 markAction(w,a,z)
 return z
}

test('领粮要在窗口结算，余粮、归属与需要随时会变',()=>{
 const {w,a,b,z,c}=village()
 const p=farmPlan(w,a,z)
 assert.equal(p.action,'取饲料')
 assert.equal(b.stock,7)
 assert.equal(a.bag,0)
 b.stock=3
 settleFarm(w,a,depot,p.action)
 assert.equal(a.bag,0)
 b.stock=7
 const who=b.clan
 b.clan=who+1
 settleFarm(w,a,depot,p.action)
 assert.equal(a.bag,0)
 b.clan=who
 c.feed=2
 settleFarm(w,a,depot,p.action)
 assert.equal(a.bag,0)
 assert.ok(!a.seedTrip)
 c.feed=1
 settleFarm(w,a,depot,p.action)
 assert.equal(a.bag,0)
 const old=village(31)
 settleFarm(old.w,old.a,depot,'取饲料')
 assert.equal(old.a.bag,1)
 assert.ok(!old.a.seedTrip)
})
test('饥饿、逃离和救援优先，危急时允许吃掉随身那份，绝不算送达',()=>{
 const v=village()
 const {a,w,s,z}=v
 pickup(v)
 w.t++
 for(const extra of [{action:'逃离'},{action:'进食'},{emergency:true},{policyChoice:true},{guided:true},{foe:{}}]){
  const emergency={...z,...extra}
  assert.equal(farmPlan(w,a,emergency),emergency)
 }
 a.bag=0
 afterSeedTrip(w,{a,action:'进食'},[1])
 assert.deepEqual([s().issued,s().spent,s().used,s().returned],[1,1,0,0])
 w.t++
 pickup(v)
 w.t++;a.bag=0
 afterSeedTrip(w,{a,action:'送饭'},[1])
 assert.deepEqual([s().issued,s().other,s().used,s().returned],[2,1,0,0])
 assert.equal(v.b.stock,5)
})
test('改道实领按所在仓记，到鸡舍才转成饲料，过期与入冬不领种',()=>{
 const {w,a,b,c,z,s}=village()
 const p=farmPlan(w,a,z)
 const next=depot-1
 const other=w.build[next]={...b}
 a.p=next
 issueSeed(w,a,next,p.action)
 assert.equal(a.seedTrip.source,next)
 assert.deepEqual([b.stock,other.stock,a.bag],[7,6,1])
 w.t++
 const job=farmPlan(w,a,z)
 assert.equal(job.target,coop);assert.equal(job.action,'添饲料')
 settleFarm(w,a,coop,job.action)
 assert.equal(c.feed,1)
 a.p=coop
 record(w,a,coop,job.action)
 assert.equal(c.feed,2)
 assert.equal(s().used,1)
 assert.equal(a.bag,0)
 assert.ok(!a.seedTrip)
 a.p=depot
 requestSeed(w,a,z,{p:depot,stock:7},field,'播种',task)
 w.t=a.seedTrip.until+1
 issueSeed(w,a,depot,'取种')
 assert.equal(b.stock,7)
 w.t=504
 a.seedTrip.until=w.t+8
 issueSeed(w,a,depot,'取种')
 assert.equal(b.stock,7)
})

test('退料只记一次，夹在普通入仓与收成里也不能刷送达或职业功劳',()=>{
 for(const more of [0,2])for(const farm of [true,false]){
  const v=village()
  const {w,a,s,b}=v
  const prior=officer(w,a).ledger.food||0
  const delivered=w.farmStats?.stored||0
  const service=a.service||0
  pickup(v);w.t++
  a.bag+=more
  a.load=farm?'小麦':undefined
  const n=a.bag,z={a,action:farm?'运粮入仓':'入仓',target:depot,stockBefore:b.stock}
  const before=[n,a.wood,a.stone,a.hand?.made||0]
  if(farm)settleFarm(w,a,depot,z.action)
  else assert.ok(returnSeedTrip(w,z,b,n))
  assert.equal(returnSeedTrip(w,z,b,1),false)
  afterSeedTrip(w,z,before)
  recognize(w,z,before)
  markAction(w,a,z)
  assert.equal(s().returned,1)
  assert.equal(s().used,0)
  assert.equal(a.bag,0)
  assert.equal(before[0],more)
  assert.equal(b.stock,7+more)
  const book=depotView(w,depot)
  assert.equal(book.totals['农牧退料'],1)
  assert.equal(book.totals['取饲料'],-1)
  assert.equal(book.totals[farm?'收成入仓':'普通入仓']||0,more)
  assert.equal((w.farmStats?.stored||0)-delivered,farm?more:0)
  assert.equal((a.service||0)-service,more?1:0)
  assert.equal((officer(w,a).ledger.food||0)-prior,more)
  assert.equal(z.delivered,more)
 }
})
test('窗口见人正排队取粮时不加塞，自己快饿时不接远单',()=>{
 const {w,a,z}=village()
 w.traffic.points[depot]={queue:[{id:2,action:'取粮'}]}
 assert.ok(!farmPlan(w,a,z).farmJob)
 assert.ok(!a.seedTrip)
 w.traffic.points[depot].queue=[]
 a.food=63
 assert.ok(!farmPlan(w,a,z).farmJob)
 assert.ok(!a.seedTrip)
 a.food=96
 assert.equal(farmPlan(w,a,z).action,'取饲料')
})
test('视野之外的田和粮仓不能远程验证，不读同伴意图',()=>{
 const {w,a,z}=village()
 const place=depot+9
 a.memory=[{p:place,k:'house',building:'store',stock:4},{p:field,k:'farm'}]
 const saved=w.build
 w.build=new Proxy(saved,{get(o,k){assert.notEqual(String(k),String(place));return o[k]}})
 a.wood=4;w.t=96+a.id%4
 const q=farmPlan(w,a,z)
 assert.equal(q.target,place)
 assert.equal(q.action,'取种')
 assert.equal(resumeSeed(w,a,z,task).target,place)
 const b={kind:'human',p:field-1,from:field-2,get goal(){throw Error('内心不可见')},get act(){throw Error('不读取下一项工作')}}
 assert.equal(glimpseSteps(a,field,[b]),128)
 assert.equal(glimpseSteps(a,field,[{kind:'human',p:field-1,from:field-1}]),256)
 assert.equal(glimpseSteps(a,field,[{kind:'human',from:field-1,p:field-2}]),512)
 assert.equal(glimpseSteps(a,place,[b]),0)
 a.from=depot-5
 assert.equal(glimpseSteps(a,field,[b]),0)
})
test('死亡中断实物流转，复活不能借上辈子的退料凭据再领功',()=>{
 const v=village()
 const {w,a,b,s}=v
 const life=a.life
 pickup(v)
 death(w,a,'衰老',{})
 assert.ok(a.dead)
 assert.equal(s().lost,1)
 assert.ok(!a.seedTrip)
 assert.equal(b.stock,6)
 death(w,a,'衰老',{})
 assert.equal(s().lost,1)
 assert.ok(revive(w,a,{cost:0,p:'here',times:1,hp:90,memory:'all'},'seed'))
 assert.equal(a.life,life+1)
 assert.ok(!viewSeedTrips(a))
 assert.equal(returnSeedTrip(w,{a},b,1),false)
 assert.equal(b.stock,6)
})

function doubleBooked(v,nearby=false,meal=91){
 const {w,a,z,c,f}=v
 w.t+=26;a.p=depot;a.from=depot;a.food=91;c.feed=1;f.seeded=false
 pickup(v)
 w.t++
 c.feed=2;a.food=meal
 const others=nearby?[{kind:'human',p:field-1,from:field-2}]:[]
 return resumeSeed(w,a,z,task,new Set(),undefined,others)
}
function giveBack(v){
 const {w,a,b}=v
 a.p=depot
 const j={a,target:depot,action:'入仓',stockBefore:b.stock}
 const before=[1,0,0,0]
 assert.equal(returnSeedTrip(w,j,b,1),true)
 afterSeedTrip(w,j,before)
}
test('亲身退料产生转送程序，同样处境一成一败后才把脚步写进选择，再遇到时应用',()=>{
 const v=village()
 const {w,a,s,z,f}=v
 assert.equal(doubleBooked(v).action,'入仓')
 assert.equal(s().version,0)
 giveBack(v)
 assert.equal(s().version,1)
 assert.equal(s().changes.at(-1).divert,true)
 assert.ok(!s().attention)
 assert.equal(doubleBooked(v).action,'播种')
 a.p=field;w.t++;record(w,a,field,'播种')
 assert.equal(s().rescued,1)
 assert.equal(s().version,1)
 assert.equal(doubleBooked(v,true).action,'播种')
 f.seeded=true;w.t++
 assert.equal(resumeSeed(w,a,z,task,new Set(),undefined,[]).action,'入仓')
 giveBack(v)
 assert.equal(s().version,2)
 const last=s().changes.at(-1)
 assert.equal(last.evidence.name,'toward')
 assert.equal(last.checked,2)
 assert.equal(last.fixed,1)
 assert.ok(!last.prior.includes('x.toward')&&last.code.includes('x.toward'))
 assert.equal(s().used,1)
 assert.equal(s().returned,2)
 const same=JSON.parse(JSON.stringify(w))
 const other=same.people[0]
 assert.equal(viewSeedTrips(other).code,last.code)
 assert.equal(riverPage(w,{page:'学法',id:a.id}).seedTrips,undefined)
 discern(w,a.id)
 const info=riverPage(w,{page:'学法',id:a.id}).seedTrips
 assert.equal(info.version,2);assert.ok(!('proof' in info))
 assert.equal(doubleBooked(v,true).action,'入仓')
 f.seeded=true;w.t++;giveBack(v)
 assert.equal(s().confirmed,1);assert.equal(s().version,2)
 assert.equal(s().informed,1)
 assert.equal(s().insight.end,w.t)
 assert.equal(s().insight.choice,'退回粮仓')
 assert.equal(s().insight.alternative,'转送别处')
 assert.equal(s().insight.clue,'toward')
 assert.equal(s().insight.outcome,'退料')
 assert.equal(s().insight.v,2)
 assert.equal(viewSeedTrips(other).insight,undefined)
 assert.equal(doubleBooked({w:same,a:other,z:{...z,a:other},c:same.build[coop],f:same.build[field],b:same.build[depot]}).action,'播种')
})
test('只冻结当前居民这项学法，其他结算和退料与原来相同，无凭据不能凭空改写',()=>{
 for(const key of ['frozen','trial']){
  const v=village()
  const {w,a,s}=v
  if(key==='frozen')w.river.holdSeedTrips={id:a.id,life:a.life}
  else w.fixedRoutines=true
  assert.equal(doubleBooked(v).action,'入仓')
  giveBack(v)
  assert.equal(s().issued,1)
  assert.equal(s().returned,1)
  assert.equal(s().version,0)
  assert.equal(doubleBooked(v).action,'入仓')
 }
})
test('播种与饲养的个人程序可读、可保存，覆盖 2048 种处境',()=>{
 const rules={divert:{k:0,y:false,n:{k:7,y:false,n:true}},defer:{k:3,y:false,n:{k:4,y:false,n:{k:0,y:true,n:false}}}}
 const keys=['feed','field','near','ready','hungry','waiting','recent','toward','paused','leaving','divert']
 // Executable view generated only from this local literal, never from a world.
 const props=keys.map((key,j)=>key+':!!(i&'+(1<<j)+')').join(',')
 const code='xs=>xs.map(i=>('+seedRecipe(rules)+')({'+props+'}))'
 const shown=[]
 for(let t=0;t<2048;t+=128)shown.push(...run(code,Array.from({length:128},(_,j)=>t+j)))
 for(let i=0;i<2048;i++){
  const x=Object.fromEntries(keys.map((k,n)=>[k,!!(i&1<<n)]))
  assert.equal(seedChoice(rules,x),shown[i])
 }
})

test('同一条判断分支一成一败时能扩展观察，回程看不到结果就不作结论',()=>{
 const v=village(),{w,a,z,s,f}=v
 doubleBooked(v);giveBack(v)
 doubleBooked(v)
 a.p=field;w.t++;record(w,a,field,'播种')
 // The second worker is a little hungrier. The procedure does not use
 // hunger for transfers, so the two journeys still went down the same path.
 assert.equal(doubleBooked(v,true,67).action,'播种')
 f.seeded=true;w.t++
 assert.equal(resumeSeed(w,a,z,task,new Set(),undefined,[]).action,'入仓')
 giveBack(v)
 assert.equal(s().changes.at(-1).evidence.name,'toward')
 const before=structuredClone(s().proof),version=s().version
 assert.equal(doubleBooked(v,true,67).action,'入仓')
 a.sight=1
 w.build=new Proxy(w.build,{get(o,k){assert.notEqual(String(k),String(field));return o[k]}})
 w.t++;giveBack(v)
 assert.deepEqual(s().proof,before)
 assert.equal(s().version,version)
 assert.equal(s().confirmed,undefined)
 assert.equal(s().informed,1)
})
test('在城外失去粮仓，改为自用。不会把消失的粮仓当成退料地点',()=>{
 const v=village(),{w,a,c,f,s,z}=v
 pickup(v)
 delete w.build[depot]
 w.t++;f.seeded=true;c.feed=3
 assert.equal(resumeSeed(w,a,z,task,new Set(),undefined,[]),undefined)
 assert.equal(a.seedTrip.phase,'另用')
 assert.equal(a.bag,1)
 a.bag=0
 afterSeedTrip(w,{a,action:'进食'},[1])
 assert.equal(s().spent,1)
 assert.equal(s().returned,0)
 assert.equal(s().version,0)
 assert.ok(!a.seedTrip)
})
test('只在亲眼看见一小时内已补好时学会等等。只踩空一次长途差事不会凭空推断',()=>{
 for(const delay of [1,3]){
  const v=village(),{w,a,z,b,c,f,s}=v
  const others=[{kind:'human',p:coop,from:coop+1}]
  f.seeded=true
  const fetch=()=>requestSeed(w,a,z,{p:depot,stock:b.stock},coop,'添饲料',task,new Set(),others)
  const first=fetch()
  issueSeed(w,a,depot,first.action)
  w.t+=delay;c.feed=2
  assert.equal(resumeSeed(w,a,z,task,new Set(),undefined,others).action,'入仓')
  giveBack(v)
  assert.equal(s().version,+(delay===1))
  w.t+=26;c.feed=1
  const next=fetch()
  if(delay===1){
   assert.equal(next.action,z.action)
   assert.equal(a.seedTrip.phase,'再看')
   c.feed=2;w.t++
   assert.equal(resumeSeed(w,a,z,task,new Set(),undefined,others),undefined)
   assert.equal(s().saved,1)
   assert.equal(s().issued,1)
   assert.equal(b.stock,7)
   c.feed=1;w.t+=26
   assert.equal(requestSeed(w,a,z,{p:depot,stock:b.stock},coop,'添饲料',task,new Set(),[]).action,'取饲料')
  }else assert.equal(next.action,'取饲料')
 }
})

test('排队的农牧退料也占一个入仓窗口，只有结算才改票据，不能重复领取',()=>{
 const v=village(),{w,a,b,s}=v
 pickup(v)
 const job={a,action:'入仓',target:depot}
 w.t++
 beginTraffic(w,[job])
 const counter=w.traffic.points[depot]
 assert.ok(counter)
 counter.served=counter.capacity
 const give=()=>atCounter(w,a,depot,'入仓',()=>returnSeedTrip(w,job,b,1))
 give()
 assert.equal(a.lastTransit.result,'排队')
 assert.equal(a.lastTransit.action,'入仓')
 assert.equal(a.bag,1)
 afterSeedTrip(w,job,[1])
 assert.equal(s().wait,1)
 assert.equal(s().returned,0)
 endTraffic(w)
 w.t++
 beginTraffic(w,[job])
 give()
 assert.equal(a.bag,0)
 afterSeedTrip(w,job,[1])
 assert.equal(s().returned,1)
 assert.equal(s().issued,1)
 assert.equal(b.stock,7)
 assert.equal(counter.served,1)
 const receipt=counter.receipts[0]
 assert.equal(receipt.delta,1)
 assert.equal(receipt.action,'农牧退料')
 assert.equal(a.lastTransit.action,'农牧退料')
 assert.equal(receipt.wait,1)
 give()
 assert.equal(counter.served,1)
 assert.equal(counter.receipts.length,1)
 assert.equal(s().returned,1)
 endTraffic(w)
})

test('已有个人经验的世界切到固定行为对照时不再调用学到的分支，记录仍留存',()=>{
 const v=village(),{w,s}=v
 doubleBooked(v);giveBack(v)
 assert.equal(s().version,1)
 w.fixedRoutines=true
 assert.equal(doubleBooked(v).action,'入仓')
 giveBack(v)
 assert.equal(s().version,1)
 assert.equal(s().detours,0)
 w.fixedRoutines=false
 assert.equal(doubleBooked(v).action,'播种')
})

test('坏坐标、非整数退料、仓存异常都不能凭空增加领料与收成',()=>{
 const v=village(),{w,a,b,z,s}=v
 assert.equal(requestSeed(w,a,z,{p:-1,stock:6},field,'播种',task),undefined)
 assert.equal(requestSeed(w,a,z,{p:depot,stock:6},-1,'播种',task),undefined)
 const job=farmPlan(w,a,z)
 b.stock=Number.NaN
 issueSeed(w,a,depot,job.action)
 assert.equal(a.bag,0)
 assert.equal(s().issued,0)
 b.stock=7
 issueSeed(w,a,depot,job.action)
 assert.equal(s().issued,1)
 for(const count of [-1,0,.5,2,Number.NaN,Infinity])assert.equal(returnSeedTrip(w,{a},b,count),false)
 assert.equal(b.stock,6)
 assert.equal(a.bag,1)
 w.t++;giveBack(v)
 assert.equal(s().returned,1)
 assert.equal(b.stock,7)
})

const witness=[{kind:'human',p:coop,from:coop+1}]
function askAtDoor(v){
 const {w,a,z,b,c,f}=v
 w.t+=26;a.p=depot;a.from=depot;a.food=91;c.feed=1;f.seeded=true
 return requestSeed(w,a,z,{p:depot,stock:b.stock},coop,'添饲料',task,new Set(),witness)
}
function freshReport(v){
 const {w,a,z,c}=v
 const job=askAtDoor(v)
 assert.equal(job.action,'取饲料')
 issueSeed(w,a,depot,job.action)
 w.t++;c.feed=2
 assert.equal(resumeSeed(w,a,z,task,new Set(),undefined,witness).action,'入仓')
 giveBack(v)
}
test('亲自吃过饲料的人重写取信标准，同一种空跑需要第二趟印证才学等候',()=>{
 for(const schema of [36,42]){
  const v=village(schema),{w,a,s}=v
  pickup(v);w.t++
  a.bag=0
  afterSeedTrip(w,{a,action:'进食'},[1])
  freshReport(v)
  if(schema===36){
   assert.equal(s().version,1)
   assert.ok(!s().judge)
   continue
  }
  assert.equal(s().version,0)
  const j=s().judge
  assert.equal(j.version,1);assert.equal(j.denied,1)
  assert.equal(j.changes[0].meals,1)
  assert.ok(!j.changes[0].prior.includes('x.repeat'))
  assert.ok(j.changes[0].code.includes('x.repeat')&&j.changes[0].code.includes('!x.hungry'))
  assert.equal(trustsReceipt(j.rules,{proven:true,feed:true,hungry:true}),true)
  assert.equal(trustsReceipt(j.rules,{feed:true,repeat:true,hungry:true}),false)
  assert.equal(trustsReceipt(j.rules,{feed:false,repeat:false,hungry:true}),true)
  assert.equal(viewSeedTrips(a).judge.memory,undefined)
  const untouched=structuredClone(a.seedLedger)
  const quiz=viewSeedTrips(a).judge.exercise
  assert.deepEqual(quiz,{actual:0,answers:[1,3,1,1,1,3,1,1]})
  quiz.answers.fill(0)
  assert.deepEqual(a.seedLedger,untouched,'只看旁证不能改变当事人的标准')
  assert.equal(viewSeedTrips(a).judge.exercise.answers[1],3)
  freshReport(v)
  assert.equal(j.released,1);assert.equal(j.adopted,1)
  assert.equal(j.changed,1)
  assert.equal(j.changes[0].would,true)
  assert.equal(j.changes[0].accept,false)
  assert.equal(j.lastRelease.priorAt,j.changes[0].t)
  assert.equal(j.lastRelease.installed,1)
  assert.equal(viewSeedTrips(a).judge.witnessAt,undefined)
  assert.equal(s().version,1)
  assert.equal(askAtDoor(v).action,'采木')
  assert.equal(a.seedTrip.phase,'再看')
 }
})
test('评估等候时分清获得材料和只打算去采，真实收成还得与送达同时满足',()=>{
 for(const gain of [false,true]){
  const v=village(42),{w,a,s,z}=v
  freshReport(v)
  assert.equal(askAtDoor(v).action,'采木')
  const before=[0,a.wood,a.stone]
  if(gain)a.wood++
  afterSeedTrip(w,z,before)
  w.t++
  const job=resumeSeed(w,a,z,task,new Set(),undefined,witness)
  assert.equal(job.action,'取饲料')
  issueSeed(w,a,depot,job.action)
  w.t++
  a.p=coop
  record(w,a,coop,'添饲料')
  assert.equal(s().judge.additional,+gain)
  assert.equal(s().judge.sacrificed,+(!gain))
  assert.equal(s().saved,0)
  assert.equal(s().late,1)
  assert.equal(s().version,gain?1:2)
  assert.equal(s().used,1)
  assert.equal(s().outcomes.at(-1).earned?.n||0,+gain)
 }
})
test('其他差事耽误过的居民会检查这次退料的缘由，不会把误工归到路人头上',()=>{
 const v=village(42),{w,a,z,c,f,s}=v
 f.seeded=true
 pickup(v)
 w.t++
 afterSeedTrip(w,{a,action:'铺路'},[1])
 w.t++;c.feed=2
 resumeSeed(w,a,z,task,new Set(),undefined,witness)
 giveBack(v)
 assert.equal(s().judge.occupied,1)
 assert.equal(s().outcomes.at(-1).duty,'铺路')
 c.feed=1
 pickup(v)
 w.t++;a.p=coop;record(w,a,coop,'添饲料')
 freshReport(v)
 const method=s().judge.changes.at(-1)
 assert.equal(method.busy,1)
 assert.equal(method.used,1)
 assert.ok(method.code.includes('!x.interrupted'))
 assert.equal(s().version,0)
})
test('改送期间确实吃掉包裹才评估代价。外派、饥饿、按时送达分别归因',()=>{
 for(const interrupted of [false,true]){
  const v=village(42),{w,a,s}=v
  doubleBooked(v);giveBack(v)
  assert.equal(doubleBooked(v).action,'播种')
  if(interrupted){
   w.t++
   afterSeedTrip(w,{a,action:'施工'},[1])
  }
  w.t++;a.bag=0
  afterSeedTrip(w,{a,action:'进食'},[1])
  assert.equal(s().spent,1)
  assert.equal(s().judge.survival,1)
  assert.equal(s().version,interrupted?1:2)
  assert.equal(s().judge.occupied,+interrupted)
  assert.equal(s().rescued,0)
  assert.ok(!s().attention)
 }
})
test('取信标准的展示程序与实际 64 种审核方式和 32 种观察一致',()=>{
 const xs=Array.from({length:32},(_,i)=>({proven:!!(i&1),feed:!!(i&2),repeat:!!(i&4),hungry:!!(i&8),interrupted:!!(i&16)}))
 for(let i=0;i<64;i++){
  const rules={feed:i&7,grain:i>>3}
  assert.deepEqual(run('xs=>xs.map('+receiptRecipe(rules)+')',xs),xs.map(x=>trustsReceipt(rules,x)))
 }
})

test('只记最近八趟，同一个旧见闻不能在新一轮差事里反复佐证',()=>{
 const v=village(42),{w,a,c,s,b}=v
 b.stock=20
 const meal=()=>{
  c.feed=1
  pickup(v);w.t++;a.bag=0
  afterSeedTrip(w,{a,action:'进食'},[1])
 }
 meal()
 freshReport(v)
 for(let i=0;i<8;i++)meal()
 freshReport(v)
 assert.equal(s().judge.memory.feed.length,8)
 assert.equal(s().judge.denied,2)
 assert.equal(s().judge.released,0)
 assert.equal(s().version,0)
})
test('等候后被临时差事打断，回来太晚就不能当作等一小时省了一趟',()=>{
 const v=village(42),{w,a,c,z,s}=v
 freshReport(v)
 askAtDoor(v)
 assert.equal(a.seedTrip.phase,'再看')
 w.t++
 afterSeedTrip(w,{a,action:'铺路'},[0])
 w.t++;c.feed=2
 resumeSeed(w,a,z,task,new Set(),undefined,witness)
 assert.equal(s().saved,0)
 assert.equal(s().unclear,1)
 assert.equal(s().judge.occupied,1)
 assert.equal(s().judge.sacrificed,0)
 assert.equal(s().outcomes.at(-1).outcome,'未看清')
})
test('等候时真采到食物、回头亲眼见已补足，两份结果单独记，不能作第二次领粮',()=>{
 const v=village(42),{w,a,b,c,z,s}=v
 freshReport(v)
 const n=b.stock
 askAtDoor(v)
 a.bag=2
 afterSeedTrip(w,{a,action:'收割'},[0,a.wood,a.stone])
 w.t++;c.feed=2
 resumeSeed(w,a,z,task,new Set(),undefined,witness)
 assert.equal(s().saved,1)
 assert.equal(s().used,0)
 assert.equal(a.bag,2)
 assert.equal(s().outcomes.at(-1).earned.n,2)
 assert.equal(b.stock,n)
 assert.equal(s().issued,1)
})
