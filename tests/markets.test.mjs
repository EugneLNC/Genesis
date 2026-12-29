import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {marketOffer,arrivals} from '../core/commerce.mjs'
import {marketView,reviewOffers,regionalTrade,overdue,marketClose,yieldReport} from '../core/markets.mjs'
import {beginTraffic,endTraffic,trafficDetail,atCounter} from '../core/traffic.mjs'
import {commission,arrive,propose,settleCouncil} from '../core/society.mjs'
import {changeStock} from '../core/stockbook.mjs'
import {dist,xy} from '../core/web/land.js'
import {stranded} from '../core/crossing.mjs'

const P=xy(108,106)
const reset=w=>JSON.parse(JSON.stringify(w))

// Controlled councils use the game's real traffic, inventory, consent and
// movement. Keep the other inhabitants at their stores; the final test lets
// the whole simulation run without this intervention.
function village(){
 const w=openWorld({seed:751,play:'league',offline:true},22);w.t=24
 w.build={};w.traffic.points={}
 for(let n=-12;n<=12;n++)for(let j=-4;j<=4;j++){
  const p=P+n+j*256
  w.tiles[p]=4;w.items[p]='';w.river.soil[p]=4
 }
 for(const g of Object.values(w.civic.groups)){
  const p=g.p=P+[0,4,-5][g.id-1]
  g.stores=[p];w.tribes[g.id].p=p;g.known={};g.next=1e5
  w.build[p]={kind:'store',stock:g.id===1?1:21,wood:g.id===1?9:0,stone:1,by:g.members[0],clan:g.id}
  for(const id of g.members){
   const a=w.people[id-1]
   a.p=a.home=a.from=p;a.food=95;a.hp=100;a.water=95
  }
 }
 const g=w.civic.groups[1]
 for(const id of [2,3]){
  w.civic.pairs['1-'+id]={i:1,j:id,hate:0,border:0,trade:0,trust:48,hits:0,peace:0,raids:0}
  g.known[id]={p:w.civic.groups[id].p,t:w.t,stock:19,wood:id===2?0:14,stone:1}
 }
 return w
}
function options(w,ids=[2,3]){
 const g=w.civic.groups[1],choices=[]
 for(const id of ids){
  const t=w.civic.groups[id],r=w.civic.pairs['1-'+id],seen=g.known[id]
  marketOffer(w,g,w.build[g.p],t,seen,r,(kind,score,reason,extra)=>{
   choices.push({kind,reason,t,p:seen.p,r,score:score-.35*dist(g.p,seen.p),...extra})
  })
 }
 reviewOffers(w,g,choices)
 return choices.sort((a,b)=>b.score-a.score)
}
function send(w,ids=[2]){
 const g=w.civic.groups[1],pick=options(w,ids)[0]
 // Failed leaders lose support. Both forks use the same second delegation.
 const [a,b,c,d]=w.people.slice(g.tradeBook?.outcomes?.length?4:0)
 assert(pick)
 const m=propose(w,g,{a,yes:[b,c],no:[d]},pick)
 assert(m?.terms,m?.reason)
 return m
}
function hour(w,blocked=false){
 w.t++
 const plans=w.people.filter(a=>a.duty&&!a.dead).map(a=>commission(w,a,{a,action:'探索'})).filter(Boolean)
 const queue=blocked?w.people.slice(1,3).map(a=>({a,action:'取粮',target:P})):[]
 beginTraffic(w,[...queue,...plans])
 for(const {a} of queue)atCounter(w,a,P,'取粮',()=>changeStock(w,w.build[P],-1,'居民取用',a.name))
 for(const z of plans)arrive(w,z.a,z)
 settleCouncil(w)
 endTraffic(w)
}
function walk(w,until=()=>!w.civic.parties.length){
 for(let i=0;i<50&&!until();i++)hour(w)
 assert(until(),'商队在指定时限内没有走完行程')
}
function total(w){
 const sum={stock:0,wood:0,stone:0}
 for(const b of Object.values(w.build))if(b.kind==='store')for(const k in sum)sum[k]+=b[k]||0
 for(const m of w.civic.parties){
  for(const k in sum)sum[k]+=m.cargo[k]||0
  sum.stock+=m.rations||0
 }
 return sum
}

