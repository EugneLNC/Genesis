import {pupilReview} from './pupil.mjs'
import {followMeal} from './aftercare.mjs'
import {beginObservation,settleTurn,closeObservation} from './opportunity.mjs'
import {clearSlot} from './roster.mjs'
import {log} from './rules.mjs'
import {assessLesson,tryLesson,withdrawPolicy} from './knowledge.mjs'
import {dist,valid,near} from './web/land.js'
import {startAssay,watchAssay,assessField,experimentName} from './experimenter.mjs'
import {incident,rollback,runOf} from './review.mjs'

const span=12
const labels={food:'缺粮',water:'缺水'}
const tasks=['采木','采石','寻找试验材料','探索','建造']
const avg=x=>Math.round(x*10)/10

export function trace(w,a,type,msg,detail){
 const e=log(w,a.name+' · '+msg,a.id,type,a.p)
 if(detail)e.detail=structuredClone(detail)
 return e
}

// Observations come from settled actions, never from how often a policy fired.
function summarize(rows){
 return {hours:rows.length,low:rows.filter(r=>r[0]<22).length,dry:rows.filter(r=>r[1]<22).length,
  minimum:Math.floor(Math.min(...rows.map(r=>r[0]),100)),pack:avg(rows.reduce((s,r)=>s+r[2],0)/(rows.length||1)),
  wood:rows.reduce((s,r)=>s+r[3],0),stone:rows.reduce((s,r)=>s+r[4],0),
  travels:rows.filter(r=>r[5]).length,detours:rows.filter(r=>r[5]===2).length,
  delivered:rows.reduce((s,r)=>s+(r[6]||0),0),handoffs:rows.reduce((s,r)=>s+(r[7]||0),0),
  received:rows.reduce((s,r)=>s+(r[8]||0),0)}
}
function finish(w,a,why){
 const run=a.evidence
 if(!run)return
 const after=summarize(run.elapsed?a.recent.slice(-run.elapsed):[])
 const result={...run,after,until:w.t,why}
 clearSlot(a,'evidence')
 a.lastResult=result
 const e=trace(w,a,'outcome','「'+run.name+'」'+why+'，观察了 '+after.hours+' 小时'+(run.applied?'':'，尚未触发'),result)
 const policy=result.opportunity&&run.version===a.method?a.policy:null
 if(why!=='被新计划替代')assessLesson(w,a,result)
 if(w.river?.schema>=72&&run.source==='同伴'){
  const ask=pupilReview(w,a,result)
  if(ask)incident(w,a,experimentName,{...ask,seq:e.seq})
 }
 if(result.opportunity)closeObservation(w,a,policy,result,e)
 const entry=runOf(w,a,run.version)
 if(entry&&run.source==='AI'){
  if(!entry.outcome?.applied||a.retracted===run.version)entry.outcome={...result,seq:e.seq}
  if(a.retracted===run.version){
   const detail='实况观察结束，低饱食 '+run.before.low+' → '+after.low+' 小时，缺水 '+run.before.dry+' → '+after.dry+' 小时'
   rollback(w,a,run.version,detail,e.seq)
  }
  if(entry.evaluator){
   const evidence=assessField(w,a,entry,result)
   if(evidence)incident(w,a,experimentName,{...evidence,seq:e.seq})
  }
 }
}
export function startWatch(w,a,name,from,to,source,version){
 finish(w,a,'被新计划替代')
 const run=a.evidence={name,from,to,source,version,t:w.t,life:a.life,before:summarize(a.recent||[]),elapsed:0}
 if(w.river?.schema>=54)beginObservation(a,run)
 trace(w,a,'adapt','试用「'+name+'」 · '+to,run)
 const entry=runOf(w,a,version)
 if(source==='同伴'&&w.river?.schema>=72&&!w.fixedRoutines)run.assay=startAssay(a,true)
 if(source==='AI'&&entry?.evaluator&&w.river?.schema>=31){
  run.assay=startAssay(a,w.river.schema>=37)
  if(a.policy?.lookAgain)delete a.policy.lookAgain
 }
 if(source==='AI'&&entry&&entry.activated==null){
  entry.activated=w.t
  a.reviewing={version,last:a.act}
 }
}
export function markAction(w,a,z){
 const trial=w.trialStats
 const self=trial&&trial.id===a.id&&trial.life===a.life
 const helper=trial&&a.exchange?.peer===trial.id&&a.exchange.life===trial.life&&a.exchange.stage!=='送出'
 // Count real carrier time only, never turn waiting time into delivered food.
 if(trial&&(self&&(['入仓','运粮入仓','邀请','交接'].includes(a.act)||a.act==='等待'&&a.exchange)||
    helper&&['等待','前往','入仓','运粮入仓'].includes(a.act)))trial.carrierHours=(trial.carrierHours||0)+1
 if(z.stockBefore!=null){
  z.delivered=Math.max(0,(w.build[z.target]?.stock||0)-z.stockBefore)
  if(z.delivered&&(self||helper&&a.exchange?.stage==='运送'&&a.exchange.at>trial.start))trial.firstDelivery??=w.t-trial.start
  if(z.delivered&&a.exchange?.stage==='运送'){
   const x=a.exchange
   // Observer-only accounting. A remote sender does not learn of arrival.
   if(w.trialStats?.id===x.peer&&w.trialStats.life===x.life&&x.at>w.trialStats.start)
    w.trialStats.relayDelivered+=Math.min(z.delivered,x.quantity)
   clearSlot(a,'exchange')
  }
 }
 const p=a.policy
 if(self&&trial.focus&&trial.focus.version===a.method){
  if(z.policyChoice)trial.focus.count++
  if(!z.policyChoice&&p?.shore?.at===w.t)trial.focus.shore++
 }
 if(a.reviewing&&!w.fixedRoutines){
  const entry=runOf(w,a,a.method)
  const prev=a.reviewing.last
  if(!entry||a.reviewing.version!==a.method)clearSlot(a,'reviewing')
  else if(z.policyChoice&&a.act!==prev){
   const detail={version:a.method,t:w.t,before:prev,after:a.act,reason:String(z.decision?.reason||'策略选中此行动').slice(0,90)}
   const e=trace(w,a,'practice','执行新策略，上一小时'+prev+'，本小时'+a.act,detail)
   entry.firstChange={...detail,seq:e.seq}
   clearSlot(a,'reviewing')
  }else a.reviewing.last=a.act
 }
 if(z.policyChoice&&p&&!w.fixedRoutines){
  if(p.from){
   const fact=a.beliefs?.find(x=>x.version===a.method)
   if(fact)fact.uses=(p.uses||0)+1
  }
  if(!a.evidence&&(!p.uses||(!p.practiced||a.shortages?.food||a.shortages?.water||p.lookAgain)&&w.t-(p.lastTrial??p.since)>=24)){
   startWatch(w,a,p.name,'此前尚未验证',p.summary,p.from?'同伴':'AI',a.method)
   // Observation may start in the settlement phase of the first action.
   // Preserve the actual start of that hour, including a meal on step one.
   if(w.river?.schema>=47&&a.evidence?.assay&&z.before){
    const assay=a.evidence.assay
    assay.food=z.before[0]
    assay.last=a.from??a.p
    if(a.vital?.t===w.t-1)assay.hp=a.vital.hp
   }
  }
  if(a.evidence?.version===a.method){
   const before=z.before
   if(z.delivered||z.handoff||before&&[a.food,a.water,a.bag,a.wood,a.stone].some((n,i)=>n>before[i]))
    a.evidence.successes=(a.evidence.successes||0)+1
   p.lastTrial=a.evidence.t
  }
 }
 if(w.river?.schema>=54&&p)settleTurn(w,a,z,startWatch)
 const r=a.evidence
 const learned=a.routine?.[z.learned]
 if(learned&&!learned.used){
  learned.used=w.t
  if(r?.version!==z.learned)trace(w,a,'practice','学会后首次用上「'+learned.name+'」 · '+a.act)
 }
 if(!r||r.applied)return
 if(['AI','同伴'].includes(r.source)?!z.policyChoice||a.method!==r.version:z.learned!==r.version)return
 r.applied=w.t
 r.first=z.learned==='route'?'重新选路去'+a.act:a.act
 trace(w,a,'practice','第一次按「'+r.name+'」行动 · '+r.first,r)
}
export function finishLife(w,a){
 if(a.evidence)finish(w,a,'生命结束')
}
export function nextLife(a,erase){
 if(a.policy?.study)delete a.policy.study
 clearSlot(a,'reviewing')
 clearSlot(a,'reviewAfter')
 clearSlot(a,'vital')
 clearSlot(a,'blows')
 for(const k of ['exchange','receipt','consider','withdraw'])delete a[k]
 for(const k of ['recent','evidence','lastResult','interrupted','shortages','lastLearn','supplyTrip','failedSupply','resupply','lastGoal','commute'])delete a[k]
 if(erase){
  clearSlot(a,'beliefs')
  clearSlot(a,'retracted')
  for(const k of ['routine','mind','learned','instructed','project','design','lesson','fallback'])delete a[k]
 }
}

