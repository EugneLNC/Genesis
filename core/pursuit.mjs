// The resident's program chooses the question, measure, threshold, duration,
// initial action and whether to say anything. The host witnesses the outcome
// and does not prescribe a solution, reward, route or apprenticeship.
import {beginEffort,observeEffort,effort} from './pursuit-log.mjs'
import {dist} from './web/land.js'
import {decide,prose,record} from './agency-methods.mjs'

const limits=Object.freeze({food:100,water:100,hp:100,bag:100,wood:100,stone:100,
 give:100,tell:100,deposit:100,quality:100,walk:510})
const basic=['hp','food','water','wood','stone','bag']
const nearest=x=>Math.round(x*10)/10
const stock=(a,key)=>basic.includes(key)?nearest(a[key]):0
const newest=(rows,x,n)=>{
 rows.push(x)
 if(rows.length>n)rows.shift()
}
const witnessed=q=>({check:q.check,goal:q.goal,hours:q.hours,before:q.before,after:q.after,
 act:q.act,intent:q.intent,ok:q.ok,...effort(q)})
const mine=w=>w.river.agency
const counters=()=>({started:0,done:0,met:0,short:0,unknown:0,shared:0,invalid:0})
const book=w=>mine(w).aims??={...counters(),fields:{},recent:[],changes:[],linked:[]}
function valid(p){
 return record(p)&&typeof p.check==='string'&&Object.hasOwn(limits,p.check)
  &&Number.isSafeInteger(p.hours)&&p.hours>=1&&p.hours<=24&&Number.isSafeInteger(p.goal)
  &&p.goal>0&&p.goal<=limits[p.check]&&prose(p.idea,32)
}
export function reflection(h){
 const r=h.aim
 return {plan:r?{check:r.check,goal:r.goal,hours:r.hours,idea:r.idea,...effort(r)}:null,trials:(h.trials||[]).map(witnessed)}
}
export function promise(w,a,h,m,z,original,attempt){
 if(!attempt||h.aim||mine(w).protocol<4)return
 const idea=valid(attempt)
 const b=book(w)
 // A malformed optional forecast cannot veto a valid action.
 if(!idea){b.invalid++;return}
 const {check,goal,hours}=attempt
 b.started++
 const r=h.aim={id:b.started,check,goal,hours,idea,t:w.t,p:a.p,v:m.id,
  before:stock(a,check),act:prose(z.action,20),intent:prose(original,20),sum:0}
 if(mine(w).protocol>=7)Object.assign(r,beginEffort(a))
 const q=(b.fields[check]??=counters())
 q.started++
 if(r.act!==r.intent)r.changed=true
 // This link is only to the earlier public receipt carried BY THIS edition.
 // Advice sent by a stranger outside the actor's experience is unavailable.
 if(m.evidence&&m.evidence.t<w.t&&m.evidence.notes.some(n=>n.trials?.length))
  r.meeting={t:m.evidence.t,p:m.evidence.p,n:m.evidence.size,parent:m.parent,
   source:m.source,learn:m.learnChanged,judge:m.decisionChanged}
 return r
}
export function observeJob(a,quality){
 const r=a.agency?.aim
 if(r?.check==='quality'){
  r.sum+=quality
  r.jobs=(r.jobs||0)+1
 }
}
export function observeTask(z,bag){
 const r=z.a.agency?.aim
 if(!r)return
 if(r.check==='give'&&z.action==='分食'&&z.agencyOk)r.sum++
 if(r.check==='tell'&&z.action==='传信'&&z.agencyOk)r.sum++
 if(r.check==='deposit'&&(z.action==='运粮入仓'||z.action==='入仓')&&bag>z.a.bag)
  r.sum+=bag-z.a.bag
}
function result(r,a){
 if(r.check==='walk')return dist(r.p,a.p)
 if(r.check==='quality')return r.jobs?nearest(r.sum/r.jobs):null
 return basic.includes(r.check)?stock(a,r.check):r.sum
}
function outcome(c,row){
 c.done++
 if(row.after===null)c.unknown++
 else if(row.ok)c.met++
 else c.short++
}
export function settleAim(w,a,h){
 const r=h.aim
 if(r?.spent)observeEffort(w,a,r,result(r,a),prose(a.act,20))
 if(!r||r.t+r.hours-1>w.t&&a.hp>0)return
 delete h.aim
 const ended=a.hp<=0
 const after=ended?null:result(r,a),ok=after!==null&&after>=r.goal
 const x={...r,after,ok,end:w.t,place:a.p,last:prose(a.act,20)}
 delete x.sum
 if(x.spent){delete x.origin;delete x.home;delete x.actions}
 if(ended)x.ended=true
 const b=book(w)
 if(r.audit){
  for(const o of [b.audit.method,b.audit.failure,b.audit.first,...b.audit.examples]){
   if(o?.id===r.audit&&o.active===r.id)o.result=strip(x)
  }
  delete x.audit
 }
 outcome(b,x)
 outcome(b.fields[r.check],x)
 const all=h.trials??=[]
 const seen=all.findLast(t=>t.check===x.check&&t.end<x.t&&x.t-t.end<168)
 const entry={...x,who:a.id,life:a.life,name:a.name,clan:a.tribe}
 newest(b.recent,entry,10)
 if(seen&&!seen.ok&&seen.after!==null&&seen.act!==x.act){
  // Show the changed action whatever the sign of the result. Never infer
  // that time order establishes causation or force the next move.
  newest(b.changes,{...entry,earlier:seen},9)
 }
 if(r.meeting)newest(b.linked,entry,6)
 newest(all,x,4)
}
export function tellTrials(w,h){
 if(!h.trials?.length||mine(w).protocol<4)return
 const offer=h.trials.filter(r=>!r.told).slice(-2)
 if(!offer.length)return
 for(const r of h.trials)r.told=true
 const b=book(w)
 b.shared+=offer.length
 for(const q of offer)b.fields[q.check].shared++
 // Never send places, exact hours, names, inner prose, method IDs or routes.
 return offer.map(witnessed)
}
const strip=({id,t,v,p,end,place,act,intent,last,check,hours,idea,goal,before,after,ok,ended,meeting,spent})=>
 ({id,t,v,p,end,place,act,intent,last,check,hours,idea,goal,before,after,ok,ended,meeting,...effort({spent})})
