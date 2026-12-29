// Was the new route better by itself, or did it give the traveller a
// chance to ask a neighbour? Only the traveller can decline to ask in
// these replicas. A donor still chooses freely and spends a real ration.
import {saferTurn} from './counterturn.mjs'
import {compileLearner} from './autodidact.mjs'
import {observations,receipt,damage} from './second-thought.mjs'
import {checkField} from './field-check.mjs'

const end=q=>q.score.at(-1)[0]
const harmed=(b,a)=>a.hours<b.hours||!!a.cause||a.low>b.low||a.dry>b.dry||a.danger>b.danger||
 damage(a)>damage(b)||end(a)<end(b)
const slot=(f,i)=>f.branches[f.plan[i]]||null
const identical=(a,b)=>['timeline','route','score'].every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]))

// Look only at what this traveller could see on the way, up to the
// first gift. No donor name, identity, coordinates or time in the rule.
// 28 is the minimum trust to consider asking in meal-circle.
export function visibleCompany(notes,at){
 const steps=notes.filter(q=>q.at<=at&&q.used&&q.output?.action==='探路')
 if(!steps.length)return
 const opportunities=steps.map(q=>q.input.peers.filter(p=>p.trust>=28))
 const count=Math.min(...opportunities.map(q=>q.length))
 if(!count)return
 const carrying=opportunities.every(list=>list.some(p=>p.bag>0))
 const guard=carrying?'x.peers.some(p=>p.trust>=28&&p.bag>0)':'x.peers.some(p=>p.trust>=28)'
 const condition=carrying?'看到带粮而且信得过的人':'看到至少一位愿意向其求助的人'
 return {steps:steps.length,count,carrying,guard,condition}
}

// Rebuild only the new branch. Both the action and the program writing it
// have to change together. Compare every other input to the original writer.
export function narrowLesson(proposal,change,scope,schema){
 const learner=compileLearner(proposal.learn,schema),sample=observations(change.facts)
 const source=slot(learner,sample)
 if(!source||!proposal.learn.includes('?('+source+'):')||!proposal.code.startsWith('x=>{const step=('+source+'\n)'))
  throw Error('试过的行动与学习分支没有一一对应')
 const guard='x=>'+scope.guard+'?('+source+')(x):null'
 const code=proposal.code.replace(source,()=>guard),learn=proposal.learn.replace(source,()=>guard)
 checkField(code,false,schema)
 const next=compileLearner(learn,schema)
 for(let i=0;i<256;i++){
  const old=slot(learner,i)
  if(slot(next,i)!==(old===source?guard:old))throw Error('原先其他情形的改法发生变化')
 }
 return {...proposal,code,learn,method:proposal.method+' 独自试走未能受益，记住这次靠过路人相助。',
  summary:scope.condition+'时才试新路。'+proposal.summary}
}

export function reviewMeal(scene,proposal,change,note,schema,replay){
 const {before,after}=scene
 if(!after.gifts?.length||!saferTurn(before,after))return proposal
 const at=after.gifts[0]
 const evidence=note.meal={at,asked:receipt(after)}
 const other=replay(proposal,{alone:true})
 evidence.without={before:receipt(other.before),after:receipt(other.after),
  skipped:other.after.skipped,baseSkipped:other.before.skipped}
 if(other.after.gifts?.length||other.before.gifts?.length||!other.after.skipped)throw Error('未能隔离本人的求助')
 if(harmed(other.before,other.after))throw Error('没有向路人求助时，新路反而伤害了本人')
 if(saferTurn(other.before,other.after)){
  evidence.independent=true
  return proposal
 }
 const notes=[]
 const full=replay(proposal,{notes})
 if(!identical(after,full.after)||!identical(before,full.before)||full.after.gifts?.[0]!==at)
  throw Error('复查时没能重现分粮前后的路线')
 const scope=visibleCompany(notes,at)
 if(!scope)throw Error('这段路上靠分粮才得救，改道前却看不出能向谁求助')
 evidence.company=scope
 const scoped=narrowLesson(proposal,change,scope,schema)
 const guarded=replay(scoped,{}),solo=replay(scoped,{alone:true})
 evidence.checked={after:receipt(guarded.after),solo:receipt(solo.after)}
 if(!identical(before,guarded.before)||!identical(after,guarded.after)||guarded.after.gifts?.[0]!==at||
    !identical(other.before,solo.before)||harmed(solo.before,solo.after)||solo.after.gifts?.length||
    guarded.after.withdrawn||guarded.after.switched||!guarded.after.uses)
  throw Error('加上求助条件后无法保住原本的收获')
 evidence.applied=true
 return scoped
}
