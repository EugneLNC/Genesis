// Personal way home when food is scarce. No search of global inventories.
// A landmark is a direction to check, never a promise of food or passage.
import {dist,near,tile,valid} from './web/land.js'
import {ground,walkCost} from './atlas.mjs'
import {kin} from './social.mjs'
import {clearSlot} from './roster.mjs'

const urgent=12
const anticipatory=36
// Isolated trials replay archived worlds with exactly one decision layer
// changed. These options are ignored on interactive worlds.
const trial=w=>w.offline&&w.river?.returnTrial
const cautious=w=>w.river?.schema>=63||trial(w)==='safer'
// The extra check after seeing an empty bin was inconclusive on unseen
// worlds. Keep the experiment replayable without promoting it to live play.
// Older worlds retain their last-resort detour. Ordinary relief routes,
// actual later receipts and a relative's recent positive report still work.
const localLook=w=>w.river?.schema>=68&&trial(w)==='candidate'
const respectEmpty=w=>w.river?.schema>=68&&!localLook(w)&&trial(w)!=='v63'
const enabled=w=>w.river?.schema>=49&&!w.fixedRoutines&&trial(w)!=='without'
const held=w=>!!(w.offline&&w.river.holdReturnLearning)
const journal=a=>a.footmarks?.life===a.life?a.footmarks:a.footmarks={
 life:a.life,seen:{},fed:a.fed||0,tried:0,early:0,deferred:0,claimed:0,nearby:0,helped:0,missed:0,
 proof:[],rules:[],changes:[],rows:[],version:0}
const push=(arr,x,n)=>{arr.push(x);if(arr.length>n)arr.shift()}
const reasons={depot:'亲眼见过粮的仓',receipt:'自己曾领过饭的旧仓',relative:'家人亲自领过粮的地方',fields:'亲眼见过收成的田圈',village:'家人曾送饭的地方'}
const rates={depot:0,receipt:1,relative:2,fields:8,village:10}
const windows={depot:336,receipt:288,relative:144,fields:24,village:24}
const size=a=>a.sight||4
const family=(a,b)=>a.partner===b.id||kin(a,b)
const inspect=(a,sight,p)=>valid(p)&&dist(p,a.p)<=sight
const trusted=(a,b)=>!a.links?.[b.id]||a.links[b.id].trust>=30&&a.links[b.id].hate<40
function note(s,k,p,t,by=0){
 const prior=s.seen[k]
 if(prior&&prior.t>=t)return
 s.seen[k]={k,p,t,by}
}
// Personal sightings stay private. A relative can say where they received
// food, once, at meeting distance. They cannot forward a third party's tip.
function remember(w,a,others,s){
 const now=w.t,range=size(a)
 // Estimate the cost of an unfamiliar path from my last walks, not a
 // terrain lookup at the destination. Discount old ground after a day.
 if(a.food<48&&s.pace?.t!==now&&(a.act==='跋涉'||a.p!==a.from)){
  const sample=s.pace&&now-s.pace.t<=24?s.pace:(s.pace={moved:0,slow:0})
  if(sample.moved+sample.slow>=16){
   sample.moved>>=1
   sample.slow>>=1
  }
  if(a.act==='跋涉')sample.slow++
  else sample.moved++
  sample.t=now
 }
 if(a.food>54&&now%4!==a.id%4)return
 for(const k in s.seen){
  const m=s.seen[k]
  if(now-m.t>windows[k])delete s.seen[k]
 }
 let field,store
 for(const m of a.memory){
  if(m.source||m.t!==now||!inspect(a,range,m.p))continue
  if(m.k==='farm'&&!cautious(w)){
   // An empty furrow is not a trail of food. Like the ordinary crop
   // planner, verify only a currently visible, personally observed site.
   const b=w.build[m.p]
   if(b?.stock>0&&(!b.clan||b.clan===a.tribe)&&(!field||dist(a.p,m.p)<dist(a.p,field.p)))field=m
  }else if(m.k==='house'&&m.building==='store'){
   // A conversation can replace ordinary short-term memory. Keep the
   // personal correction tied to this receipt until I see stock again.
   const n=s.emptyReceipt?.findIndex(x=>x.p===m.p)??-1
   if(m.stock>0){
    if(n>=0)s.emptyReceipt.splice(n,1)
    if(!store||dist(a.p,m.p)<dist(a.p,store.p))store=m
   }else if(n>=0)s.emptyReceipt[n].t=now
   else if(a.receipts?.some(x=>x.p===m.p)||cautious(w)&&s.seen.relative?.p===m.p)push(s.emptyReceipt??=[],{p:m.p,t:now},4)
  }
 }
 // A newer negative sighting always beats our older positive receipt.
 for(const k of ['depot','relative']){
  const r=s.seen[k]
  if(r&&inspect(a,range,r.p)&&!a.memory.some(m=>m.p===r.p&&m.k==='house'&&m.t===now&&!m.source&&m.building==='store'&&m.stock>0))delete s.seen[k]
 }
 if(store)note(s,'depot',store.p,now)
 if(field)note(s,'fields',field.p,now)
 for(const b of others){
  if(b===a||b.kind!=='human'||b.dead||dist(a.p,b.p)>1)continue
  if(!family(a,b)||!trusted(a,b)||!trusted(b,a))continue
  for(const m of b.receipts||[]){
   if(!m.n||m.t>=now||now-m.t>windows.relative||!valid(m.p)||inspect(a,range,m.p))continue
   if(a.memory.some(x=>x.p===m.p&&x.k==='house'&&x.t>=m.t))continue
   note(s,'relative',m.p,m.t,b.id)
   break
  }
 }
}

