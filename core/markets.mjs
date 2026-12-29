// The public journal is for the observer. A council reads its own receipts,
// the reports carried home and a witnessed address. Never index a target
// depot, atlas cell or its live population while choosing between routes.
import {dist} from './web/land.js'
import {ground} from './atlas.mjs'
import {authorized} from './commons.mjs'
import {jointSupply,carryQuote,witnessQuote,redeemQuote} from './attainment.mjs'
import {log} from './rules.mjs'
import {leaveOrder,brokerBids,permitLot,returnedLot,lateLot,customsView,auditOrders,shareLoad,collectHere,packCards,hearCards,forwardLoad} from './customs.mjs'
import {exchanges,sheet,walkMarkets,deliveredSheet,exchangeOffers,creditOffer,rememberQuote,settleQuote,honour,entrepotView} from './entrepot.mjs'
import {markPrice,settlePrice,reconsider} from './renewal.mjs'
import {marketSite} from './market-sites.mjs'
import {rally,branchDepot,confirmTerminal,counterStamp,returnedCart,terminalView,refuseOwnSignature} from './terminals.mjs'
import {comparePurchases,inspectPurchases,markDeparture,observeRoute,receiptReturned,merchantAccount} from './merchant-school.mjs'

export const regionalTrade=w=>w.river?.schema>=22&&w.river.play!=='sandbox'&&!w.fixedRoutines
// Public v41 market surveys share the local pricing and stock floors below.
function display(w,g,b,q=balance(w,g,b)){
 return sheet(w,g,q,{...q.free,stock:saleable(w,g,b,q,'stock')})
}
export function seekMarket(w,a,choice,others){
 return walkMarkets(w,a,choice,others,(g,b)=>display(w,g,b))
}
const postedMarket=w=>w.river?.schema>=25&&regionalTrade(w)
const goods={stock:'粮',wood:'木',stone:'石'}
const items=Object.keys(goods)
const stock=b=>({stock:b.stock||0,wood:b.wood||0,stone:b.stone||0})
const local=g=>g.tradeBook??={open:[],samples:[],invoices:[],rules:[],edition:0}
const ledger=w=>w.river.markets??={sent:0,returned:0,failed:0,lost:0,cancelled:0,hours:0,revisions:0,changed:0,rows:[],edits:[],decisions:[]}
function keep(list,row,n=24){
 list.push(row)
 if(list.length>n)list.shift()
 return row
}
const label=(w,id)=>w.civic.groups[id]?.name||'旧聚落'

// A hand harvest can indicate where replacement materials are easy to find.
// Only actual gains in the home catchment count. These are not warehouse
// entries. No rights to spend those goods arise until a real deposit.
export function yieldReport(w,g,a,role,before,action){
 if(!regionalTrade(w)||dist(g.p,a.p)>6||a.tribe!==g.id||a.dead)return
 const k=role==='伐木者'&&action==='采木'?'wood':role==='石工'&&action==='采石'?'stone':
  ['收割','拾穗','觅食'].includes(action)?'stock':null
 if(!k)return
 const qty=k==='stock'?a.bag-before[0]:k==='wood'?a.wood-before[1]:a.stone-before[2]
 if(qty>0){
  const site=ground(w,a.p)
  keep(local(g).samples,{t:w.t,p:a.p,k,qty,land:site.name,labor:site.labor},32)
 }
}
function output(w,g){
 const units=stock({}),ease=stock({}),land={}
 for(const q of g.tradeBook?.samples||[])if(w.t-q.t<=96&&dist(q.p,g.p)<=6){
  units[q.k]+=q.qty;land[q.k]=q.land
  // Work at a wooded slope or mineral ridge advances faster in world.mjs.
  // Use the terrain of witnessed production only, never unvisited reserves.
  ease[q.k]+=q.qty*(q.k==='stock'?1:1+.15*Math.max(0,(q.labor||1)-1))
 }
 return {units,land,ease}
}
export function balance(w,g,b){
 const active=g.project&&w.river.works[w.river.pendingWorks?.[g.project]]
 const j=active?.g===g.id&&!active.paid&&active.home===g.p?active:null
 const floor={stock:Math.max(g.need,g.statute?.reserve||0),wood:Math.max(1,j?.wood||0),stone:Math.max(1,j?.stone||0)}
 const target={stock:floor.stock+Math.max(2,Math.ceil(g.need*.45)),wood:Math.max(4,floor.wood),stone:Math.max(3,floor.stone)}
 const {units,land,ease}=output(w,g),free={},gap={},price={}
 for(const k of items){
  free[k]=Math.max(0,(b[k]||0)-floor[k])
  gap[k]=Math.max(0,target[k]-(b[k]||0))
  // Each party sets its own reservation prices. Common local products
  // are easier to replace. The coefficients value goods; they give none.
  price[k]=(k==='stone'?1.23:1)*(1+.72*gap[k]/target[k])/
   (1+.06*Math.min(6,free[k])+.04*Math.min(6,ease[k]))
 }
 return {floor,target,units,land,ease,free,gap,price,work:j?.kind||''}
}
function reliance(w,g,k){
 const sources={}
 let total=0,loads=0
 for(const x of g.tradeBook?.invoices||[])if(w.t-x.t<=192&&x.k===k){
  total+=x.n;loads++
  sources[x.partner]=(sources[x.partner]||0)+x.n
 }
 const [id,n]=Object.entries(sources).sort((a,b)=>b[1]-a[1])[0]||[0,0]
 return {k,id:+id,n,total,loads}
}

