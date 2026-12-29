import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {advance,scene,east,mid,west} from './river-guide-customs.mjs'
import {marketView,marketLoad,marketClose,bargain,overdue} from '../core/markets.mjs'
import {readOrder,dealerCode,learnOrders,auditOrders,customsView,fillMarket,afterMarketWork,leaveOrder} from '../core/customs.mjs'

const depot=w=>w.civic.groups[2]
const desk=w=>depot(w).tradeBook?.customs
const order=w=>desk(w)?.orders.find(o=>o.m===1)
const route=w=>w.civic.parties.find(m=>m.from===2&&m.terms?.routed)
function bids(w,id=3){
 const b=depot(w),choices=[],pair=w.civic.pairs[id===3?'2-3':'1-2']
 bargain(w,b,w.build[mid],id,b.known[id],pair,(kind,score,why,extra)=>{
  if(extra.terms.routed)choices.push({kind,score,why,...extra})
 })
 return choices
}
test('索货不圈占对方仓库。提案只看本地采收和有来历的报价，战争、断粮、过期消息会阻止进货',()=>{
 const w=advance(scene(),40),g=depot(w)
 const expect=bids(w)
 assert(expect.length&&expect[0].terms.routed.m===1)
 assert.equal(w.river.customs.ordered,0)
 assert.equal(order(w).saved,0)
 Object.defineProperty(w.build,east,{get(){throw Error('remote stock read')}})
 Object.defineProperty(w.civic.groups[3],'tradeBook',{get(){throw Error('remote invoices read')}})
 assert.deepEqual(bids(w),expect)
 g.low=2;assert.deepEqual(bids(w),[]);g.low=0
 w.civic.pairs['2-3'].war={};assert.deepEqual(bids(w),[]);delete w.civic.pairs['2-3'].war
 g.known[3].t=w.t-156;assert.deepEqual(bids(w),[])
 delete g.known[3];assert.deepEqual(bids(w),[])
 assert.deepEqual(bids(w,1),[])
})

test('求货只收一份，第三地退货不衍生循环。未接单到期时不产生盈利、亏损或学习依据',()=>{
 const w=advance(scene(),40),g=depot(w)
 const m={id:533,from:1,p:mid,home:west,cargo:{wood:1},payment:'wood',want:'stone',terms:{notice:{left:{stone:0}}}}
 leaveOrder(w,g,m,{})
 assert.equal(desk(w).orders.length,1)
 m.terms.routed={m:51};m.from=3
 leaveOrder(w,g,m,{})
 assert.equal(desk(w).orders.length,1)
 w.t=order(w).expires+1
 auditOrders(w,g)
 assert.equal(desk(w).runs[0].phase,'未接')
 assert.equal(w.river.customs.fail,0)
 assert.equal(desk(w).cases.length,0)
 assert.equal(desk(w).v,0)
 const poor=advance(scene({stone:1}),60)
 assert.equal(poor.river.customs.received,1)
 assert.equal(poor.river.customs.imports,0)
 assert.equal(desk(poor).runs[0].buy.back,1)
})

test('先买进再送出。议定与领货两次复核，货物可以被当地用掉，不能重复发运或空手结算',()=>{
 const w=advance(scene(),66),m=route(w)
 assert.equal(order(w).saved,1)
 assert.equal(w.build[mid].stone,2)
 assert(m&&m.stage==='集结')
 w.build[mid].stone=1
 assert.equal(marketLoad(w,m,w.build[mid],2),0)
 assert.equal(order(w).phase,'待发')
 w.build[mid].stone=4
 assert.equal(marketLoad(w,m,w.build[mid],6),1)
 assert.equal(order(w).phase,'送货途中')
 assert.equal(marketLoad(w,m,w.build[mid],6),0)
 assert.equal(w.river.customs.returns,0)
 const v=advance(scene(),66),z=route(v)
 v.t=order(v).expires+1
 assert.equal(marketLoad(v,z,v.build[mid],1),0)
 assert.match(z.terms.declined,/求货单/)
 assert.equal(v.build[mid].stone,2)
})

test('议案落实走实物。买方已收货而卖方的回程丢失时，不能把回礼记入两程盈利',()=>{
 const w=advance(scene(),74),m=route(w)
 assert.deepEqual([m.terms.unloaded,m.cargo.wood,w.build[west].stone,w.build[mid].wood],[1,2,1,0])
 assert.equal(order(w).done,0)
 m.cargo={}
 m.shipwreck={t:w.t}
 advance(w,80)
 assert.equal(w.build[west].stone,1)
 assert.equal(w.build[mid].wood,0)
 assert.equal(w.river.customs.returns,0)
 assert.equal(w.river.customs.turns,0)
 assert.equal(w.river.customs.fail,1)
 assert(desk(w).runs[0].profit<0)
 marketClose(w,m)
 assert.equal(w.river.customs.fail,1)
})

