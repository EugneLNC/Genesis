// A council can use a returned sketch to anticipate a difficult stretch.
// The sketch contains only what the leader saw while marching. It is never
// a read of the current landscape, and it never overrides personal sight.
import {near,dist,tile} from './web/land.js'
import {ground,walkCost} from './atlas.mjs'
import {routeBySight} from './path.mjs'

export const terrainLearning=w=>w.river?.schema>=26&&!w.fixedRoutines&&w.river.play!=='sandbox'
export const terrainRules={
 借道:['rough','按归队者画下的险阻和旧路另算脚程，遇到新路况听自己的见闻'],
 依险:['exposed','曾在仓前挨打，再遇交锋时让自愿持械的同伴就近依险掩护']
}
export const tactical=k=>Object.hasOwn(terrainRules,k)
export const returnedRoute=(w,g,p)=>g.marches?.findLast(x=>x.home===g.p&&x.p===p&&w.t-x.t<=480)
export const routeSigns=x=>({rough:!!x?.delay,exposed:!!x?.hurt})

// Bounded notes in tenths of an hour, in the units of the ordinary
// finite-sight route planner. An impassable neighbour is seen, not inferred.
export function surveyMarch(w,m,a){
 const c=m.campaign
 if(!c||!terrainLearning(w)||m.stage!=='去程'||c.arrival)return
 if(a.act==='跋涉'&&a.p!==m.home){
  const stops=c.stops??=[]
  if(stops.length<8&&!stops.includes(a.p))stops.push(a.p)
 }
 if(a.p===c.last)return
 const sketch=c.sketch??={}
 let count=Object.keys(sketch).length
 const note=(p,n)=>{if(count<48&&sketch[p]===undefined){sketch[p]=n;count++}}
 note(a.p,w.river.roads[a.p]?8:Math.round(walkCost(w,a.p)*10))
 for(const p of near(a.p))if(dist(p,m.p)<dist(a.p,m.p)){
  const k=tile(w,p)
  if(k<3||k>=7)note(p,0)
  else if(w.river.roads[p])note(p,8)
  else if(walkCost(w,p)>=1.5)note(p,Math.round(walkCost(w,p)*10))
 }
}
// A halt blocked the leader for a full hour at this spot. Compare a
// short detour to the *same point farther along the current plan*. The
// alternative must be known and cheaper even after accounting for its
// extra steps. A new road or a changed surface can invalidate the lesson.
function avoidHalt(c,a,q,path){
 if(!c.halts?.length||!path.path?.length)return
 const price=p=>path.ground[p]??c.trail[p]
 const blocked=p=>c.halts.includes(p)&&price(p)>10
 const ahead=[q,...path.path.slice(0,7)]
 const stop=ahead.findIndex(blocked)
 if(stop<0)return
 const corridor=ahead.slice(0,stop+4)
 const gap=corridor.findIndex(p=>!price(p))
 if(gap!==-1)corridor.length=gap
 if(corridor.length<=stop+1)return
 const goal=corridor.at(-1)
 const cost=p=>price(p)+(blocked(p)?10:0)
 const budget=corridor.reduce((n,p)=>n+cost(p),0)
 const pending=[{p:a.p,total:0}],best=new Map([[a.p,0]])
 for(let i=0;pending.length&&i<128;i++){
  pending.sort((a,b)=>b.total-a.total)
  const {p,total,first}=pending.pop()
  if(best.get(p)!==total)continue
  if(p===goal)return first
  for(const n of near(p)){
   if(!price(n)||!first&&n===c.from)continue
   const sum=total+cost(n)
   if(sum+dist(n,goal)*8>=budget||sum>=(best.get(n)??Infinity))continue
   best.set(n,sum);pending.push({p:n,total:sum,first:first??n})
  }
 }
}
// Compare the next step from exactly the same position, adding only
// missing entries in the old sketch. A new ford or a newly closed path
// within sight takes precedence. Neither peeking nor free movement.
export function trailStep(w,m,a,q,path){
 const c=m?.campaign
 if(!c?.trail||!terrainLearning(w)||a.id!==m.lead||a.life!==m.life||a.duty!==m.id||
    m.stage!=='去程'||c.arrival||!path.ground||a.restUntil>=w.t||a.guide)return q
 const bypass=avoidHalt(c,a,q,path)
 if(bypass!=null&&bypass!==q)return bypass
 const unseen=Object.keys(c.trail).filter(k=>path.ground[k]==null)
 if(!unseen.length)return q
 const ground={...path.ground}
 for(const p of unseen)ground[p]=c.trail[p]
 const next=routeBySight(w,a,{ground},m.p)
 if(next===q||next===a.p||next===c.from||dist(a.p,next)!==1)return q
 if(routeBySight(w,a,{ground:{...path.ground}},m.p)!==q)return q
 return next
}
export function confirmStep(w,m,a,from,old,next){
 const c=m?.campaign
 if(!c?.trail||a.id!==m.lead||a.p===from||m.stage!=='去程'||!terrainLearning(w))return
 c.from=from
 if(next===old||next!==a.p)return
 c.turns=(c.turns||0)+1
 c.firstTurn??={t:w.t,from,old,next,source:c.route.source,terrain:ground(w,next).name}
}

