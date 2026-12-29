// An order is a visitor's request. It does not entitle the customer to
// supplies, give a trader money or make distant inventories visible.
import {dist} from './web/land.js'
import {log} from './rules.mjs'
import {ground} from './atlas.mjs'
import {exchanges,stillWorthIt,trackOrder} from './entrepot.mjs'
import {approveChange,secondaryOffers} from './consignment.mjs'
const goods={stock:'粮',wood:'木',stone:'石'}
const enabled=w=>w.river?.schema>=34&&w.river.play!=='sandbox'&&!w.fixedRoutines
const name=(w,id)=>w.civic.groups[id]?.name||'旧聚落'
const keep=(list,x,n=24)=>{list.push(x);if(list.length>n)list.shift();return x}
const local=g=>g?.tradeBook?.customs
const depot=(w,g)=>{
 const b=g&&w.build[g.p]
 if(b?.kind==='store'&&b.clan===g.id&&!w.river.control?.[g.p]?.captured)return b
}
const figures=w=>w.river.customs??={received:0,returns:0,receipts:0,ordered:0,fail:0,imports:0,spent:0,turns:0,edits:0,changed:0,pickups:0,shared:0}
function note(w,g,o,msg,p=g.p){
 const x=log(w,g.name+' · 求货单 #'+o.m+'，'+msg,0,'commerce',p)
 x.detail={order:o.m,g:g.id,from:o.from,goods:o.want,phase:o.phase}
}
function current(w,g,o){
 return o.home===g.p&&o.expires>=w.t&&depot(w,g)&&!o.closed
}
const pending=o=>['进货途中','送货途中'].includes(o.phase)
const worth=n=>Math.round(n*100)/100
const price=q=>({stock:q.price.stock,wood:q.price.wood,stone:q.price.stone})

// A card travels on the actual cart. Advertise only spare goods, capped at
// three; this is a dated offer, never a reservation. A traveller may also
// relay *one* firsthand counter notice, never a rumour of another rumour.
function publicLots(free){
 return Object.fromEntries(Object.keys(goods).map(k=>[k,Math.max(0,Math.min(3,free[k]||0))]))
}
export function packCards(w,g,m,free){
 if(!enabled(w)||!m.terms.sent)return
 const own={...free}
 own[m.payment]=Math.max(0,(own[m.payment]||0)-m.terms.sent)
 const cards=[{id:g.id,p:g.p,t:w.t,left:publicLots(own)}]
 const old=g.tradeBook?.notices?.findLast(x=>x.id!==g.id&&x.id!==m.to&&x.t<=w.t&&
  w.t-x.t<=72&&x.p===g.known[x.id]?.p&&Object.values(x.left).some(n=>n>0))
 if(old)cards.push({id:old.id,p:old.p,t:old.t,left:publicLots(old.left),prior:old.m})
 m.terms.cards=cards
}
export function hearCards(w,g,m,r){
 if(!enabled(w)||m.p!==g.p||r.war||r.hate>=30||!m.terms.cards||!depot(w,g))return
 for(const card of m.terms.cards){
  const own=card.id===m.from
  if(card.id===g.id||card.t>w.t||w.t-card.t>96||!own&&(!card.prior||r.trust<35))continue
  const known=g.known[card.id]
  if(known&&known.p!==card.p&&known.t>=card.t)continue
  const board=g.tradeBook.cards??=[]
  if(board.some(x=>x.id===card.id&&x.t>=card.t))continue
  keep(board,{...card,left:{...card.left},m:m.id,via:m.from,at:w.t},12)
  // Only a stamped address, with its original date, becomes available for
  // navigation. Never refresh or overwrite a more recent first-hand visit.
  if(!own&&(!known||w.t-known.t>240&&known.t<card.t)){
   g.known[card.id]={t:card.t,p:card.p}
   const ev=log(w,g.name+'听'+name(w,m.from)+'商队说起'+name(w,card.id)+'的集市，记下了旧址。',0,'commerce',g.p)
   ev.detail={g:g.id,visit:m.id,source:card.id,prior:card.prior,t:card.t}
  }
 }
}
function bulletin(w,g,id,p,min){
 const fresh=x=>x.id===id&&x.p===p&&x.t>=min&&x.t<=w.t&&w.t-x.t<=96
 const direct=g.tradeBook.notices?.findLast(fresh),card=g.tradeBook.cards?.findLast(fresh)
 if(!card||direct&&direct.t>=card.t)return direct
 return card
}

