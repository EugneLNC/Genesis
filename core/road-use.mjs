// Cargo surveys are separate from the warehouse FIFO and all six victory
// books. An invoice proves carriage to the counter, never final consumption.
// Trips are short, local records. No subscriptions on map cells or actor refs.
const enabled=w=>w.river?.schema>=81&&w.river.play!=='sandbox'&&!!w.river.age
const goods=['stock','wood','stone']
const occupations={收割:'农夫',拾穗:'采集者',拾蛋:'牧人',挤奶:'牧人',觅食:'采集者',捕鱼:'渔人',采木:'伐木者',采石:'石工'}
const cargo=(a,i)=>i===0?a.bag:i===1?a.wood:a.stone
const carry=(w,a,role)=>({source:a.p,t:w.t,life:a.life,g:a.tribe,role,trail:[],via:[]})
const present=(w,a,x)=>x.g===a.tribe&&x.life===a.life&&!a.dead&&w.t-x.t<=120
const keep=(q,x,n)=>{q.push(x);if(q.length>n)q.shift()}
const roads=j=>j?.status==='落成'&&(j.kind==='铺路'||j.kind==='架桥')
const cell=(w,g)=>{
 const v=w.river.age
 if(!g||w.river.advanced.includes('道路'))return
 return (v.progress.道路??={})[g]??={amount:0,people:{},roles:{},life:{},days:{},trips:{},steps:0,count:0}
}

// A carried item can pass many road tiles. Keep a short loop-erased approach
// to the store and the individual public works that served that same trip.
function trace(w,x,p,j){
 if(p===x.source){x.trail.length=0;x.via.length=0;return}
 const back=x.trail.lastIndexOf(p)
 if(back>=0){
  x.trail.length=back
  x.via=x.via.filter(v=>x.trail.includes(v.p))
 }
 keep(x.trail,p,10)
 if(j&&!x.via.some(v=>v.job===j.id))keep(x.via,{job:j.id,ix:w.river.useIndex[p],p,at:w.t},5)
}
export function roadStep(w,a,p,site){
 if(!enabled(w)||!a.tribe)return
 const j=roads(site)?site:null
 if(j){
  const s=cell(w,a.tribe)
  if(s)s.steps++
 }
 const pack=a.roadPack
 if(pack)for(const k of goods){
  const x=pack[k]
  if(x&&present(w,a,x))trace(w,x,p,j)
 }
 if(a.duty){
  const m=w.civic.parties.find(q=>q.id===a.duty&&q.lead===a.id&&!q.done)
  const x=m?.roadLoad
  if(x&&present(w,a,x)&&m.cargo[x.k]>0)trace(w,x,p,j)
 }
}

function localCounter(w,g,a,x,k,n){
 if(g.p!==a.p||w.fixedRoutines)return
 const book=counter(g)
 const prior=book.rows.at(-1)
 // Several material lines at the same counter constitute just one journey.
 if(prior&&prior.t===w.t&&prior.id===a.id&&prior.life===a.life){
  prior.n+=n
  return
 }
 const row={t:w.t,id:a.id,life:a.life,n,k,source:x.source,trail:x.trail.slice()}
 keep(book.rows,row,48)
 for(const check of book.pending){
  if(x.t<check.end||w.t>check.until)continue
  const hits=check.options.filter(q=>touches(q,row))
  for(const q of hits){
   if(q.p===check.built&&!x.via.some(v=>v.job===check.job))continue
   q.after++
   q.last={t:w.t,id:a.id,p:q.path.find(p=>row.trail.includes(p)),k,n}
  }
 }
}
function received(w,a,x,k,n,mission=0){
 if(!present(w,a,x)||!n||!x.trail.length||x.source===a.p)return
 const g=w.civic.groups[a.tribe]
 if(!g||g.extinct)return
 if(w.build[a.p]?.clan===g.id)localCounter(w,g,a,x,k,n)
 const r=w.river
 let last
 for(const v of x.via){
  const j=r.works[v.ix]
  if(!j||j.id!==v.job||j.end>v.at||j.ruin<=v.at)continue
  const book=j.carriage??={trips:0,units:0}
  const slip={id:a.id,g:a.tribe,life:a.life,k,n,source:x.source,load:x.t,project:j.id,p:v.p,pass:v.at,t:w.t,depot:a.p,mission}
  if(book.last?.t!==w.t||book.last?.id!==a.id)book.trips++
  book.units+=n
  book.last=slip
  if(v.at>r.age.start&&x.t>r.age.start)last=slip
 }
 // The public work keeps old business, but a shipment crossing the age
 // boundary cannot start a streak in its successor.
 if(!last)return
 const s=cell(w,a.tribe)
 if(!s)return
 const id=a.id
 if(s.life[id]!==a.life){
  s.life[id]=a.life;s.trips[id]=0;s.people[id]=0
 }
 if(s.last?.id!==id||s.last.t!==w.t){
  s.trips[id]++;s.count++
 }
 s.amount+=n;s.people[id]+=n;s.roles[x.role]=1
 s.days[Math.floor((w.t-r.age.start-1)/24)]=1
 s.last=last
}

