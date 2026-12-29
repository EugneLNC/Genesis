// v77. Compare witnessed counters, never the current contents of a remote warehouse.
// A permission to try a different loading point is neither a reservation nor cargo.
import {dist as distance} from './web/land.js'
const inScope=w=>w.river?.schema>=77&&w.river.play!=='sandbox'&&!w.fixedRoutines
const keep=(a,x,n)=>{a.push(x);if(a.length>n)a.shift();return x}
const desk=g=>g.terminals??={visits:[],letters:[],cases:[],rules:[],versions:[],moves:[],revision:0}
const round=n=>Math.round(n*1000)/1000
const tuple=s=>({stock:s.stock||0,wood:s.wood||0,stone:s.stone||0})
const paid=o=>o?.terms?.flags&&['换粮','易物'].includes(o.kind)&&o.payment&&o.want&&!o.terms.promise&&!o.terms.forward&&!o.terms.routed&&
 !o.terms.flags.urgent&&!o.terms.contact&&o.terms.lot>0
const has=(a,b)=>a.to===b.to&&a.p===b.p&&a.want===b.want&&a.payment===b.payment&&a.home===b.home
const slot=(w,g,p)=>w.build[p]?.kind==='store'&&w.build[p].clan===g.id&&!w.river.control?.[p]?.captured
const clock=(w,h)=>h&&h.t<=h.heard&&h.heard<=w.t&&w.t-h.t<=144
const unchanged='照原议'
const frozen=new WeakSet()
export function freezeTerminals(w,fixed=true){if(fixed)frozen.add(w);else frozen.delete(w)}
// The two gallery branches share all other routines. The hold belongs to
// the running comparison only. It is never saved into a playable world.
const heldClerk=new WeakSet()
export function freezeClerkFeedback(w,hold=true){if(hold)heldClerk.add(w);else heldClerk.delete(w)}
function readRule(r,x){
 return r.action==='另仓装车'?r.home===x.home&&r.payment===x.payment&&x.tight:has(r,x)
}
export const terminalDecision=(rules,x)=>rules.find(r=>r.until>=x.t&&readRule(r,x))?.action||unchanged
export function terminalCode(rules){
 return 'x => '+rules.map(r=>{
  const fields=r.action==='另仓装车'?['home','payment']:['home','to','p','want','payment']
  const tests=fields.map(k=>'x.'+k+' === '+JSON.stringify(r[k])).join(' && ')
  return tests+(r.action==='另仓装车'?' && x.tight':'')+' && x.t <= '+r.until+' ? '+JSON.stringify(r.action)+' : '
 }).join('')+JSON.stringify(unchanged)
}
export function terminalRules(cases,t){
 const rules=[]
 for(let i=cases.length-1;i>=0&&rules.length<6;i--){
  const q=cases[i]
  if(!q.fault||q.t>t||t-q.t>192)continue
  const branch=q.fault==='仓前落空'
  const action=branch?'另仓装车':'另找柜台'
  const later=cases.slice(i+1).filter(x=>x.t<=t)
  // A new profitable sale at the same address can overturn an old refusal.
  // A healthy dispatch from a previously depleted depot can overturn a detour.
  if(later.some(x=>branch?x.home===q.home&&x.payment===q.payment&&x.tight&&
    x.load===q.home&&x.sent>0&&x.net>=0:has(q,x)&&x.got>0&&x.net>=0))continue
  const r={home:q.home,payment:q.payment,to:q.to,p:q.p,want:q.want,action,
   fault:q.fault,proof:q.m,t:q.t,until:q.t+192}
  if(!rules.some(x=>x.action===action&&(branch?x.payment===r.payment&&x.home===r.home:has(x,r))))rules.push(r)
 }
 return rules
}
function learn(w,g,q){
 const s=desk(g)
 if(s.cases.some(v=>v.m===q.m&&v.fault===q.fault&&v.t===q.t))return
 keep(s.cases,q,24)
 const candidate=terminalRules(s.cases,w.t),before=terminalCode(s.rules),after=terminalCode(candidate)
 s.rules=candidate
 if(before!==after)keep(s.versions,{v:++s.revision,t:w.t,m:q.m,before,after,why:q.fault||'原仓再次兑现，撤回旧判断'},8)
}