// Leave a request only when people on both sides were at the same counter.
// There is no deposit or guarantee that the buyer will still be able to pay.
// No further order is issued as a side effect of filling an order.
export function leaveOrder(w,g,m,q){
 if(!enabled(w)||m.terms?.routed||!m.terms?.notice||g.p!==m.p||!depot(w,g))return
 const qty=m.cargo[m.payment]
 if(!qty||m.terms.notice.left[m.want]||g.id===m.from)return
 const s=g.tradeBook.customs??={orders:[],runs:[],cases:[],v:0,applied:0}
 auditOrders(w,g)
 const prior=s.orders.find(o=>o.from===m.from&&o.want===m.want&&o.pay===m.payment)
 if(prior){
  if(current(w,g,prior)&&!pending(prior)&&prior.t<w.t&&m.home===prior.p&&qty>=prior.qty){
   prior.renewed=w.t
   prior.repeat=m.id
  }
  return
 }
 if(s.orders.length>=8)return
 const o={m:m.id,t:w.t,expires:w.t+168,from:m.from,p:m.home,home:g.p,pay:m.payment,want:m.want,
  offered:qty,qty:Math.min(3,qty),phase:'问货',out:0,done:0,prices:price(q),tasks:0,hands:[],raw:0,saved:0,
  delay:m.delivered!=null&&w.t-m.delivered>2}
 s.orders.push(o)
 figures(w).received++
 note(w,g,o,name(w,m.from)+'求'+goods[o.want]+'，愿拿 '+qty+' '+goods[o.pay]+' 换。来人带回原货，未交订金。')
}

