// Real experience can mature after an unsuccessful revision. Retry only
// roads the person actually considered and only after the meal window.
// Trial worlds and absolute directions cannot become part of an action.
import {matchProgram} from './fork-evidence.mjs'
import {compileLearner} from './autodidact.mjs'
import {observations,damage} from './second-thought.mjs'
import {writerGuard} from './counterturn.mjs'
import {checkField} from './field-check.mjs'
import {firstSplit} from './rehearsal.mjs'

export function retrace(change,drafts){
 const prior=change.revisit
 if(!prior)return []
 const plans=[]
 for(const {proposal,proof} of drafts){
  if(proof.task!=='探路'||!prior.paths.includes(proof.order.join('/')))continue
  plans.push({proposal,proof:{...proof,retained:prior.version}})
 }
 return plans
}

// A rival or another resident may have altered the path in the meantime.
// Require the real post-withdrawal observations before making a causal claim.
export function corroborate(a,t,follow,seen){
 if(!a||!follow||a.hours!==48||a.cause||a.switched||t+48!==follow.through)return false
 return Array.isArray(seen)&&seen.length===36&&seen.every((r,i)=>{
  const j=i+13
  return Array.isArray(r)&&r.length===5&&a.route[j]&&a.score[j]&&r[0]===hour(a,j)&&r[1]===a.timeline[j]&&
   r[2]===a.score[j][0]&&r[3]===a.score[j][1]&&r[4]===a.score[j][2]
 })
}
const featureNames={fresh:'新视野',march:'行走耗时',recent:'走过的路',exits:'出口',crowd:'拥挤'}
const lower=new Set(['march','recent','crowd'])
const better=(a,b,k)=>lower.has(k)?a[k]<b[k]:a[k]>b[k]
const prefer=k=>lower.has(k)?'a.'+k+'-b.'+k:'b.'+k+'-a.'+k
const match=(y,z)=>['march','recent','fresh','exits','crowd','grain','land','road','guard','weather','unseen','lee','queue'].every(k=>y[k]===z[k])
const arm=(x,i)=>x.branches[x.plan[i]]??null
const result=q=>({hp:q.score.at(-1)[0],danger:q.danger,loss:damage(q),dead:!!q.cause})
const same=(a,b)=>['route','score','timeline'].every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]))
const hour=(s,i)=>s.route[i][0]+s.route[i][1]*256

// Is a specific earlier fork sufficient to explain the later gain? Never
// attribute a subsequent gift, replacement or another person's work to it.
export function inspectFork(recall,id,scene,walk,report){
 const s=firstSplit(scene),v=recall.lesson.v
 if(!s?.moved||s.hour>12||s.old!=='探路'||s.next!=='探路')return
 const replay=diary=>walk(recall.source,id,{},'check',48,null,true,null,null,{...diary,version:v})
 const rows=[],old=replay({rows})
 if(!same(old,scene.before))throw Error('复查岔路时原路发生了变化')
 const at=scene.at+s.hour
 const picked=rows.find(q=>q.at===at&&q.used)
 if(!picked||picked.output?.action!=='探路')return
 const x=picked.input
 const from=x.nearby.find(q=>q.p===picked.output.target)
 const to=x.nearby.find(q=>q.p===hour(scene.after,s.hour))
 if(!from||!to||from===to||from.p!==hour(old,s.hour)||to.fresh==null)return
 const check=q=>replay({fork:{at,before:from.p,next:q.p}})
 const changed=check(to)
 const proof=report.fork={at,from:from.land,to:to.land,cost:[from.march,to.march],
  old:result(old),one:result(changed),ties:[]}
 // A step only counts after the engine actually let the resident move.
 if(!changed.route[s.hour]||hour(changed,s.hour)!==to.p||changed.cause||changed.switched||
    changed.gifts?.length||changed.danger>=old.danger||damage(changed)>=damage(old)||
    changed.score.at(-1)[0]<old.score.at(-1)[0])return
 proof.supported=true
 const alternatives=[]
 for(const q of x.nearby){
  if(q===to||q===from||!match(to,q))continue
  const other=check(q)
  if(!other.route[s.hour]||hour(other,s.hour)!==q.p)continue
  proof.ties.push(result(other))
  if(other.danger>old.danger||damage(other)>damage(old)||other.cause){
   proof.uncertain=true;alternatives.push(q)
  }
 }
 return {picked,from,to,alternatives}
}

