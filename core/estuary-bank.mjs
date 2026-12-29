// A resident's own landings, missed casts and trips to find another meal.
// No read of a remote shoal, depot or berry patch is needed for a return trip.
import {dist,near,tile,valid} from './web/land.js'
import {walkCost} from './atlas.mjs'
import {moveTo} from './traffic.mjs'
import {routeBySight} from './path.mjs'
import {fishingChoice,beginFishingChoice,endFishingChoice,firstFisher} from './estuary-counsel.mjs'
import {priceWalks,estimateRoad,rememberRoad} from './estuary-steps.mjs'

const journal=a=>a.fishing?.life===a.life?a.fishing:null
const walkable=(w,p)=>{const k=tile(w,p);return k>=3&&k<7}
const sight=a=>a.sight||4
const fresh=(w,a,row)=>row&&row.life===a.life&&w.t<=row.until
const practice=b=>b.practice??={turned:0,ate:0,missedMeal:0,interrupted:0,spared:0,regrown:0,
 revisits:0,returned:0,unpaid:0,travel:0,timber:0,timberHours:0,timberDone:0,timberMade:0,timberFed:0}
function logTrip(w,a,p,tag,what,from,startP){
 const list=w.river.fishing.shifts??=[]
 list.unshift({t:w.t,id:a.id,life:a.life,name:a.name,p,tag,what,from,startP})
 if(list.length>16)list.pop()
}

// Walk to the bank, not a water tile. A narrow inlet can be two steps away
// as the crow flies yet unreachable from this shore. Search only the visible
// diamond. Price bogs, roads and queues before comparing several landings.
export function visibleBanks(w,a){
 const start=a.p,range=sight(a)
 const origin={p:start,cost:0},front=[origin],best=new Map([[start,origin]])
 while(front.length){
  let i=0
  for(let k=1;k<front.length;k++)if(front[k].cost<front[i].cost)i=k
  const [row]=front.splice(i,1)
  if(best.get(row.p)!==row)continue
  for(const p of near(row.p)){
   if(dist(start,p)>range||!walkable(w,p))continue
   const line=w.traffic?.points[p]
   const wait=line&&line.kind!=='store'?Math.floor(line.queue.length/Math.max(1,line.capacity)):0
   const cost=row.cost+walkCost(w,p)+wait
   if(cost>range+1||best.get(p)?.cost<=cost)continue
   const step={p,cost,first:row.first??p}
   front.push(step);best.set(p,step)
  }
 }
 const bank=p=>{
  let shore
  for(const q of near(p)){
   const row=best.get(q)
   if(row&&(!shore||row.cost<shore.cost))shore=row
  }
  return shore
 }
 bank.costTo=p=>best.get(p)?.cost
 return bank
}
function walk(w,a,next){
 const before=a.p
 if(valid(next)&&dist(before,next)===1&&walkable(w,next)&&moveTo(w,a,next)){
  const trail=a.trail??=[]
  trail.unshift(before);if(trail.length>6)trail.pop()
 }
}
export function approachBank(w,a,z){
 if(z.visit==null){walk(w,a,z.shore);return}
 const s=journal(a),book=w.river.fishing
 if(!s||!book)return
 if(!fresh(w,a,s.walk)||s.walk.p!==z.visit){
  const span=dist(a.p,z.target)
  s.walk={life:a.life,t:w.t,p:z.visit,from:a.p,bank:z.target,until:w.t+Math.min(40,span*2+10),route:{}}
  practice(book).revisits++
  logTrip(w,a,a.p,'回访','动身去以前捕到过鱼的水湾',z.seen,z.visit)
 }
 const route=s.walk.route
 if(Object.keys(route.ground||{}).length>360)delete route.ground
 walk(w,a,routeBySight(w,a,route,z.target))
 practice(book).travel++
}
// Off-screen, only a dated landing and the bank on which the fisher stood
// survive. A different meal, bad crossing, winter or a dry return can end it.
export function revisit(w,a,z){
 const s=journal(a)
 if(!s?.places?.length||a.food>=36||z.action!=='探索'||s.turn)return z
 let target,score=Infinity
 for(const m of s.places){
  const d=dist(a.p,m.p)
  if(d<=sight(a)||d>24||m.wait>w.t||w.t-m.t>288||!m.left||!valid(m.bank))continue
  const price=d+(w.t-m.t)/36-Math.min(3,m.wins)+(m.teacher?2:0)
  if(price<score){target=m;score=price}
  if(fresh(w,a,s.walk)&&s.walk.p===m.p){target=m;break}
 }
 if(!target||s.walk&&s.walk.p!==target.p)return z
 return {a,e:z.e,target:target.bank,visit:target.p,seen:target.t,angling:0,action:'回访水湾',emergency:true,
  reason:'手边没找到吃的，去第 '+target.t+' 时'+(target.teacher?'亲眼看见别人得鱼':'自己捕到鱼')+'的岸边看看'}
}