// Draw a conditional program from the intermediary's own completed attempts.
// An isolated setback creates only a narrow exception. Broader rules must
// explain multiple examples, and are rejected by contrary successes.
const keys=['old','distant','delayed','small','lean','third','costly']
const meanings=[['两日内的口信','口信已过两日'],['主顾近','主顾远'],['来客没等多久','来客等过两时'],['求多份','只求一份'],['本地有余','本地也缺'],['本地赶工','从别处进货'],['估价有余','估价不抵往返']]
const index=x=>keys.reduce((n,k,i)=>n+(x[k]?1<<i:0),0)
export const readOrder=(r,i)=>r&&(i&r.mask)===r.value?r.act:'照常'
export function dealerCode(r){
 if(!r)return 'x => "照常"'
 const condition=keys.flatMap((name,k)=>r.mask&1<<k?[(r.value&1<<k?'':'!')+'x.'+name]:[])
 return 'x => '+condition.join(' && ')+' ? "'+r.act+'" : "照常"'
}
const factors=r=>meanings.flatMap((text,k)=>r.mask&1<<k?[text[Number(!!(r.value&1<<k))]]:[]).join('、')
export function learnOrders(rows){
 const failures=rows.filter(e=>!e.ok),last=failures.at(-1)
 if(!last)return
 let best,score=-1
 // Recent successful counterexamples override failures with the same
 // conditions. Infer only from actually attempted work, never refusals.
 for(let mask=1;mask<128;mask++){
  const value=last.i&mask,hit=rows.filter(e=>(e.i&mask)===value)
  // A failed intervention at the very same input can justify trying the
  // other action. Do not extend it to a different kind of loss by accident.
  if(hit.some(e=>e.ok||e.i!==last.i&&e.act!==last.act))continue
  const variation=hit.reduce((flags,x)=>flags|(x.i^last.i),0)
  if(((127^mask)&~variation)!==0)continue
  const n=mask.toString(2).split('1').length-1
  const valueOf=hit.length*10+n
  if(valueOf>score){
   score=valueOf
   best={mask,value,evidence:hit.map(x=>x.m),until:last.t+216,act:last.act}
  }
 }
 return best
}
function terms(w,g,o,third,lean,costly){
 return index({
  old:w.t-o.t>48,distant:dist(g.p,o.p)>15,delayed:!!o.delay,
  small:o.qty<2,lean,third,costly
 })
}
function deny(w,g,o,i,hand){
 const s=local(g),r=s.rule
 const recheck=r&&o.act==='核市'&&o.edition===s.v&&((o.skip^i)&32)===0
 if(!r||w.t>r.until||!recheck&&readOrder(r,i)==='照常')return false
 if(r.act==='择匠'&&hand)return false
 if(r.act==='核市'){
  const seen=g.known?.[o.from]
  const post=bulletin(w,g,o.from,o.p,o.t+1)
  const price=post?.left[o.pay]||0
  const quote=post&&(!seen||post.t>=seen.t)?price>0:seen?.p===o.p&&seen.t>o.t&&seen[o.pay]>o.qty
  if(o.renewed||quote){
   if(o.act==='核市')o.confirmed=w.t
   return false
  }
 }
 if(r.act!=='核市'&&o.delayUntil&&o.delayUntil<=w.t)return false
 if(!o.delayUntil){
  o.delayUntil=Math.min(o.expires,r.until,r.act==='核市'?o.expires:w.t+(r.act==='择匠'?18:36))
  o.edition=s.v;o.skip=i;o.act=r.act;o.skipped=w.t
  figures(w).changed++;s.applied++
  const why=r.act==='择匠'?'先找有手艺或已备足自用料的人。':
   r.act==='核市'?'上次做完却没送出，等主顾再来问或有人带回可换的消息。':'暂缓接单，稍后再考虑。'
  note(w,g,o,'旧单 #'+r.evidence.join('、#')+' 没能收回成本，'+why)
 }
 return true
}
function learn(w,g,o){
 const s=local(g),previous=s.rule
 const act=o.phase==='待发'&&!o.buy?'核市':
  !o.buy&&(!o.sell||o.tasks*.055>=o.done*o.prices[o.pay])?'择匠':'缓接'
 // The rejected bid can be a different route from the one actually used.
 keep(s.cases,{m:o.m,t:w.t,i:o.i,ok:o.profit>0&&o.done>0,act},12)
 const learned=learnOrders(s.cases.filter(x=>w.t-x.t<=432))
 const r=learned?.until>=w.t?learned:undefined
 if(r?.mask===previous?.mask&&r?.value===previous?.value&&r?.act===previous?.act){
  if(r)s.rule=r
  return
 }
 figures(w).edits++
 const changed=Array.from({length:128},(_,i)=>i).filter(i=>readOrder(r,i)!==readOrder(previous,i)).length
 s.v++
 const edit={v:s.v,m:o.m,t:w.t,changed,code:dealerCode(r),old:dealerCode(previous),
  evidence:r?.evidence||[o.m],why:r?factors(r):'新回执推翻了旧判断',act:r?.act||'照常'}
 keep(s.changes??=[],edit,5)
 if(r)s.rule=r
 else delete s.rule
 note(w,g,o,'重订第 '+edit.v+' 版接单办法。'+(r?'再遇相同情形，改为'+r.act+'。':'新回执推翻旧判断，不再照搬。'))
}
function close(w,g,o,reason){
 const s=local(g)
 if(!s||o.closed)return
 const j=s.orders.indexOf(o)
 if(j<0)return
 s.orders.splice(j,1)
 o.closed=w.t;o.reason=reason
 const x=figures(w)
 if(o.i!=null){
  // A notional local-value balance, not a money stock. Ignore potential
  // gains on unused merchandise or on goods that never made it home.
  const time=o.tasks+(o.buy?.hours||0)+(o.sell?.hours||0)
  const earned=o.done*o.prices[o.pay]
  const paid=(o.buy?.cost||0)*(o.prices[o.buy?.pay]||0)
  const labor=o.tasks*.055+Math.max(0,time-o.tasks)*.0125
  const rations=((o.buy?.rations||0)+(o.sell?.rations||0))*o.prices.stock
  o.profit=worth(earned-paid-labor-rations)
  x.spent+=time
  o.hours=time;o.workCost=worth(labor);o.foodCost=worth(rations)
  if(o.done>0){x.returns++;x.receipts+=o.done}
  else x.fail++
  if(o.buy&&o.done)x.turns++
  if(exchanges(w))trackOrder(w,g,o)
  learn(w,g,o)
 }
 o.phase=o.done?'回款':o.i==null?'未接':'落空'
 keep(s.runs,o,12)
 note(w,g,o,reason)
}
export function auditOrders(w,g){
 const s=local(g)
 if(!s||!enabled(w)||!s.orders.length)return
 for(let j=s.orders.length-1;j>=0;j--){
  const o=s.orders[j]
  if(pending(o))continue
  if(o.home!==g.p)close(w,g,o,'主仓已迁，停止接单')
  else if(o.phase==='开工'&&(o.tasks>=32||w.t-o.last>36))
   close(w,g,o,o.saved?'交过料，留不出足额余货':'迟迟没有送来余料，停工')
  else if(o.expires<w.t)close(w,g,o,o.i==null?'无人接单，口信已旧':'未能按时送出，留作本地用度')
 }
}

