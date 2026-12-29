// This is an on-demand public reading. Daily censuses, current membership
// and the surviving buildings' books cover DIFFERENT times and populations.
// No inferred family shares, source for a missing receipt, or future actions.
import {depotView} from './stockbook.mjs'

const day=t=>'第 '+(Math.floor(t/24)+1)+' 天'
const int=(n,cap=Infinity)=>Number.isSafeInteger(n)&&n>=0&&n<=cap
const cell=p=>int(p,65535)
const name=s=>String(s||'').trim().slice(0,16)
const value=(a,k)=>a.reduce((s,b)=>s+b[k],0)
const moves={
 '取种':'留作种粮','携带干粮':'带作干粮','居民取用':'居民领走','普通入仓':'平时送入',
 '收成入仓':'收成入仓','取饲料':'喂养牲畜','农牧退料':'退回余粮','换取家畜':'换取家畜','工粮':'修建用粮'
}
function receipt(r,p,town){
 const actor=name(r.actor)||'经手人未记名'
 return {p,t:r.t,town,kind:r.kind,actor,delta:r.delta,left:r.stock}
}
function books(w,groups,floor){
 const receipts=[],totals=new Map()
 let initial=0,other=0,captured=0,mismatch=0
 for(const [key,b] of Object.entries(w.build)){
  if(b.kind!=='store')continue
  const p=Number(key),d=depotView(w,p)
  const occupied=!!w.river.control?.[p]?.captured
  const town=occupied?null:groups.get(d.clan)
  if(town){
   town.bins.push({p,stock:d.stock})
   town.food+=d.stock
  }else if(occupied)captured+=d.stock
  else other+=d.stock
  // An inherited ledger has no per-category opening totals for the branch.
  // Only dated receipts on its own side of the fork are shown there.
  if(!floor){
   initial+=d.initial
   for(const [kind,n] of Object.entries(d.totals)){
    if(kind==='盘点差额'){mismatch+=n;continue}
    totals.set(kind,(totals.get(kind)||0)+n)
   }
  }
  if(!cell(p))continue
  for(const r of d.recent){
   if(!int(r.t,w.t)||floor&&r.t<=floor||r.kind==='盘点差额'||!r.delta)continue
   receipts.push(receipt(r,p,town?.name||(occupied?'被占粮仓':'别处')))
  }
 }
 receipts.sort((a,b)=>b.t-a.t||a.p-b.p)
 const sorted=[...totals].map(([k,n])=>({k,label:moves[k]||k,n})).sort((a,b)=>Math.abs(b.n)-Math.abs(a.n))
 const income=sorted.filter(r=>r.n>0),expense=sorted.filter(r=>r.n<0)
 const incoming=receipts.find(r=>r.delta>0),outgoing=receipts.find(r=>r.delta<0)
 // Always include both directions if the last few entries are all withdrawals.
 const shown=receipts.slice(0,6)
 for(const r of [incoming,outgoing])if(r&&!shown.includes(r))shown.push(r)
 return {prior:floor>0,initial,other,captured,mismatch,income,expense,
  plus:value(income,'n'),minus:-value(expense,'n'),receipts:shown.sort((a,b)=>b.t-a.t)}
}
function members(w){
 const groups=new Map()
 const isPublic=w.river.play==='sandbox'
 let hungry=0
 const low=[]
 for(const a of w.people){
  if(a.dead||a.kind!=='human')continue
  const g=w.civic?.groups?.[a.tribe]
  const joined=g&&g.id>0&&!g.extinct
  const id=joined?g.id:0
  if(!groups.has(id))groups.set(id,{id,name:id?(name(g.name)||'村落 '+id):'未入部落',
   p:id&&cell(g.p)?g.p:null,n:0,food:0,bins:[],hungry:0})
  const at=groups.get(id)
  at.n++
  if(a.food<36){
   hungry++;at.hungry++
   if(isPublic&&cell(a.p))low.push({id:a.id,name:name(a.name)||'村民',p:a.p,home:id?at.name:'',food:Math.floor(a.food),bag:a.bag||0})
  }
 }
 low.sort((a,b)=>a.food-b.food||a.id-b.id)
 return {groups,hungry,low:low.slice(0,3)}
}
function history(w,start,floor,now,hungry){
 const trend=w.demography?.trend||[]
 const days=[]
 for(const row of trend){
  if(!Array.isArray(row)||row.length<6)continue
  const [t,n,b,d,h,food]=row
  if(!int(t,w.t-1)||t<floor||!int(n)||!int(h,n)||!int(food)||(days.length&&t<=days.at(-1).t))continue
  if(t===0&&!floor&&(n!==start.n||food!==start.food))continue
  days.push({t,n,b,d,h,food})
 }
 if(!floor&&days[0]?.t!==0)days.unshift({t:0,n:start.n,food:start.food})
 const d=w.demography
 const last={t:w.t,n:now.n,b:d?.births,d:d?.deaths,h:hungry,food:now.food}
 if(days.at(-1)?.t===w.t)days.pop()
 days.push(last)
 const at=days[0],gap=days.some((x,i)=>i&&x.t-days[i-1].t>24)
 const least=days.slice(1,-1).reduce((u,s)=>!u||u.food>s.food?s:u,null)
 const dip=least&&least.food<Math.min(at.food,last.food)?least:null
 const b=last.b-at.b,died=last.d-at.d
 return {days,gap,dip,at,births:int(b)?b:null,deaths:int(died)?died:null}
}
function tell(w,now,h,rank,hungry,floor){
 const {at,dip}=h
 const intro=at.t===w.t?'':(at.t===0&&!floor?'起初':day(at.t))+'住着 '+at.n+' 人，仓里有 '+at.food+' 份粮。'
 const trough=dip?day(dip.t)+'盘点时只剩 '+dip.food+' 份。':''
 const loose=rank.at(-1),tight=rank[0]
 let today='如今 '+now.n+' 人，'+now.stores+' 座仓共存 '+now.food+' 份。'
 let title='村子里有多少余粮？',detail=''
 if(loose&&tight!==loose&&loose.food>tight.food&&loose.food/loose.n>1.5*tight.food/tight.n){
  title='同一条河，两样日子'
  detail=loose.name+'有 '+loose.food+' 份，'+tight.name+'的 '+tight.n+' 人'+
   (!tight.bins.length?'还没有自己的粮仓。':tight.food?'只存了 '+tight.food+' 份。':'仓里已没有粮。')
 }else if(hungry){
  title=now.food?'仓里有粮，仍有人饿着':'下一顿在哪儿？'
  detail='还有 '+hungry+' 人饿着。'
 }else if(now.n>at.n){
  title='河谷人多了起来'
 }else if(!now.stores){
  title='落脚以后，靠什么吃饭？'
  today='如今 '+now.n+' 人，还没有粮仓。'
 }else if(dip)title='粮仓又有了余粮'
 if(at.t===w.t)today='眼下'+today.slice(2)
 return {title,body:intro+trough+today+detail}
}
export function reviewValley(w,start,now,floor){
 if(!start||!now.n)return null
 const {groups,hungry,low}=members(w)
 const account=books(w,groups,floor)
 const past=history(w,start,floor,now,hungry)
 const towns=[...groups.values()].sort((a,b)=>a.food*b.n-b.food*a.n||b.n-a.n||a.id-b.id)
 const rank=towns.filter(g=>g.id)
 for(const g of towns){
  g.bins.sort((a,b)=>b.stock-a.stock||a.p-b.p)
  if(g.bins.length)g.p=g.bins[0].p
  g.stores=g.bins.length
  g.bins=g.bins.slice(0,5)
 }
 // Keep the side panel cheap even for hundreds of hamlets. Include both
 // extremes and the size of the omitted middle, never an invented total.
 const rows=rank.length>12?[...rank.slice(0,6),...rank.slice(-6)]:rank
 return {...tell(w,now,past,rank,hungry,floor),now,hungry,low,account,past,
  rows,count:rank.length,alone:groups.get(0)?.n||0}
}
