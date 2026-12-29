// A single observation is withheld for one choice in one counterfactual.
// Neither fork receives later player orders or model responses. Both keep
// their own habits, private working memory and local opportunities to learn.
import {personSnapshot,recordVillage} from './letter-study.mjs'
import {aimsView,reflection} from './pursuit.mjs'
import {decide} from './agency-methods.mjs'
import {startTrail} from './bread-trail.mjs'
import {nextDecision} from './agency.mjs'
import {prepareRoster} from './roster.mjs'
import {step} from './sim.mjs'
import {isDeepStrictEqual as same} from 'node:util'

const match=a=>a&&!a.dead&&a.kind==='human'
const accessible=w=>w?.river?.play==='sandbox'&&w.river.agency?.protocol>=4
const reject=()=>{throw Error('未能重现当时的选择，已停止对照。')}
export function readDecision(w,id){
 if(!accessible(w))throw Error('这段个人经历只在自由沙盒里可见。')
 const e=aimsView(w)?.audits?.examples.find(e=>e.id===id&&e.t===w.t)
 if(!e||w.t<1)throw Error('没有找到这一次改变主意的记录。')
 return e
}
function verify(e,observations){
 const [l,r]=observations
 if(!l.pick||!r.pick||!l.seen.length||!same(l.seen,r.seen)||
    !same(l.seen,reflection({trials:e.previous}).trials)||
    l.pick.action!==e.before||r.pick.action!==e.after||
    !same(e.alternative,l.pick.plan)||!same(e.plan,r.pick.plan))reject()
 if(l.pick.action===r.pick.action&&l.pick.peer===r.pick.peer&&l.pick.target===r.pick.target)reject()
}

export function stock(w){
 let stored=0
 for(const b of Object.values(w.build))if(b.kind==='store')stored+=b.stock||0
 return stored
}
export function different(a,b){
 // Only original residents count. Numeric ids after a death may describe a
 // completely different life, even if they match between two simulations.
 return a[0]!==b[0]||a[1]!==b[1]||a[2]!==b[2]||a[3]!==b[3]||a[4]!==b[4]||
  a[5]!==b[5]||a[6]!==b[6]||a[7]!==b[7]
}
// Hold all other input (including habits, offers, nearby places, the seed
// and the action menu) still. Try every subset of the last four outcomes.
// Resolve through the engine rather than comparing a program's index or
// rationale. Nothing proposed by these probes is adopted, even in the forks.
const address=p=>[p.action,p.peer??null,p.target??null]
function variants(m,input,resolve){
 const n=input.trials.length
 if(!n||n>4)return null
 const rows=[]
 for(let mask=0;mask<1<<n;mask++){
  const trials=input.trials.filter((_,i)=>mask>>i&1)
  try{rows.push(address(resolve(decide(m,{...input,trials}).pick)))}
  catch{rows.push(null)}
 }
 return rows
}
export function separate(rows,decisions){
 if(!rows||rows.length<2||rows.length>16||(rows.length&(rows.length-1))!==0)return
 const all=rows.length-1
 if(!same(rows[0],address(decisions[0]))||!same(rows[all],address(decisions[1])))return
 const comparisons=rows.map((q,mask)=>{
  if(!q)return null
  const destination=same(q,rows[all])?'current':same(q,rows[0])?'unseen':'another'
  const [action,peer,target]=q
  return {action,peer,target,destination}
 })
 const unique=rows.map((q,i)=>[q,i]).filter(([q,mask])=>{
  if(!mask||!same(q,rows[all]))return false
  // Examine strict subsets too: a non-monotone program can change back.
  return !rows.some((p,j)=>j!==mask&&(j&mask)===j&&(!p||same(p,q)))
 }).map(([,i])=>i)
 const pivotal=[]
 for(let i=0;(1<<i)<=all;i++){
  const smaller=rows[all^(1<<i)]
  if(smaller&&!same(smaller,rows[all]))pivotal.push(i)
 }
 return {variations:comparisons,minimal:unique,pivotal}
}
export function chooseAgain(w,e,progress=null,hours=24){
 if(![24,72].includes(hours))throw Error('请选择一天或三天。')
 if(!accessible(w)||!e||e.t!==w.t+1||w.river.choice)reject()
 const a=w.people[e.who-1]
 if(!match(a)||a.id!==e.who||a.life!==e.life||a.name!==e.name)reject()
 const who={name:a.name,id:a.id,life:a.life,p:a.p,first:1,tracks:[[],[]]}
 const origin={t:w.t,p:a.p,at:e.t,seen:e.previous.length,v:e.v,id:e.id}
 const others=w.people.filter(p=>match(p)&&p!==a).map(({name,id,life})=>({name,id,life}))
 const paths=[0,1].map(()=>prepareRoster(structuredClone(w)))
 const watches=paths.map((c,i)=>nextDecision(c,e,!i,i?variants:null))
 const meals=[[],[]]
 const release=paths.map((path,i)=>startTrail(path,w.t,[{who:a.id,life:a.life,alive:true,meals:meals[i]}],null,hours))
 const boards=paths.map(c=>recordVillage(c,a.p))
 const track=[],once=new Set(),goals=[null,null]
 let first=null,peak=null,largest=0,ripple=null
 const take=t=>{
  const stored=paths.map(stock)
  for(let i=0;i<2;i++){
   boards[i].sample()
   const c=paths[i],p=c.people[who.id-1]
   who.tracks[i].push(personSnapshot(c,who))
   if(t&&!goals[i]&&p?.life===who.life){
    const trial=p.agency?.trials?.find(x=>x.t===e.t)
    if(trial)goals[i]={check:trial.check,goal:trial.goal,hours:trial.hours,t:trial.end-w.t,
     before:trial.before,after:trial.after,ok:trial.ok}
   }
  }
  const [l,r]=who.tracks.map(side=>side[t])
  if(different(l,r))first??=t
  const magnitude=l.slice(2,8).reduce((n,v,k)=>n+Math.abs(r[k+2]-v),0)
  if(magnitude>largest){largest=magnitude;peak=t}
  let count=0
  for(const other of others){
   const x=personSnapshot(paths[0],other),y=personSnapshot(paths[1],other)
   if(!different(x,y))continue
   count++
   once.add(other.id)
   ripple??={t,name:other.name,left:x,right:y}
  }
  track.push({stored,count,total:once.size})
 }
 take(0)
 for(let t=1;t<=hours;t++){
  for(const copy of paths){
   copy.pending=[]
   step(copy)
  }
  if(t===1)verify(e,watches)
  take(t)
  if(t%8===0)progress?.(t,track[t])
 }
 for(const stop of release)stop()
 return {origin,who,meals,others:others.length,seed:w.seed,films:boards.map(x=>x.film),track,first,peak,ripple,
  decisions:watches.map(x=>x.pick),goals,lessons:separate(watches[1].variations,watches.map(x=>x.pick))}
}
