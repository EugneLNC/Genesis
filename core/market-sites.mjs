// Observer data for an opened market ledger only. No simulation step, trader
// or resident calls this module. Potential sites are distinct from harvested
// goods, posted material, delivered cargo and final use.
import {N,X,Y,xy,valid,item,tile,dist} from './web/land.js'
import {ground,yieldBonus} from './atlas.mjs'
const radius=4
function basin(w,p){
 if(!valid(p)||!w.tiles||!w.items||!w.used||!w.build||!w.river?.soil)return null
 const spots={}
 const keep=(key,q,land,bonus)=>{
  const d=dist(p,q),last=spots[key]
  const n=(last?.n||0)+1
  if(!last||bonus>last.bonus||bonus===last.bonus&&d<last.d)spots[key]={p:q,n,d,land,bonus}
  else last.n=n
 }
 for(let dy=-radius;dy<=radius;dy++){
  const y=Y(p)+dy
  if(y<0||y>=N)continue
  const span=radius-Math.abs(dy)
  for(let dx=-span;dx<=span;dx++){
   const x=X(p)+dx
   if(x<0||x>=N||!dx&&!dy)continue
   const q=xy(x,y)
   if(w.build[q])continue
   const k=tile(w,q)
   if(k<4||k>6)continue
   const what=item(w,q,k)
   if(!what){
    keep('plot',q,ground(w,q).name,yieldBonus(w,q))
   }else if(what==='tree'||what==='rock'){
    const surface=ground(w,q)
    keep(what==='tree'?'wood':'stone',q,surface.name,Math.max(0,surface.labor-1)*.6)
   }
  }
 }
 return {radius,spots}
}
function harvest(w,g){
 const samples=g.tradeBook?.samples||[]
 const result={}
 for(const x of samples.slice(-32)){
  if(w.t<x.t||w.t-x.t>96||!valid(x.p)||dist(x.p,g.p)>6||!['stock','wood','stone'].includes(x.k)||!(x.qty>0))continue
  // Record where the work took place. No claim that these specific units
  // reached the main store, or that the terrain has remained unchanged.
  const last=result[x.k]
  const n=(last?.n||0)+x.qty
  if(!last||x.t>=last.t)result[x.k]={t:x.t,p:x.p,land:x.land,qty:x.qty,n}
  else last.n=n
 }
 return result
}
function shipment(g,rows){
 const row=rows.find(x=>x.from===g.id&&x.home===g.p&&x.sent>0)
 if(!row)return null
 const x={m:row.m}
 if(!row.got)return x
 const lot=g.freight?.lots?.[row.m]||g.freight?.archive?.findLast(v=>v.m===row.m)
 if(lot?.buyer&&!lot.aid&&lot.p===row.home&&lot.partner===row.to&&lot.material===row.want&&
   lot.n===row.got&&lot.t===row.t){
  x.receipt={arrived:lot.t,used:lot.used,first:lot.first||0,held:lot.held,eligible:lot.eligible}
 }
 return x
}
const round=n=>Math.round(100*n)/100
function turnover(w,g){
 const o=g.tradeBook?.customs?.runs?.findLast(v=>v.home===g.p&&v.i!=null&&v.closed<=w.t&&Number.isFinite(v.profit))
 if(!o)return null
 if(o.buy&&!Number.isFinite(o.buy.cost))return null
 const income=(o.prices?.[o.pay]??NaN)*o.done
 const price=o.buy?.cost>0?o.buy.cost*(o.prices?.[o.buy.pay]??NaN):0
 const {profit,workCost,foodCost}=o
 // A legacy or partial ledger may lack a cost basis. Never back-fill an
 // old consignment with today's prices or with an assumed zero cost.
 if(![price,income,workCost,foodCost].every(Number.isFinite)||
   Math.abs(income-price-workCost-foodCost-profit)>.016)return null
 return {m:o.m,t:o.closed,client:o.from,p:o.p,goods:o.want,units:o.out,
  payment:o.pay,received:o.done,income:round(income),price:round(price),
  plan:Number.isFinite(o.forward?.out)&&o.pay===o.forward?.earn?o.forward.margin:undefined,expected:o.forward?.out,
  hours:o.hours,workCost,foodCost,profit,collect:o.sell?.pickup===true,
  late:!!(o.buy?.late||o.sell?.late),pathTo:o.sell?.p??o.p}
}
export function marketSite(w,g,rows){
 return {terrain:basin(w,g.p),harvest:harvest(w,g),shipment:shipment(g,rows),turn:turnover(w,g)}
}