// A resident must carry their own observation back to the town. Only the
// inventory they saw is quoted, even if the storage building has since fallen.
export function seeDepot(w,g,a,p){
 if(!inScope(w)||!a||a.dead||a.tribe!==g.id||a.duty||a.guide||g.p===p||
    distance(a.p,p)>2||!slot(w,g,p))return
 const b=w.build[p]
 if(!Number.isInteger(b.counterSerial))return
 a.sawBin={id:a.id,name:a.name,life:a.life,t:w.t,p,tribe:g.id,home:g.p,at:a.p,serial:b.counterSerial,...tuple(b)}
}
export function bringDepot(w,g,a){
 const x=a.sawBin
 if(!x||!inScope(w))return
 if(a.dead||a.tribe!==x.tribe||g.id!==x.tribe||a.life!==x.life||x.home!==g.p||w.t-x.t>48){
  delete a.sawBin;return
 }
 if(x.t>=w.t||distance(a.p,g.p)>5||distance(a.p,g.p)>=distance(x.at,g.p)||a.duty||a.guide)return
 delete a.sawBin
 const records=desk(g).visits
 if(records.some(v=>v.p===x.p&&v.t>=x.t))return
 const j=records.findIndex(v=>v.p===x.p)
 if(j>=0)records.splice(j,1)
 keep(records,{...x,heard:w.t,where:a.p},12)
}
export function counterStamp(w,tag,p){
 if(inScope(w)&&tag&&Number.isInteger(p)){
  tag.p=p
  if(Number.isInteger(w.build[p]?.counterSerial))tag.serial=w.build[p].counterSerial
 }
 return tag
}
export const rally=m=>m?.terms?.depot?.p??m.home
export function branchDepot(w,g,m){
 const branch=m.terms?.depot
 const a=w.people?.[m.lead-1]
 if(!inScope(w)||!g||!branch||!paid(m)||m.from!==g.id||m.home!==g.p||branch.p===m.home||
    !a||a.dead||a.life!==m.life||a.tribe!==g.id||a.duty!==m.id||a.p!==branch.p||m.stage!=='集结'||
    !slot(w,g,m.home)||!slot(w,g,branch.p)||!Number.isInteger(branch.serial))return null
 const b=w.build[branch.p]
 return b.counterSerial===branch.serial?b:null
}
function allLetters(w,g,id){
 const s=g.terminals
 const sheets=(s?.letters||[]).filter(v=>v.id===id&&clock(w,v))
 const fresh=g.tradeBook?.exchange?.quotes?.[id]
 if(clock(w,fresh)&&fresh.id===id)sheets.push(fresh)
 const bins=new Map()
 for(const v of sheets)if(v.t>(bins.get(v.p)?.t??-1))bins.set(v.p,v)
 return [...bins.values()]
}
function letter(w,g,m){
 const h=m.terms,q=h.visited,n=h.notice
 if(!q||!n||q.id!==m.to||n.id!==m.to||q.p!==m.p||n.p!==m.p||n.m!==m.id||q.t!==n.t||q.t>w.t||w.t-q.t>144)return
 const rows=desk(g).letters
 const pos=rows.findIndex(v=>v.p===m.p&&v.id===m.to)
 if(pos>=0&&rows[pos].t>=q.t)return
 if(pos>=0)rows.splice(pos,1)
 keep(rows,{t:q.t,heard:w.t,m:m.id,id:m.to,p:m.p,serial:q.serial,spare:tuple(q.spare),price:tuple(q.price),by:m.lead},20)
}
function feedback(g,m,out){
 const s=g.terminals?.moves.findLast(x=>x.m===m.id)
 if(s)s.result=out
}
export function returnedCart(w,g,m,row){
 if(inScope(w)&&g?.p===m.home)officeReceipt(w,g,m,row)
 if(inScope(w)&&m.terms?.switched)row.depot={load:rally(m),...m.terms.switched}
 if(!inScope(w)||!m.terms||!g||g.p!==m.home||m.arrivedHome!==w.t||!m.terms.sent)return
 const h=m.terms
 letter(w,g,m)
 if(h.routed||h.forward||!h.flags)return
 const paid=h.barter?.paid??h.unloaded??0
 const spoil=m.shipwreck?.goods||{}
 const risk=(spoil[m.payment]||0)*h.cost
 const fare=round((h.hours||0)*.0125+Math.max(0,row.rations||0)*(h.checked?.grain??1))
 const net=round(row.got*h.value-paid*h.cost-risk-fare)
 const evidenced=h.notice?.p===m.p&&h.notice.m===m.id&&h.notice.id===m.to
 const fault=m.shipwreck?'渡口失货':!evidenced?'':h.promiseState==='失约'?'失约':
  !row.got&&row.returned===h.sent?'退货':row.got&&net<0?'亏本':''
 const q={home:g.p,m:m.id,p:m.p,to:m.to,t:w.t,payment:m.payment,want:m.want,
  load:rally(m),sent:h.sent,paid,got:row.got,returned:row.returned,fee:fare,net,fault,
  tight:h.flags.last,hours:row.hours,via:h.travel?.via,queue:row.wait,cross:h.travel?.cross,food:row.rations}
 feedback(g,m,q)
 if(fault||row.got)learn(w,g,q)
}
function price(w,g,o,card,lead,source){
 const h=o.terms,n=h.lot
 const site=source?.p??g.p,p=card.p,k=o.payment,j=o.want
 if(!(card?.spare?.[j]>=0))return
 const rate=card.price?.[k]/card.price?.[j]
 if(!Number.isFinite(rate)||rate<=0)return
 const got=Math.max(0,Math.min(card.spare[j],n+1,Math.floor(rate*n+.35)))
 const prior=g.terminals.cases.filter(c=>c.home===g.p&&c.to===o.t.id&&c.p===p&&
  c.t<=w.t&&w.t-c.t<=336&&c.load===site&&c.hours>0).slice(-3)
 const time=distance(lead.p,site)+distance(site,p)+distance(p,g.p)
 const elapsed=prior.map(v=>v.hours).sort((a,b)=>a-b)
 const hours=Math.max(time*(h.hand?1:2),elapsed[Math.floor(elapsed.length/2)]||0)
 const extra=prior.length?prior.reduce((n,x)=>n+Math.max(0,x.fee-.0125*x.hours),0)/prior.length:0
 const fee=round(hours*.0125+extra)
 const net=round(got*h.value-n*(source?.cost??h.cost)-fee)
 if(!Number.isFinite(net))return
 return {p,site,got,n,fee,hours,net,at:card.t,heard:card.heard,proof:card.m||card.proof||0,channel:card.channel||'回报',
  route:prior.map(x=>x.m),via:prior.at(-1)?.via,clear:prior.some(x=>x.got&&x.cross===0)}
}
function localBase(g,o,t){
 return {home:g.p,to:o.t.id,p:o.p,payment:o.payment,want:o.want,t,tight:o.terms.flags.last}
}
function available(w,g,b,payment){
 const floor=payment==='stock'?Math.max(g.need,g.statute?.reserve||0):1
 return Math.max(0,b[payment]-floor)
}
const ordinal=(w,g,x)=>g.terminals.rules.find(r=>r.until>=w.t&&readRule(r,x))
const routeAvailable=(w,g,p)=>!w.civic.parties.some(m=>!m.done&&m.from===g.id&&m.stage==='集结'&&rally(m)===p)
function branchQuote(w,g,o,lead,card,rate){
 const h=o.terms,k=o.payment,alternatives=g.terminals?.visits||[]
 let best
 for(const x of alternatives){
  if(x.home!==g.p||x.tribe!==g.id||x.t>=x.heard||x.heard>w.t||w.t-x.t>48||x.p===g.p||
     available(w,g,x,k)<h.lot||distance(lead.p,x.p)>16||!routeAvailable(w,g,x.p))continue
  const estimate=rate(w,g,x)
  if(!estimate||estimate.free[k]<h.lot)continue
  const cost=estimate.price[k],v=price(w,g,o,card,lead,{p:x.p,cost})
  if(!v||v.net<=0||v.got<Math.max(1,Math.ceil(h.lot*cost/h.value*.76)))continue
  if(!best||v.net>best.projection.net)best={p:x.p,serial:x.serial,seen:x.t,heard:x.heard,where:x.where,
   id:x.id,name:x.name,life:x.life,proof:x[k],cost,grain:estimate.price.stock,projection:v}
 }
 return best
}
// Attach a real option to a motion before the council chooses its agenda.
// It cannot change the polity, commodity pair, crew, slot, legal minimum
// or accepted promise. The receiving address remains the original town.
export function prepareRoute(w,g,a,o,quote){
 if(!inScope(w)||!g.terminals||!paid(o)||!a||!o.t||o.r?.war||o.r?.hate>=35||
    o.terms.sent||o.terms.depot||o.terms.switched||o.terms.covenant||o.terms.lot>2||
    o.terms.used?.some(x=>x.act==='留仓')||o.t.id===g.id||frozen.has(w))return
 if(!g.terminals.rules.length&&!o.terms.flags.last)return
 const base=localBase(g,o,w.t),cards=allLetters(w,g,base.to),h=o.terms
 const card=cards.find(x=>x.p===base.p)
 const prior=card&&price(w,g,o,card,a)
 const rule=ordinal(w,g,base)
 if(rule?.action==='另找柜台'){
  let best
  for(const v of cards){
   if(v.p===base.p||!v.m||!Number.isInteger(v.serial)||v.p===g.p||v.t<rule.t-96)continue
   const alt=price(w,g,o,v,a)
   // Do not claim a different counter avoids a dangerous crossing without
   // having seen a completed journey that required no crossing.
   if(!alt||rule.fault==='渡口失货'&&!alt.clear||alt.net<=Math.max(0,prior?.net??0,best?.next.net??0)||
    alt.got<Math.max(1,Math.ceil(h.lot*h.cost/h.value*.76)))continue
   best={v,next:alt}
  }
  if(best){
   const {v,next}=best
   h.switched={action:rule.action,proof:rule.proof,proofTime:rule.t,why:rule.fault,t:w.t,v:g.terminals.revision,
    previous:prior??{p:o.p},next}
   o.score+=.35*(distance(base.home,base.p)-distance(base.home,v.p))
   o.p=v.p
   h.counterSerial=v.serial
   h.bulletin={m:v.m,t:v.t,n:v.spare[o.want]};h.reported=v.spare[o.want];h.age=w.t-v.t
   Object.assign(h.flags,{thin:h.reported<=1,stale:h.age>30,far:distance(g.p,v.p)>=16})
   delete h.purchase
   delete h.reconsider
   o.reason+='。#'+rule.proof+' '+rule.fault+'，带上 #'+v.m+' 的价单，改去同乡另一座仓'
   return
  }
 }
 if(!base.tight||!prior)return
 const source=branchQuote(w,g,o,a,card,quote)
 if(!source)return
 source.previous=prior
 if(rule?.action==='另仓装车'&&source.projection.net>prior.net){
  changeSource(w,g,o,source,rule)
 }else{
  h.backup=source
  o.reason+='。若主仓余料用尽，准按 #'+source.id+' 带回的账目，改去分仓问价'
 }
}
function changeSource(w,g,o,source,rule){
 const h=o.terms
 h.depot=source
 delete h.backup
 delete h.declined
 h.switched={action:'另仓装车',t:w.t,v:g.terminals.revision,proof:rule.proof,proofTime:rule.t,why:rule.fault,
  previous:source.previous,next:source.projection,seen:source.seen,heard:source.heard,
  by:source.id,witness:source.name,proofQty:source.proof}
 o.reason+='。#'+rule.proof+' 在主仓未领到货，改去分仓装车，仍送回原仓'
}
// Called only once for an accepted mission. If a proposal is voted down
// it must not look like a changed dispatch or acquire a warehouse slot.
export function signTerminal(w,g,m,no){
 if(inScope(w)&&g.terminals?.offices)nextClerk(w,g,m)
 const h=m?.terms
 if(!inScope(w)||!h?.switched||g.terminals.moves.some(x=>x.m===m.id))return
 keep(g.terminals.moves,{...h.switched,m:m.id,lead:m.lead,name:w.people[m.lead-1]?.name,p:m.p,payment:m.payment,want:m.want,load:rally(m),
  home:m.home,from:m.from,to:m.to,support:m.support.length,opposed:no},12)
}
// No progress is reset. Council authority ends at the original timeout.
// An absent steward is a refusal, not evidence the warehouse was empty.
export function retryElsewhere(w,g,m,a,b,quote){
 const h=m.terms
 if(!inScope(w)||!paid(m)||h.sent||h.depot||h.switched||!h.flags.last||!b||m.home!==g.p||
    a.p!==m.home||m.stage!=='集结'||b!==w.build[m.home]||quote(w,g,b).free[m.payment]>0||
    !slot(w,g,g.p)||h.used?.some(x=>x.act==='留仓'))return false
 const x={home:m.home,p:m.p,m:m.id,to:m.to,want:m.want,payment:m.payment,t:w.t,
  tight:true,load:m.home,at:b[m.payment],sent:0,fault:'仓前落空'}
 learn(w,g,x)
 const source=h.backup
 if(frozen.has(w)||!source||!routeAvailable(w,g,source.p)||w.t-source.seen>48||
    w.t-m.since+distance(a.p,source.p)>16||!m.support.length||quote(w,g,b).gap[m.want]<=0)return false
 const rule=ordinal(w,g,x)
 if(rule?.action!=='另仓装车')return false
 // Re-price waiting, the remaining walk and any light-load marching food
 // known after recruitment. No local or remote resource has been debited.
 const ahead=source.projection
 const hours=(h.hours||0)+m.ids.length*(distance(a.p,source.p)+distance(source.p,m.p)+distance(m.p,g.p))
 const fee=round(Math.max(ahead.fee,hours*.0125+(m.team?.orders?.includes('轻装')?m.ids.length*source.grain:0)))
 const net=round(ahead.net+ahead.fee-fee)
 if(!(net>0))return false
 source.projection={...ahead,hours:Math.max(ahead.hours,hours),fee,net}
 changeSource(w,g,m,source,rule)
 signTerminal(w,g,m,h.opposed)
 return true
}
// Use the local price only at service. A reported pile is never a debit.
export function confirmTerminal(w,g,m,q,qty){
 const h=m.terms
 if(!inScope(w)||!h.switched)return
 const x=desk(g).moves.findLast(x=>x.m===m.id)
 if(h.depot)h.cost=q.price[m.payment]
 if(x)x.confirmed={t:w.t,slot:rally(m),qty,cost:round(h.cost),arrived:h.start[m.payment],free:q.free[m.payment]}
}

