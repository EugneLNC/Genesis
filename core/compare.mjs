import {counterTurns,saferTurn} from './counterturn.mjs'
import {continueLesson,verifyContinuation} from './outlook.mjs'
import {cityTrial} from './field-plan.mjs'
import {prepareRoster,clearSlot} from './roster.mjs'
import {serialize,deserialize} from 'node:v8'
// Only the private, read-only input frames of this worker can be cached.
// A typed array may share its backing buffer with the decoder's input.
const images=new WeakMap()
function branch(source){
 const bytes=images.get(source)
 return bytes?deserialize(Buffer.from(bytes)):structuredClone(source)
}
import {reviewMeal} from './shared-meal-review.mjs'
import {abstainInReplay} from './meal-circle.mjs'
import {recallChoices} from './knowledge.mjs'
import {firstSplit,restoreLesson} from './rehearsal.mjs'
import {step,fresh} from './sim.mjs'
import {add} from './world.mjs'
import {condition,improveDraft,testDraft,contrast} from './counterexample.mjs'
import {reviewRisk,startWatch} from './learning.mjs'
import {acceptPolicy} from './ai.mjs'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {X,Y,xy} from './web/land.js'

import {experienced} from './lifeline.mjs'
import {revisionRisk} from './autodidact.mjs'
import {candidates,receipt,scoreRevision,preferable,damage} from './second-thought.mjs'

