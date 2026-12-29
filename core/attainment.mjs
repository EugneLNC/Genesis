import {depotMovement,auditFreight,confirmMarket,freightEnabled} from './merchant.mjs'
import {pickupView} from './pickup.mjs'
// A tool can still be productive in another age. Its owner cannot learn
// the same craft for the first time twice, even after changing settlements.
export const freshTeaching=w=>w.river?.schema>=56&&w.river.play!=='sandbox'
export const jointSupply=w=>w.river?.schema>=57&&w.river.play!=='sandbox'
const note=(a,x,n=8)=>{a.push(x);if(a.length>n)a.shift()}
function certified(w,g,kind,id,teacher){
 const a=w.people[id-1]
 if(!a||a.id!==id||a.dead||a.tribe!==g)return
 if(kind==='石作'){
  const u=a.tool
  if(!u||!u.serial||u.maker!==id||u.life!==a.life||!u.wear||(u.teacher||0)!==teacher)return
  // The parent implement was seen, rather than reverse engineered from a relic.
  const shown=u.source!=='研究遗物'&&u.from&&u.from!==u.serial
  return {serial:u.serial,design:u.id,life:a.life,parent:u.from||0,taught:!!shown}
 }
 if(kind==='铜作'){
  const s=a.smith,m=s?.origin
  if(!s||!m?.ok||!s.uses||s.life!==a.life||m.id!==id||m.life!==a.life||
   s.last?.t!==w.t||s.last.from!==m.t||(m.teacher||0)!==teacher)return
  return {heat:m.t,life:a.life,stove:m.stove,taught:!!m.seen}
 }
}
// Only called from produce/reinforce after a successful physical operation.
// Recognition is per person across the world. The award still counts distinct
// apprentices within each settlement and age, never two tools from one pupil.
export function attestPractice(w,g,kind,id,teacher,record){
 const cert=certified(w,g,kind,id,teacher)
 if(!cert)return
 const r=w.river,v=r.age,a=w.people[id-1],elder=w.people[teacher-1]
 const detail={kind,teacher,...cert}
 record(w,g,'手艺',id,1,detail)
 const book=v.civs[g]
 const observations=book.apprentices??={seen:{},reports:[]}
 const seen=observations.seen[id]??={}
 if(seen[kind])return
 seen[kind]=true
 const history=(r.firstProduction??={})[id]??={}
 const prior=history[kind]
 const passed=cert.taught&&teacher&&teacher!==id&&elder&&elder.generation<a.generation
 const debut=prior??(history[kind]={t:w.t,g,teacher,era:v.number,life:a.life})
 const accepted=!!(!prior&&passed&&record(w,g,'后继',id,1,{...detail,first:debut.t}))
 const why=accepted?'初次独立生产，承接长辈手艺':prior?'已会这门手艺':!passed?
  (teacher?'未证实跨代传授':'自行掌握，未由长辈传授'):'本期已凭另一门手艺列为后继'
 note(observations.reports,{t:w.t,id,kind,teacher,accepted,why,first:debut.t,from:debut.g,era:debut.era})
}

