import {serialize,deserialize} from 'node:v8'
import {StorageMeter} from './storage-meter.mjs'
import {prepareRoster} from './roster.mjs'
import {openWorld} from './rivers.mjs'
import {nextCircle,dispatchStudy,deliverStudy} from './agency-circles.mjs'
import {followOmen,witnessOmen,chapterView,preserveDay,recallDay} from './omen-study.mjs'
import {beginStudy,stopStudy} from './branch-study.mjs'
import {windDesk} from './wind-mail.mjs'
import {presentNeeds} from './needs.mjs'
import {previewOmen} from './omens.mjs'
import {touchAlmanac} from './almanac.mjs'
import {workshopPrompt} from './practice-protocol.mjs'
import {readMethod} from './agency-prompt.mjs'
import {comparable} from './parallel-study.mjs'
import {borrowed} from './pupil.mjs'
import {storyStart,playerTitle} from './story-valley.mjs'
import {startingValley} from './origins.mjs'
import {observe} from './observation.mjs'
import {riverPage} from './river-view.mjs'
import {atlasBytes} from './atlas.mjs'
import {contest,revealed,appoint,oracle,discern} from './divinity.mjs'
import {chooseHeir} from './commons.mjs'
import {commitWish,trialWish,personalWish,divineContext} from './wishes.mjs'
import {prepareStudy,studyTask,settleStudy} from './reflection.mjs'
import {chooseReview,recentLanes} from './attention.mjs'
import {routeTask} from './reflection.mjs'
import {automaticState,concern,nextReview,reviewList,expenses,privateNotice} from './automation.mjs'
import {sharedMethod,councilVersions} from './public-method.mjs'
import {personalEpoch} from './review.mjs'
import {checkField,finishAction,punctuation,recoverHints,flagCheck} from './field-check.mjs'
import {localRevision,revisionProgram,noteRevision,revisionRisk,attachLearner} from './autodidact.mjs'
import {recallLesson} from './rehearsal.mjs'
import {describeAudit,chooseAudit,publicAudit} from './experimenter.mjs'
import {isClassStart,enterClass,classStatus,markClassInsight} from './field-class.mjs'
import {paths,rehearse} from './lifeline.mjs'
import {registerReview,resetReviewBranch,reviewOrigin,reviewView,settleIncident} from './review.mjs'
import {guidePrompt} from './guidance.mjs'
import {Worker} from 'node:worker_threads'
import {fresh,step,apply,frame,mapBytes,center,local} from './sim.mjs'
import {log} from './rules.mjs'
import {startWatch,trace,reviewRisk} from './learning.mjs'
import {config,request,initialBudget,balance,proposal,strategy,acceptPolicy} from './ai.mjs'
import {researchPrompt,checkLaw} from './lab.mjs'
import {readFileSync} from 'node:fs'
import {submit,inventPrompt} from './invention.mjs'
import {overview,craftsmanship} from './craft.mjs'
import {startSociety} from './society.mjs'
import {shortTime,dist} from './web/land.js'
import {adaptPrompt,compile} from './director.mjs'
import {chronicle} from './history.mjs'
import {valleyFarm} from './farm.mjs'
import {beginEpoch} from './epoch.mjs'
const structure=b=>b?[b.kind,b.by,b.crop].join('/'):null
const guidanceInfo=a=>a.guide?.summary||a.stories[0]?.[1]||'已传达'
const sample=readFileSync(new URL('valley.txt',import.meta.url),'utf8')
const peach=readFileSync(new URL('peach.txt',import.meta.url),'utf8')
const sampleTrial=JSON.parse(readFileSync(new URL('peach-trial.json',import.meta.url),'utf8'))
const titleTypes={origin:'豆芽初生',tribe:'原始河谷',empty:'造物原野',valley:'初晴河谷'}
// A local comparison may finish after another frame, life or world is active.
// Only an explicitly requested historical frame keeps its own permission.
function deliverComparison(game,world,id,life,packet){
 if(game.id!==world||!game.w)return
 game.send(revealed(game.w,id,life)?packet:{error:'洞察已结束，请重新选择居民'})
}
const headlines=['omen','firework','impact','invent','study','discovery','story','chapter','death','law','lesson','error','flock','adapt','practice','outcome','age','victory','succession','grace','apostle','goal','ice','works','think']
const context=a=>JSON.stringify([a.life,!!a.dead,a.method,a.policy?.off,a.guide?.text,a.guide?.until,a.project?.id,a.tribe,
 a.mind?.goal||({探索:'探索未知',互助:'照料亲友',储备:'储备物资'})[a.trait],a.routine,
 a.cases?.map(c=>[c.key,c.stage,c.evidence])||[]])