// The broker computes a tentative price at departure. The only observations
// beyond their own district are the visitor's words and dated reports.
export function brokerBids(w,g,b,q,id,seen,r,offer,shipmentOnly=false){
 const s=local(g)
 if(!enabled(w)||!s?.orders.length)return
 auditOrders(w,g)
 const homeShort=b.stock<q.floor.stock||g.low>=2
 if(w.river.schema>=45)secondaryOffers(w,g,b,q,id,seen,r,offer)
 for(const o of s.orders){
  if(pending(o)||!current(w,g,o)||o.phase==='开工'||w.t<=o.t)continue
  const sell=o.phase==='待发',far=dist(g.p,seen.p)>=16
  if(shipmentOnly&&(!sell||!o.forward))continue
  if(sell?(id!==o.from||o.p!==seen.p):(id===o.from||homeShort||o.raw||o.saved||o.tasks>0))continue
  const want=sell?o.pay:o.want
  const distance=dist(g.p,seen.p)
  const source=bulletin(w,g,id,seen.p,seen.t)
  const age=w.t-(source?.t??seen.t)
  const known=source?source.left[want]:seen[want]
  const reported=sell&&(source?.t??seen.t)<=o.t?o.offered:known
  if(!sell&&(!reported||reported<=1&&!source||age>144)||sell&&reported===0&&age<=24)continue
  // Reachability, staffing, barter and the return are not assumed.
  if(!sell&&w.t+2*distance+dist(g.p,o.p)>o.expires)continue
  for(const payment of sell?[o.want]:Object.keys(goods)){
   if(payment===want||!q.free[payment]||payment==='stock'&&homeShort)continue
   const top=sell?(o.forward&&exchanges(w)?Math.min(o.saved,o.forward.pass):o.saved):Math.min(o.qty,Math.max(1,reported-(source?0:1)))
   const lot=Math.min(3,top,q.free[payment])
   if(lot<1)continue
   const xq=dist(g.p,o.p),calendar=(sell?0:distance*2)+xq*2
   const value=q.price[want],cost=q.price[payment]
   const markup=worth(Math.min(lot,o.offered)*q.price[o.pay]-lot*cost-calendar*.0125)
   const hungry=homeShort&&want==='stock'
   if(homeShort&&!hungry)continue
   const demand=q.gap[o.pay]
   if(!sell&&!demand&&markup<.05)continue
   const i=sell?o.i:terms(w,g,o,true,q.gap[o.want]>0,markup<0)
   if(!sell&&deny(w,g,o,i))continue
   const flags={stale:age>30,far,urgent:hungry,thin:!reported||reported<=1,alone:false,last:lot===q.free[payment],
    plenty:q.units[payment]>=3,rich:seen[payment]!=null&&seen[payment]>=b[payment]}
   const termsOf={lot,need:q.gap[want],age,flags,reported:reported??null,pledged:q.floor[payment],free:q.free[payment],
    yield:q.units[payment],land:q.land[payment]||'',work:q.work,initial:{stock:b.stock,wood:b.wood||0,stone:b.stone||0},
    value,cost,routed:{m:o.m,sell,i,markup,third:!sell,km:distance,source:id}}
   if(source&&(!sell||source.t>o.t))termsOf.routed.report={m:source.m,t:source.t,via:source.via||id,n:reported}
   const score=(hungry?69:sell?62:47)+Math.min(9,3*demand)+Math.min(8,3*markup)
    +Math.min(5,q.ease[payment])+(r.ally?3:0)-(flags.stale?5:0)-(flags.thin&&!sell?5:0)
   const why='求货单 #'+o.m+'，'+(sell?'带 '+lot+' '+goods[o.want]+' 去换'+goods[o.pay]:
    name(w,o.from)+'愿拿'+goods[o.pay]+'换'+goods[o.want]+'，先用 '+lot+' '+goods[payment]+' 向'+name(w,id)+'进货')
   const reference=!sell&&source?.via?'。据商队 #'+source.m+' 带来的第 '+source.t+' 时行情':''
   offer(want==='stock'?'换粮':'易物',score,why+reference,{payment,want,convoy:true,terms:termsOf})
  }
 }
}
function assignment(w,g,m){
 const info=m.terms?.routed
 if(!enabled(w)||!info)return
 return local(g)?.orders.find(o=>o.m===info.m&&o.home===m.home)
}
// A trader may take the risk based on two dated market letters. No issuer
// has promised to buy or sell. Only a successfully loaded cart opens a file.
export function forwardLoad(w,g,m,q,n){
 const x=m.terms.forward
 if(!x||!n||m.terms.sent||m.from!==g.id||!stillWorthIt(w,g,m,n))return false
 const s=g.tradeBook.customs??={orders:[],runs:[],cases:[],v:0,applied:0}
 auditOrders(w,g)
 if(s.orders.length>=8||s.orders.some(o=>o.m===m.id||o.from===x.from&&o.want===x.item))return false
 const o={m:m.id,t:w.t,expires:w.t+168,from:x.from,p:x.p,home:g.p,pay:x.earn,want:x.item,
  offered:x.offered,qty:x.pass,phase:'问货',out:0,done:0,prices:price(q),tasks:0,hands:[],raw:0,saved:0,
  delay:false,forward:{...x}}
 s.orders.push(o)
 const totals=figures(w)
 totals.posts=(totals.posts||0)+1
 m.terms.routed={m:o.m,sell:false,i:terms(w,g,o,true,q.gap[x.item]>0,false),markup:x.margin,third:true,
  km:x.first,source:x.source}
 note(w,g,o,'据'+name(w,x.source)+'第 '+x.sourceAt+' 时和'+name(w,x.from)+'第 '+x.buyerAt+' 时的价单，尝试转卖'+goods[x.item]+'。两头都未预付。')
 return true
}

