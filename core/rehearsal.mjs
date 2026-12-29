// Go back to a trial that the resident actually undertook. Frame IDs and
// world images never enter the policy's input. The comparison worker sees
// only one independent copy of the old scene and returns observed outcomes.
import {ownObservation,borrowed} from './pupil.mjs'
import {previousTrial} from './field-plan.mjs'
import {validThought} from './review.mjs'
import {acceptPolicy} from './ai.mjs'
const own=(x,a)=>x?.person===a.id&&x.life===a.life
export function selectLesson(w,a,origin){
 if(!(w.river?.schema>=33)||!a||a.dead)return
 if(origin.pupil&&w.river.schema>=72)return ownObservation(a,origin.pupil,origin.previousVersion,origin.ending)
 for(const v of new Set([origin.failedVersion,origin.previousVersion])){
  const run=w.reviewRuns?.[v]
  if(!own(run,a)||!own(run.evaluator,a))continue
  const rows=run.evaluator.history
  const exact=w.river.schema>=60
  const x=exact&&origin.ending!=null?rows?.findLast(h=>h.end===origin.ending&&h.real):
   exact?rows?.findLast(h=>h.real&&h.used):
   rows?.findLast(h=>h.requested&&h.real)||rows?.findLast(h=>h.real)
  const miss=exact&&x?.miss&&x.requested&&x.end===origin.ending
  if(!x||!x.used&&!miss||x.end>w.t||x.end<=x.begin||x.end-x.begin>12)continue
  return {v,person:a.id,life:a.life,at:x.begin,end:x.end,used:x.used,...(miss?{miss:{...x.miss}}:{}),
   detail:x.detail,action:x.action,test:x.test,low:x.low,dry:x.dry}
 }
}

// Resolve against the bound world, also when the player changed saves
// during inference. Never substitute the present for a missing past.
export async function recallLesson(game,world,lesson,baseline){
 const {person,life,v,at:t}=lesson
 const {fid}=await game.db(baseline?'frameAt':'time',{id:world,t})
 const subject=baseline?baseline.reviewRuns?.[v]?.evaluator:game.id===world?game.w.reviewRuns?.[v]?.evaluator:null
 const school=lesson.pupil&&baseline?.people.find(a=>a.id===person)
 if(lesson.pupil&&!ownObservation(school,lesson.pupil,v,lesson.end))throw Error('这次试学已经结束')
 const course=lesson.pupil?school.policy.study.course:subject?.history?.find(h=>h.begin===t&&h.end===lesson.end)?.course
 const linked=previousTrial(baseline,lesson,fid,course)
 if(linked)return linked
 const old=await game.db('at',{id:world,fid})
 return restoreLesson(old,{...lesson,fid},course)
}
export function restoreLesson(old,lesson,course){
 const {person,life,v,at:t}=lesson
 const a=old.people.find(a=>a.id===person)
 if(old.t!==t||!a||a.dead||a.life!==life||!(lesson.pupil?old.river?.schema>=72&&borrowed(a,lesson.pupil,v):own(old.reviewRuns?.[v],a)))
  throw Error('找不到本人试行这版办法的起点')
 // A held proposal first takes effect between the last committed frame
 // and the next tick. Restore only the waiting person's own pending plan.
 const idea=a.idea
 if(a.method!==v&&idea?.version===v&&validThought(old,idea)&&idea.life===life&&idea.method===a.method&&idea.id===person){
  acceptPolicy(old,a,idea.proposal,v)
  delete a.idea
 }
 if(a.method!==v||!a.policy||a.policy.off)throw Error('旧困境的起点尚未接纳这版办法')
 return {source:old,lesson,course}
}

export function firstSplit(scene){
 const b=scene.before,c=scene.after
 const length=Math.max(b.timeline.length,c.timeline.length)
 for(let i=1;i<length;i++){
  if(b.timeline[i]===c.timeline[i]&&b.route[i]?.[0]===c.route[i]?.[0]&&b.route[i]?.[1]===c.route[i]?.[1])continue
  // Do not leak the map or permanent identities into a new proposal.
  return {hour:i,old:b.timeline[i]||'离世',next:c.timeline[i]||'离世',moved:b.route[i]?.[0]!==c.route[i]?.[0]||b.route[i]?.[1]!==c.route[i]?.[1]}
 }
}
const sparse=x=>[x.hours,x.danger,x.low,x.work,x.delivered+x.relayDelivered]
const differs=(x,y)=>x.some((v,i)=>v!==y[i])
export function evidence(c){
 if(!c?.before?.timeline||!c.after?.timeline)return
 const rows=[]
 for(const [label,scene] of [['旧困境',c.lesson],['照常生活',c.living],['当时',c],['低粮',c.scarcity],['异地',c.unfamiliar],[c.probe?.test,c.probe]]){
  if(!scene?.before?.timeline||!scene.after?.timeline)continue
  const first=firstSplit(scene),old=sparse(scene.before),next=sparse(scene.after)
  if(!first&&!differs(old,next))continue
  rows.push({label,uses:scene.after.uses,first,old,next})
 }
 return {fields:'存活小时、危险小时、低饱食小时、木石、送达',rows}
}
export const rehearsalPrompt='行动与验法不能混用输入。x.choices 只含有目标的普通行动距离和探索，0 也是可用，默认不在表中且始终可返回。前往、等待、邀请、交接、取消按条件返回，不查 choices。进食需要 bag>0，入仓会交出食物。grain 是农田产量修正，不是食物。未听说某粮仓时不会知道它。只在确有更好的选择时覆盖本能，别为了行动次数持续探索。若有 lesson，这是本人亲历过且感到不妥的试行。priorTests 仅为此前副本差异，old 和 next 按 fields 排列，first 是首次分道时双方的行动，不是当事人亲历。解释你要纠正的选择和可能的代价，不能把副本中的事件当成记忆。'
