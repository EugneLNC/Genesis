import {applied,resultOf} from './field-notes.mjs'
import {roadAgenda,openRoadSurvey} from './road-use.mjs'
// Public works have a local agenda. A survey orders actual, previously seen sites.
// The council can refuse, crews may leave, and the depot still charges materials.
import {dist} from './web/land.js'
import {ground} from './atlas.mjs'
import {register} from './inquiry.mjs'
import {ring} from './expedition.mjs'
import {run,log} from './rules.mjs'
export const zoning=w=>w.river?.schema>=9&&w.river.play!=='sandbox'
const kinds=['架桥','渡船','拓宽','修渠','分仓','迁居','铺路']
const priorities={
 军事:['架桥','铺路','拓宽'],外交:['架桥','渡船'],经济:['修渠','分仓','拓宽'],
 科技:['渡船','修渠','架桥'],文化:['迁居','铺路'],信仰:['迁居','分仓']}
const flags=['ready','urgent','costly','failed','local','aligned']
const labels=['料齐有人会做','有人受困','地势难行','有过挫折','距主仓近','符合本地目标']
const inputs=kinds.flatMap(kind=>Array.from({length:64},(_,i)=>({kind,...Object.fromEntries(flags.map((k,b)=>[k,!!(i&1<<b)]))})))
const key=x=>kinds.indexOf(x.kind)*64+flags.reduce((n,k,b)=>n+(x[k]?1<<b:0),0)
const describe=x=>[x.kind,...labels.filter((_,i)=>x[flags[i]])].join(' · ')
const first=x=>({架桥:9,渡船:9,拓宽:8,修渠:7,分仓:6,迁居:6,铺路:5})[x.kind]
export const ordinary={id:0,kind:'营建',name:'沿用旧次序',code:first.toString(),table:inputs.map(first)}
const active=(w,g)=>w.river.versions[g.survey?.v]||ordinary
export function compileSurvey(code){
 if(typeof code!=='string'||!code.trim()||code.length>3000)throw Error('营建办法须是简短的同步函数')
 const out=run('xs=>xs.map(x=>('+code+'\n)(x))',inputs)
 if(!Array.isArray(out)||out.length!==inputs.length||out.some(x=>!Number.isFinite(x)))
  throw Error('每处候选地点都要返回一个有效的优先级数值')
 if(!inputs.some((x,i)=>x.ready&&x.urgent&&out[i]>0))throw Error('已备齐的急需工程都无法进入表决')
 return out.map(n=>Math.max(0,n))
}
function priority(candidates,v){
 let choice=null,best=0
 for(const q of candidates){
  const score=v.table[q.idx]
  if(score>best){best=score;choice=q}
 }
 return choice
}
function judgement(e,v){
 const q=priority(e.options,v)
 return q?q.kind+' · '+q.land+' ('+(q.p%256)+', '+(q.p>>8)+')':'暂缓议事'
}
function changes(current,prior=ordinary){
 const examples=[],rows=current.hearings??[]
 for(const e of rows.slice().reverse()){
  const before=judgement(e,prior),after=judgement(e,current)
  if(before!==after)examples.push({case:'当时可选 '+e.options.map(q=>q.kind).join('、'),t:e.t,before,after})
 }
 const observed=examples.length
 let changed=0
 for(const [i,x] of inputs.entries())if(current.table[i]!==prior.table[i]){
  changed++
  if(examples.length<3)examples.push({case:describe(x),before:'优先级 '+prior.table[i],after:'优先级 '+current.table[i]})
 }
 return {all:inputs.length,changed,observed,examples:examples.slice(0,3)}
}
export const surveyChanges=(v,p)=>changes(v,p||ordinary)
function tell(w,g,v){
 const msg=v.adopted?'决定试行「'+v.name+'」':'没能通过「'+v.name+'」'
 log(w,g.name+msg+'。'+v.why,0,'works',g.p).detail={g:g.id,v:v.id,kind:'营建',adopted:v.adopted}
}
const byTerrain=x=>x.ready?Math.min(9,2+(x.urgent?4:0)+(x.aligned?2:0)+(x.costly&&x.kind==='铺路'?2:0)+(x.local?1:0)):0
const anotherSite=x=>x.ready?Math.min(9,(x.failed?1:4)+(x.urgent?2:0)+(x.costly?1:0)+(x.aligned?2:0)):0
const doSmall=x=>x.ready?(x.local||x.kind==='铺路'?9:x.urgent?7:4):0
const schemes=[
 ['先备料，再看险地',byTerrain,'优先处理受阻处和本地要务，凑齐物料和熟手再动议。'],
 ['换一条路试试',anotherSite,'先考虑没有失败记录的方案，给难走的路段更高顺位。'],
 ['先近后远',doSmall,'人手难凑，先做短途活和住家附近的路。']]
