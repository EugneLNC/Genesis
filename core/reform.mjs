// One separate, public constitution per settlement. The assembly can request
// another ballot or reprioritise an offer. Only normal pledges, elections,
// orders, movement, withdrawals and signed returns change the physical world.
import {dist} from './web/land.js'
import {log} from './rules.mjs'

const inhabitant=(w,id)=>w.people[id-1]?.id===id?w.people[id-1]:w.people.find(a=>a?.id===id)
const active=w=>w.river?.schema>=35&&w.river.play!=='sandbox'&&!w.fixedRoutines
const armed=k=>k==='出征'||k==='袭仓'
const aid=k=>k==='赈济'||k==='议约'
const treaty=k=>k==='议约'||k==='结盟'
const visit=k=>aid(k)||treaty(k)
const reviewable=k=>aid(k)||armed(k)||treaty(k)
const record=(list,item,n=24)=>{list.push(item);if(list.length>n)list.shift();return item}
const home=(w,g)=>{
 const b=w.build[g.p]
 return b?.kind==='store'&&b.clan===g.id&&!w.river.control?.[g.p]?.captured?b:null
}
const book=g=>g.assembly??={seq:0,v:0,open:[],cases:[],edits:[],stays:[],delayed:0,changed:0,renewed:0,read:0}
const control=(w,g)=>{
 const test=w.river.agendaControl
 return test&&(!test.g||test.g===g.id)&&(!test.until||w.t<=test.until)?test.mode:''
}
function households(w,g){
 let count=0,hungry=0,want=0
 for(const id of g.members){
  const a=inhabitant(w,id)
  if(!a||a.tribe!==g.id||a.dead||a.duty||dist(g.p,a.p)>6)continue
  count++
  if(!a.bag&&a.food<43)want++
  if(!a.bag&&a.food<22)hungry++
 }
 return {count,hungry,want}
}
const keys=['clerk','busy','repeat','lean','warn','dissent','stale','far','armed','treaty']
const yes=['守仓人兼任使者','守仓人不在场','上次同议落空','粮不足额','有人缺粮','有人反对','旧消息','路远','动武','商议盟约']
const no=['另有使者','守仓人未缺席','无同议落空','粮已足额','未见缺粮','无人反对','消息较新','路近','不动武','未议盟约']
const bits=x=>keys.reduce((n,k,i)=>n+((x[k]?1:0)<<i),0)
const last=(s,o)=>s?.cases.findLast(x=>x.to===o.t.id&&x.kind===o.kind&&x.actual===o.kind&&x.heard!=null)
function absent(w,g){
 if(!g.statute)return false
 const a=inhabitant(w,g.statute.officer)
 return !!(!a||a.dead||a.duty||a.guide||a.tribe!==g.id||dist(g.p,a.p)>8)
}
function docket(w,g,b,o,ballot,h){
 const stock=b.stock,reserve=g.statute?.reserve||0,yes=ballot.yes.length,no=ballot.no.length
 const age=w.t-(g.known[o.t.id]?.t??w.t),km=dist(g.p,o.p)
 const prior=last(g.assembly,o)
 const i=bits({clerk:ballot.a.id===g.statute?.officer,busy:absent(w,g),repeat:prior?.result==='空返',
  lean:stock<g.need,warn:h.want>0,dissent:no>0,stale:age>48,far:km>16,armed:armed(o.kind),treaty:treaty(o.kind)})
 return {at:w.t,home:g.p,kind:o.kind,to:o.t.id,p:o.p,yes,no,i,age,km,stock,reserve,need:g.need,
   lead:ballot.a.id,clerk:g.statute?.officer||0,prior:prior?.unit,
   people:h.count,want:h.want,hungry:h.hungry}
}