// Derive a *relative* ordering exception from what was visible at the
// first successful fork. No tile, compass direction or fixed hour in
// either program. Limit a disputed rule to a single detour per search.
export function specialize(change,record,sample,proof,schema,span=null,criterion=null){
 if(!sample||!proof?.supported)return
 const {from,to,picked}=sample
 const field=record.order.find(k=>Object.hasOwn(featureNames,k)&&better(to,from,k))
 if(!field||picked.input.food>=22||!picked.input.nearby.every(q=>q[field]!=null)||
    !from.fresh||!to.fresh||!from.exits||!to.exits||to.recent||from.recent||from.fresh<=to.fresh)return
 const parent=compileLearner(change.learn,schema),i=observations(change.facts)
 const group=parent.plan[i],scope=Array.from(parent.plan,(s,k)=>s===group&&!!(k&1)&&!(k&32))
 const guard=writerGuard(scope)
 const once=!!proof.uncertain
 if(span!=null&&(!(schema>=85)||!Number.isSafeInteger(span)||span<0||span>=12||!once))return
 const plan=criterion?matchProgram(criterion,field,lower.has(field)?'<':'>',span):null
 if(criterion&&!plan)return
 const task='x=>{if(x.bag||x.water<22||x.food>=22||x.inSight||x.challenge||x.exchange||'+
  'x.choices["觅食"]!=null||x.choices["取粮"]!=null)return null;'+
  'const opts=x.nearby.filter(q=>!q.recent&&q.fresh>0&&q.exits>0);'+
  'const first=opts.slice().sort((a,b)=>b.fresh-a.fresh)[0];if(!first)return null;'+
  (plan||('const alt=opts.sort((a,b)=>'+prefer(field)+'||b.fresh-a.fresh)[0];'+
  'if(alt.'+field+(lower.has(field)?'<':'>')+'first.'+field+(once?'&&(x.state.__lastFork==null||x.hour-x.state.__lastFork>=48)':'')+')'+
  'return {action:"探路",target:alt.p'+(once?',state:{...x.state,__lastFork:x.hour}':'')+'};'+
  (span==null?'return {action:"探路",target:first.p}}':
    span===0?'return null}':'return x.state.__lastFork!=null&&x.hour-x.state.__lastFork<='+span+'?{action:"探路",target:first.p}:null}')))
 const code='x=>('+task+')(x)??{action:"默认"}'
 const learn='f=>('+guard+')?('+task+'):('+parent.code+'\n)(f)'
 if(learn.length>4500||parent.code.includes('__lastFork'))return
 const next=compileLearner(learn,schema)
 let changed=0
 for(let k=0;k<256;k++)if(arm(next,k)!==arm(parent,k)){
  if(!scope[k])throw Error('改写超出本人这次遇到的情形')
  changed++
 }
 if(!changed||arm(next,i)===arm(parent,i))return
 checkField(code)
 const cue=featureNames[field]
 const summary='饱食低于 22，空手又看不到补给时，比较陌生路口的'+cue+
   '。'+(criterion?'还要看'+criterion.label+'，分不清优劣就不抢先改向。':'')+(span!=null?'平时照旧。改道后'+(span?'最多再探 '+span+' 小时':'立即按原习惯走')+'，两天内只改向一次。':once?'有很像的岔路却更危险，两天内只按新线索改道一次。':'线索没优势时继续找视野更开的路。')
 const why='前十二小时都没吃到东西。等到后来有了结果，只改一个岔路再试。'
 return {proposal:{name:change.from+' · 等到下一顿',method:why+summary,summary,code,learn},
  proof:{task:criterion?'看清岔路':span==null?'重看岔路':'走多远再放手',...(span!=null?{span}:{}),changed,when:guard,why,summary,order:[field,'fresh'],field:cue,once}}
}
