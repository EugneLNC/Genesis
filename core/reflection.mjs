import {enroll} from './field-notes.mjs'
import {learningPrompt,acceptLearning,method,transfer} from './inquiry.mjs'
import {teamPrompt,acceptTeam,versionFor,ring} from './expedition.mjs'
import {surveyRequest,surveyPrompt,acceptSurvey,resolveSurvey} from './surveyors.mjs'
import {ask} from './works.mjs'
import {fisherJob,fisherPrompt,acceptFisher,finishFisher} from './estuary-counsel.mjs'
import {wayfinderJob,wayfinderPrompt,acceptWayfinder,finishWayfinder} from './wayfinder.mjs'
import {furnaceJob,forgePrompt,acceptFurnace,finishFurnace} from './copper.mjs'
import {refugeJob,refugePrompt,acceptRefuge,finishRefuge} from './refuge.mjs'
import {councilPrompt,deliberate} from './commons.mjs'
import {proposeTool} from './craft.mjs'
import {log} from './rules.mjs'
import {fieldJob,fieldPrompt,adoptSowing} from './fieldwork.mjs'
import {activeResidents} from './roster.mjs'
import {adoptRoute,routePrompt,routeMethod} from './navigation.mjs'
import {lineRequest,linePrompt,acceptLine} from './line.mjs'
const person=(w,id)=>w.people[id-1]
const group=(w,id)=>w.civic?.groups[id]
export function studyTask(w){
 return studyOptions(w).sort((a,b)=>b.impact-a.impact||a.t-b.t)[0]
}
export function studyOptions(w){
 const r=w.river
 if(!r||w.fixedRoutines)return []
 const options=[]
 if(r.schema>=5)for(const s of Object.values(w.traffic?.points||{})){
  if(!s.distribution)continue
  const job=lineRequest(w,s)
  if(job)options.push(job)
 }
 for(const event of r.failures){
  if(event.reviewed||w.t-event.t>192)continue
  if(event.role==='试验'){
   const a=person(w,event.id)
   if(!a||a.life!==event.life||a.dead||a.guide||a.project||a.hand?.job||!a.memory.some(m=>m.k==='tree'))continue
  }else{
   const g=group(w,event.tribe)
   if(!g||g.extinct||(versionFor(w,g,event.role)?.id||0)!==event.v)continue
  }
  options.push(event)
 }
 for(const a of activeResidents(w)){
  if(a.fishing){const job=fisherJob(w,a);if(job)options.push(job)}
  if(a.wayfinding){const job=wayfinderJob(w,a);if(job)options.push(job)}
  if(a.smith){const job=furnaceJob(w,a);if(job)options.push(job)}
  if(a.refuge){const job=refugeJob(w,a);if(job)options.push(job)}
  if(a.tillage){const job=fieldJob(w,a);if(job)options.push(job)}
  if(!a.study?.misses||a.dead||a.guide)continue
  const miss=a.study.samples.findLast(x=>!x.ok)
  if(!miss||a.study.lastModel>=miss.t||miss.t<w.t-144)continue
  options.push({t:miss.t,id:a.id,life:a.life,tribe:a.tribe||0,impact:15+Math.min(20,a.study.misses*4),role:'学法',v:a.study.active})
 }
 for(const g of Object.values(w.civic?.groups||{})){
  if(g.survey){const next=surveyRequest(w,g);if(next)options.push(next)}
  if(!g.extinct&&g.statute&&g.broken&&g.members.length>=3&&(!g.lawAI||w.t-g.lawAI>=144)&&g.statute.since>w.t-168)
   options.push({t:g.statute.since,tribe:g.id,role:'制度',v:g.statute.id,impact:23+g.broken})
 }
 return options
}
export function routeTask(w,c){
 if(!w.river||c?.reason!=='渡口断供')return
 const a=person(w,c.id)
 if(!a||a.dead||!a.fordReports)return
 return {role:'行路',t:c.queuedAt,id:a.id,tribe:a.tribe||0,life:a.life,v:routeMethod(w,a).id,incidentKey:c.incidentKey}
}
export function prepareStudy(w,job){
 if(job.role==='退路')return refugePrompt(w,job)
 if(job.role==='配粮')return linePrompt(w,job)
 if(job.role==='行路')return routePrompt(w,job)
 if(job.role==='渔计')return fisherPrompt(w,job)
 if(job.role==='辨路')return wayfinderPrompt(w,job)
 if(job.role==='炉法')return forgePrompt(w,job)
 if(job.role==='田作')return fieldPrompt(w,job)
 const a=person(w,job.id),g=group(w,job.tribe)
 if(job.role==='学法'){
  if(!a?.study?.samples.length||a.dead||a.life!==job.life||a.study.active!==job.v)throw Error('核验经历已变化')
  if((a.tribe||0)!==job.tribe)throw Error('当事人已经迁到另一处聚落')
  if(a.study.lastModel>=job.t)throw Error('这次经历已经复盘过')
  const messages=learningPrompt(w,a)
  if(w.river?.schema>=58)messages[0]+='所有分支都须给四个整数，包括不复核时。采信或暂缓的末两项都填1。亲眼所见可写 if(x.direct)return [0,160,1,1]。请自行检查六个布尔值组成的全部64种情况都在合法范围内。'
  return messages
 }
 if(job.role==='试验'){
  if(!a||a.dead||a.life!==job.life)throw Error('原来的工匠已经离开')
  if(a.project||a.hand?.job||a.guide||!a.memory.some(m=>m.k==='tree'))throw Error('工匠正在忙或没见到可用木材')
  return ['根据一次虚构的工具制作失败，设计能真正试制的改进。只能用能看到或拥有的材料，若未见石头则stone必须为0。返回JSON {name,idea,stone,long,wedge,stroke}。name为中文名，idea写想验证的猜想，stone为0到2整数，long和wedge为布尔值，stroke 必须是 JSON 字符串，例如 "x=>Math.min(2,x.limit)"，内部只用单引号。完整返回格式 {"name":"短镐","idea":"试试看","stone":1,"long":false,"wedge":true,"stroke":"x=>Math.min(2,x.limit)"}。stroke 是同步箭头函数 x=>整数，x.target为tree或rock，x.limit为当前材料可承受的工作上限，返回1至x.limit。不得写入世界状态。',JSON.stringify({name:a.name,job:job.idea,cost:job.cost,tried:a.hand?.fail,wood:a.wood,stone:a.stone,rock:a.memory.some(m=>m.k==='rock'),tree:a.memory.some(m=>m.k==='tree')})]
 }
 if(!g||g.extinct)throw Error('原聚落已不存在')
 if(job.role==='营建')return surveyPrompt(w,g,job)
 if(job.role==='制度'){
  if(g.statute?.id!==job.v)throw Error('原有制度已改变')
  return councilPrompt(w,g)
 }
 if(!['军队','商队'].includes(job.role)||(versionFor(w,g,job.role)?.id||0)!==job.v)throw Error('队伍已换了出行办法')
 return teamPrompt(w,g,job.role)
}
import {punctuation} from './field-check.mjs'
export function settleStudy(w,job,reply,meta={}){
 const r=w.river,a=person(w,job.id),g=group(w,job.tribe)
 const x=ring(r.intelligence??=[],{...job,t:w.t,trigger:job.t,model:meta.model||'DeepSeek',cost:meta.cost,reply,adopted:false},48)
 if(meta.format)x.format=meta.format
 try{
  prepareStudy(w,job)
  const clean=r.schema>=43&&punctuation(reply?.code)
  if(clean){
   x.submitted=reply.code
   x.repair='将全角标点换成半角，保留引号内原话'
   x.reply=reply={...reply,code:clean}
  }
  if(job.role==='配粮')acceptLine(w,job,reply,x)
  else if(job.role==='退路')acceptRefuge(w,job,reply,x)
  else if(job.role==='营建')acceptSurvey(w,g,job,reply,x,ask)
  else if(job.role==='行路')adoptRoute(w,job,reply,x)
  else if(job.role==='渔计')acceptFisher(w,job,reply,x)
  else if(job.role==='辨路')acceptWayfinder(w,job,reply,x)
  else if(job.role==='炉法')acceptFurnace(w,job,reply,x)
  else if(job.role==='田作')adoptSowing(w,job,reply,x)
  else if(a&&job.role==='学法'){
   a.study.lastModel=w.t
   const old=method(w,a)
   const v=acceptLearning(w,a,reply)
   x.before=transfer(old);x.after=transfer(v);x.codeVersion=v.id;x.adopted=true
  }else if(job.role==='试验'){
   proposeTool(w,a,reply);x.adopted=true
  }else if(job.role==='制度'){
   g.lawAI=w.t
   const v=deliberate(w,g,reply)
   if(!v)throw Error('议事者尚未到齐，保留旧制度')
   x.codeVersion=v.id;x.adopted=v.adopted
   if(!v.adopted)x.reason=v.authorized?(v.outcome?.result||'居民已同意迁居，结果以分仓答复为准'):'议案未获通过或无人能落实'
  }else{
   const v=acceptTeam(w,g,job.role,reply)
   x.codeVersion=v.id;x.adopted=true
   if(v.repair)x.repair=v.repair
  }
 }catch(e){x.reason=e.message}
 enroll(w,x)
 if(job.role==='行路')w.requests=w.requests.filter(m=>m.key!==job.incidentKey)
 if(job.role==='渔计')finishFisher(w,job)
 if(job.role==='辨路')finishWayfinder(w,job)
 if(job.role==='炉法')finishFurnace(w,job)
 if(job.role==='退路')finishRefuge(w,job)
 if(job.role==='营建')resolveSurvey(g,job,w.t)
 const event=r.failures.find(e=>e.role===job.role&&e.t===job.t&&e.id===job.id&&e.tribe===job.tribe&&e.mid===job.mid)
 if(event)event.reviewed=w.t
 log(w,(a?.name||g?.name||'河谷')+'复盘了'+job.role+'。'+(x.adopted?'开始验证新办法。':'这次沿用原办法。'),a?.id||0,'think',a?.p??g?.p)
 return x
}
