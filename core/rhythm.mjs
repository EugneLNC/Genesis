import {hash,valid,dist,tile} from './web/land.js'
import {effect} from './rules.mjs'

// Circadian habits belong to the resident. Travellers, parents on a food run,
// sentries and the wounded break their routine when needed. Carrying a
// program or passively recording its performance is not a night shift.
export function restPlan(w,a){
 if(a.kind!=='human'||a.guide||a.project||a.duty||a.exchange||a.construction||a.suggestion||a.supplyTrip||
    a.load||a.scared>=w.t||a.avoidUntil>=w.t||a.message||a.study?.check||a.food<44||a.water<42||a.hp<70||
    (!(w.river?.schema>=53)&&(a.evidence||a.policy&&!a.policy.off))||a.fightAt>=w.t-4||a.hand?.job||a.intentAt?.life!==a.life)return
 const march=a.restUntil===w.t&&a.intentAt.target!==a.p
 const nightWatch=a.role==='守卫'&&a.id%2===0
 const phase=nightWatch?10:20
 const start=phase+Math.floor(5*hash(w.seed+315,a.id,a.life))
 const hour=(w.t-start+24)%24
 const len=a.age<180?9:a.trait==='探索'?6:7
 if(!march&&hour>=len&&hour!==23)return
 const e=effect(w,a)
 if(e.action||e.thirst||e.heat||e.cold)return
 if(march)return {a,e,target:a.p,action:'跋涉',reason:'上一段路费力，在这里歇脚',breather:true}
 const home=valid(a.home)&&dist(a.p,a.home)<=5&&['home','store'].includes(w.build[a.home]?.kind)?a.home:null
 if(hour===23){
  if(home==null||home===a.p||tile(w,home)>=7)return
  return {a,e,target:home,action:'回家',reason:'天色将晚，回熟悉的住处'}
 }
 return {a,e,target:a.p,action:nightWatch?'换岗休息':home!=null&&dist(a.p,home)<=1?'就寝':'歇息',
  reason:nightWatch?'昨夜守卫，白天交班':a.age<180?'孩子要多睡一会儿':'先恢复精力，醒来再做打算',sleeping:true}
}
