// A food source at the water's edge. No global scan: shoals are generated
// on sight, and only fish taken out of the water change the save.
import {bite} from './bread-trail.mjs'
import {near,dist,tile,valid,hash,season} from './web/land.js'
import {log} from './rules.mjs'
import {relation,bond} from './social.mjs'
import {visibleBanks,approachBank,revisit,continuing,decideAtBank,landed,castResult,reviewBank,seekTimber,madeGear} from './estuary-bank.mjs'
import {revealed} from './divinity.mjs'
import {mayPause,shoreChoice,recordShore} from './shore-pause.mjs'
import {winterPlan,finishWinter,teachWinter,winterSummary} from './winter-fishery.mjs'

const ways=['徒手','木叉','鱼篓']
const names=['沙汊','深湾']
const cost=[0,1,2]
const wear=[0,5,8]
const ready=(w,a)=>w.river?.schema>=19&&!w.fixedRoutines&&a.kind==='human'&&!a.dead&&a.age>=90
const learning=w=>w.river?.schema>=20&&!w.fixedRoutines
const land=(w,p)=>tile(w,p)>=3&&tile(w,p)<7
const lakeTime=t=>Math.floor(t/672)*504+Math.min(504,t%672)
function habitat(w,p){
 if(!(w.river?.schema>=19)||!valid(p)||tile(w,p)>=3||hash(w.seed+3017,p)>.29)return
 if(!near(p).some(q=>land(w,q)))return
 const deep=Number(tile(w,p)<2||hash(w.seed+3801,p)<.41)
 const cap=3+deep+Math.floor(hash(w.seed+88,p)*3)
 return {deep,cap}
}
export function shoal(w,p){
 const h=habitat(w,p)
 if(!h)return
 const row=w.river.fishing?.spots[p]
 const {cap,deep}=h,rate=deep?62:48,clock=lakeTime(w.t)
 // Regrowth is lazy but does not discard a fraction of the next interval
 // with every visit. A stripped pool waits for migrants from upstream.
 const time=row?Math.max(0,clock-row.at):0
 const gain=Math.floor(time/rate)
 const n=row?Math.min(cap,row.left+gain):cap
 const locked=!!w.river.ice?.[p]||season(w.t)==='冬'
 return {p,deep,name:names[deep],cap,n,locked,caught:row?.caught||0,rate,
  base:n===cap?clock:row.at+gain*rate}
}
const know=a=>a.fishing?.life===a.life?a.fishing:null
const available=(a,i)=>i===0||a.wood>=cost[i]||know(a)?.gear?.[i]>0
const signal=(s,h,i)=>s?.lessons?.[h]?.[i]
function method(w,a,h,keepWood=false){
 const s=know(a),history=s?.results[h]||[]
 let best=0,high=-Infinity
 for(let i=0;i<3;i++){
  if(!available(a,i)||keepWood&&i&&!s?.gear?.[i])continue
  const hearsay=signal(s,h,i),r=history[i]
  if(i&&!(s?.missed||s?.landed>=2||hearsay))continue
  const done=r?.n||0,wins=r?.ok||0
  // No catch probability is visible to the resident. Short streaks of
  // misses make other options attractive. A lesson is weak evidence.
  const clue=hearsay?Math.min(3,hearsay.times)*(a.trait==='探索'?1.5:.8):0
  const prior=i?1.3:1.6
  let estimate=(wins+prior+clue)/(done+3+clue)
  if(!done&&s?.missed)estimate+=a.trait==='探索'?.24:.15
  if(r)estimate-=Math.min(.42,r.streak*.13)
  if(i&&!s?.gear?.[i])estimate-=cost[i]*(a.trait==='储备'?.10:.043)
  if(i&&a.food<3&&a.hp<12&&!s?.gear?.[i])continue
  estimate+=hash(w.seed+a.id*33,i,w.t)*.045
  if(estimate>high){high=estimate;best=i}
 }
 return best
}
// Consult the same water memories the resident made this hour. No going
// fishing by rumour, and no cancelling safer work, a duty or a paid order.
export function chooseBank(w,a,work){
 if(!(w.river?.schema>=52&&work.policyChoice&&work.action==='探路'&&a.policy&&a.food<36&&!a.bag))
  return tryBank(w,a,work)
 // An exploratory suggestion may lose to today's local fishing decision.
 // No peek at the outcome: same shore, route, season and memory tests as
 // exploration without a policy. If it fails, retain the exact intention.
 const probe={...work,target:null,action:'探索',policyChoice:false}
 const own=tryBank(w,a,probe,true)
 if(own===probe)return work
 const p=a.policy,reason=own.reason
 p.shore={at:w.t,from:a.p,proposed:work.target,plan:own.action,reason,times:(p.shore?.times||0)+1}
 own.reason='先不探远路。'+reason
 return own
}