export function workshops(w){
 const s=mine(w)
 if(!(s?.protocol>=7)||w.river.play!=='sandbox')return []
 const floor=Math.max(w.parent?.t||0,w.origin?.source?.t||0)
 const rows=[]
 for(const m of Object.values(s.books??{})){
  if(!m.lineage||m.source!=='会面'||m.model||m.t<=floor||!m.evidence||m.evidence.t!==m.t)continue
  const {t,p,notes,size}=m.evidence
  const stories=notes.flatMap(n=>n.trials||[]).filter(x=>x.spent)
  if(!stories.length)continue
  rows.push({t,p,size,id:m.id,parent:m.parent,root:m.lineage,starts:m.starts,
   firsthand:notes.filter(n=>n.age==null).flatMap(n=>n.trials||[]).filter(x=>x.spent).length,
   count:stories.length,acts:[...new Set(stories.map(q=>q.act))].slice(0,3)})
 }
 return rows.reverse()
}
export function aimsView(w){
 const b=mine(w)?.aims
 if(!b||w.river.play!=='sandbox')return
 const rows=new Map()
 for(const group of [b.changes,b.linked,b.recent]){
  for(const x of group.slice().reverse())if(!rows.has(x.id))rows.set(x.id,{...strip(x),who:x.who,name:x.name,
   life:x.life,clan:x.clan,...(x.earlier?{earlier:strip(x.earlier)}:{})})
 }
 const fields=Object.entries(b.fields).map(([check,k])=>({check,...k}))
 return {since:w.parent?.t??0,started:b.started,done:b.done,met:b.met,short:b.short,unknown:b.unknown,
  shared:b.shared,fields,list:[...rows.values()],audits:auditView(b),workshops:workshops(w).slice(0,4)}
}

// At most two private A/B checks per world hour. The guest receives the same
// draw, body, menu, memory and past actions. Only its explicit receipt list
// is withheld in the control. No control result ever reaches the resident.
export function comparison(w,a,h,m,input,actual,attempt,resolve){
 const b=book(w)
 if(b.auditAt!==w.t){b.auditAt=w.t;b.audited=0}
 if(b.audited>=2)return
 b.audited++
 const r=b.audit??={count:0,failed:0,changed:0,goals:0,examples:[]}
 let other,selected
 try{
  other=decide(m,{...input,trials:[]})
  selected=resolve(other.pick)
 }catch{r.failed++;return}
 r.count++
 const idea=valid(other.plan)
 const plan=attempt?stripForecast(attempt):null
 const alternative=!input.plan&&idea?stripForecast(other.plan):null
 const changed=actual.action!==selected.action||actual.peer!==selected.peer||actual.target!==selected.target
 const newGoal=plan?.check!==alternative?.check||plan?.goal!==alternative?.goal||plan?.hours!==alternative?.hours
 if(newGoal)r.goals++
 if(!changed)return
 r.changed++
 const key=r.changed
 const row={id:key,who:a.id,life:a.life,name:a.name,t:w.t,p:a.p,v:m.id,
  before:prose(selected.action,20),after:prose(actual.action,20),intent:prose(input.choices[0].intent,20),
  retargeted:actual.action===selected.action,previous:h.trials.map(strip),plan,alternative}
 // Diagnostic sample only. Keep a mixture of changes without promising a gain.
 if(!r.first)r.first=row
 if(!r.failure&&row.previous.some(x=>!x.ok&&x.after!==null))r.failure=row
 if(!r.method&&m.evidence?.notes.some(n=>n.trials?.length))r.method=row
 if(attempt){
  row.active=attempt.id
  h.aim.audit=key
 }
 newest(r.examples,row,8)
}
function stripForecast({check,goal,hours}){return {check,goal,hours}}
function auditView(b){
 const r=b.audit
 if(!r)return
 const {count,failed,changed,goals}=r
 const samples=new Map()
 for(const row of [r.method,r.failure,r.first,...r.examples.slice().reverse()]){
  if(row&&!samples.has(row.id))samples.set(row.id,row)
 }
 return {count,failed,changed,goals,examples:[...samples.values()]}
}
