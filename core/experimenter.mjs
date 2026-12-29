// Each personal policy can bring its own evaluator. Only the engine observes
// life events, settles stock or starts model requests. Evaluate an untrusted
// assessor on the complete finite input space once; no script runs on a tick.
import {auditExperience,inheritJudgments,showJudgments} from './self-audit.mjs'
import {hungryReport,sequel} from './aftercare.mjs'
import {run} from './rules.mjs'

const features=['hungry','dry','hurt','turns','wait','ate','delivered','worked']
const modes=['保留','再看','重想']
const tests=['空仓','干渴','伤后','远行']
const description=['挨饿','口渴','受伤','走回头路','等待','吃到东西','交粮','采到木石']
const ordinary=x=>x.hurt?['重想','伤后']:x.dry?['重想','干渴']:x.hungry&&!x.ate?['重想','空仓']:x.wait||x.turns?['再看','远行']:['保留','空仓']
const input=i=>Object.fromEntries(features.map((k,j)=>[k,!!(i&1<<j)]))
const inputs=Array.from({length:256},(_,i)=>input(i))
const index=x=>features.reduce((n,k,j)=>n|(x[k]?1<<j:0),0)
function encode(row){
 if(!Array.isArray(row)||row.length!==2||!modes.includes(row[0])||!tests.includes(row[1]))
  throw Error('验法须返回 [保留、再看或重想，空仓、干渴、伤后或远行]')
 return (modes.indexOf(row[0])*tests.length+tests.indexOf(row[1])).toString(16)
}
const initial={code:ordinary.toString(),table:inputs.map(x=>encode(ordinary(x))).join(''),source:'本地'}
export function compileAudit(code){
 if(typeof code!=='string'||!code.trim()||code.length>3000)throw Error('请用简短函数写验法')
 const props=features.map((k,j)=>k+':!!(i&'+(1<<j)+')').join(',')
 const text=code.trim().replace(/;$/,'')
 // Missing clues used to be silently false, even when all 256 results
 // looked valid. Check actual reads (including short-circuited branches),
 // not just property names found by parsing the source.
 const rows=run(`xs=>{
  let invalid=''
  const requireKey=(o,k)=>{
   if(typeof k==='string'&&!Object.prototype.hasOwnProperty.call(o,k))invalid ||= k||'(空)'
   return Object.prototype.hasOwnProperty.call(o,k)
  }
  const guard={get(o,k){requireKey(o,k);return o[k]},has:requireKey}
  const rows=xs.map(i=>(${text}
  )(new Proxy(Object.freeze({${props}}),guard)))
  if(invalid)throw Error('验法未提供线索 '+invalid.slice(0,36))
  return rows
 }`,inputs.map((_,i)=>i))
 if(!Array.isArray(rows)||rows.length!==256)throw Error('缺少某种处境的判断')
 return {code:text,table:rows.map(encode).join(''),source:'AI'}
}
export function readAudit(program,x){
 const value=parseInt(program.table[index(x)],16)
 return {action:modes[Math.floor(value/tests.length)],test:tests[value%tests.length]}
}
const changed=(a,b)=>inputs.reduce((n,_,i)=>n+Number(a.table[i]!==b.table[i]),0)
// The tables are copied into the version register, never shared between
// people. At revival the older life is intentionally ineligible.
export function chooseAudit(w,a,out,origin){
 const runs=w.reviewRuns||{}
 const previous=runs[origin.failedVersion]?.evaluator||runs[origin.previousVersion]?.evaluator
 const own=previous&&previous.person===a.id&&previous.life===a.life
 const old=own?previous:initial
 let candidate=old,error,synonym
 if(out.audit!=null){
  try{candidate=compileAudit(out.audit)}
  catch(e){
   error=e.message
   // Normalize the returned label only. Check every input again, rejecting
   // unknown observations and any malformed branch that remains.
   if(w.river?.schema>=58&&error.startsWith('验法须返回')&&typeof out.audit==='string'&&out.audit.includes('再想')){
    const original=out.audit.trim().replace(/;$/,'')
    try{
     candidate=compileAudit('x=>{const r=('+original+'\n)(x);return Array.isArray(r)&&r.length===2&&r[0]==="再想"?["重想",r[1]]:r}')
     synonym=out.audit;error=undefined
    }catch{}
   }
  }
 }
 const {code,table,source}=candidate
 const prior=own?previous.last:undefined
 const example=prior?.facts||{hungry:a.food<22,dry:a.water<22,hurt:a.hp<45}
 const before=readAudit(old,example),after=readAudit(candidate,example)
 const judge={person:a.id,life:a.life,code,table,source,...(synonym?{synonym}:{}),
  inheritance:own?previous.version:undefined,unchanged:candidate===old,changed:changed(old,candidate),
  oldCode:old.code,sample:{t:prior?.end??w.t,actual:!!prior,facts:example,before,after},
  // An AI must not get to choose favourable conditions for its own validation.
  test:prior?.test||testFor(origin.failure?.cause,a),error,
  ...(error?{rejected:String(out.audit).slice(0,3000)}:{})}
 if(w.river?.schema>=55&&own){
  inheritJudgments(judge,previous,candidate===old)
  judge.changed=changed(old,judge);judge.sample.after=readAudit(judge,example)
 }
 return judge
}
// A written description can be missing even though the new decision
// function has passed the complete table. Derive only aggregate facts,
// never infer the model's intent or share the resident's personal case.
export function describeAudit(j){
 if(!j||j.source!=='AI'||j.error||j.unchanged||j.table?.length!==256)return
 let rethink=0,watch=0
 for(const digit of j.table){
  const action=Math.floor(parseInt(digit,16)/tests.length)
  rethink+=Number(action===2);watch+=Number(action===1)
 }
 return '系统据验法程序整理。256 种经历中，'+rethink+' 种会提议重想，'+watch+' 种会继续观察，其余保留原办法。'
}
function testFor(cause,a){
 if(cause==='生命垂危'||cause==='部落冲突')return '伤后'
 if(cause==='口渴'||a.water<22)return '干渴'
 if(['搬运困难','交接失约','渡口断供'].includes(cause))return '远行'
 return '空仓'
}