// Only a host actually receiving a visitor may publish this figure. The
// visitor can carry it home, never refresh it at a distance or reserve it.
function saleable(w,t,b,q,k){
 let free=q.free[k]
 if(k==='stock'){
  if(t.low>=2)free=Math.max(0,free-t.low)
  free=authorized(w,t,b.stock,free)
 }
 return free
}

// A barter offer is still subject to the same vote, recruitment, store
// counter, pathfinding, survival and transport checks as any other party.
export function consignmentOffer(w,g,b,id,seen,r,offer){
 if(!regionalTrade(w)||w.river.schema<45||r.war||r.hate>=35||!seen||seen.p===g.p||w.t-seen.t>240||id===g.id)return
 brokerBids(w,g,b,balance(w,g,b),id,seen,r,offer,true)
}
export function bargain(w,g,b,id,seen,r,offer){
 if(!regionalTrade(w)||r.war||r.hate>=50||!seen||seen.p===g.p||w.t-seen.t>240||id===g.id)return
 const q=balance(w,g,b),short=b.stock<q.floor.stock||g.low>=2
 const age=w.t-seen.t,far=dist(g.p,seen.p)>=16
 const order=g.tradeBook?.visits?.findLast(x=>x.id===id&&x.p===seen.p&&w.t-x.t<=96)
 const posted=postedMarket(w)
 if(w.river.schema>=34)brokerBids(w,g,b,q,id,seen,r,offer)
 if(exchanges(w))exchangeOffers(w,g,b,q,id,seen,r,offer)
 const sheet=posted&&g.tradeBook?.notices?.findLast(v=>v.id===id&&v.p===seen.p&&v.t>=seen.t&&w.t-v.t<=96)
 for(const want of items){
  if(!q.gap[want]||short&&want!=='stock'||seen[want]===0&&age<=24)continue
  const need=q.gap[want]
  const dependency=reliance(w,g,want)
  for(const payment of items){
   if(payment===want||!q.free[payment]||payment==='stock'&&short)continue
   const enquiry=order?.want===payment&&order.give===want?order:null
   const promise=g.tradeBook?.quotes?.findLast(v=>v.id===id&&v.p===seen.p&&v.expires>=w.t&&
    v.payment===payment&&v.want===want)
   const reported=enquiry&&enquiry.t>seen.t?enquiry.qty:seen[want]
   const notice=sheet&&(!enquiry||enquiry.t<=sheet.t)?sheet:null
   const thin=notice?notice.left[want]===0:reported==null||reported<=1
   const expect=notice?Math.max(1,Math.min(5,notice.left[want])):
    reported==null&&posted&&short?2:thin?1:Math.min(5,Math.max(1,reported-1))
   const lot=Math.min(5,q.free[payment],Math.max(1,need),expect)
   const stale=reported==null||age>30
   const known=seen[payment]
   const complement=known==null?0:Math.max(-4,Math.min(4,(b[payment]||0)-known))
   const urgent=short&&want==='stock'
   const pledged=q.floor[payment]
   const marginal=q.free[payment]-lot
   const flags={stale,far,urgent,thin,alone:dependency.loads>=2&&dependency.id===id&&dependency.n*4>=dependency.total*3,
    last:marginal===0,plenty:q.units[payment]>=3,rich:known!=null&&known>=b[payment]}
   const premium=Math.min(6,q.ease[payment])-Math.min(3,q.ease[want])
   const score=(urgent?58:34)+Math.min(10,2*need)+Math.min(8,expect)+complement+premium+
    Math.min(5,marginal)+(r.ally?3:0)+(enquiry?10:0)+(promise?6:0)-(stale?5:0)-(thin?3:0)
   const terms={lot,need,age,flags,reported:reported??null,pledged,free:q.free[payment],yield:q.units[payment],
    land:q.land[payment]||'',work:q.work,initial:stock(b),value:q.price[want],cost:q.price[payment]}
   if(notice)terms.bulletin={m:notice.m,t:notice.t,n:notice.left[want]}
   const supply=terms.land?'。附近采得 '+terms.yield+' '+goods[payment]+'，最近一次在'+terms.land:''
   if(enquiry)terms.contact=enquiry.m
   if(posted&&enquiry)terms.contactTime=enquiry.t
   if(promise)terms.promise={...promise}
   const why='主仓短 '+need+' '+goods[want]+'，留 '+pledged+' '+goods[payment]+'，拟拿 '+lot+' '+goods[payment]+' 交换'+supply
   const pledge=promise?'。带上 #'+promise.m+' 的换货凭据':enquiry?'。回应来访商队 #'+enquiry.m+' 的求货':''
   const sign=notice?'。第 '+notice.t+' 时对方说可出让 '+notice.left[want]+' '+goods[want]:''
   const offerScore=exchanges(w)?creditOffer(w,g,id,want,terms,score):score
   const credit=terms.credit?'。按回执改为'+terms.credit.act:''
   offer(want==='stock'?'换粮':'易物',offerScore,why+pledge+sign+credit,
    {payment,want,convoy:true,terms})
  }
 }
}


