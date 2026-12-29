// v45. A warehouse may put its own purchased goods on a second cart while
// an envoy is away. This module never moves an actor or credits a single unit.
// Council, recruitment, authorized loading, barter and return use the same
// settlement functions as all other shipments.
import {dist} from './web/land.js'

const names={stock:'粮',wood:'木',stone:'石'}
const assets=Object.keys(names)
const round=n=>Math.round(n*100)/100
const enabled=w=>w.river?.schema>=45&&w.river.play!=='sandbox'&&!w.fixedRoutines
const waiting=(w,g,o)=>o?.forward&&o.buy?.n&&o.saved>0&&!o.sell&&!o.closed&&o.home===g.p&&
 o.phase==='待发'&&o.expires>=w.t&&o.buy.end<w.t
const market=(t,g,id)=>{
 const x=g.tradeBook?.exchange?.quotes[id]
 if(!x||x.id!==id||x.p!==g.known[id]?.p||x.t>x.heard||x.heard>t||t-x.t>144)return
 return x
}
const normalCamp=(w,g)=>{
 const b=w.build[g.p]
 return b?.kind==='store'&&b.clan===g.id&&!w.river.control?.[g.p]?.captured&&
  g.low<2&&g.scarcity<6&&b.stock>=Math.max(g.need,g.statute?.reserve||0)+1
}

function absent(w,g){
 const missions=w.civic.parties.filter(m=>m.from===g.id&&!m.done&&m.kind!=='传令')
 if(missions.length!==1)return
 const m=missions[0]
 if(!['结盟','探路','易物','换粮'].includes(m.kind)||m.stage==='集结'||m.terms?.routed?.sell||
   m.campaign||m.home!==g.p||m.shipwreck)return
 return m
}
export function readyForConsignment(w,g){
 if(!enabled(w)||!g.tradeBook?.customs?.orders.some(o=>waiting(w,g,o))||!normalCamp(w,g))return false
 if(!absent(w,g))return false
 return !Object.values(w.civic.pairs).some(r=>r.war&&(r.i===g.id||r.j===g.id))
}
// Only an already-paid import may go to the second meeting. No new
// purchases, proposal harvesting trips, wars or promises are made here.
export function filterConsignment(w,g,options){
 const active=enabled(w)&&absent(w,g)
 for(let j=options.length-1;j>=0;j--){
  const x=options[j],f=x.terms?.routed
  const job=f?.sell&&g.tradeBook?.customs?.orders.find(o=>o.m===f.m)
  // An expedition can choose to scout instead of taking cargo. With no
  // fresh return from that address, wait for the scout already on the road.
  const checking=active?.kind==='探路'&&active.to===x.t?.id&&(!g.checked?.[active.to]||w.t-g.checked[active.to]>42)
  if(!active||!waiting(w,g,job)||active.terms?.routed?.m===job.m||
   checking||active.payment&&active.to===x.t.id||x.payment!==job.want||x.terms.lot>job.saved||
   !['换粮','易物'].includes(x.kind)){options.splice(j,1);continue}
  f.parallel={m:active.id,kind:active.kind,t:w.t}
  x.reason+='。'+active.kind+'队还在外面，另请空闲的人送自购的余货'
 }
}
// A speculator, unlike a commissioned porter, can change buyer or accept
// another type of return. A new plan must be both profitable at the local
// reservation price and better than retaining the merchandise locally.
function estimate(w,g,o,q,tag,pay){
 if(!tag||!tag.needs[o.want]||!tag.spare[pay]||pay===o.want||
  tag.id===g.id||tag.id===o.buy.id||tag.p===g.p||tag.p===o.buy.p)return
 const distance=dist(g.p,tag.p),age=w.t-tag.t
 if(age+distance>172||distance>51)return
 const ceiling=Math.min(o.saved,3,tag.needs[o.want],q.free[o.want])
 const buy=o.buy
 const arrived=buy.cost*o.prices[buy.pay]+(buy.hours||0)*.0125+(buy.rations||0)*o.prices.stock
 const burden=(2*distance+2)*.0125+(distance>=16?q.price.stock*.5:0)
 let best
 for(let qty=1;qty<=ceiling;qty++){
  const got=Math.min(tag.spare[pay],qty+1,Math.floor(qty*tag.price[o.want]/tag.price[pay]+.35))
  if(got<1)continue
  const added=round(got*q.price[pay]-qty*q.price[o.want]-burden)
  const projected=round(got*o.prices[pay]-arrived-burden)
  if(!best||added>best.added)best={qty,got,added,projected}
 }
 return best
}