function ears(g){
 return g.survey??={v:0,attempts:[],failures:0}
}
const testimony=notes=>notes.attempts.filter(e=>e.end!=null).slice(-5).map(({t,kind,status,reason,options})=>({t,kind,status,reason,options}))
function reconsider(w,g,e){
 if(w.fixedRoutines)return
 const notes=ears(g),v=active(w,g)
 notes.failures++
 // Advice from a model is never overwritten by an old local fallback.
 if(v.source!=='DeepSeek'){
  for(const [name,rule,why] of schemes){
   if(notes.learned?.includes(name))continue
   const table=inputs.map(rule)
   if(priority(e.options,{table})===priority(e.options,v))continue
   const next=register(w,{kind:'营建',name,why,code:rule.toString(),table,tribe:g.id,owner:g.id,
    parent:v.id,hearings:testimony(notes),source:'工匠复盘',adopted:true,evidence:[e.t]})
   ;(notes.learned??=[]).push(name)
   notes.v=next.id
   e.revision=next.id
   tell(w,g,next)
   break
  }
 }
 if(notes.failures>=2||e.paid)notes.review={role:'营建',t:w.t,at:e.t,v:notes.v,tribe:g.id,impact:Math.min(49,19+notes.failures*4+(e.paid?13:0))}
}
function finish(w,g,e,j){
 Object.assign(e,{end:w.t,status:j.status,reason:j.reason,paid:!!j.paid,labor:j.labor})
 if(j.status==='落成'){
  if(w.river.schema>=81)openRoadSurvey(w,g,e,j)
  g.survey.failures=0
  delete g.survey.review
  return
 }
 reconsider(w,g,e)
}
export function hearWorks(w,g,j){
 if(!j.survey||!g?.survey)return
 const e=g.survey.attempts.findLast(row=>row.job===j.id)
 if(e&&e.end==null){
  resultOf(w,e.v,j.p,j.kind+j.status)
  finish(w,g,e,j)
 }
}