// Tag only proven harvest, catches and extraction. In a mixed pack the old
// items come out first. A discrepancy (e.g. a gift before settlement) drops
// the uncertain tag rather than pretending it reached a warehouse.
export function roadTask(w,z,before){
 if(!enabled(w))return
 const a=z.a
 if(!a.tribe||a.dead){if(a.roadPack)a.roadPack=undefined;return}
 const role=occupations[z.action]
 let pack=a.roadPack
 if(!pack&&!role)return
 for(let i=0;i<3;i++){
  const k=goods[i],after=cargo(a,i),delta=after-before[i]
  let x=pack?.[k]
  if(x&&(!present(w,a,x)||x.total!==before[i]))x=pack[k]=null
  if(!delta)continue
  if(delta>0){
   const recovered=role&&(i===0?z.action!=='采木'&&z.action!=='采石':z.action===(i===1?'采木':'采石'))
   if(!x&&recovered&&!z.guided&&!a.guide&&!a.duty){
    pack??=a.roadPack={}
    pack[k]={...carry(w,a,role),skip:before[i],n:delta,total:after}
   }else if(x)x.total=after
   continue
  }
  if(!x)continue
  const n=Math.min(x.n,Math.max(0,-delta-x.skip))
  x.skip=Math.max(0,x.skip+delta);x.total=after;x.n-=n
  if(!x.n)pack[k]=null
  if(!n||z.guided||a.guide||a.duty||!(i===0?z.action==='入仓'||z.action==='运粮入仓':z.action==='交存材料'))continue
  const slip=w.traffic?.points[a.p]?.receipts?.[0]
  if(slip?.t===w.t&&slip.id===a.id&&slip.life===a.life&&slip.result==='完成'&&
    !slip.mission&&slip[i===0?'delta':k]===-delta&&w.build[a.p]?.clan===a.tribe)
   received(w,a,x,k,n)
 }
 if(pack&&!pack.stock&&!pack.wood&&!pack.stone)a.roadPack=undefined
}

// Debit and receipt are at two different physical counters. The outward and
// return legs of a barter use different manifests, even on the same road.
export function roadFreight(w,b,m,k,delta){
 if(!enabled(w)||!m?.lead||!m.id)return
 const a=w.people[m.lead-1]
 if(!a||a.dead||a.life!==m.life||a.tribe!==m.from||a.duty!==m.id||w.build[a.p]!==b)return
 if(delta<0){
  m.roadLoad={...carry(w,a,m.payment?'商旅':'运粮人'),k,n:-delta,from:b.clan}
  return
 }
 const x=m.roadLoad
 m.roadLoad=undefined
 if(!x||x.k!==k||x.from===b.clan||delta>x.n||!(m.cargo?.[k]>=delta))return
 const ticket=w.civic.groups[b.clan]?.freight?.lots?.[m.id]
 if(!ticket||ticket.t!==w.t||ticket.loaded!==x.t||ticket.n!==delta||ticket.material!==k||ticket.loop)return
 received(w,a,x,k,delta,m.id)
}

export function roadEvidence(s,ids){
 const days=Object.keys(s.days||{}).length
 const guide=ids.find(id=>s.trips?.[id]>=2)
 return {road:true,days,canTeach:!!guide,guide:guide||0,delivered:s.amount,steps:s.steps||0,trips:s.count||0,
  changed:days>=2&&Object.keys(s.roles).length>=2&&s.amount>0,last:s.last}
}

