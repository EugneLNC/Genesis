// A resident can learn a function that writes a *different* policy after
// experiencing a setback. Only the world supplies the observed facts. Every
// returned program is data, executed exclusively in the normal QuickJS VM.
import {run} from './rules.mjs'
import {checkField} from './field-check.mjs'
import {missedRisk} from './restraint.mjs'
import {pupilEdition,finishPupil} from './pupil.mjs'
import {nextReview} from './automation.mjs'

const fields=['hungry','dry','hurt','turns','wait','ate','delivered','worked']
const bits=f=>fields.reduce((n,k,j)=>n+(f[k]?1<<j:0),0)
const keys=fields.map((k,j)=>k+':!!(i&'+(1<<j)+')').join(',')
export function compileLearner(text,schema=65){
 if(typeof text!=='string'||!text.trim()||text.length>4500)throw Error('请用简短函数写明下次怎样修改行动')
 const code=text.trim().replace(/;$/,'')
 // Materialize a closed function for each class of experience, never a
 // closure over the actual map or a mutable simulation object.
 const output=run(`cases=>{
  const read=Function.prototype.toString
  const build=(${code}
  )
  let issue=''
  const valid=(o,k)=>{
   const ok=Object.prototype.hasOwnProperty.call(o,k)
   if(!ok&&typeof k==='string')issue=k||'(空)'
   return ok
  }
  const guard={get(o,k){valid(o,k);return o[k]},has:valid}
  const branches=[]
  const plan=cases.map(i=>{
   const rule=build(new Proxy(Object.freeze({${keys}}),guard))
   if(rule==null)return '-'
   if(typeof rule!=='function')throw Error('改法必须返回行动函数或 null')
   const source=read.call(rule)
   let id=branches.indexOf(source)
   if(id<0)id=branches.push(source)-1
   if(id>9)throw Error('请归并相似的修改')
   return ''+id
  }).join('')
  if(issue)throw Error('改法未提供线索 '+issue.slice(0,36))
  return {plan,branches}
 }`,Array.from({length:256},(_,i)=>i))
 if(!output||!/^[0-9-]{256}$/.test(output.plan)||!Array.isArray(output.branches)||!output.branches.length||
    new Set(output.plan).size<2||output.branches.some(s=>typeof s!=='string'||s.length>3600)||
    [...output.plan].some(i=>i!=='-'&&!output.branches[i]))throw Error('不同亲历应能产生不同改法')
 for(const branch of output.branches)checkField(branch,true,schema)
 return {code,plan:output.plan,branches:output.branches}
}

export function attachLearner(evaluator,out,prior,schema=65){
 if(!evaluator)return
 const last=prior?.writer
 let next=last,issue
 if(out.learn!=null){
  try{next=compileLearner(out.learn,schema);delete evaluator.writerError}
  catch(e){issue=e.message}
 }
 if(next){
  const {code,branches,plan}=next
  const program=(v,i)=>v?.branches[v.plan[i]]||null
  let changed=0
  for(let i=0;i<256;i++)changed+=Number(program(last,i)!==program(next,i))
  evaluator.writer={code,branches,plan,previous:last?.code,changed}
 }
 if(issue)evaluator.writerError={reason:issue,draft:String(out.learn).slice(0,4500)}
}

export const learnPrompt=`还要写 learn 字段。learn 是一段纯 JS 函数字符串，会在本人将来真的试行受挫后自动生成一条改法，无需再请求模型。它读到的 f 只有与 audit 相同的8项布尔经历，选择返回一段独立的 x=>行动 函数，或 null 表示不改。返回的函数将被单独取出，不捕获 f 或其他外部变量，运行时读取行动输入 x，返回 null 就退回原行动，返回 {action:'默认'} 则改回本能。举例 "f=>f.turns&&!f.ate?x=>{const q=x.nearby.find(z=>!z.recent);return q&&x.food<34?{action:'探路',target:q.p}:null}:null"。请针对本人的经历设计有区别的条件与改法，检查 previousLearn 和 rejectedLearn，避免复制例子。若发现建议未被执行、试验与实况不一致或转了圈，要设法让下一次选择真正改变。停用或没有新闻都不能算好转。`