// After a real shortage, add a detour and resume the interrupted goal once supplied.
// No distant item lookup: choose only from this person's observed or shared locations.
export function prepare(w,a,z){
 if(!a.routine||a.kind!=='human'||a.guide||z.emergency||z.foe||z.guided||z.policyChoice||z.e?.action||
    !tasks.includes(z.action)||a.hp<40)return z
 const trip=valid(z.target)?dist(a.p,z.target):5
 if(trip<2&&!a.supplyTrip)return z
 const thirsty=z.e.thirst&&a.routine.water&&a.water<Math.min(90,(trip+6)*z.e.thirst+35)
 const hungry=a.routine.food&&!a.bag&&a.food>60&&!a.load
 let water,food,df=Infinity,dw=Infinity
 if(hungry||thirsty)for(const m of a.memory){
  const d=dist(a.p,m.p)
  if(hungry&&d<df&&(m.k==='bean'||w.custom[m.k]?.food)){df=d;food=m}
  if(thirsty&&d<dw&&(m.k==='water'||w.custom[m.k]?.water)){dw=d;water=m}
 }
 const m=water||food
 if(!m||dist(a.p,m.p)>8||a.failedSupply?.p===m.p&&a.failedSupply.until>w.t){
  clearSlot(a,'supplyTrip')
  return z
 }
 const key=water?'water':'food'
 if(!a.supplyTrip||a.supplyTrip.p!==m.p)a.supplyTrip={p:m.p,until:w.t+9}
 if(w.t>a.supplyTrip.until){
  a.failedSupply={p:m.p,until:w.t+12}
  clearSlot(a,'supplyTrip')
  return z
 }
 return {a,e:z.e,friend:z.friend,learned:key,target:m.p,action:water?'饮水':'觅食',
  reason:'上次'+labels[key]+'，这次先'+(water?'补水':'备一份干粮')+'再'+z.action}
}

