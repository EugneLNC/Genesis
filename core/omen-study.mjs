// The same turn with one intervention switched off. This is a short
// sandbox forecast, never a live history entry, a second cast or a prophecy.
import {step,apply} from './sim.mjs'
import {touchAlmanac} from './almanac.mjs'
import {prepareRoster} from './roster.mjs'
import {dist} from './web/land.js'
import {beginCare,followLives,witnesses} from './needs.mjs'
import {reportWind} from './wind-trail.mjs'
import {watchFlight} from './sky-grain.mjs'
import {startTrail} from './bread-trail.mjs'
import {previewOmen} from './omens.mjs'

export function testedOmen(w,{kind,p,radius,hours,store,bundles,owner,edition}){
 if(w.river?.play!=='sandbox'||!w.river.schema||w.river.schema<89)
  throw Error('两种未来只在新版自由沙盒中开放。')
 if(![4,12,24].includes(hours))throw Error('请选择 4、12 或 24 小时。')
 const mark=previewOmen(w,{kind,p,radius,store,bundles,owner,edition})
 if(mark.error)throw Error(mark.error)
 const action=kind==='meteor'?{op:'meteor',p,radius,protect:false}:{op:'omen',kind,p,radius}
 if(kind==='wind')action.edition=mark.edition
 if(kind==='flock')Object.assign(action,{store:mark.source.store,bundles:mark.bundles,owner:mark.source.clan})
 return {kind,p,radius,hours,mark,action}
}
function snapshot(w){
 const living=w.people.filter(a=>a.kind==='human'&&!a.dead)
 const all=Object.values(w.build)
 return {people:living.length,hungry:living.filter(a=>a.food<30).length,
  thirsty:living.filter(a=>a.water<30).length,
  stock:all.reduce((n,b)=>n+(b.kind==='store'?b.stock||0:0),0),
  homes:all.filter(b=>b.kind==='home').length,
  crops:all.reduce((n,b)=>n+(b.kind==='field'?b.stock||0:0),0)}
}
function supplies(w,roster,day,rain,hours,saved=null){
 if(day)return followLives(w,day,rain,saved?.list)
 const list=saved?.list??roster.map(({id,life})=>({who:id,life,alive:true,meals:[]}))
 const done=startTrail(w,saved?.t??w.t,list,null,hours)
 return {list,done,rebind:done.rebind,record(){}}
}
function observe(w,roster,previous=[],trail,shower=false){
 return roster.map((who,i)=>{
  const a=w.people[who.id-1],last=previous[i]
  const gone=a?.id!==who.id||a.life!==who.life
  const alive=!gone&&!a.dead,here=gone?last?.p??who.p:a.p
  const food=Math.max(0,Math.floor(gone?0:a.food)),water=Math.max(0,Math.floor(gone?0:a.water))
  const ate=!!last?.ate||trail?.list[i]?.ate!=null
  const drank=!!last?.drank||trail?.list[i]?.drink!=null||!!(alive&&shower&&last&&water>last.water)
  const path=last?.path||[who.p]
  if(path.at(-1)!==here)path.push(here)
  let journey
  if(who.wind){
   journey=last?.journey??[]
   const v=a?.agency?.v||1
   if(!last||last.hour!==w.t)journey.push([alive?here:-1,alive?a.act:'生命结束',alive?v:0,food])
  }
  return {p:here,food,water,ate,drank,path,alive,...(journey?{journey,hour:w.t}:{}),act:alive?a.act:'生命结束',
   hp:Math.max(0,Math.floor(gone?0:a.hp)),bag:gone?0:a.bag}
 })
}
function play(w,roster,hours,cast=null,day=null,planted=null,air=null){
 let points=observe(w,roster)
 if(cast){
  apply(w,cast)
  touchAlmanac(w)
  points=observe(w,roster,points,null,cast.kind==='rain')
 }
 const flight=air?watchFlight(w,air,cast):null
 const watch=supplies(w,roster,day,planted,hours)
 watch?.record()
 for(let i=0;i<hours;i++){
  w.pending=[]
  step(w)
  flight?.record()
  watch?.record()
  points=observe(w,roster,points,watch)
 }
 watch.done()
 return {summary:snapshot(w),points,lives:watch.result?.(),air:flight?.result(),wind:cast?.kind==='wind'?reportWind(w):null}
}
export function future(w,c){
 const {kind,p,radius,hours,mark,action}=testedOmen(w,c)
 // Only consider people who lived near the intervention at the moment
 // of prediction. No mind, policy, private signal, destination or contacts.
 const day=c.care&&kind!=='wind'?beginCare(w,c.care):null
 const roster=kind==='wind'?mark.recipients.map(x=>({...x,wind:true})):day?witnesses(day):w.people.filter(a=>!a.dead&&a.kind==='human'&&dist(a.p,p)<=radius+10)
  .sort((x,y)=>dist(x.p,p)-dist(y.p,p)||x.id-y.id).slice(0,40)
  .map(({id,life,name,p})=>({id,life,name,p}))
 const start=snapshot(w),air=kind==='flock'?mark:null
 const before=play(prepareRoster(structuredClone(w)),roster,hours,null,day,null,air)
 const after=play(prepareRoster(structuredClone(w)),roster,hours,action,day,kind==='rain'?mark.places:null,air)
 const cases=roster.map((m,i)=>{
  const a=before.points[i],b=after.points[i]
  const change=(a.alive!==b.alive?600:0)+Math.abs(a.food-b.food)+Math.abs(a.water-b.water)+
   Math.abs(a.bag-b.bag)*10+Math.abs(a.hp-b.hp)+Math.min(20,dist(a.p,b.p))
  return {...m,change,without:a,with:b}
 }).sort((x,y)=>(Number(y.id===c.care)-Number(x.id===c.care))||y.change-x.change||x.id-y.id).slice(0,6)
 return {start,without:before.summary,with:after.summary,cases,
         ...(kind==='wind'?{edition:action.edition,wind:after.wind}:{}),
         ...(air?{store:action.store,owner:action.owner,bundles:action.bundles,air:{source:mark.source,without:before.air,with:after.air}}:{}),
         ...(day?{care:{day,without:before.lives,with:after.lives,selected:c.care}}:{}),
         t:w.t,kind,p,radius,hours,actual:mark.p,stamp:mark.text}
}

