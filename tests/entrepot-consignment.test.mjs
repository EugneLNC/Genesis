import test from 'node:test'
import assert from 'node:assert/strict'
import {readyForConsignment,filterConsignment,secondaryOffers,approveChange} from '../core/consignment.mjs'
import {scene,advance,mid,east,west} from './river-guide-customs.mjs'
import {seekMarket,marketView,marketLoad} from '../core/markets.mjs'
import {deliveredSheet} from '../core/entrepot.mjs'
import {meet,settleCouncil} from '../core/society.mjs'
import {beginTraffic,endTraffic} from '../core/traffic.mjs'

// Controlled boundary test. Only the independently recorded runs from the
// first hour, rather than this stock and itinerary fixture, enter the guide.
function ready(){
 const w=scene({limit:18,source:12,stone:12})
 w.river.schema=45
 const [a,g,c]=Object.values(w.civic.groups)
 for(const group of [a,g,c]){
  group.next=group.id===2?30:200;group.need=6
  const person=w.people[group.members[0]-1]
  seekMarket(w,person,{policyChoice:true,action:'等候'},[])
 }
 for(const group of [a,c])deliveredSheet(w,g,group.tradeBook.exchange.posted,{lead:group.members[0],id:20+group.id},'来客')
 advance(w,53)
 const o=g.tradeBook.customs.orders[0]
 assert.equal(o.phase,'待发')
 assert.equal(o.saved,3)
 const scout=w.people[g.members.at(-1)-1]
 const traveler={id:++w.civic.seq,from:g.id,to:c.id,lead:scout.id,ids:[scout.id],life:scout.life,since:50,
  kind:'探路',home:g.p,p:c.p,stage:'去程',support:[],cargo:{}}
 w.civic.parties.push(traveler)
 scout.duty=traveler.id
 w.t=54
 return {w,g,o,traveler,scout}
}
test('有一支和平队在外，另议自购余货。物资、议员和商队不复制，交货后不能再发第二份',()=>{
 const {w,g,o,traveler}=ready()
 const b=w.build[mid],start=b.stone
 assert(readyForConsignment(w,g))
 const actors=w.people.filter(v=>v.tribe&&!v.dead)
 meet(w,actors,()=>[])
 const sale=w.civic.parties.find(m=>m.from===g.id&&m.id!==traveler.id)
 assert(sale?.terms?.routed?.sell)
 assert.equal(sale.terms.routed.m,o.m)
 assert(sale.ids.every(id=>!traveler.ids.includes(id)))
 assert(sale.support.length>0)
 assert.equal(b.stone,start)
 assert.equal(o.phase,'待发')
 assert(!readyForConsignment(w,g))
 for(const id of sale.ids)w.people[id-1].p=g.p
 beginTraffic(w,[])
 try{settleCouncil(w)}finally{endTraffic(w)}
 assert.equal(o.phase,'送货途中')
 assert.equal(o.sell.parallel.m,traveler.id)
 assert.equal(o.sell.parallel.together,true)
 assert.equal(b.stone,start-sale.cargo.stone)
 assert.equal(sale.cargo.stone,o.sell.send)
 assert.equal(w.river.exchanges.concurrent,1)
 assert.equal(w.river.exchanges.returned,0)
 const prior=structuredClone(sale)
 assert.equal(marketLoad(w,sale,b,3),0)
 assert.deepEqual(sale,prior)
 assert.equal(o.sell.m,sale.id)
 assert.equal(w.river.exchanges.concurrent,1)
 const snapshot=structuredClone(w)
 assert.equal(marketView(w).exchange.groups.find(x=>x.id===g.id).sales[0].sell.parallel.m,traveler.id)
 assert.deepEqual(w,snapshot)
})
test('守军、征战、第二队、饥饿、攒种粮、非自购单、同一委托和旧世界都不能开第二份授权',()=>{
 const {w,g,traveler,o}=ready()
 const x=w.build[mid]
 assert(readyForConsignment(w,g))
 for(const state of [0,41,44]){w.river.schema=state;assert(!readyForConsignment(w,g))}
 w.river.schema=45
 for(const kind of ['守粮道','赈济','赔偿','袭仓','出征']){traveler.kind=kind;assert(!readyForConsignment(w,g))}
 traveler.kind='结盟'
 const pair=w.civic.pairs['1-2'];pair.war={since:w.t};assert(!readyForConsignment(w,g));delete pair.war
 x.stock=g.need;assert(!readyForConsignment(w,g));x.stock+=5
 g.low=2;assert(!readyForConsignment(w,g));g.low=0
 g.statute={reserve:x.stock};assert(!readyForConsignment(w,g));delete g.statute
 w.civic.parties.push({...traveler,id:500});assert(!readyForConsignment(w,g));w.civic.parties.pop()
 const original=o.forward;delete o.forward;assert(!readyForConsignment(w,g));o.forward=original
 const opts=[{kind:'探路'},{kind:'易物',payment:o.want,terms:{lot:1,routed:{sell:true,m:o.m}}}]
 traveler.kind='探路'
 const repeat=[{kind:'易物',t:{id:traveler.to},payment:o.want,terms:{lot:1,routed:{sell:true,m:o.m}}}]
 filterConsignment(w,g,repeat)
 assert(!repeat.length)
 traveler.terms={routed:{m:o.m}}
 filterConsignment(w,g,opts)
 assert.equal(opts.length,0)
})
test('只凭收过的价单找备选下家，原货源、撤单、缺货、过期和私有订单不能改卖',()=>{
 const {w,g,o}=ready()
 w.t=65
 const id=4,p=mid+5
 g.known[id]={p,t:61}
 const card={p,id,t:61,heard:64,by:8,needs:{stone:3},price:{wood:1,stock:1,stone:2},spare:{stock:0,wood:3}}
 const s=g.tradeBook.exchange
 s.quotes[id]=card
 s.quotes[o.from].needs.stone=0
 const q={free:{stock:20,wood:0,stone:2},floor:{stock:6,wood:1,stone:1},gap:{stock:0,wood:4,stone:0},
  units:{},land:{},price:{stock:.625,wood:1.72,stone:1}}
 const offers=()=>{
  const options=[]
  secondaryOffers(w,g,w.build[mid],q,id,g.known[id],{},(k,score,reason,x)=>options.push(x))
  return options
 }
 for(const point of [p,west,east])Object.defineProperty(w.build,point,{get(){throw Error('不应读取异地库存')}})
 const options=offers()
 assert.equal(options.length,1)
 assert.notEqual(o.from,id)
 const m={...options[0],to:id,p,home:mid}
 const qty=m.terms.lot
 const old=structuredClone(o)
 card.spare.wood=0
 assert(!approveChange(w,g,m,o,qty))
 assert.deepEqual(o,old)
 card.spare.wood=3;card.needs.stone=0
 assert(!approveChange(w,g,m,o,qty))
 card.needs.stone=3
 assert(!approveChange(w,g,m,o,qty-1))
 assert(!approveChange(w,g,{...m,to:o.buy.id},o,qty))
 assert(!approveChange(w,g,m,{...o,forward:null},qty))
 w.t=211;assert(!approveChange(w,g,m,o,qty));w.t=65
 assert(approveChange(w,g,m,o,qty))
 assert.equal(o.from,4)
 assert.equal(o.forward.from,1)
 assert.equal(o.change.verified,61)
 assert.equal(o.change.prior,1)
 assert.equal(o.done,0)
})
test('议事后库存不足或仓吏离岗就不能把公粮拿走，商队也不能借并行发车绕过留额',()=>{
 for(const state of ['仓吏不在','只够留额','临时被占','村民退出']){
  const {w,g,o,traveler}=ready()
  o.want='stock';o.forward.item='stock'
  g.known[o.from].wood=12
  const actors=w.people.filter(v=>v.tribe&&!v.dead)
  meet(w,actors,()=>[])
  const m=w.civic.parties.find(v=>v.from===g.id&&v.id!==traveler.id)
  assert(m?.terms?.routed?.sell)
  assert.equal(m.payment,'stock')
  for(const id of m.ids)w.people[id-1].p=g.p
  const b=w.build[g.p]
  if(state==='仓吏不在')g.statute={officer:traveler.lead,cap:4,reserve:1}
  if(state==='仓吏不在')w.people[traveler.lead-1].p=g.p+20
  if(state==='只够留额')b.stock=g.need
  if(state==='临时被占')w.river.control[g.p]={captured:true}
  if(state==='村民退出')w.people[m.lead-1].guide={t:w.t}
  const before=b.stock
  beginTraffic(w,[])
  try{settleCouncil(w)}finally{endTraffic(w)}
  assert.equal(b.stock,before,state)
  assert(!m.terms.sent,state)
  assert(!o.sell,state)
  assert.equal(o.phase,'待发')
 }
})