// Compare only the road sites already seen by local surveyors and tied
// under the active planning code. Nothing here selects an unseen site,
// approves construction, or changes another community's choices.
const counter=g=>{
 if(g.roadBook?.p!==g.p)g.roadBook={p:g.p,rows:[],checks:[],pending:[],edition:0}
 return g.roadBook
}
const touches=(q,row)=>q.path.some(p=>row.trail.includes(p))
const held=new WeakSet()
// Comparison tool. Never serialized, never reached through a player action.
export function freezeRoadChoices(w,hold=true){if(hold)held.add(w);else held.delete(w)}
const features={trips:'交货趟数',people:'送货人数',units:'入库件数',recent:'最近一天的交货趟数',days:'有货送达的天数',sources:'独立货源数'}
export const roadCode=rule=>rule?'x => x.'+rule.key+' >= '+rule.floor+' ? x.'+rule.key+' : 0':'x => 0'
function best(list,rule){
 let first=list[0],v=0
 if(rule)for(const x of list){
  const n=x[rule.key]
  if(n>=rule.floor&&n>v){v=n;first=x}
 }
 return first
}
export function roadAgenda(w,g,options,sites,priority){
 if(!enabled(w)||w.fixedRoutines||priority?.kind!=='铺路')return
 const b=counter(g)
 const recent=b.rows.filter(x=>x.t<=w.t&&w.t-x.t<=72)
 const list=[]
 for(const q of options){
  if(q.kind!=='铺路'||q.score!==priority.score)continue
  const site=sites.find(x=>x.kind===q.kind&&x.p===q.p)
  const x={p:q.p,path:site.path||[q.p],after:0}
  const rows=recent.filter(row=>touches(x,row))
  Object.assign(x,{trips:rows.length,people:new Set(rows.map(u=>u.id)).size,units:rows.reduce((n,u)=>n+u.n,0),
   recent:rows.filter(u=>w.t-u.t<=24).length,days:new Set(rows.map(u=>Math.floor((w.t-u.t)/24))).size,
   sources:new Set(rows.map(u=>u.source)).size})
  list.push(x)
 }
 if(list.length<2)return
 const current=held.has(w)?null:b.rule
 const next=best(list,current)
 return {default:priority.p,p:next.p,options:list,edition:b.edition,code:roadCode(current),
  reason:b.change||null,switched:next.p!==priority.p,...(held.has(w)?{held:true}:{})}
}
export function openRoadSurvey(w,g,e,j){
 if(!enabled(w)||w.fixedRoutines||!e.road||j.kind!=='铺路'||j.status!=='落成'||j.home!==g.p)return
 const book=counter(g)
 book.pending.push({job:j.id,ix:w.river.useIndex[j.p],built:j.p,t:e.t,end:w.t,until:w.t+48,
  options:e.road.options.map(q=>({...q})),edition:e.road.edition})
}
// A supplier can put a less crowded lane on the list, but a neighbour must
// still have personally seen a buildable tile. No new motion or map search.
export function reportedLanes(w,g){
 const reports=new Map()
 if(!enabled(w)||g.roadBook?.p!==g.p||w.fixedRoutines)return reports
 for(const row of g.roadBook.rows){
  if(w.t-row.t>72||row.t>w.t)continue
  for(const p of row.trail)reports.set(p,(reports.get(p)||0)+1)
 }
 return reports
}
// Optimize a small, transparent conditional program on actual, disjoint
// post-construction windows. A missed visit is not a loss: there must be
// positive counter evidence for an alternative. Ties preserve the old law.
function learn(book,x,t){
 const got=x.options.find(q=>q.p===x.built)
 const alt=x.options.filter(q=>q.p!==x.built).sort((a,b)=>b.after-a.after)[0]
 const verdict={t,end:x.end,until:x.until,built:x.built,other:alt.p,actual:got.after,alternative:alt.after,
  last:got.last||null,otherLast:alt.last||null,edition:book.edition}
 const seen=x.options.some(q=>q.after>=2)
 verdict.finding=!seen?'货单还不够':alt.after>got.after?'货物常从别处来':alt.after===got.after?'两条路交货同样多':'本路交货更多'
 if(!seen)return verdict
 keep(book.checks,x,6)
 const assess=rule=>book.checks.reduce((n,c)=>n+best(c.options,rule).after,0)
 const before=assess(book.rule)
 // Reopen a rule only after its own out-of-sample miss.
 if(best(x.options,book.rule).after>=Math.max(got.after,alt.after))return verdict
 let score=before,preferred=book.rule
 const cases=[null]
 for(const key of Object.keys(features))for(let floor=1;floor<=3;floor++)cases.push({key,floor})
 for(const rule of cases){
  const value=assess(rule)
  if(value>score&&best(x.options,rule).after>best(x.options,book.rule).after){
   score=value;preferred=rule
  }
 }
 if(score>before){
  const change={t,job:x.job,built:x.built,other:alt.p,before,score,n:book.checks.length,
   edition:++book.edition,prior:roadCode(book.rule),code:roadCode(preferred),received:got.after,bypassed:alt.after,
   name:preferred?'先比'+features[preferred.key]+'，至少 '+preferred.floor:'恢复先看人流'}
  book.rule=preferred
  verdict.change=change;book.change=change
 }
 return verdict
}
export function checkRoads(w,g){
 if(!enabled(w)||w.fixedRoutines||g.roadBook?.p!==g.p||!g.roadBook?.pending?.length)return
 const book=g.roadBook
 while(book.pending.length&&book.pending[0].until<w.t){
  const x=book.pending.shift()
  const j=w.river.works[x.ix]
  if(!j||j.id!==x.job||j.ruin<=x.until)continue
  const check=learn(book,x,w.t)
  j.roadCheck=check
  const e=g.survey?.attempts.find(q=>q.job===x.job)
  if(e)e.roadCheck=check
 }
}
