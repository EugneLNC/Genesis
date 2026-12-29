import {record} from './ages.mjs'
import {ring} from './expedition.mjs'
import {log} from './rules.mjs'
import {regionalTrade,bargain,marketReceipt} from './markets.mjs'
import {jointSupply,paidTrade,performed} from './attainment.mjs'
const contested=w=>w.river&&w.river.play!=='sandbox'
const kind={stock:'粮',wood:'木',stone:'石'}
const name=(w,id)=>w.civic.groups[id]?.name||'旧聚落'
const abundant=(b,k,g)=>k==='stock'?b.stock-g.need-2:(b[k]||0)-2
export function marketOffer(w,g,b,t,seen,r,offer){
 if(regionalTrade(w))return bargain(w,g,b,t.id,seen,r,offer)
 if(!contested(w)||r.hate>=35||r.war||g.scarcity>=10||r.refused>w.t-30)return
 const local=g.goal?.name
 if(!g.market&&!['外交','经济','文化'].includes(local)&&!r.trade)return
 // Both parties consume what the terrain around them supplies. The destination
 // is assessed using the most recent witness, never its live warehouse.
 const items=['stone','wood','stock']
 let best
 for(const payment of items){
  const free=abundant(b,payment,g)
  if(free<2)continue
  for(const want of items){
   if(want===payment||seen[want]!=null&&seen[want]<2)continue
   const demand=want==='stock'?g.need*2:5
   const gain=Math.min(demand,seen[want]??2)-Math.min(demand,b[want]||0)
   if(gain<1&&r.trade===0&&local!=='经济'&&local!=='外交')continue
   const score=38+Math.min(9,free)+Math.min(9,gain)+(r.ally?5:0)
   if(!best||score>best.score)best={score,payment,want}
  }
 }
 if(!best)return
 const {score,payment,want}=best
 offer(want==='stock'?'换粮':'易物',score,'用本地富余的'+kind[payment]+'换取邻居的'+kind[want]+(r.trade?'，沿用上次交货的商路':''),{payment,want,convoy:true})
}
export function cargoCapacity(w,m,crew){
 if(!contested(w)||!m.convoy)return 0
 return Math.min(7,crew.reduce((n,a)=>n+2+(a.gear?.uses>0?1:0),0)+(m.team?.orders.includes('轻装')?0:1))
}
export function arrivals(w,to,from,m,material,qty,person){
 if(!contested(w)||!to||!from||!qty||to.id===from.id)return
 if(m.terms&&regionalTrade(w)&&to.id===m.from&&material===m.payment)return
 if(m.receipts?.[to.id])return
 const endpoint=m.from===to.id?m.home:m.p
 const evidence={from:from.id,by:person.id,material,origin:m.since,home:m.home,p:endpoint,qty}
 if(!record(w,to.id,'到货',m.id,qty,evidence))return
 ;(m.receipts??={})[to.id]=w.t||-1
 if(m.terms)marketReceipt(w,to,m,material,qty)
 paidTrade(w,to,m,material,qty)
 const routes=w.river.trails??=[]
 const last=routes.findLast(x=>x.to===from.id&&x.from!==to.id&&x.t>=w.t-144&&x.t<=m.since)
 const track=(m.track||[]).slice()
 if(track.length&&track.at(-1)!==endpoint)track.push(endpoint)
 m.track=[endpoint]
 const row=ring(routes,{...evidence,track,t:w.t,to:to.id,m:m.id,via:last?[last.from,from.id,to.id]:[from.id,to.id]},56)
 if(last){
  const msg=row.via.map(id=>name(w,id)).join('、')+'的两段商路接通，'+name(w,to.id)+'实收 '+qty+' '+kind[material]+'。'
  log(w,msg,person.id,'commerce',to.p).detail={...row,prior:last.m}
 }
}
// A successful treaty is counted once after real execution. A separate envoy
// announcing an alliance does not by itself constitute a kept promise.
export function fulfil(w,to,partner,m,reason){
 if(!contested(w)||!partner||!to||partner.id===to.id)return
 if(to.nation&&to.nation===partner.nation)return
 if(jointSupply(w))return performed(w,to,partner,m,reason,record)
 record(w,to.id,'伙伴',partner.id,1,{mission:m.id,reason})
 record(w,to.id,'守约',m.id,1,{to:partner.id,reason})
}