// The ordinary market may beat the proposal that mentions this request.
// Only match a complete shipment against one outstanding quantity. Do not
// assume a partial shipment is the rest of a pending commission.
function matchReady(w,g,id,p,give,want,qty){
 if(!enabled(w)||!(qty>0))return
 return local(g)?.orders.find(o=>o.phase==='待发'&&current(w,g,o)&&
  o.p===p&&o.from===id&&o.want===give&&o.pay===want&&qty<=o.saved)
}
export function shareLoad(w,g,m,qty){
 if(m.terms.routed||m.terms.sent||m.from!==g.id||m.home!==g.p)return
 const o=matchReady(w,g,m.to,m.p,m.payment,m.want,qty)
 if(!o)return
 m.terms.routed={m:o.m,sell:true,shared:true,source:m.to,km:dist(m.home,m.p),i:o.i}
}

// The customer can come back themselves. A receipt at *this* counter is
// evidence for the host, but the visitor may still lose the goods in transit.
// Leave the accounting of the customer's trip to the existing market.
export function collectHere(w,g,m,k,n){
 if(m.from===g.id||m.p!==g.p||m.payment!==k||!n||m.terms.routed)return
 const sold=m.terms.barter?.n
 const o=matchReady(w,g,m.from,m.home,m.want,k,sold)
 if(!o||m.terms.barter.paid!==n||m.terms.barter.t!==w.t)return
 o.sell={m:m.id,id:m.from,p:m.home,person:m.lead,at:w.t,send:sold,pay:o.want,get:o.pay,
  km:0,end:w.t,paid:sold,back:0,n,deal:w.t,cost:sold,hours:0,rations:0,pickup:true,path:[g.p]}
 o.done=n;o.out=sold
 const x=figures(w)
 x.pickups=(x.pickups||0)+1
 close(w,g,o,name(w,m.from)+'这次自行来取，在柜前接走 '+sold+' '+goods[o.want]+'，当场付了 '+n+' '+goods[k]+'。')
}