test('委托没有回报只在约期后估损一次。既不提前知道途中事故，也不编造收货',()=>{
 const w=advance(scene(),42),m=route(w),g=depot(w)
 w.civic.parties=w.civic.parties.filter(v=>v!==m)
 marketClose(w,m)
 assert.equal(order(w).phase,'进货途中')
 assert.equal(desk(w).cases.length,0)
 w.t=m.since+120;overdue(w,g)
 assert.equal(desk(w).cases.length,0)
 w.t++;overdue(w,g);overdue(w,g)
 assert.equal(w.river.customs.fail,1)
 assert.equal(desk(w).runs[0].buy.cost,1)
 assert.equal(desk(w).cases.length,1)
 assert.match(desk(w).runs[0].reason,/途中情形不明/)
 assert(!('paid' in desk(w).runs[0].buy))
})

test('接活须有本人记忆并保留自用，交存以实际材料减少为准；饥渴、抢险与既有指引优先',()=>{
 const w=advance(scene(),38),g=depot(w),a=w.people[g.members[0]-1]
 w.t=48;g.low=0;w.build[mid].stock=40
 const z={a,action:'探索'}
 Object.assign(a,{kind:'human',age:90,hp:99,water:99,food:94,p:mid,wood:0,stone:0,memory:[],load:0})
 const ask=()=>fillMarket(w,a,z)
 assert(!ask())
 a.memory=[{k:'rock',p:mid+1,t:10}]
 assert(!ask())
 a.memory[0].t=w.t
 for(const k of ['guided','emergency','foe','research','policyChoice']){
  z[k]=true;assert(!ask());delete z[k]
 }
 for(const k of ['guide','suggestion','duty','project','seedTrip','construction','boatJob','yardPlan']){
  a[k]=true;assert(!ask());delete a[k]
 }
 a.water=10;assert(!ask());a.water=99
 a.food=20;assert(!ask());a.food=99
 const job=ask()
 assert.equal(job.action,'采石')
 a.p=mid+1;a.stone=1
 afterMarketWork(w,job,[0,0,0])
 assert.equal(order(w).raw,1)
 assert.equal(order(w).saved,0)
 assert.equal(ask().action,'采石')
 a.stone=2
 afterMarketWork(w,job,[0,0,1])
 const send=ask()
 assert.equal(send.action,'交存材料')
 afterMarketWork(w,send,[0,0,2])
 assert.equal(order(w).saved,0)
 a.p=mid;a.stone=1;w.build[mid].stone++
 afterMarketWork(w,send,[0,0,2])
 assert.equal(order(w).saved,1)
 assert.equal(order(w).phase,'待发')
 assert.equal(a.stone,1)
 assert.equal(w.river.customs.returns,0)
})

test('由失败归纳的程序在 128 个输入上与解释器全同，有成功反例则不擅自推广，随后可改学另一种办法',()=>{
 const miss=(i,m,act='择匠')=>({m,t:40+m,i,ok:false,act})
 const a=miss(90,1),b=miss(91,2),c=miss(90,3,'缓接')
 const narrow=learnOrders([a]),wide=learnOrders([a,b]),next=learnOrders([a,c])
 assert.equal(narrow.mask,127)
 assert.equal(wide.mask,126)
 assert.deepEqual(wide.evidence,[1,2])
 assert.equal(readOrder(wide,91),'择匠')
 assert.equal(readOrder(wide,92),'照常')
 assert.equal(next.act,'缓接')
 assert(!learnOrders([a,{...a,ok:true}]))
 assert.equal(learnOrders([a,{...a,ok:true},b]).mask,127)
 const keys=['old','distant','delayed','small','lean','third','costly']
 for(const rule of [null,narrow,wide,next]){
  const js=runInNewContext(dealerCode(rule),Object.create(null),{timeout:100})
  for(let i=0;i<128;i++){
   const x=Object.fromEntries(keys.map((k,j)=>[k,!!(i&1<<j)]))
   assert.equal(js(x),readOrder(rule,i))
  }
 }
})