// The learned program is an ordered list of predicates, not simulation code.
// Each clause has an action, its source mission and a finite lifetime.
// Recent successful counterexamples block unsafe generalization.
const predicates={stale:'消息过时',far:'路远',thin:'余货不明',last:'将用尽余料',alone:'进货集中',rich:'对方也有余料',urgent:'本地缺粮'}
const tactics={
 '探价':'先带一份试换',
 '候市':'对方报过无余货，等新消息再去',
 '待讯':'先等新的余货消息',
 '拆单':'按对方实能交付的份数付货，余货带回',
 '转单':'上次承诺未兑现，先向别家求货',
 '留仓':'多留两份自用',
 '绕开':'先找别家，缺粮时仍可小试',
 '合车':'路远费工，满两份再去',
 '分头采购':'同种货不再只靠一家',
 '续做':'如期送达，优先再来'
}
const applies=(rule,x)=>Object.entries(rule.when).every(([key,value])=>(key in x.flags?x.flags[key]:x[key])===value)
const scopeText=(w,when)=>Object.entries(when).map(([k,v])=>k==='id'?label(w,v):
 k==='payment'?'付'+goods[v]:k==='want'?'求'+goods[v]:predicates[k]).join('、')
function infer(book,s){
 const {id,want,payment,flags,act}=s
 if(act==='留仓')return {payment}
 if(['待讯','拆单','转单','候市'].includes(act))return {id,want}
 if(act==='分头采购')return {id,want,alone:true}
 if(act==='续做')return {id,want}
 const choices=[{id,want},{id,payment},{id}]
 for(const k of ['stale','thin','last','far','rich','urgent'])if(flags[k]){
  choices.push({id,[k]:true},{want,[k]:true})
 }
 let best=choices[0],score=-Infinity
 for(const when of choices){
  let support=0,miss=0
  for(const x of book.outcomes)if(s.t-x.t<=240&&applies({when},x)){
   if(x.act===act)support++
   else if(x.ok)miss++
  }
  // At least two matching examples before using a rule on new partners.
  if(!when.id&&support<2)continue
  const gain=2*support-3*miss-(when.id?0:.1)-Math.abs(Object.keys(when).length-2)*.2
  if(gain>score){score=gain;best=when}
 }
 return best
}
function revise(w,g,s){
 const b=local(g),x=ledger(w)
 keep(b.outcomes??=[],s,12)
 const {act,m,reason,t}=s
 const prior=b.rules.filter(r=>r.until>w.t)
 if(!act)return
 const when=infer(b,s)
 const old=prior.find(r=>r.act===act&&JSON.stringify(r.when)===JSON.stringify(when))
 if(old&&act!=='候市'){old.until=t+old.life;return}
 const life=act==='绕开'?96:act==='续做'?144:act==='待讯'?48:act==='候市'?72:192
 const rule={act,when,m,life,until:t+life}
 if(act==='探价'||act==='待讯'||act==='候市')rule.stock=s.saw??0
 if(act==='候市')rule.asked=s.asked
 // A return can rehabilitate this partner. Keep proven advice about stock
 // and dependency separate from trust in the delivery route itself.
 const retained=prior.filter(r=>!(applies(r,s)&&(
  s.ok&&['探价','绕开','转单','待讯','候市'].includes(r.act)||
  act==='续做'&&r.act==='合车'||
  (act==='待讯'||act==='候市')&&r.act==='探价'||
  act!=='续做'&&r.act==='续做'||r.act===act)))
 const v=++b.edition
 b.rules=[rule,...retained].slice(0,8)
 const note=scopeText(w,when)+'时，'+tactics[act]
 const edit={g:g.id,p:g.p,m,t,v,act,note,reason,replaced:prior.filter(r=>!b.rules.includes(r)).map(r=>r.act)}
 x.revisions++;keep(x.edits,edit)
 log(w,g.name+'商议第 '+v+' 版换货办法。'+reason+'。'+note+'。',0,'commerce',g.p).detail={g:g.id,revision:v,m}
}