// The learned decision is when to set out on a familiar route. Descriptions
// use no coordinates or names, so a lesson can be kept without personal data.
const features=['store','family','field','far','old']
const labels=['曾经有粮的仓','家人说过的仓','田圈方向','还在远处','消息过了一天']
const encode=x=>features.reduce((i,k,j)=>x[k]?i|1<<j:i,0)
const matches=(rule,i)=>!((i^rule.i)&rule.mask)
// An unknown situation uses the ordinary need for food. After a fruitless
// return, wait for a better local lead unless time to get back is running out.
const learned=(rules,i)=>rules.find(r=>matches(r,i))?.yes
const choose=(rules,i,urgent,last)=>{
 const answer=learned(rules,i)
 return answer==null?!!urgent:answer||!!last
}
export const returnChoice=(rules,x)=>choose(rules,encode(x),x.urgent,x.last)
const keys=rule=>features.map((_,n)=>n).filter(j=>rule.mask&1<<j)
function words(rule,describe){
 const parts=keys(rule).map(j=>(rule.i&1<<j?'':describe?'不属于':'!')+(describe?labels[j]:'x.'+features[j]))
 if(describe&&(rule.mask&7)===7&&!(rule.i&7))parts.splice(0,3,'家人曾送饭的地方')
 return parts.join(describe?'、':' && ')
}
export const returnRecipe=rules=>'x => '+rules.map(r=>words(r,false)+' ? '+(r.yes?'true':'!!x.last')+' : ').join('')+'!!x.urgent'
function revise(s,r,x,yes){
 const before=s.rules
 const want={i:r.i,yes,t:x.end}
 const proven=s.proof.filter(z=>z.i!==want.i&&learned(before,z.i)===z.yes)
 push(s.proof,want,10)
 if(learned(before,r.i)===yes)return
 // Always distinguish the source. Admit a distance or age test only
 // to keep an already correct, conflicting experience intact.
 for(const extra of [0,8,16,24]){
  const cue=r.i&7
  const mask=(cue||7)|extra
  const rule={i:r.i&mask,mask,yes}
  const rules=[rule,...before.filter(z=>z.i!==rule.i||z.mask!==rule.mask)].slice(0,6)
  if(proven.some(z=>learned(rules,z.i)!==z.yes))continue
  s.rules=rules
  const change={v:++s.version,t:x.end,from:x.t,at:x.from,p:x.p,cause:x.result,when:words(rule,true),
   used:x.hours,lowest:x.low,early:yes,prior:returnRecipe(before),code:returnRecipe(rules)}
  push(s.changes,change,4)
  x.revision=change.v
  return
 }
}
function done(w,a,s,result,measured=false){
 const r=s.trip
 if(!r)return
 const x={t:r.t,end:w.t,p:r.p,from:r.from,at:a.p,k:r.k,result,seen:r.seen,by:r.by,
  early:r.early,help:r.help,estimated:r.estimated,low:Math.floor(r.low),steps:r.steps,hours:w.t-r.t+1,v:r.v}
 if(r.sources)x.sources=r.sources
 if(result==='领到粮')s.claimed++
 else if(result==='附近吃上')s.nearby++
 else if(r.help)s.helped=(s.helped||0)+1
 else if(measured){
  s.missed++
  s.avoid={p:r.p,seen:r.seen,until:w.t+48}
  if(cautious(w)){
   // A matching receipt or a familiar story predating the *visit* cannot
   // undo a failure. Keep this correction even if other stores fail too.
   s.avoid.t=w.t
   s.misses=(s.misses||[]).filter(x=>x.p!==r.p&&w.t-x.t<96)
   push(s.misses,{p:r.p,t:w.t},4)
  }
  if(r.k==='fields'||r.k==='village'){
   // Re-observing the very same field while turning around is not new
   // evidence that a meal has appeared. Block the whole patch, including
   // nearby terraces, until a later excursion can reasonably check again.
   push(s.empty??=[],{p:r.p,t:w.t},4)
  }
 }
 if(measured&&!held(w)){
  const success=result==='领到粮'||result==='附近吃上'||result==='附近获赠'
  if(!success||r.early||r.steps>=3&&r.low<15)revise(s,r,x,success)
 }
 if(x.revision&&a.stories){
  const text=s.changes.at(-1).early?'这次险些赶不上饭，下回早点往回走。':'这趟白走了，下次先在附近找，还得留够时间赶回去。'
  a.stories.unshift([w.t,text]);if(a.stories.length>18)a.stories.pop()
 }
 push(s.rows,x,6)
 delete s.trip
}
// An empty sight is stronger than a receipt. Before gambling on a refill,
// can I afford one more normal exploratory step? Price a round trip using
// terrain I can see, the strain already in my legs, and my own recent pace.
// We don't look past the adjacent tiles, simulate tomorrow or query the bin.
function lookAround(w,a,s,m,hours){
 if(!localLook(w)||m.k!=='receipt'||a.restUntil>=w.t)return false
 const record=s.emptyReceipt?.find(x=>x.p===m.p)
 const eye=a.memory.find(x=>x.k==='house'&&x.p===m.p&&!x.source&&!x.stock)
 const empty=Math.max(record?.t??-1,eye?.t??-1)
 if(empty<m.t)return false
 if(s.looks?.some(x=>x.p===m.p&&x.seen===m.t))return false
 const strain=q=>Math.max(0,Math.round((walkCost(w,q)-1)*100))
 const back=strain(a.p)
 let fresh=false,round=0
 for(const q of near(a.p)){
  if(!valid(q)||dist(a.p,q)!==1)continue
  const land=tile(w,q)
  if(land<3||land>=7)continue
  if(!a.trail?.includes(q))fresh=true
  // One step in each direction; every 100 effort triggers a rest in
  // stepPrice. Budget for the hardest adjacent leg, not an ideal shortcut.
  const pauses=Math.floor(((a.effort||0)+strain(q)+back)/100)
  round=Math.max(round,2+pauses)
 }
 if(!fresh)return false
 const budget=Math.ceil(a.food/1.1+a.hp/4)
 const left=budget-hours
 const scout=left>=round
 const x={t:w.t,p:m.p,at:a.p,seen:m.t,empty,hours,budget,left,round,scout,ground:ground(w,a.p).name}
 if(s.looks)s.looks=s.looks.filter(r=>a.receipts?.some(v=>v.p===r.p&&v.t===r.seen))
 push(s.looks??=[],x,4)
 if(scout)s.scouted=(s.scouted||0)+1
 return scout
}
function followLook(w,a,s,z){
 const x=s.looks?.at(-1)
 if(!x?.scout||x.end||x.t>=w.t)return
 if(!x.next){
  x.next=z.action
  x.nextAt=w.t
  x.to=a.p
 }
 // We know only that nourishment improved, not which action or source
 // deserves the credit. Receipts and gifts have their own accounting.
 if(a.food>0){x.end=w.t;x.result='后来饱腹回升'}
 else if(w.t-x.t>=x.hours){x.end=w.t;x.result='估计的路程时间已到，仍然空腹'}
}
function begin(w,a,s){
 // Offline comparison can withhold one person's first choice, never affect
 // another person, another life or a live world.
 const hold=w.offline&&w.river.holdReturnStart
 if(hold&&hold.id===a.id&&hold.life===a.life&&hold.t===w.t)return
 let candidate,ordinary
 // A modest reserve for resting on hills, in reeds and through forests.
 // Four ordinary steps and one pause are the prior if I have no evidence.
 const pace=w.t-s.pace?.t<=24?s.pace:null
 const pauses=Math.min(.75,(1+(pace?.slow||0))/(4+(pace?.moved||0)))
 // A receipt is not a current inventory. Only a new one can fund
 // another try. Seeing the bin empty afterwards retires the old lead.
 const safe=cautious(w)
 // In the cautious policy a detour must be grounded in a real meal.
 // Stock sightings still guide ordinary perception and relief planning.
 // Fields, a visitor's stop and bare sightings cannot justify walking away
 // from a possible local meal. Trusted kin can report their own receipt.
 const places=safe?(s.seen.relative?[s.seen.relative]:[]):Object.values(s.seen)
 for(const r of a.receipts||[]){
  if(!valid(r.p)||w.t-r.t<24||w.t-r.t>windows.receipt)continue
  if(safe&&!(r.n>0))continue
  if(s.revisited?.some(x=>x.p===r.p&&x.t>=r.t))continue
  const latest=a.memory.find(x=>x.p===r.p&&x.k==='house')
  if(latest&&(latest.building!=='store'||!latest.stock&&w.t-latest.t<24))continue
  // A dated receipt is weaker than my own later sight of the empty bin.
  // Before v68, or in the archived experiment, an already starving
  // resident could risk one last detour a day after seeing it empty.
  const veto=a.food>0||respectEmpty(w)
  if(veto&&latest&&!latest.source&&!latest.stock&&latest.t>=r.t)continue
  if(s.emptyReceipt?.some(x=>x.p===r.p&&x.t>=r.t&&(veto||w.t-x.t<24)))continue
  if(a.relief?.avoid?.some(x=>x.p===r.p&&w.t-x.t<36))continue
  places.push({p:r.p,k:'receipt',t:r.t,by:0})
 }
 for(const m of places){
  const k=m.k,p=m.p,d=dist(a.p,p)
  if(!valid(p)||d<=size(a)||d>36||w.t-m.t>windows[k])continue
  if(a.failedSupply?.p===p&&a.failedSupply.until>w.t||s.avoid?.p===p&&s.avoid.until>w.t&&m.t<=s.avoid.seen)continue
  if(k!=='receipt'&&a.memory.some(x=>x.p===p&&x.k==='house'&&!x.stock&&x.t>=m.t))continue
  const store=k==='depot'||k==='relative'||k==='receipt'
  if(!store&&(w.t-m.t<5||d<=size(a)+1||s.empty?.some(x=>w.t-x.t<=48&&dist(x.p,p)<=5)))continue
  const i=encode({store:store&&k!=='relative',family:k==='relative',field:k==='fields',far:d>12,old:w.t-m.t>24})
  const hungry=a.food<urgent
  // Ripe produce or a visitor with a ration can be gone in a day. Do
  // not start if the sighting would be older than that on reaching it.
  const hours=d+Math.ceil(d*pauses)+Number(a.restUntil>=w.t)
  if(safe){
   // At most four days between eating there and reaching it again. A
   // second-hand account has to be reachable within one day of the meal.
   if(w.t-m.t+hours>(k==='receipt'?96:24))continue
   if(s.avoid?.p===p&&m.t<=(s.avoid.t??s.avoid.until-48)||s.misses?.some(x=>x.p===p&&x.t>=m.t))continue
   if(k==='relative'&&(a.receipts?.some(x=>x.p===p&&x.t>=m.t&&!x.n)||
      s.emptyReceipt?.some(x=>x.p===p&&x.t>=m.t)||a.relief?.avoid?.some(x=>x.p===p&&x.t>=m.t)))continue
  }
  if(!store&&(w.t-m.t+hours>24||a.act!=='探索'&&a.act!=='跋涉'))continue
  const remaining=Math.ceil(a.food/1.1+a.hp/4)-hours
  if(remaining<1)continue
  const score=hours+rates[k]+(w.t-m.t)/28
  const last=hungry&&(a.food<5||a.hp<60||remaining<=10)
  if(hungry&&(!ordinary||score<ordinary.score))ordinary={score,m,i,d,hours}
  if(held(w)?!hungry:!choose(s.rules,i,hungry,last))continue
  if(!candidate||score<candidate.score)candidate={score,m,i,d,hours}
 }
 if(ordinary&&candidate?.m!==ordinary.m){
  const {m}=ordinary
  // Count decisions only where the pre-learning chooser would actually
  // have selected the rejected site. Never count a merely visible option.
  s.deferred=(s.deferred||0)+1
  push(s.waits??=[],{t:w.t,at:a.p,v:s.version,p:m.p,k:m.k,food:Math.floor(a.food),other:candidate?.m.p},6)
 }
 if(!candidate)return
 const {m,i,d,hours}=candidate
 if(lookAround(w,a,s,m,hours))return
 const last=s.looks?.at(-1)
 if(last?.scout&&!last.end){
  last.end=w.t
  last.result=last.p===m.p?'仍然空腹，按原路线出发':'仍然空腹，转往另一处'
 }
 if(m.k==='receipt'){
  if(safe&&s.revisited)s.revisited=s.revisited.filter(x=>a.receipts.some(r=>x.p===r.p&&x.t===r.t))
  push(s.revisited??=[],{p:m.p,t:m.t},4)
 }
 s.tried++
 if(a.food>=urgent)s.early++
 return s.trip={t:w.t,p:m.p,from:a.p,k:m.k,seen:m.t,by:m.by,until:w.t+Math.min(56,2*d+6),
  v:s.version,i,steps:0,low:a.food,before:a.food,early:a.food>=urgent,estimated:hours}
}
// Only replace an undirected exploration. Explicit orders, ordinary access
// to fresh food, political and family duties, and model decisions still win.
export function planReturn(w,a,z,others){
 if(!enabled(w)||a.kind!=='human'||a.dead||a.hp<=0||!z)return
 const s=journal(a)
 remember(w,a,others||[],s)
 if(s.looks)followLook(w,a,s,z)
 const trip=s.trip
 // The existing refuge programme includes deliberate hours of local
 // searching between two routes. Its plain "探索" is not idle wandering.
 const rescue=a.refuge?.life===a.life?a.refuge.attempts?.at(-1):null
 if(rescue&&rescue.end==null||z.returning){
  if(trip)done(w,a,s,'另有求生计划')
  return
 }
 if(trip){
  trip.before=a.food
  trip.low=Math.min(trip.low,a.food)
  if(a.food>=anticipatory||a.bag&&!trip.picked)done(w,a,s,'另有口粮')
  else if(w.t>trip.until)done(w,a,s,'未及时赶到',true)
  else if(a.failedSupply?.p===trip.p&&a.failedSupply.until>w.t)done(w,a,s,'道路受阻',true)
  if(!s.trip)return
 }
 if(a.food>=anticipatory||a.water<36||a.bag||a.guide||a.duty||a.suggestion||a.exchange||a.supplyTrip||
    a.project||a.construction||a.boatJob||a.seedTrip||a.study?.check||a.scared>=w.t||a.avoidUntil>=w.t||
    z.action!=='探索'||z.policyChoice||z.emergency||z.e?.action||z.cooperate||z.commitment||z.guided||z.foe)return
 if(s.trip&&inspect(a,size(a),s.trip.p)){
  // We can see the remembered place. Any present food is handled by
  // normal perception and settlement; do not walk onto an empty depot.
  const r=s.trip
  if(a.memory.some(m=>m.k==='house'&&m.p===r.p&&m.t===w.t&&!m.source&&m.stock>0))return
  done(w,a,s,'到场没找到吃的',true)
  return
 }
 const r=s.trip||begin(w,a,s)
 if(!r)return
 return {a,e:z.e,action:'觅食',target:r.p,emergency:true,foodTrail:true,
  reason:(r.early?'上次回来晚了，早点折返。':'附近没有补给。')+'回到'+reasons[r.k]+'附近，再看一眼'}
}
function assessMeal(w,z,s,r,familyMeal,direct,startFood){
 const a=z.a,near=dist(a.p,r.p)<=size(a),receipt=a.lastTransit
 const gift=a.assistance?.life===a.life?a.assistance.events?.[0]:null
 // A planned action is not a receipt. Verify both the finished action and
 // a real food increase *inside* its settlement. Fish or beans packed for
 // later cannot be credited merely because a neighbour also fed us.
 const sources=r.sources=[]
 let own
 if(z.returnAte>0){
  if(direct&&z.storeAt===receipt.p)own={kind:'本人取粮',p:receipt.p}
  else if(z.forageAt!=null)own={kind:'亲自采食',p:z.forageAt}
  else if(z.angling!=null&&a.act==='捕到鱼')own={kind:'捕鱼充饥'}
  else if(z.action==='进食'&&r.picked)own={kind:'吃下随身口粮'}
  if(own)sources.push(own)
 }
 if(r.shared?.t===w.t)sources.push({kind:'同伴赠豆',by:r.shared.by})
 if(familyMeal)sources.push({kind:'家人送饭'})
 if(gift?.t===w.t&&gift.result==='获赠')sources.push({kind:'路上分粮',by:gift.other})
 if(a.assistedAt===w.t&&receipt?.t===w.t&&receipt.result==='同行捎粮')sources.push({kind:'仓前代领',by:receipt.by})
 if(sources.length>Number(!!own))r.help=sources[Number(!!own)]
 const gain=a.food-startFood
 if(!sources.length||own&&gain>z.returnAte+1e-6&&!r.help||!own&&r.help&&gain>(r.help.kind==='仓前代领'?45:44)+1e-6&&sources.length===1)
  sources.push({kind:'另有补给，来源未核实'})
 // No timing lesson from mixed meals or the luck of meeting a donor.
 if(sources.length>1)done(w,a,s,'同一时收到多份补给')
 else if(r.help)done(w,a,s,near?'附近获赠':'途中获赠')
 else if(!own)done(w,a,s,'补给来源未核实')
 else if(direct&&receipt.p===r.p)done(w,a,s,'领到粮',true)
 else done(w,a,s,near?'附近吃上':'途中另寻',near)
}
export function settleReturn(w,z,startFood){
 const a=z.a,s=a.footmarks
 if(!enabled(w)||!s||s.life!==a.life)return
 const familyMeal=(a.fed||0)>(s.fed||0)
 if(familyMeal){
  if(!cautious(w))note(s,'village',a.p,w.t)
  s.fed=a.fed
 }
 const r=s.trip
 if(!r)return
 startFood??=r.before??a.food
 r.before=a.food
 // Orders and other duties can bypass planReturn entirely. They must
 // never count towards this route's distance or train a false failure.
 if(z.returning||z.guided||z.cooperate||z.commitment||z.foe||z.e?.action||a.guide||a.duty||
    z.policyChoice&&z.target!==r.p){
  done(w,a,s,'另有求生计划')
  return
 }
 if(a.p!==a.from)r.steps++
 const receipt=a.lastTransit
 const direct=receipt?.t===w.t&&receipt.kind==='store'&&receipt.action==='取粮'&&receipt.result==='完成'&&receipt.delta<0&&a.food>startFood
 if(w.river?.schema>=63&&a.food>startFood){
  assessMeal(w,z,s,r,familyMeal,direct,startFood)
  return
 }
 if(direct&&receipt.p===r.p){done(w,a,s,'领到粮',true);return}
 if(a.food>startFood){
  const gift=a.assistance?.life===a.life?a.assistance.events?.[0]:null
  if(familyMeal)r.help={kind:'家人送饭'}
  else if(gift?.t===w.t&&gift.result==='获赠')r.help={kind:'路上分粮',by:gift.other}
  else if(a.assistedAt===w.t&&receipt?.t===w.t&&receipt.result==='同行捎粮')r.help={kind:'仓前代领',by:receipt.by}
  if(r.help){
   const here=dist(a.p,r.p)<=size(a)
   done(w,a,s,here?'附近获赠':'途中获赠',here)
   return
  }
  const close=dist(a.p,r.p)<=size(a)&&a.assistedAt!==w.t&&
   (direct||r.picked&&z.action==='进食'||['觅食','捕鱼'].includes(z.action))
  done(w,a,s,close?'附近吃上':'途中另寻',close)
 }else if(!a.dead&&a.bag&&dist(a.p,r.p)<=size(a)&&['觅食','收割','拾穗','挤奶','拾蛋'].includes(z.action)){
  r.picked=true
 }else if(receipt?.t===w.t&&receipt.p===r.p&&['无粮','无权领用','目标消失'].includes(receipt.result)){
  done(w,a,s,receipt.result,true)
 }
}
export function closeReturn(w,a){
 const s=a.footmarks
 if(s?.life===a.life&&s.trip)done(w,a,s,'没能回来')
}
export function reviveReturns(a,memory){
 const s=a.footmarks
 if(!s)return
 if(memory==='all'){
  s.life=a.life
  delete s.trip
  delete s.avoid
  delete s.empty
  return
 }
 clearSlot(a,'footmarks')
 if(memory==='skills'&&s.version){
  const fresh=journal(a)
  fresh.rules=s.rules.map(r=>({i:r.i,mask:r.mask,yes:r.yes}))
  fresh.version=s.version
 }
}
export function returnView(a){
 const s=a.footmarks
 if(s?.life!==a.life||!s?.tried&&!s?.version&&!s?.scouted)return
 const {tried,claimed,early,missed,nearby,helped=0,deferred=0,waits=[],rows,changes,version}=s
 const trip=s.trip?{t:s.trip.t,p:s.trip.p,k:s.trip.k,early:s.trip.early,estimated:s.trip.estimated}:null
 return structuredClone({tried,claimed,early,missed,nearby,helped,deferred,waits,rows,changes,version,trip,code:returnRecipe(s.rules),...(s.looks?{looks:s.looks,scouted:s.scouted||0}:{})})
}
