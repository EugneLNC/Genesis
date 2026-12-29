// One already delivered letter, three histories. All outcomes after the fork
// are simulations, even if one run agrees with every hour of the archive.
// No model calls, programme substitutions, reward functions or chosen heroes.
import {prepareRoster} from './roster.mjs'
import {farmView} from './farm.mjs'
import {step,cell} from './sim.mjs'
import {leaveUnchanged,observePractice} from './agency-circles.mjs'
import {record,change} from './learning-study.mjs'

const arrived=(q,v,t)=>q?.id===v&&q.t===t&&q.source==='共研'
function collect(w,v,remove=false){
 let offered=0
 for(const a of w.people){
  const h=a.agency
  if(!h||h.life!==a.life||a.dead)continue
  if(h.offers?.some(q=>arrived(q,v,w.t))){
   offered++
   if(remove)h.offers=h.offers.filter(q=>!arrived(q,v,w.t))
  }
  if(arrived(h.letter,v,w.t)){
   offered++
   if(remove)delete h.letter
  }
 }
 return offered
}
export function postage(w,v,hours){
 const s=w.river?.agency
 if(w.river?.play!=='sandbox'||!s||s.frozen)
  throw Error('请在自由沙盒里选择村民还可以互相学习的那一刻。')
 if(!Number.isSafeInteger(v)||![24,72,168].includes(hours))throw Error('请选择回信和 1、3 或 7 天。')
 const m=s.books[v]
 if(!m?.model||m.source!=='共研'||!m.evidence||m.t!==w.t||m.accepted||m.uses||m.starts)
  throw Error('没有找到这份新稿刚送达的那一刻。')
 const size=collect(w,v)
 if(!size)throw Error('当时没有人收到这份新稿。')
 return {t:w.t,v,hours,size,p:m.evidence.p,parent:m.parent}
}

const person=a=>!!a&&!a.dead&&a.kind==='human'
const held=(a,who)=>person(a)&&a.life===who.life&&a.id===who.id
const now=a=>[a.p,a.act||'停步',Math.max(0,Math.floor(a.food)),Math.max(0,Math.floor(a.water)),Math.max(0,Math.floor(a.hp)),a.bag,a.wood,a.stone,a.agency?.v||1]
const absent=[-1,'生命结束',0,0,0,0,0,0,0]
export const personSnapshot=(w,who)=>held(w.people[who.id-1],who)?now(w.people[who.id-1]):absent
const fork=w=>prepareRoster(structuredClone(w))
function observe(w,v,locked=false){
 const family=new Set([v]),sharers=new Set(),copies=new Set(),works=[],arts={}
 let issued=w.river.agency.seq,stress=0,taught=0
 const blocked=locked?leaveUnchanged(w,v):null
 observePractice(w,(h,m)=>{
  if(family.has(m.id)){sharers.add(h);copies.add(m.id)}
 })
 function take(){
  const s=w.river.agency
  if(s.seq!==issued){
   for(let i=issued+1;i<=s.seq;i++){
    const item=s.books[i]
    if(item&&family.has(item.parent))family.add(item.id)
   }
   issued=s.seq
  }
  for(const a of w.people){
   if(!person(a))continue
   if(a.food<30||a.water<30)stress++
  }
  for(const row of s.craft?.recent||[]){
   if(row.t!==w.t)break
   if(!family.has(row.v))continue
   const count=arts[row.kind]??=[0,0,0]
   count[0]++
   count[1]+=row.quality
   count[2]+=row.alone
   if(works.length<18)works.push({t:w.t,kind:row.kind,what:row.what,p:row.p,v:row.v,name:w.people[row.id-1]?.name})
  }
  taught=Math.max(taught,s.books[v]?.shared||0)
 }
 function summary(start){
  const {t,stock,people,quality,n,signals,gifts,writes,born,died,meet,hungry,thirst,houses,farms,cargo}=change(w,start)
  return {t,stock,people,quality,n,signals,gifts,writes,born,died,meet,hungry,thirst,houses,farms,cargo,stress,
   readers:sharers.size,generated:family.size-1,tried:[...copies].filter(id=>id!==v).length,
   forwarded:taught,stayed:blocked?.observed||0}
 }
 function clock(){
  let stock=0
  for(const b of Object.values(w.build))if(b.kind==='store')stock+=b.stock||0
  return {people:w.people.filter(person).length,stock,readers:sharers.size,generated:family.size-1}
 }
 return {take,summary,works,arts,clock}
}

