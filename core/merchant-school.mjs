// A settlement rewrites the test it runs BEFORE voting on a purchase. The
// language is a finite list of ordered comparisons over local facts only.
// We store executable source for inspection, but never eval a save or model.
import {ground} from './atlas.mjs'
import {dist} from './web/land.js'
import {log} from './rules.mjs'
import {freightEnabled} from './merchant.mjs'

const controls=new WeakSet()
// For same-origin experiments. This is per object, not a persisted cheat,
// and the control continues to keep the same observations and receipts.
export function freezePurchaseRules(w,hold=true){if(hold)controls.add(w);else controls.delete(w)}
const goods={stock:'粮',wood:'木',stone:'石'}
const keep=(a,x,n)=>{a.push(x);if(a.length>n)a.shift();return x}
const school=g=>g.merchant??={version:0,routes:[],cases:[],rules:[],changes:[],decisions:[]}
const applies=o=>o?.terms?.flags&&!o.terms.forward&&!o.terms.routed&&o.payment&&o.want&&o.terms.lot>0
const best=options=>options.reduce((a,o)=>!a||o.score>a.score?o:a,null)
const eligible=w=>freightEnabled(w)&&!w.fixedRoutines
const compare=(a,op,b)=>op==='==='?a===b:op==='<='?a<=b:op==='>='?a>=b:false
const match=(r,x)=>r.tests.every(([k,op,b])=>compare(x[k],op,b))
const first=(rules,x)=>rules.find(r=>match(r,x))
export const purchaseAction=(rules,x)=>first(rules,x)?.act||'照旧'
export function purchaseCode(rules){
 const lines=rules.map(r=>{
  const test=r.tests.map(([k,op,v])=>'x.'+k+' '+op+' '+JSON.stringify(v)).join(' && ')
  return test+' ? '+JSON.stringify(r.act)+' : '
 })
 return 'x => '+lines.join('')+'"照旧"'
}
function estimate(w,g,id,p){
 const recent=(g.merchant?.routes||[]).filter(d=>d.to===id&&d.p===p&&d.home===g.p&&w.t-d.t<=480)
 const known=recent.slice(-3)
 // No chart search. A new route has only a lower bound. On a visited
 // route, the observed duration already includes terrain and queueing.
 // Use the greater of the reported median and a traversal estimate, not
 // their sum. A ford we once used may no longer be passable.
 const straight=dist(g.p,p)
 if(!known.length)return {eta:straight,road:0,via:'尚未走过',rough:0,cross:0}
 const d=known.at(-1),times=known.map(x=>x.out).sort((a,b)=>a-b)
 return {eta:Math.max(straight+Math.ceil(d.penalty),times[Math.floor(times.length/2)]),
  road:d.m,via:d.via,rough:d.rough,cross:d.cross}
}
function facts(w,g,o){
 const h=o.terms,to=o.t?.id??o.to
 const info=estimate(w,g,to,o.p),date=Math.max(w.t-(h.age||0),h.promise?.t??-1,
  h.contactTime??-1,h.bulletin?.t??-1)
 const amount=h.bulletin?.n??h.reported
 const due=h.promise?h.promise.expires-w.t:null
 const inventory=h.initial?.[o.want]||0
 const f={home:g.p,to,p:o.p,want:o.want,pay:o.payment,lot:h.lot,need:h.need,inventory,
  urgent:!!h.flags.urgent,work:!!h.work,thin:!!h.flags.thin,age:w.t-date,
  ageAtDoor:w.t-date+info.eta,overdue:due!=null&&due<info.eta,
  pledged:!!h.promise,dated:date,known:amount??-1,due,...info}
 return f
}
function stamp(w,g,m){
 const h=m.terms
 if(!h.purchase&&applies(m))h.purchase={facts:facts(w,g,m)}
}
export function markDeparture(w,g,m){
 if(!eligible(w))return
 const h=m.terms
 stamp(w,g,m)
 if(!h.purchase)return
 h.travel={at:w.t,rough:0,cross:0,penalty:0,peak:0,via:'平路'}
 const d=g.merchant?.decisions.findLast(x=>x.t===h.purchase.chosen&&x.version===h.purchase.v)
 if(d&&!d.sent)d.sent={m:m.id,n:h.sent,at:w.t}
}
export function observeRoute(w,m,a){
 const h=m.terms,r=h?.travel
 if(!r||!a||m.stage==='回程'||m.delivered||r.last===a.p||!eligible(w))return
 r.last=a.p
 if(a.p===m.home)return
 const z=ground(w,a.p)
 const crossing=['冰面','木桥','摆渡'].includes(z.name)
 const cost=w.river?.roads?.[a.p]?1:z.march
 if(crossing)r.cross++
 if(cost>=1.5)r.rough++
 r.penalty+=Math.max(0,cost-1)
 const difficulty=crossing?2.2:cost
 if(difficulty>r.peak){r.peak=difficulty;r.via=z.name}
}
// Candidate predicates are made out of observed values. A shorter rule
// has to explain every recent counterexample in its scope. Generalising a
// failed single road to all other suppliers requires two different roads.
const eq=(k,v)=>[k,'===',v]
function candidates(x){
 const f=x.facts,road=[eq('home',f.home),eq('to',f.to),eq('p',f.p)]
 const product=[eq('home',f.home),eq('want',f.want)]
 const pair=[...road,eq('want',f.want)]
 const narrow=[eq('pay',f.pay)]
 const values=[]
 function offer(act,...parts){
  for(const tests of parts)values.push({act,tests})
 }
 if(x.fault==='过期'){
  const late=[eq('pledged',true),eq('overdue',true)]
  offer('重算交期',[...road,...late],[...pair,...late],[...pair,...late,...narrow])
 }else if(x.fault==='退货'||x.fault==='失约'){
  const risk=[['ageAtDoor','>=',Math.max(1,f.age+x.out)]]
  if(f.thin)offer('另找货源',[...pair,eq('thin',true)],[...pair,eq('thin',true),...narrow])
  offer('另找货源',[...pair,...risk],[...pair,...risk,...narrow],[...product,...risk])
 }else if(x.fault==='积压'){
  const reserve=[eq('urgent',false),eq('work',false),['need','<=',f.need]]
  offer('先用存货',[...product,...reserve],[...pair,...reserve],[...pair,...reserve,...narrow])
 }
 return values
}
function example(x){
 if(!Number.isFinite(x.out))return x.facts
 const f=x.facts
 // Fit on the trip we actually walked. A future vote can only use the
 // estimates derived from previously returned carts.
 return {...f,ageAtDoor:f.age+x.out,overdue:f.due!=null&&f.due<x.out}
}
const classify=(act,x)=>act==='重算交期'?x.fault==='过期'?1:x.honoured?-1:0:
 act==='另找货源'?['退货','失约'].includes(x.fault)?1:x.got>0?-1:0:
 x.fault==='积压'?1:x.used?-1:0