export async function followOmen(game,c){
 const receipt=game.prediction
 if(!game.paused||game.id!==receipt?.world||c.request!==receipt.request||
  game.fid!==receipt.fid||game.w?.river?.play!=='sandbox'||game.stopAt||game.followingOmen)
  throw Error('此刻与预演的起点不同，请先暂停，再看一次两种未来。')
 const plan=receipt.result
 if(typeof c.cast!=='boolean')throw Error('请先决定这次是否施展。')
 const {action,mark}=testedOmen(game.w,plan)
 const chosen=plan.cases.find(v=>v.id===c.id)??plan.cases[0]
 const roster=chosen?[{p:chosen.p,id:chosen.id,life:chosen.life,name:chosen.name,...(plan.wind?{wind:true}:{})}]:[]
 if(plan.wind)for(const q of plan.cases){
  if(q.id!==chosen?.id)roster.push({id:q.id,life:q.life,p:q.p,name:q.name,wind:true})
 }
 const opening=observe(game.w,roster)
 if(c.cast)await game.command({...action,world:game.id,forecast:receipt.fid})
 const w=game.w
 const rain=c.cast&&plan.kind==='rain'
 const care=supplies(w,plan.care?witnesses(plan.care.day):roster,plan.care?.day,rain?mark.places:null,plan.hours)
 const index=care.list.findIndex(x=>x.who===chosen?.id)
 const trail={list:plan.wind?care.list:index<0?[]:[care.list[index]]}
 const flight=plan.air?watchFlight(w,mark,c.cast):null
 care?.record()
 game.followingOmen={care,world:game.id,request:c.request,cast:c.cast,...(plan.wind&&c.cast?{stamp:w.river.wind.seq}:{}),
  t:w.t,hours:plan.hours,roster,trail,flight,points:observe(w,roster,opening,trail,rain)}
 if(isChapter(w,plan)){
  game.episode={plan,mark}
  await preserveDay(game)
 }else game.episode=null
 game.prediction=null
 game.dayEnd=0
 game.stopAt=w.t+plan.hours
 game.paused=false;game.rateAt=null
 game.send({...game.status(),omenWatch:{request:c.request,world:game.id,t:w.t,hours:plan.hours,cast:c.cast}})
}
export function witnessOmen(game){
 const w=game.w,r=game.followingOmen
 if(!r||r.world!==game.id)return
 r.care?.record();r.flight?.record()
 r.points=observe(w,r.roster,r.points,r.trail)
 if(w.t<r.t+r.hours)return
 r.care?.done()
 game.followingOmen=null
 const omenOutcome={world:game.id,request:r.request,t:r.t,end:w.t,cast:r.cast,
  summary:snapshot(w),...(r.roster[0]?.wind?{observed:r.roster.map((a,i)=>({id:a.id,life:a.life,view:r.points[i]}))}:{}),...(r.stamp?{wind:reportWind(w,w.river.wind?.pages.find(x=>x.no===r.stamp)??null)}:{}),...(r.flight?{air:r.flight.result()}:{}),...(r.care?.result?{lives:r.care.result()}:{}),person:r.roster[0],seen:r.points[0]}
 if(isChapter(w,game.episode?.plan)&&game.episode.plan.t===r.t)game.episode={plan:game.episode.plan,omenOutcome}
 game.send({omenOutcome})
 if(game.episode?.omenOutcome===omenOutcome)return preserveDay(game)
}