function instruction(w,g,o){
 const h=o.terms
 const current={id:o.t.id,want:o.want,payment:o.payment,flags:h.flags}
 const used=[]
 let hold=false,lot=h.lot,bonus=0
 for(const r of g.tradeBook?.rules||[]){
  if(w.t>=r.until||!applies(r,current)||used.some(u=>u.act===r.act))continue
  if((r.act==='探价'||r.act==='待讯')&&
    (h.contact||w.t-h.age>r.until-r.life&&h.reported>r.stock+1))continue
  if(r.act==='候市'&&(h.contactTime>r.asked||h.promise?.t>r.asked||h.bulletin?.n>0||
    w.t-h.age>r.asked&&h.reported>r.stock))continue
  used.push(r)
  if(r.act==='探价'){lot=1;bonus-=12}
  if(r.act==='转单'){lot=1;bonus-=16}
  if(r.act==='待讯'||r.act==='候市')hold=true
  if(r.act==='绕开'){if(h.flags.urgent){lot=1;bonus-=19}else hold=true}
  if(r.act==='留仓')lot=Math.min(lot,h.free-2)
  if(r.act==='合车'&&lot<2&&!h.flags.urgent)hold=true
  if(r.act==='分头采购')bonus-=10
  if(r.act==='续做')bonus+=5
 }
 const cause=used.map(r=>({act:r.act,m:r.m}))
 return {hold:hold||lot<1,lot,bonus,cause}
}
const best=xs=>xs.reduce((a,b)=>!a||b.score>a.score?b:a,null)
const plan=(o,n=o?.terms?.lot)=>o?.terms?{to:o.t.id,payment:o.payment,want:o.want,n}:null
const textPlan=(w,p)=>p?'往'+label(w,p.to)+'运 '+p.n+' '+goods[p.payment]+' 换'+goods[p.want]:'暂缓换货'
export function reviewOffers(w,g,options){
 reviewTerms(w,g,options)
 if(w.river?.schema>=45&&regionalTrade(w))reconsider(w,g,options)
 if(w.river?.schema>=61&&regionalTrade(w))comparePurchases(w,g,options)
}
function reviewTerms(w,g,options){
 if(w.river?.schema>=34&&g.tradeBook?.customs)auditOrders(w,g)
 if(!regionalTrade(w)||!options.some(o=>o.terms))return
 const first=best(options),before=plan(first)
 let cause=[]
 for(let i=options.length-1;i>=0;i--){
  const o=options[i]
  if(!o.terms)continue
  const a=instruction(w,g,o)
  if(first===o)cause=a.cause
  if(a.hold){options.splice(i,1);continue}
  o.terms.lot=a.lot
  // A single volunteer can carry two units. Team orders may still require
  // a companion, or a scout who takes no cargo at all.
  if(postedMarket(w)&&a.lot<=2)o.terms.hand=true
  o.terms.used=a.cause
  o.terms.edition=g.tradeBook?.edition||0
  o.score+=a.bonus
  if(a.cause.length)o.reason+='。按本地约定'+a.cause.map(x=>'「'+x.act+'」').join('')+'，限带 '+a.lot+' 份'
 }
 const selected=best(options),after=plan(selected)
 if(JSON.stringify(before)===JSON.stringify(after))return
 const evidence=[...cause,...(selected?.terms?.used||[])]
 const proof=[...new Set(evidence.map(r=>r.m))]
 const k=g.tradeBook?.lastDecision
 const decision={p:g.p,t:w.t,g:g.id,v:g.tradeBook?.edition||0,proof,
  reason:[...new Set(evidence.map(r=>tactics[r.act]))].join('，'),
  before:textPlan(w,before),after:textPlan(w,after)}
 // A repeated six-hourly postponement with unchanged facts is one decision.
 if(k&&k.t>w.t-24&&k.before===decision.before&&k.after===decision.after&&k.v===decision.v)return
 local(g).lastDecision=decision
 const x=ledger(w)
 x.changed++;keep(x.decisions,decision,20)
 if(selected?.terms)selected.terms.changed=decision
 log(w,g.name+'重新议价。原议'+decision.before+'，改为'+decision.after+'。',0,'commerce',g.p).detail={decision:true,...decision}
}


