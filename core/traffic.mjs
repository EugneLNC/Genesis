import {dist,near,tile,valid,xy} from './web/land.js'
import {stepPrice} from './atlas.mjs'
import {usedRoad} from './works.mjs'
import {reviewLine,pairRation} from './line.mjs'
import {checkStocks,signView} from './grain-signs.mjs'

// Ticket order and usage are part of the simulation. Camera position, client
// frame rate and inspection must have no influence on them.
const capacity={store:2,bridge:1,market:2,gate:2}
const labels={store:'粮仓',bridge:'桥头',market:'集市',gate:'城门'}
const storeJobs=new Set(['入仓','运粮入仓','取粮','取种','取饲料','交存材料'])
const person=(w,id)=>w.people[id-1]?.id===id?w.people[id-1]:w.people.find(a=>a.id===id)
const walkable=(w,p)=>{if(!valid(p))return false;const k=tile(w,p);return k>=3&&k<7}
const grade=n=>n>=18?3:n>=9?2:n>=4?1:0
const sessions=new WeakMap()

export function enableTraffic(w){
 if(w.traffic)return
 w.traffic={seq:0,wear:{},points:{},bridges:{},waits:0,rerouted:0}
 // Story setup may already have opened a bridge in round zero.
 for(const e of w.script?.events||[])if(e.done&&e.op==='架桥'){
  const p=xy(128,128+Number(e.v[0]))
  if(w.tiles[p]===3)w.traffic.bridges[p]=1
 }
 sync(w)
}
function notice(w,a,s,action,result,wait,delta=0){
 a.lastTransit={t:w.t,p:s.p,kind:s.kind,action,result,wait,delta}
}
function drop(w,s){
 for(const entry of s.queue){
  const a=person(w,entry.id)
  if(a&&!a.dead&&a.life===entry.life)notice(w,a,s,entry.action,'目标消失',w.t-entry.since)
 }
 delete w.traffic.points[s.p]
}
export function storyBridge(w,p,open){
 if(!w.traffic)return
 if(open)w.traffic.bridges[p]=1
 else{
  delete w.traffic.bridges[p]
  delete w.traffic.wear[p]
  if(w.traffic.points[p])drop(w,w.traffic.points[p])
 }
 sync(w)
}
function exists(w,s){
 const b=w.build[s.p]
 if(!walkable(w,s.p))return false
 if(s.owner){
  const g=w.civic?.groups[s.owner]
  return !b&&g&&!g.extinct&&g.p===s.hub&&w.build[g.p]?.kind==='store'&&
   (s.kind==='gate'?g.tier==='城市':g.market>0||g.tier==='城市')
 }
 if(!b)return s.kind==='bridge'&&w.traffic.bridges[s.p]&&w.tiles[s.p]===3
 return b.kind===s.kind&&b.counterSerial===s.serial
}
function openSite(w,p,kind,extra){
 return w.traffic.points[p]={p,kind,capacity:capacity[kind],queue:[],receipts:[],served:0,hour:w.t,...extra}
}
function sync(w,buildings=Object.keys(w.build)){
 const {points,bridges,wear}=w.traffic
 for(const p in points)if(!exists(w,points[p]))drop(w,points[p])
 for(const k of buildings){
  const b=w.build[k]
  if(!b||!Object.hasOwn(capacity,b.kind)||points[k]||!walkable(w,+k))continue
  b.counterSerial=++w.traffic.seq
  openSite(w,+k,b.kind,{serial:b.counterSerial})
 }
 for(const p in bridges){
  if(w.tiles[p]!==3){delete bridges[p];continue}
  if(!points[p]&&!w.build[p])openSite(w,+p,'bridge')
 }
 // A market forms on the busiest approach to an active trading centre.
 // A city can staff a gate only after a real approach road has formed.
 for(const g of Object.values(w.civic?.groups||{})){
  if(g.extinct||w.build[g.p]?.kind!=='store'||!(g.market>0||g.tier==='城市'))continue
  function post(kind,sites){
   let best,score=-1
   for(const p of sites){
    const s=points[p]
    if(s?.kind===kind&&s.owner===g.id)return
    if(s||w.build[p]||!walkable(w,p))continue
    const count=wear[p]||0
    if(count>score){score=count;best=p}
   }
   if(best!==undefined&&(kind==='market'||grade(score)))openSite(w,best,kind,{owner:g.id,hub:g.p})
  }
  post('market',near(g.p))
  if(g.tier==='城市'){
   const edge=[]
   for(let i=-4;i<=4;i++)for(const side of [-1,1]){
    const p=g.p+i+side*(4-Math.abs(i))*256
    if(dist(p,g.p)===4)edge.push(p)
   }
   post('gate',edge)
  }
 }
}

