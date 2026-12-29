// Read a resident's existing receipts. No additional simulation frames or
// parallel copies of programs are saved for this page. A trial, an idea in
// reserve, a settled action and a new learning procedure are distinct facts.
import {contest,revealed} from './divinity.mjs'
import {compareAsync,retryTrial} from './field-plan.mjs'

const belongs=(r,v)=>r?.person===v.person&&r.life===v.life
const local=v=>v.selfWritten||v.local?.from
const period=12
export function windowsOf(r){
 if(!r?.evaluator||!belongs(r.evaluator,r))return []
 const rows=[]
 // Earlier worlds retain the first complete observation separately from
 // the last few judgments. Do not interpret an unexercised idea as a test.
 const f=r.outcome
 if(f?.assay?.used&&f.elapsed===period&&f.life===r.life&&f.version===r.evaluator.version)
  rows.push({begin:f.until-period,end:f.until,used:f.assay.used,course:f.assay.course,low:f.after?.low})
 for(const h of r.evaluator.history||[])if(h.used&&h.end-h.begin===period&&!rows.some(x=>x.begin===h.begin))rows.push(h)
 return rows.filter(h=>h.course?.length===period&&h.course.every(e=>Array.isArray(e)&&e.length===5))
}
export function statusOf(v,r,policy,idea){
 if(v.rejected)return '未采用'
 if(r?.rollback)return '已回退'
 if(idea?.version===v.v)return '等待相似困境'
 const s=r?.opportunity
 if(s?.withdrawn||policy?.off)return '已撤回'
 const used=s?.used??policy?.uses
 if(used)return '已实践 '+used+' 次'
 if(policy)return '待实践'
 if(v.held&&!r?.activated)return '未再遇到'
 if(s)return '未用上'
 return '已归档'
}
function entry(w,v){
 const r=w.reviewRuns?.[v.v]
 return belongs(r,v)?r:null
}
function proof(w,v){
 const r=entry(w,v),a=w.people[v.person-1]
 const same=a?.id===v.person&&a.life===v.life
 const p=same&&a.method===v.v?a.policy:null
 const q=r?.opportunity,h=r?.evaluator
 const used=v.rejected?0:q?.used??p?.uses??(r?.outcome?.applied?1:0)
 const status=statusOf(v,r,p,same&&a.idea)
 const count=h?.writer?.changed??v.writerTrial?.changed
 return {v:v.v,t:v.t,status,used,source:local(v)||null,adopted:!v.rejected,
  ...(q?{offered:q.offered,delegated:q.delegated,first:q.firstUse,last:q.lastUse}:{}),
  ...(r?.rollback||q?.withdrawn?{stopped:true}:{}),
  ...(Number.isInteger(count)?{writer:count}:{}),
  ...(h?.changed!=null?{audit:h.changed}:{})}
}
function brief(w,v){
 const p=proof(w,v),r=entry(w,v),h=r?.evaluator
 const focus=windowsOf(r)
 const samples=(focus.length<=2?focus:[focus[0],focus.at(-1)]).map(e=>({
  begin:e.begin,end:e.end,used:e.used,low:e.low,
  hp:e.course.at(-1)[2],food:e.course.at(-1)[3]}))
 const stop=v.rejected||r?.rollback
 const attempt=h?.writer?.attempt,follow=h?.follow
 const change=String(v.summary||v.change||v.name||'').slice(0,176)
 const reason=String(v.failure?.detail||v.reason||'').slice(0,108)
 return {...p,reason,change,samples,
  ...(stop?{stop:String(stop).slice(0,134)}:{}),
  ...(attempt?.waitForMeal&&!attempt.revisited&&follow&&follow.through<follow.stop&&!follow.done?{wait:follow.stop}:{}),
  ...(h?.last?{lastCheck:{t:h.last.end,action:h.last.action,test:h.last.test,detail:h.last.detail}}:{}),
  ...(r?.firstChange?{turn:{t:r.firstChange.t,before:r.firstChange.before,after:r.firstChange.after}}:{})}
}

