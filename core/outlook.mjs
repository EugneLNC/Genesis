// When a short test cannot distinguish two hungry searches, extend the
// observation, not the risky action. Both travellers keep the usual stop
// rules. The next 36 hours include the consequences of stopping.
import {distinguish,testOrder} from './fork-evidence.mjs'
import {compileLearner} from './autodidact.mjs'
import {checkField} from './field-check.mjs'
import {observations,damage,receipt,preferable} from './second-thought.mjs'
import {firstSplit} from './rehearsal.mjs'
import {retrace,corroborate,inspectFork,specialize} from './later-fork.mjs'

const rest='x=>({action:"默认"})'
const alternatives=[
 ['回熟悉的粮仓附近打听','x.sites.find(z=>z.k==="store"&&z.actions.includes("入仓"))'],
 ['沿途拜访见过的田地','x.sites.filter(z=>z.k==="farm"&&!z.source).sort((a,b)=>a.d-b.d)[0]'],
 ['走近信得过且有余粮的人','x.peers.find(z=>z.trust>=40&&z.bag>0&&z.food>40)']
]
export function longerRoutes(a,change){
 if(!a||a.dead||a.policy?.from||!change?.facts?.hungry||change.facts.ate||!change.learn)return []
 const prior=compileLearner(change.learn)
 const row=observations(change.facts)
 const pick=(x,i)=>x.branches[x.plan[i]]
 if(pick(prior,row)!==change.source)return []
 const base=a.policy&&!a.policy.off?a.policy.code:rest
 const drafts=[]
 for(const [meaning,guide] of alternatives){
  // The program must release the traveller after one leg, even when the
  // landmark disappeared. There is never an order to grant food.
  const patch='x=>{const t=x.state.__seekFrom;'+
   'if(x.food>=36||x.bag||x.water<24||x.inSight||x.choices.取粮!=null||x.choices.觅食!=null||t!=null&&x.hour-t>=12)return null;'+
   'const q='+guide+';return q&&q.d>=2?{action:"前往",target:q.p,state:{...x.state,__seekFrom:t??x.hour}}:null}'
  const learn='f=>f.hungry&&!f.ate?('+patch+'):('+prior.code+'\n)(f)'
  const code='x=>('+patch+')(x)??('+base+'\n)(x)'
  let changed=0
  try{
   if(code.length>14000||base.includes('__seekFrom'))continue
   checkField(code)
   const candidate=compileLearner(learn)
   for(let i=0;i<256;i++)changed+=Number(pick(candidate,i)!==pick(prior,i))
   if(!changed||pick(candidate,row)===change.source)continue
  }catch{continue}
  const why='挨饿时没能吃上东西，头十二小时看不出下一顿饭在哪里'
  const summary=meaning+'，不保证有粮。最多只试走十二小时，之后继续观察一天半。'
  const proposal={name:change.from+' · 再看一顿饭',code,learn,summary,method:why+'。'+summary,
   recipe:a.policy&&!a.policy.off?a.policy.recipe:null}
  drafts.push({proposal,proof:{task:'找饭',why,when:'f.hungry&&!f.ate',order:[meaning],changed,summary}})
 }
 return drafts
}

// Strictly better than both a prior trial and a route left to instinct.
// A meal is counted by the traveller's actual nutrition after a tick.
export function inspectTail(q){
 const meal=q.score.findIndex((row,i)=>i>0&&row[1]>q.score[i-1][1]+8)
 return {...receipt(q),hours:q.hours,meal:meal>0?meal:null,how:meal>0?q.timeline[meal]:undefined}
}
const stable=(b,a)=>!a.cause&&a.hours>=b.hours&&a.danger<=b.danger&&a.low<=b.low&&
 a.dry<=b.dry&&damage(a)<=damage(b)&&a.score.at(-1)[0]>=b.score.at(-1)[0]
function offered(scene){
 const {before:b,after:a,neutral:n,at}=scene
 if(!a.uses||!firstSplit(scene)||a.withdrawn&&a.withdrawn.at-at<12)return
 const next=inspectTail(a)
 if(!next.meal)return
 for(const x of [b,n]){
  if(!stable(x,a)||a.danger>=x.danger||next.meal>=(inspectTail(x).meal??Infinity))return
 }
 return [b.danger-a.danger,b.low-a.low,damage(b)-damage(a),-next.meal]
}

const table=s=>({before:inspectTail(s.before),after:inspectTail(s.after),neutral:inspectTail(s.neutral)})
const sameTrace=(a,b)=>['route','timeline','score'].every(k=>JSON.stringify(a[k])===JSON.stringify(b[k].slice(0,a[k].length)))

