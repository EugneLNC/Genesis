// A god changes a property of materials, never the inhabitants' programs.
// During the rain a mineral crust changes how easily a batch separates.
// Grain direction and the composition of the substrate determine its response.
// Work still uses exactly the normal actions, inventory limits and feedback.
import {hash,item} from './web/land.js'
import {distance} from './weather.mjs'
import {witnessCraft,turns} from './learning-trail.mjs'
const valid=w=>w.river?.schema>=89&&w.river.agency
const edges=w=>w.river?.glaze?.zones
export function affected(w,p){
 const zones=edges(w)
 if(!zones?.length)return
 for(let i=zones.length-1;i>=0;i--){
  const z=zones[i]
  if(z.end>=w.t&&distance(z.p,p)<=z.radius)return z
 }
}
function cast(w,p,radius){
 const archive=w.river.glaze??={n:0,zones:[]}
 // Rain over the same ground renews the previous effect. Don't stack,
 // count or simulate a batch twice. Smaller nearby showers can overlap.
 const keep=z=>z.end>w.t&&distance(z.p,p)+z.radius>radius
 archive.zones=archive.zones.filter(keep)
 const z={id:++archive.n,t:w.t,p,radius,end:w.t+168,n:0,kept:0,prior:0,alone:0,better:0,worse:0,crafts:{},track:[]}
 archive.zones.push(z)
 return z
}
export function glassRain(w,p,radius,d,cells){
 if(!valid(w))throw Error('请在开启自主学习的新河谷降下琉璃雨。')
 let rock=0,wood=0,food=0
 for(const q of cells){
  if(w.build[q]?.kind==='field'){d.fields.push(q);continue}
  if(w.build[q])continue
  const kind=item(w,q)
  if(!['tree','rock','bean'].includes(kind))continue
  if(kind==='tree')wood++
  if(kind==='rock')rock++
  if(kind==='bean')food++
  d.places.push(q)
 }
 d.hours=168
 d.rock=rock;d.wood=wood;d.food=food
 const total=wood+rock+food+d.fields.length
 const words=[wood&&wood+' 棵树',rock&&rock+' 处岩石',food&&food+' 丛豆子',d.fields.length&&d.fields.length+' 块田'].filter(Boolean)
 return {text:total?'雨中有 '+words.join('、')+'。晶层会留七天。':'这里眼下没有田地或可采的材料。七天内新长出来的也会结晶。',
  apply(){cast(w,p,radius)}}
}
export function crust(w,p,family,mat){
 const z=affected(w,p)
 if(!z)return mat
 // A world can have a different mineral composition. The band identifies
 // neither a recommended force nor the quality the person will achieve.
 const band=hash(w.seed+177,family,0)
 const resistance=.31*mat.resistance+1.38*band
 mat.resistance=Math.max(.02,Math.min(1.98,resistance))
 mat.work.sign='琉璃·'+mat.work.sign
 return mat
}
export function logGlass(w,a,h,r,m,k,before){
 const z=affected(w,r.p)
 if(!z)return
 const d=z.crafts[k]??={n:0,title:r.kind,kept:0,prior:0,alone:0,better:0,worse:0}
 for(const row of [z,d]){
  row.n++;row.kept+=r.quality;row.prior+=r.prior;row.alone+=r.alone
  if(r.quality>r.prior)row.better++
  if(r.quality<r.prior)row.worse++
 }
 const i=Math.max(0,Math.floor((r.t-z.t-1)/24))
 const day=z.track[i]??={n:0,kept:0,prior:0}
 day.n++;day.kept+=r.quality;day.prior+=r.prior
 // This index is a viewer's chronicle only, independent of household memory.
 const snapshot=()=>({...r,name:a.name,source:m.source,through:r.alone!==r.quality,impact:r.qty!==(r.alone!==r.quality?r.priorQty:r.expected)})
 if(!z.first)z.first=snapshot()
 if(!z.turn&&r.prior!==r.quality)z.turn=snapshot()
 witnessCraft(w,a,h,z,r,m,k,before?.[1]>z.t?before:null)
}
function stat(a){
 const avg=n=>a.n?Math.round(n/a.n):0
 return {n:a.n,q:avg(a.kept),start:avg(a.prior),solo:avg(a.alone),better:a.better,worse:a.worse}
}
function trend(z){
 let stats=[]
 for(let i=0;i<z.track.length;i++){
  const d=z.track[i]
  if(d)stats.push([i+1,d.n,Math.round(d.kept/d.n),Math.round(d.prior/d.n)])
 }
 return stats
}
export function rainDiary(w,id){
 const z=id?edges(w)?.find(o=>o.id===id):edges(w)?.at(-1)
 if(!z||!valid(w))return
 const lessons=turns(z).filter(x=>x.t>z.t)
 if(!lessons.length&&z.turn)lessons.push({...z.turn,flavor:z.turn.quality>z.turn.prior?'self':'loss'})
 const fields=Object.entries(z.crafts).map(([field,u])=>({field,kind:u.title,...stat(u)}))
 return {t:z.t,end:z.end,current:w.t,p:z.p,radius:z.radius,stats:stat(z),first:z.first,
  lessons,fields,days:trend(z),id:z.id}
}
export function glassFrame(w){
 const zones=edges(w)
 if(!zones?.length)return
 const current=zones.at(-1)
 return {id:current.id,t:current.t,end:current.end,p:current.p,radius:current.radius,n:current.n,
  changed:current.better+current.worse,more:zones.filter(q=>q.end>=w.t&&q!==current).slice(-12).map(q=>[q.p,q.radius])}
}