export function permitLot(w,g,m,n){
 const o=assignment(w,g,m)
 if(!o||!current(w,g,o)||m.from!==g.id||m.terms.sent)return 0
 const f=m.terms.routed
 if(f.source!==m.to)return 0
 if(f.sell){
  if(w.river.schema>=45&&f.change&&(!n||!approveChange(w,g,m,o,n)))return 0
  if(o.phase!=='待发'||m.to!==o.from||m.p!==o.p||m.payment!==o.want||m.want!==o.pay)return 0
  n=Math.min(n,o.saved)
 }else if(o.phase!=='问货'||o.tasks||m.to===o.from||m.want!==o.want||m.payment===m.want)return 0
 if(n<=0)return 0
 if(o.i==null){
  o.i=f.i;o.priceAtVote=f.markup;o.origin=m.to;o.originP=m.p
  figures(w).ordered++
 }
 const leg={m:m.id,id:m.to,p:m.p,person:m.lead,at:w.t,send:n,pay:m.payment,get:m.want,km:f.km}
 if(f.report)leg.report={...f.report}
 if(w.river.schema>=45&&f.parallel)leg.parallel={...f.parallel,together:w.civic.parties.some(p=>!p.done&&p.from===m.from&&p.id===f.parallel.m)}
 if(f.shared){
  leg.shared=true
  const x=figures(w)
  x.shared=(x.shared||0)+1
 }
 if(f.sell){o.sell=leg;o.phase='送货途中'}
 else{o.buy=leg;o.phase='进货途中'}
 if(exchanges(w))trackOrder(w,g,o)
 note(w,g,o,(f.shared?'同程商':f.sell?'送货':'进货')+'队 #'+m.id+' 已领 '+n+' '+goods[m.payment]+'，要去'+name(w,m.to)+'。')
 return n
}

