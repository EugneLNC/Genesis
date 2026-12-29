// Giving the decision back to local instinct is often the right thing.
// We study a prolonged, unresolved shortage during actual handoffs as a
// separate failure mode. A skipped slot, a refusal by the world or an
// unacted thought is never evidence that the proposed action was used.
export function investigate(w,a,offer,begin,z){
 if(!offer?.delegated||!offer.need||offer.opponent||a.dead||a.guide||a.policy?.off||
   a.policy!==offer.policy||a.method!==offer.version||w.fixedRoutines)return
 const student=!!a.policy.from
 if(student){
  if(!(w.river?.schema>=72))return
 }else{
  const e=w.reviewRuns?.[a.method]?.evaluator
  if(!e?.writer||e.person!==a.id||e.life!==a.life||e.version!==a.method)return
 }
 const p=a.policy
 if(!a.evidence&&w.t-(p.lastInquiry??p.since)>=24){
  begin(w,a,p.name,'上次由本能处理',p.summary,student?'同伴':'AI',a.method)
  const q=a.evidence?.assay
  if(q){
   if(z.before)q.food=z.before[0]
   q.last=a.from??a.p
   if(a.vital?.t===w.t-1)q.hp=a.vital.hp
  }
 }
 const trial=a.evidence
 if(trial?.version!==a.method||!trial.assay||trial.source!==(student?'同伴':'AI'))return
 p.lastInquiry=w.t
 const s=trial.assay.handoffs??={food:0,water:0}
 if(offer.need&1)s.food++
 if(offer.need&2)s.water++
}

export function missed(w,a,j,record){
 if(!(w.river?.schema>=60)||!j.writer||record.applied||record.assay.used||record.opportunity?.used||
   a.method!==record.version||!a.policy||a.policy.off||a.policy.from||a.guide||
   a.dead||a.hp<=0||!record.opportunity||record.opportunity.delegated<3)return
 return missedNeed(a,record)
}

export function missedNeed(a,record){
 if(record.applied||record.assay?.used||record.opportunity?.used||!(record.opportunity?.delegated>=3))return
 const turns=record.assay?.handoffs
 if(!turns)return
 const hunger=turns.food>=3&&record.after.low>=6&&a.food<22
 const thirst=turns.water>=3&&record.after.dry>=6&&a.water<22
 if(!hunger&&!thirst)return
 return {hungry:hunger,dry:thirst,times:Math.max(hunger?turns.food:0,thirst?turns.water:0)}
}

// Learn when to question inaction independently of judgments about *actions*.
// A first incident follows the resident's own verdict. A second, independent
// failure of the same kind can overrule "keep" if the resident wrote a branch
// for this situation. Neither path ever opens a new model request.
export function inspectMiss(j,row,index){
 const x=j.writer,code=x.plan[index]
 const matching=j.history?.filter(h=>h.miss&&h.end<=row.begin&&
  (h.miss.hungry&&row.miss.hungry||h.miss.dry&&row.miss.dry))||[]
 row.previous=matching.at(-1)?.end
 row.localOnly=true
 if(!x.branches[code])row.blocked='这套学法没有为此留下改法'
 else if(row.action!=='重想'&&!matching.length)row.blocked='先记下这次，等下一个相似的困境'
 else if(x.attempt?.at>=row.end)row.blocked='这段经历已经试过了'
 else{
  row.requested=true
  if(row.action!=='重想')row.reconsidered=true
  return {version:row.version,detail:row.detail+'。用自己写的分支试另一条路。',penalty:32,keep:true,localOnly:true}
 }
}

export function missedRisk(c){
 const lesson=c.lesson
 if(!lesson?.origin?.miss)return ''
 const {after:a,before:b}=lesson
 if(!a.uses||!lesson.first)return '没有在放手的处境真正试用新做法'
 if(!((lesson.origin.miss.hungry&&a.low<b.low)||(lesson.origin.miss.dry&&a.dry<b.dry)||
   a.hours>b.hours||a.danger<b.danger||a.score.at(-1)[0]>b.score.at(-1)[0]))
  return '新做法尚未缓解当时的短缺'
 return ''
}