function alternative(w,a,z,known,delay,find){
 if(!Number.isFinite(known)||delay>=5||a.failedSupply?.p===z.target&&a.failedSupply.until>w.t)return
 const depot=z.action==='取粮'
 const m=a.memory.find(m=>m.p===z.target&&!m.source&&(depot?
  m.k==='house'&&m.stock>0&&(!m.clan||m.clan===a.tribe):m.k==='bean'||w.custom?.[m.k]?.food))
 if(!m||w.t-m.t>(depot?48:18))return
 const experience=journal(a)?.routes?.find(x=>x.p===m.p&&w.t-x.t<=96)
 if(experience&&!experience.fed&&m.t<=experience.t)return
 const walk=known<=sight(a)?(find||visibleBanks(w,a)).costTo(m.p):known
 if(walk==null)return
 const extra=experience?.fed?Math.max(0,experience.hours-experience.span):0
 const hours=Math.ceil(walk)+delay+(m.t===w.t?0:2)+Math.min(4,extra)
 if(hours>Math.min(16,Math.ceil(a.food/1.1+a.hp/4)-1))return
 if(priceWalks(w,a)){
  const prediction=estimateRoad(journal(a),w.t,m.p,z.action,known,Math.ceil(walk)+delay,w.t-m.t)
  return {p:m.p,span:known,seen:m.t,hours:prediction.hours,action:z.action,prediction,previous:hours}
 }
 return {p:m.p,span:known,seen:m.t,hours,action:z.action}
}
export function continuing(w,a,z){
 const s=journal(a),trip=s?.turn
 return fresh(w,a,trip)&&trip.goal===z.target&&trip.action===z.action
}
export function decideAtBank(w,a,z,best,shore,known,delay,i,craft,method,find){
 const s=journal(a),h=best.deep,r=s?.results[h]?.[i]
 const alt=alternative(w,a,z,known,delay,find),n=fresh(w,a,s?.run)?s.run.n:0
 // Estimate cost from this person's own record, with one success in two
 // imaginary casts as a neutral starting point. No hidden catch odds.
 const tries=((r?.n||0)+2)/((r?.ok||0)+1)
 const work=shore.cost+Number(craft)+tries
 const x={deep:!!h,thin:best.n===1,dry:!!s?.dry,failed:n>=2,proven:!!r?.ok,meal:!!alt,
  costly:!!r?.n&&!!alt&&work>=alt.hours,hungry:a.food<18||a.hp<42}
 const row={...fishingChoice(w,a,x),t:w.t,p:best.p,life:a.life,food:Math.floor(a.food),method,left:best.n}
 if(alt?.prediction){
  const forecast=alt.prediction
  const earlier=fishingChoice(w,a,{...x,costly:!!r?.n&&work>=alt.previous})
  const prior=row.v?earlier.way:firstFisher.table[earlier.i]
  row.estimate={fish:Math.round(work*10)/10,road:alt.hours,via:forecast.via,span:known,
   plain:forecast.costs[0],hours:forecast.costs,error:forecast.errors,
   action:z.action,priorCasts:r?.n||0,wins:r?.ok||0,prior,journeys:forecast.n,last:forecast.last,
   ...(n&&s.run.p===best.p?{miss:s.run.t}:{})}
 }
 if(!s||row.way==='试捕')return {row}
 const reserve=row.way==='留鱼'
 const text=reserve?'只剩一尾，先留着':x.failed?'接连失手 '+n+' 回，先收手':'再花时间试捕不划算'
 const what=alt?text+'，改去'+z.action:text+'，另寻食物'
 z.reason=what
 z.leaveBank={row,alt,what}
 return {left:true}
}

