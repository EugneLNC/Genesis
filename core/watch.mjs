// A campaign can protect its supply line. A real supporter leaves work,
// queues at the home depot, uses real supplies, and walks to the near bank.
import {bite} from './bread-trail.mjs'
import {dist,near,tile} from './web/land.js'
import {moveCargo} from './stockbook.mjs'
import {toolsIssued} from './merchant.mjs'
import {authorized,dispatchGrain} from './commons.mjs'
import {record} from './ages.mjs'
import {shouldRefuse} from './expedition.mjs'
import {log} from './rules.mjs'
import {fieldLearning,fitRear,rearPost} from './campaign-field.mjs'
import {schoolLearning,guardReport} from './campaign-school.mjs'
const food=(a)=>a&&!a.dead&&a.hp>55&&a.food>=50
function sendRear(w,g,m){
 const c=m.campaign,b=w.build[g.p]
 const blocked=state=>{c.watch={state,failed:true}}
 if(!m.rations||b.stock<2||b.stock<=(g.statute?.reserve||0))return blocked('公仓余粮不足，后卫未能领粮')
 const willing=m.support.map(id=>w.people[id-1]).filter(a=>a&&m.consent[a.id]===a.life&&!shouldRefuse(w,a))
 const rear=willing.filter(a=>fitRear(w,g,a))
 if(!rear.length)return blocked('除掌仓者与主队外，没有能接防的志愿者')
 const ranked=rear.filter(a=>a.weapon||b.wood>0)
 if(!ranked.length)return blocked('主队出发后没有制矛木料，后卫缺武器')
 const score=a=>Number(a.id===c.rear)*200+Number(!!a.weapon)*100+a.food+a.hp*.5-dist(a.p,g.p)*2
 const a=ranked.sort((a,b)=>score(b)-score(a))[0]
 const {p,why}=rearPost(w,m,a)
 const x={id:++w.civic.seq,kind:'守粮道',stage:'集结',from:m.from,to:m.to,p,home:m.home,ids:[a.id],lead:a.id,life:a.life,
  support:[m.lead],field:m.id,cargo:{},reason:why,since:w.t,reliefAt:w.t+Math.min(100,c.route.hours+37)}
 if(schoolLearning(w)){
  x.armyVersion=m.team.version;x.fieldAt=m.since
  ;(w.river.guardDeadlines??=[]).push({id:m.id,from:m.from,to:m.to,at:m.since,version:x.armyVersion,watch:x.id,due:w.t+121})
 }
 c.watch={id:x.id,by:a.id,p,state:'已约在此轮值，等候领粮',reason:why}
 g.watch=x.id;a.duty=x.id;w.civic.parties.push(x)
 log(w,a.name+'同意守粮道。'+why+'，先去公仓领粮。',a.id,'post',p)
}
export function assignWatch(w,g,m){
 if(!w.river||w.river.play==='sandbox'||m.kind!=='出征'||g.watch)return
 if(m.campaign&&fieldLearning(w))return sendRear(w,g,m)
 if(!m.rations)return
 const guide=w.people[m.lead-1]
 const volunteers=m.support.map(id=>w.people[id-1]).filter(a=>food(a)&&a.tribe===g.id&&!a.duty&&!a.guide&&!a.project&&
  !a.construction&&!shouldRefuse(w,a)&&dist(a.p,g.p)<=7&&a.age>=40&&
  (a.weapon||a.hand?.known?.length)&&!(a.trait==='储备'&&a.bag===0))
 if(!volunteers.length)return
 const depot=w.build[g.p]
 if(depot.stock<2||depot.stock<=(g.statute?.reserve||0))return
 const a=volunteers.sort((a,b)=>Number(!!b.weapon)-Number(!!a.weapon)||b.hp-a.hp)[0]
 // Choose a crossing that one of the volunteers really knows. The home
 // approach serves as the fallback if the river is still unexplored.
 const known=[a,guide].flatMap(n=>n.memory.filter(u=>u.k==='water'&&w.t-u.t<48&&!u.source).map(u=>u.p))
 const crossings=Object.keys(w.traffic.bridges).map(Number).filter(p=>known.some(q=>dist(p,q)<=2)&&
  dist(p,m.home)<=dist(m.p,m.home)&&dist(m.home,p)+dist(p,m.p)<=dist(m.home,m.p)+6)
 const approach=crossings.flatMap(near).filter(q=>!w.traffic.bridges[q]&&tile(w,q)>=3&&tile(w,q)<7&&dist(q,m.home)<dist(q,m.p))
 const p=approach.sort((x,y)=>dist(x,m.home)-dist(y,m.home))[0]??m.home
 const x={id:++w.civic.seq,kind:'守粮道',stage:'集结',from:m.from,to:m.to,p,home:m.home,ids:[a.id],lead:a.id,life:a.life,
   support:[m.lead],field:m.id,cargo:{},reason:p===m.home?'留守主仓，保护后方':'守在近岸，保持军粮通路',since:w.t}
 g.watch=x.id;a.duty=x.id;w.civic.parties.push(x)
 log(w,a.name+'答应'+guide.name+'留守粮道，先去公仓领粮。',a.id,'post',x.p)
}
// Only at the counter (or within sight of the granary) can the people back
// home hear what happened. No remote updates from the post.
export function rearReceipt(w,m,a,state,failed=false){
 if(!m.reliefAt||!fieldLearning(w)||a.dead||a.tribe!==m.from||a.life!==m.life||dist(a.p,m.home)>1)return
 const parent=w.civic.parties.find(v=>v.id===m.field&&!v.done)
 const desk=schoolLearning(w)
 const note={state,failed,t:w.t}
 if(m.left)note.issued=1
 if(m.held)note.held=m.held
 if(parent?.campaign?.watch?.id===m.id){
  if(desk&&(parent.from!==m.from||parent.to!==m.to||parent.team?.version!==m.armyVersion||parent.since!==m.fieldAt))return
  Object.assign(parent.campaign.watch,note)
 }else if(desk)guardReport(w,m,note)
}
export function equipWatch(w,m,a,g,b){
 if(m.reliefAt&&fieldLearning(w)){
  let reason
  if(!b||g.p!==m.home||b.clan!==g.id||b.kind!=='store')reason='后卫到达时原仓失效'
  else if(!food(a)||shouldRefuse(w,a)||a.life!==m.life||a.tribe!==g.id||a.guide||a.duty!==m.id)reason='后卫不愿继续轮值'
  else if(!a.weapon&&(!b.wood||!a.hand?.known?.some(id=>w.crafts.patterns[id-1])))reason='后卫领粮时缺制矛材料或手艺'
  else if(!b.stock||b.stock<=(g.statute?.reserve||0))reason='后卫领粮时已无余粮'
  else if(!authorized(w,g,b.stock,1))reason='掌仓人未能给后卫签批'
  if(reason){rearReceipt(w,m,a,reason,true);return false}
 }
 if(!b||g.p!==m.home||!food(a)||!authorized(w,g,b.stock,1))return false
 if(!a.weapon){
  if(!(b.wood>0&&a.hand?.known?.length))return false
  b.wood--;a.weapon={name:'木矛',uses:3,damage:7}
  if(w.river?.schema>=61)toolsIssued(w,b,a,false)
 }
 moveCargo(w,b,m,-1,'守粮道');dispatchGrain(w,g,m,b,1)
 m.rations=1;m.left=w.t;m.stage='去程'
 if(m.reliefAt)rearReceipt(w,m,a,'已签领一份军粮，出发守备')
 return true
}
export function standWatch(w,m,a){
 if(m.stage==='回程')return
 const sight=a.sight||4,post=dist(a.p,m.p)
 const parent=w.civic.parties.find(v=>v.id===m.field&&!v.done)
 const lead=parent&&w.people[parent.lead-1]
 const signal=(parent?.stage==='回程'&&lead&&!lead.dead&&lead.life===parent.life&&dist(a.p,lead.p)<=sight)||
  (dist(a.p,m.home)<=1&&w.river.teams.some(v=>v.id===m.field&&v.returned))
 const threat=w.civic.groups[m.to]?.members.some(id=>{
  const v=w.people[id-1]
  return v&&!v.dead&&v.tribe===m.to&&v.weapon&&v.hp>40&&dist(v.p,a.p)<=sight&&dist(v.p,m.p)<=2
 })
 if(!a.weapon||a.hp<44||a.food<32||w.t>=m.reliefAt||signal||threat||
    post<=sight&&(tile(w,m.p)<3||tile(w,m.p)>=7)||m.held&&post>1){
  m.stood=m.held?w.t-m.held:0
  m.stage='回程';m.reason=signal?'接到撤回消息，结束轮值':threat?'发现敌方守军逼近，撤回粮仓':'轮值结束或无法继续，返回粮仓'
  log(w,a.name+' · '+m.reason,a.id,'post',a.p)
  return
 }
 if(post>0||m.held)return
 if(!m.rations){m.stage='回程';return}
 m.rations--;m.held=w.t;m.stage='驻防'
 a.food=Math.min(100,a.food+44);bite(w,a,'军粮')
 rearReceipt(w,m,a,'后卫送到一份军粮，已开始轮值')
 log(w,a.name+'将一份军粮送到哨位。'+m.reason+'。',a.id,'post',m.p)
}
export function watch(w,m,a,g){
 const parent=w.civic.parties.find(v=>v.id===m.field&&!v.done)
 if(!parent||parent.stage==='回程'||!a.weapon||a.hp<44||a.food<27||g.p!==m.home||w.t-m.since>=108||tile(w,m.p)<3||tile(w,m.p)===7)return false
 if(dist(a.p,m.p)>1){delete m.held;return true}
 if(!m.held){
  if(!m.rations)return false
  m.rations--;m.held=w.t;m.stage='驻防'
  a.food=Math.min(100,a.food+44);bite(w,a,'军粮')
  log(w,a.name+'将军粮送到'+(m.p===m.home?'后方守备处':'近岸哨所')+'，开始轮值。',a.id,'post',m.p)
 }
 if(w.civic.groups[m.to]?.members.some(id=>{
  const v=w.people[id-1];return v&&!v.dead&&v.weapon&&v.hp>40&&dist(v.p,m.p)<=2
 }))return false
 return true
}
export function scoreWatch(w){
 const r=w.river,age=r.age,current=new Set()
 for(const m of w.civic.parties){
  if(m.kind!=='守粮道'||m.done||!m.held||m.stage!=='驻防'||m.held<age.start||w.t-m.held<age.rules.hours)continue
  const a=w.people[m.lead-1]
  if(a.dead||a.duty!==m.id||a.life!==m.life||a.tribe!==m.from||!a.weapon||dist(a.p,m.p)>1)continue
  const linked=m.reliefAt&&fieldLearning(w)
  const parent=linked&&w.civic.parties.find(v=>v.id===m.field&&!v.done&&v.stage==='据守')
  if(linked&&!parent)continue
  const post=Object.values(r.control).find(q=>q.id===m.from&&q.captured&&q.other===m.to&&q.p!==m.p&&age.civs[m.from]?.book.据点?.[q.p]&&
   (!linked||q.p===parent.p&&q.meals.some(([id,t])=>id===m.field&&t>=age.start)))
  if(!post)continue
  current.add(m.from+':后卫'+m.p)
  record(w,m.from,'据点','后卫'+m.p,1,{by:a.id,held:w.t-m.held,p:m.p})
  record(w,m.from,'补给',m.id,1,{by:a.id,p:m.p})
 }
 for(const [id,b]of Object.entries(age.civs))for(const p in b.book.据点){
  if(p.startsWith('后卫')&&!current.has(id+':'+p))delete b.book.据点[p]
 }
}
