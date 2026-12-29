// Learning *where* to use a proposal. All lessons here are from comparisons,
// never a villager's memory of a future famine. A deterministic learner infers
// a new entry/continuation rule rather than mutating constants in a program.
import {reviewRisk} from './learning.mjs'
import {checkField} from './field-check.mjs'

const signals=[
 ['food<18','饥饿已迫在眉睫',x=>x.food<18],
 ['water<22','缺水',x=>x.water<22],
 ['hp<45','受伤严重',x=>x.hp<45],
 ['bag>0','随身有口粮',x=>x.bag>0],
 ['food<36','饱食偏低',x=>x.food<36],
 ['wood>0','已带木料',x=>x.wood>0],
 ['stone>0','已带石料',x=>x.stone>0],
 ['hp<75','有伤在身',x=>x.hp<75]
]
export const condition=a=>signals.reduce((bits,[,,read],i)=>bits+Number(read(a))*(1<<i),0)
const criteria=mask=>signals.map(([k,s],i)=>({k:'x.'+k,s,n:1<<i})).filter(x=>x.n&mask)
const sets=c=>[['原处境',c],['低粮',c.scarcity],['异地',c.unfamiliar],[c.probe?.test,c.probe],['旧困境',c.lesson]].filter(q=>q[1])
const income=a=>a.delivered+a.relayDelivered
const harm=(b,a)=>a.hours<b.hours||a.cause&&!b.cause||a.danger>b.danger||a.low>b.low||a.dry>b.dry
const win=(b,a)=>!harm(b,a)&&(a.hours>b.hours||a.danger<b.danger||a.low<b.low||income(a)>income(b)||a.work>b.work)
export function contrast(c){
 return sets(c).map(([name,{before:b,after:a,clues}])=>({
  name,clues,loss:!!harm(b,a),gain:a.uses>0&&win(b,a),danger:[b.danger,a.danger],
  hours:[b.hours,a.hours],grain:[income(b),income(a)],work:[b.work,a.work],low:[b.low,a.low]
 }))
}
// Enumerate only distinctions grounded in observable clues. Choose the smallest
// sufficient conjunction; never use the name of a test, map or a person.
function separate(rows){
 const bad=rows.filter(x=>x.loss).map(x=>x.clues)
 const good=rows.filter(x=>x.gain).map(x=>x.clues)
 if(!bad.length||!good.length||bad.concat(good).some(n=>!Number.isInteger(n)))return
 let best
 for(let mask=1;mask<256;mask++){
  const value=bad[0]&mask
  if(!bad.every(x=>(x&mask)===value)||good.some(x=>(x&mask)===value))continue
  const preds=criteria(mask)
  if(!best||preds.length<best.preds.length)best={mask,value,preds}
 }
 if(!best)return
 const {preds,mask,value}=best
 const test=preds.map(({n,k})=>value&n?'('+k+')':'!('+k+')').join('&&')
 const when=preds.map(({n,s})=>(value&n?'':'并非')+s).join('且')
 return {mask,value,test,when}
}

export function improveDraft(source,a,out,c){
 if(!a||a.dead||!c||!reviewRisk(c)||a.policy?.off&&a.method!=='root'&&a.policy.from)return
 const samples=contrast(c)
 const lesson=separate(samples)
 if(!lesson)return
 const old=a.policy&&!a.policy.off?a.policy.code:'x=>({action:"默认"})'
 // During an attempt a retrigger is *not* a new journey. Finish the present
 // plan or explicitly release it. Keep its state separate from the fallback.
 const marker='__route'+(source.reviewSeq||0)
 if(old.includes(marker)||out.code.includes(marker))return
 const code=`x=>{
 const memo=x.state.${marker}||{}
 const fresh=!memo.active
 if(fresh && (${lesson.test})){
  const kept=(${old}
  )({...x,state:memo.base||{}})
  const step=typeof kept==='string'?{action:kept}:kept
  return step.state?{...step,state:{${marker}:{...memo,base:step.state}}}:step
 }
 const result=(${out.code}
 )({...x,state:memo.plan||{}})
 const step=typeof result==='string'?{action:result}:result
 const active=step.action!=='默认'
 return {...step,state:{${marker}:{...memo,active,plan:step.state||memo.plan||{}}}}
}`
 try{checkField(code)}catch{return}
 const avoid='遇到「'+lesson.when+'」先不启动这套办法。已经出发则继续，到原计划主动放手为止。'
 return {lesson,samples,proposal:{...out,name:out.name.slice(0,22)+' · 分开用',code,
  summary:avoid,method:'把试验中获益和受损的经历分开。比较出发前哪些线索足以分辨两者，再把开始行动和继续行动分别处理。'}}
}

// Do not reward a rewrite that merely removed the new behaviour or that
// traded safety for cargo. One new comparison is held out of induction.
export function testDraft(original,revised,unseen){
 const risk=reviewRisk(revised)
 if(risk)return risk
 const old=contrast(original),next=contrast(revised)
 if(!next.some(x=>x.gain))return '收回了新招，却没留下已验证的好处'
 for(const [name,x] of [...sets(revised),...(revised.living?[['照常生活时',revised.living]]:[]),['留出的处境',unseen]]){
  if(harm(x.before,x.after))return name+'出现新的生存损失'
 }
 if(!old.some((x,i)=>x.loss&&!next[i].loss))return '旧试验的失利未消除'
 return ''
}