// A procedure is learned from multiple signed records, never a calendar
// upgrade. Each charge has its own standard of evidence. A failed delegated
// remedy is a counterexample to that procedure, not a third failure of the
// former leader. A successful remedy cannot erase the original grievances.
const hearings=['分印','复信','留守','待访']
const burdens=x=>x.empty>=1||x.needHours>=6&&x.now>0
function finding(x,mode){
 if(x.result==='未报'||x.kind!==x.actual)return
 if(mode==='分印'){
  if(!aid(x.kind))return
  if(x.separated)return x.denied?'反例':undefined
  if(x.denied)return '失利'
  if(x.result!=='停发')return '照旧可行'
 }else if(mode==='复信'||mode==='待访'){
  // Only a trial actually resumed on stale testimony tests the retry rule.
  if(!visit(x.kind)||mode==='待访'&&!x.reopened)return
  if(x.result==='空返'&&(treaty(x.kind)||x.noHost))return '失利'
  if(x.result==='履约')return '照旧可行'
 }else if((armed(x.kind)||aid(x.kind))&&x.watch===12&&x.result!=='停发'){
  if(burdens(x))return '失利'
  if(x.result==='履约')return '照旧可行'
 }
}
const matches=(rule,i)=>(rule.mask&i)===rule.value
const columns=mask=>keys.flatMap((_,i)=>mask&1<<i?[i]:[])
function describe(rule,js=false){
 return columns(rule.mask).map(i=>js?((rule.value&1<<i)?'':'!')+'x.'+keys[i]:(rule.value&1<<i?yes:no)[i]).join(js?' && ':'且')||(js?'true':'每次')
}
const masks=Array.from({length:1024},(_,m)=>m).filter(m=>columns(m).length<=3)
 .sort((a,b)=>columns(a).length-columns(b).length||a-b)
const summary=x=>({unit:x.unit,t:x.at,heard:x.heard,kind:x.kind,to:x.to,p:x.p,lead:x.lead,i:x.i,
 result:x.result,why:x.why,needHours:x.needHours,empty:x.empty,hearing:x.hearing,by:x.by,signed:x.signed,actual:x.actual,reopened:x.reopened,noHost:x.noHost})
