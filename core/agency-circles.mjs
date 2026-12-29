// What people can share, and where a newly written method can travel.
// The engine never selects a goal, grades a belief or promotes a winner.
import {published,opened,technical,offered as wroteOffers} from './lesson-families.mjs'
import {checkBindings} from './agency-bindings.mjs'
import {revisePart} from './pursuit-parts.mjs'
import {tellTrials} from './pursuit.mjs'
import {recall,episodes} from './common-records.mjs'
import {reviewWriter,rememberParent} from './learning-evidence.mjs'
import {testHands} from './workbench.mjs'
import {dist} from './web/land.js'
import {program,checkMethod,rewrite,prose,amendment} from './agency-methods.mjs'

import {passWind,answerWind,reviseWind} from './wind-trail.mjs'
export const available=a=>a?.kind==='human'&&!a.dead&&a.hp>0
export const stateOf=a=>a?.agency?.life===a?.life?a?.agency:undefined
const attach=(m,id,t,source,parent=0,depth=0)=>({...m,id,t,parent,depth,source,
 accepted:0,starts:0,uses:0,choices:0,distinct:0,paired:0,shared:0,drops:0,failed:0})
export function startAgency(w,source,{model='模型',frozen=false,untrained=false,protocol=2}={}){
 if(!w.river||w.river.agency||w.t)throw Error('共同起点只能设在新河谷的开端')
 const root=attach(checkMethod(program(source),protocol),1,0,model)
 testHands(root)
 const counts={thoughts:0,choices:0,signals:0,gifts:0,reports:0,met:0,requests:0,answers:0,
  offers:0,accepted:0,starts:0,declined:0,drops:0,shared:0,carried:0,inherit:0,paired:0,distinct:0,
  writes:0,learns:0,branches:0,cases:0,same:0,invalid:0,errors:0,stale:0,empty:0,forgotten:0}
 return w.river.agency={protocol,seq:1,meet:0,cursor:0,wrought:0,books:{1:root},counts,journal:[],queue:[],frozen:frozen||untrained,untrained}
}
export function mindOf(w,a){
 const prev=stateOf(a)
 if(prev)return prev
 return a.agency={life:a.life,v:1,memory:{},next:w.t,uses:0,trace:[]}
}
export function renewal(w,a,mode){
 if(!w.river?.agency)return
 const old=a.agency
 a.agency=undefined;a.signals=undefined
 if(!old||mode==='none'||!w.river.agency.books[old.v])return
 const h=mindOf(w,a)
 h.v=old.v
 if(mode==='all'){h.memory=old.memory;if(old.practice)h.practice=old.practice}
}
export function entry(w,what,fields={}){
 const j=w.river.agency.journal
 j.unshift({t:w.t,what,...fields})
 if(j.length>32)j.length=32
}
// Offers carry a reference to the code, never an actor's private working
// memory, observations, reputation, objective, or decision to accept.
export function offer(w,a,id,source,from){
 const s=w.river.agency
 if(!available(a)||!s.books[id]||s.frozen)return false
 const h=mindOf(w,a)
 if(h.v===id||h.offers?.some(q=>q.id===id&&w.t-q.t<=72))return false
 h.offers=(h.offers||[]).filter(q=>w.t-q.t<=72&&s.books[q.id])
 if(h.offers.length>=3)return false
 h.offers.push({id,source,t:w.t,...(from?{from:from.id,life:from.life,p:a.p}:{})})
 if(w.river.wind&&from)passWind(w,a,h.offers.at(-1),from)
 s.counts.offers++
 if(source==='传信')s.counts.shared++
 if(source==='家传')s.counts.carried++
 return true
}
export function bequest(w,a,parents){
 if(w.river?.agency&&!w.river.agency.frozen&&a.kind==='human')
  for(const parent of parents){
   const h=stateOf(parent)
   if(h?.uses>=2&&h.v!==1&&available(parent))offer(w,a,h.v,'家传',parent)
  }
}
export function invitation(w,h){
 const s=w.river.agency
 if(h.letter&&((h.offers?.length||0)<3||w.t-h.letter.t>72)){
  if(w.t-h.letter.t<=72)(h.offers??=[]).push(h.letter)
  else s.counts.declined++
  delete h.letter
 }
 while(h.offers?.length){
  const q=h.offers[0],m=s.books[q.id]
  if(!m||w.t-q.t>72||h.v===q.id){if(q.wind)answerWind(w,q,'略过');h.offers.shift();s.counts.declined++;continue}
  return q.t<w.t?q:null
 }
 return null
}
const uptake=new WeakMap()
export function observePractice(w,record){uptake.set(w,record)}
export function ran(w,h,m){
 if(h.adopted&&h.v===m.id&&h.tried!==m.id){
  const s=w.river.agency
  h.tried=m.id;s.counts.starts++;m.starts++
  if(m.lineage)opened(s,m)
  uptake.get(w)?.(h,m)
  if(m.starts===1)entry(w,'试用',{id:m.id,source:h.adopted})
 }
}
export function restore(h){
 h.v=h.previous||1;h.previous=0;h.uses=0
 h.adopted=undefined;h.link=h.priorLink;h.priorLink=undefined
 h.tried=undefined
}
// A runtime fault is not a voluntary rejection. A failed fallback cannot
// leave the host running a broken version forever.
export function withdraw(w,h,m,why){
 const s=w.river.agency
 if(m.lineage)technical(s,m)
 m.failed++;m.error??={t:w.t,why:prose(why,58)}
 if(h.v!==m.id)return
 const id=h.v
 if(h.previous&&!s.books[h.previous])h.previous=0
 restore(h)
 if(h.v!==id)entry(w,'中止',{id,parent:h.v})
 h.memory={}
 h.next=w.t+6
}
export function switchNext(w,h,q,out){
 const s=w.river.agency,prior=s.books[h.v]
 // One chance to consider this invitation. Declining it must not obscure the next one.
 if(q?.wind)answerWind(w,q,out.adopt===true&&!out.drop&&s.books[q.id]&&!s.frozen?'接受':'拒绝')
 if(q){h.offers.shift();if(!out.adopt||out.drop)s.counts.declined++}
 if(out.drop===true&&h.previous&&s.books[h.previous]){
  if(h.v!==1&&prior.drops===0)entry(w,'退回',{id:h.v,parent:h.previous})
  s.counts.drops++;prior.drops++
  restore(h)
 }else if(out.adopt===true&&q&&s.books[q.id]&&!s.frozen){
  s.counts.accepted++
  if(q.source==='家传')s.counts.inherit++
  const chosen=s.books[q.id]
  if(!chosen.accepted)entry(w,'接受',{id:q.id,source:q.source})
  chosen.accepted++
  h.previous=h.v;h.v=q.id;h.uses=0;h.tried=undefined
  h.adopted=q.source
  h.priorLink=h.link;h.link={...q,at:w.t}
 }
}

