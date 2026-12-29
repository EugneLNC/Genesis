import {bite} from './bread-trail.mjs'
// The council knows its own depot and returned testimony. A marcher's field
// diary stays with that life until the leader has actually come back.
import {dist,near,tile} from './web/land.js'
import {ground,walkCost} from './atlas.mjs'
import {terrainLearning,returnedRoute,tactical,surveyMarch,signTerrain,terrainDiagnosis} from './campaign-tactics.mjs'
import {schoolLearning} from './campaign-school.mjs'

export const fieldLearning=w=>w.river?.schema>=21&&w.river.play!=='sandbox'&&!w.fixedRoutines
export const fieldRules={
 分哨:[null,'主队至少两人，另留同意守粮道的人和制矛材料'],
 分粮:[null,'按脚程请领行粮，给前哨留一份，遇急难先救人'],
 整队:[null,'按脚程、余粮与武器重排志愿者，交锋时就近轮替掩护'],
 收兵:[null,'遇守军持续封锁或行程将误归期，提前撤回']
}
const trained=(orders,k)=>orders.includes(k)
const canMake=(w,a)=>a.hand?.known?.some(id=>w.crafts?.patterns?.[id-1])
export const fitRear=(w,g,a)=>a&&a.tribe===g.id&&!a.dead&&!a.guide&&!a.project&&!a.duty&&!a.construction&&
 a.age>=40&&a.hp>55&&a.food>=50&&dist(a.p,g.p)<=7&&a.id!==g.statute?.officer&&
 (a.weapon||canMake(w,a))&&!(a.trait==='储备'&&!a.bag)