// The only persistent data are small counters and real tickets. Rebuild the
// per-hour indices after loading rather than serializing actor references.
export function beginTraffic(w,plans,buildings){
 if(!w.traffic)return
 const {points,wear}=w.traffic
 if(w.t%24===0)for(const p in wear){
  if(!walkable(w,+p)||(wear[p]-=2)<=0)delete wear[p]
 }
 sync(w,buildings)
 const intents=new Map(),tickets=new Map(),grants=new Map(),crowd=new Map()
 sessions.set(w,{hour:w.t,intents,tickets,grants,crowd})
 for(const z of plans)intents.set(z.a.id,z)
 for(const s of Object.values(points)){
  if(s.hour!==w.t){s.served=0;s.hour=w.t}
  if(!s.queue.length)continue
  s.queue=s.queue.filter(entry=>{
   const z=intents.get(entry.id),a=z?.a
   if(!a||a.life!==entry.life||a.hp<=0||dist(a.p,s.p)>1||entry.t<w.t-1)return false
   if(entry.mission){
    if(a.duty!==entry.mission||z.mission?.id!==entry.mission)return false
   }else if(z.action!==entry.action)return false
   else if(s.kind==='store'&&z.target!==s.p){
    if(z.sawMark===s.p)return false
    if(w.epoch===1||!canDivert(z)||!a.memory.some(m=>m.p===s.p&&usable(w,z,m)))return false
    z.target=s.p
    z.reason='这处粮仓仍有货，保留已经排到的位置'
   }
   tickets.set(entry.id,entry)
   return true
  })
 }
 if(w.epoch!==1)balance(w,plans,tickets)
 if(w.river?.schema>=5)for(const s of Object.values(points)){
  reviewLine(w,s)
  if(s.distribution)checkStocks(w,s)
 }
}
export function endTraffic(w){
 if(!w.traffic)return
 for(const s of Object.values(w.traffic.points)){
  if(!exists(w,s)){drop(w,s);continue}
  if(s.queue.length)s.queue=s.queue.filter(entry=>{
   const a=person(w,entry.id)
   return entry.t===w.t&&a&&!a.dead&&a.hp>0&&a.life===entry.life&&dist(a.p,s.p)<=1&&(!entry.mission||a.duty===entry.mission)
  })
 }
 sessions.delete(w)
}

