// Three parallel histories share initial state and deterministic physics.
// No common RNG stream is rewound, nor are lives or resources refunded.
// These are whole games, so after decisions diverge the batches may differ.
import {step} from './sim.mjs'
import {prepareRoster} from './roster.mjs'
export const arms=['blank','personal','shared']
export const titles=['从头摸索','个人积累','共同改写']
export function setLearning(w,mode){
 const s=w.river?.agency
 if(!s||!arms.includes(mode))throw Error('这个世界没有可对照的学习记录')
 s.frozen=mode!=='shared'
 s.untrained=mode==='blank'
 if(s.frozen){
  for(const a of w.people){
   const h=a.agency
   if(!h)continue
   // Keep the exact same physical body, plans, relations and learned version
   // at a mid-game split. The switch affects FUTURE work and exchange only.
   h.offers=[];h.study=undefined;h.previous=0;delete h.letter
   if(s.untrained){h.practice=[];h.fresh=0}
  }
  s.queue=[]
 }
 return w
}
export function record(w){
 const s=w.river.agency,c=s.craft
 const fields={}
 for(const [k,f] of Object.entries(c?.fields||{}))fields[k]=[f.n,f.kept,f.before,f.alone]
 let people=0,hungry=0,injured=0,thirst=0,stock=0,families=0,houses=0,farms=0,workers=0
 for(const a of w.people)if(!a.dead&&a.kind==='human'){
  people++;if(a.food<30)hungry++;if(a.water<30)thirst++;if(a.hp<70)injured++
  if(a.mate&&a.id<a.mate)families++
  if(a.agency?.v>1&&(a.agency.uses>0||a.agency.tried===a.agency.v))workers++
 }
 for(const b of Object.values(w.build)){
  if(b.kind==='store')stock+=b.stock||0
  if(b.kind==='home')houses++
  if(b.kind==='field')farms++
 }
 const levels=Object.values(s.books)
 const phase=Math.max(0,...levels.filter(x=>x.uses>0||x.starts>0).map(x=>x.depth))
 const {n=0,kept=0,before=0,alone=0,store={},better=0,worse=0,passed=0,setback=0}=c||{}
 return {t:w.t,people,hungry,injured,thirst,stock,families,houses,farms,workers,phase,n,kept,before,alone,
  better,worse,passed,setback,fields,cargo:store.cargo||0,control:store.cn||0,personal:store.cp||0,
  food:store.meal||0,expected:store.hn||0,predicted:store.hp||0,
  born:w.demography?.births||0,died:w.demography?.deaths||0,
  signals:s.counts.signals,gifts:s.counts.gifts,starts:s.counts.starts,
  shares:s.counts.shared,inherit:s.counts.inherit,writes:s.counts.writes,learns:s.counts.learns,cases:s.counts.cases||0,judgments:s.counts.branches||0,
  misses:(s.counts.errors||0)+(c?.errors||0),invalid:s.counts.invalid,meet:s.counts.met}
}
const cumulative=['n','kept','before','alone','better','worse','passed','setback','cargo','control','personal',
 'food','expected','predicted','born','died','signals','gifts','starts','shares','inherit','writes','learns','cases','judgments','misses','invalid','meet']
export function change(w,base){
 const r=record(w)
 for(const k of cumulative)r[k]-=base[k]
 for(const [k,x] of Object.entries(r.fields)){
  const old=base.fields[k]
  if(old)for(let i=0;i<x.length;i++)x[i]-=old[i]
 }
 r.quality=r.n?Math.round(100*r.kept/r.n)/100:null
 r.days=(w.t-base.t)/24
 return r
}

export function trial(w,duration,observe,options=arms){
 const base=record(w)
 const list=options.map(mode=>setLearning(prepareRoster(structuredClone(w)),mode))
 const target=base.t+duration,track=[]
 // Commit the same number of hours in every arm. A split of a protected
 // civilization requires a player decision, and ends all three observations.
 for(let t=base.t+1;t<=target;t++){
  if(list.some(x=>x.river.choice))break
  for(const v of list){
   v.pending=[]
   step(v)
  }
  if(t===target||(t-base.t)%24===0){
   const sequence=list.map(v=>change(v,base))
   track.push({t,branches:sequence.map(x=>[x.people,x.stock,x.n,x.quality])})
   observe?.(t-base.t,sequence)
  }
 }
 return {start:base.t,seed:w.seed,end:list[0].t,duration,labels:titles,base,track,
  blocked:list.some(v=>!!v.river.choice),branches:list.map(v=>change(v,base))}
}
