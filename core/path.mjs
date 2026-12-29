import {valid,dist,tile} from './web/land.js'
import {walkCost} from './atlas.mjs'
import {routeAdjustment} from './navigation.mjs'

// Each expanded tile can enqueue at most four entries. Use their insertion
// indices as stable tie-breakers, including when a cheaper route is found
// before an older entry for the same tile reaches the top.
const limit=1800,slots=1+4*limit
function workspace(){
 return {
  stamps:new Uint32Array(65536),price:new Float64Array(65536),previous:new Uint16Array(65536),
  seen:new Uint32Array(65536),fare:new Float64Array(65536),stream:0,
  heap:new Uint16Array(slots),places:new Uint16Array(slots),size:0,
  priority:new Float64Array(slots),expenses:new Float64Array(slots)
 }
}
const earlier=(priority,a,b)=>priority[a]<priority[b]||priority[a]===priority[b]&&a<b
function push(work,v,p,cost,f){
 const {heap,places,expenses,priority}=work
 places[v]=p;expenses[v]=cost;priority[v]=f
 let at=work.size++
 while(at>0){
  const i=(at-1)>>1,u=heap[i]
  if(earlier(priority,u,v))break
  heap[at]=u;at=i
 }
 heap[at]=v
}
function pop(work){
 const {heap,priority}=work
 const size=--work.size,v=heap[0],last=heap[size]
 if(size){
  let i=0
  while(2*i+1<size){
   let k=i*2+1
   if(k+1<size&&earlier(priority,heap[k+1],heap[k]))k++
   const c=heap[k]
   if(earlier(priority,last,c))break
   heap[i]=c;i=k
  }
  heap[i]=last
 }
 return v
}
const directions=[-256,1,256,-1]
function diamond(radius){
 const offsets=[]
 for(let dx=-radius;dx<=radius;dx++)for(let dy=Math.abs(dx)-radius;dy<=radius-Math.abs(dx);dy++)offsets.push(dx+256*dy)
 return offsets
}
const fields=[4,5,6].map(diamond)
function chart(w,a,dest,memo,work){
 const {stamps,price,previous,seen,fare,places,expenses}=work
 if(++work.stream>0xffffffff){work.stream=1;stamps.fill(0);seen.fill(0)}
 const stream=work.stream
 const p=a.p,reach=a.sight||5
 const known=memo.ground??={}
 const px=p&255,py=p>>8,edge=px<reach||py<reach||px>255-reach||py>255-reach
 const points=w.traffic?.points,roads=w.river.roads
 const personal=!!a.journey,offsets=fields[reach-4]??diamond(reach)
 let changed=memo.dest!==dest||!memo.path?.length||dist(p,memo.path[0])!==1
 for(let i=0;i<offsets.length;i++){
  const q=p+offsets[i]
  if(edge&&(!valid(q)||dist(p,q)>reach))continue
  const k=tile(w,q)
  let value=0
  if(k>=3&&k<7){
   const effort=roads[q]?8:Math.round(walkCost(w,q,k)*10)
   const occupied=points?.[q],queue=occupied?occupied.queue.length:0
   value=effort?effort+Math.min(12,queue*2):0
   if(personal&&value)value=Math.max(8,value+routeAdjustment(w,a,q,effort,queue))
  }
  seen[q]=stream;fare[q]=value
  const old=known[q]
  if(old!==value){
   if(!changed&&(value<10||old===0||memo.path.includes(q)))changed=true
   known[q]=value
  }
 }
 if(!changed&&known[memo.path[0]])return memo.path.shift()
 if(!valid(p)){memo.dest=dest;memo.path=[];return p}
 work.size=0
 let best=p,closest=dist(p,dest),n=0
 push(work,0,p,0,0)
 stamps[p]=stream;price[p]=0
 for(let count=0;work.size&&count<limit;){
  const v=pop(work),u=places[v],cost=expenses[v]
  if(cost!==price[u])continue
  count++
  const remaining=dist(u,dest)
  if(remaining<closest){best=u;closest=remaining}
  if(u===dest)break
  for(let i=0;i<4;i++){
   const q=u+directions[i]
   if(q<0||q>=65536||i===1&&(u&255)===255||i===3&&(u&255)===0)continue
   // A stamp lasts exactly this search. Outside the current field of view,
   // use the resident's own travel notes, never the actual terrain.
   if(seen[q]!==stream){seen[q]=stream;fare[q]=known[q]??12}
   const step=fare[q]
   if(step===0)continue
   const k=cost+step
   if(stamps[q]===stream&&k>=price[q])continue
   previous[q]=u;price[q]=k;stamps[q]=stream
   push(work,++n,q,k,k+8*dist(q,dest))
  }
 }
 const path=[]
 let next=best
 while(next!==p&&previous[next]!==p){path.push(next);next=previous[next]}
 memo.dest=dest;memo.path=path.reverse()
 return next
}
// One workspace per simulation thread. A nested query (e.g. a tool inspecting
// a tile during the outer search) must not overwrite the outer heap or trail.
const scratch=workspace()
let busy=false
export function routeBySight(w,a,g,dest){
 if(!valid(dest)||a.p===dest)return a.p
 // A day of rest, a thaw or a bridge collapse can change the next visible step.
 // Recheck it on every attempt, even if yesterday's plan was cached.
 if(!g.ground&&g.blocked?.length)g.ground=Object.fromEntries(g.blocked.map(p=>[p,0]))
 if(busy)return chart(w,a,dest,g,workspace())
 busy=true
 try{return chart(w,a,dest,g,scratch)}finally{busy=false}
}