// No map scan here. Candidates originate in nearby workers' observations.
// Keep only one candidate per actual project + position.
export function discuss(w,g,voters,sites,prices,canMake,submit){
 if(!sites.length)return
 const notes=ears(g),v=active(w,g),b=w.build[g.p]
 const seen=new Set(),options=[]
 for(const site of sites){
  const {kind,p}=site,tag=kind+':'+p
  if(seen.has(tag))continue
  seen.add(tag)
  const [wood,stone]=prices[kind],land=ground(w,p)
  const ready=b.stock>0&&b.wood>=wood&&(b.stone||0)>=stone&&voters.some(a=>!a.project&&canMake(w,a,kind))
  const prior=notes.attempts.findLast(e=>e.kind===kind&&e.p===p&&e.end!=null&&w.t-e.end<=144)
  const traits={kind,ready,urgent:!!site.pressure,costly:land.march>=1.4||land.march===0,failed:!!prior&&prior.status!=='落成'&&prior.status!=='候料',
   local:dist(p,g.p)<=4,aligned:!!priorities[g.goal?.name]?.includes(kind)}
  const idx=key(traits)
  options.push({kind,p,idx,land:land.name,who:site.who,score:v.table[idx],price:[wood,stone]})
 }
 const base=priority(options,v)
 const road=w.river.schema>=81&&roadAgenda(w,g,options,sites,base)
 const choice=road?.switched?options.find(q=>q.kind==='铺路'&&q.p===road.p):base
 const row=ring(notes.attempts,{t:w.t,g:g.id,v:v.id,p:choice?.p??g.p,kind:choice?.kind||'暂缓',options,
   stock:[b.wood||0,b.stone||0,b.stock],goal:g.goal?.name},10)
 if(road)row.road=road
 if(v.id)applied(w,v.id,row.p,choice?'提请议事，优先'+row.kind:'这次暂缓动工')
 if(!choice){
  row.end=w.t
  row.status='候料'
  row.reason=options.some(q=>inputs[q.idx].ready)?'现行办法暂缓了所有备选工程':'料没备齐或缺少熟手，等下次再议'
  if(options.some(q=>inputs[q.idx].ready))reconsider(w,g,row)
  return
 }
 const site=sites.find(q=>q.kind===choice.kind&&q.p===choice.p)
 const why=road?.switched?'同等优先，按主仓收到的来路记录改选。'+road.reason.name:site.why
 const j=submit(w,g,site.kind,site.p,voters,why,site.path)
 if(!j){notes.attempts.pop();return}
 row.job=j.id;row.status=j.status;row.yes=j.yes.length;row.no=j.no.length
 j.survey={v:v.id,options,witness:site.who}
 if(j.end!=null)finish(w,g,row,j)
 return j
}
export function publicSurveys(w){
 return Object.values(w.civic?.groups||{}).filter(g=>g.survey).flatMap(g=>g.survey.attempts.slice(-6).map(e=>({...e,
  options:e.options.map(q=>({...q,basis:describe(inputs[q.idx]),ready:inputs[q.idx].ready}))})))
  .sort((a,b)=>b.t-a.t).slice(0,18)
}
export function surveyRequest(w,g){
 const s=g?.survey,v=s?.review
 if(!v||g.extinct||w.fixedRoutines||!zoning(w)||v.v!==s.v||w.t-v.t>144||w.t-v.t<2||s.pause>w.t)return
 const voters=g.members.filter(id=>{const a=w.people[id-1];return !a.dead&&a.age>=48&&!a.duty&&!a.guide&&dist(a.p,g.p)<=9})
 if(voters.length>=2)return {...v}
}
function check(w,g,job){
 const v=surveyRequest(w,g)
 if(!v||v.at!==job.at||v.t!==job.t||v.v!==job.v)throw Error('当地又有新情况，暂不更换营建办法')
}
export function surveyPrompt(w,g,job){
 check(w,g,job)
 const prior=active(w,g)
 const cases=testimony(g.survey).map(({t,kind,status,reason,options})=>({
  t,kind,status,reason,sites:options.map(q=>({x:inputs[q.idx],then:q.score,score:prior.table[q.idx],land:q.land}))}))
 return ['你是虚构聚落的营建议事者。根据现场报告重写一段纯同步 JS，改变先做哪项工程。每处候选调用一次，x=>优先级数值（建议1到9，非正数代表暂缓），分数最高者提交居民投票，同分选第一，全部0则缓建。x.kind 为架桥、渡船、拓宽、修渠、分仓、迁居、铺路之一。其余参数为布尔值。ready 是物料和熟练工都够，urgent 当地受困，costly 难走，failed 此地点做同类工程近期失败，local 靠近主仓，aligned 与聚落目标一致。then 是表决时的分数，score 是当前办法回看同一现场的分数。最高分胜出，同分按原列表先后。不得决定投票、凭空制造资源或知道未来。请具体重演给定 cases 的旧优先级，比较的是当前 score 排出的首选与新首选。在至少一次真实受挫的选址中换掉当前第一名或让它缓建（只有一处可选时必须从正数变为0或反之），不是只改分数，已备齐的紧急工作不可全部搁置。保留旧方法中有效的部分。只返回 JSON {"name":"简短中文名","why":"结合一个实际报告，说明这次准备怎样改","code":"x=>..."}。',JSON.stringify({community:g.name,prior:prior.code,cases})]
}
export function acceptSurvey(w,g,job,reply,x,ask){
 check(w,g,job)
 const notes=g.survey
 const prior=active(w,g),hearings=testimony(notes)
 const table=compileSurvey(reply.code)
 const diff=changes({table,hearings},prior)
 const affected=hearings.filter(e=>e.status!=='落成'&&priority(e.options,{table})!==priority(e.options,prior))
 const voters=g.members.map(id=>w.people[id-1])
 const votes=affected.length?ask(w,g,voters,'营建'):null
 const adopted=!!votes&&votes.yes.length>=2&&votes.yes.length>votes.no.length
 const next=register(w,{kind:'营建',tribe:g.id,owner:g.id,parent:prior.id,source:'DeepSeek',code:reply.code,
  name:String(reply.name||'新选址法').slice(0,30),why:String(reply.why||'议事者希望换个地方试试').slice(0,140),table,hearings,
  evidence:[job.at],adopted,votes,tested:hearings.length,affected:affected.length,observed:diff.observed})
 if(adopted)notes.v=next.id
 else x.reason=affected.length?'在场居民没有多数支持':'受挫时的首选工程没有改变'
 const last=notes.attempts.find(e=>e.t===job.at)
 if(last)last.hearing=next.id
 x.codeVersion=next.id;x.adopted=adopted
 tell(w,g,next)
}
export function resolveSurvey(g,job,t){
 const s=g?.survey
 if(s?.review?.at===job.at&&s.review.t===job.t){
  delete s.review
  s.pause=t+72
 }
}