// One small optional bookmark per playable chapter. A live observation
// outlives the window, but it must never enter an agent input or a fork.
// The unchosen route is the *original* trial. Never predict it again on load.
function isChapter(w,plan){
 const book=w?.storyValley
 if(!book||!plan||book.start!==plan.t||plan.hours!==24||w.river?.play!=='sandbox')return false
 return plan.kind===({grain:'flock',rain:'rain',letter:'wind'})[book.id]&&
  (plan.kind==='wind'?!!plan.wind:!!plan.care)
}
export function chapterView(game){
 const e=game.episode
 if(!e||!isChapter(game.w,e.plan))return
 if(e.omenOutcome){
  if(e.omenOutcome.end!==game.w.t)return
  return {plan:e.plan,last:e.omenOutcome}
 }
 const r=game.followingOmen
 if(!r||r.t!==e.plan.t||r.world!==game.id)return
 const {request,world,t,hours,cast}=r
 return {plan:e.plan,watching:{request,world,t,hours,cast}}
}
export async function preserveDay(game){
 const entry=chapterView(game)
 if(!entry||game.episode.written===game.fid||!game.db||!game.fid)return
 const receipt={edition:1,t:game.w.t,world:game.id,...entry}
 if(!entry.last){
  const {care,roster,points,stamp,flight}=game.followingOmen
  receipt.trace={roster,points,stamp,flight:flight?.state(),list:care.list,t:entry.plan.t,
   planted:care.done?.seeds?.()||[],mark:game.episode.mark}
 }
 const plan=entry.plan,watch=entry.watching??entry.last
 const label={kind:plan.kind,cast:watch.cast,start:plan.t,name:plan.care?.day.list.find(a=>a.who.id===plan.care.selected)?.who?.name||''}
 await game.db('chapterWrite',{fid:game.fid,receipt,label})
 game.episode.written=game.fid
}
export async function recallDay(game){
 const {w}=game
 if(!w?.storyValley||!game.db||w.t>w.storyValley.start+24||!game.fid)return
 try{
  const bookmark=await game.db('chapterRead')
  const saved=bookmark?.receipt
  if(bookmark?.fid!==game.fid||!saved||saved.edition!==1||saved.world!==game.id||saved.t!==w.t)return
  const {plan,last,watching,trace}=saved
  if(!isChapter(w,plan))return
  if(last?.world===game.id&&last.t===plan.t&&last.end===w.t&&w.t===plan.t+24){
   game.episode={plan,omenOutcome:last,written:game.fid}
   return
  }
  if(!trace||watching?.world!==game.id||watching.t!==plan.t||watching.hours!==24||
   w.t>=plan.t+24||w.t<plan.t||!trace.list||trace.points?.length!==trace.roster?.length)return
  const {roster,points,stamp,mark}=trace
  const flight=plan.air?watchFlight(w,mark,watching.cast,trace.flight):null
  const day=plan.care?.day
  if(day&&trace.list.some(x=>x.readings.length!==w.t-plan.t+1))return
  const care=supplies(w,day?witnesses(day):roster,day,trace.planted,24,trace)
  const chosen=roster[0]?.id
  const trail={list:plan.wind?care.list:care.list.filter(a=>a.who===chosen)}
  game.episode={plan,mark,written:game.fid}
  game.followingOmen={...watching,roster,points,stamp,care,flight,trail}
  game.stopAt=plan.t+24
  game.paused=true
 }catch{
  // The simulation has already loaded from its independently checked head.
  // A missing or unreadable overlay must not prevent play.
  game.episode=null
 }
}
