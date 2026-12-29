// Raw materials have an imperfectly visible grain, cohesion and moisture.
// The same mechanics apply to every world and every processing method.
// Residents see the sample and their results. They never see this curve.
import {crust} from './glass.mjs'
import {hash} from './web/land.js'
import {useWind} from './wind-trail.mjs'
import {reviewHands} from './learning-evidence.mjs'
import {lanes} from './agency-helpers.mjs'
import {think,anticipate} from './agency-vm.mjs'
import {record} from './agency-methods.mjs'
import {rememberWork} from './learning-results.mjs'
import {mindOf,ran,withdraw} from './agency-circles.mjs'

const batches={
 tree:['伐木',['松软的白木','坚韧的赤木'],['削薄片','劈短段','楔开厚料']],
 rock:['采石',['有层理的板岩','致密的花岗岩'],['沿缝剥','楔石撬','挥锤凿']],
 bean:['采果',['薄皮野果','硬壳豆荚'],['逐颗摘','摇下果','整枝捋']],
 field:['收割',['将落的谷穗','结实的青穗'],['兜穗收','齐腰割','连秆打']]
}
const ordered=(n,cap)=>Math.max(0,Math.min(cap,n))
const pick=x=>Math.min(2,Math.floor(x*3))
export function sample(w,p,k){
 const [kind,signs,options]=batches[k]
 // Plants change through the seasons. Rock and timber have local strata.
 const phase=k==='bean'||k==='field'?Math.floor(w.t/168):0
 const family=Object.keys(batches).indexOf(k)+1
 const region=(p>>10)*64+((p&255)>>2)
 const grade=hash(w.seed+family*179,region,phase)<.52?0:1
 const sign=signs[grade]
 const resilience=hash(w.seed+family*509,family,0)
 const target=.18+grade*.68+resilience*.96
 const variation=(hash(w.seed+19,p,phase+family)-.5)*.43
 const material={work:{kind,sign,options},resistance:target+variation}
 return w.river?.glaze?crust(w,p,family,material):material
}
export function yieldRate(material,force){
 const gap=force-material.resistance
 // Too little pressure leaves some of a batch attached. Too much shatters it.
 return Math.round(ordered(100-Math.abs(gap)*(gap>0?43:35),100))
}
function tryMethod(m,input,ticket){
 const out=think(m.code,input,{ticket})
 if(!record(out)||!Number.isSafeInteger(out.pick)||out.pick<0||out.pick>=input.work.options.length)
  throw Error('手法不在本次可用范围')
 return out.pick
}
export function testHands(m){
 for(const [i,k] of ['tree','rock','bean','field'].entries()){
  const {work}=sample({seed:0,t:0},100+i,k)
  const row={kind:work.kind,sign:work.sign,pick:1,what:work.options[1],quality:64}
  tryMethod(m,{work,draw:i*.29,practice:i?[row]:[],memory:{}})
 }
}
const unit=(kind,q,available,room,salt)=>{
 // Inventory is integral. Apply the same loss/damage rounding to all trials.
 if(kind==='meal')return Math.min(room,Math.round(available*(.48+.52*q/100)))
 return Math.min(room,Math.max(1,Math.floor(q*available/100+salt)))
}
export function beginWork(w){
 const s=w.river.agency
 s.wrought=0
 // No per-person copies of the global notebook or of observations.
 if(s.craft&&w.t%24===0){
  const c=s.craft
  c.byDay.push([w.t,c.n,c.kept,c.before,c.paired,c.better,c.worse])
  if(c.byDay.length>32)c.byDay.shift()
 }
}
export function recordOf(w){
 return w.river.agency.craft??={n:0,kept:0,before:0,paired:0,better:0,worse:0,tie:0,
  practiced:0,recalled:0,ordinary:0,fields:{},byDay:[],recent:[],moments:[],teams:{}}
}
function compare(row,old){
 row.n++;row.kept+=old.quality;row.before+=old.prior
 row.paired++;row.better+=Number(old.quality>old.prior);row.worse+=Number(old.quality<old.prior)
}
const counters=()=>({n:0,kept:0,before:0,paired:0,better:0,worse:0})