export function compare(source,id,out,version,hours=48,retired=null,relive=false,prior=null,test=null,diary=null,recheck=null){
 if(recheck&&(!relive||diary||retired||prior||test||hours>12||out.localRoutine))throw Error('求助对照只允许重走同一段本人经历')
 let clues
 const evaluate=(upgrade,neutral=false)=>{
  const w=branch(source)
  if(cityTrial(source))prepareRoster(w)
  const resident=w.people.find(v=>v.id===id)
  if(!resident||resident.dead)throw Error('只能对照仍在世的个体')
  if(test)adapt(w,resident,test)
  if((w.river?.schema||w.terrainTrial)>=43)clues=condition(resident)
  // Hold new local routines constant during the trial of one AI policy.
  const living=relive&&source.river?.schema>=52&&!out.localRoutine
  if(living)delete w.fixedRoutines
  if(!relive){
   w.fixedRoutines=true
   for(const p of w.people)clearSlot(p,'idea')
  }
  let a=resident
  const witness=upgrade&&recheck?.notes?{version,rows:recheck.notes}:!upgrade&&!neutral&&relive?diary:null
  if(witness)recallChoices(w,a.id,a.life,witness)
  const skip=recheck?.alone?abstainInReplay(w,a.id,a.life):null
  const gifts=recheck||relive&&source.river?.schema>=78?[]:null
  if(relive&&(upgrade||neutral)){
   // Do not let the old program's unfinished observation judge its successor.
   delete a.idea;delete a.reviewing;delete a.evidence;delete a.retracted
  }
  const key=out.localRoutine
  if(key){
   if(!a.routine?.[key])throw Error('这个时刻还没有形成这条经验')
   if(!upgrade)delete a.routine[key]
  }else if(upgrade){
   const previous=a.policy
   if(living&&previous&&!previous.off)a.fallback={method:a.method,policy:previous}
   acceptPolicy(w,a,upgrade,upgrade===out?version:upgrade.v)
   if(living)startWatch(w,a,a.policy.name,previous?.name||'基础生存本能',a.policy.summary,'AI',a.method)
  }
  else if(neutral){a.policy=null;delete a.fallback;a.method='root'}
  const start=a.life,t=w.t,actions={},route=[],score=[],timeline=[],uses=a.policy?.uses||0
  const tracking=relive&&a.policy&&!a.policy.off?a.policy:null
  const which=a.method
  const title=a.policy?.name||'本地本能'
  let withdrawn,switched
  const track=(source.river?.schema||source.terrainTrial)>=88
  let exposure=''
  w.trialStats={id,life:start,start:t,relayDelivered:0,...(relive?{auditChoice:true,delegated:0}:{})}
  if(living)w.trialStats.focus={version:which,count:0,delegated:0,shore:0}
  let delivered=0,handoffs=0,received=0,work=0,low=0,danger=0,dry=0,turns=0,wait=0,last=a.p,back=-1
  for(let i=0;i<=hours;i++){
   if(i){
    step(w)
    // A rival miracle commits a new world image. Do not follow the old
    // object for the rest of the trial or count a revived life as survival.
    if(a!==w.people[id-1])a=w.people[id-1]?.id===id?w.people[id-1]:w.people.find(v=>v.id===id)
   }
   // A previously accepted strategy can be voluntarily abandoned when
   // the observation window closes. That is an outcome, not a VM error.
   // Keep the trace and never credit a replacement for its successor.
   const abandoned=tracking?.off||living&&a?.policy?.off&&a.method===which
   if(tracking&&!withdrawn&&!switched&&(abandoned||living&&a?.method!==which)&&a?.life===start&&a.retracted===which){
    const crash=a.stories?.find(s=>s[0]===w.t&&s[1].includes('策略停用'))
    if(crash&&upgrade)throw Error('候选策略在第 '+w.t+' 时失效，已保留旧策略 · '+crash[1])
    if(!crash)withdrawn={at:w.t,why:a.lastResult?.why||'本人撤回',low:a.lastResult?.after?.low}
   }
   if(living&&!withdrawn&&a?.life===start&&a.method!==which&&!switched)
    switched={at:w.t,why:'改试另一套做法'}
   if(!key&&upgrade&&a?.policy?.off&&!withdrawn&&!switched){
    const note=a.stories?.find(s=>s[0]===w.t&&s[1].includes('策略停用'))
    throw Error('候选策略在第 '+w.t+' 时失效，已保留旧策略'+(note?' · '+note[1]:''))
   }
   if(a.dead||a.life!==start)break
   if(i&&witness?.rows&&witness.rows.at(-1)?.at===w.t&&a.method===witness.version&&a.policy?.lastAt===w.t)witness.rows.at(-1).used=true
   if(i&&gifts&&a.assistance?.life===start&&a.assistance.events.some(e=>e.t===w.t&&e.result==='获赠'))gifts.push(w.t)
   if(i){
    actions[a.act]=(actions[a.act]||0)+1
    const r=a.kind==='human'?a.recent?.at(-1):null
    if(r){work+=r[3]+r[4];delivered+=r[6]||0;handoffs+=r[7]||0;received+=r[8]||0}
    if(a.food<22)low++
    if(a.water<22)dry++
    if(a.p!==last){if(a.p===back)turns++;back=last;last=a.p}
    else if(a.act==='等待'||a.act?.startsWith('排队'))wait++
    if(a.hp<40||a.food<22||a.water<22)danger++
    if(track)exposure+=Number(a.hp<40)*4+Number(a.water<22)*2+Number(a.food<22)
   }
   timeline.push(a.act)
   route.push([X(a.p),Y(a.p)])
   score.push([a.hp,a.food,a.water].map(Math.round))
  }
  const end=w.lost.find(e=>e.id===id&&e.life===start)
  const row={name:a.policy?.name||'本地本能',hours:end?end.t-t:hours,cause:end?.cause||'',actions,route,score,timeline,uses:(a.policy?.uses||0)-uses}
  if(track)row.exposure=exposure
  if(gifts?.length)row.gifts=gifts
  if(skip)row.skipped=skip.skipped
  if(withdrawn){row.withdrawn=withdrawn;row.uses=(tracking.uses||0)-uses}
  Object.assign(row,{firstDelivery:w.trialStats.firstDelivery||null,carrierHours:w.trialStats.carrierHours||0,delivered,handoffs,received,work,low,danger,relayDelivered:w.trialStats.relayDelivered})
  if((source.river?.schema||source.terrainTrial)>=43)row.dry=dry
  if(relive)Object.assign(row,{dry,turns,wait,delegated:w.trialStats.delegated})
  if(living){
   // In a social trial someone else may teach the resident a different
   // method. Keep the outcome visible but credit only the original writer.
   const {count,delegated,shore}=w.trialStats.focus
   Object.assign(row,{uses:count,delegated,name:title})
   if(shore)row.shore=shore
   if(switched)row.switched=switched
  }
  if(key){
   row.name=upgrade?out.name:'未采用这条经验'
   row.stock={wood:a.wood,stone:a.stone,bag:a.bag}
   delete row.uses
  }
  return row
 }
 if(diary){
  if(!relive||retired||test||prior||!diary.version)throw Error('请使用本人原有决定复演')
  return evaluate(null)
 }
 const before=prior?.before??evaluate(retired),after=evaluate(out)
 if(out.localRoutine)return {before,after,at:source.t}
 const neutral=prior?.neutral??(retired||source.people.find(v=>v.id===id)?.policy?evaluate(false,true):before)
 return {before,after,neutral,at:source.t,...(clues!=null?{clues}:{})}
}
// New terrain, no private history, no named person or landmark imported.
// The same actor type, temperament and policy are the only transferable inputs.
function away(source,a){
 const w=fresh('empty',(source.seed^0x4bd2)>>>0)
 // Keep the public observation API of the source. Do not carry terrain,
 // memories, other residents, roads or civilisation state between worlds.
 if(source.river)w.terrainTrial=source.river.schema>=37?source.river.schema:true
 const p=xy(X(a.p)>127?75:178,Y(a.p)>127?95:155)
 for(let dx=-8;dx<=8;dx++)for(let dy=-8;dy<=8;dy++){
  const q=p+dx+256*dy
  w.tiles[q]=4;w.items[q]=''
 }
 if(source.species?.[a.kind])w.species={[a.kind]:structuredClone(source.species[a.kind])}
 const resident=add(w,a.kind,p)
 resident.food=67;resident.trait=a.trait;resident.method=a.method
 if(a.policy&&!a.policy.off){
  const {code,name,recipe}=a.policy
  resident.policy={code,name,recipe:structuredClone(recipe),state:{},since:w.t}
 }
 if(resident.kind==='human'){
  resident.bag=2
  const helper=add(w,'human',p+1)
  helper.trait='互助';helper.food=80
  w.build[p+4]={kind:'store',by:resident.id,stock:1}
 }
 for(const d of [-2,256,-256,513,5,-6,765])w.items[p+d]='bean'
 w.tiles[p+3*256]=1
 w.items[p+257]='tree';w.items[p+2]='rock'
 return w
}
function assessment(main){
 const risk=reviewRisk(main)
 const sets=[main,main.scarcity,main.unfamiliar,main.probe,main.lesson,main.living].filter(Boolean)
 const gains=[],opportunities=sets.reduce((n,s)=>n+s.after.uses,0)
 for(const [i,{before:b,after:c,neutral:n}] of sets.entries()){
  if(!c.uses||c.switched||c.withdrawn)continue
  const scene=sets[i]===main.living?'照常生活时':sets[i]===main.lesson?'旧困境':['当前','缺粮','异地',main.probe?.test][i]
  if(c.hours>Math.max(b.hours,n.hours))gains.push(scene+'存活更久')
  if(c.danger<Math.min(b.danger,n.danger)&&c.hours>=Math.max(b.hours,n.hours))gains.push(scene+'危险时间缩短')
  const total=x=>x.delivered+x.relayDelivered
  if(total(c)>Math.max(total(b),total(n)))gains.push(scene+'入仓增加')
  if(c.work>Math.max(b.work,n.work))gains.push(scene+'木石产量增加')
 }
 const status=risk?'存在风险':!opportunities?'尚未验证':gains.length?'有改善':'未见改善'
 return {status,opportunities,gains,summary:risk||gains.join('、')||(opportunities?'已行动，未同时优于原策略和空策略':'所有场景都未触发候选行动')}
}
function adapt(sample,a,test){
 if(test==='空仓'){
  // Keep the last reported stock. The resident cannot know what happened
  // to the remembered depot until they arrive or learn it from someone.
  for(const m of a.memory)if(m.k==='house'&&sample.build[m.p]?.kind==='store')sample.build[m.p].stock=0
 }else if(test==='干渴'){
  a.water=12
 }else if(test==='伤后'){
  a.hp=Math.min(a.hp,35)
 }else if(test==='远行'){
  a.bag=0;delete a.load
  a.memory=a.memory.filter(m=>m.k!=='house'&&m.k!=='bean')
 }else if(test==='低粮'){
  a.food=15;a.bag=0;delete a.load
 }else throw Error('未知的试验处境')
}
// Reuse only exact controls from the same call stack and identical scenario.
// A trial never substitutes a public frame, a sampled district or new weather.
export function compareBoth(source,id,out,version,retired=null,test,recall,base=null){
 if(retired){
  // Restore two fresh programs into copies of the same observed situation.
  // Neither side inherits plan state or an unseen persistence advantage.
  return compare(source,id,out,version,48,retired)
 }
 if(out.localRoutine)return compare(source,id,out,version)
 const large=cityTrial(source),hours=large?12:48
 const walk=(trial,past,living=false)=>{
  const scene=compare(source,id,out,version,hours,null,living,large?past:null,trial)
  if(large||living)scene.length=hours
  return scene
 }
 const main=walk(null,base)
 if(large)main.city={hours,people:source.people.length}
 main.scarcity=walk('低粮',base?.scarcity)
 main.unfamiliar=compare(away(source,source.people.find(v=>v.id===id)),1,out,version)
 if(source.river?.schema>=52)main.living=walk(null,base?.living,true)
 if(test&&source.river?.schema>=31)main.probe={...walk(test,base?.probe),test}
 if(recall){
  const {lesson,source:old}=recall
  const a=old.people.find(p=>p.id===id)
  const span=lesson.end-lesson.at
  if(!a||a.life!==lesson.life||a.method!==lesson.v||lesson.person!==id||lesson.at!==old.t||
    source.people.find(p=>p.id===id)?.life!==a.life||lesson.end>source.t||!(span>=1&&span<=12))
   throw Error('旧困境与当事人不符')
  const replay=old.river?.schema>=37
  const result=main.lesson={...compare(old,id,out,version,span,null,replay,large?base?.lesson:null),length:span,origin:lesson}
  result.first=firstSplit(result)
  if(replay&&recall.course){
   const path=result.before
   result.reproduced=recall.course.length===span&&recall.course.every(([p,act,...score],i)=>
    path.timeline[i+1]===act&&path.route[i+1][0]===X(p)&&path.route[i+1][1]===Y(p)&&
    score.every((v,k)=>path.score[i+1][k]===v))
  }
 }
 main.assessment=assessment(main)
 return main
}
// The rehearsal starts eight hours later than the examples and cannot
// influence the choice of clues or the program. Any failed control vetoes it.
// This is a counterfactual continuation, not a claim about the future.
export function audition(source,id,out,version,retired,test,recall){
 const c=compareBoth(source,id,out,version,retired,test,recall)
 const a=source.people.find(p=>p.id===id)
 const candidate=improveDraft(source,a,out,c)
 if(!candidate)return c
 const {lesson,samples,proposal}=candidate
 const note=c.renewal={lesson,samples,proposal}
 try{
  const n=compareBoth(source,id,proposal,version,null,test,recall,c)
  note.results=contrast(n)
  if(reviewRisk(n)){note.rejected=reviewRisk(n);return c}
  const w=structuredClone(source)
  for(let i=0;i<8;i++){
   step(w);w.pending=[]
   if(w.river?.choice){note.rejected='等待继承选择';return c}
  }
  const b=w.people.find(p=>p.id===id)
  if(!b||b.dead||b.life!==a.life||b.method!==a.method||!!b.policy?.off!==!!a.policy?.off){
   note.rejected='留出的处境中本人或已用策略发生了变化'
   return c
  }
  const length=c.city?12:36
   n.control={...compare(w,id,proposal,version,length),length}
  note.control=contrast(n.control)[0]
  const reason=testDraft(c,n,n.control)
  if(reason)note.rejected=reason
  else note.result=n
 }catch(e){note.rejected=e.message}
 return c
}