// The lesson is already verified. Only consult a period that elapsed by
// request time. We simulate the alternatives independently and never
// advertise the unobserved portion of the baseline as recorded history.
export function continueLesson(source,id,change,old,recall,report,version,walk,advance,drafts=[]){
 if(!(source.river?.schema>=50&&old.reproduced&&old.length===12&&source.t>=old.at+49&&
      old.before.low&&old.after.low&&!old.before.cause&&!old.after.cause))return
 const owner=source.people[id-1]
 const again=change.revisit
 const plans=again?retrace(change,drafts):longerRoutes(owner,change)
 if(!plans.length)return
 const log=report.later={length:48,extra:36,runs:[]}
 if(again)log.observed=again
 let winner,prior,rank
 for(const {proposal,proof} of plans){
  const r={...proof,learn:proposal.learn,code:proposal.code}
  const i=log.runs.push(r)-1
  try{
   const sim=walk(recall.source,id,proposal,version,48,null,true,prior)
   if(!sameTrace(old.before,sim.before))throw Error('起点与记录不一致')
   if(again&&!corroborate(sim.before,sim.at,again,source.reviewRuns?.[change.from]?.evaluator?.follow?.seen)){
    log.rejected='重走时的后续与本人实际经历有出入，不能认定这段路的影响'
    return
   }
   if(!prior){
    prior=sim
    log.before=inspectTail(sim.before);log.neutral=inspectTail(sim.neutral)
   }
   r.actual=inspectTail(sim.after)
   r.first=firstSplit(sim)
   r.attempted=sim.after.uses>0
   const score=offered(sim)
   if(score&&preferable(score,rank)){
    log.selected=i;winner={proposal,scene:sim};rank=score
   }
  }catch(e){r.error=e.message}
 }
 if(!winner){log.rejected='延长观察后，仍没有更早吃上饭又能减少危险的做法';return}
 if(again){
  try{
   const selected=log.runs[log.selected]
   const sample=inspectFork(recall,id,winner.scene,walk,log)
   if(winner.scene.after.switched||winner.scene.after.gifts?.length)throw Error('后来有同伴分粮或换了办法，不能把结果都算作本人探路的贡献')
   const update=specialize(change,selected,sample,log.fork,source.river.schema)
   if(!update)throw Error('只改一个岔路仍不能说明原因，暂缓改写')
   const {proposal,proof}=update
   const scene=walk(recall.source,id,proposal,version,48,null,true,prior)
   const index=log.runs.push({...proof,code:proposal.code,learn:proposal.learn,
    actual:inspectTail(scene.after),first:firstSplit(scene),attempted:scene.after.uses>0})-1
   if(!offered(scene)||!stable(winner.scene.after,scene.after)||scene.after.switched||scene.after.gifts?.length)
    throw Error('只用当时看得到的线索重新写行动后，好处没有保住')
   log.original=log.selected;log.selected=index
   winner={proposal,scene}
   if((source.river.schema>=85||source.river.practice>=85)&&proof.once&&scene.after.uses>1&&source.people.length<360){
    // No more authority over the journey than was actually demonstrated.
    // The dependency test consults only the first replay. Never fit its
    // horizon on the delayed departure or on a new environment.
    const fit=trimExercise(change,selected,sample,log,Math.max(source.river.schema,source.river.practice||0),scene,
      next=>walk(recall.source,id,next,version,48,null,true,prior))
    if(fit)winner=fit
    if(fit&&(source.river.schema>=86||source.river.practice===86)){
     const better=seekContrast(change,selected,sample,log,fit.scene,
       next=>walk(recall.source,id,next,version,48,null,true,prior))
     if(better)winner=better
    }
   }
   // Never promote an arbitrary sort-order tie after actually witnessing
   // the cost of guessing. Expensive trials beyond our scope also abstain.
   if((source.river.schema>=86||source.river.practice===86)&&proof.once&&
      !(log.distinction?.orders&&log.distinction.selected===log.selected))
     throw Error('同样的岔路也可能有危险。只凭看得见的路况还分不清，保留原来的做法')
  }catch(e){log.rejected=e.message;return}
 }
 // Reserve the next hour. Never tune the submitted program on this probe.
 try{
  const wait=structuredClone(recall.source)
  advance(wait);wait.pending=[]
  const a=wait.people[id-1]
  if(a?.id!==id||a.dead||a.life!==owner.life||a.method!==recall.lesson.v||a.policy?.off||wait.river?.choice)
   throw Error('迟一小时出发的对照无法进行')
  const check=walk(wait,id,winner.proposal,version,48,null,true)
  log.shift={at:wait.t,...table(check)}
  if(!stable(check.before,check.after)||!stable(check.neutral,check.after))throw Error('晚一小时再出发时生存受损')
  if(again&&(!offered(check)||check.after.gifts?.length||check.after.switched))
   throw Error('晚一小时再试没有保住优势')
  log.checked=true
  return winner
 }catch(e){log.rejected=e.message}
}