export function trafficCost(w,p){
 if(!w.traffic)return 0
 const s=w.traffic.points[p]
 const crowd=sessions.get(w)?.crowd.get(p)||0
 return Math.min(.8,crowd*.18)-.27*grade(w.traffic.wear[p])+
  (s&&s.kind!=='store'?Math.min(1.5,s.queue.length/s.capacity):0)
}
// Keep the original dispatch rule for reproducible first-edition replays.
function storeDelay(w,a,p){
 if(!w.traffic||dist(a.p,p)>5)return 0
 const s=w.traffic.points[p]
 if(!s?.queue.length)return 0
 const place=s.queue.findIndex(e=>e.id===a.id)
 return Math.floor((place<0?s.queue.length:place)/s.capacity)
}
// If another visible, accessible granary can serve us sooner, leave the
// original queue. Unseen depots do not broadcast stock or congestion.
export function divert(w,z){
 const {a,action,target}=z
 if(!w.traffic||!storeJobs.has(action)||z.civic||z.guided||z.policyChoice||z.e?.action)return z
 const delay=storeDelay(w,a,target)
 if(!delay)return z
 let best=target,cost=dist(a.p,target)+delay
 for(const m of a.memory){
  if(m.p===target||m.k!=='house'||m.building!=='store'||m.t!==w.t||m.source||m.clan&&m.clan!==a.tribe)continue
  if(action==='取粮'&&!(m.stock>0)||['取种','取饲料'].includes(action)&&!(m.stock>2))continue
  const d=dist(a.p,m.p)+storeDelay(w,a,m.p)
  if(d<cost){best=m.p;cost=d}
 }
 if(best===target)return z
 const s=w.traffic.points[target],entry=s.queue.find(e=>e.id===a.id)
 notice(w,a,s,action,'改道',entry?w.t-entry.since:0)
 w.traffic.rerouted++
 return {...z,target:best,reason:'仓前队伍太长，换到眼前更快的粮仓'}
}
function canDivert(z){
 return storeJobs.has(z.action)&&!z.civic&&!z.guided&&!z.policyChoice&&!z.agencyAction&&!z.e?.action
}
function usable(w,{a,action},m){
 return m.k==='house'&&m.building==='store'&&m.t===w.t&&!m.source&&(!m.clan||m.clan===a.tribe)&&
  (action==='取粮'?m.stock>0:action==='取种'||action==='取饲料'?m.stock>2:true)
}
// Estimate wait from those already queued and the approaches visible this
// hour. Without the second term, everybody switches queues simultaneously.
function balance(w,plans,tickets){
 const points=w.traffic.points,load=new Map(),rank=new Map(),changed=new Set()
 for(const s of Object.values(points))if(s.kind==='store'&&s.queue.length){
  load.set(s.p,s.queue.length)
  for(let i=0;i<s.queue.length;i++)rank.set(s.queue[i].id,i)
 }
 for(const z of plans){
  const {a,target,action}=z
  if(!canDivert(z)||points[target]?.kind!=='store'||dist(a.p,target)>5)continue
  const slot=rank.get(a.id),pending=load.get(target)||0
  const delay=Math.floor((slot??pending)/points[target].capacity)
  let best=target,cost=dist(a.p,target)+delay
  if(delay)for(const m of a.memory){
   if(m.p===target||!usable(w,z,m)||points[m.p]?.kind!=='store')continue
   const d=dist(a.p,m.p)+Math.floor((load.get(m.p)||0)/points[m.p].capacity)
   if(d>=cost)continue
   // Check reachability in sight; a short straight line can cross a river.
   const seen=new Set([a.p])
   for(const p of seen){
    if(seen.has(m.p))break
    for(const q of near(p))if(dist(q,a.p)<=5&&walkable(w,q))seen.add(q)
   }
   if(seen.has(m.p)){best=m.p;cost=d}
  }
  if(slot===undefined||best!==target)load.set(best,(load.get(best)||0)+1)
  if(best===target)continue
  if(slot!==undefined){
   notice(w,a,points[target],action,'改道',w.t-tickets.get(a.id).since)
   load.set(target,pending-1)
   changed.add(target)
   tickets.delete(a.id)
  }
  w.traffic.rerouted++
  z.target=best
  z.reason='仓前队伍太长，换到眼前更快的粮仓'
 }
 for(const p of changed)points[p].queue=points[p].queue.filter(e=>tickets.has(e.id))
}
function admit(w,s,a,action,mission){
 const ctx=sessions.get(w)
 if(!ctx||ctx.hour!==w.t)throw Error('交通结算必须在本时计划内进行')
 if(a.hp<=0||a.dead||a.lastTransit?.t===w.t&&a.lastTransit.p===s.p&&a.lastTransit.result==='完成')return null
 let entry=ctx.tickets.get(a.id)
 if(entry&&entry.p===s.p&&entry.action===action&&entry.mission===mission){
  if(entry.t===w.t)return null
 }else{
  entry={p:s.p,id:a.id,life:a.life,action,since:w.t,mission}
  s.queue.push(entry)
  ctx.tickets.set(a.id,entry)
 }
 entry.t=w.t
 const remaining=s.capacity-s.served
 // Reserve the first places for yesterday's queue even if the rotating
 // actor order processes a newer arrival first.
 for(let i=0;i<remaining&&i<s.queue.length;i++)if(s.queue[i]===entry){
  s.queue.splice(i,1)
  s.served++
  return entry
 }
 w.traffic.waits++
 a.act='排队 · '+labels[s.kind]
 notice(w,a,s,action,'排队',w.t-entry.since)
 return null
}
function record(w,s,a,entry,delta=0,wood=0,stone=0,result='完成'){
 notice(w,a,s,entry.action,result,w.t-entry.since,delta)
 s.receipts.unshift({...a.lastTransit,id:a.id,life:a.life,name:a.name,mission:entry.mission||0,wood,stone})
 if(s.receipts.length>12)s.receipts.pop()
}