// Search the shortest separating conjunction with most supporting failures.
// If cases are observationally identical the safer result is to abstain.
// Asking for evidence is free of authority. Subsequent hearings may still
// confirm that the initial proposal should pass unchanged.
function infer(rows,mode){
 const failed=[],counter=[]
 for(const x of rows){
  const verdict=finding(x,mode)
  if(verdict==='失利')failed.push(x)
  else if(verdict)counter.push(x)
 }
 if(failed.length<2)return
 let best
 for(const mask of masks){
  const seen=new Set()
  for(const x of failed){
   const value=x.i&mask
   if(seen.has(value))continue
   seen.add(value)
   if(counter.some(y=>(y.i&mask)===value))continue
   const basis=failed.filter(y=>(y.i&mask)===value)
   if(basis.length<2||best&&basis.length<=best.n)continue
   best={mode,mask,value,n:basis.length,basis:basis.slice(-3).map(summary),avoids:counter.slice(-3).map(summary)}
   if(basis.length===failed.length)return best
  }
 }
 return best
}
function body(rules){
 return 'x => ['+rules.map(r=>'\n  ('+describe(r,true)+') ? "'+r.mode+'" : null').join(',')+'\n].filter(Boolean)'
}
export function readAgenda(edition,i){
 return (edition?.rules||[]).filter(r=>matches(r,i)).map(r=>r.mode)
}
const base={v:0,rules:[],code:'x => []'}
// Learn the hearing order as well as each hearing's conditions. Two
// earlier remedies must have reached the warehouse yet missed the next
// objective. A new order is admissible only over intersecting contexts,
// with the very same counterexamples checked by infer().
function precedence(rules,rows){
 const seal=rules.find(x=>x.mode==='分印')
 const lifted=[]
 for(const rule of rules){
  if(rule.mode==='待访'){
   lifted.push({mode:rule.mode,units:rule.basis.map(x=>x.unit),reason:'等过仍然空返，重派前先问有没有新见闻'})
  }else if(seal&&rule!==seal){
   const counter=rows.filter(x=>x.separated&&x.result!=='停发'&&finding(x,rule.mode)==='失利'
    &&matches(rule,x.i)&&matches(seal,x.i))
   if(counter.length>=2)lifted.push({mode:rule.mode,units:counter.slice(-3).map(x=>x.unit),
    reason:rule.mode==='复信'?'换人后仍然空返，先听对岸的新消息':'换人后乡亲仍缺粮，先听留守户'})
  }
 }
 const ahead=lifted.map(x=>x.mode)
 return {lifted,order:[...rules.filter(x=>x.mode==='待访'),...rules.filter(x=>x.mode!=='待访'&&ahead.includes(x.mode)),
  ...rules.filter(x=>!ahead.includes(x.mode))]}
}
function write(w,g,x){
 const s=g.assembly
 if(control(w,g)==='freeze')return
 const before=s.edits.at(-1)||base
 const draft=[]
 for(const mode of hearings){
  const prior=before.rules.find(c=>c.mode===mode)
  const next=finding(x,mode)?infer(s.cases,mode):prior
  // A rolling file may lose the initial examples. Never repeal a clause
  // solely because an old receipt fell out of the file.
  if(next)draft.push(next)
  else if(prior&&(!finding(x,mode)||finding(x,mode)==='失利'||!matches(prior,x.i)))draft.push(prior)
 }
 const {lifted,order:rules}=precedence(draft,s.cases)
 const code=body(rules)
 if(!rules.length&&!before.rules.length||before.code===code)return
 let changed=0
 for(let i=0;i<1024;i++)if(readAgenda(before,i).join()!==readAgenda({rules},i).join())changed++
 if(!changed)return
 const why=[]
 for(const k of hearings){
  const a=before.rules.find(q=>q.mode===k),b=rules.find(q=>q.mode===k)
  if(a?.mask===b?.mask&&a?.value===b?.value)continue
  if(b)b.when=describe(b)
  why.push(b?k+' · '+b.when:'撤下'+k)
 }
 for(const r of rules)r.when??=describe(r)
 if(!why.length)why.push('先问'+rules[0].mode+'，再问'+rules.slice(1).map(x=>x.mode).join('、'))
 const entry=record(s.edits,{v:++s.v,parent:before.v,t:w.t,rules,code,before:before.code,changed,lifted,reason:why.join('，'),
  trigger:summary(x),basis:s.cases.length},6)
 log(w,g.name+'从本村的委托中改写议程。'+entry.reason,0,'constitution',g.p)
}
function note(w,g,first,ballot,o,mode,why){
 const s=g.assembly
 return record(s.stays,{t:w.t,v:s.v,kind:first.kind,home:g.p,to:first.t.id,p:first.p,lead:ballot.a.id,
  instead:o?.kind,other:o?.t.id,here:o?.p,mode,why,result:'尚未成行'},12)
}
function unchanged(w,g,o,prior){
 // No remote poll. Only a more recent successful visit to this settlement
 // or fresh testimony brought home can reopen the question early.
 if(!prior||prior.result!=='空返'||w.t-prior.heard>84)return false
 if(g.assembly.cases.some(x=>x.to===o.t.id&&x.actual!=='探路'&&x.result==='履约'&&x.heard>prior.heard))return false
 const report=g.known[o.t.id]
 return !report||report.t<=prior.heard
}
const previousDelay=(s,o,t)=>s.stays.findLast(a=>!a.instead&&a.kind===o.kind&&a.to===o.t.id&&t-a.t<=18)
function examine(w,g,o,facts,ballot,h,renew,secondary=false){
 const s=g.assembly
 const edition=s?.edits.at(-1)
 if(!edition||control(w,g)==='none')return
 const hearings=readAgenda(edition,facts.i)
 for(const mode of hearings){
  if(mode==='留守'&&(armed(o.kind)||aid(o.kind))){
   s.read++
   if(h.hungry||h.want>=2&&facts.stock<=facts.need)
    return {mode,why:'仓边有 '+h.want+' 位乡亲缺口粮，先听留守户'}
  }
  if(mode==='分印'&&aid(o.kind)&&g.statute){
   s.read++
   if(absent(w,g))return {mode,why:'掌仓人不在，眼下无人能批粮'}
   if(ballot.a.id!==g.statute.officer)continue
   const elected=renew?.(new Set(ballot.yes.map(a=>a.id)))
   if(elected&&elected.a.id!==g.statute.officer&&elected.yes.length>=elected.no.length&&elected.yes.length)
    return {mode,why:'守仓人要出使，请在场居民另推使者',elected}
   return {mode,why:'守仓人要出使，另推人选未获支持'}
  }
  if((mode==='复信'||mode==='待访')&&visit(o.kind)){
   s.read++
   const prior=last(s,o)
   if(unchanged(w,g,o,prior)){
    const held=previousDelay(s,o,w.t)
    if(!secondary&&mode==='复信'&&held?.mode==='复信'){
     // Permit one real retry without silently bypassing any other charge.
     // This trial remains open until a courier physically returns.
     facts.reopened=held.t
     continue
    }
    return {mode,why:'第 '+prior.heard+' 时使者空返，之后没有新消息'}
   }
  }
 }
}