export function tryBank(w,a,z,probe=false){
 if(!ready(w,a)||a.bag||a.duty||a.guide||a.supplyTrip||a.load||a.project||a.construction||a.exchange||
    a.water<33||a.food>=58||a.boatJob||a.scared>=w.t||a.avoidUntil>=w.t||
    z.e?.action||z.policyChoice||z.returning||z.cooperate||z.foe||z.guided||z.farmJob||z.sleeping||z.breather||
    !['觅食','取粮','探索'].includes(z.action))return z
 if(season(w.t)==='冬')return winterPlan(w,a,z,probe,method)
 const s=know(a),learn=learning(w)
 if(a.food>=36&&!(s?.landed||s?.watched||a.trait==='探索'))return z
 // The wayfinder also annotates an ordinary, unchanged intention. Protect
 // only an actual learned detour, a committed trip or a last short step.
 if(learn&&(a.wayfinding?.trip||z.routeNote&&(z.routeNote.how!=='照旧'||z.routeNote.locked)))return z
 const waiting=!!a.hand?.job
 if(waiting&&!mayPause(w,a,z,probe))return z
 if(learn&&!waiting&&s?.run){
  const wood=seekTimber(w,a,z)
  if(wood)return wood
 }
 const known=valid(z.target)&&z.action!=='探索'?dist(a.p,z.target):Infinity
 if(s?.rest>w.t&&!(learn&&a.food<18&&known===Infinity)||learn&&continuing(w,a,z))return z
 const delay=z.action==='取粮'&&a.lastTransit?.t===w.t-1&&a.lastTransit?.result==='排队'?a.lastTransit.wait||1:0
 if(known<3&&delay<5||z.sawMark!=null||a.relief?.trip&&known<7)return z
 let best,score=-Infinity,bank,find
 for(const m of a.memory){
  if(m.k!=='water'||m.source||m.t!==w.t)continue
  const d=dist(a.p,m.p)
  const scan=learn&&(s?.walk?.p===m.p||a.food<18&&known===Infinity)
  if(d<1||d>(a.sight||4)||d>4&&!scan||d+1>=known&&delay<5||delay>=5&&d>2)continue
  const pool=shoal(w,m.p)
  if(!pool?.n||pool.locked)continue
  if(!learn&&pool.n===1&&a.food>=30&&s?.barren&&a.trait!=='探索')continue
  let shore
  if(learn){
   if(d===1)shore={p:a.p,cost:0}
   else{find??=visibleBanks(w,a);shore=find(m.p)}
   if(!shore||delay<5&&shore.cost+1>=known)continue
  }
  const rate=.28*pool.n-(learn?shore.cost+1:d)+(s?.last?.p===m.p?.5:0)
  if(rate>score){best=pool;score=rate;bank=shore}
 }
 if(!best){
  const route=learn?revisit(w,a,z):z
  if(!waiting||route===z)return route
  if(!s?.places?.some(q=>q.p===route.visit&&!q.teacher&&q.wins>0))return z
  const paused=shoreChoice(a,false,route.visit,route.seen)
  if(!paused)return z
  return {...route,shorePause:paused,reason:'先放下没做完的工具。'+route.reason}
 }
 const paused=waiting?shoreChoice(a,true,best.p,w.t):null
 if(waiting&&!paused)return z
 const i=method(w,a,best.deep,waiting)
 let choice
 if(learn){
  choice=decideAtBank(w,a,z,best,bank,known,delay,i,!!(i&&!s?.gear?.[i]),ways[i],find)
  if(choice.left)return z
 }
 let reason=delay>=5?'队伍太长，试试身边的水湾':s?.missed?'上次扑空，换个办法试试':'在水边看见鱼群'
 if(signal(s,best.deep,i)&&!s.results[best.deep]?.[i])reason='想起岸边有人用'+ways[i]+'捕到鱼，自己也试一试'
 else if(s?.results[best.deep]?.[i]?.ok)reason='上次在'+best.name+'用'+ways[i]+'捕到了鱼'
 else if(s?.last?.method===i&&s.missed)reason='再试一次，看能不能在'+best.name+'捕到鱼'
 if(paused)reason='上次没找到吃的，先搁下工具。'+reason
 return {a,e:z.e,target:best.p,action:learn&&bank.first!=null?'走向水湾':i&&!(s?.gear?.[i])?'做'+ways[i]:'捕鱼',angling:i,emergency:a.food<36,reason,
  ...(paused?{shorePause:paused}:{}),...(learn?{shore:bank.first,bankChoice:choice.row}:{})}
}
function skill(a){
 return know(a)||(a.fishing={life:a.life,gear:[0,0,0],results:[{},{}],lessons:[{},{}],landed:0,missed:0,watched:0})
}
function logBook(w){
 return w.river.fishing??={spots:{},history:[],methods:ways.map(name=>({name,tried:0,caught:0})),caught:0,attempts:0,
  depleted:0,barren:0,wood:0,watched:0,repeated:0,revised:0}
}
function record(w,book,a,p,tag,what,facts){
 const event={t:w.t,p,id:a.id,life:a.life,name:a.name,tag,what,...facts}
 book.history.unshift(event)
 if(book.history.length>32)book.history.pop()
 if(tag==='初获'||tag==='换法'||tag==='学会'||tag==='捕空')
  log(w,a.name+' · '+what,a.id,'supply',p).detail=event
 return event
}
function witness(w,z,s,pool,i){
 const a=z.a
 const clue=signal(s,pool.deep,i)
 const t=clue&&w.people[clue.id-1]
 if(!t||t.life!==clue.life||t===a||clue.t>=w.t)return
 const record=s.results[pool.deep][i]
 if(record.ok!==1||record.n>1&&record.seen==null)return
 const out={seen:clue.t,taughtAt:clue.p,mentor:t.id,mentorLife:t.life,previous:clue.previous}
 if(!t.dead)bond(w,a,t,4,7,-2,'照着岸边学来的办法捕到鱼')
 return out
}
export function castLine(w,z,advance){
 if(z.iceFishing)return finishWinter(w,z,()=>cast(w,z,advance,true))
 if(!z.shorePause)return cast(w,z,advance)
 const food=z.a.food
 cast(w,z,advance)
 recordShore(w,z,food)
}
function cast(w,z,advance,hole=false){
 const {a,angling:i,target:p}=z
 if(!ready(w,a)||!valid(p)||!Number.isInteger(i)||i<0||i>2||a.bag)return
 if(learning(w)&&(z.visit!=null||z.shore!=null)){approachBank(w,a,z);return}
 if(dist(a.p,p)>1){advance(w,a,p,1,z);return}
 if(dist(a.p,p)!==1||!land(w,a.p))return
 const s=skill(a),pool=shoal(w,p),book=logBook(w)
 if(!pool||!pool.n||pool.locked&&!hole){
  s.barren=(s.barren||0)+1;s.rest=w.t+6
  book.barren++
  a.act='鱼群散了'
  if(learning(w)){
   if(pool&&!pool.n)s.dry={p,t:w.t}
   castResult(w,z,false,'轮到自己时已无鱼可捕')
  }
  return
 }
 if(i&&!s.gear[i]){
  if(a.wood<cost[i])return
  a.wood-=cost[i];book.wood+=cost[i];s.gear[i]=wear[i]
  a.act='做'+ways[i]
  record(w,book,a,p,'制具','用 '+cost[i]+' 份木料做了'+ways[i],{method:i,wood:cost[i]})
  if(learning(w))madeGear(w,a,i)
  return
 }
 const h=pool.deep,prior=s.last
 const r=s.results[h][i]??={n:0,ok:0,streak:0}
 const remembered=signal(s,h,i)
 if(remembered&&!r.n)r.seen=remembered.t
 // A hidden physical response: a fork is effective on sand, a basket in a bay.
 // Everyone facing this pool and hour faces the same initial conditions.
 const chance=[[.28,.72,.43],[.125,.33,.74]][h][i]+.025*Math.min(4,r.ok)-.05*(pool.n===1)
 const success=hash(w.seed+3409,p,w.t)<chance
 const change=prior&&!prior.ok&&prior.method!==i
 r.n++;book.attempts++;book.methods[i].tried++
 if(i)s.gear[i]--
 if(change)book.revised++
 s.last={p,t:w.t,ok:success,method:i,kind:h}
 const facts={method:i,left:pool.n,place:pool.name,ok:success,attempt:r.n,changed:!!change}
 if(!success){
  r.streak++;s.missed++
  if(r.streak>=3)s.rest=w.t+4
  a.act='空手而归'
  record(w,book,a,p,change?'换法':'失手','在'+pool.name+'用'+ways[i]+'试捕，鱼逃了',facts)
  if(learning(w))castResult(w,z,false,'在'+pool.name+'用'+ways[i]+'失手')
  return
 }
 r.ok++;s.landed++;r.streak=0
 const empty=pool.n===1
 if(empty){book.depleted++;s.barren=(s.barren||0)+1}
 const previous=book.spots[p]
 book.spots[p]={at:pool.base+(empty?96:0),left:pool.n-1,caught:(previous?.caught||0)+1,t:w.t,by:a.id}
 book.caught++;book.methods[i].caught++;facts.left--
 a.act='捕到鱼'
 if(a.food>54){a.bag++;facts.packed=true;bite(w,a,'收起鲜鱼',p)}
 else {a.food=Math.min(100,a.food+38);bite(w,a,'鲜鱼',p)}
 const learned=witness(w,z,s,pool,i)
 if(learned){book.repeated++;Object.assign(facts,learned)}
 const tag=learned?'学会':s.landed===1?'初获':change?'换法':empty?'捕空':'上鱼'
 const what=(learned?'照着'+w.people[learned.mentor-1].name+'示范的办法，':'')+'在'+pool.name+'用'+ways[i]+(facts.packed?'捕到一份口粮':'捕到鱼充饥')+(empty?'，这处鱼群已捕空':'')
 const event=record(w,book,a,p,tag,what,facts)
 s.last.win=r.ok
 if(learning(w)){
  landed(w,a,p,a.p,pool.n-1)
  castResult(w,z,true,what)
 }
 if(learned||s.landed===1||change){
  a.stories.unshift([w.t,what]);if(a.stories.length>18)a.stories.pop()
 }
 z.display={i,h,p,teacher:a,event}
}
// The person must be present at the end of both walks. No transfer of
// tools or hidden memories. Success later requires the pupil's own roll.
export function learnByWater(w,plans){
 if(w.fixedRoutines&&w.river?.schema>=20)return
 if(learning(w)&&w.river.fishing)reviewBank(w,plans,shoal)
 const shows=[]
 if(w.river?.winterFood)teachWinter(w,plans)
 for(const z of plans)if(z.display&&!z.iceFishing)shows.push(z.display)
 if(!shows.length)return
 const shores=new Map()
 for(const demo of shows)for(const p of [demo.teacher.p,...near(demo.teacher.p)]){
  if(!shores.has(p))shores.set(p,demo)
 }
 for(const z of plans){
  const a=z.a,demo=shores.get(a.p)
  if(!demo||a===demo.teacher||a.dead||a.kind!=='human'||a.age<48||z.display||z.sleeping||z.foe||z.guided||a.duty||a.guide)continue
  const {teacher:t,i,h,p}=demo
  if(a.hp<=0||t.dead||t.hp<=0||dist(a.p,p)>2)continue
  const opinion=relation(a,t)
  if(opinion.hate>=32||opinion.trust<(a.trait==='谨慎'?48:32))continue
  const s=skill(a)
  if(learning(w)&&demo.event)landed(w,a,p,t.p,demo.event.left,t.id)
  if(s.results[h][i]?.n)continue
  const earlier=signal(s,h,i)
  if(earlier&&w.t-earlier.t<3)continue
  const same=earlier?.id===t.id&&earlier.life===t.life
  s.lessons[h][i]={id:t.id,life:t.life,t:w.t,p,times:same?earlier.times+1:1,previous:t.fishing?.landed||1}
  s.watched++
  const book=logBook(w)
  book.watched++
  record(w,book,a,p,'观摩','在岸上看'+t.name+'用'+ways[i]+'捕鱼',{method:i,mentor:t.id,mentorLife:t.life})
 }
}
export function fisheryView(w,p){
 if(!(w.river?.schema>=19))return
 const b=w.river.fishing
 const sample=valid(p)?shoal(w,p):null
 const places=valid(p)?[p,...near(p)].map(q=>q===p?sample:shoal(w,q)).filter(Boolean):[]
 const out={places,history:[],methods:[]}
 if(w.river.schema>=76)out.winter=winterSummary(w,places)
 if(!b)return out
 for(const k of ['caught','attempts','depleted','wood','watched','repeated','revised','barren','methods'])out[k]=b[k]
 out.history=b.history.slice(0,12)
 if(learning(w)&&(b.practice||w.river.schema>=27&&b.shifts?.length)){
  if(b.practice)out.practice={...b.practice}
  out.shifts=(b.shifts||[]).slice(0,8).map(e=>{
   if(revealed(w,e.id,e.life))return {...e}
   const {from,startP,...shown}=e
   if(e.tag==='留鱼'||e.tag==='转食')shown.what=e.tag==='留鱼'?'留下了一尾鱼，暂时离开':'离开水湾，另寻食物'
   if(e.tag==='估脚程')shown.what='在水边重新考虑去留'
   return shown
  })
 }
 return out
}