function valid(w,v){
 return Number.isInteger(v.person)&&v.person>0&&v.life>0&&w.people[v.person-1]?.id===v.person&&
  v.t<=w.t&&revealed(w,v.person,v.life)
}
const mask={all:true,local:true,used:true,learning:true}
const applies=(p,key)=>key==='all'||key==='local'&&p.source||key==='used'&&p.used||key==='learning'&&p.adopted&&(p.writer||p.audit)
const zero=()=>({total:0,adopted:0,used:0,local:0,independent:0,stopped:0,learning:0})
function add(stats,p){
 stats.total++
 if(p.source)stats.local++
 if(!p.adopted)return
 stats.adopted++
 if(p.used){stats.used++;if(p.source)stats.independent++}
 if(p.writer||p.audit)stats.learning++
 if(p.stopped)stats.stopped++
}
// The index may only aggregate the currently visible lives, including
// statistics and sort order. Do not publish hidden counts as differences.
export function paths(game,c={}){
 const w=game.w,id=c.id||0,life=c.life||w.people[id-1]?.life||0
 if(c.fid||!w.river||!Number.isSafeInteger(id)||id<0||id&&(
  w.people[id-1]?.id!==id||!Number.isInteger(life)||life<=0||!revealed(w,id,life)))throw Error('请先查看本世界中已洞察的这一次生命')
 const section=typeof c.filter==='string'&&Object.hasOwn(mask,c.filter)?c.filter:'all',skip=Math.max(0,Number.isSafeInteger(c.skip)?c.skip:0)
 const overall=zero(),items=[],residents=new Map()
 for(let i=game.methods.length-1;i>=0;i--){
  const v=game.methods[i]
  if(!v||v.world!==game.id||id&&(v.person!==id||v.life!==life)||!valid(w,v))continue
  const p=proof(w,v)
  add(overall,p)
  if(id){
   if(applies(p,section))items.push(v)
   continue
  }
  const k=v.person+'/'+v.life
  let s=residents.get(k)
  if(!s){
   s={id:v.person,life:v.life,name:v.actor||w.people[v.person-1].name,...zero()}
   residents.set(k,s)
  }
  add(s,p)
  if(!s.focus&&applies(p,section)){s.focus=p;items.push(s)}
 }
 const take=id?6:9
 const start=Math.min(skip,Math.max(0,Math.floor((items.length-1)/take)*take))
 const page=items.slice(start,start+take)
 return {world:game.id,t:w.t,id,life,section,skip:start,take,count:items.length,overall,
  limited:contest(w),name:id?w.people[id-1].name:'',request:c.request,
  items:id?page.map(v=>brief(w,v)):page}
}
function requestProof(game,c){
 const w=game.w,v=game.methods.find(m=>m.v===c.version&&m.world===game.id)
 if(c.fid||!w.river||!v||v.rejected||!valid(w,v)||v.person!==c.id||v.life!==c.life)
  throw Error('请从本人的进化记录选择一次已公开的行动')
 const h=windowsOf(entry(w,v)).find(x=>x.begin===c.begin)
 if(!h||h.end>w.t)throw Error('这一次的逐时观测已不在个人记录里')
 const follow=entry(w,v)?.evaluator?.follow
 const mature=follow?.begin===h.begin&&follow.through<=w.t&&follow.through===h.begin+48&&
  follow.done==='看满两天'&&follow.seen?.length===36
 return {v,window:{begin:h.begin,end:h.end,course:h.course,used:h.used,
   ...(mature?{tail:follow.seen}:{}),at:c.at,turn:c.turn}}
}