// Distinguish merely turning at a fork from a course that the resident
// must actively maintain. A shorter intervention must recover EVERY
// location and vital reading. Prior routines remain in charge on both
// sides of the branch. A day or compass direction is never a condition.
export function trimExercise(change,selected,sample,log,schema,scene,run){
 const actual=scene.after
 const i=log.fork.at-scene.at
 if(!(i>=2&&i<=12&&actual.hours===48&&actual.uses>=2&&log.fork.uncertain))return
 const equal=(a,b,j)=>a.route[j]?.[0]===b.route[j]?.[0]&&a.route[j]?.[1]===b.route[j]?.[1]&&
  a.score[j]?.every((x,k)=>x===b.score[j]?.[k])
 for(let j=0;j<i;j++)if(!equal(actual,scene.neutral,j))return
 if(equal(actual,scene.neutral,i))return
 const later=[]
 for(let j=i+1;j<=12;j++)if(actual.timeline[j]==='探路')later.push(j-i)
 if(!later.length)return
 const audit=log.duration={previous:log.selected,uses:actual.uses,at:log.fork.at,tests:[]}
 for(const span of new Set([0,...later.slice(-2)])){
  const row={span}
  audit.tests.push(row)
  try{
   const changeSet=specialize(change,selected,sample,log.fork,schema,span)
   if(!changeSet){row.issue='没有可用的改法';continue}
   const {proposal,proof}=changeSet
   const test=run(proposal),q=test.after
   row.observed=inspectTail(q)
   row.start=q.route.findIndex((_,j)=>!equal(q,scene.neutral,j))
   row.end=q.route.findIndex((_,j)=>!equal(q,actual,j))
   if(!offered(test)||!stable(actual,q)||q.switched||q.gifts?.length||q.uses>=actual.uses||
      q.route.length!==actual.route.length||row.start!==i||row.end!==-1)continue
   audit.chosen=span
   log.selected=log.runs.push({...proof,code:proposal.code,learn:proposal.learn,
    actual:row.observed,first:firstSplit(test),attempted:true})-1
   return {proposal,scene:test}
  }catch(e){row.issue=e.message}
 }
}

// Challenge an apparent success when a different, equally priced turn was
// lethal. First ask what the traveller could tell apart, then re-run their
// actual program on every ordering and without the proposed evidence.
export function seekContrast(change,selected,sample,log,prior,run){
 const basis=distinguish(sample)
 if(!basis)return
 const proof=log.distinction={from:log.selected}
 try{
  const stricter=specialize(change,selected,sample,log.fork,86,log.duration.chosen,basis)
  if(!stricter)return
  const {proposal}=stricter
  const check=testOrder(proposal.code,sample,basis)
  if(!check){proof.issue='改变路口顺序后，没能凭地形认出原路。';return}
  Object.assign(proof,check)
  const scene=run(proposal),a=scene.after
  if(!offered(scene)||!stable(prior.after,a)||a.uses>prior.after.uses||
   a.switched||a.gifts?.length||!['route','score'].every(k=>JSON.stringify(a[k])===JSON.stringify(prior.after[k]))){
   proof.issue='只看眼前地形时，没能保持原来的收获。';return
  }
  proof.selected=log.selected=log.runs.push({...stricter.proof,code:proposal.code,learn:proposal.learn,
   actual:inspectTail(a),first:firstSplit(scene),attempted:true})-1
  return {proposal,scene}
 }catch(e){proof.issue=e.message}
}

export function verifyContinuation(c,short){
 const next=c.later
 if(!next||!short?.reproduced||!sameTrace(short.before,next.before)||!sameTrace(short.after,next.after))return false
 return !!offered(next)&&short.after.hours===short.before.hours&&!short.after.cause&&
  short.after.low<=short.before.low&&short.after.danger<=short.before.danger&&
  short.after.dry<=short.before.dry&&damage(short.after)<=damage(short.before)
}
