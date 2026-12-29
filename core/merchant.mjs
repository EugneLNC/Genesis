// A warehouse is still a fungible stock counter. These slips impose FIFO as
// an explicit accounting convention, without changing any physical movement.
// Only residents actually fed, weapons issued and FINISHED works certify use.
// Unidentified withdrawals (including rations) never certify consumption.
import {roadFreight} from './road-use.mjs'
export const freightEnabled=w=>w.river?.schema>=61&&w.river.play!=='sandbox'
const bounded=(q,x,n)=>{q.push(x);if(q.length>n)q.shift()}
function ledger(g){
 return g.freight??={lots:{},serial:0,usage:[],archive:[],totals:{trade:0,aid:0,used:0,relief:0,eligible:0,loop:0}}
}
function pack(q,p){
 if(!p.n)return
 const last=q.at(-1)
 if(!p.lot&&!last?.lot&&last&&last.uncertain===p.uncertain&&last.why===p.why)last.n+=p.n
 else q.push(p)
}
function cut(q,n){
 const out=[]
 while(n>0&&q?.length){
  const a=q[0],take=Math.min(n,a.n)
  out.push({...a,n:take})
  if(a.n===take)q.shift()
  else a.n-=take
  n-=take
 }
 // Missing waybills, e.g. when continuing a save made during a voyage,
 // are not an excuse to mint a second local or foreign production.
 if(n>0)out.push({n,uncertain:true})
 return out
}
function depart(w,g,m,kind,pieces){
 const home=m.from===g.id
 const sale=kind==='交易转出'
 const slips=m.shipping??={}
 const side=sale?(home?'paid':'bought'):'grant'
 slips[side]=pieces.map(a=>({
  ...a,via:a.via||[g.id],uncertain:!!(a.uncertain||!sale||a.noCredit),loaded:w.t
 }))
}
function inbound(w,g,b,m,k,kind,n){
 const side=kind==='交易转入'?(g.id===m.from?'bought':'paid'):'grant'
 const book=ledger(g),aid=side==='grant'
 const pieces=cut(m.shipping?.[side],n)
 const home=m.from===g.id
 const entry={
  m:m.id,t:w.t,since:m.since,p:home?m.home:m.p,partner:home?m.to:m.from,
  buyer:home,material:k,kind,aid,promised:!!m.terms?.covenant,
  n,held:n,used:0,exported:0,building:0,unknown:0,loop:0,eligible:0,origins:[]
 }
 // The second half of a swap and the first half belong to different
 // settlements and carry the same mission number. Never use a global unique
 // mission counter to merge the two ledgers.
 if(book.lots[m.id])return [{n,uncertain:true}]
 book.lots[m.id]=entry
 book.totals[aid?'aid':'trade']+=n
 const queue=[]
 for(const a of pieces){
  const path=a.via||[],loop=path.includes(g.id)
  if(loop){entry.loop+=a.n;book.totals.loop+=a.n}
  const uncertain=a.uncertain||!path.length||path.at(-1)!==entry.partner||path.length>=8
  // Aid, coupled diplomatic trades and circular re-exports are useful
  // physically, but must not turn into fresh economic evidence downstream.
  const why=aid?'救济另记':entry.promised?'已列履约':loop?'同货回流':a.why||
   (uncertain?'前手货源未核实':'')
  const noCredit=!!why
  entry.origins.push({prior:a.lot||0,n:a.n,via:[...path.slice(-7),g.id],loop,noCredit,why})
  queue.push({lot:m.id,n:a.n,noCredit,via:[...path.slice(-7),g.id],why})
 }
 const a=pieces[0]
 entry.loaded=a.loaded??null
 entry.via=queue[0]?.via||[]
 return queue
}
// Only a local, attested trade invoice can turn physical use into evidence.
export function confirmMarket(w,g,m,material,n){
 const l=g.freight?.lots?.[m.id],h=m.terms
 if(!l||l.aid||l.material!==material||n!==l.n||!h?.barter||!m.receipts?.[g.id])return
 const paid=l.buyer?m.payment:m.want,cost=l.buyer?h.barter.paid:h.barter.n
 if(cost>0&&paid!==material&&n===(l.buyer?h.barter.n:h.barter.paid)){
  l.cost=cost;l.paid=paid;l.confirmed=true;l.promised=!!h.covenant
 }
}
function restore(g,m,n){
 const queue=[]
 for(const a of cut(m.shipping?.paid,n)){
  const l=g.freight?.lots?.[a.lot]
  if(l&&l.exported>=a.n&&a.via?.at(-1)===g.id){
   l.held+=a.n;l.exported-=a.n
   queue.push({lot:a.lot,n:a.n,via:a.via,noCredit:!!a.noCredit,why:a.why})
  }else pack(queue,{n:a.n,uncertain:!!(a.lot||a.uncertain)})
 }
 return queue
}
function consume(w,g,l,a,kind,actor,job){
 const book=g.freight
 l.used+=a.n
 l.first??=w.t
 l.last=w.t
 const ok=!a.noCredit&&!l.aid&&!l.promised&&!!l.confirmed
 const receipt={t:w.t,m:l.m,partner:l.partner,material:l.material,n:a.n,p:l.p,arrival:l.t,
  kind,actor,aid:l.aid,ok,job:job?.id,site:job?.p,paid:l.paid,cost:l.cost,units:l.n}
 if(!ok)receipt.why=a.why||(l.aid?'救济另记':l.promised?'已列履约':'买卖凭据不足')
 book.totals[l.aid?'relief':'used']+=a.n
 bounded(book.usage,receipt,24)
 if(ok){
  book.totals.eligible+=a.n;l.eligible+=a.n
  ;(w.river.provisionReceipts??=[]).push({...receipt,g:g.id,serial:++book.serial})
 }
}
function take(w,g,pieces,kind,actor,j){
 for(const a of pieces){
  const l=g.freight?.lots?.[a.lot]
  if(!l||l.held<a.n){
   if(a.lot)a.uncertain=true
   continue
  }
  l.held-=a.n
  if(kind==='居民取用'||kind==='代领'||kind==='制矛')consume(w,g,l,a,kind,actor)
  else if(kind==='工料'){
   l.building+=a.n
   ;(j.freight??=[]).push({lot:a.lot,n:a.n,noCredit:a.noCredit,actor,why:a.why})
  }else if(kind==='交易转出'||kind==='调粮转出'||kind==='赈济转出'){
   l.exported+=a.n;l.shipped=w.t
  }else l.unknown+=a.n
 }
}
function reconcile(w,g,f,before){
 if(f.count!==before){
  // Never credit the surviving goods when a missing debit could have
  // consumed any particular import. Start a fresh, uncredited balance.
  take(w,g,f.pieces,'盘点差额')
  f.pieces=before?[{n:before,uncertain:true}]:[]
  f.count=before
 }
}
export function depotMovement(w,b,k,delta,kind,actor,m,j){
 if(!freightEnabled(w)||!delta)return
 const g=w.civic?.groups?.[b.clan]
 if(!g)return
 const cargo=m&&['交易转出','交易转入','调粮转出','调粮转入','赈济转出','赈济转入'].includes(kind)
 const refund=m&&kind==='原货退回'&&m.payment===k
 if(!b.parcels?.[k]&&!cargo&&!refund)return
 const before=b[k]-delta
 const account=b.parcels??={}
 if(account[k]?.clan!==g.id)account[k]={clan:g.id,count:before,pieces:before?[{n:before,uncertain:!!account[k]}]:[]}
 const f=account[k]
 reconcile(w,g,f,before)
 if(delta<0){
  const pieces=cut(f.pieces,-delta)
  take(w,g,pieces,kind,actor,j)
  if(cargo)depart(w,g,m,kind,pieces)
 }else{
  const added=refund?restore(g,m,delta):cargo?inbound(w,g,b,m,k,kind,delta):
   kind==='普通入仓'||kind==='地方交存'||kind==='收成入仓'?[{n:delta}]:
   [{n:delta,uncertain:true,why:kind+'，前手货源未核实'}]
  for(const a of added)pack(f.pieces,a)
 }
 f.count=b[k]
 if(cargo&&w.river.schema>=81)roadFreight(w,b,m,k,delta)
}
// A breakaway district or a returning town inherits real stores, not the
// predecessor's invoices. Both sides of the same barter can now share a
// single polity, so invalidate face values before their ledgers can collide.
export function handoverDepot(w,b,clan){
 if(!freightEnabled(w)||!b?.parcels||b.clan===clan)return
 const g=w.civic.groups[b.clan]
 for(const [k,f] of Object.entries(b.parcels)){
  if(g&&f.clan===b.clan)take(w,g,f.pieces,'换主')
  f.pieces=b[k]?[{n:b[k],uncertain:true}]:[]
  f.clan=clan;f.count=b[k]
 }
}
export function toolsIssued(w,b,a,stone){
 depotMovement(w,b,'wood',-1,'制矛',a.name)
 if(stone)depotMovement(w,b,'stone',-1,'制矛',a.name)
}
export function takeMaterials(w,b,j,a){
 for(const k of ['wood','stone'])if(j[k])depotMovement(w,b,k,-j[k],'工料',a.name,null,j)
}
export function finishMaterials(w,j){
 if(!freightEnabled(w)||!j.freight||!['停工','落成'].includes(j.status))return
 const g=w.civic.groups[j.g]
 for(const a of j.freight){
  const l=g?.freight?.lots?.[a.lot]
  if(!l||l.building<a.n)continue
  l.building-=a.n
  if(j.status==='落成')consume(w,g,l,a,j.kind+'落成',a.actor,j)
  else l.unknown+=a.n
 }
 delete j.freight
}
// Housekeeping is local, bounded by lots still in stock, and never performed
// by a UI read. A destroyed or captured store cannot hand us a receipt.
export function auditFreight(w,g){
 const book=g.freight
 if(!book)return
 for(const l of Object.values(book.lots)){
  if(l.held){
   const b=w.build[l.p]
   if(!b||b.clan!==g.id||!b.parcels?.[l.material]?.pieces.some(a=>a.lot===l.m)){
    l.unknown+=l.held;l.held=0
   }
  }
  if(!l.held&&!l.building&&w.t-Math.max(l.shipped||0,l.last||0,l.t)>288){
   bounded(book.archive,l,24)
   delete book.lots[l.m]
  }
 }
}
