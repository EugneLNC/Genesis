// Estimate the next meal using one resident's completed journeys. The only
// inputs from a remote destination are its coordinates and a dated memory.
import {dist,valid} from './web/land.js'

export function priceWalks(w,a){
 const hold=w.river?.holdFisher
 return w.river?.schema>=27&&!w.fixedRoutines&&!(w.offline&&hold&&a&&
  hold.id===a.id&&hold.life===a.life&&hold.t===w.t)
}
const methods=['眼前脚程','同一去处','同类食源']
const fresh=(s,t)=>s?.foodRoads?.filter(r=>t-r.end<=168)||[]
function prices(rows,p,span,walk,age){
 const seen=age===0,plain=walk+(seen?0:2)
 const adjust=list=>{
  if(!list.length)return plain
  // Only the part beyond a direct walk is a delay. An empty-handed trip
  // spent its entire duration. One direct trip is the initial estimate.
  let extra=0,wins=0
  for(const r of list){
   if(r.fed){wins++;extra+=Math.max(0,r.hours-r.span)}
   else extra+=r.hours
  }
  const late=Math.ceil(extra/(wins+1))
  const uncertain=seen||wins>=2&&wins===list.length?0:2
  return Math.max(walk,span+late)+uncertain
 }
 return [plain,adjust(rows.filter(x=>x.goal===p)),adjust(rows)]
}
export function estimateRoad(s,t,goal,action,span,walk,age){
 const rows=fresh(s,t).filter(r=>r.action===action)
 const same=rows.filter(r=>r.goal===goal)
 const costs=prices(rows,goal,span,walk,age)
 // Backtest the three forecasts made *before* each prior departure.
 // On failure the duration is only a lower bound; there was no arrival
 // time to learn. Interrupted journeys never enter this comparison.
 const errors=[0,0,0]
 for(const r of rows)for(let i=0;i<3;i++)errors[i]+=r.fed?
  Math.abs(r.costs[i]-r.hours):Math.max(0,r.hours+1-r.costs[i])
 const eligible=same.length?[1,2,0]:rows.length?[2,0]:[0]
 const i=eligible.reduce((best,j)=>errors[j]<errors[best]?j:best)
 const last=(same.length?same:rows).at(-1)
 return {costs,errors,via:methods[i],hours:costs[i],n:rows.length,
  ...(last?{last:{end:last.end,hours:last.hours,fed:last.fed,same:last.goal===goal}}:{})}
}

// Track ordinary journeys as well as explicit changes of occupation. Only a
// harvest/withdrawal at the intended site counts, never a meal from a friend.
export function rememberRoad(w,z,s){
 const a=z.a,p=z.target,from=a.from??a.p
 const direct=['取粮','觅食'].includes(z.action)&&valid(p)&&!z.farmJob&&!z.guided&&!z.policyChoice&&!z.returning
 const r=s.foodRoad
 if(r&&(!direct||r.action!==z.action||r.goal!==p)){
  const seen=dist(from,r.goal)<=(a.sight||4)
  const missing=seen&&!a.memory.some(m=>m.p===r.goal&&!m.source&&m.t===w.t&&
   (r.action==='取粮'?m.k==='house'&&m.stock>0:m.k==='bean'||w.custom?.[m.k]?.food))
  if(a.failedSupply?.p===r.goal&&a.failedSupply.until>w.t||
   missing&&['探索','觅食','取粮'].includes(z.action))finish(w,s,r,false)
  else if(!z.sleeping&&!z.breather||w.t-r.t>24)delete s.foodRoad
 }
 if(!direct)return
 if(!s.foodRoad){
  const span=dist(from,p)
  if(span<2)return
  const seen=a.memory.find(m=>m.p===p&&!m.source&&(z.action==='取粮'?
   m.k==='house'&&m.stock>0:m.k==='bean'||w.custom?.[m.k]?.food))
  if(!seen)return
  const estimate=z.leaveBank?.alt?.prediction||estimateRoad(s,w.t,p,z.action,span,span,w.t-seen.t)
  s.foodRoad={t:w.t,goal:p,action:z.action,span,costs:estimate.costs,via:estimate.via}
 }
 const receipt=z.action==='取粮'?z.storeAt:z.forageAt
 if(a.p===p&&receipt===p)finish(w,s,s.foodRoad,true)
 else if(a.failedSupply?.p===p&&a.failedSupply.until>w.t||
   a.p===p&&!(a.lastTransit?.t===w.t&&a.lastTransit.result==='排队'))finish(w,s,s.foodRoad,false)
}
function finish(w,s,r,fed){
 const rows=s.foodRoads??=[]
 rows.push({...r,end:w.t,hours:w.t-r.t+1,fed})
 if(rows.length>8)rows.shift()
 delete s.foodRoad
}
