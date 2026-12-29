// v45. Before a shipment, a merchant may use only her local book and the
// dated letter carried into camp. A transaction becomes training data only
// when the same cart actually comes home with a report from the counter.
import {log} from './rules.mjs'
import {dist} from './web/land.js'

const keep=(rows,x,n)=>{rows.push(x);if(rows.length>n)rows.shift();return x}
const names={stock:'粮',wood:'木',stone:'石'}
const round=n=>Math.sign(n)*Math.round((Math.abs(n)+Number.EPSILON)*100)/100
const reserve=g=>g.tradeBook.renewal??={entries:[],rules:[],edits:[],decisions:[],v:0}
const equal=(when,x)=>Object.entries(when).every(([k,v])=>x[k]===v)
const plain='照常'

function quote(g,t,id,p){
 const tag=g.tradeBook?.exchange?.quotes[id]
 if(tag&&tag.p===p&&tag.id===id&&tag.t<=tag.heard&&tag.heard<=t&&t-tag.t<=144)return tag
}
function proposal(t,g,id,p,pay,get,qty,h){
 const card=quote(g,t,id,p)
 const order=g.tradeBook?.customs?.orders.find(o=>o.forward&&o.from===id&&o.p===p&&
  o.want===pay&&o.pay===get&&o.saved>=qty&&o.expires>=t&&
  (o.phase==='待发'||h.routed?.sell&&h.routed.m===o.m))
 const first=order?.change?.priceAt??order?.forward?.buyerAt??-1
 const newer=!!order&&card?.t>first
 const projected=card?Math.min(card.spare[get],qty+1,Math.floor(qty*card.price[pay]/card.price[get]+.35)):qty
 const gain=projected*h.value-qty*h.cost
 const facts={id,get,pay,far:dist(g.p,p)>=16,small:qty===1,stale:!card||t-card.t>=48,
  withdrawn:!!newer&&card.needs[pay]===0,uncertain:!card||!card.spare[get]||t-card.t>=48,
  bare:!!card&&!card.spare[get],age:card?t-card.t:145,
  margin:round(gain),dated:card?.t??-1}
 return {facts,expected:order?.change?.got??order?.forward.out??(card?projected:null),by:card?.by??0,received:card?.heard??-1,
  need:card?.needs[pay]??null,order:order?.m||0,first,n:qty,at:t}
}
export function markPrice(w,g,m,grain){
 const h=m.terms
 h.checked=proposal(w.t,g,m.to,m.p,m.payment,m.want,h.sent,h)
 // Record the departure terms rather than re-reading a later letter at home.
 h.checked.grain=grain??h.post?.price.stock??1
 const proof=h.reconsider
 if(!proof)return
 const record=g.tradeBook.renewal?.decisions.find(z=>z.t===proof.t&&z.v===proof.v)
 if(record)record.dispatched={m:m.id,t:w.t,n:h.sent}
}