// Only the first few steps are visible from the counter. Farther away we
// use the elapsed time from a recent return to this very pair of addresses.
export function fieldRoute(w,g,p,a){
 const home=g.p,distance=dist(home,p)
 const last=returnedRoute(w,g,p)
 if(last)return {distance,hours:Math.max(distance,last.hours),source:last.id,...(last.bank?{bank:last.bank}:{})}
 let q=home,extra=0
 for(let i=0;i<Math.min(distance,6);i++){
  const closer=near(q).filter(x=>dist(a.p,x)<=(a.sight||4)&&dist(x,p)<dist(q,p))
  if(!closer.length)break
  const next=closer.filter(x=>tile(w,x)>=3&&tile(w,x)<7).sort((x,y)=>walkCost(w,x)-walkCost(w,y))[0]
  if(next==null){extra+=2;break}
  extra+=walkCost(w,next)-1
  if(w.traffic?.bridges[next])extra++
  q=next
 }
 return {distance,hours:distance+Math.ceil(extra)}
}
export function formation(w,g,volunteers,pick,orders,scout,v){
 const route=fieldRoute(w,g,pick.p,volunteers[0]),b=w.build[g.p]
 const plan={route,orders:orders.filter(k=>(Object.hasOwn(fieldRules,k)||terrainLearning(w)&&tactical(k))&&
   (scout?k==='整队'&&orders.includes('改选'):pick.kind==='出征'||k!=='分哨'))}
 if(plan.orders.includes('借道')){
  const last=returnedRoute(w,g,pick.p)
  if(last?.sketch)plan.trail={...last.sketch}
  if(last?.stops)plan.halts=[...last.stops]
 }
 const notes=plan.orders.map(k=>v?.origins?.[k]).filter(Boolean)
 if(notes.length){
  plan.origins=notes
  const source=notes.reduce((x,y)=>x.t>y.t?x:y)
  plan.basis=source.id;plan.basisAt=source.t
 }
 const rank=a=>Math.min(110,a.food+44*(a.bag||0))-dist(a.p,g.p)*2+a.hp*.35+
   (a.weapon?24:canMake(w,a)&&b?.wood?10:0)-Math.max(0,36+1.1*route.hours-a.food-44*(a.bag||0))
 const candidates=volunteers.slice()
 if(trained(orders,'整队')){
  // An elected leader can only be replaced under the existing 改选 rule.
  const first=trained(orders,'改选')?null:candidates.shift()
  candidates.sort((a,b)=>rank(b)-rank(a))
  if(first)candidates.unshift(first)
  if(candidates.slice(0,scout?1:3).some((a,i)=>a!==volunteers[i]))plan.reordered=true
 }
 if(!scout&&pick.kind==='出征'&&trained(orders,'分哨')&&!g.watch&&candidates.length>=3&&
    b?.stock>=Math.max(3,(g.statute?.reserve||0)+2)){
  const rear=candidates.slice(1).filter(a=>fitRear(w,g,a)).sort((a,b)=>rank(b)-rank(a))
  for(const a of rear){
   const front=candidates.filter(v=>v!==a).slice(0,3)
   const timber=(b?.wood||0)-(a.weapon?0:1)
   if(timber<0||!front.some(v=>v.weapon||timber&&canMake(w,v)))continue
   if(front.length===2&&front.some(v=>v.hp<74||v.food+44*(v.bag||0)<45+route.hours*1.1))continue
   plan.rear=a.id
   if(candidates.indexOf(a)<3)plan.detached=true
   candidates.splice(candidates.indexOf(a),1)
   break
  }
 }
 const lean=!scout&&schoolLearning(w)&&trained(orders,'小队')&&candidates.length>2
 if(lean){
  const armed=candidates.findIndex(a=>a.weapon||b?.wood&&canMake(w,a))
  if(armed>1)[candidates[1],candidates[armed]]=[candidates[armed],candidates[1]]
  plan.spared=candidates[2].id
 }
 return {plan,members:candidates.slice(0,scout?1:lean?2:3)}
}
export function prepareField(w,m,plan){
 m.campaign=plan
 m.consent=Object.fromEntries([m.lead,...m.support].map(id=>[id,w.people[id-1].life]))
}
export function fieldPack(w,m,b,g,crew,usual){
 const c=m.campaign
 if(!c||!fieldLearning(w))return usual
 // Leave at least one legal issue for the separate rear detail, with a
 // household reserve. Do not claim or move that grain until they queue.
 const floor=Math.max(2,(g.statute?.reserve||0)+1)
 const limit=c.rear&&b.stock>floor?b.stock-floor:b.stock
 if(!trained(c.orders,'分粮')){
  if(limit<usual)c.kept=usual-limit
  return Math.min(limit,usual)
 }
 // One ration feeds a marcher for about forty hours. Never claim extras
 // from household needs. The quartermaster still decides the actual grant.
 const crossing=m.kind==='出征',reserve=Math.max(g.need||0,g.statute?.reserve||0)
 const until=c.route.hours*2+(crossing?24:0)
 const meals=crew.reduce((n,v)=>n+Math.max(0,Math.ceil((36+1.1*until-v.food)/44)-(v.bag||0)),0)
 const extra=Math.max(0,b.stock-reserve-(c.rear?1:0))
 c.ask=Math.min(limit,Math.max(usual,Math.min(extra,meals+Number(crossing),crew.length*2+1)))
 if(c.ask<usual)c.kept=usual-c.ask
 c.usual=usual
 return c.ask
}
// A volunteer can take cover beside the depot and relieve a wounded
// companion. Terrain, range, the counter and the cost of each blow still
// apply to both sides. Never redirect the leader or approach an unseen cell.
export function coverTarget(w,m,a){
 if(!m.campaign||!fieldLearning(w)||a.id===m.lead||!a.weapon)return
 const screen=terrainLearning(w)&&trained(m.campaign.orders,'依险')&&['出征','袭仓'].includes(m.kind)
 if(!screen&&(m.kind!=='出征'||!trained(m.campaign.orders,'整队'))||
    !['去程','交锋','据守'].includes(m.stage)||dist(a.p,m.p)>Math.min(screen?5:3,a.sight||4))return
 const edge=near(m.p)
 const sites=screen?[...new Set([...edge,...edge.flatMap(near)])]:edge
 const visible=sites.filter(p=>dist(a.p,p)<=(a.sight||4)&&tile(w,p)>=3&&tile(w,p)<7&&
  !w.traffic?.points[p]&&!w.build[p]&&ground(w,p).guard>ground(w,m.p).guard)
 const rank=p=>ground(w,p).guard-2*dist(a.p,p)-walkCost(w,p)
 if(screen&&visible.length){
  const foes=w.civic.groups[m.to]?.members.map(id=>w.people[id-1]).filter(b=>b&&!b.dead&&b.tribe===m.to&&
   dist(a.p,b.p)<=(a.sight||4)&&dist(m.p,b.p)<=1)
  if(foes?.length){
   const place=visible.filter(p=>foes.some(b=>dist(p,b.p)<=1)).sort((x,y)=>rank(y)-rank(x))[0]
   if(place!=null)return place
  }
 }
 return visible.sort((x,y)=>rank(y)-rank(x))[0]
}
export function relieveLeader(w,m,leader,crew,opponent){
 const c=m.campaign
 if(!c||!fieldLearning(w))return leader
 const screen=terrainLearning(w)&&trained(c.orders,'依险')&&['出征','袭仓'].includes(m.kind)
 const organized=trained(c.orders,'整队')&&m.kind==='出征'
 if(!screen&&!organized)return leader
 const rank=a=>a.hp+ground(w,a.p).guard*(screen?1:.5)+(a.weapon?.damage||0)
 const v=crew.filter(a=>a!==leader&&a.food>=44&&a.hp>60&&a.water>=35&&a.weapon&&
  (organized||ground(w,a.p).guard>ground(w,leader.p).guard)&&
  a.life===m.consent[a.id]&&!a.guide&&dist(a.p,opponent.p)<=1&&dist(a.p,leader.p)<=(screen?Math.min(leader.sight||4,2):1)&&
  (a.fightAt==null||w.t-a.fightAt>=2)).sort((x,y)=>rank(y)-rank(x))[0]
 if(!v||rank(v)<=rank(leader))return leader
 c.relieved=(c.relieved||0)+1
 c.cover={t:w.t,id:v.id,p:v.p,terrain:ground(w,v.p).name}
 return v
}
export function markMarch(w,m,a){
 const c=m.campaign
 if(!c||!fieldLearning(w)||m.stage!=='去程'||c.arrival)return
 if(a.act==='跋涉')c.rest=(c.rest||0)+1
 surveyMarch(w,m,a)
 if(a.lastTransit?.t===w.t&&a.lastTransit.result==='排队')c.queue=(c.queue||0)+1
 // Remember an approach we actually traversed, never a bridge inferred
 // from a rumour about water. The watch must check it again on arrival.
 if(c.last!=null&&dist(a.p,c.last)===1&&w.traffic?.bridges[a.p]&&!w.traffic.bridges[c.last]&&
   dist(c.last,m.home)<dist(c.last,m.p)&&!c.bank)c.bank=c.last
 c.last=a.p
 if(a.p===m.p&&!c.arrival)c.arrival=w.t
}
export function feedMarch(w,m,crew,a){
 const c=m.campaign,save=m.kind==='出征'&&!m.post&&m.stage==='去程'&&trained(c.orders,'分粮')
 for(const v of crew){
  if(v.food>=48||!m.rations||dist(v.p,a.p)>2)continue
  if(save&&m.rations===1&&v.food>=37){
   c.deferred=(c.deferred||0)+1
   continue
  }
  m.rations--;v.food=Math.min(100,v.food+44);bite(w,v,'军粮')
  c.meals=(c.meals||0)+1
  if(!m.rations&&!m.post&&m.stage==='去程')c.out=w.t
 }
}
export function fieldRetreat(w,m,a){
 const c=m.campaign
 if(!c||!fieldLearning(w))return
 if(m.post&&dist(a.p,m.p)<=2){
  const opposed=w.civic.groups[m.to]?.members.some(id=>{
   const b=w.people[id-1]
   return b&&!b.dead&&b.tribe===m.to&&b.weapon&&b.hp>40&&dist(b.p,m.p)<=2&&dist(b.p,a.p)<=(a.sight||4)
  })
  c.blocked=opposed?(c.blocked||0)+1:0
  c.resistance=Math.max(c.resistance||0,c.blocked)
  if(c.blocked>=8&&!m.held&&trained(c.orders,'收兵'))return c.retreat='接连八时看见对方持械守仓，停止消耗'
 }else if(c.blocked)c.blocked=0
 if(!trained(c.orders,'收兵'))return
 if(w.t-m.since+dist(a.p,m.home)>=113)return c.retreat='按已走路程估算，须马上回营才能按时归队'
}
// No remote report, no tactical diagnosis. A failed vote at the depot is
// already public. Later events require the actual leader's return.
export function fieldWitness(w,g,m){
 const a=w.people[m.lead-1]
 if(a&&!a.dead&&a.life===m.life&&a.tribe===g.id&&a.p===g.p&&(!m.left||m.arrivedHome))
  return {id:a.id,how:m.left?'亲自回营':'在营地目击'}
 return {id:g.speaker||0,how:'委托到期未收到回报'}
}
export function fieldReport(w,g,m,row){
 const c=m.campaign
 if(!c||!fieldLearning(w)||row.received.how==='委托到期未收到回报')return []
 row.campaign=c
 delete c.last
 if(m.post){c.postAt=m.post;c.held=!!m.held}
 if(m.arrivedHome&&c.arrival){
  const notes=g.marches??=[]
  const signed={id:m.id,t:w.t,p:m.p,home:m.home,hours:c.arrival-m.left,...(c.bank?{bank:c.bank}:{})}
  signTerrain(w,m,row,signed)
  notes.push(signed)
  if(notes.length>8)notes.shift()
 }
 if(terrainLearning(w)){delete c.sketch;delete c.trail;delete c.from;delete c.halts}
 if(c.missing&&m.arrivedHome){
  const old=g.known[m.to]
  if(old?.p===m.p&&old.t<=c.missing){
   delete g.known[m.to]
   delete g.checked?.[m.to]
   c.action='亲自核对后划去了已经失效的仓址。'
  }
 }
 const actions=[]
 if(c.spared)actions.push('只集结两人，第三人未征调')
 if(c.reordered)actions.push('按脚程重排志愿者')
 if(c.detached)actions.push('从主队预留一人守粮道')
 if(c.wood)actions.push('给后卫留下最后一份木料')
 if(c.kept)actions.push('主队少请领 '+c.kept+' 份，留给后方')
 if(c.relieved)actions.push('同伴轮替应战 '+c.relieved+' 次')
 if(c.turns)actions.push('按回营者的草图换路 '+c.turns+' 次')
 if(c.position&&!c.sheltered)actions.push('同伴已到'+c.position.terrain+'掩护，未见他在此挨打')
 if(c.sheltered)actions.push('同伴依险掩护 '+c.sheltered+' 次')
 if(c.ask>c.usual)actions.push('从原请领 '+c.usual+' 份改为 '+c.ask+' 份')
 if(c.deferred)actions.push('暂缓分食最后一份军粮 '+c.deferred+' 人时')
 if(c.retreat)actions.push(c.retreat)
 if(actions.length)c.action=actions.join('，')+'。'
 const choices=[]
 const lesson=terrainLearning(w)&&terrainDiagnosis(m,row)
 if(lesson)choices.push(lesson)
 if(m.kind==='出征'&&m.left){
  if(c.out&&!m.post)choices.push(['分粮','去程分完了军粮，没能给岗哨留粮'])
  if(c.watch?.failed)choices.push(['分哨',c.watch.state])
  if(m.post&&!m.held&&!m.success&&c.resistance>=8)choices.push(['收兵','连续 '+c.resistance+' 时遭遇持械守军，未能守住'])
 }
 if(!row.ok&&m.kind!=='探路'){
  if(row.report==='队长受伤，撤退'||row.report==='未能凑齐两人和武器'||row.report==='人手不足，撤队'||
     row.report==='集结超时，取消行动'||row.report==='没有会造武器的人，改日再议')choices.push(['整队',row.report])
  if(row.report==='缺少足够走完往返路程的口粮')choices.push(['整队',row.report])
 }
 const learned=terrainLearning(w)&&w.river.versions[g.school?.军队]?.steps
 for(const [k,why]of choices)if(!c.orders.includes(k)&&!(learned&&learned.includes(k))){
  c.lesson=why+'。下次试试「'+k+'」。'
  return [k]
 }
 return []
}