// A comparison can finish before its consequences arrive. Keep the
// original incident and watch. Never manufacture a fresh ticket or allow
// another provider call just to reconsider an indecisive twelve hours.
function deferredDraft(w,record,slot,why){
 const x=record.local,q=record.comparison?.lesson,p=record.writerTrial,y=slot.follow
 if(!(w.river?.schema>=80&&record.evaluated&&why&&q?.reproduced&&q.length===12&&
  !x.revisit&&!x.induce&&x.facts?.hungry&&!x.facts.ate&&y?.begin===q.at&&y.from===x.at&&
  record.at<y.begin+49&&p&&!p.later&&p.selected==null&&p.origin===q.at))return
 const tied=p.trials.filter(z=>z.task==='探路'&&z.first?.moved&&z.actual?.uses&&!z.error&&
  ['low','danger','dry','damage','hp'].every(k=>z.actual[k]===p.prior[k]))
 if(tied.length)return {started:record.at,paths:tied.slice(0,3).map(z=>z.order.join('/'))}
}
function secondLook(w,a,r,h,j,x){
 const p=x.attempt,y=j.follow
 if(!(w.river?.schema>=80&&p?.waitForMeal&&p.next&&p.at===h.end&&p.why&&
   h.end===(r.until??r.t)&&j.version===a.method&&a.policy?.off&&!a.idea&&!a.evidence&&
   y?.begin===h.begin&&y.from===h.end&&y.through===y.stop&&y.done==='看满两天'&&
   y.seen?.length===36&&y.stop===h.begin+48&&w.t>y.stop&&(y.low>=3||y.hurt>0)))return
 return {version:p.next,paths:p.waitForMeal.paths,through:y.through,
  low:y.low,danger:y.danger,hurt:y.hurt,hp:Math.round(y.hp),food:Math.round(y.food),meal:y.meal?.at??null}
}
function edition(w,a,r){
 if(a.policy?.from)return pupilEdition(w,a,r)
 if(a.dead||!['策略失效','试行受挫'].includes(r.cause))return
 const v=r.failedVersion||r.method
 const entry=w.reviewRuns?.[v],j=entry?.evaluator,x=j?.writer
 if(!x||x.attempt&&!(w.river?.schema>=55)||j.person!==a.id||j.life!==a.life||j.version!==v)return
 const h=w.river?.schema>=60?
  j.history?.findLast(item=>item.real&&(item.used||item.miss&&item.requested)&&
   (r.cause==='策略失效'?item.end<=(r.until??r.t)&&item.used:item.end===(r.until??r.t)&&item.requested)):
  j.history?.findLast(item=>item.real&&item.used&&item.requested)||j.history?.findLast(item=>item.real&&item.used)
 if(!h||h.end-h.begin!==12||h.end>w.t)return
 const revisit=secondLook(w,a,r,h,j,x)
 if(!revisit&&x.attempt&&h.end<=x.attempt.at)return
 const branch=x.plan[bits(h.facts)]
 if(branch==='-'||!x.branches[branch]){
  // A gap in one's own writer is not a new instruction. It grants only
  // permission to investigate the exact, settled decision in private.
  if(!(w.river?.schema>=70&&h.used&&a.method===v&&a.policy?.code&&h.end===(r.until??r.t)&&
       (h.facts.hurt||h.facts.hungry&&!h.facts.ate&&h.low>=3)))return
  return {from:v,at:h.end,kind:r.cause,arm:-1,induce:true,facts:{...h.facts},source:'x=>null',learn:x.code}
 }
 return {from:v,at:h.end,kind:r.cause,arm:Number(branch),...(revisit?{revisit}:{}),facts:{...h.facts},source:x.branches[branch],learn:x.code}
}
export function localRevision(w){
 if(!(w.river?.schema>=37)||!w.reviewRuns&&!(w.river?.schema>=72)||!w.requests.length||w.fixedRoutines)return
 const ready=nextReview(w,0,(a,r)=>!!edition(w,a,r),true)
 if(!ready)return
 const a=w.people[ready.id-1]
 const r=w.requests.find(r=>r.key===ready.incidentKey)
 if(!r||a?.id!==ready.id||a.life!==ready.life)return
 const change=edition(w,a,r)
 return change?{...ready,lane:'自修',change}:undefined
}