// Look for a visible bypass, never teleport to a different bank. If there
// isn't one, keep our place in line even after a long wait.
function bypass(w,a,blocked,goal){
 if(!valid(goal)||goal===blocked)return
 const seen=new Map([[a.p,null],[blocked,null]])
 for(const [p,step] of seen){
  if(p===blocked)continue
  for(const q of near(p)){
   if(seen.has(q)||dist(a.p,q)>5||!walkable(w,q))continue
   const s=w.traffic.points[q]
   if(s&&(s.queue.length||s.served>=s.capacity))continue
   const first=step??q
   if(dist(q,goal)<dist(a.p,goal))return first
   seen.set(q,first)
  }
 }
}
export function moveTo(w,a,q){
 if(!w.traffic){a.p=q;return true}
 const ctx=sessions.get(w),z=ctx?.intents.get(a.id)
 if(!z||dist(a.p,q)!==1||!walkable(w,q)||a.dead||a.hp<=0)return false
 if(w.river&&a.restUntil>=w.t){a.act='跋涉';z.reason='翻山或穿过湿地需要多走一段时间';return false}
 let s=w.traffic.points[q]
 if(s&&s.kind!=='store'){
  const prior=ctx.tickets.get(a.id)
  if(prior?.p===q&&w.t-prior.since>=2&&s.queue.indexOf(prior)>=s.capacity){
   const alt=bypass(w,a,q,z.guided?a.guide?.dest:z.target)
   if(alt!==undefined){
    notice(w,a,s,z.action,'改道',w.t-prior.since)
    w.traffic.rerouted++
    q=alt;s=w.traffic.points[q]
   }
  }
 }
 if(s&&s.kind!=='store'){
  const pass=admit(w,s,a,z.action,z.mission?.id)
  if(!pass)return false
  record(w,s,a,pass)
 }else if(s&&z.target===q&&storeJobs.has(z.action)){
  const pass=admit(w,s,a,z.action)
  if(!pass)return false
  ctx.grants.set(a.id,pass)
 }
 if(a.kind==='human'){
  const t=w.traffic
  if(w.river){stepPrice(w,a,q);usedRoad(w,a,q)}
  t.wear[q]=Math.min(32,(t.wear[q]||0)+1)
  ctx.crowd.set(q,(ctx.crowd.get(q)||0)+1)
 }
 a.p=q
 return true
}