export function startAssay(a,recordRun=false){
 return {hp:a.hp,food:a.food,last:a.p,back:-1,turns:0,wait:0,ate:0,hurt:0,used:0,...(recordRun?{course:[]}: {})}
}
export function watchAssay(a,z,q){
 if(a.p!==q.last){
  if(a.p===q.back)q.turns++
  q.back=q.last;q.last=a.p
 }else if(a.act==='等待'||a.act?.startsWith('排队'))q.wait++
 if(z.policyChoice)q.used++
 if(q.course)q.course.push([a.p,a.act,Math.round(a.hp),Math.round(a.food),Math.round(a.water)])
 if(a.food>q.food+8)q.ate++
 if(q.hp>a.hp)q.hurt+=q.hp-a.hp
 q.hp=a.hp;q.food=a.food
}
export const experimentName='试行受挫'
import {missed,inspectMiss} from './restraint.mjs'
export function assessField(w,a,entry,record){
 const j=entry?.evaluator,q=record.assay
 if(!j||!q||j.person!==a.id||j.life!==a.life||record.version!==j.version||
    record.why!=='观察结束'||record.after.hours<12||w.fixedRoutines)return
 const miss=missed(w,a,j,record)
 if(!miss&&(!record.applied||!q.used))return
 const r=record.after
 const facts={hungry:r.low>=3,dry:r.dry>=3,hurt:q.hurt>0,turns:q.turns>=2,
  wait:q.wait>=3,ate:q.ate>0,delivered:r.delivered+r.handoffs>0,worked:r.wood+r.stone>0}
 const real=facts.hungry||facts.dry||facts.hurt||facts.turns||facts.wait
 const {action,test}=readAudit(j,facts)
 const signals=features.flatMap((k,i)=>facts[k]?[description[i]]:[])
 const detail='低饱食 '+r.low+' 时，缺水 '+r.dry+' 时，受伤 '+Math.ceil(q.hurt)+' 点，折返 '+q.turns+' 次，等待 '+q.wait+' 时'
 const row={...(q.course?{course:q.course}:{}),begin:w.river?.schema>=37?w.t-r.hours:record.t,end:w.t,used:q.used,facts,signals,detail,action,test,low:r.low,dry:r.dry,real}
 // Preserve the original verdict. Its consequences may change the next
 // assessment but never trigger a second request for this observation.
 let request
 if(miss){
  row.version=record.version
  row.miss=miss
  row.detail+='。紧缺时 '+miss.times+' 次把选择交给本能，始终未执行新行动'
  request=inspectMiss(j,row,index(facts))
 }else{
  if(w.river?.schema>=55)auditExperience(j,row,record,q)
  hungryReport(w,a,j,row)
 }
 j.last=row;j.seen=(j.seen||0)+1
 const rows=j.history??=[]
 rows.push(row)
 if(rows.length>6)rows.shift()
 if(miss)return request
 if(action==='再看'&&real&&a.method===record.version&&!a.policy?.off&&!entry.rollback){
  // Observe a later real attempt. Do not spend money on another look.
  a.policy.lookAgain=true
 }
 // A useful task and a serious injury can coexist. A local replay can
 // challenge an optimistic verdict without rewriting it or requesting a
 // model. New action *and* learning code still need independent trials.
 const mixed=w.river?.schema>=71&&action!=='重想'&&j.writer&&a.policy&&!a.policy.from&&
  !a.guide&&q.course?.length===12&&q.used>=2&&q.hurt>=10&&
  (facts.ate||facts.delivered||facts.worked)
 if(action!=='重想'&&!mixed)return
 if(!real){row.blocked='没有观察到困境';return}
 if(a.dead||a.hp<=0||entry.rollback||a.retracted===record.version||a.policy?.off||a.method!==record.version){
  row.blocked='试行已结束或已回退'
  return
 }
 let localOnly=!!mixed
 if(j.review||mixed&&j.inquiry){
  const x=j.writer,slot=x?.plan?.[index(row.facts)]
  // A reviewed version may have a *new* experience later. Reuse its
  // own compiler locally. It must never queue another paid call for it.
  if(!(w.river?.schema>=55&&row.begin>=Math.max(j.review||0,mixed&&j.inquiry||0)+12&&(x?.branches?.[slot]||mixed)&&
      (!x.attempt||x.attempt.at<row.end)&&!a.policy?.from)){
   row.blocked=w.river?.schema>=55?'这版已提请过再议，尚无新的亲历改法':'这版已有一次再议';return
  }
  row.localOnly=localOnly=true
 }
 // Triage, expiry and regular generation controls remain in force.
 if(mixed){
  row.localOnly=true
  row.requested=true
  row.objection='有收获，也受了伤。先保留原判断，只在副本里找找是哪一步出了问题。'
  j.inquiry=w.t
  return {version:record.version,detail:detail+'。'+row.objection,penalty:30,keep:true,localOnly:true}
 }
 j.review=w.t
 row.requested=true
 return {version:record.version,detail:detail+'。本人提出重想，下一次加试「'+test+'」。',penalty:32,keep:true,...(localOnly?{localOnly:true}:{})}
}
export function publicAudit(value){
 if(!value)return
 const {table,writer,notebook,...brief}=value
 if(value.follow?.seen){const {seen,...follow}=value.follow;brief.follow=follow}
 const local=showJudgments(value)
 if(local)brief.judgments=local
 if(writer){
  const {branches,plan,...show}=writer
  brief.writer={...show,count:branches.length}
 }
 return brief
}
export function auditContext(value){
 if(!value)return
 const {course,...last}=value.last||{}
 const learned=showJudgments(value)
 return {version:value.version,code:value.code,...(learned?{personalAmendment:learned.edits.at(-1)}:{}),...(value.follow?{follow:sequel(value)}:{}),last:value.last?last:undefined,seen:value.seen,error:value.error,rejected:value.rejected,
  learn:value.writer?.code,writerError:value.writerError}
}
export const auditPrompt='另给 audit 字段，写成 x=>[判断,加试] 的 JS 字符串。每次实际试行满12小时才使用。x 与行动输入不同，不含 sites、low 或坐标。x 只有布尔线索 hungry(低饱食至少3小时)、dry(缺水至少3小时)、hurt(受伤)、turns(折返至少2次)、wait(等候至少3小时)、ate(进食)、delivered(交粮)、worked(采到木石)。判断仅保留、再看或重想，加试仅空仓、干渴、伤后或远行。例 "x=>x.hungry&&!x.ate?[\'重想\',\'空仓\']:[\'再看\',\'远行\']"。检视上一版验法 lastAudit 和实际经历，自己决定何时再想，哪些情形要保留。上次没通过的草稿在 rejectedDraft，须针对原因修正，勿将试跑和没用过的草稿称为亲历。返回完整行动程序和完整验法。'