export function returnedLot(w,g,m,h){
 const o=assignment(w,g,m)
 if(!o||m.arrivedHome!==w.t||m.home!==g.p)return
 const sell=h.routed.sell,leg=sell?o.sell:o.buy
 if(leg?.m!==m.id||leg.end)return
 const n=h.received||0,paid=h.unloaded||0
 const back=m.cargo[m.payment]||0
 Object.assign(leg,{end:w.t,paid,back,n,deal:h.barter?.t,cost:Math.max(0,leg.send-back),
  hours:h.hours||0,rations:Math.max(0,(h.rations||0)-(m.rations||0)),reason:h.declined||m.lastReport||'',
  path:(h.path||[]).slice(0,124)})
 if(!n){
  close(w,g,o,(sell?'送货':'进货')+'未换回新货。'+(leg.reason||'归来时车上已空'))
 }else if(sell){
  o.done=n;o.out=paid
  close(w,g,o,name(w,o.from)+'实收 '+paid+' '+goods[o.want]+'，回程带回 '+n+' '+goods[o.pay]+'。')
 }else{
  figures(w).imports++
  o.saved=n;o.phase='待发'
  if(exchanges(w))trackOrder(w,g,o)
  note(w,g,o,'从'+name(w,m.to)+'带回 '+n+' '+goods[o.want]+'，已入本仓。再议给主顾运多少。')
 }
}
export function lateLot(w,g,id){
 if(!enabled(w))return
 const o=local(g)?.orders.find(o=>o.buy?.m===id||o.sell?.m===id)
 if(!o||!pending(o))return
 const leg=o.phase==='进货途中'?o.buy:o.sell
 if(leg?.m!==id||leg.end)return
 leg.late=w.t;leg.cost=leg.send
 close(w,g,o,'委托 #'+id+' 已过 120 时未见回报。按领出的货估算风险，途中情形不明。')
}

export function customsView(w){
 if(!enabled(w))return
 const places=[]
 for(const g of Object.values(w.civic?.groups||{})){
  const b=local(g)
  if(!b)continue
  const expiry=b.rule?.until
  const clause=expiry>=w.t?{...b.rule,note:factors(b.rule),code:dealerCode(b.rule)}:null
  const open=b.orders.map(o=>({...o,...(!pending(o)&&o.expires<w.t?{phase:'已过期'}:{})}))
  const cards=(g.tradeBook.cards||[]).filter(x=>w.t-x.t<=96&&g.known[x.id]?.p===x.p).slice(-3).reverse()
  places.push({g:g.id,p:g.p,v:b.v,applied:b.applied,open,clause,cards,runs:b.runs.slice(-5).reverse(),changes:b.changes?.slice(-3).reverse()||[]})
 }
 return structuredClone({stats:w.river.customs||null,places})
}
// A nearby adult can answer a request with newly gathered material instead.
// The receipt is a cap on what the council may propose, not a reserved lot.
// Use the same harvesting, civic deposit and stock constraints as other jobs.
const method={stone:['rock','采石',1,2],wood:['tree','采木',2,1]}
const able=(w,a,z)=>a.kind==='human'&&!a.dead&&a.age>=48&&!a.guide&&!a.duty&&!a.project&&
 !a.suggestion&&!a.seedTrip&&!a.construction&&!a.boatJob&&!a.exchange&&!a.load&&!(a.scared>=w.t)&&
 a.food>=62&&a.water>=44&&a.hp>=65&&!z.policyChoice&&!z.foe&&!z.guided&&!z.e?.action&&!z.emergency&&
 !z.sleeping&&!z.breather&&!z.cooperate&&!z.research&&!a.yardPlan&&['采木','采石','探索','觅食'].includes(z.action)