export function secondaryOffers(w,g,b,q,id,seen,r,offer){
 if(!enabled(w)||!g.tradeBook?.customs?.orders.length||!normalCamp(w,g)||r.war||r.hate>=35)return
 const tag=market(w.t,g,id)
 if(!tag||tag.p!==seen.p)return
 for(const o of g.tradeBook.customs.orders){
  if(!waiting(w,g,o)||id===o.buy.id||w.t<o.buy.end+6||tag.t<=o.forward.buyerAt)continue
  const old=estimate(w,g,o,q,market(w.t,g,o.from),o.pay)
  for(const pay of assets){
   if(pay===o.want||id===o.from&&pay===o.pay)continue
   const x=estimate(w,g,o,q,tag,pay)
   if(!x||x.added<=0||x.projected<=0||old&&x.added<=old.added)continue
   const km=dist(g.p,tag.p),age=w.t-tag.t
   const flags={stale:age>30,far:km>=16,urgent:false,thin:tag.spare[pay]<2,
    alone:false,last:x.qty===q.free[o.want],plenty:q.units[o.want]>=3,rich:false}
   const change={prior:o.from,former:o.pay,by:tag.by,priceAt:tag.t,received:tag.heard,...x}
   const h={lot:x.qty,need:q.gap[pay],age,flags,reported:tag.spare[pay],pledged:q.floor[o.want],free:q.free[o.want],
    yield:q.units[o.want],land:q.land[o.want]||'',work:q.work,initial:{stock:b.stock,wood:b.wood||0,stone:b.stone||0},
    value:q.price[pay],cost:q.price[o.want],routed:{m:o.m,sell:true,i:o.i,markup:x.added,km,source:id,change}}
   const score=62+Math.min(9,3*q.gap[pay])+Math.min(8,3*x.added)+(r.ally?3:0)-(age>30?5:0)
   offer(pay==='stock'?'换粮':'易物',score,'第 '+tag.t+' 时新行情，手里的 '+x.qty+names[o.want]+' 改换'+
    names[pay]+'，两程预估余 '+x.projected,{payment:o.want,want:pay,convoy:true,terms:h})
  }
 }
}

// Re-check the latest local letter when supplies are actually collected.
// A provisional vote does not change a customer's identity or close a sale.
export function approveChange(w,g,m,o,n){
 const swap=m.terms.routed.change
 if(!enabled(w)||!swap||!waiting(w,g,o)||!normalCamp(w,g)||n!==swap.qty||o.saved<n||m.home!==g.p||
   o.from!==swap.prior||o.pay!==swap.former||m.to===o.buy.id||m.to===g.id||m.p===o.buy.p||
   m.payment!==o.want||m.want===o.want||m.to===o.from&&m.want===o.pay)return false
 const tag=market(w.t,g,m.to)
 if(!tag||tag.t<swap.priceAt||tag.p!==m.p||tag.needs[o.want]<n||tag.spare[m.want]<swap.got||
   Math.floor(n*tag.price[o.want]/tag.price[m.want]+.35)<swap.got)return false
 o.change={...swap,at:w.t,verified:tag.t,from:m.to,earn:m.want}
 o.from=m.to;o.p=m.p;o.pay=m.want
 return true
}