export function reviewAgenda(w,g,ballot,ranked,renew){
 const o=ranked[0]
 if(!o||!active(w)||!reviewable(o.kind))return o
 const b=home(w,g)
 if(!b)return o
 const h=households(w,g),facts=docket(w,g,b,o,ballot,h)
 const question=examine(w,g,o,facts,ballot,h,renew)
 const offered=ranked.map(v=>v.kind)
 o.review={facts,offered}
 if(!question)return o
 const s=g.assembly,{elected,mode,why}=question
 let act
 if(elected){
  act=note(w,g,o,ballot,o,mode,why)
  o.delegate=elected
  act.elected=elected.a.id;act.yes=elected.yes.length;act.no=elected.no.length
  s.renewed++
  o.review.act=act
 }else{
  // Hearing a petition is not a mandate to escalate to a war.
  // Test an alternative against its own agenda before putting it forward.
  const second=ranked.slice(1).find(q=>{
   if(q.kind===o.kind&&q.t.id===o.t.id||armed(q.kind))return false
   if(!reviewable(q.kind))return true
   return !examine(w,g,q,docket(w,g,b,q,ballot,h),ballot,h,null,true)
  })
  if(second){
   act=note(w,g,o,ballot,second,mode,why)
   second.review={facts:docket(w,g,b,second,ballot,h),offered,act}
   s.changed++
  }else{
   const prior=previousDelay(s,o,w.t)
   if(prior&&mode!=='待访'&&prior.mode===mode)return o
   act=note(w,g,o,ballot,null,mode,why)
   act.result='暂缓'
   s.delayed++;g.next=w.t+12
  }
 }
 act.i=facts.i;act.clerk=facts.clerk
 const effect=elected?'改由'+elected.a.name+'出使':act.instead?'先议'+act.instead:'暂缓十二小时'
 log(w,g.name+'复核'+o.kind+'。'+why+'，'+effect+'。',ballot.a.id,'constitution',g.p)
 return elected?o:ranked.find(q=>q.review?.act===act)
}
export function registerResolution(w,g,pick,m){
 if(!active(w)||!pick.review||!m||m.from!==g.id||m.home!==g.p||m.since!==w.t)return
 const s=book(g),{facts,offered,act}=pick.review
 if(s.open.some(x=>x.unit===m.id)||s.cases.some(x=>x.unit===m.id))return
 if(act){act.unit=m.id;act.result='待报';act.kindSent=m.kind}
 if(m.kind!==pick.kind&&!act)return
 s.open.push({...facts,noCase:++s.seq,unit:m.id,other:offered.slice(1,5),v:s.v,watch:0,empty:0,needHours:0,headHours:0,
  actual:m.kind,by:m.lead,life:m.life,...(act?{hearing:act.mode,separated:!!act.elected}:{})})
}
export function reportResolution(w,g,m,withdrawal,denied=false){
 if(!active(w)||!g?.assembly||m.from!==g.id||m.home!==g.p||!home(w,g))return
 const x=g.assembly.open.find(x=>x.unit===m.id&&x.at===m.since&&x.to===m.to&&x.home===m.home&&x.actual===m.kind)
 const bearer=inhabitant(w,m.lead)
 if(!x||x.heard!=null||m.lead!==x.by||x.life!=null&&x.life!==m.life||
   !bearer||bearer.id!==m.lead||bearer.dead||bearer.life!==m.life||bearer.tribe!==g.id||bearer.p!==g.p)return
 if(withdrawal?m.stage!=='集结':m.stage!=='回程'||m.arrivedHome!==w.t)return
 x.heard=w.t
 x.result=withdrawal?'停发':m.success?'履约':'空返'
 if(withdrawal){x.why=withdrawal;x.denied=!!denied}
 else{
  x.cargo=m.cargo?.stock||0;x.why=m.lastReport
  if(m.noHost)x.noHost=true
  const ack=m.acknowledged
  if(m.success&&aid(m.kind)&&ack?.to===m.to&&ack.t>=m.since&&ack.t<=w.t&&ack.qty>0)
   x.signed={t:ack.t,to:ack.to,qty:ack.qty}
 }
 const act=g.assembly.stays.find(e=>e.unit===x.unit&&e.t===x.at)
 if(act){act.result=x.result;act.end=w.t;act.signed=x.signed}
}
export function hearResidents(w,g){
 const s=g.assembly
 if(!active(w)||!s?.open.length||s.lastHear===w.t)return
 s.lastHear=w.t
 const b=home(w,g)
 let h
 for(let j=0;j<s.open.length;){
  const x=s.open[j]
  if(x.at>=w.t){j++;continue}
  if(b&&x.home===g.p&&w.t-x.at<=12){
   h??=households(w,g)
   x.watch++;x.empty+=h.hungry;x.needHours+=h.want;x.headHours+=h.count
   x.after=b.stock;x.now=h.want
  }
  if(w.t-x.at<12||!x.heard&&w.t-x.at<=120){j++;continue}
  s.open.splice(j,1)
  if(!x.heard)x.result='未报'
  x.t=w.t
  record(s.cases,x)
  if(x.result==='未报'){
   const act=s.stays.find(e=>e.unit===x.unit&&e.t===x.at)
   if(act){act.result=x.result;act.end=x.t}
  }
  if(x.kind===x.actual)write(w,g,x)
 }
}
// Replay both procedures on a *later* proposal the village really saw.
// Re-run the questions only: the old procedure's physical outcome is unknown.
// For a stay/alternative compare the original issue, not the substituted one.
function subsequent(s,edition){
 const old=edition.parent===0?base:s.edits.find(e=>e.v===edition.parent)
 if(!old)return
 const known=s.stays.filter(a=>a.v===edition.v&&Number.isInteger(a.i))
 const regular=s.cases.concat(s.open).filter(x=>x.v===edition.v&&x.kind===x.actual&&!x.hearing)
 const candidates=known.concat(regular).sort((a,b)=>(b.at??b.t)-(a.at??a.t))
 let latest
 for(const x of candidates){
  const ask=v=>readAgenda(v,x.i).filter(k=>k==='分印'?aid(x.kind)&&x.clerk:
   k==='留守'?aid(x.kind)||armed(x.kind):visit(x.kind))
  const before=ask(old),after=ask(edition)
  const scene={t:x.at??x.t,kind:x.kind,to:x.to,by:x.elected||x.by,mode:x.mode,
   before,after,result:x.result||'待报',unit:x.unit,qty:x.signed?.qty,hearing:x.kindSent}
  if(before.join()!==after.join())return scene
  latest??=scene
 }
 return latest
}
export function viewReform(w){
 if(!active(w))return
 return Object.values(w.civic?.groups||{}).filter(g=>g.assembly&&!g.extinct).map(g=>{
  const {v,seq,edits,stays,changed,delayed,renewed,read,cases}=g.assembly
  return {g:g.id,name:g.name,p:g.p,v,seq,changed,delayed,renewed,read,
   control:control(w,g),edits:edits.slice(-3).map(e=>({...e,next:subsequent(g.assembly,e)})),
   stays:stays.slice(-4),cases:cases.slice(-4).map(summary)}
 }).sort((x,y)=>(y.stays.at(-1)?.t||0)-(x.stays.at(-1)?.t||0)||y.v-x.v).slice(0,10)
}
