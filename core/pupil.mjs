// A meeting passes on actions only. A pupil must build a learning program
// from scratch, with their own experiment, before they can teach a variant.
// The parent remains the teacher's and is never modified.
import {missedNeed} from './restraint.mjs'
const same=(a,v)=>a?.method===v&&a.policy?.from&&!a.policy.off
export function borrowed(a,x,v){
 const p=a?.policy
 return !!(x&&same(a,v)&&a.id===x.person&&a.life===x.life&&p.since===x.since&&
  p.from===x.teacher&&p.origin===x.author&&p.originLife===x.originLife)
}
export function pupilReview(w,a,run){
 if(!(w.river?.schema>=72)||run.source!=='同伴'||run.why!=='观察结束'||
    !same(a,run.version)||a.dead||a.hp<=0||a.guide||w.fixedRoutines||a.life!==run.life)return
 const y=run.assay,r=run.after
 const miss=missedNeed(a,run)
 if(r.hours!==12||y?.course?.length!==12||(!run.applied||y.used<2)&&!miss)return
 const p=a.policy,previous=p.study
 const f=a.beliefs?.find(f=>f.version===a.method&&f.from===p.from&&f.teacherLife!=null)
 if(!f||f.retracted||f.stage==='已更正'||!p.origin||p.originLife==null)return
 const facts={hungry:r.low>=3,dry:r.dry>=3,hurt:y.hurt>0,turns:y.turns>=2,wait:y.wait>=3,
  ate:y.ate>0,delivered:!!(r.delivered||r.handoffs),worked:!!(r.wood||r.stone)}
 if(!miss&&y.hurt<10&&!(facts.hungry&&!facts.ate))return
 // Reopening the same observation could indefinitely crowd out decisions.
 if(previous&&w.t-previous.end<(previous.attempt?24:144))return
 const end=w.t,at=end-12
 if(p.since>at)return
 const pupil={person:a.id,life:a.life,since:p.since,teacher:p.from,author:p.origin,originLife:p.originLife}
 const action=miss?'在缺'+(miss.hungry?'粮':'水')+'时 '+miss.times+' 次留给本能决定，没用上所学':'试过 '+y.used+' 次'
 const detail='向'+f.teacher+'学「'+p.name+'」，'+action+'。这十二小时低饱食 '+r.low+' 时，受伤 '+Math.ceil(y.hurt)+' 点。'
 const study=p.study={at,end,atUses:p.uses,v:a.method,pupil,facts,detail,...(miss?{miss}:{}),used:y.used,low:r.low,dry:r.dry,course:y.course}
 // Keep the wait for a check separate from calling a teaching false.
 f.reconsider={at,end,used:y.used,hurt:Math.ceil(y.hurt),low:r.low}
 study.test=miss?.dry&&!miss.hungry?'干渴':facts.hungry?'低粮':'伤后'
 return {version:a.method,detail,penalty:29,keep:true,localOnly:true}
}

export function pupilEdition(w,a,r){
 if(!(w.river?.schema>=72)||!a||a.dead||r.cause!=='试行受挫'||!r.localOnly)return
 const s=a.policy?.study
 if(!s||s.attempt||s.v!==r.failedVersion||s.end!==(r.until??r.t)||s.end>w.t||
   s.used<2&&!s.miss||s.end-s.at!==12||s.course?.length!==12||!borrowed(a,s.pupil,s.v))return
 return {from:s.v,at:s.end,kind:r.cause,pupil:s.pupil,arm:-1,induce:true,
  facts:{...s.facts},source:'x=>null',learn:'f=>null'}
}

export function ownObservation(a,mark,v,until){
 const s=a?.policy?.study
 if(s?.v!==v||!borrowed(a,mark,v)||s.end!==until||s.at+12!==until||s.course?.length!==12)return
 const {pupil,at,end,used,detail,test,low,dry}=s
 return {v,person:a.id,life:a.life,pupil,at,end,used,detail,test,low,dry,...(s.miss?{miss:{...s.miss}}:{}),action:'重想'}
}

// An empty starting point is a control only. Never install or accept
// f=>null as a valid writer, including when supplied by a model.
export function blankWriter(a,x){
 if(x?.induce&&x.learn==='f=>null'&&x.source==='x=>null'&&borrowed(a,x.pupil,x.from))
  return {branches:[],plan:'-'.repeat(256),code:x.learn}
}

export function finishPupil(w,a,record,version,why){
 const x=record?.local
 const s=a?.policy?.study
 if(!s||s.attempt||!x?.pupil||!borrowed(a,x.pupil,x.from)||s.end!==x.at||a.dead)return
 const f=a.beliefs?.find(f=>f.version===s.v&&f.from===s.pupil.teacher)
 s.attempt={t:w.t,next:version,why}
 delete s.course
 if(!f||f.reconsider?.end!==s.end)return
 Object.assign(f.reconsider,{t:w.t,next:version,why})
 if(!why){
  f.stage='自行改写'
  f.why=(s.miss?'所学没能解困':'亲自试过 '+s.used+' 次后')+'，另写了 '+version+'。保留原来的学说，等待新法见效。'
 }else if(record.evaluated&&record.comparison?.pupilDeclined&&!a.fallback&&!a.guide&&!a.project&&
    record.at>=w.t-72&&w.t-s.end<144&&!a.evidence&&!a.idea&&a.policy.uses===s.atUses&&a.hp>0){
  // A personal mismatch is not a public retraction by the teacher. Fallback
  // programs were not part of the neutral trial, so never restore one here.
  f.stage='不合用'
  f.why='同样的十二小时，自己判断更安全。这次先不用'+f.teacher+'的办法。'
  f.confidence=Math.min(f.confidence,35)
  f.reconsider.back=true
  record.personalDecision=f.why
  a.policy.off=true
  a.method='root'
  a.policy=null
 }
 record.pupilResult={at:s.end,teacher:s.pupil.teacher,stage:f.stage,
  why:why&&!record.personalDecision?'这次没有换用。'+why:f.why}
}