function bestSite(w,a,p,k){
 let best,weight=Infinity
 for(const m of a.memory){
  if(m.k!==k||w.t-m.t>32||dist(m.p,p)>6||dist(m.p,a.p)>7)continue
  const witnessed=m.t===w.t&&!m.source&&dist(m.p,a.p)<=(a.sight||4)
  const effort=witnessed?ground(w,m.p).labor:1
  const cost=dist(a.p,m.p)+dist(m.p,p)*.5+4/effort+(m.source?2:0)
  if(cost<weight){best=m.p;weight=cost}
 }
 return best
}
export function fillMarket(w,a,z){
 const g=w.civic?.groups[a.tribe],b=local(g)
 if(!b?.orders.length||!enabled(w)||!able(w,a,z)||dist(g.p,a.p)>6)return
 // No remote job board. A worker who leaves can still act on their own.
 const own=b.orders.find(o=>o.by===a.id&&o.life===a.life&&o.phase==='开工'&&current(w,g,o))
 for(const o of own?[own]:b.orders){
  const rules=method[o.want]
  if(!rules||!current(w,g,o)||o.phase!=='问货'&&o.phase!=='开工'||o.tasks>=32)continue
  const [raw,kind,floor]=rules
  const carrying=own&&o.workerLoad&&a[o.want]>floor
  if(!own){
   if(o.by&&w.t-o.last<=12||w.t-o.t<8||dist(g.p,a.p)>4)continue
   if(g.low>=2||depot(w,g).stock<Math.max(g.need,g.statute?.reserve||0)||a.trait==='储备'&&a.food<80)continue
  }
  const target=carrying?g.p:bestSite(w,a,g.p,raw)
  if(target==null||!carrying&&a[o.want]>=(raw==='rock'?6:9))continue
  if(o.i==null){
   const i=terms(w,g,o,false,depot(w,g)[o.want]<2,o.prices[o.pay]<(dist(g.p,o.p)*.025+.25))
   const skilled=a.role===(raw==='tree'?'伐木者':'石工')||a[o.want]>=floor
   if(deny(w,g,o,i,skilled))continue
   o.i=i;o.first=w.t;o.skilled=skilled;o.starter=a.id
   figures(w).ordered++
  }
  if(!own){o.workerLoad=0;o.by=a.id;o.life=a.life;o.phase='开工'}
  o.last=w.t
  return {a,e:z.e,action:carrying?'交存材料':kind,target,marketWork:o.m,civic:!!carrying,
   reason:'替'+name(w,o.from)+'的 #'+o.m+' 求货单'+(carrying?'运回实料':kind)}
 }
}
export function afterMarketWork(w,z,before){
 const {a}=z,g=w.civic?.groups[a.tribe]
 const o=local(g)?.orders.find(o=>(o.m===z.marketWork||!z.marketWork&&o.workerLoad>0&&z.action==='交存材料'&&z.target===o.home)&&o.by===a.id&&o.life===a.life)
 if(!o||!before||!enabled(w)||!current(w,g,o)||o.phase!=='开工')return
 o.tasks++;o.last=w.t
 const [,kind,,slot]=method[o.want]
 const gain=a[o.want]-before[slot]
 if(z.action===kind&&gain>0){
  o.raw+=gain;o.workerLoad+=gain
  const land=ground(w,a.p)
  keep(o.hands,{id:a.id,life:a.life,p:a.p,t:w.t,k:land.name,labor:land.labor,n:gain},8)
 }else if(z.action==='交存材料'&&a.p===o.home&&gain<0&&o.workerLoad){
  const deposited=Math.min(-gain,o.workerLoad)
  o.workerLoad-=deposited
  o.saved+=deposited
  keep(o.hands,{id:a.id,life:a.life,p:a.p,t:w.t,n:-deposited},8)
  delete o.by;delete o.life;delete o.workerLoad
  const b=depot(w,g)
  if(b[o.want]>1&&o.saved>=o.qty){
   o.phase='待发'
   note(w,g,o,a.name+'交存了实料，累计 '+o.saved+' '+goods[o.want]+'。下次开会再决定要不要送。')
  }
 }
}