test('只凭带回的报告议价，隔岸仓库的真实库存和对方私有收支不能改变提案',()=>{
 const w=village(),g=w.civic.groups[1],b=w.build[P]
 const proposals=()=>options(w).map(x=>[x.payment,x.want,x.score,x.terms])
 const baseline=proposals()
 w.build[P+4].stock=0;w.build[P-5].wood=800
 w.civic.groups[2].tradeBook={private:'不可见的私账'}
 assert.deepEqual(proposals(),baseline)
 const forbidden=()=>{throw Error('不应查看远方')}
 w.build=new Proxy({[P]:b},{get:(_,k)=>k===String(P)?b:forbidden()})
 w.civic.groups[2]=new Proxy({id:2},{get:(_,k)=>k==='id'?2:forbidden()})
 assert.deepEqual(proposals(),baseline)
 g.known[2].stock=0
 assert.equal(options(w)[0].t.id,3)
})

test('实际采收才影响本地替代成本，采到的木石未交存前不能发货，已承诺的建材受保护',()=>{
 const w=village(),g=w.civic.groups[1],a=w.people[0]
 const offer=options(w)[0]
 a.p=P+7;w.tiles[a.p]=5;a.wood=5
 yieldReport(w,g,a,'伐木者',[0,2,0],'采木')
 assert.equal(options(w)[0].terms.yield,0)
 a.p=P+2;w.tiles[a.p]=5
 yieldReport(w,g,a,'伐木者',[0,2,0],'采木')
 const after=options(w)[0]
 assert.equal(after.terms.yield,3)
 assert.match(after.terms.land,/林/)
 assert(after.terms.cost<offer.terms.cost)
 assert.equal(w.build[P].wood,9)
 const m=send(w)
 g.project=7;w.river.works=[{id:7,g:1,home:P,kind:'架桥',paid:false,wood:6,stone:2}]
 w.river.pendingWorks={7:0}
 w.build[P].wood=6
 walk(w)
 assert(m.done&&!m.left)
 assert.equal(w.build[P].wood,6)
 assert.equal(marketView(w).cancelled,1)
 assert(!options(w).length)
})

test('装车排队、对岸成交、回程入仓互相独立，粮木石守恒，回执跨存档不重记',()=>{
 const w=village(),g=w.civic.groups[1],t=w.civic.groups[2]
 w.build[P].stock=4
 const m=send(w)
 hour(w,true)
 assert.equal(m.stage,'集结')
 assert.equal(w.build[P].wood,9)
 const opening=total(w)
 hour(w)
 assert(m.left&&m.terms.sent>0)
 assert.equal(w.build[P].wood+m.terms.sent,9)
 assert.equal(g.tradeBook.invoices.length,0)
 walk(w,()=>m.stage==='回程')
 assert(m.success)
 assert.deepEqual(total(w),opening)
 assert.equal(g.tradeBook.invoices.length,0)
 assert.equal(t.tradeBook.invoices.length,1)
 assert.equal(w.river.age.civs[2].book.到货[m.id],m.terms.sent)
 assert(!w.river.age.civs[1]?.book?.到货)
 assert.equal(w.build[P].stock,2)
 assert.equal(marketView(w).returned,0)
 const snapshot=reset(w)
 const n=m.cargo.stock
 for(const z of [w,snapshot]){
  walk(z)
  assert.deepEqual(total(z),opening)
  assert.equal(z.build[P].stock,2+n)
  assert.equal(z.build[P].stockbook.totals['交易转入'],n)
  assert.equal(z.river.age.civs[1].book.到货[m.id],n)
  assert.equal(trafficDetail(z,P).receipts.filter(k=>k.mission===m.id).length,2)
 }
 const before=JSON.stringify(w)
 const v=marketView(w)
 assert.deepEqual(reset(v),reset(marketView(snapshot)))
 assert.equal(v.rows[0].got,n)
 assert.equal(v.rows[0].wait,1)
 assert.equal(v.rows[0].path[0],P)
 assert.equal(v.rows[0].path.at(-1),P)
 assert(v.rows[0].hours>=2*dist(P,t.p))
 arrivals(w,g,t,m,'stock',n,w.people[0]);marketClose(w,m)
 v.rows[0].path.pop()
 assert.equal(JSON.stringify(w),before)
})