function rememberShortage(w,a,key){
 const episodes=a.shortages??={}
 if(a[key]<22){
  if(!episodes[key]){
   episodes[key]={t:w.t,empty:0}
   trace(w,a,'reflection',labels[key]+'，当时正在'+a.act+'，身上有 '+a.bag+' 份粮')
  }
  if(key==='water'||!a.bag)episodes[key].empty++
 }else if(episodes[key]&&a[key]>=42){
  const ep=episodes[key]
  delete episodes[key]
  if(ep.empty<2||a.routine?.[key]||a.age<40)return
  const food=key==='food'
  const name=food?'带粮再出发':'出发前找水'
  const to=food?'远行前先找附近的食物，留一份口粮再动身':'估算路途耗水，出发前先到记得的水边喝足'
  const routine=a.routine??={}
  routine[key]={at:w.t,since:ep.t,name,to}
  a.stories.unshift([w.t,labels[key]+'持续 '+(w.t-ep.t)+' 小时，学会'+name])
  a.stories.length=Math.min(a.stories.length,18)
  // The new routine is retained. It cannot erase an unfinished personal trial.
  if(w.river?.schema>=60&&a.evidence?.source==='AI'){
   trace(w,a,'practice','在试行中也学会了「'+name+'」')
   return
  }
  startWatch(w,a,name,food?'空手出发，途中再找吃的':'口渴后才寻找水源',to,'亲身经历',key)
 }
}

// A previously visited square can be the only quick way back to work.
// Compare visible routes only; never inspect terrain beyond the five-cell view.
export function visibleShortcut(a,target,walk){
 if(dist(a.p,target)>5)return
 const first=new Map([[a.p,null]])
 for(const [p,start] of first){
  for(const q of near(p)){
   if(first.has(q)||dist(q,a.p)>5||!walk(q))continue
   const step=start??q
   if(q===target)return step
   first.set(q,step)
  }
 }
}

function learnRoute(w,a,z){
 if(a.kind!=='human'||z.emergency||z.guided||z.foe||z.research||z.e.action||z.learned||
    !['采木','采石','入仓','觅食','取粮','收割','运粮入仓'].includes(z.action)||a.from===a.p)return 0
 const away=dist(a.p,z.target)>dist(a.from,z.target)
 if(!w.fixedRoutines&&!a.routine?.route&&!a.evidence){
  if(a.commute?.target!==z.target||a.commute.t!==w.t-1)a.commute={target:z.target,misses:0}
  const m=a.commute
  m.t=w.t
  if(away&&++m.misses>=2&&dist(a.p,z.target)<=5&&a.age>=40){
   const name='认路折返',to='去熟悉的地方时，先看清附近哪条路通，必要时走回头路'
   a.routine??={}
   a.routine.route={at:w.t,name,to}
   trace(w,a,'reflection','去'+z.action+'的路上，连续赶路却有两次离目标更远')
   clearSlot(a,'commute')
   return {name,to}
  }
 }
 return away?2:1
}