// Forget unused manuscripts under load. Never evict a practiced version, an
// outstanding offer, a rollback target or a source awaiting a response.
function room(w){
 const s=w.river.agency,editions=Object.values(s.books)
 const cap=Math.min(360,Math.max(64,Math.ceil(w.people.length*.45)))
 if(editions.length<cap)return true
 const keep=new Set([1,...s.queue.map(job=>job.v)])
 // Keep sources for inspectable worked examples. Never reserve the whole
 // ancestral chain or every external proposal forever.
 for(const row of Object.values(s.craft?.examples||{}))keep.add(row.v)
 for(const row of w.river.almanac?.chapters||[])if(row.method&&row.who)keep.add(row.method)
 for(const r of editions.filter(v=>v.model&&v.starts).slice(-4))keep.add(r.id)
 for(const a of w.people){
  const h=stateOf(a)
  if(!h)continue
  if(!a.dead||w.t-a.deathT<=72)keep.add(h.v)
  if(a.dead)continue
  if(h.previous)keep.add(h.previous)
  if(h.study&&w.t-h.study.t<=72)keep.add(h.study.v)
  for(const q of h.offers||[])if(w.t-q.t<=72)keep.add(q.id)
  if(h.letter&&w.t-h.letter.t<=72)keep.add(h.letter.id)
 }
 for(const v of [...keep])if(s.books[v]&&keep.size<cap*.84)keep.add(s.books[v].parent)
 for(const m of editions)if(!keep.has(m.id)&&w.t-m.t>72){
  delete s.books[m.id];s.counts.forgotten++
  if(Object.keys(s.books).length<=cap*.8)return true
 }
 return Object.keys(s.books).length<cap
}
function contacts(w,job,delivered=false){
 const list=[]
 for(const [id,life,v] of job.members){
  const a=w.people[id-1]
  if(a?.id===id&&a.life===life&&available(a)&&stateOf(a)&&(delivered||a.agency.v===v))list.push(a)
 }
 return list
}
function distribute(w,job,raw,source,model,post){
 const s=w.river.agency,c=s.counts,b=s.books[job.v]??post?.draft,group=contacts(w,job,!!post)
 // A letter can outlast the discussion. The original addressees may
 // have learned other things in the meantime. Delivery is only an offer.
 if(!b||!group.length||b.key!==job.key||!post&&w.t-job.t>240){
  c.stale++;return {result:post?'当时一起讨论的人已经不在了':'相遇者已经离开或改变了办法'}
 }
 if(!raw||typeof raw.decline==='string'){
  c.empty++
  return {result:'暂不改写'}
 }
 const draft=program(source==='共研'&&s.protocol>=5?revisePart(b,raw,s.protocol):raw,b)
 const changes=amendment(b,draft,job.notes)
 if(!changes.changed){
  c.same++;return {result:'没有改动判断或学习结构'}
 }
 let m=Object.values(s.books).find(v=>v.key===draft.key)
 const fresh=!m
 if(fresh){
  checkMethod(draft,s.protocol);testHands(draft)
  // Rehearse the first local revision using just the offered observations,
  // before handing out a new writing procedure. Never distribute this probe.
  if(s.protocol>=6&&model&&changes.learnChanged){
   try{
    const child=rewrite(draft,job.notes,job.returns)
    if(child)checkBindings(program(child,draft))
   }catch(error){
    error.rehearsal=true
    throw error
   }
  }
  if(!room(w))return {result:'在用手稿已满，保留现有方法'}
  m=attach(draft,++s.seq,w.t,source,job.v,b.depth+1)
  m.learnChanged=changes.learnChanged
  m.decisionChanged=changes.decisionChanged
  m.exampleChanged=changes.exampleChanged
  m.evidence={size:job.members.length,t:job.t,p:job.p,notes:job.notes,returns:job.returns}
  if(model){m.model=model;rememberParent(s,b)}
  if(post)m.posted=post.t
  s.books[m.id]=m
  published(s,m,b)
  if(w.river.wind)reviseWind(w,m,job,group)
  reviewWriter(w,m,b,job,candidate=>{checkMethod(candidate,s.protocol);testHands(candidate)})
  c.writes++;if(m.learnChanged)c.learns++
  if(m.decisionChanged)c.branches=(c.branches||0)+1
  if(m.exampleChanged)c.cases=(c.cases||0)+1
  entry(w,'改写',{id:m.id,parent:m.parent,source,size:job.members.length})
 }
 let offers=0
 for(const person of group){
  if(offer(w,person,m.id,source))offers++
  else if(post&&person.agency?.v!==m.id&&person.agency?.offers?.length>=3&&!person.agency.offers.some(q=>q.id===m.id)){
   // Never displace a local message. One reserved space per household
   // mailbox prevents a completed collaboration from getting lost.
   if(!person.agency.letter||w.t-person.agency.letter.t>72){
    person.agency.letter={id:m.id,source,t:w.t}
    s.counts.offers++;offers++
   }
  }
 }
 if(m.lineage&&fresh)wroteOffers(s,m,offers)
 return {id:m.id,offers,fresh,result:offers?'向会面者提出「'+m.title+'」':'未改变任何人的办法'}
}
function invalid(w,job,source,error){
 const s=w.river.agency
 s.counts.invalid++
 // Never log a guest exception or incoming message.
 const why=prose(error?.message,58)
 const reason=/^(思考|研究|只接受|没有从|须同步|程序|请只|私有记忆|缺少决策|没有同时)/.test(why)?why:'新程序未通过隔离试运行'
 if(s.protocol>=6){
  const parent=s.books[job.v]
  if(parent){
   const notes=s.errata??=[]
   const from=source==='会面'?'本地改写':error.rehearsal?'回信试写':'回信'
   let issue=notes.find(q=>q.writer===parent.writer&&q.from===from&&q.reason===reason&&q.name===error.binding)
   if(!issue){
    issue={writer:parent.writer,from,reason,count:0,...(error.binding?{name:error.binding,field:error.section}:{})}
    notes.unshift(issue)
    if(notes.length>6)notes.pop()
   }
   issue.count++
  }
 }
 if(s.journal[0]?.why!==reason)entry(w,'未通过',{parent:job.v,source,why:reason})
 return {result:reason}
}
// A worker can test precisely one "read only" alternative. This observation
// setting is absent from serialized worlds and is never consulted by a
// resident. The manuscript, recommendations and ordinary teaching stay intact.
const readOnly=new WeakMap()
export function leaveUnchanged(w,v){
 const rule={v,observed:0}
 readOnly.set(w,rule)
 return rule
}
// One treatment, one local discussion, on a detached worker copy. Mask
// only the spent subrecords while THIS writer proposes a revision. The
// meeting, people's memories and evidence available afterwards are intact.
const experiment=new WeakMap()
export function tryMeeting(copy,e,omit){
 if(copy.river?.agency?.protocol<7||copy.river?.play!=='sandbox'||copy.t+1!==e.t)
  throw Error('缺少讨论前一刻的记录')
 const result={seen:false}
 experiment.set(copy,{e,omit,result})
 return result
}
function material(w,job){
 const probe=experiment.get(w)
 if(!probe)return job.notes
 const {e,result,omit}=probe
 if(e.parent!==job.v||e.t!==job.t||e.p!==job.p||e.size!==job.members.length)return job.notes
 experiment.delete(w)
 result.seen=true
 result.count=job.notes.reduce((n,q)=>n+(q.trials?.filter(r=>r.spent).length||0),0)
 return !omit?job.notes:job.notes.map(x=>!x.trials?x:{...x,trials:x.trials.map(({spent,...rest})=>rest)})
}
function deliberate(w,job){
 const s=w.river.agency,c=s.counts,b=s.books[job.v]
 try{
  const rule=readOnly.get(w)
  if(rule&&b.id===rule.v)rule.observed++
  else{
   const raw=rewrite(b,material(w,job),job.returns)
   distribute(w,job,raw,'会面')
  }
 }catch(e){invalid(w,job,'会面',e)}
 // A meeting without a single remaining practitioner cannot submit
 // a new request. Free its pending slot, preserving the signed copies
 // already in flight and every original AI reply.
 if(job.ask&&s.protocol>=3&&s.queue.length>=5){
  const stale=s.queue.findIndex(q=>!contacts(w,q).length)
  if(stale>=0){s.queue.splice(stale,1);c.stale++}
 }
 if(job.ask&&s.queue.length<5&&!s.queue.some(v=>v.key===job.key&&w.t-v.t<24)){
  s.queue.push(job)
  c.requests++
 }
}

