import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {changeStock,moveCargo,depotView} from '../core/stockbook.mjs'
import {takeMaterials,finishMaterials,toolsIssued,handoverDepot,auditFreight} from '../core/merchant.mjs'
import {acceptUses,storeLabor,closeSupply,paidTrade} from '../core/attainment.mjs'
import {record,progress} from '../core/ages.mjs'
import {comparePurchases,derivePurchases,purchaseCode,purchaseAction,markDeparture,
 receiptReturned,inspectPurchases,freezePurchaseRules,merchantAccount} from '../core/merchant-school.mjs'

const copy=x=>JSON.parse(JSON.stringify(x))
const newStore=clan=>({clan,kind:'store',stock:0,wood:0,stone:0})
const person={id:1,tribe:1,name:'阿禾'}
function setup(schema=61){
 const groups={},build={}
 for(const id of [1,2,3]){
  const p=21800+8*id
  groups[id]={id,p,stores:[p],name:id+'村',members:[1,2,3],need:2}
  build[p]=newStore(id)
 }
 return {t:1,build,events:[],people:[],civic:{groups},river:{schema,play:'guardian',age:{start:0,civs:{},gods:{},rules:{version:4,term:48}}}}
}
const store=(w,id)=>w.build[w.civic.groups[id].p]
const age=(w,id=1)=>w.river.age.civs[id]
const amt=(w,k='实用',id=1)=>Object.values(age(w,id)?.book?.[k]||{}).reduce((s,x)=>s+x,0)
const lot=(w,m,id=1)=>w.civic.groups[id].freight.lots[m]
function mission(w,id,payment='wood',want='stock',from=1,to=2){
 return {id,from,to,home:w.civic.groups[from].p,p:w.civic.groups[to].p,since:w.t,want,payment,terms:{},kind:'易货'}
}
function exchange(w,m,n=2,pay=1,sent=pay,covenant=false){
 const a=store(w,m.from),b=store(w,m.to)
 m.terms.barter={paid:pay,n}
 if(covenant)m.terms.covenant={source:m.id-1}
 m.receipts={}
 moveCargo(w,a,m,-sent,'交易转出',m.payment)
 w.t++
 moveCargo(w,b,m,pay,'交易转入',m.payment)
 moveCargo(w,b,m,-n,'交易转出',m.want)
 const arrived=(g,k,u)=>{
  m.receipts[g]=w.t
  record(w,g,'到货',m.id,u)
  paidTrade(w,w.civic.groups[g],m,k,u)
 }
 arrived(m.to,m.payment,pay)
 w.t++
 moveCargo(w,a,m,n,'交易转入',m.want)
 if(sent>pay)moveCargo(w,a,m,sent-pay,'原货退回',m.payment)
 arrived(m.from,m.want,n)
 m.arrivedHome=w.t
 return m
}
function meals(w,n,id=1,kind='居民取用'){
 for(let i=0;i<n;i++)changeStock(w,store(w,id),-1,kind,'阿禾')
 acceptUses(w,record)
}
function food(w,n,covenant=false){
 const a=store(w,1),b=store(w,2)
 a.wood=1;b.stock=n
 return exchange(w,mission(w,12),n,1,1,covenant)
}
test('同样的入仓，旧局按收货算，新局按用货算。原库存账不被新证书改动',()=>{
 for(const version of [60,61]){
  const w=setup(version),a=store(w,1);a.stock=1
  food(w,3)
  const score=()=>progress(age(w),{wealth:19,care:3})[1].checks[0][1]
  assert.equal(score(),version===60?3:0)
  assert.equal(amt(w,'到货'),3)
  meals(w,1);assert.equal(amt(w),0)
  meals(w,1,1,'代领');meals(w,1,1,'携带干粮');meals(w,1)
  const b=depotView(w,w.civic.groups[1].p)
  assert.equal(b.initial+Object.values(b.totals).reduce((s,v)=>s+v,0),b.stock)
  assert.equal(score(),version===60?3:2)
  if(version===60)assert(!a.parcels)
  else{
   assert.equal(lot(w,12).unknown,1)
   assert.equal(lot(w,12).used,2)
  }
 }
})
test('退回的原货不算第二次到货，退单复原原始批号，部分转卖后只核销留下的份额',()=>{
 const w=setup();food(w,4)
 const a=store(w,1),m=mission(w,13,'stock','stone',1,3)
 moveCargo(w,a,m,-2,'交易转出')
 assert.equal(lot(w,12).exported,2)
 moveCargo(w,a,m,2,'原货退回')
 assert.equal(lot(w,12).held,4)
 assert.equal(lot(w,12).exported,0)
 store(w,3).stone=1
 exchange(w,mission(w,14,'stock','stone',1,3),1,1,2)
 assert.equal(lot(w,12).held,3)
 assert.equal(lot(w,12).exported,1)
 meals(w,3)
 assert.equal(amt(w),3)
 assert.equal(lot(w,14,3).origins[0].prior,12)
 assert.deepEqual(lot(w,14,3).origins[0].via,[2,1,3])
})
test('同样的粮经过两个中转地回到原地，食用可见，经济成绩不增长',()=>{
 const w=setup()
 food(w,2);store(w,3).stone=1
 exchange(w,mission(w,13,'stock','stone',1,3),1,2)
 exchange(w,mission(w,14,'stock','wood',3,2),1,2)
 const l=lot(w,14,2)
 assert.deepEqual(l.via,[2,1,3,2])
 assert.equal(l.loop,2)
 meals(w,2,2)
 assert.equal(l.used,2);assert.equal(amt(w,'实用',2),0)
})
test('调粮、赈济、签约、退货、丢失、没有原始发票，都不能凭一张入仓单计作财富',()=>{
 for(const transfer of ['调粮','赈济']){
  const w=setup(),m=transfer==='调粮'?mission(w,6):mission(w,6,'stock','wood',2,1)
  const a=store(w,1),b=store(w,2);b.stock=3
  moveCargo(w,b,m,-2,transfer+'转出')
  assert(!w.civic.groups[1].freight)
  moveCargo(w,a,m,2,transfer+'转入')
  assert.equal(lot(w,6).used,0)
  meals(w,1);meals(w,1,1,'取种')
  assert.equal(lot(w,6).used,1);assert.equal(lot(w,6).unknown,1)
  assert.equal(w.civic.groups[1].freight.totals.relief,1)
  assert.equal(amt(w),0)
 }
 const w=setup();food(w,2,true);meals(w,2)
 assert.equal(lot(w,12).used,2);assert.equal(amt(w),0)
 moveCargo(w,store(w,1),mission(w,64),1,'交易转入')
 meals(w,1);assert.equal(amt(w),0)
})
test('实领吃饭之外，只认真正落成的工程和已领到的矛。停工和盘亏没有用证',()=>{
 const w=setup(),a=store(w,1),b=store(w,2)
 a.stock=2;b.wood=4;b.stone=2
 exchange(w,mission(w,1,'stock','wood'),4)
 exchange(w,mission(w,2,'stock','stone'),2)
 a.wood--;a.stone--;toolsIssued(w,a,person,true);acceptUses(w,record)
 assert.equal(amt(w),2)
 const j={id:20,g:1,wood:1,stone:1,kind:'修渠',p:200}
 a.wood--;a.stone--;takeMaterials(w,a,j,person);acceptUses(w,record)
 assert.equal(amt(w),2);assert.equal(lot(w,1).building,1)
 for(const status of ['停工','落成']){
  const v=copy(w),plan={...copy(j),status}
  finishMaterials(v,plan);finishMaterials(v,plan);acceptUses(v,record)
  assert.equal(amt(v),status==='停工'?2:4)
  assert.equal(lot(v,1).building,0)
 }
 a.wood=0;toolsIssued(w,a,person,false);acceptUses(w,record)
 assert.equal(amt(w),2);assert.equal(lot(w,1).unknown,2)
})
test('分家和重新合并继承仓货，不合并同号账单。销毁重建不使旧货复原',()=>{
 const w=setup();food(w,2)
 const a=store(w,1)
 handoverDepot(w,a,2);a.clan=2
 changeStock(w,a,-1,'居民取用','阿禾');acceptUses(w,record)
 assert.equal(amt(w),0);assert.equal(amt(w,'实用',2),0)
 assert.equal(lot(w,12).unknown,2)
 const g=w.civic.groups[2];w.build[g.p]=newStore(2)
 auditFreight(w,g);assert.equal(lot(w,12,2).unknown,1)
})
test('旧时代的进口货在实际使用时计入当前时代，同一批不能在不同的期重复取得分工凭据',()=>{
 const w=setup(),g=w.civic.groups[1]
 food(w,3)
 w.river.age={...w.river.age,start:48,civs:{}}
 for(const t of [90,138]){
  w.t=t
  storeLabor(w,g,person,'stock',2);storeLabor(w,g,{...person,id:2},'wood',1)
  meals(w,1)
  w.t=t+6;closeSupply(w,g,6,true,record)
 }
 assert.equal(amt(w,'到货'),0)
 assert.equal(amt(w,'实用'),2)
 assert.equal(amt(w,'互市'),1)
 const x=age(w).examples.互市[0]
 assert.equal(x.useAt,90);assert.equal(x.delivered,3)
})
function inquiry(w,to=2,score=62,want='stock',pay='wood'){
 return {kind:'换粮',want,payment:pay,t:w.civic.groups[to],p:w.civic.groups[to].p,reason:'实测',
  score,terms:{initial:{stock:2,wood:3,stone:2},lot:1,need:1,age:10,reported:1,
   flags:{thin:true,urgent:false},work:''}}
}
function trip(w,opts={}){
 const o=inquiry(w)
 const m=mission(w,18)
 Object.assign(m.terms,o.terms,{sent:1,age:10,...opts})
 markDeparture(w,w.civic.groups[1],m)
 return m
}
function failed(w,m,delay=14){
 w.t+=delay
 m.terms.notice={t:w.t,id:m.to};m.delivered=w.t
 w.t+=delay
 m.arrivedHome=w.t
 receiptReturned(w,w.civic.groups[1],m,{got:0,returned:1,hours:2*delay,rations:1})
}
test('居民未收到回执，不读取远方商店。原货退回后改走另一集市，更新的实报能打消顾虑',()=>{
 const w=setup(),g=w.civic.groups[1],m=trip(w)
 m.terms.notice={t:10,id:2};m.delivered=10
 receiptReturned(w,g,m,{got:0,returned:1})
 assert(!g.merchant)
 failed(w,m)
 assert.equal(g.merchant.changes[0].act,'另找货源')
 const bids=()=>[inquiry(w),inquiry(w,3,61)]
 const a=bids()
 // A local council must not read even a single field of this distant store.
 Object.defineProperty(w.build,m.p,{get(){throw Error('remote inventory')}})
 comparePurchases(w,g,a)
 assert.deepEqual(a.map(o=>o.t.id),[3])
 assert.equal(g.merchant.decisions[0].x.eta,14)
 const b=bids();Object.assign(b[0].terms,{reported:3,age:0,flags:{thin:false}})
 comparePurchases(w,g,b);assert.equal(b[0].t.id,2)
 const c=bids();c[0].terms.flags.urgent=true;comparePurchases(w,g,c);assert.equal(c[0].t.id,2)
 const d=bids();d[0].terms.routed={m:1};comparePurchases(w,g,d);assert.equal(d[0].t.id,2)
 const e=bids();freezePurchaseRules(w);comparePurchases(w,g,e);assert.equal(e[0].t.id,2)
})
test('商队记录实际路程与承诺期限。旧承诺过期后按普通价重新比较，不放弃划算的现货',()=>{
 const w=setup(),g=w.civic.groups[1],m=trip(w,{promise:{m:1,t:0,expires:9}})
 m.terms.promiseState='过期';m.terms.travel.rough=4;m.terms.travel.via='芦泽';m.terms.travel.penalty=8
 failed(w,m,13)
 const a=[inquiry(w),inquiry(w,3,61)]
 a[0].terms.promise={m:20,t:w.t,expires:w.t+15}
 comparePurchases(w,g,a)
 const d=g.merchant.decisions.at(-1)
 assert.equal(d.x.eta,16);assert.equal(d.x.via,'芦泽')
 assert.equal(d.before.promise,20);assert.equal(d.after.to,3)
 assert.equal(a[0].terms.promise,undefined)
 assert.equal(a[0].terms.lot,1)
 assert.equal(a[0].score,56)
 const b=[inquiry(w)];b[0].terms.promise={m:21,t:w.t,expires:w.t+16}
 comparePurchases(w,g,b);assert.equal(b[0].terms.promise.m,21)
})
test('积压后先用旧货，随后领用可撤回原决定，非商队流出不计领用',()=>{
 const w=setup(),g=w.civic.groups[1],m=trip(w)
 store(w,1).wood=1;store(w,2).stock=2
 exchange(w,m)
 m.terms.notice={id:2,t:2};m.delivered=2
 receiptReturned(w,g,m,{got:2,returned:0,hours:3,rations:0})
 w.t+=95;inspectPurchases(w,g);assert.equal(g.merchant.version,0)
 w.t++;inspectPurchases(w,g);assert.equal(g.merchant.changes[0].act,'先用存货')
 const bids=[inquiry(w),inquiry(w,3,60,'stone')]
 comparePurchases(w,g,bids);assert.equal(bids[0].want,'stone')
 const g2=copy(w)
 w.t++;meals(w,1);inspectPurchases(w,g)
 assert.equal(g.merchant.version,2);assert.equal(g.merchant.rules.length,0)
 assert.equal(amt(w),1)
 g2.t++;meals(g2,1,1,'携带干粮');inspectPurchases(g2,g2.civic.groups[1])
 assert.equal(amt(g2),0)
 const before=JSON.stringify(w)
 merchantAccount(w,g);merchantAccount(w,g)
 assert.equal(before,JSON.stringify(w))
})
test('程序改写包含分支生成、收窄、反例撤销。公开源码与实际解释器逐条一致',()=>{
 const w=setup(),g=w.civic.groups[1];failed(w,trip(w))
 const x=g.merchant.cases[0]
 const y={...x,m:26,fault:'',got:2,facts:{...x.facts,pay:'stone'}}
 const z={...x,m:27,fault:'',got:1}
 const p=derivePurchases([x],w.t),n=derivePurchases([x,y],w.t),e=derivePurchases([x,y,z],w.t)
 assert(p.length&&n.length&&!e.length);assert.notEqual(purchaseCode(n),purchaseCode(p))
 assert.equal(purchaseAction(n,x.facts),'另找货源')
 assert.equal(purchaseAction(n,y.facts),'照旧')
 assert.deepEqual(derivePurchases([x],w.t+361),[])
 for(const rules of [p,n,e]){
  // Only the trusted, generated fixture source is run; the game never
  // compiles journal text. This protects the inspector against drift.
  const compiled=runInNewContext('('+purchaseCode(rules)+')')
  for(const f of [x.facts,y.facts,{...x.facts,to:3},{...x.facts,ageAtDoor:0}])
   assert.equal(compiled(f),purchaseAction(rules,f))
 }
})
test('只见一次积压先限定货款，两种不同货款都失败才删掉这一条件，反例恢复限定',()=>{
 const a={t:20,m:3,got:1,used:0,fault:'积压',facts:{home:1,to:2,p:4,want:'stone',pay:'wood',urgent:false,work:false,need:2}}
 const b={...a,m:4,t:50,facts:{...a.facts,pay:'stock',need:1}}
 const c={...a,m:5,t:60,fault:'',used:1}
 const before=derivePurchases([a],30),after=derivePurchases([a,b],50),revised=derivePurchases([a,b,c],60)
 assert.equal(before.length,1);assert.equal(after.length,1);assert.equal(revised.length,1)
 assert.equal(purchaseAction(before,b.facts),'照旧');assert.equal(purchaseAction(after,b.facts),'先用存货')
 assert.deepEqual(after[0].proof,[3,4]);assert(!purchaseCode(after).includes('x.pay'))
 assert.equal(purchaseAction(revised,a.facts),'照旧')
 assert.equal(purchaseAction(revised,b.facts),'先用存货')
})