import {compareAsync,freezeTrial,currentTrial,retryTrial} from './field-plan.mjs'
const reenact=(view,{id,version,hours})=>new Promise((ok,fail)=>{
 const bytes=serialize(view)
 const worker=new Worker(new URL('parallel-worker.mjs',import.meta.url),{
  workerData:{bytes,id,version,hours},transferList:[bytes.buffer]})
 const timeout=setTimeout(()=>{worker.terminate();fail(Error('这次对照用时过长，请缩短时段'))},180000)
 worker.once('message',m=>{clearTimeout(timeout);m.error?fail(Error(m.error)):ok(m.result)})
 worker.once('error',e=>{clearTimeout(timeout);fail(e)})
 worker.once('exit',code=>{clearTimeout(timeout);if(code)fail(Error('对照提前结束，原世界不受影响'))})
})
const forecast=wishForecast=>new Promise((ok,fail)=>{
 const worker=new Worker(new URL('prediction.mjs',import.meta.url),{workerData:{wishForecast}})
 const timeout=setTimeout(()=>{worker.terminate();fail(Error('对照超时，原世界未变动'))},120000)
 worker.once('message',m=>{clearTimeout(timeout);m.error?fail(Error(m.error)):ok(m.data)})
 worker.once('error',e=>{clearTimeout(timeout);fail(e)})
})
const trial=(w,c)=>new Promise((resolve,reject)=>{
 const worker=new Worker(new URL('trial.mjs',import.meta.url),{workerData:{w,c}})
 const timeout=setTimeout(()=>{worker.terminate();reject(Error('试跑超时，保留原状态'))},15000)
 worker.on('message',m=>{clearTimeout(timeout);m.error?reject(Error(m.error)):resolve()})
 worker.on('error',e=>{clearTimeout(timeout);reject(e)})
})
export class Game{
 constructor(path,send){
  this.storagePath=path
  this.meter=new StorageMeter(path)
  this.send=send;this.speed=1;this.paused=true;this.q=Promise.resolve()
  const worker=this.worker=new Worker(new URL('store.mjs',import.meta.url),{workerData:path})
  const pending=new Map();let seq=0
  worker.on('message',({i,data,error,bytes})=>{
   const req=pending.get(i)
   if(!req)return
   pending.delete(i)
   if(error)return req.fail(Error(error))
   try{req.ok(bytes?deserialize(bytes):data)}
   catch{req.fail(Error('存档数据不能解码，请选择其他时刻或快照。'))}
  })
  let failed
  const stopped=e=>{
   failed=e
   this.paused=true
   for(const p of pending.values())p.fail(e)
   pending.clear()
  }
  worker.on('error',e=>{stopped(e);console.error(e)})
  worker.on('exit',()=>{if(!failed)stopped(Error('存档服务已关闭，请重新启动游戏。'))})
  this.db=(op,arg={})=>new Promise((ok,fail)=>{
   if(failed)return fail(failed)
   // Large worlds already need V8 serialization for durable storage. Send the
   // resulting bytes directly, avoiding another deep clone and re-encode.
   const transfer=[]
   if(op==='commit'&&arg.frame?.river&&arg.frame.people.length>=220){
    const {frame}=arg,publicBytes=serialize(frame)
    arg={...arg,publicBytes,frame:{t:frame.t,events:frame.events,population:frame.population}}
    if(publicBytes.byteLength===publicBytes.buffer.byteLength)transfer.push(publicBytes.buffer)
   }
   if((op==='commit'||op==='seal')&&arg.w?.people.length>=80){
    const {w}=arg,bytes=serialize(w)
    arg={...arg,w:{title:w.title,t:w.t},bytes,large:!!w.river&&w.people.length>=300}
    if(bytes.byteLength===bytes.buffer.byteLength)transfer.push(bytes.buffer)
   }
   const i=++seq
   pending.set(i,{ok,fail})
   try{worker.postMessage({i,op,arg:{id:this.id,...arg}},transfer)}
   catch(e){pending.delete(i);fail(e)}
  })
 }
 async init(firstWorld=null){
  this.cfg=await config()
  const pref=await this.db('init')
  this.budget=pref.budget||initialBudget();this.methods=pref.methods||[]
  this.dawnGuide=pref.dawn
  if(pref.id){this.id=pref.id;this.w=prepareRoster(await this.db('load'))}
  else await this.commit(firstWorld??beginEpoch({...fresh(),livingHistory:true,offline:false},'valley'),null,'',true)
  if(this.w.title==='初晴河谷'&&this.w.t===0&&this.w.gen===0&&!this.w.farmStats){
   const v=structuredClone(this.w)
   valleyFarm(v)
   await this.commit(v,this.w,'农牧更新前')
  }
  this.idle=0
  this.fid=await this.db("latest")
  if(this.fid&&this.w.people.length>=80)this.sealedFid=await this.db('durable',{fid:this.fid})?this.fid:null
  if(this.w.storyValley)await recallDay(this)
 }
 enqueue(f,report=true){
  const result=this.q.then(f)
  // Generation owns its error handling and persists the rejected version.
  this.q=result.catch(e=>{if(report)this.send({error:e.message})})
  return result
 }
 status(){
  const b=this.budget
  const automation=this.preview?{enabled:false,ready:false,reason:'本地观察已开启',pending:this.preview.pending,thinking:0,last:null}:automaticState(this)
  return {world:this.id,...(this.classID===this.id?{classroom:classStatus(this)}:{}),automation,...(this.dayEnd?{dayEnd:this.dayEnd}:{}),rate:this.rate||0,...(this.rainWatch?.letter?{letterEnd:this.rainWatch.end}:this.rainWatch?{rainEnd:this.rainWatch.end}:{}),speed:this.speed,paused:this.paused,idle:this.idle,model:!!this.cfg.key,busy:!!this.busy,...(this.busy&&this.w?.river?.schema>=64?{studying:!!this.autonomous,responding:!!this.responding}:{}),
   budget:{...balance(b),total:b.total,reserve:b.reserve,cap:b.cap,tokens:b.entries.reduce((t,e)=>t+(e.input||0)+(e.output||0),0)}}
 }
 full(fresh=true){
  // The archive catalog is immutable. Resend on attach or resync, never on chapter changes.
  const state=this.preview?.state??frame(this.w)
  this.lastTiles=state.changes
  this.surface=this.preview?.atlas??(this.w.river?atlasBytes(this.w):'')
  this.send({tale:this.w?.storyValley||null,storyMemory:chapterView(this),state:{...state,events:[],fid:this.fid},base:mapBytes({...(this.preview?{...state,civic:this.preview.civic}:this.w),scars:'',items:{},tiles:{},used:{},build:{}}),atlas:this.surface,...this.status(),sample,peach,exhibit:this.exhibit,epochGuide:this.epochGuide,riversGuide:fresh?this.riversGuide:undefined,dawnGuide:fresh?this.dawnGuide:undefined})
 }
 async commit(w,before,label,newWorld=false,methods=null,hour=null,previous=null){
  // A chapter's opening and comparison belong to its original world only.
  // A snapshot can already contain a miracle even at the initial hour.
  if(newWorld&&w.parent&&w.storyValley)delete w.storyValley
  if(newWorld&&!isClassStart(w))resetReviewBranch(w)
  if(w.river?.schema>=89&&hour===null)touchAlmanac(w)
  const publicAt=performance.now(),state=frame(w)
  const storedAt=performance.now()
  w.pending=[]
  const period=w.river&&w.people.length>=700?96:32
  const defer=w.river&&w.people.length>=700&&!this.synchronous&&!this.diary?.stopped
  // A first background hour must follow an actual checkpoint. A growing
  // town can cross 700 halfway through a synchronous 32-hour interval.
  const checkpoint=defer?(this.diary?.writing?this.diary.resync:this.sealedFid!==this.fid):w.t%period===0
  // Tiny river worlds can also prove every ordinary hour from their last
  // checkpoint. Synchronous exhibit builders may reassign world/frame IDs.
  const packHours=!!(w.river&&w.epoch===3&&!this.synchronous)
  const journalable=packHours||w.people.length>=(w.epoch?25:80)
  const advance=hour!==null&&!before&&!!this.fid&&journalable&&!checkpoint&&!state.events.some(e=>e.type==='error')
  let atlas
  if(w.river){
   const stamp=[w.gen,w.revision,w.scars,w.river.iceVersion,Object.keys(w.traffic.bridges).join(),Object.keys(w.river.ferries).join()].join('/')
   if(newWorld||stamp!==this.surfaceStamp||hour===null||w.rules.some(r=>!r.off&&(!r.end||r.end>=w.t))){
    const next=atlasBytes(w)
    if(newWorld||next!==this.surface)atlas=next
   }
   this.surfaceStamp=stamp
  }
  // Every normal gameplay command owns the current, committed head. Link its
  // immutable frame in the same transaction instead of cloning and compressing
  // a second multi-MB world. The worker checks world, frame and hour first.
  const sameHour=!!(this.fid&&before&&before===this.w&&before.river&&before.people.length>=700&&!newWorld&&!previous&&before.t===w.t)
  if(sameHour){previous=this.fid;before=null}
  const saved=this.db('commit',{id:newWorld?null:this.id,w:advance?null:w,frame:state,before,label,methods,advance,atlas,wait:hour,defer:!!defer,packHours,previous,sameHour})
  let packet,prepared
  if(!newWorld){
   let changes=state.changes,delta=false
   if(this.lastTiles&&Object.keys(changes).length>128){
    const diff={}
    for(const key in changes)if(changes[key]!==this.lastTiles[key])diff[key]=changes[key]
    for(const key in this.lastTiles)if(!(key in changes))diff[key]=null
    changes=diff;delta=true
   }
   const events=state.events.filter(e=>headlines.includes(e.type)||e.first||e.type==='era').filter((e,i,list)=>e.type==='omen'||e.type==='impact'||e.type==='firework'||e.type==='era'||i>=list.length-4)
   packet={state:{...state,changes,delta,events},atlas}
   // Prepare only deterministic ordinary hours. Control operations may
   // update status, time or the world identity during the commit.
   if(advance&&this.send.prepare&&this.w===w&&state.people.length>=700){
    try{prepared=this.send.prepare({...packet,...this.status()})}catch{ /* Send normally after the commit. */ }
   }
  }
  const overlapMs=performance.now()-storedAt
  const {id,fid,compress,write,flush,diary}=await saved
  this.diary=diary
  if(atlas)this.surface=atlas
  this.storeMs=performance.now()-storedAt
  this.recordTimings={humans:state.population?.human,frame:storedAt-publicAt,overlapMs,compress,write,flush,advance,anchors:diary?.checkpoints,lag:diary?.lag,rejected:diary?.rejected}
  if(!newWorld&&this.followingOmen&&this.w!==w&&this.followingOmen.world===id){
   this.followingOmen.care?.rebind(w)
   this.followingOmen.flight?.rebind(w)
  }
  this.w=prepareRoster(w);this.id=id;this.fid=fid
  this.sealedFid=advance?null:fid
  if(!this.synchronous||this.idle)this.meter.observe(id,w.t,this.idle)
  this.onRecording?.(this.id,this.fid,w)
  if(methods)this.methods=methods
  if(newWorld){this.preview=null;this.resetRuntime();this.full(false)}
  else {
   this.lastTiles=state.changes
   if(prepared)prepared(fid)
   else {packet.state.fid=fid;this.send({...packet,...this.status()})}
  }
 }
 resetRuntime(){
  if(this.studyRunner)stopStudy(this)
  this.endRainWatch()
  this.estimate=null;this.surfaceStamp=null;this.diary=null
  this.followingOmen?.care?.done?.()
  this.prediction=null;this.followingOmen=null;this.episode=null;this.dayEnd=0
  this.paused=true;this.stopAt=0;this.idle=0;this.nextAuto=0;this.nextLocal=0;this.lastBlock='';this.lastTribe=0;this.rate=0;this.rateAt=null
 }
 async checkpoint(){
  if(this.episode)await preserveDay(this)
  if(this.preview){
   if(await this.db('latest')!==this.fid)throw Error('回放已经更新')
   return
  }
  if(!this.fid||!this.w.epoch&&this.w.people.length<80)return
  // Only a journaled hour needs an additional full checkpoint. Ask the
  // store even on a fast path so a stale caller still receives an error.
  if(this.sealedFid===this.fid){
   if(await this.db('latest')!==this.fid)throw Error('存档已经更新')
   return
  }
  await this.db('seal',{w:this.w,fid:this.fid})
  this.sealedFid=this.fid
 }
 async tick(allowAuto=true){
  if(this.preview)await this.materialize()
  // Changes become visible only after the storage worker acknowledges them.
  const w=this.w,wasRunning=!this.paused
  if(w.river?.choice){this.paused=true;this.idle=0;return this.send({...this.status(),info:'请先选定要继续守护的政权'})}
  const limit=this.idle&&!this.paused&&this.meter.stopReason(this.id)
  if(limit){
   this.idle=0;this.paused=true;this.rateAt=null
   await this.checkpoint()
   return this.send({...this.status(),info:limit})
  }
  try{
   const begin=performance.now()
   const mayDiscover=!w.law&&w.sites.some(s=>s.stage===0)
   // A river world already owns an immutable, exact pre-step frame. Link the
   // research save only on discovery, even if the shard lies unvisited for years.
   const useFrame=mayDiscover&&w.river&&this.fid
   const before=mayDiscover&&!useFrame?structuredClone(w):null
   const wait=this.pendingLab===this.id
   step(w,wait)
   if(w.river?.choice){this.paused=true;this.idle=0;this.justStopped=true}
   const now=performance.now()
   if(!this.rateAt)this.rateAt={t:w.t,now}
   if(now-this.rateAt.now>=2000){
    this.rate=1000*(w.t-this.rateAt.t)/(now-this.rateAt.now)
    this.rateAt={t:w.t,now}
   }
   if(w.watchNation&&!this.idle&&Object.keys(w.civic?.nations||{}).length){
    this.paused=true;this.justStopped=true;delete w.watchNation
   }
   if(w.craftDemo&&!w.observed&&!this.idle&&w.pending.some(e=>e.type==='era'&&e.detail.grade===2&&e.detail.old===1)){
    this.paused=true;w.observed=true;this.justStopped=true
   }
   // A player's invitation to pause in one day never changes the simulation
   // or an existing story, campaign stop, or idle plan.
   if(this.dayEnd){
    if(this.stopAt||this.idle||this.followingOmen||this.rainWatch||w.river?.choice)this.dayEnd=0
    else if(w.t>=this.dayEnd){this.paused=true;this.justStopped=true;this.dayEnd=0}
   }
   if(this.stopAt&&w.t>=this.stopAt){this.paused=true;this.justStopped=true;this.stopAt=0}
   await this.commit(w,before&&w.law?before:null,'研究前',false,null,this.justStopped?null:wait,useFrame&&w.law?this.fid:null)
   if(this.followingOmen)await witnessOmen(this)
   if(this.rainWatch&&this.paused){
    const watch=this.rainWatch
    this.endRainWatch()
    this.send({...this.status(),[watch.letter?'letterStop':'rainStop']:{world:this.id,end:w.t,done:w.t>=watch.end,...(watch.letter?{no:watch.letter}:null)}})
   }
   this.onTiming?.({t:w.t,step:now-begin,total:performance.now()-begin,store:this.storeMs,...this.recordTimings})
   if(allowAuto&&!this.justStopped&&(!wasRunning||!this.paused))this.auto()
   this.justStopped=false
  }catch(e){this.paused=true;this.w=prepareRoster(await this.db('load'));throw e}
 }
 auto(){
  const b=this.budget,bal=balance(b),w=this.w
  if(this.busy)return
  if(w.river?.agency){
   if(w.t<(this.nextAuto||0)||w.offline||!this.cfg.key||bal.calls>=b.cap||bal.auto<=0)return
   // A reservation outlives reconnects. Never rebill a rejected or delayed
   // discussion, even if the process exits just after sending the request.
   const job=nextCircle(w,q=>b.entries.some(e=>e.world===this.id&&e.trigger?.circle===q.n))
   const site=w.sites.find(s=>s.stage===0)
   const c=job?{op:'collective',job}:site&&!w.law&&!w.candidate&&w.magnet!==false?{op:'research',site:site.key}:
    w.script?.changed&&!w.script.rewritten&&w.t<w.script.end?{op:'rewrite'}:
    w.t%168===0&&w.events.some(e=>w.t-e.t<168&&['invent','death','discovery','era','civic','tribe'].includes(e.type))?{op:'chapter'}:null
   if(c){this.lastBlock='';this.nextAuto=w.t+4;this.generate(c,true)}
   return
  }
  // A rejected paid thought may postpone the next bill. A different
  // resident can still recompile their own writer locally in the interim.
  const separate=w.river?.schema>=87
  if(!separate&&w.t<(this.nextAuto||0))return
  const saved=(!separate||w.t>=(this.nextLocal||0))&&localRevision(w)
  if(saved){
   if(separate)this.nextLocal=w.t+4
   this.nextAuto=Math.max(this.nextAuto||0,w.t+4)
   this.generate(saved,true)
   return
  }
  if(w.t<(this.nextAuto||0)||w.offline||!this.cfg.key||bal.calls>=b.cap||bal.auto<=0)return
  const adaptive=w.river?.schema>=11
  const task=!adaptive&&(w.epoch||w.t>=(w.nextReflection||0))?nextReview(w,this.lastTribe):null
  const site=w.sites.find(s=>s.stage===0)
  let c
  const study=!adaptive&&w.river&&studyTask(w),navigation=routeTask(w,task)
  const current=adaptive&&chooseReview(w,this.lastTribe,recentLanes(this))
  if(current&&(current.op==='reflect'||current.lane==='生计'))c=current
  else if(navigation)c={op:'reflect',job:navigation,id:task.id,reason:'行路'}
  else if(study&&(!task||study.impact>=(w.requests.find(q=>q.key===task.incidentKey)?.impact||0)))c={op:'reflect',job:study,id:study.id,reason:study.role}
  else if(site&&!w.law&&!w.candidate&&w.magnet!==false)c={op:'research',site:site.key}
  else if(w.script?.changed&&!w.script.rewritten&&w.t<w.script.end)c={op:'rewrite'}
  else if(current||task)c=current||task
  else if(w.t%168===0&&w.events.some(e=>w.t-e.t<168&&['invent','death','discovery','era','civic','tribe'].includes(e.type)))c={op:'chapter'}
  else if(w.t%48===12&&w.requests.some(r=>r.cause==='搬运困难')){
   const a=w.requests.filter(r=>r.cause==='搬运困难').map(r=>{
    const b=w.people[r.id-1]
    if(b?.id===r.id&&b.life===r.life&&r.method===b.method&&concern(b,r.cause))return b
   }).find(a=>a?.kind==='human'&&!a.dead&&!a.guide&&!a.project&&!a.device&&a.memory.some(m=>m.k==='water'||m.k==='tree'))
   if(a)c={op:'invent',id:a.id}
  }
  if(c){
   if(c.tribe||c.op==='improve')this.lastTribe=c.tribe
   this.lastBlock='';this.nextAuto=w.t+4;this.generate(c,true)
  }
 }
 async generate(c,auto=false){
  const local=auto&&c.op==='improve'&&c.change
  let owned=false,check,originId,versionRecord,evaluator,preceding,hold=false,subject
  try{
   // A long local experiment owns the resident's decisions, not the player's
   // input field. The ledger reserves each call synchronously, before I/O.
   // World and life checks still happen again inside the commit queue.
   const citizen=auto&&this.w?.river?.schema>=64&&['improve','reflect','collective'].includes(c.op)
   const join=!auto&&this.autonomous&&!this.responding&&['ai','interpret','oracleAI'].includes(c.op)
   if(this.busy&&!join)throw Error('AI 正在处理上一个请求')
   owned=citizen?'citizen':'player'
   if(citizen)this.autonomous=true
   else this.responding=true
   this.busy=true
   const w=this.w,a=w.people.find(a=>a.id===c.id),id=this.id,gen=w.gen
   const op=c.op,at=w.t,life=a?.life,old=structure(w.build[c.p])
   let baseline
   const adaptive=auto&&op==='improve'&&!a?.dead&&w.river?.schema>=39
   const flexible=auto&&op==='reflect'&&w.river?.schema>=43
   const playerEpoch=adaptive||flexible?personalEpoch(w):null
   let examined=gen
   originId=id
   if(auto&&a&&contest(w))subject={world:id,id:a.id,life}
   let messages,label,mail
   if(op==='collective'){
    if(!auto||w.offline||nextCircle(w,q=>this.budget.entries.some(e=>e.world===id&&e.trigger?.circle===q.n))!==c.job)throw Error('这次研究未获邀请或已经申请过')
    mail=dispatchStudy(w,c.job,id)
    messages=workshopPrompt(mail.question,Math.max(w.river.agency.protocol||0,3))
    label='群体共研'
   }else if(op==='reflect'){
    messages=prepareStudy(w,c.job)
    label='复盘 · '+c.job.role
   }else if(op==='oracleAI'){
    if(!a||a.dead||w.river?.gods[1].apostle!==a.id)throw Error('请先选定一位在世的使徒')
    messages=['你是虚构世界中可以拒绝神明的使徒。结合自身经历，选择诚实转达、主动欺瞒、拒绝或误解。返回 JSON {choice,why,speech,intent}，choice限转达、欺瞒、拒绝、误传，why为私下原因，speech为自己会说的话，intent为居民可能理解的行动或意见。仅根据收到的虚构经历判断。',JSON.stringify({text:c.text,name:a.name,trait:a.trait,hp:a.hp,food:a.food,opinion:a.opinion?.[1],memories:a.stories.slice(0,5)})]
    label='使徒判断'
   }else if(op==='ai'){
    if(!c.text?.trim())throw Error('请输入愿望')
    c.scope=c.all?{kind:'all',p:c.p}:{kind:'zone',p:c.p,r:c.radius??4}
    messages=proposal(w,{scope:c.scope,wish:c.text+(c.protect?'。保护生命，不能伤害任何生物。':''),replace:c.replace})
    messages[1]=JSON.stringify({...JSON.parse(messages[1]),selected:c.p,building:w.build[c.p]})
    if(contest(w)){
     messages[0]+='这是文明竞争。不能返回behavior，不能强制信奉，不能指定胜负。只能改变环境。'+(c.special?'根据当地神格和神迹实绩设计新的专属神迹，在summary中解释历史依据、触发条件、持续时间与停止方法。':'')
     messages[1]=JSON.stringify({...JSON.parse(messages[1]),history:divineContext(w)})
    }
    label='创世'
   }else if(op==='interpret'){
    if(!a||a.dead||c.life!=null&&life!==c.life)throw Error('请重新选择在世的居民')
    if(!c.text?.trim()||c.text.length>2000)throw Error('请输入 1 至 2000 字的消息')
    messages=guidePrompt(w,a,c.text,c.p,c.hours??120);label='理解传话'
   }else if(op==='improve'){
    if(!a)throw Error('先选中一位居民')
    if(c.life!=null&&life!==c.life||c.world!=null&&id!==c.world)throw Error('复盘对象已改变')
    const reason=c.reason||c.goal?.trim()?.slice(0,180)||a.cause||a.act,initial=context(a),prior=a.method,priorGuide=a.guide?.text
    const observation=reviewOrigin(this,a,c,reason)
    const origin=w.river?.schema>=59?structuredClone(observation):observation
    baseline=freezeTrial(this,a,origin)
    if(c.incidentKey!=null&&!origin.failure)throw Error('这次经历已处理或不再有效')
    check=()=>{
     const b=this.w.people.find(v=>v.id===a.id)
     if(this.id!==id||!b||b.life!==life||!!b.dead!==!!baseline.people.find(x=>x.id===c.id).dead||(adaptive?personalEpoch(this.w)!==playerEpoch:this.w.gen!==gen)||prior!==b.method||priorGuide!==b.guide?.text)
      throw Error('当事人处境或委托已改变，旧方案作废')
     if(local?.pupil&&!borrowed(b,local.pupil,local.from))throw Error('试学中的做法或传授者已改变')
     if(initial!==context(b)||this.w.t-at>72||(auto&&!concern(b,reason))){
      if(!auto||b.dead)throw Error('当事人处境或委托已改变，旧方案作废')
      hold=true
     }
    }
    this.thinking={id:a.id,life,reason,at,world:id}
    const method=origin.failedCode?origin.failedVersion:w.research||a.method
    const record=this.methods.find(m=>m.v===method)
    // A deliberate reference shares only a generic way to review an event.
    // A failed program, personal action or inherited version is not consent.
    // Legacy saves have no explicit selector. Death reviews also set research
    // but belong to the local registry, unlike a deliberate foreign reference.
    const explicit=!origin.failedCode&&w.research===method&&!contest(w)&&
     (!w.river||w.selectedMethod===method||!w.methods?.includes(method))
    const parent=record?.world===id?
     (explicit||record.person===a.id&&record.life===life?record:null):
     explicit?await sharedMethod(this,record):null
    messages=strategy(w,a,reason,parent,origin);label='复盘'
    if(local)label='亲历修订'
    versionRecord={...origin,auto,...(local?{local}:{}),source:local?'亲历修订':auto?'自动复盘':'手动复盘',actor:a.name,world:id,person:a.id,life,at,atFid:this.fid,reason,
     model:local?'本人学法':this.cfg.model,previous:!a.policy?.off&&a.policy?.code||'基础生存本能'}
   }else if(op==='invent'){
    if(!a||a.dead)throw Error('请选择在世研究者')
    messages=inventPrompt(w,a);label='自主发明'
   }else if(op==='research'){messages=researchPrompt;label='验证假说';this.pendingLab=id}
   else if(op==='adapt'){messages=adaptPrompt(c.text);label='故事改编'}
   else if(op==='rewrite'){
    label='故事续写'
    messages=['根据已发生的变化，编写一个可行的新机会。仅返回 JSON {who:角色名,x:相对横坐标整数-11至11,y:纵坐标整数-5至5}，表示邀请某位活人尝试前往一处地点。绝不宣称成功。',JSON.stringify({names:Object.keys(w.script.ids),history:w.events.slice(-12)})]
   }else{
    label='编史'
    messages=['你是河谷史官。只依据记录写120字以内简体中文史书，交代起因、后果，不补写传闻、心理或结局。仅返回 JSON {text:史文}。',JSON.stringify((await this.db('notes')).slice(0,30).reverse().map(e=>[e.t,e.msg]))]
   }
   this.send({...this.status(),info:(subject&&!revealed(w,a.id,life)?'个人思考':label)+'中，世界继续运行'})
   if(this.id!==id)throw Error('存档已切换')
   const trigger=op==='collective'?{at,circle:c.job.n,lane:'共研',size:c.job.members.length}:{at,...(auto&&c.lane?{lane:c.lane}:{}),id:a?.id,actor:a?.name,life,reason:versionRecord?.reason||c.reason||c.site||label}
   const receiptIndex=this.budget.entries.length
   let out=local?revisionProgram(w,a,local,versionRecord):await request({trigger,programReader:op==='collective'?readMethod:null,observeReply:this.onProposal,config:this.cfg,budget:this.budget,world:id,label,messages,auto,save:()=>this.db('setting',{key:'budget',value:this.budget})})
    if(versionRecord){
     // Some completions terminate a valid function expression as a statement.
     // Preserve the proposal exactly and validate the expression independently.
     if(typeof out.code==='string'&&/;\s*$/.test(out.code)){
      versionRecord.submitted=out.code
      out={...out,code:out.code.trimEnd().slice(0,-1).trimEnd()}
     }
     const normalized=baseline.river?.schema>=43&&punctuation(out.code)
     if(normalized){
      versionRecord.submitted??=out.code
      versionRecord.repair='将代码里的全角标点换成半角，保留引号内原话'
      out={...out,code:normalized}
     }
     const repair=baseline.river?.schema>=39&&finishAction(out.code,baseline.river.schema)
     if(repair){
      versionRecord.submitted??=out.code
      versionRecord.repair='原稿把语句结束符写在行动对象中，移至右括号后再验证'
      out={...out,code:repair}
     }
     Object.assign(versionRecord,{received:this.w.t,cost:local?0:this.budget.entries[receiptIndex]?.amount,name:String(out.name||'未命名方案'),code:String(out.code||''),method:String(out.method||''),summary:String(out.summary||'')})
     check()
     if(Object.hasOwn(out,'localRoutine'))throw Error('候选策略包含保留字段')
     if(out.recipe)versionRecord.recipe=out.recipe
     if(baseline.river?.schema>=31&&!a.dead){
      const subject=baseline.river.schema>=59?baseline.people.find(p=>p.id===c.id):a
      evaluator=chooseAudit(baseline,subject,out,versionRecord)
      if(baseline.river.schema>=37)attachLearner(evaluator,out,baseline.reviewRuns?.[evaluator.inheritance]?.evaluator,baseline.river.schema)
      if(baseline.river.schema>=48&&(!Object.hasOwn(out,'method')||out.method==null||out.method==='')){
       const note=describeAudit(evaluator)
       if(note){
        versionRecord.methodSource='系统据验法整理'
        versionRecord.method=note
        out={...out,method:note}
       }
      }
      versionRecord.evaluator=publicAudit(evaluator)
     }
     if(baseline.river?.schema>=38){
      try{checkField(out.code,false,baseline.river.schema)}catch(e){
       const fixed=baseline.river.schema>=58&&recoverHints(out.code,e.message,baseline.river.schema)
       if(!fixed)throw e
       versionRecord.submitted??=out.code
       versionRecord.repair=[versionRecord.repair,fixed.note].filter(Boolean).join('。')
       out={...out,code:fixed.code}
       versionRecord.code=out.code
      }
     }
     const aligned=!local&&baseline.river?.schema>=60&&flagCheck(out.code)
     if(aligned){
      versionRecord.submitted??=out.code
      versionRecord.repair=[versionRecord.repair,aligned.note].filter(Boolean).join('。')
      versionRecord.inputTrial=aligned.sample
      out={...out,code:aligned.code}
      versionRecord.code=out.code
     }
     if(!local?.induce&&versionRecord.code.trim()===versionRecord.previous.trim())throw Error('行动代码没有变化，沿用原策略')
     if(!local?.induce&&versionRecord.failedCode&&versionRecord.code.trim()===versionRecord.failedCode.trim())throw Error('重复提交了上次失败的代码')
    }
    if(op==='adapt'){compile(out.script);this.send({draft:out.script});return}
    if(op==='collective'){
     await this.enqueue(async()=>{
      if(this.id!==id||!this.w.river?.agency)throw Error('研究所属的世界已切换')
      const v=structuredClone(this.w)
      const receipt=this.budget.entries[receiptIndex]
      const x=deliverStudy(v,mail,id,out,{name:this.cfg.model,cost:receipt?.amount})
      await this.commit(v,this.w,'共研答复前')
      this.send({info:x.result,autonomous:true})
     },false)
     return
    }
    if(op==='reflect'||op==='oracleAI'){
     await this.enqueue(async()=>{
      if(this.id!==id||(flexible?personalEpoch(this.w)!==playerEpoch:this.w.gen!==gen))throw Error('世界已切换，旧的答复不会写入')
      const v=structuredClone(this.w)
      let info
      if(op==='reflect'){
       const receipt=this.budget.entries[receiptIndex]
       const x=settleStudy(v,c.job,out,{model:this.cfg.model,cost:receipt?.amount,format:receipt?.format})
       if(flexible&&gen!==v.gen)x.changes=v.gen-gen
       info=subject&&!revealed(v,a.id,life)?'本轮思考已结束':x.adopted?'新办法通过复核，开始观察后续表现':'本轮沿用原有做法'
      }else{
       if(v.river.gods[1].apostle!==c.id||v.people[c.id-1]?.life!==life)throw Error('使徒已变更')
       const answer=oracle(v,c.text,c.p,1,out)
       info=answer.response
      }
      await this.commit(v,this.w,label+'前')
      this.send({info,...(auto?{autonomous:true}:{}),...(op==='oracleAI'?{divineDone:'oracle'}:{})})
     },false)
     return
    }
    if(op==='ai'){
     if(c.replace&&out.miracles)throw Error('编辑原规则时只能替换规则代码，请取消修改后独立施展神迹')
     c.op=out.miracles?'divine':'rule'
     c.miracles=out.miracles
     if(!out.miracles||out.code)c.rule={...out,duration:out.duration??0}
     if(id!==this.id||gen!==this.w.gen)throw Error('世界已改变，提案已撤销')
     if(contest(this.w)){
      c.basis=String(out.summary||out.name||'').slice(0,320)
      return this.offerWish(c,c.special?'AI 专属神迹':'AI 创世')
     }
     await trial(this.w,c)
    }
    const recall=versionRecord?.lesson?await recallLesson(this,id,versionRecord.lesson,baseline.river?.schema>=59?baseline:undefined):undefined
    const workshop=adaptive&&!local&&baseline.river.schema>=43
    const again=local&&baseline.river?.schema>=47&&recall
    let comparison=op==='improve'&&!baseline.people.find(b=>b.id===c.id).dead?
     await compareAsync(baseline,a.id,out,'candidate',null,evaluator?.test,recall,again?'rewrite':workshop?'workshop':null,again?local:null):null
    if(comparison)versionRecord.comparison=comparison
    // During a gap analysis the current code is the control, never a
    // candidate. Only a separately compiled and tested rewrite may replace it.
    if(local?.induce&&!comparison?.rehearse?.result){
     if(!comparison)throw Error('缺少本人行动的对照')
     comparison.inductionOnly??='只能保留原路，没有能通过对照的改法'
    }
    if(comparison?.rehearse){
     const {result,proposal,...report}=comparison.rehearse
     delete comparison.rehearse
     versionRecord.writerTrial=report
     if(result){
      check()
      const v='V'+(this.methods.length+1)
      const previous=versionRecord
      preceding={...previous,v,t:this.w.t,rejected:report.why+'，本人再改一次'}
      if(local?.induce&&[previous.code,previous.previous,previous.failedCode].some(b=>b?.trim()===proposal.code.trim()))
       throw Error('重新试走后仍是原来的行动')
      out=proposal;comparison=result
      const old=evaluator
      evaluator={...old}
      attachLearner(evaluator,out,old,baseline.river.schema)
      if(evaluator.writerError||!evaluator.writer?.changed)throw Error('学习程序没有通过复查')
      versionRecord={...previous,code:proposal.code,name:proposal.name,summary:proposal.summary,
       source:'亲历后改写学法',writerTrial:{...report,from:v},parentVersion:v,comparison,cost:0,
       model:'本人对照',selfWritten:v,evaluator:publicAudit(evaluator),method:proposal.method}
     }
    }
    if(comparison?.renewal){
     const {result,proposal,...review}=comparison.renewal
     delete comparison.renewal
     versionRecord.revisionTrial={...review,code:proposal.code}
     if(result){
      check()
      const v='V'+(this.methods.length+1)
      preceding={...versionRecord,v,t:this.w.t,rejected:reviewRisk(comparison)+'，草稿未进入实况'}
      const {submitted,repair,...origin}=versionRecord
      out=proposal
      comparison=result
      versionRecord={...origin,code:proposal.code,name:proposal.name,summary:proposal.summary,method:proposal.method,
       comparison,cost:0,revisionTrial:{...review,from:v},source:'对照后自修',parentVersion:v,model:'本人对照',
       selfWritten:v}
     }
    }
    if(adaptive&&this.w.gen!==gen){
     check()
     if(!reviewRisk(comparison)&&(!local||!revisionRisk(comparison))){
      // The first experiment still starts at the original hour. Probe the
      // current world independently. No extra provider request, no time freeze.
      const sample=await this.enqueue(()=>{
       check()
       examined=this.w.gen
       return currentTrial(this)
      },false)
      comparison.rival=await compareAsync(sample,a.id,out,'candidate',null,null,null,'rival')
      versionRecord.rechecked={at:comparison.rival.at,changes:examined-gen}
     }
    }
    await this.enqueue(async()=>{
     check?.()
     if(id!==this.id||examined!==this.w.gen&&!(adaptive&&(reviewRisk(comparison)||local&&revisionRisk(comparison))))throw Error('世界已改变，旧提案未采用')
     const v=structuredClone(this.w)
     let methods
     if(op==='ai'){
      if(structure(v.build[c.p])!==old)throw Error('目标建筑已改变，提案已撤销')
      apply(v,c)
     }else if(op==='interpret'){
      apply(v,{...c,op:'guide',life,interpretation:out})
     }else if(op==='improve'){
      const b=v.people.find(b=>b.id===c.id)
      if(!b||b.life!==life||comparison&&b.dead)throw Error('生命已更替')
      const version='V'+(this.methods.length+(preceding?2:1))
      const risk=(local?.induce&&comparison.inductionOnly&&(versionRecord.writerTrial?.rejected||comparison.inductionOnly))||reviewRisk(comparison)||(local?revisionRisk(comparison):'')
      if(risk){
       if(local&&v.river?.schema>=72)versionRecord.evaluated=true
       throw Error(risk+'，保留原策略')
      }
      if(local)noteRevision(v,versionRecord,version,'')
      b.lastStudy=v.t
      if(!b.dead)registerReview(v,b,version,evaluator)
      if(hold){
       versionRecord.held=true
       b.idea={version,id:b.id,life:b.life,method:b.method,gen:v.gen,...(adaptive?{playerEpoch}:{}),reason:versionRecord.reason,proposal:out,at:v.t}
       trace(v,b,'reflection','保留「'+versionRecord.name+'」 · 等待下次相似困境',{version})
      }else{
       delete b.idea
       if(!b.dead&&b.policy&&!b.policy.off)b.fallback={method:b.method,policy:b.policy}
       acceptPolicy(v,b,out,version)
       if(!b.dead)startWatch(v,b,b.policy.name,baseline.people.find(x=>x.id===b.id).policy?.name||'基础生存本能',b.policy.summary,'AI',version)
      }
      methods=[...this.methods,...(preceding?[preceding]:[]),{...versionRecord,v:version,t:v.t}]
      settleIncident(v,b,versionRecord)
      if(auto){
       if(v.epoch)b.reviewAfter=v.t+24
       else v.nextReflection=v.t+24
      }
     }else if(op==='invent'){
      const b=v.people.find(b=>b.id===c.id)
      if(!b||b.life!==life)throw Error('研究者已更替')
      submit(v,b,out)
     }else if(op==='research'){
      if(v.magnet===false||v.law||!v.sites.some(s=>s.key===c.site&&s.stage<=1))throw Error('实验条件已改变')
      v.candidate=checkLaw(out)
     }else if(op==='rewrite'){
      if(!Object.hasOwn(v.script.ids,out.who)||![out.x,out.y].every(Number.isInteger)||Math.abs(out.x)>11||Math.abs(out.y)>5||v.t>=v.script.end)throw Error('续写条件已改变')
      v.script.events.push({t:v.t+1,op:'前往',rewrite:true,v:[out.who,String(out.x),String(out.y)]})
      v.script.rewritten=true
     }else{
      if(typeof out.text!=='string'||!out.text.trim())throw Error('未收到史文')
      log(v,'史官手记 · 截至'+shortTime(at)+'　'+out.text.slice(0,360),0,'chapter')
     }
     await this.commit(v,this.w,label+'前',false,methods)
     if(methods&&!auto)this.send({review:reviewView(this,methods.at(-1),true)})
     this.send(op==='interpret'?{info:guidanceInfo(v.people.find(b=>b.id===c.id)),guided:c.id}:{info:label+'已完成',...(auto?{autonomous:true}:{})})
    },false)
  }catch(e){
   if(versionRecord&&originId===this.id){
    await this.enqueue(async()=>{
     if(this.id!==originId)return
     const w=structuredClone(this.w),a=w.people.find(v=>v.id===c.id)
     if(!a||a.life!==versionRecord.life)return
     if(local){
      noteRevision(w,versionRecord,versionRecord.code?'V'+(this.methods.length+(preceding?2:1)):null,e.message)
      if(local.pupil)settleIncident(w,a,versionRecord)
      a.reviewAfter=w.t+4
     }else if(auto){
      if(w.epoch)a.reviewAfter=w.t+24
      else w.nextReflection=w.t+24
      settleIncident(w,a,versionRecord)
     }
     trace(w,a,'reflection',versionRecord.personalDecision||'复盘未采用 · '+e.message,{reason:versionRecord.reason,at:versionRecord.at})
     const rejected=versionRecord.code?[...this.methods,...(preceding?[preceding]:[]),{...versionRecord,t:w.t,rejected:e.message,v:'V'+(this.methods.length+(preceding?2:1))}]:null
     await this.commit(w,null,'',false,rejected)
    }).catch(()=>{})
   }
   if(auto&&originId===this.id){
    this.lastBlock=e.message;this.lastBlockBy=subject
    if(local&&this.w.river?.schema>=87){
     this.nextLocal=this.w.t+4
     this.nextAuto=Math.max(this.nextAuto||0,this.nextLocal)
    }else this.nextAuto=this.w.t+(local?4:48)
   }
   // Rejecting an experiment is an ordinary finding. It is already in
   // the version ledger and in status. Real failures still surface once.
   if(!(auto&&local&&versionRecord?.evaluated)&&(!subject||subject.world===this.id))
    this.send({error:subject&&!revealed(this.w,subject.id,subject.life)?privateNotice(e.message):e.message})
  }finally{
   if(owned){
    if(owned==='citizen')this.autonomous=false
    else this.responding=false
    if(c.op==='improve')this.thinking=null
    if(c.op==='research')this.pendingLab=null
    this.busy=!!(this.autonomous||this.responding)
    this.send(this.status())
   }
  }
 }
 offerWish(c,source='神迹'){
  const {quote,identity,insufficient}=trialWish(this.w,c,apply,1,source)
  const ticket=this.ticketSeq=(this.ticketSeq||0)+1
  this.estimate={ticket,identity,source,c:structuredClone(c),world:this.id}
  this.send({wish:{...quote,ticket,insufficient:!!insufficient,code:c.rule?.code||'',basis:c.basis||'',duration:c.rule?.duration||0}})
 }
 // Documentary worlds can be huge. A paused visit needs only the
 // checked public frame. Load the full state before simulation and
 // any private or mutable operation. Never use this path for live saves.
 async materialize(){
  const {id,fid}=this
  if(await this.db('latest')!==fid)throw Error('回放已经更新，请重新打开')
  const actual=prepareRoster(await this.db('load'))
  if(actual.t!==this.preview.state.t||actual.seed!==this.preview.state.seed||!actual.offline||id!==this.id||fid!==this.fid)
   throw Error('回放与存档不一致，已停止接管')
  this.w=actual
  this.preview=null
  this.sealedFid=await this.db('durable',{fid})?fid:null
 }
 endRainWatch(){
  if(!this.rainWatch)return
  if(this.stopAt===this.rainWatch.end)this.stopAt=0
  if(this.speed===3)this.speed=this.rainWatch.rate
  this.rainWatch=null
 }
 async command(c){
  if(c.op==='storage'){
   if(c.world&&c.world!==this.id)return
   return this.send({storage:await this.meter.report(this)})
  }
  if(c.world&&c.world!==this.id)throw Error('存档已切换，请重新选择')
  const {op,id}=c
  if(c.fid&&c.fid!==this.fid&&['reviews','growth','version','contrast','council','method'].includes(op))
   throw Error('这项记录只属于当前时刻，请先退出回放')
  if(op==='daybook'){
   const world=this.id,fid=c.fid??this.fid
   const packet=await this.db('daybook',{fid,who:c.who,life:c.life,clan:c.clan})
   if(this.id===world)this.send({daybook:{world,request:c.request,fid,...packet}})
   return
  }
  if(op==='album'){
   const world=this.id,fid=c.fid??this.fid
   const packet=await this.db('album',{fid,clan:c.clan??0})
   if(this.id===world)this.send({album:{world,request:c.request,fid,...packet}})
   return
  }
  if(op==='stopAtMenu'){
   // A pause request can cross a single step or reconnect. Never toggle
   // running on a duplicate, nor declare success before the save is durable.
   this.paused=true;this.idle=0;this.rateAt=null
   await this.checkpoint()
   return this.send({...this.status(),harbor:{fid:this.fid,t:this.w?.t??this.preview?.state.t}})
  }
  if(op==='storyStart'){
   if(this.busy||this.comparing)throw Error('请等正在进行的推演结束。')
   const v=storyStart(c.tale)
   await this.checkpoint()
   return this.commit(v,null,'',true)
  }
  if(op==='fieldClass')return enterClass(this,c.discern===true,c.experiment===86?86:c.experiment===true)
  if(op==='startValley'&&Number.isSafeInteger(c.ticket)){
   return this.send({startingValley:{ticket:c.ticket,...startingValley(c)}})
  }
  if(op==='open'){
   if(this.busy)throw Error('请等待本次生成结束')
   await this.checkpoint()
   const record=this.riversGuide?.offline&&!this.cfg.key&&!this.budget.entries.length&&this.riversGuide.recordings?.[id]
   const view=record?.fid&&await this.db('preview',{id,fid:record.fid})
   if(view){
    const {atlas,complete,...state}=view
    this.preview={state,atlas,civic:record.civic,pending:record.pending}
    this.w=null;this.id=id;this.sealedFid=this.fid=state.fid
   }else{
    const v=await this.db('load',{id})
    this.id=id;this.w=prepareRoster(v);this.fid=await this.db('latest');this.preview=null
    this.sealedFid=this.fid&&this.w.people.length>=80&&await this.db('durable',{fid:this.fid})?this.fid:null
   }
   this.resetRuntime()
   if(this.w?.storyValley)await recallDay(this)
   return this.full(false)
  }
  if(this.preview){
   if(op==='list')return this.send({library:await this.db('list')})
   if(op==='sync')return this.full()
   if(op==='replay')return this.send({past:await this.db('replay',{fid:c.fid,dir:c.dir}),inspect:c.inspect,life:c.life,walk:c.walk})
   if(op==='atlas'&&(!c.fid||c.fid===this.fid))return this.send({atlas:this.preview.atlas})
  }
  if(op==='riverPage'||op==='profile'||op==='traffic'||op==='atlas'&&(this.preview||this.w?.river)){
   const record=this.riversGuide?.offline&&!this.cfg.key&&!this.budget.entries.length&&this.riversGuide.recordings?.[this.id]
   const catalog=record?.index===1&&record.fid===this.fid
   if(c.fid||this.preview&&catalog){
    const {p,page,request,version,life}=c
    const current=!c.fid?{seed:this.preview.state.seed,t:this.preview.state.t}:null
    const query={op,id,p,page,request,version,life,collective:c.collective===true,fid:c.fid||0}
    return this.send(await this.db('observe',{fid:c.fid||this.fid,query,current,catalog:catalog?this.fid:0}))
   }
  }
  if(op==='moment'&&(c.fid||this.preview)){
   const current=!c.fid?{seed:this.preview.state.seed,t:this.preview.state.t}:null
   return this.send({moment:await this.db('moment',{fid:c.fid||this.fid,person:id,life:c.life,current})})
  }
  if(this.preview&&!(op==='rivers'||op==='atTime'&&Number.isSafeInteger(c.t)))await this.materialize()
  const w=this.w
  if(op==='learningStudy'||op==='omenFuture'||op==='letterStudy'||op==='choiceStudy')return beginStudy(this,c)
  if(op==='followOmen')return followOmen(this,c)
  if(op==='stopOmenWatch'&&this.followingOmen){
   if(this.episode){await this.db('chapterErase');this.episode=null}
   this.followingOmen.care?.done?.()
   this.followingOmen=null;this.stopAt=0
   this.paused=true;this.rateAt=null
   await this.checkpoint()
   return this.send({...this.status(),omenInterrupted:true})
  }
  if(op==='stopStudy')return stopStudy(this,c)
  if(c.forecast!=null&&['omen','meteor'].includes(op)&&(c.forecast!==this.fid||!this.paused))throw Error('世界已向前走，请重新确认落点。')
  if(op==='needs'){
   if(!this.paused||this.followingOmen)throw Error('请先暂停，再看村口的情形。')
   return this.send({needs:{...presentNeeds(w),request:c.request,world:this.id,fid:this.fid}})
  }
  if(op==='windDesk'){
   if(!w.river?.agency)throw Error('请先选择会自主学习的河谷。')
   if(!this.paused||this.followingOmen)throw Error('请先暂停，再打开传书簿。')
   const desk=windDesk(w,c)
   const p=c.chooseTown?desk.towns.find(x=>x.n>0)?.p??c.p:c.p
   const drop=desk.book?previewOmen(w,{p,radius:c.radius,edition:desk.book.v,kind:'wind'}):null
   return this.send({windDesk:{...desk,drop,p,request:c.request,fid:this.fid,world:this.id}})
  }
  if(op==='omenPreview')return this.send({omenPreview:{world:this.id,request:c.request,...previewOmen(w,c)}})
  if(op==='dawnGlass'||op==='dawnDay'||op==='dawnFlock'||op==='dawnWind'){
   const day=op==='dawnDay',flock=op==='dawnFlock',wind=op==='dawnWind'
   if(!this.dawnGuide||this.cfg.key||this.busy)throw Error('神迹试演只在离线演示中开放。')
   const source=this.dawnGuide.rooms.find(r=>r.key===(wind?'bankroad':day||flock||c.site==='ridge'?'ridge':'delta'))
   if(!source)throw Error('还没有这座村子的记录。')
   await this.checkpoint()
   const fid=flock||wind?(await this.db('frameAt',{id:source.id,t:wind?184:120})).fid:source.fid
   const v=prepareRoster(await this.db('at',{id:source.id,fid}))
   if(wind&&(v.t!==184||!windDesk(v,{edition:78}).book))throw Error('演示中缺少第 184 小时的手稿。')
   if(flock&&v.t!==120)throw Error('演示中缺少第六天的起点。')
   v.parent={world:source.id,fid,t:v.t}
   beginEpoch(v,null,{kind:'frame',...v.parent})
   if(flock)v.river.attention=1
   v.title=wind?'借风传书':flock?'鸿雁送粮':day?'雨落谁家':'琉璃雨 · '+(source.key==='ridge'?'山口':'河汊')
   v.offline=true
   return this.commit(v,null,'',true)
  }
  if(op==='watchDay'){
   if(!w.river||this.dawnGuide||this.riversGuide||w.river.choice||this.stopAt||this.idle||this.followingOmen||this.rainWatch||this.dayEnd)
    throw Error('请先结束当前的观察，或作出守护选择。')
   if(!this.paused||c.fid!==this.fid)throw Error('时间已经改变，暂停后可以再看一天。')
   this.dayEnd=w.t+24
   this.paused=false;this.rateAt=null
   return this.send(this.status())
  }
  if(op==='freeTime'){this.dayEnd=0;return this.send(this.status())}
  if(op==='watchLetter'){
   const mail=w.river?.wind?.pages.find(x=>x.no===c.no)
   if(!mail||w.river.play!=='sandbox'||mail.at+72<=w.t||this.fid!==c.fid||!this.paused)
    throw Error('信件或时间已经变化，请从当前回音簿重新查看。')
   if(this.stopAt||this.followingOmen||this.idle||this.rainWatch||w.river.choice)
    throw Error('请先结束另一段观察或选择守护关系。')
   this.dayEnd=0;this.stopAt=mail.at+72
   this.rainWatch={rate:this.speed,end:this.stopAt,letter:mail.no}
   this.speed=3
   this.paused=false;this.rateAt=null
   return this.send({...this.status(),letterStart:{world:this.id,no:mail.no,end:this.stopAt,t:w.t,p:mail.changed[0]?.p??mail.p}})
  }
  if(op==='watchRain'){
   const z=w.river?.glaze?.zones.at(-1)
   if(!z||c.zone!==z.id||z.end<=w.t)throw Error('晶层已经改变，请再看一眼。')
   if(![24,48,168].includes(c.hours)||this.stopAt||this.followingOmen||this.idle||this.rainWatch)
    throw Error('另一段观察还在进行，请先停下。')
   if(w.river.choice)throw Error('先选择守护关系，再观察这场雨。')
   this.dayEnd=0;this.stopAt=Math.min(w.t+c.hours,z.end)
   this.rainWatch={rate:this.speed,end:this.stopAt}
   this.speed=3
   this.paused=false;this.rateAt=null
   return this.send({...this.status(),rainStart:{world:this.id,end:this.stopAt,t:w.t}})
  }
  if(op==='dawnFord'){
   if(!this.dawnGuide||this.cfg.key||this.busy)throw Error('过河小试只在离线演示中开放。')
   const {firstFord}=await import('./first-ford.mjs')
   await this.checkpoint()
   return this.commit(firstFord(),null,'',true)
  }
  if(op==='rivers'){
   if(this.busy)throw Error('当前请求还未结束')
   const v=openWorld({agency:true,purpose:true,play:c.play,map:c.map,seed:c.seed??753,guard:c.guard??1,offline:c.automatic===false||!!this.riversGuide||!!this.dawnGuide,dual:c.dual,scarce:c.scarce,landscape:c.landscape,rainMode:c.rainMode})
   const title=playerTitle(c.name)
   if(title)v.title=title
   await this.checkpoint()
   return this.commit(v,null,'',true)
  }
  if(op==='atTime'&&Number.isSafeInteger(c.t))return this.send({past:await this.db('time',{t:c.t,early:c.early})})
  if(w.river?.agency&&['improve','method','invent'].includes(op))
   throw Error('本局由居民自己发起研究。可在演化中查看新方法，或向居民传话。')
  if(op==='parallelStudy'){
   if(this.comparing)throw Error('上次同场对照仍在推演')
   const view=c.fid?await this.db('at',{fid:c.fid}):w
   if(!comparable(view,id,c.version))throw Error('请重新查看一条当前正在使用的个人学法')
   const world=this.id,packet={world,fid:c.fid||0,request:c.request,id,version:c.version}
   const life=view.people[id-1].life
   const done=reply=>{
    if(this.id!==world)return
    if(!packet.fid&&(!this.w||!revealed(this.w,id,life)))reply={error:'洞察已结束，请重新选择居民'}
    this.send({parallelStudy:{...packet,...reply}})
   }
   this.comparing=true
   reenact(view,c).then(result=>done({result}),e=>done({error:e.message})).finally(()=>{this.comparing=false})
   return
  }
  if(op==='riverPage'||w.river&&op==='atlas')return this.send(observe(w,this.id,c))
  if(w.river?.choice&&['step','pause','idle','confirmWish','oracle','oracleAI','appoint'].includes(op))throw Error('文明分裂，等待选择守护对象')
  if(contest(w)){
   if(['appoint','oracle','insight','inherit'].includes(op)){
    const v=structuredClone(w)
    let info
    if(op==='inherit'){chooseHeir(v,id);info='已选定新的守护对象'}
    if(op==='appoint'){appoint(v,id);info='使徒已选定'}
    if(op==='oracle')info=oracle(v,c.text,c.p).response
    if(op==='insight'){discern(v,id);info='洞察已生效，持续 48 小时'}
    await this.commit(v,w,'神殿决定前')
    if(op==='insight')markClassInsight(this,w,id)
    return this.send({info,divineDone:op,id})
   }
   if(op==='oracleAI'){this.generate(c);return}
   if(op==='signature')return this.offerWish(personalWish(w,c.p,c.radius??5),'神格与当地传说')
   if(op==='discardWish'){this.estimate=null;return this.send({info:'已放弃，未消耗神力'})}
   if(op==='forecastWish'){
    const x=this.estimate
    if(!x||x.ticket!==c.ticket||x.world!==this.id)throw Error('提案已过期，请重新预览')
    if(this.forecasting)throw Error('前一次试跑还未结束')
    this.forecasting=x
    const done=data=>{
     if(this.forecasting===x)this.forecasting=null
     if(this.id===x.world&&this.estimate===x)this.send({forecast:{ticket:x.ticket,...data}})
    }
    forecast({w,c:x.c,identity:x.identity,source:x.source}).then(done,e=>done({error:e.message}))
    return
   }
   if(op==='confirmWish'||op==='amendWish'){
    const x=this.estimate
    if(!x||x.ticket!==c.ticket||x.world!==this.id)throw Error('提案已过期，请重新预览')
    if(op==='amendWish'){
     if(!x.c.rule)throw Error('该提案没有可编辑的规则代码')
     return this.offerWish({...x.c,rule:{...x.c.rule,code:c.code,duration:c.duration??x.c.rule.duration}},'手动修订')
    }
    const v=commitWish(w,x.c,apply,x.identity,1,x.source)
    this.estimate=null;await this.commit(v,w,'施放神迹前')
    const changed=v.events.findLast(e=>e.seq>(w.eventNo||0)&&e.t===v.t&&(e.type==='omen'||e.type==='impact'))
    const detail=['omen','meteor'].includes(x.c.op)&&changed?.msg
    return this.send({info:detail||'神迹已降临，已留施放前快照',divineDone:'cast'})
   }
   if(op==='local'&&!/^(?:放|燃放|来|来一场|放个|放一场)?烟花[！!。]?$/.test(c.text?.trim()))return this.offerWish(local(w,c))
   if(['omen','species','climate','meteor','divine','rule','place','spawn','revive','off','cancelPower'].includes(op))return this.offerWish(c)
   if(['guide','interpret','dismiss','method','field','magnet','communityBranch','rewrite','improve','invent','chapter','research','adapt'].includes(op))
    throw Error('对抗模式中请通过使徒传话，居民自己决定行动')
   if(['reviews','growth','testRoutine'].includes(op)&&(!id||!revealed(w,id,c.life)))throw Error('尚未洞察此人的经历')
   if(['version','contrast'].includes(op)){
    const m=this.methods.find(v=>v.world===this.id&&v.v===c.version)
    if(!m?.life||!revealed(w,m.person,m.life))throw Error('尚未洞察该策略的作者')
   }
   if(op==='council')return this.send({riverPage:riverPage(w,{page:'学法'})})
  }
  if(op==='firework'||op==='local'&&/^(?:放|燃放|来|来一场|放个|放一场)?烟花[！!。]?$/.test(c.text?.trim())){
   if(!Number.isInteger(c.p)||c.p<0||c.p>=65536)throw Error('请选择地图上的烟花落点')
   return this.send({firework:c.p})
  }
  if(op==='sync')return this.full()
  if(op==='pause'){this.rateAt=null;this.paused=!this.paused;if(this.paused){this.endRainWatch();this.idle=0;await this.checkpoint()}return this.send(this.status())}
  if(op==='speed'){this.speed=this.speed===1?3:1;return this.send(this.status())}
  if(op==='step'){
   this.endRainWatch()
   this.paused=true;this.idle=0
   // A single step in the dedicated offline exercise can start a local
   // deliberation. Other worlds never enable auto work on a manual step.
   return this.tick(!!this.classID&&this.id===this.classID&&!!this.w?.offline&&!this.cfg.key)
  }
  if(op==='automatic'){
   if(this.dawnGuide&&c.enabled)throw Error('本次演示只重放原来的 AI 答复，不会发起付费请求。')
   if(this.busy)throw Error('当前请求结束后再切换自动思考')
   const v=structuredClone(w)
   v.offline=c.enabled!==true
   this.lastBlock='';this.nextAuto=0
   return this.commit(v,null,'')
  }
  if(op==='traffic')return this.send(observe(w,this.id,c))
  if(op==='moment'){
   if(contest(w)&&!revealed(w,id,c.life))throw Error('当时尚未洞察此人的见闻')
   const moment=await this.db('moment',{fid:this.fid,person:id,life:c.life})
   return this.send({moment})
  }
  if(op==='incident'){
   const fid=await this.db('locate',{person:id,life:c.life,seq:c.eventSeq,t:c.t})
   return this.send({past:await this.db('replay',{fid}),inspect:id,life:c.life})
  }
  if(op==='depot'){
   const {depotView}=await import('./stockbook.mjs')
   return this.send({depot:depotView(w,c.p),storeAt:c.p})
  }
  if(op==='population')return this.send({populationLog:await this.db('population')})
  if(op==='idle'){
   this.endRainWatch()
   if(c.minutes>0)await this.meter.begin(this.id,w.t,c.addedMB)
   this.dayEnd=0;this.stopAt=0;this.idle=c.minutes>0?Date.now()+Math.min(1440,c.minutes)*60000:0
   this.paused=!this.idle
   if(this.paused)await this.checkpoint()
   return this.send(this.status())
  }
  if(op==='budget'){
   if(this.busy||![c.total,c.reserve,c.cap].every(v=>Number.isFinite(v)&&v>=0)||!Number.isInteger(c.cap)||c.reserve>c.total)throw Error('请检查额度或等待当前任务完成')
   const b={...this.budget,total:c.total,reserve:c.reserve,cap:c.cap}
   await this.db('setting',{key:'budget',value:b});this.lastBlock='';this.budget=b;return this.send({...this.status(),info:'预算已保存'})
  }
  if(op==='list')return this.send({library:await this.db('list')})
  if(op==='notes'){
   const notes=await this.db('notes',{person:id||0,tribe:c.tribe||0,before:c.before||Number.MAX_SAFE_INTEGER,seq:c.beforeSeq||0})
   const name=id?w.people.find(a=>a.id===id)?.name:w.tribes?.[c.tribe]?.name
   return this.send({notes,article:chronicle(notes,id?'person':c.tribe?'tribe':'world',name)})
  }
  if(op==='replay')return this.send({past:await this.db('replay',{fid:c.fid,dir:c.dir}),inspect:c.inspect,life:c.life,walk:c.walk})
  if(op==='fork'){
   if(this.busy)throw Error('请等待本次生成结束')
   await this.checkpoint()
   const v=await this.db('at',{fid:c.fid})
   v.parent={world:this.id,fid:c.fid,t:v.t}
   beginEpoch(v,null,{kind:'frame',...v.parent})
   v.title=v.title.split(' · 分支')[0]+' · 分支 '+v.t
   log(v,'从存档 #'+this.id+' 第 '+v.t+' 小时的记录继续。',0,'opening')
   this.nextAuto=0
   return this.commit(v,null,'',true)
  }
  if(op==='growth'){
   const a=w.people.find(a=>a.id===id),life=contest(w)?a?.life:c.life
   const rows=await this.db('growth',{person:id,before:c.before||Number.MAX_SAFE_INTEGER,seq:c.beforeSeq||0})
   const events=life?rows.filter(e=>e.life===life):rows
   return this.send({growth:{id,events,name:a?.name,versions:this.methods.filter(m=>m.world===this.id&&m.person===id&&(!life||m.life===life)).map(m=>({v:m.v,t:m.t,name:m.name,rejected:m.rejected}))}})
  }
  if(op==='paths')return this.send({paths:paths(this,c)})
  if(op==='practice'){
   rehearse(this,c).catch(e=>this.send({proofError:{message:e.message,request:c.request}}))
   return
  }
  if(op==='reviews')return this.send({study:{world:this.id,person:id||0,life:c.life||0,reviews:reviewList(this,id,c.life),expenses:id?[]:expenses(this)}})
  if(op==='version'){
   const v=this.methods.find(m=>m.v===c.version)
   if(v?.world===this.id)return this.send({review:reviewView(this,v,true)})
   if(v&&w.people.some(a=>a.beliefs?.some(b=>b.version===v.v))){
    const review=await sharedMethod(this,v)
    if(review)return this.send({review})
   }
   throw Error('没有找到对应的原始方案')
  }
  if(op==='contrast'){
   if(this.comparing)throw Error('上次同场对照仍在推演')
   const origin=this.id
   const v=this.methods.find(m=>m.world===origin&&m.v===c.version&&!m.rejected)
   const prior=v?.failedCode&&this.methods.find(m=>m.world===origin&&m.person===v.person&&m.life===v.life&&
    m.v===v.failedVersion&&m.code===v.failedCode&&!m.rejected)
   if(!prior)throw Error('没有同一人的失败程序可对照')
   const fid=v.atFid||await this.db('locate',{t:v.at,person:v.person,life:v.life})
   const bound=retryTrial(this,fid,v)
   const snapshot=bound||await this.db('at',{fid})
   if(!bound&&(snapshot.t!==v.at||!snapshot.people.some(a=>a.id===v.person&&a.life===v.life&&!a.dead)))throw Error('找不到改写前的本人')
   const program=m=>({v:m.v,name:m.name,method:m.method,summary:m.summary,code:m.code,recipe:m.recipe||
    this.budget.entries.find(e=>e.world===origin&&e.proposal?.code===m.code)?.proposal?.recipe})
   this.comparing=true
   compareAsync(snapshot,v.person,program(v),v.v,program(prior)).then(comparison=>{
    deliverComparison(this,origin,v.person,v.life,{duel:{world:origin,actor:v.actor,person:v.person,t:v.at,v:v.v,
     name:'重试 '+prior.v+' 与 '+v.v,prior:prior.v,comparison}})
   }).catch(e=>deliverComparison(this,origin,v.person,v.life,{error:e.message})).finally(()=>{this.comparing=false})
   return
  }
  if(op==='testRoutine'){
   if(this.comparing)throw Error('上次同场对照仍在推演')
   const snapshot=await this.db('at',{fid:c.fid}),a=snapshot.people.find(v=>v.id===id)
   if(!revealed(snapshot,id,a?.life)||!revealed(w,id,a?.life))throw Error('当时尚未洞察此人的见闻')
   const r=a?.evidence
   if(!r||r.source!=='亲身经历'||r.t!==snapshot.t)throw Error('请从习得时刻开始对照')
   const origin=this.id
   this.comparing=true
   compareAsync(snapshot,id,{localRoutine:r.version,name:r.name},'local').then(comparison=>{
    deliverComparison(this,origin,id,a.life,{review:{world:origin,actor:a.name,person:id,t:r.t,v:'亲历',name:r.name,summary:r.to,comparison,local:true}})
   }).catch(e=>deliverComparison(this,origin,id,a.life,{error:e.message})).finally(()=>{this.comparing=false})
   return
  }
  if(op==='civic'){
   const records=await this.db('civic',{mission:c.mission||0,before:c.before||Number.MAX_SAFE_INTEGER,seq:c.beforeSeq||0,major:c.major})
   return this.send({civic:{records,mission:c.mission||0,major:!!c.major}})
  }
  if(op==='craft'){
   const design=+c.design||0
   if(!w.crafts)return
   const events=['工时','部落'].includes(c.view)?[]:await this.db('craft',{design,person:c.person||0,all:c.all,before:c.before||Number.MAX_SAFE_INTEGER,seq:c.beforeSeq||0})
   return this.send({craft:{...overview(w),events,design:craftsmanship(w,design),view:c.view}})
  }
  if(op==='profile')return this.send(observe(w,this.id,c,this.thinking))
  if(op==='transmission'){
   const {relayObservation}=await import('./relay-observation.mjs')
   return this.send({transmission:relayObservation()})
  }
  if(op==='relay'){
   const {relayTrial}=await import('./relay-sample.mjs')
   return this.send({review:{...relayTrial(),example:true}})
  }
  if(op==='example')return this.send({review:{...sampleTrial,example:true}})
  if(op==='council'){
   const people=w.people.filter(a=>a.evidence||a.lastResult).map(a=>{
    const r=a.evidence||a.lastResult
    return {id:a.id,name:a.name,t:r.t,skill:r.name,used:!!(r.applied||a.routine?.[r.version]?.used)}
   }).sort((a,b)=>b.t-a.t)
   return this.send({council:{people:people.slice(0,40),reviews:reviewList(this),learning:await this.db('learning'),tribes:Object.values(w.tribes||{}),lost:w.lost.slice(-20),rules:w.rules,law:w.law||null,designs:w.designs||[],versions:await councilVersions(this),reports:w.socialLog?.slice(0,8)||[]}})
  }
  if(op==='communityBranch'){
   if(w.civic||w.script||w.mode!=='tribe'||this.busy)throw Error('请选择尚未启用部落往来的群体世界，等待 AI 空闲后再开分支')
   await this.checkpoint()
   const v=structuredClone(w)
   startSociety(v)
   v.title=w.title.split(' · ')[0]+' · 部落分支'
   v.parent={world:this.id,t:v.t,fid:this.fid}
   beginEpoch(v,null,{kind:'community',...v.parent})
   delete v.craftDemo
   log(v,'保留原有居民与库存，从这里开始新的部落往来。',0,'opening',v.focus)
   this.nextAuto=0;await this.commit(v,null,'',true)
   return this.send({communityBranch:true})
  }
  if(op==='new'||op==='restore'){
   if(this.busy)throw Error('请等待本次生成结束')
   await this.checkpoint()
   const v=op==='new'?fresh(c.mode,c.seed||753,c.n||23,c.text):await this.db('restore',{snap:id})
   if(op==='new'){v.offline=c.automatic===false;v.livingHistory=c.livingHistory!==false;if(v.civic?.demo)v.households=c.households??(v.livingHistory&&!c.watchNation)}
   if(op==='new'&&c.watchNation&&v.civic?.demo){v.watchNation=true;v.title='诸城 · 丰年'}
   if(op==='new'&&c.longRun&&c.mode==='valley'){v.title='文明长局 · 初晴河谷';v.longRun=true}
   if(op==='restore'){
    v.parent={world:this.id,t:v.t,snap:id}
    beginEpoch(v,null,{kind:'snapshot',...v.parent})
    v.title+=' · 分支';log(v,'从快照延续新的历史。',0,'opening')
   }else if(v.livingHistory)beginEpoch(v,c.mode||'valley')
   this.nextAuto=0;await this.commit(v,null,'',true)
   if(op==='new'&&v.civic?.demo){
    this.paused=false;this.speed=3;this.stopAt=v.watchNation?0:360
    this.send({...this.status(),frontier:true})
   }
   if(op==='new'&&v.longRun){
    this.paused=false;this.speed=1
    this.send({...this.status(),longRun:true})
   }
   if(op==='new'&&c.mode==='craft'){
    this.paused=false;this.speed=3
    this.send({...this.status(),craftDemo:true})
   }
   if(op==='new'&&c.mode==='journey'){
    this.paused=false;this.stopAt=16
    this.send({...this.status(),journey:true})
   }
   return
  }
  if(contest(w)&&op!=='ai'&&op!=='save')throw Error('这项干预需要神殿授权')
  if(op==='local'||!contest(w)&&op==='ai'&&/^(陨石无磁性|禁止磁性|陨石没有磁性|允许磁性|恢复磁性)$/.test(c.text.trim()))c=local(w,c)
  else if(['interpret','ai','chapter','improve','adapt','rewrite','invent'].includes(op)){this.generate(c);return}
  // Large local impacts run on the same serialized command queue as tick().
  // Its last immutable frame is also the rollback point. Never share this
  // path with generated rules, a concurrent proposal, or a competing deity.
  const anchored=!!(op==='meteor'&&w.river?.play==='sandbox'&&w.people.length>=700&&this.fid&&!this.busy&&!this.comparing)
  const firstEvent=w.eventNo||0
  const v=anchored?w:structuredClone(w)
  if(anchored){
   const prev=this.fid
   try{
    apply(v,c)
    await this.commit(v,w,'干预前')
   }catch(error){
    if(this.fid===prev){
     this.w=prepareRoster(await this.db('at',{fid:prev}))
     this.surfaceStamp=null;this.lastTiles=null
    }
    throw error
   }
  }else if(op==='method'){
   const record=this.methods.find(x=>x.v===c.version&&!x.rejected)
   const choice=record?.world===this.id?record:await sharedMethod(this,record)
   if(!choice)throw Error('没有找到该学习方法')
   v.research=choice.v
   if(v.river)v.selectedMethod=choice.v
   v.gen++
   log(v,'后续复盘参考 '+choice.v+' 的学习方法。',0,'policy')
  }else if(op!=='save')apply(v,c)
  if(!anchored)await this.commit(v,w,op==='save'?'手动快照':'干预前')
  const result=v.events.findLast(e=>e.seq>firstEvent&&['impact','law','omen'].includes(e.type))
  if(c.op==='guide')this.send({guided:id,info:guidanceInfo(v.people.find(b=>b.id===id))})
  else this.send({info:op==='save'?'快照已保存':['omen','meteor','species','climate','cancelPower'].includes(c.op)?result?.msg||'已施展':'已生效 · 改动前已留快照'})
 }
}