// Going for timber uses the ordinary harvest action, so a rival can take the
// tree first. The recommendation alone grants neither a log nor a tool.
export function seekTimber(w,a,z){
 const s=journal(a),r=s?.run
 if(!fresh(w,a,r)||r.n<2||a.wood||s.gear[1]||s.gear[2]||z.action!=='探索'||
  a.water<44||a.hp<46||a.food<12||r.work&&w.t-r.work.t>=8)return
 let tree,best=Infinity
 for(const m of a.memory){
  if(m.k!=='tree'||m.t!==w.t||m.source||r.work&&m.p!==r.work.tree)continue
  const d=dist(a.p,m.p)
  if(d>2||d>=best||d===2&&!near(a.p).some(q=>walkable(w,q)&&dist(q,m.p)===1))continue
  best=d;tree=m.p
 }
 if(tree==null)return
 return {a,e:z.e,target:tree,action:'采木',forGear:true,reason:'接连落空，手里也没渔具了，先去采木'}
}
function timberWork(w,a,z,s){
 const r=s.run,b=practice(w.river.fishing)
 if(!r.work){
  r.work={t:w.t,tree:z.target}
  b.timber++
  logTrip(w,a,z.target,'备木','停下试捕，动身采木做渔具',r.t,r.p)
 }
 b.timberHours++
 if(a.wood>0&&a.p===r.work.tree&&!r.work.taken){
  r.work.taken=w.t
  b.timberDone++
  logTrip(w,a,a.p,'得木','花了 '+(w.t-r.work.t+1)+' 小时采到木料',r.work.t,r.work.tree)
 }
}
export function madeGear(w,a,i){
 const r=journal(a)?.run,m=r?.work
 if(!fresh(w,a,r)||!m?.taken||m.equipped)return
 m.equipped=i
 practice(w.river.fishing).timberMade++
 logTrip(w,a,a.p,'成器','采木后亲手做了'+(i===1?'木叉':'鱼篓'),m.t,m.tree)
}