// Commerce attests large-volume trade separately. A small town may instead
// sustain different occupations for three terms, each with a paid exchange.
// Only successful civic deposits enter this ledger, never roles or estimates.
const materials=['stock','wood','stone']
function current(w,g){
 const age=w.river.age
 const start=age.start+Math.floor((w.t-age.start-1)/age.rules.term)*age.rules.term
 if(!g.workbook||g.workbook.start!==start)g.workbook={start,stock:[],wood:[],stone:[],paid:{}}
 return g.workbook
}
export function storeLabor(w,g,a,k,qty){
 if(!jointSupply(w)||!g||a.dead||a.tribe!==g.id||!materials.includes(k)||!(qty>0))return
 if(freightEnabled(w)&&k!=='stock'&&w.build?.[a.p]?.clan===g.id)depotMovement(w,w.build[a.p],k,qty,'地方交存',a.name)
 const list=current(w,g)[k]
 // Two distinct witnesses per material suffice to find different workers.
 if(list.length<2&&!list.some(v=>v.id===a.id))list.push({t:w.t,id:a.id,n:qty})
}
export function paidTrade(w,g,m,material,n){
 const h=m.terms
 if(freightEnabled(w))return confirmMarket(w,g,m,material,n)
 if(!jointSupply(w)||!h?.barter||h.covenant||n<=0||!m.receipts?.[g.id])return
 const home=m.from===g.id,other=home?m.to:m.from,paid=home?m.payment:m.want
 const cost=home?h.barter.paid:h.barter.n
 if(!materials.includes(paid)||!materials.includes(material)||paid===material||!(cost>0))return
 current(w,g).paid[paid]??={t:w.t,mission:m.id,other,material,received:n,paid,cost}
}
// Spend the receipt at the hour of observed use, not the hour of purchase.
// One physical lot may count toward joint supply for at most one term,
// including across an age boundary. Its separate units can all be used.
export function acceptUses(w,record){
 const queue=w.river.provisionReceipts
 if(!queue?.length)return
 for(const x of queue){
  const g=w.civic.groups[x.g],l=g?.freight?.lots?.[x.m]
  if(!l||x.t!==w.t||!x.ok||l.aid||l.promised||x.n<=0||l.eligible<(l.credited||0)+x.n)continue
  if(!record(w,g.id,'实用',x.serial,x.n,{...x,mission:x.m}))continue
  l.credited=(l.credited||0)+x.n
  if(!l.reviewed)current(w,g).paid[l.paid]??={t:l.t,mission:l.m,other:l.partner,material:l.material,
   received:l.n,paid:l.paid,cost:l.cost,used:x.n,useAt:x.t,use:x.kind,by:x.actor,site:x.site}
 }
 delete w.river.provisionReceipts
}
function pair(work){
 for(const k of ['wood','stone']){
  const invoice=work.paid[k]||work.paid.stock
  if(!invoice)continue
  for(const food of work.stock)for(const craftsman of work[k]){
   if(food.id===craftsman.id)continue
   return {...invoice,delivered:invoice.t,food,craftsman,resource:k}
  }
 }
}
export function closeSupply(w,g,stock,fed,record){
 if(!jointSupply(w))return
 const actual=freightEnabled(w)
 if(actual)auditFreight(w,g)
 const work=current(w,g),traded=Object.keys(work.paid).length
 const details=pair(work),ok=!!(fed&&details)
 const why=!fed?'没有守住口粮':!traded?(actual?'本期未见可计入的新货批用证':'未收到普通易货的实物'):!work.stock.length?'无人向公仓交粮':
  !details?'缺少另一位交木石的人，或供货与行当不符':'交粮、交木石、对外交割齐备'
 let row={end:w.t,start:work.start,stock,fed,ok,why,traded}
 if(ok){
  const {t,...evidence}=details
  const saved=record(w,g.id,'互市',w.t,1,{...evidence,stock,start:work.start})
  if(actual&&saved)g.freight.lots[evidence.mission].reviewed=w.t
  row={...row,...evidence}
 }
 note(g.storeReviews??=[],row,5)
}

