import {journal} from './field-notes.mjs'
import {almanacView} from './almanac.mjs'
import {collectiveView} from './agency-view.mjs'
import {schoolLearning,reviewDesk} from './campaign-school.mjs'
import {versionChanges,independentExam} from './differences.mjs'
import {scoreboard} from './ages.mjs'
import {comparable} from './parallel-study.mjs'
import {fisherDiff,fisherOrigin,viewFisher} from './estuary-counsel.mjs'
import {viewReform} from './reform.mjs'
import {returnView} from './footmarks.mjs'
import {viewShorePause} from './shore-pause.mjs'
import {viewWinterSkill} from './winter-fishery.mjs'
import {viewSeedTrips} from './seed-trips.mjs'
import {viewSharing} from './estuary-sharing.mjs'
import {wayfinderDiff,firstWay,viewWayfinder} from './wayfinder.mjs'
import {furnaces,furnaceDiff,kindling,oreSite} from './copper.mjs'
import {landUse,landLedger} from './reclamation.mjs'
import {firstRefuge,refugeDiff,viewRefuge} from './refuge.mjs'
import {publicSurveys,surveyChanges,ordinary} from './surveyors.mjs'
import {sower,sowingChanges} from './fieldwork.mjs'
import {weatherPublic,hasSky,sky} from './rain.mjs'
import {survey} from './atlas.mjs'
import {contest,divineView,revealed} from './divinity.mjs'
import {method,transfer} from './inquiry.mjs'
import {trafficDetail} from './traffic.mjs'
import {valid,dist,X} from './web/land.js'
import {lineDiff} from './line.mjs'
import {windBanner} from './wind-trail.mjs'
import {flockFrame} from './sky-grain.mjs'
import {glassFrame} from './glass.mjs'
export function riverFrame(w){
 const r=w.river,v=r.age
 // One small HUD snapshot on ordinary hours. Full ledgers are sent on demand.
 return {play:r.play,guard:r.guard,map:r.map,name:w.civic?.groups[r.guard]?.name||'',
  number:v.number,title:v.title,winner:v.winner?.name||'',via:v.winner?.via||'',immortal:v.immortal?.name||'',
  mission:w.civic?.groups[r.guard]?.goal?.name||'',choice:r.choice?.options||[],power:r.gods[1].power,
  apostle:r.gods[1].apostle||0,ice:r.iceVersion,works:r.works.length,lessons:r.seq,
  ...(r.glaze?{glass:glassFrame(w)}:{}),
  ...(r.wind?{wind:windBanner(w)}:{}),
  ...(r.flights?{flock:flockFrame(w)}:{}),
  ...(r.agency?{agency:true,schools:r.agency.counts.writes,tried:r.agency.counts.starts}:{}),
  ...(r.schema>=13?{landscape:r.landscape||'banks',channels:[...new Set(Object.values(r.channels||{}))].map(i=>r.works[i].path)}:{}),
  roads:Object.keys(r.roads).map(Number),ferries:Object.keys(r.ferries).map(Number),
  anchors:Object.values(r.pendingWorks||{}).map(i=>{const j=r.works[i];return [j.p,j.kind,j.labor,j.required]}),
  posts:Object.values(r.control).map(x=>[x.p,x.id])}
}
const privateEvents=new Set(['policy','adapt','intention','reflection','lesson','share','practice','outcome','observation','rumor','inquiry','insight','supply'])
export function publicEvents(w,rows){
 if(!contest(w))return rows
 return rows.filter(e=>!privateEvents.has(e.type)).map(e=>{
  if(e.type==='craft'&&['idea','hear','inherit'].includes(e.detail?.kind))return {...e,msg:'工匠在准备新的试验',detail:{kind:'准备'}}
  if(e.type==='civic'||e.type==='constitution')return e
  if(e.type==='method'||e.type==='think')return {...e,msg:'有人重新考虑了先前的做法。',detail:undefined}
  if(e.type==='feud')return {...e,msg:'居民间出现争执。',detail:undefined}
  return e
 })
}
export function outsider(w,a,fid=0){
 return {id:a.id,t:w.t,worldT:w.t,p:a.p,fid,name:a.name,life:a.life,kind:a.kind,dead:!!a.dead,cause:a.cause,
  act:a.act,generation:a.generation,age:a.age,hp:a.hp,food:a.food,water:a.water,tribe:a.tribe||0,role:a.role,parents:a.parents,
  duty:a.duty,weapon:a.weapon,private:true,bag:a.bag,wood:a.wood,stone:a.stone,actions:a.study?.uses||0}
}
export function vicinity(w,p){
 const area=[]
 for(let y=-5;y<=5;y++)for(let x=-6;x<=6;x++){
  const q=p+x+256*y
  if(!valid(q)||Math.abs(X(p)-X(q))!==Math.abs(x))continue
  const t=survey(w,q,false)
  const ore=oreSite(w,q)
  const fish=shoal(w,q)
  const local=hasSky(w)?sky(w,q):undefined
  area.push([q,t.food,t.plot?.bean||0,t.guard,t.walk,t.sight,!!t.wet,!!t.flood,ore?.present?ore.ore:0,t.feature||'',t.labor,...(w.river.schema>=19?[fish?.n??-1]:[]),...(local?[local.sky,local.lee]:[])])
 }
 const holdings=[]
 for(const g of Object.values(w.civic?.groups||{})){
  if(g.extinct)continue
  const n=Object.keys(g.claims).filter(q=>dist(+q,p)<=2&&w.t-g.claims[q]<96)
  if(n.length)holdings.push({id:g.id,claims:n.length,last:Math.max(...n.map(q=>g.claims[q]))})
 }
 return {area,holdings:holdings.sort((a,b)=>b.claims-a.claims),trails:(w.river.trails||[]).slice(-12).reverse()}
}
import {routeDifferences,routeMethod} from './navigation.mjs'
import {helpShown} from './meal-circle.mjs'
import {marketView} from './markets.mjs'
import {shoal,fisheryView} from './fishery.mjs'
import {dwelling} from './homes.mjs'
export function riverPage(w,c){
 const {id,p}=c,r=w.river
 if(!r)throw Error('这段历史来自原版河谷。请建立河谷时代的新世界')
 const lessons=r.schema>=14&&r.play!=='sandbox'
 const head={request:c.request,page:c.page||'竞逐',t:w.t,play:r.play,guard:r.guard,...(lessons?{workshops:true}:{})}
 if(c.page==='河谷纪事')return {...head,story:almanacView(w)}
 if(c.page==='地块'){
  if(!valid(p))throw Error('请选择地块')
  const terrain=survey(w,p)
  if(terrain.plot?.farmer&&!revealed(w,terrain.plot.farmer))delete terrain.plot.why
  return {...head,terrain,rain:weatherPublic(w,p,terrain.index),fish:fisheryView(w,p),home:dwelling(w,p),deposit:oreSite(w,p),mine:w.river.schema>=12,land:landUse(w,p),...vicinity(w,p),site:trafficDetail(w,p),selected:p}
 }
 if(c.page==='神殿')return {...head,...divineView(w),shrines:Object.values(r.shrines).slice(-24)}
 if(c.page==='营造'){
  const active=r.works.filter(j=>j.status==='施工'||j.status==='备料')
  return {...head,reform:viewReform(w),fish:fisheryView(w,p),markets:marketView(w),mutual:helpShown(w),homes:dwelling(w,p,true),land:landLedger(w),surveys:publicSurveys(w),works:[...active.slice(-8),...r.works.filter(j=>j.end!=null).slice(-24).reverse()],
   debates:r.councils.slice(-14).reverse(),grain:r.dispatch?.slice(-10).reverse()||[],bonds:r.bonds.slice(-12).reverse()}
 }
 if(c.page==='学法'){
  if(r.agency){
   head.circles=true
   if(c.collective===true)return {...head,school:lessons?true:undefined,copper:!!furnaces(w),collective:collectiveView(w,c.version)}
  }
  if(lessons){
   // Public milestones only. Keep the messenger's decision, exact words,
   // private impressions and oracle id out of the live register.
   const s=r.school||{visits:0,made:0,used:0,foreign:0,notes:[]}
   head.school={visits:s.visits,made:s.made,used:s.used,foreign:s.foreign,
    notes:s.notes.map(({t,p,kind,id,name,home,from,mentor,master,by,when,tool,serial,old,young})=>
     ({t,p,kind,id,name,home,from,mentor,master,by,when,tool,serial,old,young})).reverse()}
  }
  const owner=w.people[id-1]
  const expose=!!owner&&revealed(w,id)
  const subjects=r.lessons.slice(0,18).map(x=>({id:x.id,t:x.t,name:w.people[x.id-1]?.name,
   ...(revealed(w,x.id)?{v:x.v,uses:w.people[x.id-1]?.study?.uses||0}:{})}))
  const sowers=[],rescued=[]
  if(!owner){
   // Public list derives from the fields. Do not enumerate private failures.
   // A successful receipt is observable in the sandbox. Failed leads and
   // names of informants remain private until the observer has insight.
   if(r.schema>=4)for(const a of w.people){
    if(a.dead||!a.relief?.success||!revealed(w,a.id))continue
    const x=a.relief.recent.find(c=>c.result==='领到粮')
    if(x)rescued.push({id:a.id,name:a.name,t:x.end})
   }
   rescued.sort((a,b)=>b.t-a.t||a.id-b.id)
   const recent=Object.values(w.build).filter(b=>b?.kind==='field'&&b.last?.reaper).sort((a,b)=>b.last.done-a.last.done)
   for(const b of recent){
    const m=b.last,a=w.people[m.reaper-1]
    if(!a||a.dead||sowers.some(x=>x.id===a.id))continue
    sowers.push({id:a.id,name:a.name,t:m.done,n:m.n,crop:m.crop})
    if(sowers.length>=4)break
   }
  }
  const allowed=v=>v&&(!['行路','学法','田作','退路','渔计','辨路','炉法'].includes(v.kind)||expose&&v.owner===id&&v.life===owner.life)
  const strip=({table,...v})=>v
  const entries=Object.values(r.versions).filter(allowed)
  const selected=r.versions[c.version]
  const chosen=allowed(selected)?strip(selected):null
  const prior=chosen?r.versions[chosen.parent]:null
  const previous=allowed(prior)?strip(prior):chosen?.kind==='学法'?strip(method(w)):chosen?.kind==='行路'?strip(routeMethod(w)):chosen?.kind==='田作'?strip(sower(w)):chosen?.kind==='渔计'?strip(fisherOrigin(w)):chosen?.kind==='辨路'?strip(firstWay):chosen?.kind==='炉法'?strip(kindling):chosen?.kind==='退路'?strip(firstRefuge):chosen?.kind==='营建'?strip(ordinary):chosen?.kind==='配粮'?{id:0,name:'按到场顺序',code:'x => [0, false]'}:null
  if(chosen)chosen.changes=chosen.kind==='渔计'?fisherDiff(selected,allowed(prior)?prior:fisherOrigin(w)):chosen.kind==='辨路'?wayfinderDiff(selected,allowed(prior)?prior:undefined):chosen.kind==='炉法'?furnaceDiff(selected,allowed(prior)?prior:undefined):chosen.kind==='退路'?refugeDiff(selected,allowed(prior)?prior:undefined):chosen.kind==='营建'?surveyChanges(selected,allowed(prior)?prior:null):chosen.kind==='配粮'?lineDiff(allowed(prior)?prior:undefined,selected):chosen.kind==='田作'?sowingChanges(allowed(prior)?prior:undefined,selected):chosen.kind==='行路'?routeDifferences(allowed(prior)?prior:undefined,selected):versionChanges(w,selected,allowed(prior)?prior:null)
  if(chosen?.kind==='学法'){
   const known=allowed(prior)?prior:null
   chosen.comparison={before:transfer(known),after:transfer(selected),oldGroups:independentExam(known),newGroups:independentExam(selected)}
  }
  const versions=entries.filter(x=>x.kind!=='学法').slice(-36).concat(entries.filter(x=>x.kind==='学法').slice(-20)).reverse().map(strip)
  const v=expose?method(w,owner):null
  return {...head,id,subjects,sowers,copper:furnaces(w),rescued:rescued.slice(0,3),versions,teams:r.teams.slice(-14).reverse(),...(r.schema>=21?{campaigns:r.teams.filter(e=>e.campaign).slice(-8).reverse()}:{}),inventions:r.inventions.filter(x=>!contest(w)||!['hear','idea','relic'].includes(x.kind)).slice(-26).reverse(),
   ...journal(w,id,expose,owner),
   ...(schoolLearning(w)&&!owner?{armyDesk:reviewDesk(w)}:{}),
   counters:Object.values(w.traffic?.points||{}).filter(s=>s.distribution).map(({p,distribution:d,queue})=>({p,v:d.v,tribe:d.tribe,stat:d.stat,posts:d.posts.slice(0,3),n:queue.length,stock:w.build[p]?.stock||0})).sort((a,b)=>Number(b.p===chosen?.p)-Number(a.p===chosen?.p)||b.n-a.n||b.v-a.v).slice(0,4),
   ...(owner?{name:owner.name,hidden:!expose}:{}),
   ...(expose?{bearing:owner.policy?.bearing?{at:owner.policy.bearing.at,last:owner.policy.bearing.last,probes:owner.policy.bearing.probes,doubts:owner.policy.bearing.doubts}:undefined,shore:owner.policy?.shore,junction:owner.policy?.junction,rainBook:owner.rainBook?.life===owner.life?owner.rainBook:undefined,footmarks:returnView(owner),seedTrips:viewSeedTrips(owner),sharing:viewSharing(owner),wayfinder:viewWayfinder(owner),fisher:viewFisher(owner),shorePause:viewShorePause(owner),winterSkill:viewWinterSkill(owner),smith:owner.smith?.life===owner.life?owner.smith:undefined,glean:owner.glean?.life===owner.life?owner.glean:undefined,refuge:viewRefuge(owner),relief:owner.relief,shelter:owner.shelterLesson,tillage:owner.tillage?{...owner.tillage,feedback:undefined}:undefined,journey:owner.journey?{v:owner.journey.v,walks:owner.journey.walks,last:owner.journey.last}:undefined,study:owner.study,soil:owner.cultivation?Object.values(owner.cultivation).map(z=>({by:z.by,t:z.last,n:z.n})).sort((x,y)=>y.t-x.t).slice(0,3):[],last:v?.name,before:transfer(r.versions[v.parent]),after:transfer(v),judgments:owner.serviceRecord||[]}:{}),
   ...(chosen?{chosen,previous,comparable:!!comparable(w,id,chosen.id)}:{})}
 }
 return {...head,...scoreboard(w),choice:r.choice,guardLog:r.bonds.slice(-10),fords:r.fords}
}