// Only the leader's own combat or a blow witnessed at arm's length can
// enter the travel diary. The real combat resolver has already charged
// ground, weapon wear and damage. No bonus or additional attack here.
export function seeBlow(w,m,leader,defender,hp){
 if(!m.campaign||!terrainLearning(w)||leader.life!==m.life||leader.duty!==m.id||
    !m.ids.includes(defender.id)||dist(leader.p,defender.p)>Math.min(2,leader.sight||4)||hp<=defender.hp)return
 const c=m.campaign,t=ground(w,defender.p)
 const hit={t:w.t,p:defender.p,by:defender.id,terrain:t.name,guard:t.guard,hurt:Math.round(hp-defender.hp)}
 c.hurt=(c.hurt||0)+hit.hurt
 if(!c.blow||hit.guard>c.blow.guard)c.blow=hit
 if(defender!==leader&&hit.guard>ground(w,leader.p).guard){
  c.sheltered=(c.sheltered||0)+1
  c.screen=hit
 }
}
export function seeScreen(w,m,a){
 const c=m?.campaign
 if(!c||c.position||!terrainLearning(w)||!c.orders.includes('依险')||a.id===m.lead||!a.weapon||
    dist(a.p,m.p)>2||!['交锋','去程','据守'].includes(m.stage))return
 const lead=w.people[m.lead-1]
 if(!lead||lead.dead||lead.life!==m.life||lead.duty!==m.id||dist(lead.p,a.p)>(lead.sight||4))return
 const t=ground(w,a.p)
 if(t.guard<=ground(w,m.p).guard)return
 c.position={t:w.t,by:a.id,p:a.p,terrain:t.name,guard:t.guard}
}
// Sign the field evidence only on the home side. Source and destination
// identify this particular journey; no other settlement inherits the map.
export function signTerrain(w,m,row,route){
 const c=m.campaign
 if(!c||!terrainLearning(w))return
 if(c.sketch&&c.rest)route.sketch=c.sketch
 if(c.stops)route.stops=c.stops
 if(c.rest)route.delay=c.rest
 if(c.hurt)route.hurt=c.hurt
 delete c.sketch;delete c.trail;delete c.from;delete c.halts
 c.recheck={...row.flags,...routeSigns(route)}
}
export function terrainDiagnosis(m,row){
 const c=m.campaign
 if(!c?.recheck||c.missing||!['出征','袭仓'].includes(m.kind)||row.ok&&(m.kind!=='出征'||m.held))return
 const newOrder=k=>!c.orders.includes(k)
 if(c.hurt&&newOrder('依险')&&!c.sheltered)return ['依险','仓前交锋，亲见同伴或自己损失 '+c.hurt+' 点体力']
 if(c.rest&&newOrder('借道')&&(c.out||!row.ok||c.arrival-c.left>c.route.hours))
  return ['借道','行军途中跋涉 '+c.rest+' 时，未完成原定守备或取粮']
}