// Induce if-then clauses from time-ordered cases. A successful conflicting
// receipt rules out that pattern. A single town cannot condemn a good sold
// by everyone. Generated code is a readable export, not run by the game.
function fault(x){
 if(x.net>=0)return
 if(x.facts.withdrawn&&x.expected>x.got)return '复核求购'
 if(x.empty&&x.facts.uncertain)return '先问余货'
 if(x.got&&x.net+x.freight>0)return '重算脚费'
 if(x.expected>x.got&&!x.empty&&x.facts.dated>=0)return '重询行价'
}
function candidates(f){
 const base=[{id:f.id,get:f.get},{id:f.id,pay:f.pay},{get:f.get,pay:f.pay}]
 const more=[]
 for(const when of base)for(const k of ['small','far','stale'])more.push({...when,[k]:f[k]})
 return [...base,...more,{id:f.id,get:f.get,pay:f.pay}]
}
function guard(r,x){
 switch(r.act){
  case '复核求购':return x.withdrawn
  case '先问余货':return x.bare||x.uncertain&&x.dated<=r.seen
  case '重询行价':return x.age>=r.age
  case '重算脚费':return x.margin<r.cost
  default:return false
 }
}
export function deriveRenewals(entries,now){
 const rows=entries.filter(x=>x.t<=now&&now-x.t<336)
 const rules=[]
 for(let i=rows.length-1;i>=0&&rules.length<4;i--){
  const x=rows[i],act=fault(x)
  if(!act||now-x.t>=192||rules.some(r=>equal(r.when,x.facts)&&guard(r,x.facts)))continue
  let best
  const tests=candidates(x.facts)
  if(act==='重算脚费')tests.push({id:x.facts.id})
  for(const when of tests){
   const r={act,when,until:x.t+192}
   if(act==='先问余货')r.seen=x.seen
   if(act==='重询行价')r.age=Math.max(1,x.facts.age)
   if(act==='重算脚费')r.cost=x.freight
   if(!guard(r,x.facts))continue
   const sample=rows.filter(v=>equal(when,v.facts)&&guard(r,v.facts))
   if(sample.some(v=>v.net>=0))continue
   // Include the whole route only if losses on two distinct purchases
   // could both have been avoided without paying the cost of travelling.
   if(!when.get&&!when.pay){
    if(new Set(sample.map(v=>v.facts.get)).size<2||sample.some(v=>round(v.net+v.freight)<0))continue
   }else if(sample.some(v=>fault(v)!==act))continue
   if(!when.id&&new Set(sample.map(v=>v.facts.id)).size<2)continue
   const avoid=round(sample.reduce((s,v)=>s-v.net,0))
   const score=avoid-.08*Object.keys(when).length-.03*(!when.id)
   if(!best||score>best.score)best={score,clause:{...r,proof:sample.map(v=>v.m),avoid}}
  }
  if(best)rules.push(best.clause)
 }
 return rules
}
const find=(rules,x)=>rules.find(r=>equal(r.when,x)&&guard(r,x))
export const renewAction=(rules,x)=>find(rules,x)?.act||plain
export function renewCode(rules){
 const lines=rules.map(r=>{
  const parts=Object.entries(r.when).map(([k,v])=>'x.'+k+' === '+JSON.stringify(v))
  if(r.act==='复核求购')parts.push('x.withdrawn')
  if(r.act==='先问余货')parts.push('(x.bare || (x.uncertain && x.dated <= '+r.seen+'))')
  if(r.act==='重询行价')parts.push('x.age >= '+r.age)
  if(r.act==='重算脚费')parts.push('x.margin < '+r.cost)
  return parts.join(' && ')+' ? '+JSON.stringify(r.act)+' : '
 })
 return 'x => '+lines.join('')+JSON.stringify(plain)
}
const reasons={'复核求购':'忽略了后来送达的撤求价单','先问余货':'按不明朗的旧行情出发，到了才知道没有余货',
 '重算脚费':'换货本有盈余，算上人时和口粮却亏了','重询行价':'按旧价估高了回款，少收的货让这一趟亏了'}
function revise(w,g,s,x){
 const old=renewCode(s.rules.filter(r=>w.t<r.until))
 s.rules=deriveRenewals(s.entries,w.t)
 const code=renewCode(s.rules)
 if(old===code)return
 const clause=find(s.rules,x.facts)
 const why=clause?reasons[clause.act]:x.net>=0?'有了一笔与原来判断相反的回执':'旧证据已过期，或最近的回执互相矛盾'
 const act=clause?.act||'收窄旧约'
 keep(s.edits,{m:x.m,t:w.t,v:++s.v,old,code,why,act,net:x.net,proof:clause?.proof||[x.m]},6)
 log(w,g.name+'商队 #'+x.m+' 归来。'+why+'。下次议价，'+act+'。',0,'commerce',g.p).detail={g:g.id,market:'复核',m:x.m,edition:s.v}
}