export function observeResult(w,a,z){
 if(a.kind!=='human'&&!a.evidence)return
 const rows=a.recent??=[]
 const travel=z.learned==='route'?1:learnRoute(w,a,z)
 const received=a.receipt?.t===w.t?a.receipt.quantity:0
 if(a.receipt)clearSlot(a,'receipt')
 rows.push([a.food,a.water,a.bag,a.gainedWood||0,a.gainedStone||0,typeof travel==='number'?travel:2,z.delivered||0,z.handoff||0,received])
 clearSlot(a,'gainedWood');clearSlot(a,'gainedStone')
 if(rows.length>span)rows.shift()
 if(a.aftermath&&!w.fixedRoutines)followMeal(w,a)
 if(a.evidence?.assay)watchAssay(a,z,a.evidence.assay)
 if(a.evidence&&++a.evidence.elapsed>=span)finish(w,a,'观察结束')
 if(a.kind!=='human')return
 if(travel?.name)startWatch(w,a,travel.name,'尽量绕开刚走过的路',travel.to,'亲身经历','route')
 if(a.bag||a.act==='饮水'&&a.water>80)clearSlot(a,'supplyTrip')
 if(a.mind){
  const m=a.mind
  m.mood=a.hp<50?'恐惧':a.food<40||a.water<30?'焦虑':a.project?'专注':a.device?'好奇':'平静'
  if(a.lastGoal&&a.lastGoal!==m.goal)trace(w,a,'intention','改变打算 · '+a.lastGoal+' → '+m.goal)
  a.lastGoal=m.goal
 }
 if(a.project?.work>0){
  if(!a.interrupted&&!a.act.startsWith('试制')&&a.act!=='寻找试验材料'){
   a.interrupted={t:w.t,id:a.project.id}
   trace(w,a,'intention','先去'+a.act+'，保留已投入的 '+a.project.work+' 小时')
  }
 }else clearSlot(a,'interrupted')
 if(!w.fixedRoutines){
  if(a.withdraw){
   if(a.policy&&a.method===a.withdraw){
    if(a.evidence?.version===a.method)finish(w,a,'同伴撤回说法')
    withdrawPolicy(a)
   }
   clearSlot(a,'withdraw')
  }
  rememberShortage(w,a,'food')
  rememberShortage(w,a,'water')
  if(a.consider)tryLesson(w,a,startWatch)
 }
}

export function inner(a,pending){
 const need=a.dead?'':a.food<36?'先找到吃的':a.water<35?'先找到水源':a.hp<50?'先保住性命':
  a.interrupted?'等条件合适，继续未完成的试制':a.project?'想把手里的材料做成工具':
  a.evidence?.to||a.policy?.summary||a.routine?.food?.to||a.routine?.water?.to||a.routine?.route?.to||a.mind?.goal||a.trait
 return {need,pending,watch:a.evidence?{...a.evidence,after:summarize(a.evidence.elapsed?a.recent.slice(-a.evidence.elapsed):[])}:a.lastResult}
}

import {pairedHours} from './exposure.mjs'
export function reviewRisk(comparison){
 if(!comparison)return ''
 for(const set of [comparison,comparison.scarcity,comparison.unfamiliar,comparison.probe,comparison.lesson,comparison.rival,comparison.living]){
  if(!set)continue
  const b=set.before,c=pairedHours(b,set.after)
  const label=set===comparison.living?'照常生活时':set===comparison.rival?'神迹后复试中':set===comparison.lesson?'旧困境中':'试跑中'
  if(c.hours<b.hours||c.cause&&!b.cause)return label+'更早离世'
  if(c.withdrawn&&!(set===comparison.lesson&&set.followed&&comparison.later))return label+'本人观察后放弃了这套做法'
  const limit=comparison.city?Math.max(1,Math.floor((set.length||48)*5/48)):5
  if(set===comparison.living){
   if(c.danger>b.danger+limit)return label+'危险时间增加超过 '+limit+' 小时'
   if(c.low>b.low+limit||c.dry>b.dry+limit)return label+'挨饿或缺水增加超过 '+limit+' 小时'
   if(c.score.at(-1)[0]<b.score.at(-1)[0]-15&&c.hours<=b.hours)return label+'结束时生命降低超过 15 点'
   continue
  }
  const danger=x=>typeof x.exposure==='string'&&/^[0-7]*$/.test(x.exposure)&&Number.isSafeInteger(x.danger)?x.danger:x.score.filter(([hp,f,d])=>hp<40||f<22||d<22).length
  if(danger(c)>danger(b)+limit)return label+'处于危险的时间增加超过 '+limit+' 小时'
 }
 return ''
}