// A local survey can choose defensible ground overlooking the route. The
// only distant candidate permitted here came from a signed return.
export function rearPost(w,m,a){
 const c=m.campaign,r=c.route,guide=w.people[m.lead-1]
 if(r.bank)return {p:r.bank,why:'按回营者记下的渡口守近岸'}
 const options=[]
 for(const v of [a,guide]){
  const sight=v.sight||4
  for(let x=-sight;x<=sight;x++)for(let y=Math.abs(x)-sight;y<=sight-Math.abs(x);y++){
   const p=v.p+x+256*y
   if(p<0||p>65535||dist(v.p,p)>sight||dist(p,m.home)>=dist(p,m.p))continue
   if(dist(p,m.home)+dist(p,m.p)>r.distance+2||w.traffic?.points[p]||w.build[p]||tile(w,p)<3||tile(w,p)>=7)continue
   const atFord=near(p).some(q=>dist(v.p,q)<=sight&&w.traffic?.bridges[q]&&dist(q,m.p)<dist(p,m.p))
   const hill=ground(w,p).guard
   if(!atFord&&(!trained(c.orders,'分哨')||hill<24))continue
   options.push({p,score:(atFord?60:0)+hill-dist(p,m.home)*2,why:atFord?'守住看得见的桥头':'在粮道旁借地形掩护'})
  }
 }
 return options.sort((a,b)=>b.score-a.score)[0]||{p:m.home,why:'留守主仓，保护后方'}
}