export function revisionProgram(w,a,change,origin){
 if(!change||!origin.lesson||origin.lesson.end!==change.at||origin.lesson.v!==change.from)
  throw Error('这次经历已经改变，保留旧策略')
 const base=a.policy&&!a.policy.off?a.policy.code:'x=>({action:"默认"})'
 if(change.induce)return {name:change.from+' · 查找失误',code:base,method:'旧学法没有写出新行动，先核对自己走过的每一步。',summary:origin.lesson.detail}
 const code='x=>{const newStep=('+change.source+'\n)(x);return newStep==null?('+base+'\n)(x):newStep}'
 return {name:change.from+' · 亲历修订',code,method:'按本人的实况判断要保留哪些分支，并重演失利的一段时间。',
  summary:'第 '+change.at+' 时，'+origin.lesson.detail+'。采用 '+change.from+' 留下的第 '+(1+change.arm)+' 种改法试走，其他时候沿用当前办法。',
  recipe:a.policy&&!a.policy.off?a.policy.recipe:null}
}
export function noteRevision(w,record,next,why){
 const draft=record?.local
 if(!draft)return
 if(draft.pupil)return finishPupil(w,w.people[record.person-1],record,next,why)
 const slot=w.reviewRuns?.[draft.from]?.evaluator
 if(!slot?.writer||slot.person!==record.person||slot.life!==record.life)return
 if(w.river?.schema>=55&&slot.writer.attempt){
  const list=slot.writer.earlier??=[]
  list.push(slot.writer.attempt)
  if(list.length>5)list.shift()
 }
 const waitForMeal=deferredDraft(w,record,slot,why)
 if(waitForMeal){
  const r=w.requests.find(o=>o.key===record.failure?.key&&o.id===record.person&&o.life===record.life&&
   o.method===slot.version&&(o.until??o.t)===draft.at)
  // Only this same episode should wait for the observations. Other risks,
  // especially injury or a new shortage, can still request help.
  if(r)r.observingUntil=slot.follow.stop+1
 }
 slot.writer.attempt={t:w.t,next,why,arm:draft.arm,at:draft.at,
  ...(waitForMeal?{waitForMeal}:{}),...(draft.revisit?{revisited:draft.revisit.version}:{})}
}

// Only promote an unaided rewrite after an actual, relevant improvement.
// The inherited writer does not grade itself or change safety thresholds.
import {survivalLoss} from './exposure.mjs'
export function revisionRisk(c){
 if(!c?.lesson)return '缺少旧困境对照'
 if(c.inductionOnly)return c.inductionOnly
 const {before:b,after:a}=c.lesson
 // Returning 默认 can be a deliberate removal of a harmful action.
 // Count it only if QuickJS ran AND the settled action/route changed.
 if(!(a.uses||a.delegated)||!c.lesson.first)return '没有改变旧困境中的实际选择'
 if(c.lesson.reproduced!==true)return '未能重现上次的实际经历'
 const omission=missedRisk(c)
 if(omission)return omission
 if(survivalLoss(b,a))return '旧困境中生存受损'
 if(!(c.lesson.followed&&c.later||a.danger<b.danger||a.low<b.low||a.dry<b.dry||a.hours>b.hours||
   a.delivered+a.relayDelivered>b.delivered+b.relayDelivered||a.work>b.work||
   a.turns<b.turns||a.wait<b.wait||a.score.at(-1)[0]>b.score.at(-1)[0]))
  return '改变了行动，但没有减轻旧困境或提高产出'
 for(const s of [c,c.scarcity,c.unfamiliar,c.probe,c.rival,c.living]){
  if(!s)continue
  if(survivalLoss(s.before,s.after))
   return '其他处境下的生存表现下降'
 }
 return ''
}