// Only the transaction performed at the counter changes stock. No goods are
// removed while queuing; all original stock, ownership and treaty checks run
// against the state at service time, including the very last available ration.
export function atCounter(w,a,p,action,perform,mission){
 if(!w.traffic)return perform()
 const s=w.traffic.points[p],b=w.build[p]
 if(!s||s.kind!=='store'||!exists(w,s))return
 if(a.p!==p||a.dead||a.hp<=0)return
 const grants=sessions.get(w)?.grants
 const entry=grants?.get(a.id)||admit(w,s,a,action,mission)
 if(!entry)return
 grants.delete(a.id)
 const grain=b.stock,wood=b.wood||0,stone=b.stone||0,bag=a.bag
 perform()
 if(action==='取粮'&&b.stock<grain&&s.distribution)pairRation(w,s,a,entry,bag)
 const delta=b.stock-grain,dw=(b.wood||0)-wood,ds=(b.stone||0)-stone
 const result=delta||dw||ds?'完成':mission?'未成交':
  a.act==='等待领粮许可'||b.clan&&b.clan!==a.tribe?'无权领用':
  ['取粮','取种','取饲料'].includes(action)?'无粮':'未交付'
 record(w,s,a,entry,delta,dw,ds,result)
}
export function marketApproach(w,m){
 if(!w.traffic||!m.payment||m.stage!=='去程'||m.checkedIn)return
 for(const p of near(m.p)){
  const s=w.traffic.points[p]
  if(s?.kind==='market'&&(!s.owner||s.owner===m.to)&&exists(w,s))return p
 }
}

function waiting(w,s){
 return s.queue.filter(e=>{
  const a=person(w,e.id)
  return a&&!a.dead&&a.life===e.life&&dist(a.p,s.p)<=1&&(!e.mission||a.duty===e.mission)
 })
}
export function trafficView(w){
 const t=w.traffic
 if(!t)return
 const roads=[],queues=[],sites=[]
 for(const p in t.wear){
  const n=grade(t.wear[p])
  if(n&&walkable(w,+p))roads.push([+p,n])
 }
 // Very large worlds send the busiest stretches. This cut never affects
 // routing, queues, local inspection or the data saved in a checkpoint.
 const roadCount=roads.length
 if(roads.length>4096){
  // Traffic wear saturates at 32. Stable buckets keep the same order as the
  // old full sort, without sorting ten thousand trails on each hourly frame.
  const groups=Array.from({length:33},()=>[])
  let overflow=false
  for(const path of roads){
   const n=t.wear[path[0]]
   if(!Number.isInteger(n)||n<0||n>32){overflow=true;break}
   groups[n].push(path)
  }
  if(overflow)roads.sort((a,b)=>t.wear[b[0]]-t.wear[a[0]])
  else{
   let at=0
   for(let n=32;n>=0&&at<4096;n--)for(const path of groups[n]){
    roads[at++]=path
    if(at===4096)break
   }
  }
  roads.length=4096
 }
 for(const s of Object.values(t.points))if(exists(w,s)){
  sites.push([s.p,s.kind,s.capacity])
  if(!s.queue.length)continue
  const q=waiting(w,s)
  if(q.length)queues.push([s.p,q.length,w.t-q[0].since])
 }
 return {roads,...(w.epoch===1?{}:{roadCount}),queues,sites,waits:t.waits,rerouted:t.rerouted}
}
export function trafficDetail(w,p){
 const s=w.traffic?.points[p]
 const wear=w.traffic?.wear[p]||0,level=grade(wear)
 if(!s)return level&&walkable(w,p)?{p,kind:'road',level,wear,capacity:0,served:0,queue:[],receipts:[]}:null
 if(!exists(w,s))return null
 const queue=waiting(w,s).map(e=>({id:e.id,name:person(w,e.id).name,action:e.action,wait:w.t-e.since}))
 return {p:s.p,kind:s.kind,level,wear,capacity:s.capacity,served:s.hour===w.t?s.served:0,queue,receipts:structuredClone(s.receipts),...(s.distribution?{ration:s.distribution.v,sign:signView(w,s)}:{})}
}