export function landed(w,a,p,bank,left,teacher){
 const s=journal(a),places=s.places??=[]
 const i=places.findIndex(x=>x.p===p),last=i<0?null:places.splice(i,1)[0]
 places.unshift({p,bank,left,t:w.t,wins:(last?.wins||0)+Number(!teacher),teacher})
 if(places.length>4)places.pop()
 if(!left)s.dry={p,t:w.t,observed:teacher}
}
export function castResult(w,z,won,outcome){
 const a=z.a,s=journal(a)
 if(!s)return
 const prior=fresh(w,a,s.run)?s.run:null
 if(won){
  if(prior?.work?.equipped===z.angling){
   practice(w.river.fishing).timberFed++
   logTrip(w,a,z.target,'新具得鱼','用这趟采木后做的渔具捕到了鱼',prior.work.t,prior.work.tree)
  }
  delete s.run
 }else s.run={life:a.life,t:w.t,p:z.target,n:1+(prior?.n||0),until:w.t+16,work:prior?.work}
 if(z.bankChoice){
  beginFishingChoice(w,a,z.bankChoice)
  endFishingChoice(w,a,z.bankChoice,won,outcome)
 }
}
function leave(w,z,s){
 const {row,alt,what}=z.leaveBank,a=z.a,b=practice(w.river.fishing)
 if(row.way==='留鱼'){
  if(s.saved?.p===row.p&&w.t-s.saved.t<24){
   if(!alt)return
  }else{
   s.saved={p:row.p,t:w.t}
   b.spared++
  }
 }
 const source=row.way==='留鱼'&&s.dry?s.dry:s.run
 logTrip(w,a,row.p,row.way,what,source?.t,source?.p)
 beginFishingChoice(w,a,row)
 if(!alt)return endFishingChoice(w,a,row,null,'留下末尾一尾，另寻食物')
 b.turned++
 s.turn={life:a.life,t:w.t,goal:alt.p,action:alt.action,until:w.t+Math.min(24,alt.hours*2+4),
  span:alt.span,row}
}
function reviewTurn(w,z,s){
 const a=z.a,r=s.turn,b=practice(w.river.fishing)
 const same=z.target===r.goal&&z.action===r.action
 // Delivery by someone else, a promise, or an unrelated later snack
 // cannot validate an intended trip to this particular patch or depot.
 const won=same&&a.p===r.goal&&(r.action==='取粮'?
  z.storeAt===r.goal||a.receipts?.some(m=>m.p===r.goal&&m.t===w.t):z.forageAt===r.goal)
 // Observations were made before moving. A step that has just brought a
 // berry into view is not yet evidence that someone else picked it.
 const seen=dist(a.from??a.p,r.goal)<=sight(a)
 const missing=seen&&!a.memory.some(m=>m.p===r.goal&&!m.source&&m.t===w.t&&
  (r.action==='取粮'?m.k==='house'&&m.stock>0:m.k==='bean'||w.custom?.[m.k]?.food))
 const failed=w.t>=r.until||a.failedSupply?.p===r.goal&&a.failedSupply.until>w.t||
  missing&&!same&&['探索','觅食','取粮'].includes(z.action)||same&&a.p===r.goal&&!(a.lastTransit?.t===w.t&&a.lastTransit.result==='排队')
 if(!won&&!failed&&(same||z.sleeping||z.breather))return
 const hours=w.t-r.t+1,result=won?true:failed?false:null
 const outcome=won?'改去'+r.action+'，第 '+hours+' 小时吃上了饭':failed?'改去'+r.action+'，过了 '+hours+' 小时仍没吃上':'途中接了别的事，没有核实这顿饭'
 if(won){b.ate++;delete s.run}
 else if(failed)b.missedMeal++
 else b.interrupted++
 if(result!=null){
  const records=s.routes??=[]
  records.unshift({p:r.goal,t:w.t,fed:result,hours,span:r.span})
  if(records.length>4)records.pop()
 }
 logTrip(w,a,a.p,won?'吃上了':failed?'没吃上':'中断',outcome,r.t,r.row.p)
 endFishingChoice(w,a,r.row,result,outcome)
 delete s.turn
}
function reviewVisit(w,z,s){
 const a=z.a,r=s.walk,b=practice(w.river.fishing)
 const won=s.last?.t===w.t&&s.last.ok&&s.last.p===r.p
 const following=z.visit===r.p||z.angling!=null&&z.target===r.p||z.sleeping||z.breather
 if(!won&&following&&w.t<r.until)return
 if(won)b.returned++
 else{
  b.unpaid++
  const m=s.places.find(x=>x.p===r.p)
  if(m)m.wait=w.t+36
 }
 logTrip(w,a,a.p,won?'旧湾得鱼':'旧湾未获',won?'回到旧湾，捕到了鱼':'这趟回访没能从旧湾带回鱼',r.t,r.from)
 delete s.walk
}
export function reviewBank(w,plans,shoal){
 for(const z of plans){
  const a=z.a,s=journal(a)
  if(!s)continue
  if(w.river?.schema>=27&&!w.fixedRoutines){
   rememberRoad(w,z,s)
   const row=z.leaveBank?.row||(s.last?.t===w.t?z.bankChoice:null)
   if(row?.estimate&&row.estimate.prior!==row.way){
    const e=row.estimate
    const what='先前会'+e.prior+'，估计'+e.action+'要 '+e.road+' 小时，捕到鱼约 '+e.fish+' 小时，改为'+row.way
    logTrip(w,a,row.p,'估脚程',what,e.miss,row.p)
   }
  }
  if(z.forGear&&s.run)timberWork(w,a,z,s)
  if(s.walk)reviewVisit(w,z,s)
  if(s.turn)reviewTurn(w,z,s)
  if(z.leaveBank){leave(w,z,s);if(s.turn)reviewTurn(w,z,s)}
  const mark=s.saved
  if(!mark||w.t<=mark.t||dist(a.p,mark.p)>sight(a))continue
  if(!a.memory.some(m=>m.p===mark.p&&m.k==='water'&&!m.source&&m.t===w.t))continue
  const pool=shoal(w,mark.p)
  if(pool?.n>1){
   practice(w.river.fishing).regrown++
   logTrip(w,a,mark.p,'重见鱼群','上次没捞最后一尾，这回看到了 '+pool.n+' 尾',mark.t)
   delete s.saved
  }else if(!pool?.n||w.t-mark.t>336)delete s.saved
 }
}