// A cargo clerk cannot approve their own withdrawal. Never transfer their
// authority to the party. This reuses the existing civilian team school:
// '留守' removes the clerk from the volunteers, it grants no extra grain.
export function refuseOwnSignature(w,g,m,b,q,limit,reserve){
 const c=g.statute,officer=c?.officer
 if(!inScope(w)||limit!==0||m.payment!=='stock'||!officer||!c.cap||!m.team?.flags.office||
    m.team.role!=='商队'||!m.ids.includes(officer)||!paid(m)||q.free.stock<=reserve||
    m.stage!=='集结'||w.build[rally(m)]!==b||!slot(w,g,g.p)||!slot(w,g,rally(m)))return
 const a=w.people[officer-1]
 if(!a||a.dead||a.duty!==m.id||a.tribe!==g.id||distance(a.p,rally(m))>1)return
 m.terms.declined='余粮足够，但掌仓人'+a.name+'也在队中，不能给自己批粮'
 // A distant refusal without a witness at home cannot rewrite a local vote.
 if(distance(a.p,g.p)>8)return
 m.terms.clerk={m:m.id,t:w.t,home:m.home,at:rally(m),officer,name:a.name,stock:b.stock,kept:q.floor.stock,
  cap:c.cap,law:c.id,no:m.team.refused?.length||0,yes:m.support.length}
 if(!frozen.has(w)&&!heldClerk.has(w))m.team.failedOffice=officer
}
function officeReceipt(w,g,m,row){
 const evidence=m.terms?.clerk
 if(evidence){
  const ledger=desk(g),report=w.river.teams?.findLast(x=>x.id===m.id&&x.from===g.id)
  const v=w.river.versions?.[report?.revision],old=w.river.versions?.[m.team.version]
  const revised=!!(v?.steps?.includes('留守')&&!old?.steps?.includes('留守')&&report.failedOffice===evidence.officer)
  if(!ledger.offices?.some(x=>x.m===m.id))keep(ledger.offices??=[],{...evidence,
   previous:m.team.version||0,v:revised?v.id:0},6)
 }
 const x=g.terminals?.offices?.findLast(z=>z.next?.m===m.id)
 if(!x)return
 // The village only knows what was authorised at its own counter and
 // what the party actually brought back. A lost traveller reports nothing.
 const next=x.next
 if(m.arrivedHome===w.t)next.returned={t:w.t,got:row.got,back:row.returned,hours:row.hours}
 else if(!row.sent&&w.people[m.lead-1]?.p===g.p)next.refused=row.report
}
function nextClerk(w,g,m){
 const x=g.terminals.offices.findLast(z=>z.home===g.p&&z.t<w.t&&z.v&&!z.next)
 const id=m.team?.stayed
 if(!x||!id||m.ids.includes(id)||m.team.role!=='商队'||!m.team.orders.includes('留守')||
    g.statute?.officer!==id||!m.payment&&m.kind!=='探路')return
 const a=w.people[id-1]
 if(!a||a.dead||a.guide||a.duty||a.tribe!==g.id||distance(a.p,g.p)>8)return
 let v=w.river.versions?.[m.team.version]
 for(let i=0;i<24&&v&&v.id!==x.v;i++)v=w.river.versions[v.parent]
 if(!v||v.id!==x.v)return
 const detail={m:m.id,t:w.t,lead:m.lead,name:w.people[m.lead-1].name,to:m.to,officer:id,clerk:a.name,
  version:m.team.version,payment:m.payment,want:m.want}
 if(m.kind==='探路')x.scout??=detail
 else x.next=detail
}
export function recordSignature(w,g,m,n){
 const x=g.terminals?.offices?.findLast(z=>z.next?.m===m.id)
 if(!x||!inScope(w)||m.home!==g.p||rally(m)!==g.p||!n)return
 const signed=m.payment==='stock'&&g.statute?.officer===x.next.officer
 x.next.loaded={t:w.t,n,signed}
}

// Observer-only. A proposal, a signed loading slip and a returned receipt
// are three distinct events. Never infer a delivery from an absent cart.
export function terminalView(w,g){
 if(!inScope(w)||!g.terminals)return {}
 const s=g.terminals
 const x=s.moves.findLast(y=>y.home===g.p&&y.t<=w.t)
 const office=s.offices?.findLast(y=>y.home===g.p&&y.t<=w.t)
 const view={}
 if(office){
  const prior=w.river.versions?.[office.previous],v=w.river.versions?.[office.v]
  view.office={...office,before:prior?.code,after:v?.code}
 }
 if(!x)return view
 const rule=s.versions.find(y=>y.v===x.v)
 const close=w.river.markets?.rows.findLast(row=>row.m===x.m)
 view.terminal={...x,status:close?.status,before:rule?.before,after:rule?.after}
 return view
}
