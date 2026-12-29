import {promise,settleAim,reflection,comparison} from './pursuit.mjs'
import {countFamilies} from './lesson-families.mjs'
import {reviewAct} from './learning-evidence.mjs'
import {ground} from './atlas.mjs'
import {season,dist,hash} from './web/land.js'
import {deliverSignal,readSignals} from './signals.mjs'
import {offerActions,chooseAction} from './agency-tools.mjs'
import {useWind} from './wind-trail.mjs'
import {anticipate} from './agency-vm.mjs'
import {lanes} from './agency-helpers.mjs'
import {decide,prose} from './agency-methods.mjs'
import {available,stateOf,mindOf,meetings,invitation,ran,withdraw,note,switchNext,offer} from './agency-circles.mjs'

const values=a=>[a.hp,a.food,a.water,a.bag,a.wood,a.stone]
const names=['hp','food','water','bag','wood','stone']
function diff(newer,older){
 const d={}
 for(let i=0;i<6;i++)d[names[i]]=Math.round((newer[i]-older[i])*1000)/1000
 return d
}
function observed(rows){
 const trace=[]
 for(const [t,act,p,hp,food,water,bag,wood,stone,before,chosen,ok] of rows){
  const row={t,act,p,hp,food,water,bag,wood,stone,delta:diff([hp,food,water,bag,wood,stone],before)}
  if(chosen)row.chosen=chosen
  if(typeof ok==='boolean')row.ok=ok
  trace.push(row)
 }
 return trace
}
function observation(w,a,h,menu,q){
 const {p,hp,food,water,bag,wood,stone,age,trait}=a
 const {name:land,march,grain,guard}=ground(w,p)
 const candidate=q&&w.river.agency.books[q.id]
 return {t:w.t,season:season(w.t),me:{hp,food,water,bag,wood,stone,age,trait,p},
  place:{land,march,grain,guard},choices:menu.choices,peers:menu.peers,memory:h.memory,trace:observed(h.trace),
  practice:h.practice||[],fresh:h.fresh||0,depth:w.river.agency.books[h.v].depth,draw:hash(w.seed+679,a.id,w.t),
  inbox:readSignals(w,a),previous:!!h.previous,
  ...(w.river.agency.protocol>=4?reflection(h):{}),
  offer:q?{depth:candidate.depth,title:candidate.title,idea:candidate.idea,source:q.source,age:w.t-q.t}:null}
}
function alternative(w,z,m,h,input,out,menu,ticket){
 if(!h.previous||h.uses>5)return
 const s=w.river.agency
 const old=s.books[h.previous]
 if(!old)return
 // Both functions see precisely the same observations, including the same
 // private memory. The shadow decision cannot settle an action or send mail.
 let prior
 try{prior=decide(old,input,ticket)}catch{return}
 const a=chooseAction(w,z.a,z,menu,prior.pick),b=chooseAction(w,z.a,z,menu,out.pick)
 m.paired++;s.counts.paired++
 if(a.action===b.action&&a.target===b.target&&a.peer===b.peer)return
 s.counts.distinct++;m.distinct++
 if(!m.first)m.first={t:w.t,p:z.a.p,from:old.id,before:a.action,after:b.action,
  redirected:a.action===b.action}
}
// A read-once intervention held only on the worker's private copies.
// Never attach observers, handles or branch results to a save.
const rehearsals=new WeakMap()
// An optional witness on a private replay. The callback runs after the
// resident chose, never supplying an input or a proposal to the simulation.
const following=new WeakMap()
export function watchChoices(copy,visit){
 if(copy.river?.play!=='sandbox')throw Error('只能旁观自由沙盒的复算')
 following.set(copy,visit)
 return ()=>following.delete(copy)
}
export function nextDecision(copy,sample,hide,probe=null){
 const watch={sample,hide,probe}
 rehearsals.set(copy,watch)
 return watch
}
function propose(w,z,h,menu,ticket,parallel){
 const s=w.river.agency,c=s.counts,m=s.books[h.v]
 const q=invitation(w,h),input=observation(w,z.a,h,menu,q)
 const observer=s.protocol>=4?rehearsals.get(w):null
 const match=observer&&observer.sample.who===z.a.id&&observer.sample.life===z.a.life&&observer.sample.t===w.t&&observer.sample.v===m.id
 if(match){
  rehearsals.delete(w)
  observer.seen=input.trials
  if(observer.hide)input.trials=[]
  else if(observer.probe)observer.variations=observer.probe(m,input,k=>chooseAction(w,z.a,z,menu,k))
 }
 const previous=parallel&&h.previous&&h.uses<=5&&s.books[h.previous]
 const oldTicket=previous&&anticipate(previous.code,input)
 let out
 try{out=decide(m,input,ticket)}
 catch(err){
  c.errors++;withdraw(w,h,m,err.message)
  return z
 }
 alternative(w,z,m,h,input,out,menu,oldTicket)
 c.thoughts++;m.uses++
 ran(w,h,m)
 h.uses++;h.memory=out.memory??h.memory
 h.trace=[];h.last=values(z.a)
 h.next=w.t+(Number.isSafeInteger(out.next)?Math.max(1,Math.min(24,out.next)):4)
 const result=chooseAction(w,z.a,z,menu,out.pick)
 if(h.link?.wind)useWind(w,h,m,z.a,result.action,z.action)
 reviewAct(w,m,input,result,k=>chooseAction(w,z.a,z,menu,k))
 following.get(w)?.(z.a,m,input,result,k=>chooseAction(w,z.a,z,menu,k))
 if(result!==z){
  c.choices++;m.choices++
  result.reason=prose(out.why,72)||'我想试试自己的办法'
 }
 result.thought={life:h.life,v:h.v,chosen:menu.choices[out.pick].act,signal:out.signal,
  teach:out.teach===true&&h.uses>=2}
 if(s.protocol>=4){
  const attempt=promise(w,z.a,h,m,result,z.action,out.plan)
  if(match)observer.pick={action:result.action,target:result.target,peer:result.peer,
   reason:prose(out.why,60)||null,plan:attempt?{check:attempt.check,goal:attempt.goal,hours:attempt.hours}:null}
  if(input.trials.length)comparison(w,z.a,h,m,input,result,attempt,k=>chooseAction(w,z.a,z,menu,k))
 }
 note(w,h,out,h.v,input.trace)
 switchNext(w,h,q,out)
 return result
}