test('一次拒售后，同帧仅移除本地条款，商队去另一家带回粮，未获回报前不归责',()=>{
 const w=village(),store=w.build[P+4],g=w.civic.groups[1]
 store.stock=w.civic.groups[2].need
 g.known[2].t=0 // The first lead is old. The return visit refreshes it.
 const opening=total(w),m=send(w)
 hour(w)
 walk(w,()=>m.stage==='回程')
 assert.equal(g.tradeBook.edition,0)
 assert.equal(w.civic.pairs['1-2'].refused,undefined)
 assert(!w.river.trails?.length)
 assert.equal(w.civic.groups[2].tradeBook.visits[0].give,'wood')
 walk(w)
 assert.equal(g.tradeBook.rules[0].act,'探价')
 assert.equal(g.tradeBook.rules[0].m,m.id)
 assert.equal(w.civic.pairs['1-2'].refused,w.t)
 assert.equal(marketView(w).rows[0].status,'退货')
 assert.deepEqual(total(w),opening)
 const repeat=reset(w),shift=reset(w)
 repeat.civic.groups[1].tradeBook.rules=[]
 const a=send(repeat,[2,3]),b=send(shift,[2,3])
 assert.equal(a.to,2)
 assert.equal(b.to,3)
 for(const z of [repeat,shift]){walk(z);assert.deepEqual(total(z),opening)}
 assert.equal(repeat.build[P].stock,1)
 assert(shift.build[P].stock>1,JSON.stringify(marketView(shift).rows[0]))
 assert.equal(marketView(shift).changed,1)
 assert.deepEqual(marketView(shift).decisions[0].proof,[m.id])
 // The same lesson also has a cost. After restocking the original seller
 // and emptying the alternative, an old report can favour the wrong choice.
 const failed=reset(w),lucky=reset(w)
 lucky.civic.groups[1].tradeBook.rules=[]
 for(const z of [failed,lucky]){
  z.build[P+4].stock=30;z.build[P-5].stock=1
  send(z,[2,3]);walk(z)
 }
 assert.equal(failed.build[P].stock,1)
 assert(lucky.build[P].stock>failed.build[P].stock)
})

test('吃过整批折价的亏后，下一批可拆单成交，回程未付的粮占运力但不算进口',()=>{
 const w=village(),g=w.civic.groups[1],t=w.civic.groups[2]
 Object.assign(w.build[P],{stock:25,wood:0,stone:3})
 Object.assign(w.build[t.p],{stock:0,wood:2,stone:3})
 g.known[2].wood=9
 const m=send(w)
 walk(w)
 assert.equal(m.terms.sent,3)
 assert.equal(m.terms.unloaded,3)
 assert.equal(m.terms.received,1)
 assert.equal(g.tradeBook.rules[0].act,'拆单')
 // A second stale quotation and the same one-unit seller surplus.
 w.build[t.p].wood=2
 g.known[2].wood=9
 const all=total(w),frozen=reset(w)
 frozen.civic.groups[1].tradeBook.rules=[]
 send(frozen)
 walk(frozen)
 assert.equal(marketView(frozen).rows[0].status,'退货')
 const newTrip=send(w)
 walk(w,()=>newTrip.stage==='回程')
 assert.deepEqual(newTrip.cargo,{wood:1,stock:2})
 assert.deepEqual(total(w),all)
 assert.equal(w.build[P].stock,19)
 const accident=reset(w)
 walk(w)
 assert.equal(w.build[P].stockbook.totals.原货退回,2)
 assert.equal(w.build[P].stockbook.totals.交易转出,-6)
 assert.equal(w.build[P].stock,21)
 assert.equal(w.build[P].wood,2)
 assert(!g.ledger.imported)
 assert.equal(t.ledger.market,4)
 assert.equal(w.river.age.civs[1].book.到货[newTrip.id],1)
 assert.equal(w.river.age.civs[2].book.到货[newTrip.id],1)
 assert.equal(marketView(w).places[0].out.stock,4)
 assert.equal(marketView(w).rows[0].returned,2)
 assert.deepEqual(total(w),all)
 hour(accident)
 const flood=stranded(accident,[accident.people[newTrip.lead-1].p],'货车落水')
 assert.equal(flood.losses.find(z=>z.id===newTrip.lead).cargo,3)
 walk(accident)
 assert.equal(accident.build[P].stock,19)
 assert.equal(accident.build[P].wood,1)
 assert.equal(marketView(accident).rows[0].got,0)
 assert.equal(marketView(accident).rows[0].returned,0)
})

test('仓法在成交时复核，不能动用保种额度和缺席官员掌管的粮',()=>{
 for(const cause of ['缺席','保种','限额']){
  const w=village(),g=w.civic.groups[2]
  const m=send(w)
  g.statute={officer:cause==='缺席'?w.people[0].id:g.members[1],reserve:cause==='保种'?21:3,cap:1}
  const opening=total(w)
  walk(w)
  const sold=cause==='限额'?1:0
  assert.equal(marketView(w).rows[0].got,sold)
  assert.equal(w.build[P+4].stock,21-sold)
  assert.equal(m.success,!!sold)
  assert.deepEqual(total(w),opening)
 }
})