export function derivePurchases(rows,t){
 const live=rows.filter(x=>t-x.t<=360)
 const rules=[]
 for(const x of live.slice().reverse()){
  if(!x.fault)continue
  let selected
  for(const r of candidates(x)){
   const same=live.filter(a=>match(r,example(a)))
   if(!same.includes(x)||same.some(v=>classify(r.act,v)<0))continue
   const failures=same.filter(v=>classify(r.act,v)>0)
   if(!r.tests.some(z=>z[0]==='to')&&new Set(failures.map(v=>v.facts.to)).size<2)continue
   // One bad storage decision may be specific to what was given up to
   // obtain the goods. Drop that guard only after distinct payments fail.
   if(r.act==='先用存货'&&!r.tests.some(z=>z[0]==='pay')&&new Set(failures.map(v=>v.facts.pay)).size<2)continue
   const merit=failures.length*10-r.tests.length
   if(!selected||merit>selected.merit)selected={merit,rule:{...r,until:Math.max(...failures.map(v=>v.t))+360,
    proof:failures.map(v=>v.m),cause:x.fault}}
  }
  if(selected&&!rules.some(a=>a.act===selected.rule.act&&a.proof.includes(x.m))){
   // A newly supported general rule replaces any narrower branch whose
   // entire evidence it explains. Do not count vacuous rewrites as learning.
   const next=selected.rule
   for(let i=rules.length-1;i>=0;i--)if(rules[i].act===next.act&&rules[i].proof.every(id=>next.proof.includes(id)))rules.splice(i,1)
   rules.push(next)
  }
  if(rules.length===4)break
 }
 return rules
}
function revise(w,g,s,x,why){
 const previous=purchaseCode(s.rules),rules=derivePurchases(s.cases,w.t)
 s.rules=rules
 const code=purchaseCode(rules)
 if(code===previous)return
 const rule=rules.find(v=>v.proof.includes(x.m))
 const edit={m:x.m,t:w.t,v:++s.version,previous,code,why,act:rule?.act||'撤回旧判断',
  proof:rule?.proof||[x.m],facts:x.facts,fault:x.fault,got:x.got,out:x.out,held:x.held}
 keep(s.changes,edit,8)
 log(w,g.name+'复核 #'+x.m+' 车。'+why+'。下次议货，'+edit.act+'。',0,'commerce',g.p).detail={g:g.id,market:'验货',m:x.m,v:s.version}
}
export function receiptReturned(w,g,m,row){
 const h=m.terms,r=h?.travel
 if(!r||!eligible(w)||m.arrivedHome!==w.t||!h.sent||!g||g.p!==m.home)return
 const s=school(g)
 if(s.cases.some(z=>z.m===m.id))return
 const out=(h.notice?.t??m.delivered??m.visit?.t)-m.since
 const via={m:m.id,home:m.home,to:m.to,p:m.p,t:w.t,via:r.via,out,rough:r.rough,cross:r.cross,
  penalty:Math.round(r.penalty*10)/10}
 // The fallback includes a separate walk to the branch. Do not teach the
 // direct home route that every future journey takes that extra time.
 if(Number.isFinite(out)&&out>0&&!h.depot)keep(s.routes,via,20)
 const fact=h.purchase?.facts
 const result={m:m.id,t:w.t,got:row.got,returned:row.returned,hours:row.hours,
  rations:row.rations,via:r.via,out:Number.isFinite(out)?out:null}
 const decision=s.decisions.findLast(d=>d.sent?.m===m.id)
 if(decision)decision.result=result
 row.trip={...result,since:r.at,rough:r.rough,cross:r.cross}
 if(h.depot||!fact||!Number.isFinite(out)||!applies(m)||h.shipwreck||m.shipwreck)return
 // A buyer learns nothing about a distant rejection until the party comes
 // back. A confiscation, a silent road, a missing invoice, or a refusal due
 // to war are not demand forecasts.
 const returned=!row.got&&row.returned===h.sent&&h.notice?.id===m.to
 if(!returned&&!row.got)return
 const late=h.promiseState==='过期',broken=h.promiseState==='失约'
 const fault=late?'过期':broken?'失约':returned?'退货':''
 const x=keep(s.cases,{...result,facts:fact,fault,honoured:h.promiseState==='兑现'},24)
 if(fault||s.rules.length){
  const why=late?'出门只剩 '+fact.due+' 时可兑，走到柜前用了 '+out+' 时':
   broken?'准时赶到，卖方已无余货':returned?'走了 '+out+' 时，原货 '+row.returned+' 份全部退回':
   '新货单送到，重新检查以前的判断'
  revise(w,g,s,x,why)
 }
}
// Count idle stock only while its entire lot is still here and unassigned.
// The same slip can later disprove the diagnosis. Selling, donating, or losing
// a lot is never equivalent to proving that a resident used it.
export function inspectPurchases(w,g){
 const s=g.merchant
 if(!eligible(w)||!s||s.inspected===w.t)return
 s.inspected=w.t
 for(const x of s.cases){
  if(!x.got||x.fault&&x.fault!=='积压'||x.closed)continue
  const l=g.freight?.lots?.[x.m]
  if(!l)continue
  const stalled=w.t>=l.t+96&&l.held===l.n&&l.p===g.p&&
   w.build[l.p]?.parcels?.[l.material]?.pieces.some(a=>a.lot===l.m)
  if(!l.used&&!stalled&&x.fault!=='积压')continue
  if(stalled&&x.fault==='积压')continue
  const old=x.fault
  x.fault=stalled?'积压':'';x.held=l.held;x.used=l.used;x.closed=!stalled
  if(stalled||old||s.rules.length){
   const why=stalled?'入仓已过 '+(w.t-l.t)+' 时，'+l.held+' 份'+goods[l.material]+'全数还在':
    l.used?'第 '+l.first+' 时用上了这批'+goods[l.material]:'这批货已经出库，去向不足以判定滞销'
   revise(w,g,s,x,why)
  }
 }
}
const plan=o=>o&&{to:o.t?.id??o.to,p:o.p,kind:o.kind,want:o.want,pay:o.payment,n:o.terms?.lot||0,
 promise:o.terms?.promise?.m||0}