// Settlement hooks only bound a consignment; society.moveCargo is the sole
// transfer. The customer cannot reserve a neighbour's warehouse in advance.
export function marketLoad(w,m,b,limit){
 if(!regionalTrade(w)||!m.terms)return limit
 if(w.river.schema>=45&&m.terms.sent)return 0
 if(w.river.schema>=77&&m.terms.depot&&branchDepot(w,w.civic.groups[m.from],m)!==b)return 0
 const g=w.civic.groups[m.from],q=balance(w,g,b),h=m.terms
 const reserve=h.used?.some(x=>x.act==='留仓')?2:0
 let qty=Math.max(0,Math.min(limit,h.lot,q.free[m.payment]-reserve))
 if(h.forward&&exchanges(w)&&!forwardLoad(w,g,m,q,qty)){
  h.declined='原计划的双边余货、运力或需求已经改变，暂不进货';return 0
 }
 if(w.river.schema>=34&&qty&&!h.routed&&!h.depot&&g.tradeBook?.customs)shareLoad(w,g,m,qty)
 if(h.routed&&w.river.schema>=34&&qty){
  qty=permitLot(w,g,m,qty)
  if(!qty){h.declined='求货单已过期、改由他人承接或地址有变，未再领货';return 0}
 }
 if(!qty){
  h.declined='装货时已无可拨余料，保留本地所需'
  if(w.river.schema>=77)refuseOwnSignature(w,g,m,b,q,limit,reserve)
  return 0
 }
 h.sent=qty;h.start=stock(b);h.path=[rally(m)]
 if(h.switched)confirmTerminal(w,g,m,q,qty)
 if(w.river.schema>=61)markDeparture(w,g,m)
 const book=local(g)
 if(w.river.schema>=34)packCards(w,g,m,{...q.free,stock:saleable(w,g,b,q,'stock')})
 if(exchanges(w)){
  h.post=counterStamp(w,display(w,g,b,q),rally(m))
  if(h.depot)h.cards[0].p=rally(m)
  h.post.spare=h.cards[0].left
  rememberQuote(w,g,m)
  if(w.river.schema>=45)markPrice(w,g,m,q.price.stock)
 }
 if(h.promise){
  carryQuote(w,m,book)
  book.quotes=book.quotes.filter(v=>v.m!==h.promise.m)
 }
 book.open.push({m:m.id,id:m.to,want:m.want,payment:m.payment,qty,flags:h.flags,since:m.since,home:m.home})
 ledger(w).sent++
 return qty
}
export function marketHour(w,m,crew){
 if(!regionalTrade(w)||!m.terms||m.terms.hour===w.t)return
 const h=m.terms
 h.hour=w.t
 h.hours=(h.hours||0)+crew.length
 h.wait=(h.wait||0)+crew.filter(a=>a.lastTransit?.t===w.t&&a.lastTransit.result==='排队').length
 if(!h.path)return
 h.rations??=m.rations||0
 const lead=crew.find(a=>a.id===m.lead)
 if(w.river.schema>=61)observeRoute(w,m,lead)
 if(lead&&h.path.at(-1)!==lead.p)h.path.push(lead.p)
}
export function marketDeal(w,m,b,t,cap,r,rep){
 if(!regionalTrade(w)||!m.terms)return 0
 const h=m.terms,give=m.payment,want=m.want,qty=m.cargo[give]
 if(w.river.schema>=77&&h.counterSerial!=null&&b.counterSerial!==h.counterSerial)return decline('原来的柜台已经换仓，旧价单不再有效')
 if(r.war||r.hate>65||w.river.control?.[m.p]?.captured)return decline('仓前发生争执，原货带回')
 // A visitor shows what is on the cart and states a need. This is a lead
 // for the host's next vote, not a standing order or a remote stock feed.
 keep(local(t).visits??=[],{t:w.t,m:m.id,id:m.from,p:rally(m),give,want,qty},12)
 if(w.river.schema>=34)hearCards(w,t,m,r)
 // A standing offer travels with the customer and has one presentation.
 // Verify the seller's counterpart too. Neither copy earmarks any goods.
 const token=h.promise
 const issued=token&&t.tradeBook.issued?.find(x=>x.m===token.m&&x.buyer===m.from&&x.p===m.p&&
  x.payment===give&&x.want===want)
 if(issued){
  h.promiseState=issued.expires>=w.t?'出示':'过期'
  t.tradeBook.issued=t.tradeBook.issued.filter(x=>x!==issued)
 }
 function decline(why){
  h.declined=why
  return 0
 }
 const q=balance(w,t,b)
 if(exchanges(w)){
  deliveredSheet(w,t,h.post,m,'来客')
  h.visited=counterStamp(w,display(w,t,b,q),m.p)
 }
 const free=saleable(w,t,b,q,want)
 if(postedMarket(w)){
  const left=stock({})
  for(const k of items)left[k]=k===want?free:saleable(w,t,b,q,k)
  h.notice={m:m.id,id:t.id,p:m.p,t:w.t,left}
 }
 if(!free){
  if(w.river.schema>=34)leaveOrder(w,t,m,q)
  if(h.promiseState==='出示')h.promiseState='失约'
  return decline('仓里只够当地用度，未获准出货')
 }
 // Host and envoy have different opportunity costs. The former quotes
 // against today's stock; the latter takes a minimum from the home brief.
 const ratio=q.price[give]/q.price[want]
 const minimum=paid=>Math.max(1,Math.ceil(paid*h.cost/h.value*(h.flags.urgent?.48:.76)))
 const promised=h.promiseState==='出示'
 const ordinary=paid=>Math.min(cap-(qty-paid),free,Math.max(promised?1:0,Math.floor(paid*ratio+.35)),paid+1)
 const offer=paid=>exchanges(w)?honour(w,t,m,paid,ordinary(paid),free,cap-(qty-paid),ratio):ordinary(paid)
 h.quote={asked:minimum(qty),quoted:offer(qty)}
 // Permission to split the lot is acquired from unfavourable exchanges.
 // Unspent goods occupy real capacity and are lost with the cart in a flood.
 const split=promised||h.used?.some(x=>x.act==='拆单')
 let deal
 for(let paid=qty;paid>=(split?1:qty);paid--){
  const n=offer(paid)
  if(n>=minimum(paid)&&(!deal||n>=deal.n))deal={t:w.t,n,paid}
 }
 if(!deal){
  if(promised)h.promiseState='未谈拢'
  return decline('对方愿付 '+h.quote.quoted+' '+goods[want]+'，低于出发时议定的 '+h.quote.asked+' 份底价')
 }
 if(promised)h.promiseState='兑现'
 h.barter=deal
 if(exchanges(w)&&deal.n>ordinary(deal.paid))h.preferred=true
 if(h.notice)h.notice.left[want]-=deal.n
 if(exchanges(w)&&h.visited)h.visited.spare[want]=Math.min(3,Math.max(0,free-deal.n))
 // The next visit may exchange one pair at the known rate. A promise
 // never overrides local reserves, public works or grain authorization.
 if(free>deal.n&&ratio>=1&&r.hate<30)
  h.nextQuote={id:t.id,buyer:m.from,m:m.id,p:m.p,t:w.t,payment:give,want,expires:w.t+120}
 witnessQuote(w,m,rep,r)
 redeemQuote(w,m,issued)
 return deal.n
}
export function marketReceipt(w,to,m,material,qty){
 if(!regionalTrade(w)||!m.terms||qty<=0)return
 const home=to.id===m.from
 const partner=home?m.to:m.from
 const h=m.terms
 if(home)h.received=qty
 else{
  h.unloaded=qty
  if(h.nextQuote)keep(local(to).issued??=[],{...h.nextQuote},12)
  if(w.river.schema>=34&&to.tradeBook?.customs)collectHere(w,to,m,material,qty)
 }
 keep(local(to).invoices,{t:w.t,m:m.id,partner,k:material,n:qty,paid:home?m.payment:m.want,
  cost:home?h.unloaded:h.barter?.n||0,p:home?m.home:m.p},32)
}
function report(w,g,m,h){
 const localBook=local(g)
 const open=localBook.open.find(x=>x.m===m.id)
 if(!open)return
 localBook.open=localBook.open.filter(x=>x!==open)
 const b=w.build[m.home]
 const short=b[m.payment]<h.pledged
 const load=h.received||0
 if(h.routed&&w.river.schema>=34)returnedLot(w,g,m,h)
 if(exchanges(w)){
  settleQuote(w,g,m,h)
  if(w.river.schema>=45)settlePrice(w,g,m,h)
  deliveredSheet(w,g,h.visited,m,'回报')
 }
 const stress=reliance(w,g,m.want)
 if(h.notice&&w.t-h.notice.t<=96)keep(localBook.notices??=[],{...h.notice,left:{...h.notice.left}},12)
 if(h.nextQuote&&w.t<=h.nextQuote.expires)
  keep(localBook.quotes??=[],{...h.nextQuote,...(jointSupply(w)?{returned:w.t}:{})},12)
 if(h.promiseState)keep(localBook.promises??=[],{t:w.t,m:m.id,id:m.to,source:h.promise.m,
  result:h.promiseState},12)
 let act,reason
 if(m.shipwreck){
  act='绕开';reason='队伍亲自报告渡口失货'
 }else if(h.promiseState==='失约'){
  act='转单';reason='按 #'+h.promise.m+' 的凭据如期到场，对方已无权动用余货'
 }else if(!load&&h.notice&&h.notice.left[m.want]===0){
  act='候市';reason='第 '+h.notice.t+' 时在仓前问过，获准出让的'+goods[m.want]+'一份也没有'
 }else if(!load){
  const recent=localBook.outcomes?.findLast(x=>x.id===m.to&&x.want===m.want&&w.t-x.t<=192)
  act=h.quote?.quoted>0?'拆单':recent&&!recent.ok?'待讯':'探价'
  reason=h.declined||m.lastReport||'此行空手返回'
  if(h.declined){
   const r=w.civic.pairs[[m.from,m.to].sort((a,b)=>a-b).join('-')]
   if(r)r.refused=w.t
  }
 }else if(h.unloaded>load&&h.sent>1&&!h.used?.some(x=>x.act==='拆单')){
  act='拆单';reason='交出 '+h.unloaded+' '+goods[m.payment]+' 只换回 '+load+' '+goods[m.want]
 }else if(short){
  act='留仓';reason='送走 '+h.unloaded+' '+goods[m.payment]+'，返仓仅剩 '+b[m.payment]+'，低于原留额 '+h.pledged
 }else if(stress.loads>=2&&stress.n*4>=stress.total*3&&stress.id===m.to&&!h.flags.alone){
  act='分头采购';reason='近期实收 '+stress.total+' '+goods[m.want]+'，其中 '+stress.n+' 份来自同一家'
 }else if(h.hours>load*24){
  act='合车';reason='带回 '+load+' '+goods[m.want]+'，占用 '+h.hours+' 人时'
 }else{
  act='续做';reason='实收 '+load+' '+goods[m.want]+'，占用 '+h.hours+' 人时'
 }
 const outcome={...open,t:w.t,act,reason,ok:load>0,saw:m.visit?.[m.want]}
 if(act==='候市')outcome.asked=h.notice.t
 revise(w,g,outcome)
 return act
}
// The observer can see an accident, but a distant sender must wait until
// the promised return deadline. No inferred cause, contents or death count.
export function overdue(w,g){
 if(w.river?.schema>=61&&g.merchant)inspectPurchases(w,g)
 if(!regionalTrade(w)||!g.tradeBook?.open?.length)return
 const b=g.tradeBook
 for(const x of b.open)if(w.t>x.since+120){
  if(w.river.schema>=34)lateLot(w,g,x.m)
  revise(w,g,{...x,t:w.t,act:'绕开',reason:postedMarket(w)?'议定委托后超过 120 时未见回执，原因不明':'发货后超过 120 时未见回执，原因不明',ok:false})
 }
 b.open=b.open.filter(x=>w.t<=x.since+120)
}
export function marketClose(w,m){
 const h=m.terms
 if(!regionalTrade(w)||!h||h.closed)return
 h.closed=true
 const g=w.civic.groups[m.from],x=ledger(w)
 const arrived=m.arrivedHome!=null
 const got=h.received||0,returned=arrived?m.cargo[m.payment]||0:0
 const lost=!!h.sent&&!got&&!returned
 const status=!h.sent?'未发车':got?'入仓':returned?'退货':arrived?'空车归来':'未归'
 x.hours+=h.hours||0
 if(!h.sent)x.cancelled++
 else if(got)x.returned++
 else{x.failed++;if(lost)x.lost++}
 const act=h.sent&&arrived?report(w,g,m,h):null
 const row={m:m.id,from:m.from,to:m.to,home:m.home,p:m.p,t:w.t,since:m.since,lead:m.lead,
  payment:m.payment,want:m.want,sent:h.sent||0,got,returned,status,act,reason:m.reason,
  report:h.declined||m.lastReport||'',hours:h.hours||0,wait:h.wait||0,rations:(h.rations||0)-(arrived?m.rations||0:0),
  start:h.start||h.initial,finish:arrived?stock(w.build[m.home]):null,
  path:h.path||[],unloaded:h.unloaded||0,barter:h.barter,quote:h.quote,v:h.edition||0,
  promise:h.promise?.m,promiseState:h.promiseState,nextQuote:h.nextQuote}
 if(postedMarket(w)){
  if(arrived&&h.notice)row.notice=h.notice
  if(h.bulletin)row.bulletin=h.bulletin
  if(h.hand)row.hand=true
 }
 if(w.river.schema>=61)receiptReturned(w,g,m,row)
 if(w.river.schema>=77)returnedCart(w,g,m,row)
 keep(x.rows,row,32)
}