test('返程落水损失真实货物，对岸实收仍有效，家乡不虚记到货或把货损怪给伙伴',()=>{
 const w=village(),opening=total(w),g=w.civic.groups[1]
 const m=send(w)
 walk(w,()=>m.stage==='回程')
 const n=m.cargo.stock
 hour(w)
 const p=w.people[0].p
 const flood=stranded(w,[p],'试验中断')
 assert.equal(flood.losses.find(x=>x.id===m.lead).cargo,n)
 assert.equal(g.tradeBook.rules.length,0)
 walk(w)
 assert.deepEqual(total(w),{...opening,stock:opening.stock-n})
 assert.equal(marketView(w).lost,1)
 assert.equal(marketView(w).returned,0)
 assert.equal(g.tradeBook.rules[0].act,'绕开')
 assert(!w.civic.pairs['1-2'].refused)
 assert(!w.river.age.civs[1]?.book?.到货)
 assert.equal(w.river.age.civs[2].book.到货[m.id],m.terms.sent)
})

test('未归者没有口信，只有约期过后才知道未收到回执，不凭全图读取事故原因',()=>{
 const w=village(),g=w.civic.groups[1],m=send(w)
 walk(w,()=>m.stage==='回程')
 w.people[0].dead=true
 hour(w)
 assert.equal(marketView(w).lost,1)
 assert.equal(g.tradeBook.edition,0)
 assert.equal(g.tradeBook.open.length,1)
 assert(!g.tradeBook.invoices.length)
 w.t=m.since+120;overdue(w,g)
 assert.equal(g.tradeBook.edition,0)
 w.t++;overdue(w,g);overdue(w,g)
 assert.equal(g.tradeBook.edition,1)
 assert.equal(g.tradeBook.rules[0].act,'绕开')
 assert.match(g.tradeBook.outcomes[0].reason,/原因不明/)
 assert(!JSON.stringify(g.tradeBook).includes('死亡'))
 assert.equal(g.tradeBook.open.length,0)
})

test('货约由亲历者带回，一凭一兑，不预扣货物。仓法变动可致失约，逾期不归咎对方',()=>{
 const w=village(),g=w.civic.groups[1],other=w.civic.groups[2]
 const m=send(w)
 walk(w,()=>m.stage==='回程')
 assert.equal(other.tradeBook.issued.length,1)
 assert.equal(w.build[P+4].stock,21-m.cargo.stock)
 assert(!g.tradeBook.quotes)
 walk(w)
 assert.equal(g.tradeBook.quotes[0].m,m.id)
 const fulfilled=reset(w),late=reset(w)
 other.statute={officer:other.members[2],reserve:w.build[P+4].stock,cap:2}
 const bad=send(w)
 assert.equal(bad.terms.promise.m,m.id)
 walk(w,()=>bad.stage==='回程')
 assert(!g.tradeBook.promises)
 assert(!g.tradeBook.quotes.length)
 assert(!other.tradeBook.issued.length)
 assert.equal(w.build[P+4].stock,other.statute.reserve)
 walk(w)
 assert.equal(g.tradeBook.promises[0].result,'失约')
 assert.equal(g.tradeBook.rules[0].act,'转单')
 assert.equal(options(w)[0].t.id,3)
 const good=send(fulfilled)
 walk(fulfilled)
 assert.equal(good.terms.promiseState,'兑现')
 const client=fulfilled.civic.groups[1].tradeBook
 assert.equal(client.promises.length,1)
 assert(!client.quotes.some(q=>q.m===m.id))
 late.t=late.civic.groups[1].tradeBook.quotes[0].expires-2
 const old=send(late)
 walk(late)
 assert.equal(old.terms.promiseState,'过期')
 assert(!late.civic.groups[1].tradeBook.rules.some(r=>r.act==='转单'))
})

test('仓前问到的可售额随当事人回村才能用，等市条款会被新见闻推翻',()=>{
 const w=village(),g=w.civic.groups[1],host=w.civic.groups[2]
 w.river.schema=25
 host.statute={officer:host.members[2],reserve:21,cap:2}
 const m=send(w)
 walk(w,()=>m.stage==='回程')
 assert.equal(m.terms.notice.left.stock,0)
 assert.equal(m.visit.stock,21)
 assert(!g.tradeBook.notices)
 const lost=reset(w)
 lost.people[m.lead-1].dead=true
 hour(lost)
 assert(!lost.civic.groups[1].tradeBook.notices)
 assert.equal(lost.civic.groups[1].tradeBook.edition,0)
 walk(w)
 assert.equal(g.tradeBook.rules[0].act,'候市')
 const copy=reset(w)
 copy.civic.groups[1].tradeBook.rules=[]
 assert.equal(options(copy,[2])[0].terms.bulletin.n,0)
 assert.equal(options(w,[2]).length,0)
 w.build[P+4].stock=32
 assert.equal(options(w,[2]).length,0)
 const posted=marketView(w).places[0].notices
 assert.deepEqual(posted[0].left,{stock:0,wood:0,stone:0})
 const expired=reset(w)
 expired.t+=97
 assert(!marketView(expired).places[0].notices)
 assert(!options(expired,[2])[0].terms.bulletin)
 w.t++
 Object.assign(g.known[2],{t:w.t,stock:32})
 const revise=options(w,[2])[0]
 assert(revise&&!revise.terms.bulletin)
 assert.equal(revise.terms.lot,5)
 assert(!revise.terms.used.some(v=>v.act==='候市'))
 // The market can propose again. Team doctrine may still veto departure.
 assert.equal(g.tradeBook.edition,1)
 assert.equal(g.tradeBook.invoices.length,0)
})