function apply(w,g,r,o,x){
 const s=g.merchant,prior=s.cases.findLast(v=>r.proof.includes(v.m))
 if(!prior||x.urgent)return
 const h=o.terms
 if(r.act==='重算交期'){
  // A late quote may still result in a profitable spot trade. Remove its
  // contractual premium, not the cart, and keep any non-contractual bids.
  if(!h.promise||!x.overdue)return
  delete h.promise;o.score-=6
  o.reason+='。按走过的路赶不上兑现，另议现价'
  return '现价'
 }
 if(r.act==='另找货源'){
  if((x.pledged&&!x.overdue)||(x.dated>prior.t&&!x.thin&&x.known>=2))return
  if(w.t-prior.t>Math.min(192,Math.max(48,4*prior.out)))return
  return '待讯'
 }
 if(r.act==='先用存货'){
  if(x.work||x.urgent)return
  const idle=g.freight?.lots?.[prior.m]?.held||0
  if(!idle)return
  if(x.inventory>0&&x.need<=idle)return '缓购'
  if(x.need>idle&&h.lot>1){h.lot=1;h.hand=true;return '试购'}
 }
}
export function comparePurchases(w,g,options){
 if(!eligible(w))return
 inspectPurchases(w,g)
 const firstBid=best(options)
 if(!applies(firstBid))return
 const s=g.merchant
 const alternatives=options.filter(applies)
 for(const o of alternatives)o.terms.purchase={facts:facts(w,g,o)}
 if(!s?.rules.length||controls.has(w))return
 const rules=s.rules.filter(r=>w.t<=r.until)
 let chosen
 // Re-rank only a currently winning purchase. No other item (e.g. a relief
 // mission or peace vote) can lose precedence to a purchasing rule.
 for(let i=0;i<alternatives.length;i++){
  const current=best(options)
  if(!applies(current))break
  const x=current.terms.purchase.facts
  const r=first(rules,x)
  if(!r)break
  const before=plan(current)
  const action=apply(w,g,r,current,x)
  if(!action)break
  chosen??={before,action,x,r}
  if(action==='待讯'||action==='缓购')options.splice(options.indexOf(current),1)
  else if(best(options)===current)break
 }
 if(!chosen)return
 const {before,action,x,r}=chosen,alternative=best(options),after=plan(alternative)||null
 const prev=s.decisions.at(-1)
 const repeated=prev&&prev.t>w.t-24&&!prev.sent&&prev.version===s.version&&
  JSON.stringify(prev.before)===JSON.stringify(before)&&JSON.stringify(prev.after)===JSON.stringify(after)
 const change=repeated?prev:keep(s.decisions,{t:w.t,version:s.version,p:g.p,before,after,action,
  act:r.act,proof:[...r.proof],x,cause:r.cause},12)
 if(alternative?.terms?.purchase)Object.assign(alternative.terms.purchase,{chosen:change.t,v:change.version})
 if(!repeated){
  const next=!after?'先等下一次报价':after.want?'改往'+alternative.t.name+'求'+goods[after.want]:'改议'+after.kind
  log(w,g.name+'据 #'+r.proof.join('、#')+' 车的回报'+r.act+'，'+(action==='现价'&&before.to===after?.to?'改按现价议货':next)+'。',0,'commerce',g.p).detail={g:g.id,market:'议货',version:s.version,m:r.proof[0]}
 }
}
export function merchantAccount(w,g){
 const s=g.merchant,f=g.freight
 if(!eligible(w)||!s&&!f)return {}
 const decisions=(s?.decisions||[]).slice(-4).map(d=>{
  const l=f?.lots?.[d.sent?.m]||f?.archive.findLast(v=>v.m===d.sent?.m)
  const use=l?{used:l.used,held:l.held,first:l.first,eligible:l.eligible}:null
  return {...d,use}
 })
 const lots=Object.values(f?.lots||{}).slice(-6)
 return {merchant:{totals:f?.totals||null,lots,usage:(f?.usage||[]).slice(-5),
  changes:(s?.changes||[]).slice(-3),decisions,version:s?.version||0}}
}