// A bounded, deterministic, rotating simulation clock. Overload delays a
// thought, never fast-forwards the body or freezes everybody for a request.
export function agencyPlans(w,plans,nearby){
 const s=w.river.agency,n=plans.length
 // Menus are read-only and belong to a single actor and hour. Group up
 // to three of them while the world is still. Only propose() can consume
 // an invitation or change a mind, in the original rotating order.
 const parallel=lanes(n),batch=parallel?[]:null
 function finish(){
  for(let j=1;j<batch.length;j++){
   const u=batch[j],h=u.h
   const next=h.offers?.[0],q=next&&next.t<w.t&&s.books[next.id]?next:null
   u.ticket=anticipate(s.books[h.v]?.code,observation(w,u.z.a,h,u.menu,q))
  }
  for(const u of batch)plans[u.i]=propose(w,u.z,u.h,u.menu,u.ticket,true)
  batch.length=0
 }
 let turns=0
 for(let k=0;k<n;k++){
  const i=(s.cursor+n-(w.t%n))%n
  s.cursor=(s.cursor+1)%n
  const z=plans[i],a=z.a
  if(!available(a)||z.sleeping||z.breather||stateOf(a)?.next>w.t)continue
  const menu=offerActions(w,a,z,nearby(a))
  if(menu.locked)continue
  const h=mindOf(w,a)
  if(parallel){
   batch.push({i,z,h,menu})
   if(batch.length===parallel+1)finish()
  }else plans[i]=propose(w,z,h,menu)
  if(++turns>=10)break
 }
 if(batch?.length)finish()
 meetings(w,plans,nearby)
 if(s.lineages)countFamilies(w)
}
export function agencyContact(w,z){
 const {a,thought:r,peer:id,life}=z,b=w.people[id-1],s=w.river.agency
 z.agencyOk=false
 if(!available(a)||!available(b)||a===b||b.id!==id||b.life!==life||r?.life!==a.life||dist(a.p,b.p)>2)return
 if(z.action==='传信'){
  const heard=deliverSignal(w,a,{id,life},r.signal)
  if(!heard.ok)return
  s.counts.signals++
  if(r.teach&&offer(w,b,r.v,'传信',a))s.books[r.v].shared++
 }else{
  if(a.bag<=0||a.load||b.load||b.bag>=3+(b.gear?.uses?b.gear.extra:0))return
  a.bag--;b.bag++;s.counts.gifts++
 }
 z.agencyOk=true
}
export function agencyResult(w,z){
 const a=z.a,h=stateOf(a)
 if(!h?.last)return
 const end=values(a),prev=h.last
 const row=[w.t,a.act,a.p,...end,prev]
 const r=z.thought
 if(r&&r.life===h.life){
  const m=w.river.agency.books[r.v]
  row.push(r.chosen)
  if(typeof z.agencyOk==='boolean')row.push(z.agencyOk)
  if(m){
   m.last=w.t
   if(z.agencyAction){
    m.real=(m.real||0)+1
    m.actions??={}
    m.actions[z.action]=(m.actions[z.action]||0)+1
    if(z.agencyOk===false)m.missed=(m.missed||0)+1
   }
  }
 }
 if(h.aim)settleAim(w,a,h)
 h.trace.push(row)
 if(h.trace.length>6)h.trace.shift()
 h.last=end
}