test('两车实收来自同一家后才考虑分头采购，另一个来路也必须走完才能记入来源',()=>{
 const w=village(),g=w.civic.groups[1]
 w.river.schema=25
 w.build[P].wood=10
 const first=send(w)
 walk(w)
 assert(first.terms.received>0)
 assert(!g.tradeBook.rules.some(v=>v.act==='分头采购'))
 const second=send(w)
 walk(w,()=>second.stage==='回程')
 assert.deepEqual(marketView(w).places[0].imports,[{k:'stock',id:2,n:first.terms.received,total:first.terms.received,loads:1}])
 walk(w)
 assert.equal(g.tradeBook.rules[0].act,'分头采购')
 // Equal reports on supply at two known addresses. The first is closer
 // and has taken our previous orders, but now supplies all of our imports.
 g.known[3]={...g.known[2],p:P-5}
 const old=reset(w)
 old.civic.groups[1].tradeBook.rules=[]
 assert.equal(options(old)[0].t.id,2)
 const third=send(w,[2,3])
 assert.equal(third.to,3)
 walk(w,()=>third.stage==='回程')
 const prior=marketView(w).places[0].imports[0]
 assert.equal(prior.n,prior.total)
 assert.equal(prior.loads,2)
 walk(w)
 const after=marketView(w).places[0].imports[0]
 assert.equal(after.loads,3)
 assert.equal(after.total-after.n,third.terms.received)
 assert(after.n<after.total)
})

test('两份以内的挑担不必另征车夫，运量仍以实际同行者为限',()=>{
 const w=village(),g=w.civic.groups[1],guest=w.civic.groups[3]
 for(const id of guest.members.splice(-2)){
  const a=w.people[id-1]
  a.tribe=1;a.p=a.from=a.home=P
  g.members.push(id)
 }
 assert.equal(g.members.length,10)
 w.build[P].wood=3
 const a=reset(w)
 w.river.schema=25
 const hand=send(w),wagon=send(a)
 assert.equal(hand.terms.lot,2)
 assert.equal(hand.terms.hand,true)
 assert.equal(hand.ids.length,1)
 assert.equal(wagon.ids.length,2)
 const before=total(w)
 walk(w)
 assert.equal(hand.terms.sent,2)
 assert(hand.terms.received>0&&hand.terms.received<=3)
 assert.deepEqual(total(w),before)
})

test('旧世界、自由沙盒及冻结策略的对照不增加地区收支和改案行为',()=>{
 for(const [schema,play,fixed] of [[21,'league',false],[22,'sandbox',false],[22,'guardian',true],[25,'sandbox',false],[25,'league',true]]){
  const w=openWorld({play,offline:true},schema)
  if(fixed)w.fixedRoutines=true
  assert(!regionalTrade(w))
  for(let i=0;i<36;i++)step(w)
  assert.equal(marketView(w),null)
  assert(!w.river.markets)
  assert(!Object.values(w.civic.groups).some(g=>g.tradeBook))
 }
})

test('自主模拟不会把商路界面的查询结果写回世界，跨帧恢复保存当地收据与议案',()=>{
 let w=openWorld({play:'league',landscape:'delta',seed:751,offline:true},22)
 for(let i=0;i<150;i++){step(w);w.pending=[]}
 const before=JSON.stringify(w),snapshot=reset(w)
 marketView(w)
 assert.equal(JSON.stringify(w),before)
 for(const z of [w,snapshot])for(let i=0;i<32;i++){step(z);z.pending=[]}
 assert.deepEqual(reset(marketView(w)),reset(marketView(snapshot)))
 assert.deepEqual(w.civic.counts,snapshot.civic.counts)
 assert(marketView(w).places.length>0)
})
