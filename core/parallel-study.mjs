// Causal comparison: same frame, same people and stock, one active pointer
// replaced. Both branches continue to learn; no oracle, model or paid request.
import {revealed} from './divinity.mjs'
import {step} from './sim.mjs'

const slots={学法:'study',辨路:'wayfinding',渔计:'fishing',退路:'refuge',行路:'journey',炉法:'smith',田作:'tillage'}
export function comparable(w,id,version){
 const r=w.river,a=w.people[id-1],v=r?.versions[version]
 if(!v||!a||!v.id||v.owner!==id||a.id!==id||a.life!==v.life||a.dead||v.t>w.t||r.choice||
    !Object.hasOwn(slots,v.kind)||!revealed(w,id,a.life)||v.adopted===false||w.fixedRoutines)return
 const slot=slots[v.kind],key=v.kind==='学法'?'active':'v'
 if(a[slot]?.[key]!==v.id)return
 const old=r.versions[v.parent]
 if(v.parent&&(!old||old.kind!==v.kind||old.owner!==a.id||old.life!==a.life||old.adopted===false))return
 return {slot,key,v,old}
}
// Read only public events from the future. Never send a hypothetical thought,
// secret, or another person's record back to the observer.
function follow(w,id,life,hours){
 const rows=[]
 let hungry=0,steps=0,turns=0,ate=0,firstMeal=null,death='',previous=-1,end=''
 for(let i=0;i<=hours;i++){
  const a=w.people[id-1],last=rows.at(-1)
  if(a.life!==life){end='这一世已结束';break}
  if(last){
   if(!a.dead&&a.food<=0)hungry++
   if(a.p!==last.p){
    if(a.p===previous)turns++
    previous=last.p;steps++
   }
   if(a.food>last.exact+10){ate++;firstMeal??=w.t}
  }
  rows.push({t:w.t,p:a.p,act:a.act,food:Math.floor(a.food),exact:a.food,hp:Math.floor(a.hp),bag:a.bag,dead:!!a.dead})
  if(a.dead){death=a.cause||'死亡';break}
  if(w.river.choice){end='分裂后待你选择守护对象';break}
  if(i<hours){step(w);w.pending=[]}
 }
 return {rows,firstMeal,ate,hungry,steps,turns,death,end}
}
export function parallelStudy(w,id,version,hours=48,consume=false){
 if(![24,48,96,168].includes(hours))throw Error('请选择一个对照时段')
 const access=comparable(w,id,version)
 if(!access)throw Error('请回到本人正在使用此版、且能洞察经历的时刻再比较')
 const {v,old,slot,key}=access
 const a=w.people[id-1]
 const start=w.t,life=a.life,name=a.name
 const control=structuredClone(w)
 control.people[id-1][slot][key]=old?.id||0
 const baseline=follow(control,id,a.life,hours)
 const today=follow(consume?w:structuredClone(w),id,life,hours)
 const span=Math.min(today.rows.length,baseline.rows.length)
 let first=null,split=null
 for(let j=1;j<span;j++){
  const x=today.rows[j],y=baseline.rows[j]
  if(x.p!==y.p)split??=x.t
  if(x.p!==y.p||x.act!==y.act||x.food!==y.food||x.hp!==y.hp||x.bag!==y.bag||x.dead!==y.dead)first??=x.t
 }
 return {id,life,name,kind:v.kind,version:v.id,prior:old?.id||0,t:start,hours,first,split,baseline,today}
}
