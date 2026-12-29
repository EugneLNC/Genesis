// Split one voluntary discussion, not one person. Everyone chooses whether
// to read, act or rewrite for themselves. Never persist either future.
import {workshops} from './pursuit.mjs'
import {tryMeeting} from './agency-circles.mjs'
import {prepareRoster} from './roster.mjs'
import {step} from './sim.mjs'
import {stock,different} from './choice-study.mjs'
import {personSnapshot,recordVillage} from './letter-study.mjs'
import {startTrail} from './bread-trail.mjs'
import {dist} from './web/land.js'

const alive=a=>a?.kind==='human'&&!a.dead
const stop=()=>{throw Error('未能复现当时的讨论，已停止对照。')}
export function readMeeting(w,id){
 if(w.river?.play!=='sandbox'||!(w.river.agency?.protocol>=7))throw Error('请从新版自由沙盒中选一次讨论。')
 const item=workshops(w).find(x=>x.id===id&&x.t===w.t)
 if(!item)throw Error('当时没有这样一份由村民改写的新稿。')
 return {...item,meeting:true,key:w.river.agency.books[id].key}
}
export function compareMeeting(w,e,progress=null,hours=24){
 if(![24,72].includes(hours)||!e?.meeting||w.river?.play!=='sandbox'||!(w.river.agency?.protocol>=7)||w.river.choice||e.t!==w.t+1)stop()
 const people=w.people.filter(alive).map(({id,name,p,life})=>({id,name,p,life}))
 if(!people.length)stop()
 // Use only the original cohort. Choose the first observable difference,
 // closest to the meeting in a tie. No knowledge of later beneficiaries.
 people.sort((a,b)=>dist(e.p,a.p)-dist(e.p,b.p)||a.id-b.id)
 const paths=[0,1].map(()=>prepareRoster(structuredClone(w)))
 const stamp=paths.map((copy,i)=>tryMeeting(copy,e,!i))
 const boards=paths.map(c=>recordVillage(c,e.p))
 const streams=paths.map(q=>{
  const buckets=people.map(a=>({who:a.id,life:a.life,alive:true,meals:[]}))
  return {buckets,remove:startTrail(q,w.t,buckets,null,hours)}
 })
 // Until the first difference all physical observations are equal. Keep
 // snapshots only until that hour, never two extra copies of a world.
 const histories=people.map(()=>[]),seen=new Set(),track=[],goals=[null,null],plans=[null,null]
 // Identical hours share one row, including the version actually held.
 // Only the first person to diverge needs both full trails.
 const split=(rows)=>[rows.map(a=>a[0] instanceof Array?a[0]:a),rows.map(a=>a[0] instanceof Array?a[1]:a)]
 let first=null,ripple=null,primary=-1,selected=null,sameWriting=false,offered=false
 const take=t=>{
  const stored=paths.map(stock)
  for(const film of boards)film.sample()
  let count=0
  for(let i=0;i<people.length;i++){
   const who=people[i]
   const l=personSnapshot(paths[0],who),r=personSnapshot(paths[1],who)
   const differs=different(l,r)
   if(primary<0)histories[i].push(differs||l[8]!==r[8]?[l,r]:l)
   else if(i===primary){selected[0].push(l);selected[1].push(r)}
   if(!differs)continue
   if(primary<0){
    primary=i;first=t;selected=split(histories[i])
    histories.length=0
   }else if(primary!==i){
    seen.add(who.id)
    count++
    ripple??={t,name:who.name,left:l,right:r}
   }
  }
  if(primary>=0){
   const who=people[primary]
   for(let i=0;i<2;i++){
    const c=paths[i],a=c.people[who.id-1]
    if(goals[i]||a?.life!==who.life||a?.id!==who.id)continue
    const h=a.agency
    // Only describe a new intention made during this actual decision.
    // An older, unfinished aim is not evidence of a new reason to act.
    const x=h?.trials?.find(q=>q.t===w.t+first)??h?.aim
    if(x?.t!==w.t+first)continue
    if(!plans[i])plans[i]={check:x.check,goal:x.goal,hours:x.hours,idea:x.idea,act:x.act}
    if(x.end===c.t)goals[i]={check:x.check,goal:x.goal,hours:x.hours,t:x.end-w.t,
     after:x.after,before:x.before,ok:x.ok,spent:x.spent}
   }
  }
  track.push({stored,count,total:seen.size})
 }
 take(0)
 for(let t=1;t<=hours;t++){
  for(const copy of paths){copy.pending=[];step(copy)}
  if(t===1){
   if(!stamp.every(x=>x.seen&&x.count===e.count&&x.count>0))stop()
   const [a,b]=paths.map(q=>q.river.agency)
   const actual=b.books[e.id]
   if(!actual||actual.key!==e.key||actual.t!==e.t||actual.parent!==e.parent||actual.evidence?.p!==e.p)stop()
   const alt=a.books[e.id]
   offered=!!alt&&alt.t===e.t&&alt.parent===e.parent&&alt.evidence?.p===e.p
   sameWriting=!!(offered&&actual.key===alt.key)
  }
  take(t)
  if(t%8===0)progress?.(t,track[t])
 }
 for(const x of streams)x.remove()
 if(primary<0){primary=0;selected=split(histories[0])}
 const who={...people[primary],first:first??0,tracks:selected}
 const meals=streams.map(x=>x.buckets[primary].meals)
 const origin={t:w.t,p:e.p,at:e.t,v:e.id,seen:e.count,id:e.id}
 return {origin,who,meals,seed:w.seed,films:boards.map(x=>x.film),track,first,ripple,others:people.length-1,
  meeting:{sameWriting,offered,size:e.size,firsthand:e.firsthand,acts:e.acts},goals,
  decisions:selected.map((path,i)=>({action:path[first||0][1],...(plans[i]?{plan:plans[i]}:{})}))}
}