import {pairedHours,survivalLoss} from './exposure.mjs'
// A rejected writer may itself be edited. Generate a few alternative
// programs from the record of a setback, rank on the original incident
// only, then give the winner one chance on independent situations.
export function improveWriter(source,id,out,version,retired,test,recall,kind,change){
 const c=compareBoth(source,id,out,version,retired,test,recall)
 if(change?.pupil)c.inductionOnly='只向老师学了行动，怎样改要自己试'
 else if(change?.induce)c.inductionOnly='旧学法没有提供这类经历的改法'
 const why=reviewRisk(c)||revisionRisk(c)
 const old=c.lesson
 if(!why||!old?.reproduced||!change||!recall)return c
 const owner=source.people.find(x=>x.id===id)
 const student=!!(change.pupil&&source.river?.schema>=72&&old.origin?.pupil)
 if(student&&!owner.fallback&&saferTurn(old.before,old.neutral)&&c.living){
  const {before:u,neutral:v}=c.living
  if(!v.cause&&v.hours>=u.hours&&v.low<=u.low&&v.dry<=u.dry&&v.danger<=u.danger&&damage(v)<=damage(u))
   c.pupilDeclined=true
 }
 const drafts=change.induce&&!student?[]:candidates(owner,change,c)
 const omissions=source.river?.schema>=70&&counterTurns(source,id,change,recall,old,compare)
 if(omissions)drafts.push(...omissions.options)
 if(!drafts.length&&!omissions)return c
 const note=c.rehearse={why,origin:old.at,prior:receipt(old.before),draft:receipt(old.after),trials:[]}
 let winner,top,chosen
 if(omissions)note.omissions=omissions.evidence
 const span=old.length
 let control=c.city?old:null
 for(const draft of drafts){
  const attempt={...draft.proof,code:draft.proposal.code,learn:draft.proposal.learn}
  const i=note.trials.push(attempt)-1
  try{
   const scene=compare(recall.source,id,draft.proposal,version,span,null,true,control)
   control??=scene
   if(JSON.stringify(scene.before)!==JSON.stringify(old.before))throw Error('对照的起点已不一致')
   attempt.actual=receipt(scene.after)
   attempt.first=firstSplit(scene)
   if(student){
    const n=scene.neutral,b=scene.after
    if(!saferTurn(scene.before,b)||b.switched||b.withdrawn||b.hours<n.hours||
       b.danger>n.danger||b.low>n.low||b.dry>n.dry||damage(b)>damage(n)||b.score.at(-1)[0]<n.score.at(-1)[0]){
      attempt.discarded='没有同时经受住原路和自身判断的对照';continue
    }
   }
   let rank=scoreRevision(scene)
   if(attempt.task==='让路'){
    const a=scene.after
    const gains=saferTurn(scene.before,a)
    // No reward for doing nothing, for mistaking a successor's work for
    // our own, or for reviving a rejected policy that instinct outperforms.
    if(!gains||a.withdrawn||a.switched||!a.delegated||owner.policy.off&&(!a.uses||!saferTurn(scene.neutral,a)))continue
    if(!rank)rank=[gains[0],gains[2],gains[3],gains[4],gains[5]+gains[6],0,0]
   }
   if(rank&&attempt.first&&preferable(rank,top)){
    note.selected=i;winner=draft.proposal;top=rank;chosen=scene
   }
  }catch(e){attempt.error=e.message}
 }
 const extended=!change.induce&&!winner&&continueLesson(source,id,change,old,recall,note,version,compare,step,drafts)
 if(extended)winner=extended.proposal
 if(!winner){
  note.rejected=note.later?.rejected||'没有一条改法能在旧经历中保护本人并取得进展'
  if(change.induce)c.inductionOnly=note.rejected
  return c
 }
 try{
  if(source.river?.schema>=78&&chosen&&note.trials[note.selected].task==='探路'){
   const audit=(proposal,flags)=>compare(recall.source,id,proposal,version,span,null,true,null,null,null,flags)
   winner=reviewMeal(chosen,winner,change,note,source.river.schema,audit)
  }
  const n=compareBoth(source,id,winner,version,null,test,recall,c)
  if(extended){
   n.later={...extended.scene,length:48}
   if(!verifyContinuation(n,n.lesson))throw Error('两次试走的前段未能复现')
   n.lesson.followed=true
   n.assessment=assessment(n)
   if(change.revisit&&!reviewRisk(n)){
    const delta=n.later.before.danger-n.later.after.danger
    n.assessment.gains.push("重走旧路后两天内危险少 "+delta+" 小时")
    n.assessment.status="有改善";n.assessment.summary=n.assessment.gains.join("、")
   }
  }
  const risk=note.rejected=reviewRisk(n)||revisionRisk(n)
  if(risk)return c
  const w=structuredClone(source)
  for(let i=0;i<8;i++){
   step(w);w.pending=[]
   if(w.river?.choice)throw Error('等待选择继承者')
  }
  const b=w.people[id-1]
  if(!b||b.id!==id||owner.life!==b.life||b.dead||b.method!==owner.method||
    !!owner.policy?.off!==!!b.policy?.off)throw Error('留出试验开始前本人或策略发生变化')
  const length=c.city?12:36
   n.control={...compare(w,id,winner,version,length),length}
  note.control={at:w.t,before:receipt(n.control.before),after:receipt(n.control.after)}
  for(const q of [n,n.scarcity,n.unfamiliar,n.probe,n.living,n.control]){
   if(!q)continue
   const u=q.before,v=q.after
   if(survivalLoss(u,v)||damage(pairedHours(u,v))>damage(u))
    throw Error(q===n.control?'留出复试中生存受损':'其他处境下生存受损')
  }
  delete note.rejected
  note.result=n
  note.proposal=winner
 }catch(e){note.rejected=e.message}
 return c
}
if(!isMainThread&&workerData?.comparison){
 try{
  const {now,past,comparison}=workerData
  if(now){
   const {readField}=await import('./field-source.mjs')
   const source=comparison[0]=readField(now)
   if(now.person&&!source.people.some(a=>a.id===now.person&&a.life===now.life&&!a.dead))
    throw Error('找不到改写前的本人')
   if(past){
    const {lesson,course}=comparison[6]
    comparison[6]=restoreLesson(readField(past),lesson,course)
   }
  }
  const [w,id,out,v]=workerData.comparison
  if(cityTrial(w))images.set(w,serialize(w))
  const kind=workerData.comparison[7]
  const data=kind==='experienced'?experienced(w,id,out,v,compare):kind==='rewrite'?improveWriter(...workerData.comparison):kind==='workshop'?audition(...workerData.comparison):kind==='rival'?{...compare(w,id,out,v,12,null,true),length:12}:compareBoth(...workerData.comparison)
  parentPort.postMessage({data})
 }
 catch(e){parentPort.postMessage({error:e.message})}
}