// Settle a job in the real economy, with one or two counterfactual choices
// evaluated on exactly this material, capacity, and rounding draw. No shadow
// run consumes the tree, resets a life, awards a skill, or mutates a bag.
export function practiceBatch(w,a,p,k,available,room,style='cargo'){
 const s=w.river?.agency
 if(!s||a.kind!=='human')return Math.min(room,available)
 const mat=sample(w,p,k),{work}=mat,opts=work.options
 const h=mindOf(w,a),m=s.books[s.untrained?1:h.v],c=recordOf(w)
 const draw=hash(w.seed+19,a.id+w.t*503,p),salt=hash(w.seed+3921,p,w.t)
 const prior=pick(draw),practice=h.practice||[],last=practice.findLast(r=>r.sign===work.sign&&r.kind===work.kind)
 const level=idx=>yieldRate(mat,idx)
 const cargo=quality=>unit(style,quality,available,room,salt)
 let chosen=prior,control=prior,personal=prior,checked=false,actualInput
 if(s.wrought<7){
  s.wrought++
  // The untrained counterpart gets the same initial program, no previous
  // observations, and the exact same body, material and opportunity.
  const input={work,draw,memory:h.memory,practice}
  const parallel=!s.untrained&&lanes(w.people.length)
  const own=parallel&&anticipate(m.code,input)
  const priorTicket=parallel>1&&m.id!==1&&anticipate(s.books[1].code,input)
  try{
   const cold={work,draw,memory:{},practice:[]}
   control=tryMethod(s.books[1],cold)
   personal=control
   if(!s.untrained&&m.id!==1)personal=tryMethod(s.books[1],input,priorTicket)
   checked=true
  }catch{
   c.shadowErrors=(c.shadowErrors||0)+1
  }
  // A counterfactual may fail on a newer version's private data schema.
  // This must not alter the real worker's actions, memory or version.
  if(s.untrained)chosen=control
  else try{
   chosen=tryMethod(m,input,own)
   // Only the evidence present BEFORE this outcome can be submitted
   // to a shadow decision. h.practice is updated below, in place.
   if(m.model||m.teacher)actualInput={...input,practice:practice.slice()}
   ran(w,h,m)
   if(h.link?.wind)useWind(w,h,m,a,work.kind,work.kind,{sign:work.sign,what:opts[chosen],quality:level(chosen),p})
  }catch(e){
   c.errors=(c.errors||0)+1
   withdraw(w,h,m,e.message)
   checked=false
  }
 }else{
  // In very large worlds, familiar work can be repeated by hand. These jobs
  // enter the economy but are never reported as fresh paired measurements.
  if(last&&!s.untrained){chosen=last.pick;c.recalled++}
  else c.ordinary++
 }
 const what=opts[chosen],quality=level(chosen),qty=cargo(quality)
 const row={kind:work.kind,sign:work.sign,pick:chosen,what,quality}
 if(!s.untrained){
  if(!h.practice)h.practice=[]
  h.practice.push(row);if(h.practice.length>12)h.practice.shift()
  h.fresh=(h.fresh||0)+1
 }
 if(!checked)return qty
 const old=level(control)
 const peer=m.id===1?quality:level(personal)
 const fact={...row,field:k,id:a.id,life:a.life,t:w.t,p,v:m.id,prior:old,formerly:opts[control],qty,expected:cargo(old),
  alone:peer,priorQty:cargo(peer),formerHand:m.id===1?what:opts[personal],style,clan:a.tribe||0}
 if(actualInput)reviewHands(w,a,m,actualInput,fact,tryMethod,level,cargo)
 const industry=c.fields[k]??={...counters(),title:work.kind,got:0,expected:0,alone:0,cargo:0,meal:0,cn:0,hn:0,habits:{}}
 const pool=c.teams[fact.clan]??=counters()
 for(const section of [c,industry,pool])compare(section,fact)
 if(m.id>1){
  c.practiced++
  m.paired++;s.counts.paired++
  if(chosen!==personal){
   m.distinct++;s.counts.distinct++
   m.first??={t:w.t,p,from:1,before:opts[personal],after:what,work:true}
  }
 }
 c.tie+=Number(old===quality)
 c.alone=(c.alone||0)+peer
 industry.alone+=peer
 industry.got+=qty;industry.expected+=fact.expected
 const per=industry.habits[row.sign]??={}
 const r=per[what]??=[0,0]
 r[0]++;r[1]+=quality
 if(style==='meal'){industry.meal+=qty;industry.hn+=fact.expected}
 else{industry.cargo+=qty;industry.cn+=fact.expected}
 const totals=m.results??={n:0,kept:0,before:0,alone:0}
 totals.n++;totals.kept+=quality;totals.before+=old;totals.alone+=peer
 c.recent.unshift(fact);if(c.recent.length>20)c.recent.pop()
 rememberWork(w,a,h,c,fact,m,k,industry)
 const changed=quality!==old||quality!==peer
 if(industry.n===1||changed&&(!industry.lastMoment||w.t-industry.lastMoment>36)){
  industry.lastMoment=w.t
  c.moments.unshift(fact);if(c.moments.length>20)c.moments.pop()
 }
 return qty
}