export function settlePrice(w,g,m,h){
 const x=h.checked
 if(!x||m.arrivedHome!==w.t||!h.notice||h.notice.id!==m.to||h.notice.m!==m.id||
   m.shipwreck||h.shipwreck||h.flags.urgent||h.promise||h.forward||h.routed&&!h.routed.sell)return
 const paid=h.unloaded||0,got=h.received||0,back=m.cargo[m.payment]||0
 // Do not treat spoilage, a missing return, or partial recovery as evidence
 // against the market. Disentangle a low settlement from a transport loss.
 if(paid+back!==h.sent||(h.barter?.n||0)!==got||h.sent!==x.n)return
 const hours=h.hours||0,food=Math.max(0,(h.rations||0)-(m.rations||0))
 const freight=round(hours*.0125+food*x.grain)
 const net=round(got*h.value-paid*h.cost-hours*.0125-food*x.grain)
 const s=reserve(g)
 if(s.entries.some(v=>v.m===m.id))return
 const row=keep(s.entries,{...x,m:m.id,t:w.t,seen:h.notice.t,got,paid,hours,food,net,freight,
  empty:!got&&h.notice.left[m.want]===0},16)
 if(h.reconsider){
  const dec=s.decisions.find(v=>v.dispatched?.m===m.id)
  if(dec)dec.result={t:w.t,net,got,paid}
 }
 if(fault(row)||s.rules.length)revise(w,g,s,row)
}
const best=options=>options.reduce((a,b)=>a&&a.score>=b.score?a:b,null)
function plan(o){
 return o?.terms?{to:o.t.id,p:o.p,get:o.want,pay:o.payment,n:o.terms.lot}:null
}
function describe(a){
 return a?'往 #'+a.to+' 运 '+a.n+names[a.pay]+' 换'+names[a.get]:'暂缓换货'
}
// Final review after the depot's existing cargo and direct-credit constraints.
// Deliberately do not manufacture an alternative. Assembly support, travel and
// payment remain independent. A changed shortlist does not imply a dispatch.
export function reconsider(w,g,options){
 const s=g.tradeBook?.renewal
 if(!s?.rules.length)return
 const rules=s.rules.filter(r=>w.t<r.until)
 if(!rules.length)return
 const first=best(options)
 let lesson,card
 for(let j=options.length-1;j>=0;j--){
  const o=options[j],h=o.terms
  if(!h||h.flags?.urgent||h.promise||h.forward||h.routed&&!h.routed.sell)continue
  const projected=proposal(w.t,g,o.t.id,o.p,o.payment,o.want,h.lot,h)
  const rule=find(rules,projected.facts)
  if(!rule)continue
  if(o===first){lesson=rule;card=projected}
  if(rule.act==='重算脚费'&&projected.expected!==0){
   o.score-=Math.min(18,5+6*(rule.cost-projected.facts.margin))
   o.reason+='。按上次实付脚费重算，先看别家'
  }else options.splice(j,1)
 }
 const next=best(options)
 if(!lesson||first===next)return
 const before=plan(first),after=plan(next)
 if(JSON.stringify(before)===JSON.stringify(after))return
 let decision=s.decisions.at(-1)
 if(!decision||decision.v!==s.v||decision.t<=w.t-24||decision.dispatched||decision.act!==lesson.act||
  JSON.stringify(decision.before)!==JSON.stringify(before)||JSON.stringify(decision.after)!==JSON.stringify(after)){
  decision=keep(s.decisions,{t:w.t,v:s.v,act:lesson.act,before,after,proof:lesson.proof,
   code:renewCode(rules),facts:card.facts,first:card.first,received:card.received},8)
  log(w,g.name+'据本地回执'+lesson.act+'。原议'+describe(before)+'，改为'+describe(after)+'。',0,'commerce',g.p).detail={g:g.id,market:'改议',edition:s.v}
 }
 if(next?.terms)next.terms.reconsider={t:decision.t,v:s.v}
 if(!['先问余货','重询行价'].includes(lesson.act)||!g.tradeBook.exchange||dist(g.p,before.p)>32)return
 if(s.enquiry?.until>=w.t&&s.enquiry.t===decision.t)return
 s.enquiry={id:before.to,p:before.p,get:before.get,t:decision.t,until:decision.t+60}
}

// A changed proposal can redirect a future volunteer. A messenger still has
// to go in person, find a witness nearby and make it back before the letter
// is usable. The task lapses when fresh information reaches the home first.
export function askAgain(w,g){
 const q=g.tradeBook?.renewal?.enquiry
 if(!q||q.until<w.t||q.started||g.known[q.id]?.p!==q.p)return
 const tag=quote(g,w.t,q.id,q.p)
 if(tag&&tag.t>q.t)return
 return q
}

export function renewalView(w,g){
 const s=g.tradeBook?.renewal
 if(!s)return
 const active=s.rules.filter(r=>r.until>w.t)
 return {v:s.v,active,code:renewCode(active),entries:s.entries.slice(-4).reverse(),
  edits:s.edits.slice(-2).reverse(),decisions:s.decisions.slice(-3).reverse(),enquiry:s.enquiry||null}
}
