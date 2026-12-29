// A forecast belongs to one granary. No references to remote inventories.
// People can contribute a first-hand sighting or receipt when physically at
// the gate. A passer-by may read the marks, distrust them, or arrive too late.
import {dist,near} from './web/land.js'
import {relation} from './social.mjs'
import {log} from './rules.mjs'

function post(g,t,p,n,a,site,at){
 if(p===site||t>at||at-t>96||dist(p,site)>36||dist(p,site)<5)return
 const h=g.hints.find(x=>x.p===p)
 if(h&&h.t>=t)return
 if(!h&&n<8)return
 const latest={p,n,t,at,by:a.id,life:a.life,who:a.name}
 if(h)Object.assign(h,latest)
 else g.hints.push(latest)
}
function contribute(w,g,a,p){
 if(a.dead||a.kind!=='human'||dist(a.p,p)>1||a.trait==='谨慎'&&a.food<18)return
 for(const x of a.receipts||[])post(g,x.t,x.p,x.n,a,p,w.t)
 for(const x of a.memory)if(x.k==='house'&&x.building==='store'&&!x.source&&x.stock!=null)
  post(g,x.t,x.p,x.stock,a,p,w.t)
}
const fresh=(w,x)=>w.t-x.t<=96
export function checkStocks(w,s){
 if(w.fixedRoutines||!(w.river?.schema>=6)||!s.distribution)return
 const d=s.distribution,b=w.build[s.p]
 if(b?.kind!=='store'||d.tribe!==(b.clan||0))return
 const g=d.sign??={since:w.t,counts:[],hints:[],trips:0,arrivals:0,misses:0,history:[],load:{}}
 if(g.counts.length&&w.t-g.counts.at(-1).t<4)return
 g.counts.push({t:w.t,stock:b.stock})
 if(g.counts.length>7)g.counts.shift()
 const start=g.counts[0],elapsed=w.t-start.t
 const outflow=Math.max(0,start.stock-b.stock)
 g.hours=elapsed>=8&&outflow>0?Math.ceil(b.stock*elapsed/outflow):null
 if(!b.stock&&g.alarm)g.hours=0
 if(g.hours!=null&&g.hours<=72&&(!g.alarm||w.t-g.alarm>120)){
  g.alarm=w.t
  g.warnings=(g.warnings||0)+1
  log(w,'掌仓人看过账后，在仓前征集其他粮源的线索',0,'distribution',s.p)
 }
 if(!g.alarm||w.t-g.alarm>120)return
 if(w.t%12===0)g.load={}
 // Only those at the gate, including people who were actually served here.
 const ids=new Set(s.queue.slice(0,16).map(x=>x.id))
 for(const x of s.receipts)if(w.t-x.t<=4)ids.add(x.id)
 for(const id of ids)contribute(w,g,w.people[id-1],s.p)
 g.hints=g.hints.filter(x=>fresh(w,x)).sort((a,b)=>b.t-a.t||b.n-a.n||a.p-b.p).slice(0,10)
}
export function signView(w,s){
 const g=s?.distribution?.sign
 if(!g?.alarm)return
 return {alarm:g.alarm,last:g.counts.at(-1),start:g.counts[0],forecast:g.hours,trips:g.trips,arrivals:g.arrivals,misses:g.misses,
  notices:g.hints.filter(x=>fresh(w,x)&&x.n>0).slice(0,4),history:g.history.slice(0,4)}
}
export function lookForSign(w,a,chosen,remember){
 if(w.fixedRoutines||!(w.river?.schema>=6)||a.duty||a.guide||a.bag||a.load||a.relief?.trip||a.triedSign>=w.t)return
 if(chosen&&(!chosen.store||dist(a.p,chosen.p)>1))return
 const points=w.traffic?.points
 if(!points)return
 const sites=chosen?[chosen.p]:[a.p,...near(a.p)]
 for(const p of sites){
  const s=points[p],d=s?.distribution,g=d?.sign
  if(!g?.alarm||w.t-g.alarm>120||w.build[p]?.kind!=='store'||d.tribe!==(w.build[p].clan||0))continue
  const stock=w.build[p].stock
  if(chosen&&stock>Math.max(6,Math.ceil(.86*s.queue.length)))continue
  let best,score=-Infinity,source
  for(const x of g.hints){
   if(!fresh(w,x)||x.n<6||x.by===a.id||a.study?.bad?.includes(x.by))continue
   const distance=dist(a.p,x.p)
   if(distance<=a.sight||distance>a.food/1.1+a.hp/4-2||distance>36)continue
   if(a.failedSupply?.p===x.p&&a.failedSupply.until>w.t||a.relief?.avoid.some(z=>z.p===x.p&&w.t-z.t<36))continue
   const friend=w.people[x.by-1]
   if(!friend||friend.life!==x.life)continue
   const r=relation(a,friend)
   if(r.trust<30||r.hate>=35||a.trait==='谨慎'&&r.trust<44&&a.food>18)continue
   const prev=a.memory.find(v=>v.k==='house'&&v.p===x.p)
   if(prev&&prev.t>=x.t)continue
   const sent=g.load[x.p]||0
   const rate=Math.min(50,x.n-sent*3)*.42+r.trust*.1-distance-(w.t-x.t)*.19-sent*2.1
   if(rate>score){score=rate;best=x;source=friend}
  }
  if(!best)continue
  const x=best
  a.triedSign=w.t+4
  remember(w,a,x.p,'house',source.id,{building:'store',t:x.t,stock:x.n})
  const h=a.memory.find(m=>m.k==='house'&&m.p===x.p&&m.source===x.by)
  if(!h||h.until<w.t||h.how&&a.food>=12)continue
  const r=a.relief??={first:w.t,missing:0,questions:0,success:0,guided:0,misses:0,recent:[],avoid:[]}
  const ticket=++g.trips
  g.load[x.p]=(g.load[x.p]||0)+1
  const line={t:w.t,to:x.p,by:x.by,actor:a.id,name:a.name,ticket}
  g.history.unshift(line)
  if(g.history.length>12)g.history.pop()
  r.trip={p:x.p,t:w.t,from:a.p,by:x.by,byLife:x.life,seen:x.t,n:x.n,food:Math.floor(a.food),gate:p,sourceBorn:d.born,ticket}
  return {p:x.p,store:true,fromMark:p,why:'粮仓快空了，按'+x.who+'在仓前留下的路标另找粮食'}
 }
}
// Only the observer tally sees arrivals. A distant granary does not get
// these results for free. No decisions above use arrival or miss counters.
export function countTrip(w,x,result){
 if(x.gate==null)return
 const d=w.traffic?.points[x.gate]?.distribution
 if(!d?.sign||d.born!==x.sourceBorn)return
 const g=d.sign,h=g.history.find(v=>v.ticket===x.ticket)
 if(h){h.end=w.t;h.result=result}
 if(result==='领到粮')g.arrivals++
 if(result==='受阻'||result==='扑空')g.misses++
}