// Observer-only data. Do not run a vote, book a sale or rewrite a plan when
// opening this tab on a live or historical frame.
export function marketView(w){
 if(!regionalTrade(w)||!w.civic)return null
 const x=w.river.markets
 const receipts=(x?.rows||[]).slice(-12).reverse()
 const active=w.civic.parties.filter(m=>m.terms&&!m.done).map(m=>{
  const h=m.terms
  return {m:m.id,from:m.from,to:m.to,p:m.p,home:m.home,lead:m.lead,here:w.people[m.lead-1]?.p??m.home,
   since:m.since,stage:m.stage,payment:m.payment,want:m.want,sent:h.sent||0,unloaded:h.unloaded||0,
   hours:h.hours||0,path:h.path||[],cargo:stock(m.cargo),reason:m.reason}
 })
 const places=[]
 for(const g of Object.values(w.civic.groups)){
  const b=w.build[g.p]
  if(g.extinct||b?.kind!=='store'||b.clan!==g.id||w.river.control?.[g.p]?.captured)continue
  const q=balance(w,g,b)
  const imports=items.map(k=>reliance(w,g,k)).filter(v=>v.total>0)
  const trades=(g.tradeBook?.invoices||[]).filter(y=>w.t-y.t<=192)
  const out=stock({}),received=stock({})
  for(const y of trades){out[y.paid]+=y.cost;received[y.k]+=y.n}
  const notices=(g.tradeBook?.notices||[]).filter(v=>w.t-v.t<=96&&g.known?.[v.id]?.p===v.p&&g.known[v.id].t<=v.t)
  places.push({id:g.id,p:g.p,name:g.name,stock:stock(b),floor:q.floor,gap:q.gap,units:q.units,land:q.land,
   site:marketSite(w,g,receipts),
   ...(w.river.schema>=77?terminalView(w,g):{}),
   ...(w.river.schema>=61?merchantAccount(w,g):{}),
   ...(notices.length?{notices}:{}),
   imports,out,received,work:q.work,edition:g.tradeBook?.edition||0,open:g.tradeBook?.open?.length||0,
   promises:g.tradeBook?.promises||[],quotes:(g.tradeBook?.quotes||[]).filter(q=>q.expires>=w.t),
   methods:(g.tradeBook?.rules||[]).filter(r=>r.until>w.t).map(r=>({m:r.m,until:r.until,
    note:scopeText(w,r.when)+'时，'+tactics[r.act]}))})
 }
 const tail=(k,n)=>(x?.[k]||[]).slice(-n).reverse()
 return structuredClone({sent:x?.sent||0,returned:x?.returned||0,failed:x?.failed||0,lost:x?.lost||0,
  ...(w.river.schema>=34?{customs:customsView(w)}:{}),
  ...(exchanges(w)?{exchange:entrepotView(w)}:{}),
  cancelled:x?.cancelled||0,hours:x?.hours||0,revisions:x?.revisions||0,changed:x?.changed||0,
  places,active:active.slice(-12),rows:receipts,edits:tail('edits',8),decisions:tail('decisions',8)})
}