// A price quote alone carries no diplomatic credit. Both the visitor and
// the local representative must agree in person. The countersigned copy
// returns with the old cargo, then has to travel out on a different trip.
function matching(a,b){
 return a&&b&&['id','buyer','m','p','t','expires','payment','want','envoy','host','home'].every(k=>a[k]===b[k])
}
export function witnessQuote(w,m,rep,relation){
 if(!jointSupply(w)||!m.terms.nextQuote||!rep||rep.dead||rep.tribe!==m.to||!m.lead||
   relation.war||relation.hate>=30||!m.support?.length)return
 const a=w.people[m.lead-1]
 if(!a||a.dead||a.tribe!==m.from||a.life!==m.life)return
 Object.assign(m.terms.nextQuote,{envoy:a.id,host:rep.id,home:m.home})
}
export function carryQuote(w,m,book){
 if(!jointSupply(w))return
 const h=m.terms,p=h.promise
 if(!p?.host||!p.envoy||p.home!==m.home||p.m===m.id||p.t>=m.since||p.expires<w.t||
   p.buyer!==m.from||p.id!==m.to||p.p!==m.p||p.want!==m.want||p.payment!==m.payment)return
 const copy=book.quotes?.find(v=>matching(p,v))
 if(copy&&copy.returned>=p.t&&copy.returned<=m.since)h.contractCopy={...copy}
}
export function redeemQuote(w,m,issued){
 if(!jointSupply(w))return
 const h=m.terms,c=h.contractCopy
 if(h.promiseState!=='兑现'||!matching(issued,c)||issued.expires<w.t)return
 h.covenant={source:c.m,envoy:c.envoy,host:c.host,signed:c.t,back:c.returned,
  exchanged:w.t,payment:c.payment,want:c.want,expires:c.expires}
}
function admissible(w,g,m,reason){
 const home=m.from===g.id
 if(m.payment){
  const c=m.terms?.covenant
  if(!c||!m.receipts?.[g.id]||m.terms.promiseState!=='兑现'||!m.terms.barter||
    c.source===m.id||c.back>m.since||c.exchanged>c.expires||c.exchanged>w.t||
    (home&&(!m.success||!m.arrivedHome)))return
  return {...c,reason:home?'持约换货归仓':'按约当面交货'}
 }
 if(!home||!m.success||!m.arrivedHome)return
 if((m.kind==='议约'||m.kind==='赈济')&&m.acknowledged?.qty>0&&m.acknowledged.to===m.to)
  return {qty:m.acknowledged.qty,exchanged:m.acknowledged.t,reason}
 if(m.kind==='驰援'&&m.guard&&w.t-m.guard>=24)return {guard:m.guard,reason}
 // A raid creates a debt, not a bilateral pledge. Paying that debt still
 // restores relations but does not grant a new international obligation.
}
// Only the end of a mission known locally can change the local book. A
// partner's signed handover survives even if the return trip is interrupted.
export function performed(w,g,partner,m,reason,record){
 if(m.honours?.[g.id]||!((g.id===m.from&&partner.id===m.to)||(g.id===m.to&&partner.id===m.from)))return
 const evidence=admissible(w,g,m,reason)
 if(!evidence)return
 ;(m.honours??={})[g.id]=w.t
 if(!record(w,g.id,'守约',m.id,1,{to:partner.id,...evidence}))return
 record(w,g.id,'伙伴',partner.id,1,{mission:m.id,reason:evidence.reason})
 const book=w.river.age.civs[g.id]
 const latest=book.examples.守约.at(-1)
 if(!book.commitment)book.commitment={first:latest}
 book.commitment.end=w.t
}
export function preferLocal(book,rules){
 const count=Object.keys(book?.book?.互市||{}).length
 return count&&Math.min(1,count/rules.care)>Math.min(1,Object.values((book.physical?book.book.实用:book.book.到货)||{}).reduce((n,v)=>n+v,0)/rules.wealth)
}
export function attainmentView(w,g,book){
 if(!freshTeaching(w))return {}
 const learn=book?.apprentices?.reports||[]
 if(!jointSupply(w))return {attainment:{learn}}
 const reviews=(g.storeReviews||[]).filter(x=>x.end>w.river.age.start)
 const volume=Object.values(book?.book?.到货||{}).reduce((n,v)=>n+v,0)
 const supplied=Object.keys(book?.book?.互市||{}).length
 const promises=book?.examples?.守约||[]
 if(freightEnabled(w))return {attainment:{learn,reviews,volume,supplied,promises:promises.slice(-4),...pickupView(w,g),
  used:Object.values(book?.book?.实用||{}).reduce((n,v)=>n+v,0),usage:(g.freight?.usage||[]).slice(-4)}}
 return {attainment:{learn,reviews,volume,supplied,promises:promises.slice(-4)}}
}
