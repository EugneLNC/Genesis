// Induce a second proposal from a person's own failed attempt at rewriting
// their policy. Candidate builders receive only the verified history of the
// failed lesson. They never receive the next day's events, map or coordinates.
import {compileLearner} from './autodidact.mjs'
import {blankWriter} from './pupil.mjs'
import {checkField} from './field-check.mjs'
const features=['hungry','dry','hurt','turns','wait','ate','delivered','worked']
export const observations=f=>features.reduce((b,k,j)=>b|Number(!!f[k])<<j,0)
const previous=(x,i)=>x.branches[x.plan[i]]??null
const output=(method,patch)=>'x=>{const step=('+patch+'\n)(x);return step==null?('+method+'\n)(x):step}'
export function damage(r){
 let sum=0
 for(let i=1;i<r.score.length;i++)sum+=Math.max(0,r.score[i-1][0]-r.score[i][0])
 return sum
}
const directives={
 separation:'拉开距离',fresh:'多看没去过的地方',guard:'找掩护',exits:'多留退路',
 recent:'少走回头路',march:'少跋涉',crowd:'避开人群'
}
const ascending=new Set(['recent','march','crowd'])
const compare=k=>ascending.has(k)?'a.'+k+'-b.'+k:'b.'+k+'-a.'+k
const describe=order=>order.map(k=>directives[k]).join('、')
const gotMeal=x=>x.timeline.some((a,i)=>i>0&&x.score[i]?.[1]>x.score[i-1][1]+8)
const inspect=x=>x.timeline.some(m=>m?.startsWith('追究 '))
const watch=(a,b)=>b.score.at(-1)[0]-a.score.at(-1)[0]

// Form an exception that applies when the experience repeats. Use the
// previous writer unchanged on every other row. Where two different
// reports select different existing arms, the expression itself preserves
// that distinction. Every new writer is independently compiled on all rows.
export function candidates(a,change,c){
 const {before:b,after:r,reproduced}=c?.lesson||{}
 if(!reproduced||!a||!change?.learn||a.dead)return []
 const blank=blankWriter(a,change)
 if(a.policy?.from&&(!blank||c.lesson.origin?.pupil?.since!==change.pupil.since))return []
 const f=change.facts
 const source=change.learn
 let parent
 try{parent=blank||compileLearner(source)}catch{return []}
 const episode=observations(f)
 if(!blank&&previous(parent,episode)!==change.source)return []
 const base=a.policy&&!a.policy.off?a.policy.code:'x=>({action:"默认"})'
 const options=[]
 const offer=(when,why,advice,guard,order,retreat)=>{
  const pre=retreat?'x.inSight':'!x.inSight&&!x.bag&&x.choices["觅食"]==null&&x.choices["取粮"]==null'
  const task=retreat?'避战':'探路'
  const patch='x=>{if(!('+pre+guard+'))return null;const q=x.nearby.filter(q=>'+
   (retreat?'q.separation>0':'q.fresh>0&&q.exits>0')+').sort((a,b)=>'+order.map(compare).join('||')+')[0];return q?{action:"'+task+'",target:q.p}:null}'
  const learn='f=>('+when+')?('+patch+'):('+parent.code+'\n)(f)'
  const code=output(base,patch)
  try{
   const next=compileLearner(learn)
   let changed=0
   for(let i=0;i<256;i++)changed+=Number(previous(next,i)!==previous(parent,i))
   if(!changed||!previous(next,episode)||previous(next,episode)===change.source)return
   checkField(code)
   const summary=advice+describe(order)+'。'
   const lesson=why+'。'+summary
   const proposal={code,learn,name:change.from+' · '+(retreat?'再议追击':'再议寻路'),summary,
    method:lesson,recipe:a.policy&&!a.policy.off?a.policy.recipe:null}
   options.push({proposal,proof:{task,why,when,changed,order,summary}})
  }catch{} // An invalid branch cannot take part in the contest.
 }
 const costly=damage(b)>0||damage(r)>0
 if(f.hurt&&costly&&(inspect(b)||inspect(r))){
  const spare=gotMeal(b)&&!gotMeal(r)
  const why=(spare?'原来能吃上饭，初稿却错过了这顿饭。':'')+'本人追究过仇敌，期间有受伤的记录'
  const advice=(spare?'先保留进食的机会，':'')+'见到刚交过手的人时，考虑避战。选退路时先'
  const guard=spare?'&&(!x.bag||x.challenge)':''
  const probe=order=>offer('f.hurt',why,advice,guard,order,true)
  probe(['separation'])
  probe(['separation','recent','crowd','fresh'])
  probe(['guard','separation','exits'])
 }
 if((f.hungry||f.turns||f.wait)&&(!f.ate||r.low>=b.low||r.turns>=b.turns)){
  const when=f.hungry?'f.hungry&&!f.ate':f.turns?'f.turns':'f.wait'
  const why=f.hungry?'找吃的时挨了饿':f.turns?'前次寻找补给反复折返':'原地等了好几个小时'
  const advice='手里没吃的，也没看到已知补给点时再改道。优先'
  const probe=order=>offer(when,why,advice,f.hungry?'&&x.food<36':'',order,false)
  probe(['fresh','exits','march'])
  probe(['recent','march','fresh'])
  probe(['crowd','fresh','exits'])
 }
 return options
}

export function receipt(x){
 const y=x.score.at(-1)
 return {hp:y[0],food:y[1],damage:damage(x),danger:x.danger,low:x.low,dry:x.dry,
  ...(x.withdrawn?{withdrawn:x.withdrawn}:{}),turns:x.turns,wait:x.wait,work:x.work,delivered:x.delivered+x.relayDelivered,uses:x.uses}
}
// Prefer surviving and reducing risks over carrying cargo. Every candidate
// must *also* pass the entire independent safety and endorsement checks.
import {pairedHours} from './exposure.mjs'
export function scoreRevision(scene){
 const b=scene.before,a=pairedHours(b,scene.after)
 const loss=damage(b)-damage(a)
 if(a.withdrawn||loss<0||watch(b,a)<0||a.dry>b.dry||a.low>b.low||a.danger>b.danger||a.hours<b.hours||a.cause&&!b.cause||!a.uses)return
 const health=watch(b,a)
 const saved=(b.low-a.low)+(b.dry-a.dry)
 const minutes=(b.turns-a.turns)+(b.wait-a.wait)
 const assets=(a.work-b.work)+(a.delivered+a.relayDelivered)-(b.delivered+b.relayDelivered)
 const score=[a.hours-b.hours,b.danger-a.danger,loss,health,saved,minutes,assets]
 return score.some(x=>x>0)?score:null
}
export function preferable(a,b){
 if(!a)return false
 if(!b)return true
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i]
 return false
}
