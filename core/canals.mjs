// A channel occupies its actual underground course. The works record owns the
// route, the grid merely points at that record. A thaw can turn a dry canal back on.
import {near,tile,valid,dist} from './web/land.js'
const dig=(w,p)=>valid(p)&&tile(w,p)>=3&&tile(w,p)<6&&!w.traffic?.bridges[p]&&
 !w.river.roads[p]&&w.river.ice[p]==null&&w.river.channels?.[p]==null&&(!w.build[p]||w.build[p].kind==='field')
export function canalIntact(w,j){
 const last=j.path.length-1
 return last>=3&&last<=6&&j.path[0]===j.p&&valid(j.path[last])&&tile(w,j.path[last])<3&&
  j.path.every((q,i)=>(i===last||dig(w,q))&&(!i||dist(q,j.path[i-1])===1))
}
function running(w,j){
 return j&&j.status==='落成'&&tile(w,j.spring)<3
}
export function supply(w,p){
 const r=w.river,grid=r?.channels
 if(!grid)return
 const direct=r.works[grid[p]]
 if(running(w,direct))return direct
 for(const q of near(p)){
  const index=grid[q]
  if(index!=null&&running(w,r.works[index]))return r.works[index]
 }
}
export function irrigation(w,p){
 if(w.river?.schema>=13)return !!supply(w,p)
 return !!w.build[p]?.ditch||!!w.river&&near(p).some(q=>!!w.build[q]?.ditch)
}
// Councillors may propose a cut only when a present witness can see its whole
// route and has seen water at that bank. No looking up remote hidden springs.
function route(w,a,p){
 const max=a.sight||4,seen=new Set([p]),queue=[[p]]
 if(!dig(w,p)||dist(a.p,p)>max)return
 for(let i=0;i<queue.length;i++){
  const path=queue[i]
  if(path.length>6)break
  for(const q of near(path.at(-1))){
   if(seen.has(q)||dist(a.p,q)>max)continue
   seen.add(q)
   if(tile(w,q)<3){
    if(path.length>=3&&a.memory.some(m=>m.p===q&&m.k==='water'&&!m.source&&w.t-m.t<=12))return [...path,q]
   }else if(path.length<6&&dig(w,q))queue.push([...path,q])
  }
 }
}
export function surveyDrought(w,local){
 let best
 for(const a of local){
  for(const m of a.memory){
   if(m.k!=='farm'||m.source||w.t-m.t>12||dist(a.p,m.p)>(a.sight||4))continue
   const p=m.p,b=w.build[p]
   if(b?.kind!=='field'||!b.seeded||b.stock||b.ditch||b.moisture>28&&!(w.t-b.dryAt<=96))continue
   if(supply(w,p)||near(p).some(q=>tile(w,q)<3||near(q).some(t=>tile(w,t)<3)))continue
   const path=route(w,a,p)
   if(!path)continue
   const affected=new Set(path.slice(0,-1).flatMap(q=>[q,...near(q)]).filter(q=>w.build[q]?.kind==='field'&&!supply(w,q))).size
   const value=affected*3+(b.moisture<16?3:0)-path.length
   if(!best||value>best.value)best={p,who:a.id,path,value,affected}
  }
 }
 return best
}
export function openCanal(w,j){
 const r=w.river,grid=r.channels??={}
 j.spring=j.path.at(-1)
 for(const q of j.path.slice(0,-1))grid[q]=r.pendingWorks[j.id]
 w.build[j.p].ditch=j.id
}
export function breach(w,p){
 const r=w.river
 if(r.channels?.[p]==null)return
 const j=r.works[r.channels[p]]
 if(!j||j.status!=='落成')return
 for(const q of j.path.slice(0,-1))delete r.channels[q]
 if(w.build[j.p]?.ditch===j.id)delete w.build[j.p].ditch
 return j
}
// Mark only growing hours that received water instead of drying out. Dry plains
// also get a yield benefit if the channel is flowing at the time of ripening.
export function irrigate(w,p,b,rainy,natural){
 if(!rainy&&!natural&&w.river.channels){
  const can=supply(w,p)
  if(can){
   if(b.growing){
    b.growing.intake=can.id
    b.growing.hours=(b.growing.hours||0)+1
   }
   can.hours=(can.hours||0)+1
   return true
  }
 }
 if(b.moisture<29&&!rainy&&!natural)b.dryAt=w.t
 return false
}
export function finishWater(w,p,b,soil){
 const recent=b.growing
 const j=soil===10?supply(w,p):null
 const id=j?.id||recent?.intake
 if(!id)return
 b.last.canal=true
 b.last.channel=id
 b.last.hours=recent?.hours||0
}
export function intakeReceipt(w,p,b,a,qty){
 const id=b.last?.channel
 if(!id)return
 const j=w.river.works.find(v=>v.id===id)
 if(!j)return
 j.uses++;j.benefits+=qty;j.last=w.t
 j.observations.push({id:a.id,t:w.t,life:a.life,action:'收割',p,qty,bag:a.bag})
 if(j.observations.length>8)j.observations.shift()
 return j
}
