import test from 'node:test'
import assert from 'node:assert/strict'
import {xy} from '../core/web/land.js'
import {freezeTerminals,freezeClerkFeedback,terminalRules,terminalDecision,terminalCode,terminalView,seeDepot,
 bringDepot,prepareRoute,signTerminal,counterStamp,rally,branchDepot,retryElsewhere,returnedCart} from '../core/terminals.mjs'
import {balance,marketLoad,marketDeal} from '../core/markets.mjs'
import {moveCargo} from '../core/stockbook.mjs'
import {authorized} from '../core/commons.mjs'

const home=xy(48,30),secondary=xy(55,30),target=xy(65,30),other=xy(62,32)
const goods=(stock=0,stone=0)=>({stock,wood:0,stone})
const bin=(n,counterSerial,clan=1)=>({kind:'store',counterSerial,clan,...goods(n,clan===1?0:8)})
const sheet=(p,t,m,spare=3)=>({id:2,p,t,heard:t+2,by:5,m,serial:p===target?3:4,
 price:{stock:1,stone:.95,wood:1},spare:goods(0,spare),needs:goods(2)})
const trade=()=>({open:[],samples:[],invoices:[],rules:[],edition:0})
function setup(schema=77){
 const a={id:1,life:1,tribe:1,p:home,name:'阿溪'}
 const b={id:2,life:1,tribe:1,p:secondary,name:'阿橙'}
 const g={id:1,p:home,stores:[home,secondary],need:4,low:0,
  tradeBook:{...trade(),exchange:{quotes:{2:sheet(target,3,1)}}},known:{2:{p:target,t:3}}}
 const t={id:2,p:target,stores:[target,other],need:2,low:0,tradeBook:trade()}
 const w={t:10,river:{play:'guardian',schema,control:{}},people:[a,b],
  build:{[home]:bin(6,1),[secondary]:bin(24,2),[target]:bin(1,3,2),[other]:bin(1,4,2)},
  civic:{groups:{1:g,2:t},pairs:{},parties:[]}}
 const o={kind:'易物',t,r:{},score:42,p:target,payment:'stock',want:'stone',reason:'主仓缺石',
   terms:{flags:{last:true},hand:true,lot:2,need:3,pledged:4,initial:goods(6),value:2,cost:.94,free:2,age:7}}
 const observe=()=>{
  seeDepot(w,g,b,secondary)
  w.t+=3;b.p=xy(52,30)
  bringDepot(w,g,b)
 }
 const vote=()=>{
  prepareRoute(w,g,a,o,balance)
  const m={id:10,home,p:o.p,to:t.id,from:g.id,kind:o.kind,stage:'集结',life:a.life,team:{orders:['轻装']},
   lead:a.id,since:w.t,ids:[a.id],support:[3],payment:o.payment,want:o.want,reason:o.reason,terms:o.terms,cargo:{}}
  m.terms.opposed=1
  if(m.terms.switched)signTerminal(w,g,m,1)
  a.duty=m.id;w.civic.parties.push(m)
  return m
 }
 const empty=m=>{
  w.t+=1;w.build[home].stock=4
  return retryElsewhere(w,g,m,a,w.build[home],balance)
 }
 return {w,g,t,a,b,o,observe,vote,empty}
}
test('v77 · 76、沙盒和固定日程不写新价签与本乡见闻',()=>{
 for(const tweak of [w=>w.river.schema=76,w=>w.river.play='sandbox',w=>w.fixedRoutines=true]){
  const {w,g,b,observe}=setup()
  tweak(w);observe()
  assert.equal(b.sawBin,undefined)
  assert.equal(g.terminals,undefined)
  assert.equal(counterStamp(w,sheet(target,0,3),other).p,target)
 }
})
test('v77 · 价单盖在真实柜台，两个相同部落的地址都须有当次回报',()=>{
 const {w,g}=setup()
 for(const [i,p] of [target,other].entries()){
  const id=i+10
  const h={sent:2,flags:{},hours:12,notice:{id:2,m:id,p,t:w.t},visited:counterStamp(w,sheet(target,w.t,id),p),
   value:2,cost:.94,barter:{paid:2}}
  const m={id,to:2,p,home,terms:h,lead:1,payment:'stock',want:'stone'}
  const result={got:2,returned:0,hours:12,wait:1}
  returnedCart(w,g,m,result)
  assert.equal(g.terminals?.letters.length||0,i)
  m.arrivedHome=++w.t;returnedCart(w,g,m,result)
  assert.equal(h.visited.p,p)
  assert.equal(h.visited.serial,w.build[p].counterSerial)
 }
 assert.deepEqual(g.terminals.letters.map(x=>x.p),[target,other])
})
test('v77 · 只有亲历者回乡才知道余粮，同地、死亡换代、换乡、过期的口信都无效',()=>{
 for(const tweak of [(w,b)=>b.p=secondary,(w,b)=>b.life++,(w,b)=>b.tribe=2,w=>w.t+=49,(w,b)=>b.dead=true]){
  const {w,g,b}=setup()
  seeDepot(w,g,b,secondary)
  assert.equal(g.terminals,undefined)
  b.p=home;w.t+=2;tweak(w,b);bringDepot(w,g,b)
  assert.equal(g.terminals,undefined)
 }
 const {w,g,a}=setup()
 seeDepot(w,g,a,secondary)
 assert.equal(a.sawBin,undefined)
})
test('v77 · 议事只凭回报，远仓之后失火也不能隔空读出新库存',()=>{
 const {w,g,a,o,observe}=setup();observe()
 for(const p of [secondary,target,other])Object.defineProperty(w.build,p,{get(){throw Error('偷看远仓')}})
 prepareRoute(w,g,a,o,balance)
 assert.equal(o.terms.backup.p,secondary)
 assert.equal(o.terms.backup.proof,24)
 assert.equal(o.terms.depot,undefined)
 assert.deepEqual(g.terminals.moves,[])
})
test('v77 · 只有现场可知主仓已尽才改程序，同队同票同期限空手改去分仓',()=>{
 const {w,g,a,o,observe,vote,empty}=setup();observe()
 const m=vote(),since=m.since
 assert.equal(retryElsewhere(w,g,m,a,w.build[home],balance),false)
 assert.equal(g.terminals.revision,0)
 assert.equal(empty(m),true)
 assert.equal(w.civic.parties.length,1)
 assert.equal(m.since,since);assert.equal(m.home,home);assert.equal(rally(m),secondary)
 assert.equal(g.terminals.revision,1)
 assert.equal(g.terminals.moves[0].opposed,1)
 assert.equal(g.terminals.moves[0].proof,m.id)
 assert.equal(g.terminals.moves[0].witness,'阿橙')
 assert.equal(o.terms.sent,undefined)
 assert.equal(w.build[secondary].stock,24)
 assert.equal(w.build[home].stock,4)
 assert.equal(empty(m),false)
})
test('v77 · 改签不能重复发车、捎单、提前扣粮或把收入记到主仓的付款栏',()=>{
 const {w,g,a,observe,vote,empty}=setup();observe()
 const m=vote()
 assert(empty(m))
 const b=w.build[secondary]
 assert.equal(marketLoad(w,m,b,2),0)
 a.p=secondary;w.t+=7
 const n=marketLoad(w,m,b,2)
 assert.equal(n,2)
 assert.equal(m.terms.post.p,secondary)
 assert.equal(m.terms.cards[0].p,secondary)
 assert.equal(m.terms.routed,undefined)
 assert.equal(m.terms.cost,balance(w,g,b).price.stock)
 assert.deepEqual(m.terms.path,[secondary])
 assert.equal(b.stock,24)
 moveCargo(w,b,m,-n,'交易转出')
 assert.equal(w.build[home].stock,4)
 assert.equal(b.stock,22)
 assert.equal(b.stockbook.totals['交易转出'],-2)
 assert.equal(marketLoad(w,m,b,2),0)
 assert.equal(w.river.markets.sent,1)
})
test('v77 · 分仓易主、同址重建、被占、已毁或原仓迁走都不可放货',()=>{
 for(const tweak of [(w,g)=>g.p=secondary,w=>w.build[secondary].clan=3,w=>w.build[secondary].counterSerial++,
   w=>w.river.control[secondary]={captured:true},w=>delete w.build[secondary],
   w=>w.river.control[home]={captured:true},w=>w.people[0].life++]){
  const {w,g,a,observe,vote,empty}=setup();observe()
  const m=vote();assert(empty(m));a.p=secondary
  assert.equal(branchDepot(w,g,m),w.build[secondary])
  tweak(w,g)
  assert.equal(branchDepot(w,g,m),null)
 }
})
test('v77 · 拒绝超时、重复占仓、路费过高的改签，所有情况维持零扣货',()=>{
 for(const tweak of [(w,m)=>w.t+=11,(w,m)=>w.civic.parties.push({...m,id:12,terms:{depot:{p:secondary}}}),
   (w,m)=>m.terms.hours=999,(w,m)=>m.terms.backup.seen=w.t-55,(w,m)=>w.build[home].stone=10,
   (w,m)=>m.support=[]]){
  const {w,observe,vote,empty}=setup();observe()
  const m=vote();tweak(w,m)
  assert.equal(empty(m),false)
  assert.equal(rally(m),home)
  assert.equal(w.build[secondary].stock,24)
 }
})
test('v77 · 旧约、转运、换取救命粮、军需和战时提案不改签',()=>{
 for(const tweak of [o=>o.terms.promise={m:8},o=>o.terms.forward={},o=>o.terms.routed={},
  o=>o.terms.contact=5,o=>o.terms.flags.urgent=true,o=>o.kind='出征',o=>o.r.war=true,
  o=>o.r.hate=50,o=>o.terms.covenant=true,o=>o.terms.used=[{act:'留仓'}]]){
  const {w,o,observe,vote}=setup();observe();tweak(o)
  const m=vote();assert.equal(m.terms.backup,undefined);assert.equal(rally(m),home)
 }
})
test('v77 · 固定策略组收到同一仓情与落空凭据，只有候选策略组改装车地点',()=>{
 const {w,g,observe,vote,empty}=setup();observe();freezeTerminals(w)
 const m=vote()
 assert.equal(empty(m),false)
 assert.equal(g.terminals.cases[0].fault,'仓前落空')
 assert.equal(g.terminals.moves.length,0)
 assert.equal(terminalView(w,g).terminal,undefined)
})
test('v77 · 退货后比较同乡另一个柜台，必须有自己带回且有正结余的价签',()=>{
 for(const refuse of [false,true]){
  const {w,g,o,observe,vote}=setup();observe()
  const last={home,to:2,p:target,want:o.want,payment:o.payment,t:10,fault:'退货',m:9,load:home,net:-1}
  const s=g.terminals
  s.cases.push(last);s.rules=terminalRules(s.cases,w.t);s.revision=1
  g.tradeBook.exchange.quotes[2].spare.stone=0
  s.letters.push(sheet(other,8,6,refuse?0:3))
  const m=vote()
  assert.equal(m.home,home)
  assert.equal(m.to,2)
  assert.equal(m.p,refuse?target:other)
  if(refuse)continue
  assert.equal(m.terms.switched.proof,9)
  assert.equal(m.terms.bulletin.m,6)
  w.build[other].counterSerial=77
  assert.equal(marketDeal(w,m,w.build[other],w.civic.groups[2],2,{},null),0)
  assert.match(m.terms.declined,/换仓/)
 }
})
test('v77 · 学到的程序只命中原条件，到期或原仓盈利反例允许撤回',()=>{
 const x={home,to:2,p:target,want:'stone',payment:'stock',m:9,t:10,tight:true}
 for(const fault of ['退货','仓前落空']){
  const evidence={...x,fault,net:-1}
  const rules=terminalRules([evidence],11)
  const action=fault==='退货'?'另找柜台':'另仓装车'
  assert.equal(terminalDecision(rules,x),action)
  assert.equal(terminalDecision(rules,{...x,payment:'wood'}),'照原议')
  assert.equal(terminalDecision(rules,{...x,t:203}),'照原议')
  assert.equal(terminalRules([evidence,{...x,load:home,t:12,m:10,got:1,sent:2,net:.1}],13).length,0)
  assert.match(terminalCode(rules),new RegExp(action))
 }
})
function clerkFixture(held=false){
 const ctx=setup(78),{w,g,a,vote}=ctx
 g.statute={id:5,officer:a.id,reserve:4,cap:2}
 if(held)freezeClerkFeedback(w)
 const m=vote()
 Object.assign(m.team,{role:'商队',version:9,flags:{office:true},refused:[]})
 w.river.versions={9:{id:9,steps:['斥候']},80:{id:80,parent:9,steps:['斥候','留守']}}
 const trySelf=()=>{
  const b=w.build[home],limit=authorized(w,g,b.stock,2)
  assert.equal(limit,0)
  assert.equal(marketLoad(w,m,b,limit),0)
  assert.equal(b.stock,6)
  assert.equal(m.terms.sent,undefined)
 }
 return {...ctx,m,trySelf}
}
test('v78 · 不给自己批粮，保留实际冲突证据，只有复盘组向原有分工程序报告冲突',()=>{
 for(const held of [true,false]){
  const {m,trySelf}=clerkFixture(held)
  trySelf()
  assert.equal(m.team.failedOffice,held?undefined:1)
  assert.equal(m.terms.clerk.stock,6)
  assert.equal(m.terms.clerk.kept,4)
  assert.match(m.terms.declined,/不能给自己批粮/)
 }
})
test('v78 · 主仓无余粮、掌仓人另有其人、军需与旧版本不出现虚假的自批冲突',()=>{
 for(const change of [({w})=>w.river.schema=76,({g})=>g.statute.reserve=6,({m})=>m.team.role='军队',
  ({g,w})=>{g.statute.officer=2;w.people[1].guide=true}]){
  const x=clerkFixture()
  change(x);x.trySelf()
  assert.equal(x.m.team.failedOffice,undefined)
  assert.equal(x.m.terms.clerk,undefined)
 }
})
test('v78 · 分工先在探路时执行，后来的实际卸货和未归车辆分开记',()=>{
 const {w,g,a,b,m,trySelf}=clerkFixture()
 trySelf()
 w.river.teams=[{id:m.id,from:g.id,revision:80,failedOffice:1}]
 returnedCart(w,g,m,{got:0})
 const office=g.terminals.offices[0]
 assert.equal(office.v,80)
 delete a.duty
 g.statute.officer=b.id
 const motion={home,lead:a.id,ids:[a.id],kind:'探路',to:2,team:{role:'商队',orders:['留守'],stayed:2,version:80}}
 w.t++
 signTerminal(w,g,{...motion,id:11},0)
 assert.equal(office.scout.m,11)
 assert.equal(office.next,undefined)
 const trader={...motion,id:12,kind:'易物',payment:'wood',want:'stock',terms:{}}
 w.t++;signTerminal(w,g,trader,0)
 returnedCart(w,g,trader,{sent:2,got:2})
 assert.equal(office.next.returned,undefined)
 w.t++;trader.arrivedHome=w.t
 returnedCart(w,g,trader,{sent:2,got:2,hours:19,returned:0})
 const before=structuredClone(w)
 assert.equal(terminalView(w,g).office.next.returned.got,2)
 assert.deepEqual(w,before)
})