test('只读展页不触发交易，旧世界、沙盒和冻结对照均不增设求货规则',()=>{
 const w=advance(scene(),51)
 const saved=structuredClone(w)
 marketView(w).customs.places[0].open[0].buy.send=999
 assert.deepEqual(saved,w)
 for(const option of ['legacy','freeze','sandbox']){
  const old=scene()
  if(option==='legacy')old.river.schema=33
  if(option==='freeze')old.fixedRoutines=true
  if(option==='sandbox')old.river.play='sandbox'
  advance(old,55)
  assert(!old.river.customs)
  assert(!customsView(old))
  assert(!desk(old))
  assert(!marketView(old)?.customs)
 }
})
test('价单必须由商人当面递到。可信、未过期的第三地行情能改变货源，不把旧余货当成实际库存',()=>{
 const setup=(trust=48,t=20)=>{
  const w=scene()
  const a=w.civic.groups[1],b=depot(w)
  delete b.known[3]
  a.known[3]={p:east,t,stock:12,stone:8,wood:4}
  a.tradeBook={open:[],samples:[],invoices:[],rules:[],edition:0,
   notices:[{m:997,t,p:east,id:3,left:{stock:5,stone:7,wood:0}}]}
  w.civic.pairs['1-3']={i:1,j:3,busy:120,hate:0,border:0,trade:0,trust:48,hits:0,peace:0,raids:0}
  w.civic.pairs['1-2'].trust=trust
  return w
 }
 const w=advance(setup(),37),a=w.civic.groups[1],b=depot(w)
 assert(!b.known[3])
 assert.equal(w.civic.parties[0].terms.cards[1].prior,997)
 // A later amendment cannot travel faster than the carrier.
 a.tradeBook.notices[0].left.stone=0
 advance(w,38)
 assert.deepEqual(b.known[3],{t:20,p:east})
 const card=b.tradeBook.cards.find(x=>x.id===3)
 assert.deepEqual([card.m,card.via,card.at,card.t,card.left.stone],[1,1,38,20,3])
 advance(w,42)
 assert.deepEqual(order(w).buy.report,{m:1,t:20,via:1,n:3})
 assert.equal(order(w).buy.send,1)
 assert.equal(w.build[east].stone,12)
 advance(w,80)
 assert.equal(w.river.customs.turns,1)
 assert.equal(desk(w).runs[0].buy.n,1)
 for(const world of [setup(30),setup(48,-79)]){
  advance(world,38)
  assert(!depot(world).known[3])
  advance(world,42)
  assert(!order(world).buy)
 }
})

test('主顾主动回来取货，柜前收到货款只记一次，对方商队归仓还要走完回程',()=>{
 const w=advance(scene(),60)
 const a=w.civic.groups[1],b=depot(w)
 b.next=200
 a.next=61;a.tradeBook.rules=[]
 a.known[2]={p:mid,t:55,wood:0,stone:3,stock:17}
 advance(w,72)
 const o=desk(w).runs[0]
 assert.deepEqual([o.sell.pickup,o.sell.hours,o.done,o.out,o.closed],[true,0,2,1,72])
 assert.equal(o.hours,o.buy.hours)
 assert.equal(w.build[mid].wood,2)
 assert.equal(w.build[west].stone,0)
 assert.equal(w.river.customs.pickups,1)
 assert.equal(w.river.customs.turns,1)
 advance(w,78)
 assert.equal(w.build[west].stone,1)
 assert.equal(w.river.customs.turns,1)
 assert.equal(desk(w).orders.length,0)
})

test('一队顺道送货只认同一位主顾、同一地址和同一对商品，不能分配超出实收的份数',()=>{
 const w=advance(scene(),66),m=route(w)
 delete m.terms.routed
 for(const fields of [{want:'stock'},{to:3},{p:west+1},{terms:{...m.terms,lot:2}}]){
  const copy=structuredClone(w),trip=Object.assign(routeById(copy),structuredClone(fields))
  copy.build[mid].stone=3
  marketLoad(copy,trip,copy.build[mid],4)
  assert(!trip.terms.routed)
  assert.equal(order(copy).phase,'待发')
 }
 function routeById(u){return u.civic.parties.find(x=>x.id===m.id)}
 advance(w,68)
 assert.equal(order(w).sell.shared,true)
 assert.equal(w.river.customs.shared,1)
 advance(w,80)
 assert.equal(w.river.customs.turns,1)
 assert.equal(w.river.customs.returns,1)
})

test('因积压改学核市，不能凭旧传言开工。主顾带着相同货物回来再次询价才重议，日期与数量均不延长',()=>{
 const w=advance(scene(),38),g=depot(w),a=w.people[g.members[0]-1],o=order(w)
 w.t=48;g.low=0;w.build[mid].stock=40
 Object.assign(a,{kind:'human',age:90,hp:99,water:99,food:94,p:mid,wood:0,stone:0,
  memory:[{k:'rock',p:mid+1,t:48}],load:0})
 const ask=()=>fillMarket(w,a,{a,action:'探索'})
 const sample=structuredClone(w)
 const worker=sample.people[a.id-1]
 fillMarket(sample,worker,{a:worker,action:'探索'})
 const i=order(sample).i
 assert(Number.isInteger(i))
 desk(w).rule=learnOrders([{m:-1,t:w.t,i,ok:false,act:'核市'}])
 desk(w).v=1
 const end=o.expires
 assert(!ask());assert.equal(o.act,'核市')
 w.t=94;a.memory[0].t=w.t
 assert(!ask(),'不能靠等到旧讯变成另一组特征绕过核市')
 const visit={id:556,home:west,from:1,want:o.want,payment:o.pay,cargo:{[o.pay]:o.qty},p:mid,terms:{notice:{left:{[o.want]:0}}}}
 leaveOrder(w,g,visit,{})
 assert.equal(o.repeat,556)
 assert.equal(ask().action,'采石')
 assert.equal(o.confirmed,94)
 assert.equal(o.expires,end)
 assert.equal(desk(w).orders.length,1)
 assert.equal(w.river.customs.changed,1)
})