// Keep the same window around the post, indexed by row and frame. Encode
// only changes to the visible terrain. No screenshots or parallel saves.
const side=43
const anchored=p=>Math.min(256-side,Math.max(0,p-(side>>1)))
const index=(p,x,y)=>{
 const dx=(p&255)-x,dy=(p>>8)-y
 return dx>=0&&dx<side&&dy>=0&&dy<side?dx+dy*side:-1
}
export function recordVillage(w,p){
 const x=anchored(p&255),y=anchored(p>>8)
 const pos=new Uint16Array(side*side),last=pos.slice()
 last.fill(65535)
 for(let j=0;j<pos.length;j++)pos[j]=x+j%side+((y+Math.floor(j/side))<<8)
 const film={x,y,side,edits:[],crowd:[]}
 function sample(){
  const edit=[],crowd=[]
  const f=farmView(w)
  const fields=new Map(f?.fields?.map(([p,c,s])=>[p,(c==='wheat'?56:60)+s]))
  for(let j=0;j<pos.length;j++){
   const k=pos[j]
   let code=cell(w,k)
   if(fields.has(k))code=(code&7)+fields.get(k)*8
   else if(w.build[k]?.kind==='pen')code=(code&7)+12*8
   else if(code>=72)code&=7
   if(code!==last[j]){edit.push(j,code);last[j]=code}
  }
  for(const a of w.people){
   if(!person(a))continue
   const k=index(a.p,x,y)
   if(k>=0&&crowd.length<256)crowd.push(a.id,k)
  }
  film.edits.push(edit)
  film.crowd.push(crowd)
 }
 return {film,sample}
}

// Track only the same lives already present before the experiment. Residents
// born later may not be the same people across branches, even at equal ids.
function view(people){
 const team=people.filter(person).map(({name,id,life,p})=>({name,id,life,p,n:0,score:0,tracks:[[],[],[]]}))
 // Cap trajectories, never the physics or aggregate observations.
 const shown=team.length<=120?team:team.filter((x,i)=>i%Math.ceil(team.length/120)===0)
 function sample(all,t){
  for(const who of shown){
   const triplet=all.map(w=>personSnapshot(w,who))
   for(let i=0;i<3;i++)who.tracks[i].push(triplet[i])
   const x=triplet[2]
   for(let i=0;i<2;i++){
    const y=triplet[i]
    if(x[0]===-1&&y[0]===-1)continue
    const extent=Math.abs(x[2]-y[2])+Math.abs(x[3]-y[3])+Math.abs(x[4]-y[4])
    const changed=x[0]!==y[0]||x[1]!==y[1]||extent>0||x[5]!==y[5]||x[6]!==y[6]||x[7]!==y[7]
    if(!changed)continue
    who.first??=t
    if(x[0]!==y[0]||x[1]!==y[1])who.walk??=t
    who.n++
    const gap=extent+Math.abs(x[5]-y[5])*8+Math.abs(x[6]-y[6])*5+Math.abs(x[7]-y[7])*5+(x[1]!==y[1]?5:0)
    if(gap>who.score){who.score=gap;who.when=t}
   }
  }
 }
 return {sample,finish(){
  const candidates=shown.filter(o=>o.n>0)
  // Retain the first behavioural split, then a few larger divergences.
  candidates.sort((a,b)=>a.first-b.first||a.id-b.id)
  const featured=candidates.slice(0,1).concat(candidates.slice(1).sort((a,b)=>b.score-a.score||b.n-a.n||a.id-b.id).slice(0,4))
  return {count:shown.length,changed:candidates.length,featured}
 }}
}

export function letterForks(w,v,hours,progress=null){
 const start=record(w),origin=postage(w,v,hours)
 const all=[fork(w),fork(w),fork(w)]
 // Only remove the new offers. No other manuscript or earlier experience
 // is deleted. The same ideas can still be discovered independently later.
 if(collect(all[0],v,true)!==origin.size)throw Error('这次投递未能核实。')
 const observations=all.map((copy,i)=>observe(copy,v,i===1))
 const atHome=view(w.people)
 const films=all.map(copy=>recordVillage(copy,origin.p))
 films.forEach(f=>f.sample())
 const kept=observations.map(o=>o.clock())
 atHome.sample(all,0)
 const track=[kept]
 for(let i=1;i<=hours;i++){
  for(let j=0;j<3;j++){
   const copy=all[j]
   copy.pending=[]
   step(copy)
   observations[j].take()
   films[j].sample()
  }
  atHome.sample(all,i)
  track.push(observations.map(o=>o.clock()))
  if(progress&&(i%12===0||i===hours))progress(i,track.at(-1))
 }
 return {origin,seed:w.seed,films:films.map(x=>x.film),track,rows:observations.map(o=>o.summary(start)),...atHome.finish(),branches:observations.map(o=>({arts:o.arts,works:o.works}))}
}