export async function rehearse(game,c){
 if(game.comparing)throw Error('上一次对照还在推演')
 const {v,window}=requestProof(game,c)
 const origin=game.id
 game.comparing=true
 try{
  const {fid}=await game.db('frameAt',{id:origin,t:window.begin})
  if(game.id!==origin)return
  const snap=retryTrial(game,fid,{...v,at:window.begin})||await game.db('at',{id:origin,fid})
  const test={window,life:v.life,code:v.code}
  const comparison=await compareAsync(snap,v.person,test,v.v,null,null,null,'experienced')
  if(game.id!==origin)return
  requestProof(game,c) // the world and insight timer keep moving
  game.send({practice:{world:origin,actor:v.actor,person:v.person,life:v.life,t:window.begin,v:v.v,
   request:c.request,name:'这一步有用吗',comparison}})
 }finally{game.comparing=false}
}

// Replay the actual recorded observation before posing a causal question.
// In a second copy ask the *same person* to rely on their regular choice at
// exactly one decision. Their program and all subsequent choices stay live.
export function experienced(source,id,test,version,walk){
 const {window:h,life,code}=test,a=source.people[id-1]
 if(!revealed(source,id,life))throw Error('实况发生时尚未洞察本人，不能读取当时的私人决定')
 if(source.t!==h.begin||a?.id!==id||a.dead||a.life!==life||
   !(a.method===version&&a.policy?.code===code&&!a.policy?.off||
      a.idea?.version===version&&a.idea?.proposal?.code===code))
  throw Error('没有找到当时的本人和那份策略')
 let length=h.tail?48:period
 const again=diary=>walk(source,id,{},'check',length,null,true,null,null,{version,...diary})
 const rows=[]
 let after=again({rows})
 const settled=rows.filter(x=>x.used&&x.at<=h.end)
 const matches=([p,act,hp,food,water],i)=>{
    const r=after.route[i+1],s=after.score[i+1]
    return r&&s&&p===r[0]+r[1]*256&&act===after.timeline[i+1]&&hp===s[0]&&food===s[1]&&water===s[2]
 }
 if(!settled.length||settled.length!==h.used||after.hours<period||!h.course.every(matches))
  throw Error('存档复演与当时的实况有出入，已停止归因。可查看当时的行动记录。')
 if(h.tail&&(after.cause||after.hours<length||!h.tail.every((e,i)=>matches(e,i+period)))){
  // An intervention during the later days does not invalidate those
  // first twelve hours. Truncate BOTH arms, never fabricate a long follow-up.
  length=period
  after=again({})
  if(after.cause||!h.course.every(matches))throw Error('原来那段路已经无法核实')
 }
 const at=h.at??settled[0].at
 const step=settled.find(x=>x.at===at)
 if(!step)throw Error('本人在这一小时没有照这份策略行动')
 const i=at-source.t,here=step.input.here?.p
 const dir={'-256':'北','1':'东','256':'南','-1':'西'}
 const paths=step.output?.action==='探路'&&after.timeline[i]==='探路'&&
  after.route[i][0]+256*after.route[i][1]===step.output.target?
  step.input.nearby.filter(q=>q.fresh!=null&&q.march>0&&dir[q.p-here]).map(q=>({
   dir:dir[q.p-here],land:q.land,cost:q.march,chosen:q.p===step.output.target,
   ...(Number.isInteger(q.ahead)?{ahead:q.ahead,sideExits:q.sideExits}:{})})):[]
 const option=h.turn&&paths.find(q=>q.dir===h.turn&&!q.chosen)
 if(h.turn&&!option)throw Error('只能尝试当时看得到的其他岔路')
 const before=option?again({fork:{at,before:step.output.target,next:step.input.nearby.find(q=>dir[q.p-here]===option.dir).p}}):
  again({omit:new Set([at])})
 return {before,after,at:source.t,length,usedAt:at,reproduced:true,
  tested:option?.dir||'',paths,moments:settled.map(s=>s.at),shortened:!!h.tail&&length<48}
}