export function note(w,h,out,v,history=[]){
 if(!out.study)return
 const {question,report,seek}=out.study
 const s=w.river.agency
 const fresh=h.fresh||0
 s.counts.reports++
 h.fresh=0
 if(s.frozen)return
 if(h.study&&w.t-h.study.t<=72){
  h.returns=[h.study.report,...(h.returns||[])].slice(0,2)
 }
 const trials=out.study.trials===true&&s.protocol>=4?tellTrials(w,h):null
 h.study={...(trials?{trials}:{}),samples:fresh?h.practice?.slice(-Math.min(6,fresh))||[]:[],retell:out.study.retell!==false,
  ...(out.study.acts===true?{acts:episodes(history,s.protocol>=3)}:{}),question:prose(question,64),report:prose(report,64),ask:seek===true,v,t:w.t}
}
function willing(w,a){
 const h=stateOf(a),r=h?.study
 return r&&r.v===h.v&&w.t-r.t<=72&&available(a)&&w.river.agency.books[r.v]
}
export function meetings(w,plans,nearby){
 const s=w.river.agency
 if(s.frozen)return
 while(s.queue.length&&w.t-s.queue[0].t>240){s.queue.shift();s.counts.stale++}
 // World order already rotates each hour. No global pool of case records.
 // Everyone must have released a note AND be in speaking range of the group.
 for(const z of plans){
  const a=z.a
  if(z.sleeping||!willing(w,a))continue
  const group=[a]
  for(const b of nearby(a)){
   if(!willing(w,b)||group.includes(b)||group.some(p=>dist(p.p,b.p)>2))continue
   group.push(b)
   if(group.length>=5)break
  }
  if(group.length<2)continue
  const m=s.books[stateOf(a).v],notes=[],members=[],returns=[]
  let ask=false
  for(const b of group){
   const h=stateOf(b),r=h.study
   ask||=r.ask
   notes.push({question:r.question,report:r.report,samples:r.samples||[],...(r.acts?{acts:r.acts}:{}),...(r.trials?{trials:r.trials}:{})})
   members.push([b.id,b.life,h.v])
   if(h.returns?.length)returns.push(...h.returns)
   h.returns=[r.report]
  }
  const quoted=recall(w,group,notes)
  for(const b of group)b.agency.study=undefined
  const job={n:++s.meet,v:m.id,key:m.key,t:w.t,p:a.p,members,notes:notes.concat(quoted),returns:returns.slice(0,6),ask}
  s.counts.met++
  s.lastMeeting={t:w.t,p:a.p,size:group.length,notes,parent:m.id}
  deliberate(w,job)
  break
 }
}
// Called on the game thread after an hourly commit, never mutate from here.
export function nextCircle(w,claimed){
 const s=w.river?.agency
 if(!s||s.frozen||w.t<(s.nextExternal||0))return
 for(const job of s.queue){
  const b=s.books[job.v]
  if(!claimed?.(job)&&job.ask&&b&&job.key===b.key&&w.t-job.t<=240&&contacts(w,job).length)return job
 }
}
export function publicStudy(w,job){
 const s=w.river.agency,m=s.books[job.v]
 if(!m||s.frozen||!s.queue.includes(job)||!job.ask||m.key!==job.key||w.t-job.t>240||!contacts(w,job).length||job.members.length<2)throw Error('这次会面已经结束')
 const {title,idea,code,learn}=m
 const errata=s.protocol>=6?s.errata?.filter(e=>e.writer===m.writer).map(({writer,...row})=>({...row})):null
 return {method:{title,idea,code,learn},notes:job.notes,returns:job.returns,...(errata?.length?{errata}:{})}
}
// Hold just the opt-in conversation and the authoring program while
// an external request is in flight. The token never leaves this process,
// goes to the model, or appears in a save. It may be consumed only once.
const envelope=new WeakMap()
export function dispatchStudy(w,job,world){
 const question=publicStudy(w,job)
 const s=w.river.agency
 const ticket={question,t:w.t,n:job.n}
 envelope.set(ticket,{world,seed:w.seed,root:s.books[1].key,t:w.t,
  job:structuredClone(job),draft:{...program(question.method),id:job.v,depth:s.books[job.v].depth},
  ...(s.protocol>=7&&question.errata?{issues:structuredClone(question.errata)}:{})})
 return ticket
}
export function deliverStudy(w,ticket,world,out,model){
 const post=envelope.get(ticket),s=w.river?.agency
 envelope.delete(ticket)
 if(!post||!s||s.frozen||world!==post.world||post.seed!==w.seed||s.books[1]?.key!==post.root||
  w.t<post.t||s.meet<post.job.n||s.postcards?.some(r=>r.n===post.job.n))
  throw Error('回信不属于当前世界或已经送达。')
 const job=post.job
 const i=s.queue.findIndex(q=>q.n===job.n&&q.key===job.key&&q.t===job.t)
 if(i!==-1)s.queue.splice(i,1)
 s.nextExternal=w.t+24
 s.counts.answers++
 let report
 try{report=distribute(w,job,out,'共研',model,post)}
 catch(e){report=invalid(w,job,'共研',e)}
 const m=report.id&&s.books[report.id]
 if(m&&post.issues&&s.errata){
  // Consume only diagnostics this answer actually saw. A new problem on the
  // same writer while the reply was in flight is still worth asking about.
  for(const e of post.issues){
   const old=s.errata.find(r=>r.writer===post.draft.writer&&r.from===e.from&&r.reason===e.reason&&r.name===e.name)
   if(old)old.count-=e.count
  }
  s.errata=s.errata.filter(e=>e.count>0)
 }
 const row={t:w.t,n:job.n,p:job.p,meeting:job.t,sent:post.t,group:job.members.length,
  here:contacts(w,job,true).length,model,...report,
  ...(m?{learn:!!m.learnChanged,judge:!!m.decisionChanged,title:m.title}:{})}
 s.lastAnswer=row
 const letters=s.postcards??=[]
 letters.unshift(row)
 if(letters.length>10)letters.length=10
 return report
}
export function finishCircle(w,origin,out,model){
 const s=w.river?.agency
 const job=s?.queue.find(q=>q.n===origin.n&&q.key===origin.key&&q.t===origin.t)
 if(!job)return {result:'研究已结束'}
 s.queue.splice(s.queue.indexOf(job),1)
 s.nextExternal=w.t+24
 s.counts.answers++
 let report
 try{report=distribute(w,job,out,'共研',model)}
 catch(e){report=invalid(w,job,'共研',e)}
 s.lastAnswer={t:w.t,n:job.n,model,...report}
 return report
}
