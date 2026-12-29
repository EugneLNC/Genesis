import {bite} from './bread-trail.mjs'
import {clearSlot} from './roster.mjs'
import {roadTask} from './road-use.mjs'
import {reviewWorkDuty,signWorkDuty,returnWorkDuty} from './works-duty.mjs'
import {marketOffer,cargoCapacity,arrivals,fulfil} from './commerce.mjs'
import {regionalTrade,overdue,reviewOffers,marketHour,marketClose,marketLoad,marketDeal,yieldReport,consignmentOffer,balance as depotQuote} from './markets.mjs'
import {seeDepot,bringDepot,prepareRoute,signTerminal,retryElsewhere,rally,branchDepot,recordSignature} from './terminals.mjs'
import {readyForConsignment,filterConsignment} from './consignment.mjs'
import {assignWatch,equipWatch,watch,standWatch,rearReceipt} from './watch.mjs'
import {fieldLearning,fieldPack,feedMarch,markMarch,fieldRetreat,fitRear,coverTarget,relieveLeader} from './campaign-field.mjs'
import {terrainLearning,trailStep,confirmStep,seeScreen,seeBlow} from './campaign-tactics.mjs'
import {missingGuards} from './campaign-school.mjs'
import {testify} from './divinity.mjs'
import {hash,dist,tile,item,valid} from './web/land.js'
import {log} from './rules.mjs'
import {bond,relation,kin,claim,violence} from './social.mjs'
import {hit} from './review.mjs'
import {route} from './guidance.mjs'
import {localReview,proposeCharter,charterDelivery,recordReturn,govern,governmentView} from './polity.mjs'
import {storeLabor} from './attainment.mjs'
import {moveCargo} from './stockbook.mjs'
import {toolsIssued} from './merchant.mjs'
import {amendPickup,recordTrip,paceEnvoy,finishEnvoy,meetEnvoy,returnedEnvoy,closeLetters} from './pickup.mjs'
import {recruit,enlist,conclude,scoutReport,companion,witnessWait,organized,shouldRefuse,missingOrders} from './expedition.mjs'
import {hearQuartermaster,localLaw,authorized,dispatchGrain,settleDistrict} from './commons.mjs'
import {occupation,delivered,goalBonus} from './ages.mjs'
import {reviewAgenda,registerResolution,hearResidents,reportResolution} from './reform.mjs'
import {moveTo,atCounter,marketApproach} from './traffic.mjs'

const goods={stock:'粮',wood:'木',stone:'石'}
const who=(w,id)=>!id?undefined:w.people[id-1]?.id===id?w.people[id-1]:w.people.find(a=>a.id===id)
const group=(w,id)=>w.civic.groups[id]
const label=(w,id)=>w.tribes[id]?.name||'游民'
const key=(i,j)=>Math.min(i,j)+'-'+Math.max(i,j)
const armed=k=>k==='袭仓'||k==='出征'||k==='驰援'
const alive=a=>a&&!a.dead&&a.kind==='human'
const nearHome=(a,g,r=6)=>dist(a.p,g.p)<=r
const bin=(w,g)=>w.build[g.p]?.kind==='store'&&w.build[g.p].clan===g.id&&!w.river?.control?.[g.p]?.captured?w.build[g.p]:null
function own(w,g){
 const people=[]
 for(const id of g.members){
  const a=who(w,id)
  if(alive(a)&&a.tribe===g.id)people.push(a)
 }
 return people
}
// Only a granary within six tiles can contest a claim. Cache its vicinity for
// this hour outside the serialised world, instead of scanning all settlements
// for every piece of gathered wood. Candidate order remains original clan order.
const contexts=new WeakMap()
const sector=p=>((p&255)>>3)+((p>>11)*32)
function districts(w){
 const hubs=new Map()
 for(const g of Object.values(w.civic.groups)){
  if(g.extinct||!bin(w,g))continue
  const root=sector(g.p)
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
   const k=root+x+32*y
   if(!hubs.has(k))hubs.set(k,[])
   hubs.get(k).push(g)
  }
 }
 contexts.set(w,{hubs,hour:w.t})
}
// Old treaties remain available to the historian. Keep just the surviving
// endpoints in the live map. The order is the original order of first contact.
const diplomacy=new WeakMap()
function liveTreaties(w){
 const s=w.civic,active=r=>!s.groups[r.i]?.extinct&&!s.groups[r.j]?.extinct
 if(!w.river||w.people.length<220)return Object.values(s.pairs).filter(active)
 let d=diplomacy.get(s.pairs)
 if(!d){
  d={active:Object.values(s.pairs).filter(active)}
  diplomacy.set(s.pairs,d)
 }
 return d.active.filter(active)
}
// A vanished settlement cancels only its own alliances. Endpoint lists retain
// historical treaties as well, including those whose other endpoint is extinct.
const neighboursByPair=new WeakMap()
function putPair(rows,r){
 (rows[r.i]??=[]).push(r)
 if(r.i!==r.j)(rows[r.j]??=[]).push(r)
}
function treatiesOf(w,id){
 const pairs=w.civic.pairs
 if(!w.river||w.people.length<220)return Object.values(pairs).filter(r=>r.i===id||r.j===id)
 let rows=neighboursByPair.get(pairs)
 if(!rows){
  rows=Object.create(null)
  for(const r of Object.values(pairs))putPair(rows,r)
  neighboursByPair.set(pairs,rows)
 }
 return rows[id]||[]
}
function pair(w,i,j){
 const pairs=w.civic.pairs,k=key(i,j)
 if(pairs[k])return pairs[k]
 const r=pairs[k]={i:Math.min(i,j),j:Math.max(i,j),trust:38,hate:0,border:0,raids:0,trade:0,hits:0,peace:0}
 diplomacy.get(pairs)?.active.push(r)
 const rows=neighboursByPair.get(pairs)
 if(rows)putPair(rows,r)
 return r
}
function story(w,g,kind,text,a,p,detail={}){
 const msg=g.name+' · '+text
 const e=log(w,msg,a?.id||0,'civic',p??a?.p??g.p)
 e.tribe=g.id;e.detail={kind,...detail}
 const s=w.civic
 s.counts[kind]=(s.counts[kind]||0)+1
 if(!s.first[kind]){s.first[kind]=w.t;e.first=true}
 s.recent.unshift({msg,t:w.t,p:e.p,id:e.id,kind})
 if(s.recent.length>10)s.recent.pop()
 return e
}
export function startSociety(w){
 w.civic={fruit:.67,regrow:72,groups:{},pairs:{},parties:[],seq:0,first:{},counts:{},recent:[]}
}
// Only geography, provisions and familiarity are initial conditions. No assigned polity or enemy.
export function frontier(w,rich){
 const s=w.civic
 s.demo=true;s.fruit=rich?1:.58;s.regrow=rich?36:78
 w.title=rich?'三湾 · 丰年':'三湾 · 薄收';w.offline=true
 const camps=[w.focus-10-4*256,w.focus+9-3*256,w.focus+2+8*256]
 for(let x=-23;x<=23;x++)for(let y=-15;y<=16;y++){
  const p=w.focus+x+256*y
  const r=hash(w.seed+77,p)
  const garden=x< -4&&y<2
  w.tiles[p]=y===-14&&x<14||y===14&&x>0?2:r<.08?5:4
  w.items[p]=tile(w,p)<3?'':r<(x>4?.08:.15)?'tree':r<.21?'rock':r<.21+(rich?.108:garden?.085:.05)?'bean':''
 }
 for(const [i,p] of camps.entries()){
  w.build[p]={kind:'store',stock:[20,4,5][i],wood:[2,6,5][i],stone:[0,7,1][i],by:i*8+1}
  w.items[p]=''
  const people=w.people.slice(i*8,i*8+8)
  for(const [j,a] of people.entries()){
   a.p=a.from=p+[-1,1,-256,256,-257,257,-255,255][j]
   w.items[a.p]=''
   for(const b of people)if(a!==b)bond(w,a,b,16,8,0,'同行进谷')
  }
 }
 log(w,'同行者在三处旧粮仓旁歇脚。西北野果多，东岸有石料。',0,'opening',w.focus)
}
function establish(w,t){
 const g=group(w,t.id)
 if(g)return g
 const v=w.civic.groups[t.id]={id:t.id,name:t.name,p:t.p,members:[],stores:[],known:{},claims:{},next:0,scarcity:0,ledger:{},history:[]}
 story(w,v,'立族',who(w,t.founder).name+'与彼此信任的同伴结成部落',who(w,t.founder))
 return v
}
function countGoods(w,g){
 const r={stock:0,wood:0,stone:0}
 for(const p of g.stores){
  const b=w.build[p]
  if(b?.clan===g.id)for(const k in r)r[k]+=b[k]||0
 }
 return r
}
function spot(w,g,id,p,b){
 if(!id||id===g.id||!group(w,id))return
 if(!g.known[id])story(w,g,'相遇','发现了'+label(w,id)+'的粮仓',null,p,{other:id})
 if(b.stock==null&&g.known[id]?.p===p)return
 g.known[id]={p,t:b.t??w.t,stock:b.stock,wood:b.wood,stone:b.stone}
 pair(w,g.id,id)
}
function support(a,leader){
 const r=relation(a,leader),past=a.votes?.[leader.id]||0
 return {past,family:kin(a,leader),score:r.trust+r.friend*.25-r.hate+past*14}
}
function rating(a){return (a.accord||0)*12+(a.service||0)*.3+(a.trait==='互助'?4:0)}
function assess(w,m,ok){
 if(m.judged)return
 m.judged=true
 const leader=who(w,m.lead)
 if(!leader||leader.life!==m.life)return
 const changes=[]
 for(const id of m.support){
  const a=who(w,id)
  if(!alive(a)||a===leader||a.tribe!==m.from||dist(a.p,leader.p)>6)continue
  const votes=a.votes??={}
  const old=votes[leader.id]||0
  votes[leader.id]=Math.max(-5,Math.min(5,old+(ok?1:-1)))
  const r=bond(w,a,leader,ok?2:-3,ok?6:-12,0,ok?'兑现委托':'委托落空')
  changes.push({id,name:a.name,trust:r.trust,score:votes[leader.id]})
 }
 leader.accord=(leader.accord||0)+(ok?1:-1)
 story(w,group(w,m.from),ok?'履约':'失信',leader.name+(ok?'完成':'未完成')+'委托'+(changes.length?'，'+changes.length+' 位支持者改变了看法':'，尚未当面告知支持者'),leader,null,{mission:m.id,changes})
}
function empty(w,g){
 if(g.extinct)return
 g.extinct=true
 if(w.river?.schema>=11)g.emptySince=w.t
 for(const r of treatiesOf(w,g.id)){
  r.war=null;r.ally=false
 }
 story(w,g,'离散','最后的成员已经离开，旧营地不再有人守候')
}
export function meet(w,actors,nearby,buildings=Object.keys(w.build)){
 const s=w.civic
 for(const t of Object.values(w.tribes||{})){
  const g=establish(w,t);g.members=[];g.stores=[]
 }
 for(const a of actors)if(a.tribe&&group(w,a.tribe))group(w,a.tribe).members.push(a.id)
 for(const p of buildings){
  const b=w.build[p]
  if(!b)continue
  if(b.kind!=='store'&&b.kind!=='field'&&b.kind!=='pen')continue
  if(!b.clan){
   const owner=who(w,b.by)
   if(owner?.tribe)b.clan=owner.tribe
  }
  const g=group(w,b.clan)
  if(!g||b.kind!=='store'||w.river?.control?.[p]?.captured)continue
  b.wood??=0;b.stone??=0;g.stores.push(+p)
 }
 const active=w.t%6===0?new Set(s.parties.filter(m=>!m.done&&m.kind!=='传令'&&!(w.river?.play&&w.river.play!=='sandbox'&&m.stage==='据守')).map(m=>m.from)):null
 for(const g of Object.values(s.groups)){
  if(!g.members.length){
   empty(w,g)
   if(w.river?.schema>=11)g.emptySince??=w.t
   continue
  }
  if(g.extinct){diplomacy.delete(s.pairs);if(g.emptySince!=null)delete g.emptySince}
  g.extinct=false
  if(!bin(w,g)&&g.stores.length)g.p=g.stores.sort((p,q)=>dist(p,g.p)-dist(q,g.p))[0]
  const b=bin(w,g)
  if(b)g.claims[g.p]=w.t
  if(w.t%12===0)for(const p in g.claims)if(w.t-g.claims[p]>96)delete g.claims[p]
  const total=countGoods(w,g)
  let low=0
  for(const id of g.members){
   const a=who(w,id)
   if(a.food<43&&!a.bag)low++
  }
  g.need=Math.max(2,Math.ceil(g.members.length*.7))
  g.low=low
  if(w.river?.schema>=35&&g.assembly)hearResidents(w,g)
  if(w.river?.schema>=69&&g.handoff&&w.t%6===0)closeLetters(w,g)
  g.scarcity=Math.max(0,Math.min(48,g.scarcity+(total.stock<g.need||low>=2?1:-2)))
  if(g.tradeBook?.open?.length&&regionalTrade(w))overdue(w,g)
  if(w.t%3)continue
  const people=own(w,g)
  for(const a of people){
   if(w.river?.schema>=77){
    if(a.sawBin)bringDepot(w,g,a)
    if(g.stores.length>1&&!a.guide&&!a.duty)for(const p of g.stores)if(p!==g.p&&dist(a.p,p)<=2)seeDepot(w,g,a,p)
   }
   for(const m of a.memory){
    if(m.k!=='house'||m.t!==w.t||m.source||dist(a.p,m.p)>5)continue
    const store=w.build[m.p]
    if(store?.kind==='store'&&store.clan&&store.clan!==g.id){
     const sight=a.sighting={id:store.clan,p:m.p,t:w.t,stock:store.stock,wood:store.wood,stone:store.stone}
     if(nearHome(a,g,7))spot(w,g,sight.id,m.p,sight)
    }
   }
   if(a.sighting&&nearHome(a,g,6)&&w.t-a.sighting.t<48){
    const v=a.sighting;spot(w,g,v.id,v.p,v);clearSlot(a,'sighting')
   }
   if(!a.duty&&!a.guide&&nearHome(a,g,6)){
    for(const b of nearby(a)){
     if(!b.tribe||b.tribe===a.tribe||!group(w,b.tribe)||dist(a.p,b.p)>2||!bin(w,group(w,b.tribe)))continue
     if(!g.known[b.tribe]&&relation(a,b).trust>=38)spot(w,g,b.tribe,group(w,b.tribe).p,{})
    }
   }
  }
  if(active&&w.t>=g.next&&b&&!active.has(g.id)&&Object.keys(g.known).length)consider(w,g,people,b,total)
  else if(active&&w.river?.schema>=45&&w.t>=g.next&&b&&readyForConsignment(w,g))consider(w,g,people,b,total,true)
 }
 districts(w)
}
function council(w,g,people,nominees){
 const eligible=people.filter(a=>!a.duty&&!a.guide&&!a.project&&a.age>=40&&a.food>=50&&a.hp>53&&nearHome(a,g,8))
 // In crowded centres shortlist experienced speakers and rotate newcomers.
 // All eligible neighbours can still vote; retain dissent as well as assent.
 let candidates=nominees?eligible.filter(a=>nominees.has(a.id)):eligible
 if(candidates.length>32){
  const shortlist=candidates.slice().sort((a,b)=>rating(b)-rating(a)||a.id-b.id)
  candidates=shortlist.slice(0,8)
  for(let i=0;i<8;i++)candidates.push(shortlist[8+(i+Math.floor(w.t/6)*8)%(shortlist.length-8)])
 }
 let best=null
 for(const a of candidates){
  const yes=[],no=[]
  for(const b of eligible)if(a!==b&&dist(a.p,b.p)<=6)(support(b,a).score>=42?yes:no).push(b)
  if(!yes.length)continue
  const score=rating(a)+yes.length*5+a.food*.08
  if(!best||score>best.score)best={a,yes,no,score}
 }
 return best
}
function consider(w,g,people,b,total,shipmentOnly=false){
 const ballot=council(w,g,people)
 if(!ballot)return
 const options=[]
 for(const [id,seen] of Object.entries(g.known)){
  const t=group(w,+id)
  if(!t||t.extinct||w.t-seen.t>240||g.id===+id)continue
  const r=pair(w,g.id,+id)
  if(r.busy>w.t||w.river?.control?.[seen.p]?.id===g.id)continue
  const distCost=dist(g.p,seen.p)
  const recent=w.feuds?.[key(g.id,+id)]
  const injury=recent&&w.t-recent.last<72?Math.min(45,12*recent.count):0
  const scarce=total.stock<g.need||g.low>=2
  const grievance=r.hate+injury+Math.min(scarce?54:36,r.border*6)
  const war=r.war
  const offer=(kind,score,reason,extra={})=>options.push({kind,t,r,p:seen.p,score:score-distCost*.35+(w.river?goalBonus(g,kind):0),reason,...extra})
  if(shipmentOnly){
   consignmentOffer(w,g,b,t.id,seen,r,offer)
   continue
  }
  const canArm=b.wood>0||ballot.a.weapon
  if(war){
   if(r.hits>=3||w.t-war.since>42||b.stock===0||people.length<=3||g.peaceVoice>w.t){
    const giveUp=people.length<=3||war.loss[g.id]>=2||!b.stock&&g.low>=2
    offer(giveUp?'投降':'议和',130,'伤亡与消耗让继续交战得不偿失')
   }else if(canArm)offer('出征',102,'交战尚未结束，守卫和粮仓仍受威胁')
   continue
  }
  if(r.debtor===g.id&&r.debt&&b.stock>g.need&&r.hate<55&&w.t>r.lastRaid+6){
   offer('赔偿',98,'粮食有了结余，愿偿还此前的损失');continue
  }
  const call=g.calls?.[id]
  if(r.ally&&call&&call.until>=w.t&&call.enemy!==g.id&&canArm&&b.stock>=2)
   offer('驰援',105,'盟友的求援信已送到',{enemy:call.enemy})
  if(!r.ally&&r.trade>=2&&r.trust>=60&&r.hate<20)offer('结盟',85,'两次守约，愿意互相保护')
  if(r.ally&&g.danger&&g.danger.until>w.t&&g.danger.enemy!==+id&&!g.danger.sent)
   offer('求援',110,'部落遭袭，向盟友请求守卫',{enemy:g.danger.enemy})
  if(ballot.yes.length>=ballot.no.length)proposeCharter(w,g,b,r,seen,offer)
  if(r.peace<=w.t&&!r.ally&&canArm&&b.stock>=1&&(r.raids>=1||injury>0||r.border>=3)&&grievance>=52)
   offer('出征',90,'怨恨 '+Math.round(r.hate)+'，伤人积怨 '+injury+'，越界 '+r.border+' 次')
  if(w.river)marketOffer(w,g,b,t,seen,r,offer)
  const payment=b.stone>0?'stone':b.wood>1?'wood':null
  if(!regionalTrade(w)&&scarce&&payment&&r.hate<55&&(seen.stock==null||seen.stock>0)&&(!r.refused||w.t-r.refused>32))
   offer('换粮',65+(seen.stock||0)*.6,'仓粮不足，用'+goods[payment]+'换粮',{payment})
  if(!regionalTrade(w)&&!scarce&&b.stock>=g.need+3&&(!b.stone||!b.wood)&&r.hate<30)
   offer('易物',42,'粮食有余，缺'+(!b.stone?'石料':'木材'),{payment:'stock',want:b.stone?'wood':'stone'})
  if(g.scarcity>=12&&scarce&&r.peace<=w.t&&!r.ally&&canArm&&(seen.stock==null||seen.stock>0)&&(!payment||r.refused||r.hate>20||g.low>1))
   offer('袭仓',49+g.low*9+(r.refused?24:0)+Math.min(12,seen.stock||0),'存粮 '+total.stock+'，'+g.low+' 人缺食，'+(r.refused?'上次交易未成':'补给告急'))
  if(g.scarcity>=30&&g.low&&r.hate<30&&(seen.stock||0)>=5&&(!canArm||r.ally))
   offer('迁居',74,'本地粮食难以为继，投奔有余粮的邻居')
 }
 if(shipmentOnly)filterConsignment(w,g,options)
 if(regionalTrade(w))reviewOffers(w,g,options)
 if(!shipmentOnly&&w.river?.schema>=77&&g.terminals)for(const o of options)if(o.terms)prepareRoute(w,g,ballot.a,o,depotQuote)
 const ranked=options.sort((x,y)=>y.score-x.score)
 const pick=w.river?.schema>=35?reviewAgenda(w,g,ballot,ranked,nominees=>council(w,g,people,nominees)):ranked[0]
 if(!pick)return
 if(w.river?.schema>=69&&amendPickup(w,g,b,pick,pick.delegate||ballot))return
 const mission=propose(w,g,pick.delegate||ballot,pick,w.river?.schema>=84&&g.project?nominees=>council(w,g,people,nominees):null)
 if(w.river?.schema>=35)registerResolution(w,g,pick,mission)
}
function tell(w,m,kind,msg,a,p,more={}){
 const g=group(w,m.from)
 // A receipt travels with the envoy. The assembly only sees it after
 // actual return. Dispatch at home alone never certifies delivery.
 if(w.river?.schema>=35&&w.river.play!=='sandbox'&&!w.fixedRoutines&&kind==='赈济'&&
    (m.kind==='议约'||m.kind==='赈济')&&more.sent>0)m.acknowledged={t:w.t,to:m.to,qty:more.sent}
 if(w.river&&['撤回','中断','拒绝','接受','退出','交锋'].includes(kind))m.lastReport=msg
 return story(w,g,kind,label(w,m.to)+' · '+msg,a,p,{mission:m.id,other:m.to,kindOf:m.kind,members:m.ids,...more})
}
export function propose(w,g,ballot,pick,elect){
 let {a,yes,no}=ballot
 const {kind,t,p,r}=pick
 if(!yes.length||a.tribe!==g.id||a.duty||a.guide)return
 // Light loads need no extra wagon hand. The team's own escort orders
 // still apply in recruit(), and load capacity still uses the actual crew.
 const hand=w.river?.schema>=25&&pick.terms?.hand&&regionalTrade(w)
 const order=hand?{...pick,convoy:false}:pick
 let dispatch=w.river?recruit(w,g,ballot,order):null
 if(dispatch===false)return
 let duty
 if(w.river?.schema>=84&&g.project&&dispatch?.role==='商队'){
  const decision=reviewWorkDuty(w,g,ballot,pick,dispatch,elect&&((nominees)=>{
   const b=elect(nominees)
   if(b)return {ballot:b,dispatch:recruit(w,g,b,order,nominees)}
  }))
  if(decision===false)return
  if(decision){
   ;({ballot,dispatch,duty}=decision)
   ;({a,yes,no}=ballot)
  }
 }
 const members=dispatch?.members||[a]
 if(dispatch){
  a=dispatch.leader
  const voters=[ballot.a,...yes,...no].filter(b=>b.id!==a.id)
  yes=voters.filter(b=>!dispatch.refused.includes(b.id));no=voters.filter(b=>dispatch.refused.includes(b.id))
  if(!yes.length)return
 }else if(armed(kind)||kind==='迁居')members.push(...yes.filter(b=>!b.duty&&!b.guide&&b.food>=46).slice(0,2))
 if(armed(kind)&&members.length<2&&!dispatch?.scout)return
 const m={id:++w.civic.seq,from:g.id,to:t.id,lead:a.id,life:a.life,kind,p,home:g.p,since:w.t,stage:'集结',ids:members.map(v=>v.id),
  payment:pick.payment,want:pick.want,enemy:pick.enemy,support:yes.map(b=>b.id),cargo:{},reason:pick.reason}
 if(pick.convoy)m.convoy=true
 if(w.river&&pick.payment&&r.ally)m.promisedTrade=true
 if(w.river)enlist(w,m,dispatch)
 if(m.payment&&pick.terms&&regionalTrade(w))m.terms=pick.terms
 if(m.terms?.backup)m.terms.opposed=no.length
 if(m.terms?.switched||g.terminals?.offices&&m.team?.role==='商队')signTerminal(w,g,m,no.length)
 if(w.river?.schema>=69)recordTrip(w,m,{a,yes,no},pick)
 if(duty)signWorkDuty(w,m,duty)
 w.civic.parties.push(m)
 for(const b of members)b.duty=m.id
 g.next=w.t+14;r.busy=w.t+12
 if(kind==='求援'&&g.danger)g.danger.sent=true
 const voters=yes.map(b=>({id:b.id,name:b.name,...support(b,a)}))
 tell(w,m,'提议',a.name+'提议'+kind+'。'+m.reason+'。'+yes.length+' 人支持，'+no.length+' 人拒绝',a,null,{voters,refused:no.map(b=>b.name)})
 return m
}
function team(w,m){
 return m.ids.map(id=>who(w,id)).filter(a=>alive(a)&&a.duty===m.id&&a.tribe===m.from)
}
function finish(w,m){
 const g=group(w,m.from)
 if(g?.watch===m.id)delete g.watch
 if(g&&(m.team?.workDuty||g.workDuty&&m.team?.role==='商队'))returnWorkDuty(w,g,m)
 if(w.river)conclude(w,group(w,m.from),m)
 if(m.terms)marketClose(w,m)
 if(m.encounter)finishEnvoy(w,m)
 for(const id of m.ids){
  const a=who(w,id)
  if(a?.duty===m.id){clearSlot(a,'duty');clearSlot(a,'march')}
 }
 m.done=true
}
function move(w,a,p,m){
 const path=a.march??={blocked:[]}
 const from=a.p,usual=route(w,a,path,p)
 const q=m?.campaign?.trail?trailStep(w,m,a,usual,path):usual
 if(dist(q,a.p)===1&&valid(q)&&tile(w,q)>=3&&tile(w,q)<7&&moveTo(w,a,q)&&m?.campaign?.trail)
  confirmStep(w,m,a,from,usual,q)
}
function order(m){
 return m.stage==='集结'?rally(m):m.stage==='回程'?m.home:m.p
}
export function commission(w,a,z){
 if(!a.tribe||a.kind!=='human'||a.dead)return
 const g=group(w,a.tribe)
 if(!g||a.guide||z.guided||z.emergency||a.water<25||a.hp<=20||a.food<30||z.action==='逃离')return
 if(a.duty){
  const m=w.civic.parties.find(v=>v.id===a.duty)
  if((m?.campaign||m?.reliefAt)&&fieldLearning(w)&&
    (a.life!==(m.consent?.[a.id]??m.life)||a.tribe!==m.from||m.stage==='集结'&&shouldRefuse(w,a)))return
  if(m?.kind==='守粮道')return {a,e:z.e,target:order(m),action:m.kind+' · '+m.stage,reason:m.reason,civic:true,mission:m,policyChoice:false}
  if(m){
   const target=marketApproach(w,m)??coverTarget(w,m,a)??order(m)
   const ally=companion(w,m,a,target)
   if(ally)return {...z,target:a.p,action:'等候同伴',reason:'看见'+ally.name+'落在后面，稍等再一起走',civic:true,mission:m,waitFor:ally.id,policyChoice:false}
   return {...z,target,action:m.kind+' · '+m.stage,reason:m.reason,civic:true,mission:m,policyChoice:false}
  }
 }
 if(!bin(w,g)||a.project||a.yardPlan||z.policyChoice||z.e?.action||z.foe||z.research||a.age<40||a.food<55)return
 const b=bin(w,g)
 if(a.built&&nearHome(a,g,8)&&((a.wood>=4&&b.wood<15)||(a.stone>=2&&b.stone<10)))
  return {...z,target:g.p,action:'交存材料',civic:true,reason:'留足自用，余料入公仓'}
 if(a.bag&&!a.load&&g.scarcity>=6&&a.food>=72&&nearHome(a,g,7)&&
    !(w.river?.schema>=32&&a.seedTrip?.life===a.life&&a.seedTrip?.picked!=null&&a.bag===1))
  return {...z,target:g.p,action:'入仓',reason:'公仓粮少，先把余粮送回去'}
 if(g.scarcity>=6&&!a.bag&&a.food>=66&&(a.role==='采集者'||a.trait==='互助')){
  const bean=a.memory.filter(m=>m.k==='bean').sort((x,y)=>dist(a.p,x.p)-dist(a.p,y.p))[0]
  if(bean)return {...z,target:bean.p,action:'觅食',reason:'族里缺粮，去采果子'}
 }
 if(a.role==='石工'&&a.stone<2&&b.stone<3&&a.built){
  const rock=a.memory.find(m=>m.k==='rock'&&dist(m.p,a.p)<=5)
  if(rock)return {...z,action:'采石',target:rock.p,reason:'用熟悉的采石手艺为部落补货'}
 }
}
export function arrive(w,a,z){
 if(z.waitFor){witnessWait(w,z.mission,a,z.waitFor);return}
 move(w,a,z.target,z.mission)
 if(z.mission){
  const m=z.mission
  if(m.campaign&&a.p===z.target&&a.p!==m.p)seeScreen(w,m,a)
  if(a.id===m.lead&&a.p===marketApproach(w,m))m.checkedIn=w.t
  return
 }
 if(a.p!==z.target)return
 const g=group(w,a.tribe),b=g&&bin(w,g)
 if(!b||a.p!==g.p)return
 atCounter(w,a,z.target,z.action,()=>{
  for(const k of ['wood','stone']){
   const n=Math.max(0,a[k]-(k==='wood'?2:1))
   if(!n)continue
   b[k]+=n;a[k]-=n
   a.service=(a.service||0)+1
   if(!g.ledger[k])story(w,g,'入库',a.name+'交存 '+n+' '+goods[k],a)
   g.ledger[k]=(g.ledger[k]||0)+n
   storeLabor(w,g,a,k,n)
  }
 })
}
function divide(w,g,a,role){
 const rows=a.labour??=[]
 rows.push(role);if(rows.length>12)rows.shift()
 const n=rows.filter(x=>x===role).length
 if(n<3||a.role===role||a.role&&n<=rows.filter(x=>x===a.role).length)return
 const old=a.role
 a.role=role
 if(g)story(w,g,'分工',a.name+(old?'从'+old+'转为':'常做这份工，成为')+role,a,null,{role,old,n})
}
export function recognize(w,z,before){
 const {a,action}=z,g=group(w,a.tribe)
 if(w.river?.schema>=81)roadTask(w,z,before)
 if(z.guided){
  if(g&&a.guide?.leader&&a.guide.leader!==a.lastLed){
   a.lastLed=a.guide.leader;story(w,g,'引导',a.name+'按玩家引导同行',a)
  }
  return
 }
 const role=a.wood>before[1]?'伐木者':a.stone>before[2]?'石工':a.hand?.made>before[3]?'工匠':
  a.bag>before[0]?({收割:'农夫',拾穗:'采集者',拾蛋:'牧人',挤奶:'牧人',觅食:'采集者'}[action]):
  a.bag<before[0]&&['运粮入仓','入仓'].includes(action)?'运粮人':null
 if(a.hand?.made>before[3]&&a.tool?.teacher&&g){
  const teacher=who(w,a.tool.teacher)
  if(teacher?.arrived&&teacher.tribe===g.id&&teacher.arrived.skills.includes(a.tool.id)&&a.tool.source!=='研究遗物'){
   story(w,g,'授徒',teacher.name+'从'+label(w,teacher.arrived.from)+'带来的手艺，由'+a.name+'亲手再制成功',a,null,{teacher:teacher.id,design:a.tool.id,serial:a.tool.serial})
  }
 }
 if(!role)return
 divide(w,g,a,role)
 if(!g)return
 if(role==='运粮人'){
  a.service=(a.service||0)+1
  const owner=group(w,w.build[a.p]?.clan)
  if(owner)owner.ledger.food=(owner.ledger.food||0)+before[0]-a.bag
  storeLabor(w,owner,a,'stock',before[0]-a.bag)
 }
 if(!['伐木者','石工','采集者','农夫'].includes(role))return
 if(nearHome(a,g,10))g.claims[a.p]=w.t
 if(regionalTrade(w))yieldReport(w,g,a,role,before,z.action)
 const ctx=contexts.get(w)
 const neighbours=ctx?.hour===w.t?(ctx.hubs.get(sector(a.p))||[]):Object.values(w.civic.groups)
 for(const t of neighbours){
  if(t.id===g.id||t.extinct||!bin(w,t)||!nearHome(a,t,6))continue
  if(!t.members.some(id=>dist(who(w,id).p,a.p)<=4))continue
  if(!Object.keys(t.claims).some(p=>dist(+p,a.p)<=3))continue
  const r=pair(w,g.id,t.id)
  if(w.t-(r.dispute??-24)<18)continue
  r.dispute=w.t;r.border++
  spot(w,t,g.id,g.p,{})
  story(w,t,'越界',g.name+'的'+a.name+'在常用地采集，双方第 '+r.border+' 次争执',a,a.p,{other:g.id})
 }
}
export function reportTheft(w,a,owner,p,n){
 if(!w.civic||!owner||!a.tribe||owner===a.tribe)return
 const g=group(w,owner),t=group(w,a.tribe)
 if(!g||!t)return
 const r=pair(w,owner,t.id)
 const witnesses=own(w,g).filter(b=>dist(b.p,p)<=4)
 if(!witnesses.length){
  story(w,g,'失粮',n+' 份粮失踪，现场没有目击者',null,p)
  return
 }
 for(const b of witnesses){
  const c=claim(w,b,a,'擅取他族口粮',100,null,'亲眼看见'+a.name+'取走 '+n+' 粮')
  if(c){c.site=p;c.incident=p+'-'+w.t+'-'+a.id}
 }
 r.raids++;r.debt=(r.debtor===t.id?r.debt||0:0)+n;r.debtor=t.id;r.lastRaid=w.t
 r.hate=Math.min(100,r.hate+25+Math.min(18,n*6));r.trust=Math.max(0,r.trust-20)
 if(r.ally){r.ally=false;story(w,g,'违约',t.name+'破坏盟约',a,p,{other:t.id})}
 g.danger={enemy:t.id,until:w.t+52}
 const roots=[...new Set(witnesses.map(b=>b.id))]
 story(w,g,'目击',t.name+'取走 '+n+' 粮，'+roots.length+' 人亲眼看见',witnesses[0],p,{roots,actor:a.id,other:t.id})
}
function launch(w,m,crew,b){
 const a=crew[0],g=group(w,m.from)
 const r=pair(w,m.from,m.to)
 const stop=(why,denied=false)=>{
  if(w.river?.schema>=35)reportResolution(w,g,m,why,denied)
  tell(w,m,'撤回',why,a);finish(w,m)
 }
 if(!b)return stop('粮仓已毁，取消行动')
 if(m.kind==='守粮道'){
  if(!equipWatch(w,m,a,g,b))return stop('装备或口粮不足，留守提案作废')
  tell(w,m,'出发',a.name+'领取一份军粮，前往守备处',a)
  return
 }
 if(armed(m.kind)&&!b.stock&&!(w.river?.schema>=15&&w.river.play!=='sandbox'&&!w.fixedRoutines&&m.team&&g.statute)&&crew.some(v=>v.food+44*v.bag<30+2.2*dist(m.home,m.p)))return stop('缺少足够走完往返路程的口粮')
 if(!m.support.some(id=>{const v=who(w,id);return alive(v)&&v.tribe===g.id&&
   (!m.campaign||!fieldLearning(w)||m.consent[id]===v.life&&dist(v.p,g.p)<=8&&!v.guide)&&support(v,a).score>=38}))return stop('支持者撤回了委托')
 if(m.payment){
  const capacity=cargoCapacity(w,m,crew)
  const limit=capacity?Math.max(0,Math.min(capacity,m.payment==='stock'?authorized(w,g,b.stock,Math.max(0,b.stock-g.need)):(b[m.payment]||0)-1)):
    Math.min(b[m.payment],m.payment==='stock'?authorized(w,g,b.stock,3):2)
  const amount=m.terms?marketLoad(w,m,b,limit):limit
  if(!amount&&w.river?.schema>=77&&retryElsewhere(w,g,m,a,b,depotQuote))return
  if(!amount)return stop(m.terms?.declined||'货物已经用完')
  moveCargo(w,b,m,-amount,'交易转出',m.payment);m.cargo[m.payment]=amount
  if(g.terminals?.offices)recordSignature(w,g,m,amount)
 }
 if(m.kind==='赔偿'){
  if(!r.debt||r.debtor!==g.id||b.stock<r.debt)return stop('赔偿尚未凑齐')
  m.cargo.stock=r.debt;moveCargo(w,b,m,-r.debt,'赔偿转出')
 }
 if(m.kind==='议约'||m.kind==='赈济'){
  if(!r.ally||r.war||b.stock<=g.need)return stop('出发前已没有可拨的余粮或盟约失效')
  m.cargo.stock=authorized(w,g,b.stock,Math.min(m.kind==='议约'?1:g.statute?.cap||3,b.stock-g.need))
  if(!m.cargo.stock)return stop('没有得到管仓人的授权',true)
  moveCargo(w,b,m,-m.cargo.stock,'赈济转出')
  if(w.river)dispatchGrain(w,g,m,b,m.cargo.stock)
 }
 if(m.kind==='请粮'){
  if(!r.pact||!g.nation)return stop('共同粮仓已解约')
  r.petition=w.t
 }
 if(w.river&&m.team?.orders.includes('轻装')&&!armed(m.kind)){
  m.rations=authorized(w,g,b.stock,Math.min(Math.max(0,b.stock-g.need),crew.length))
  moveCargo(w,b,m,-m.rations,'出行口粮')
 }
 if(armed(m.kind)){
  if(crew.length<2||!crew.some(v=>v.weapon)&&!b.wood)return stop('未能凑齐两人和武器')
  if(w.river?.schema>=15&&w.river.play!=='sandbox'&&m.team){
   const hearing=hearQuartermaster(w,g,m,b,crew)
   if(hearing?.wait)return
   if(hearing?.reason)return stop(hearing.reason)
  }
  const rear=m.campaign?.rear&&fieldLearning(w)&&who(w,m.campaign.rear)
  const save=rear&&m.consent[rear.id]===rear.life&&fitRear(w,g,rear)&&!shouldRefuse(w,rear)&&!rear.weapon
  for(const v of crew)if(!v.weapon&&b.wood){
   const known=w.river?v.hand?.known.map(id=>w.crafts.patterns[id-1]).filter(Boolean):null
   if(w.river&&!known?.length)continue
   if(save&&b.wood===1&&crew.some(b=>b.weapon)){m.campaign.wood=1;break}
   b.wood--;const stone=b.stone>0&&(!w.river||known.some(k=>k.stone))
   if(stone)b.stone--
   v.weapon={name:stone?'石矛':'木矛',uses:stone?6:3,damage:stone?12:7}
   if(w.river?.schema>=61)toolsIssued(w,b,v,stone)
   tell(w,m,'制武',v.name+'消耗 1 木'+(stone?' 1 石':'')+'，制成'+v.weapon.name,v)
  }
  if(w.river&&!crew.some(v=>v.weapon))return stop('没有会造武器的人，改日再议')
  const usual=Math.min(b.stock,Math.ceil(crew.length*dist(m.home,m.p)/30)+(m.team?.orders.includes('轻装')?crew.length:0))
  m.rations=authorized(w,g,b.stock,fieldPack(w,m,b,g,crew,usual))
  if(w.river&&g.statute&&!m.rations){
   if(organized(w)&&m.team&&crew.some(a=>a.id===g.statute.officer)){
    m.team.failedOffice=g.statute.officer
    return stop('守仓人也在队伍中，无人批准军粮')
   }
   return stop('守仓人未批准军粮，停止征调')
  }
  if(m.team?.supply)m.team.supply.qty=m.rations
  moveCargo(w,b,m,-m.rations,'出征口粮')
  if(w.river){
   dispatchGrain(w,g,m,b,m.rations)
   assignWatch(w,g,m)
  }
 }
 m.stage='去程';m.left=w.t
 if(m.encounter){m.encounter.sent=m.cargo.stock||0;m.encounter.rations=m.rations||0}
 if(m.campaign&&fieldLearning(w))Object.assign(m.campaign,{left:w.t,packed:m.rations||0,last:m.home})
 for(const v of crew)divide(w,g,v,armed(m.kind)?'守卫':m.payment?'商旅':'使者')
 tell(w,m,'出发',crew.map(x=>x.name).join('、')+'动身'+m.kind+(armed(m.kind)?'，带粮 '+m.rations+' 份':''),a,null,{cargo:{...m.cargo},rations:m.rations})
}
function back(w,m,ok,text){
 m.stage='回程';m.success=ok
 tell(w,m,ok?'接受':'拒绝',text,who(w,m.lead))
}
function runner(w,m,g){
 for(const field of w.civic.parties.slice()){
  if(field.done||!armed(field.kind)||field.to!==(g.id===m.from?m.to:m.from)||field.from!==g.id||field.stage==='回程')continue
  const v=own(w,g).find(x=>!x.duty&&!x.guide&&x.age>=35&&nearHome(x,g)&&x.food>40)
  if(!v)continue
  const courier={id:++w.civic.seq,kind:'传令',from:g.id,to:field.to,lead:v.id,life:v.life,home:g.p,p:field.p,ids:[v.id],since:w.t,stage:'去程',relay:field.id,support:[],cargo:{},reason:'把停战消息送到前线'}
  w.civic.parties.push(courier);v.duty=courier.id
  tell(w,courier,'送信',v.name+'带着停战信追赶队伍 #'+field.id,v)
 }
}
function resolve(w,m,crew){
 const a=crew[0],g=group(w,m.from),t=group(w,m.to),b=w.build[m.p],r=pair(w,m.from,m.to)
 if(b?.kind!=='store'||b.clan!==m.to){
  if(m.campaign&&fieldLearning(w))m.campaign.missing=w.t
  return back(w,m,false,'原来的粮仓已不在，返回营地')
 }
 if(w.river)m.visit={p:m.p,t:w.t,stock:b.stock,wood:b.wood,stone:b.stone}
 else spot(w,g,t.id,m.p,b)
 if(w.river&&m.kind==='探路')return back(w,m,true,scoutReport(w,m,g,b))
 const locals=own(w,t).filter(x=>x.hp>0&&dist(x.p,m.p)<=5&&!x.duty)
 const rep=locals.filter(x=>x.age>=40&&!x.guide).sort((x,y)=>rating(y)-rating(x))[0]
 if(!m.delivered){
  m.delivered=w.t
  tell(w,m,'送达',a.name+'抵达，'+(rep?rep.name+'在场':'尚未见到接待者'),a)
  if(rep)spot(w,t,g.id,m.terms?.depot?.p??g.p,{})
 }
 if(!rep&&!armed(m.kind)){
  if(w.t-m.delivered<9)return
  if(w.river?.schema>=35&&w.river.play!=='sandbox'&&!w.fixedRoutines&&m.kind==='赈济')m.noHost=true
  return back(w,m,false,'没人接待，带回原物')
 }
 if(rep)spot(w,t,g.id,m.terms?.depot?.p??g.p,{})
 if(w.river?.schema>=69&&rep&&t.handoff)meetEnvoy(w,t,m,rep,r,locals)
 if(m.kind==='议约'||m.kind==='赈济'||m.kind==='请粮')return charterDelivery(w,m,t,b,r,locals,council,tell,back)
 if(m.payment){
  const give=m.payment,want=m.want||'stock',load=m.cargo[give]
  if(!(load>0))return back(w,m,false,'没有货物可供交换')
  const cap=cargoCapacity(w,m,crew)
  const regional=m.terms&&regionalTrade(w)
  const n=regional?marketDeal(w,m,b,t,cap,r,rep):
   Math.min(cap?Math.min(cap,load+(give==='stone'?1:0)):give==='stock'?2:load+1,Math.max(0,b[want]-(want==='stock'?Math.max(1,t.need-1):0)))
  if(n<1||r.war||r.hate>65){
   if(!regional)r.refused=w.t
   return back(w,m,false,m.terms?.declined||rep.name+'不愿动用最后的储备')
  }
  const qty=regional?m.terms.barter.paid:load
  moveCargo(w,b,m,qty,'交易转入',give)
  moveCargo(w,b,m,-n,'交易转出',want)
  m.cargo={[want]:n}
  if(qty<load)m.cargo[give]=load-qty
  if(regional)Object.assign(m.visit,{[give]:b[give],[want]:b[want]})
  if(give==='stock')t.ledger.market=(t.ledger.market||0)+qty
  r.trade++;r.trust=Math.min(100,r.trust+14);r.hate=Math.max(0,r.hate-11);r.refused=0
  bond(w,rep,a,8,8,-6,'交换物资')
  if(w.river&&w.river.play!=='sandbox'){
   arrivals(w,t,g,m,give,qty,a)
   if(r.ally&&m.promisedTrade||m.terms?.covenant)fulfil(w,t,g,m,'如约交货')
   if(dist(a.p,rep.p)<=2){testify(w,a,rep);testify(w,rep,a)}
  }
  tell(w,m,'贸易',a.name+'用 '+qty+' '+goods[give]+' 换得 '+n+' '+goods[want]+'，正在运回',a,null,{give,qty,want,n})
  return back(w,m,true,rep.name+'接受交换')
 }
 if(m.kind==='赔偿'){
  const n=m.cargo.stock
  if(r.debtor!==m.from||n<r.debt)return back(w,m,false,'争议已变化，重新核对')
  r.debt=0;r.hate=Math.max(0,r.hate-50);r.trust+=12;moveCargo(w,b,m,n,'赔偿转入');m.cargo={}
  r.peace=w.t+60
  tell(w,m,'赔偿',rep.name+'收回 '+n+' 粮，追索结束',a)
  return back(w,m,true,'双方认可偿还记录')
 }
 if(m.kind==='结盟'){
  if(r.trust<60||r.war||r.hate>=20)return back(w,m,false,'此前的信任已经动摇')
  r.ally=true;tell(w,m,'结盟',rep.name+'与'+a.name+'约定互相援助',a)
  return back(w,m,true,'互助约定成立')
 }
 if(m.kind==='求援'){
  if(!r.ally)return back(w,m,false,'盟约已失效')
  t.calls??={};t.calls[g.id]={enemy:m.enemy,until:w.t+48}
  return back(w,m,true,rep.name+'收到求援，将征询族人')
 }
 if(m.kind==='驰援'){
  if(!r.ally)return back(w,m,false,'援军失去委托')
  if(!m.guard){
   m.guard=w.t;m.stage='协防'
   tell(w,m,'援军',crew.length+' 人到达盟友粮仓，协防 24 时',a)
  }
  if(w.t-m.guard>=24)return back(w,m,true,'协防结束')
  return
 }
 if(m.kind==='迁居'){
  if(b.stock<crew.length||r.hate>=32)return back(w,m,false,'对方无力安置')
  for(const v of crew){
   if(dist(v.p,m.p)>2)continue
   g.members=g.members.filter(id=>id!==v.id);t.members.push(v.id)
   v.tribe=t.id;v.lastAlly=w.t;v.arrived={from:g.id,t:w.t,skills:v.hand?.known.slice()||[]}
   bond(w,rep,v,22,14,0,'接纳迁居者');bond(w,v,rep,22,14,0,'收留我')
   story(w,t,'安置','接纳'+g.name+'的'+v.name+'，带来 '+v.arrived.skills.length+' 份手艺',v,null,{other:g.id,mission:m.id,designs:v.arrived.skills})
  }
  return finish(w,m)
 }
 if(['议和','投降'].includes(m.kind)){
  if(!r.war)return back(w,m,false,'对方已结束交战')
  if(m.kind==='议和'&&r.hate>84&&r.hits<4)return back(w,m,false,'对方仍要追究旧怨')
  r.war=null;r.hits=0;r.hate=12;r.border=0;r.raids=0;r.peace=w.t+96
  tell(w,m,m.kind,rep.name+'接受'+m.kind+'，约定 96 时休战，前线待通知',a)
  runner(w,m,t)
  return back(w,m,true,'带停战信回营')
 }
 if(m.kind==='出征'&&!r.war&&r.peace<=w.t){
  r.war={since:w.t,loss:{[g.id]:0,[t.id]:0}}
  tell(w,m,'开战','武装队抵达对方粮仓。'+m.reason,a)
  t.danger={enemy:g.id,until:w.t+64}
 }
 if(w.river&&m.post){
  const x=w.river.control[m.p]
  const guard=crew.find(v=>v.weapon&&v.hp>45&&dist(v.p,m.p)<=2)
  if(x?.id===m.from&&guard&&crew.length>=2&&a.hp>45&&r.war&&w.t-m.since<104){
   if(x.captured)m.held=true
   if(w.t-x.last>=24&&m.rations>0&&occupation(w,m,guard)&&m.campaign&&fieldLearning(w))m.campaign.posted=(m.campaign.posted||0)+1
   if(w.t-x.last<35)return
  }
  return back(w,m,!!m.held||!!x?.captured,'驻守结束，带队返乡')
 }
 const allies=w.civic.parties.filter(x=>x.kind==='驰援'&&x.guard&&x.to===t.id&&x.enemy===g.id&&!x.done).flatMap(x=>team(w,x))
 const defenders=[...locals,...allies].filter(v=>v.hp>35&&v.age>=35&&dist(v.p,a.p)<=1)
 if(defenders.length&&w.t-m.delivered<8){
  m.stage='交锋'
  if((w.t-m.delivered)%2)return
  const first=defenders[0]
  const fighter=relieveLeader(w,m,a,crew,first)
  for(const [x,y] of [[fighter,first],[first,fighter]]){
   if(x.hp<=0||y.hp<=0||dist(x.p,y.p)>1)continue
   const hp=y.hp
   violence(w,x,y,locals.filter(v=>v!==x))
   if(x.weapon){
    hit(w,y,x,x.weapon.damage,'武器追加伤害')
    y.hp=Math.max(0,y.hp-x.weapon.damage)
    if(--x.weapon.uses<=0)clearSlot(x,'weapon')
   }
   if(x===first&&terrainLearning(w))seeBlow(w,m,a,y,hp)
   if(r.war){r.hits++;if(y.hp<=0)r.war.loss[y.tribe]=(r.war.loss[y.tribe]||0)+1}
   r.hate=Math.min(100,r.hate+8)
   tell(w,m,'交锋',x.name+'与'+y.name+'在仓前交手，'+y.name+'体力余 '+Math.round(y.hp),x)
  }
  if(a.hp<=40)return back(w,m,false,'队长受伤，撤退')
  return
 }
 if(w.river&&m.kind==='出征'&&m.rations&&r.war&&!defenders.length&&a.hp>55){
  const guard=crew.find(v=>v.weapon&&v.hp>45&&dist(v.p,m.p)<=2)
  if(guard&&occupation(w,m,guard)){
   m.stage='据守';m.post=w.t
   if(m.campaign&&fieldLearning(w))m.campaign.posted=1
   return
  }
 }
 const n=Math.min(b.stock,crew.filter(v=>dist(v.p,m.p)<=2).length*2)
 if(!n)return back(w,m,false,'粮仓已空，撤离')
 moveCargo(w,b,m,-n,'遭掠夺');m.cargo.stock=n
 const entries=b.entries??=[]
 entries.unshift({actor:a.id,t:w.t,life:a.life,owner:b.by,stolen:true});entries.length=Math.min(entries.length,18)
 reportTheft(w,a,t.id,m.p,n)
 tell(w,m,'掠夺',a.name+'夺走 '+n+' 粮，仓内剩 '+b.stock+'，尚未运回',a,null,{n})
 back(w,m,true,'带战利品撤离')
}
// An envoy without freight may speak without using the granary. A gone
// destination must still trigger the existing cancellation and loss rules.
function handleCargo(w,m,a,p,perform){
 if(!w.traffic||w.build[p]?.kind!=='store'||
    !m.payment&&!armed(m.kind)&&!['赔偿','议约','赈济','请粮','守粮道'].includes(m.kind))return perform()
 atCounter(w,a,p,m.kind+' · '+m.stage,perform,m.id)
 if(m.terms&&regionalTrade(w)&&a.lastTransit?.t===w.t&&a.lastTransit.result==='排队')
  m.terms.wait=(m.terms.wait||0)+1
}
// The council may relocate while a convoy is away. A load cannot appear in
// a replacement depot if its carriers only reached the old address.
function homeDepot(w,g,m){
 return w.traffic&&w.epoch!==1&&g.p!==m.home?null:bin(w,g)
}
export function settleCouncil(w){
 const s=w.civic
 for(const m of s.parties.slice()){
  const crew=team(w,m),a=who(w,m.lead),g=group(w,m.from)
  if(m.districtVisit&&w.river?.schema>=51){if(settleDistrict(w,g,m,a))finish(w,m);continue}
  if(m.terms)marketHour(w,m,crew)
  if(m.encounter)paceEnvoy(w,m,crew)
  const field=(m.campaign||m.reliefAt)&&fieldLearning(w)
  if(field&&m.campaign&&alive(a)&&m.life===a.life&&a.tribe===m.from){
   for(const id of m.ids){
    const v=who(w,id)
    if(v?.dead&&v.life===m.consent[id]&&v.deathT===w.t&&dist(a.p,v.p)<=(a.sight||4))(m.campaign.seenLoss??=[]).push(id)
   }
  }
  for(const v of crew)if(v.guide||v.food<19||v.hp<=20||v.life!==m.life&&v===a||
    field&&(m.consent&&v.life!==m.consent[v.id]||m.stage==='集结'&&shouldRefuse(w,v))){
   tell(w,m,'退出',v.name+'退出队伍',v)
   clearSlot(v,'duty');clearSlot(v,'march')
  }
  if(!alive(a)||a.hp<=0||a.duty!==m.id||a.life!==m.life||a.tribe!==m.from||w.t-m.since>120){
   const loss=Object.entries(m.cargo).map(([k,n])=>n+goods[k]).join(' ')
   tell(w,m,'中断','委托中断'+(loss?'，途中损失 '+loss:''),a)
   finish(w,m);continue
  }
  const active=team(w,m)
  if(w.river&&w.river.play!=='sandbox'&&m.left&&m.payment){
   const track=m.track??=[rally(m)]
   if(a.p!==track.at(-1))track.push(a.p)
  }
  if(m.kind==='传令'){
   const field=s.parties.find(x=>x.id===m.relay&&!x.done)
   if(!field||field.stage==='回程'){finish(w,m);continue}
   const other=who(w,field.lead)
   if(dist(a.p,other.p)<=5)m.p=other.p
   if(dist(a.p,other.p)<=1){
    tell(w,m,'停战信',other.name+'收到停战信，撤回部队',a)
    field.stage='回程';field.success=true;finish(w,m)
   }
   continue
  }
  if(m.stage==='集结'){
   const loading=rally(m)
   if(w.t-m.since>16){tell(w,m,'撤回','集结超时，取消行动',a);finish(w,m)}
   else if(a.p===loading&&active.every(v=>dist(v.p,loading)<=1))
    handleCargo(w,m,a,loading,()=>launch(w,m,active,loading===m.home?homeDepot(w,g,m):branchDepot(w,g,m)))
   continue
  }
  if(m.kind==='守粮道'){
   if(field){
    standWatch(w,m,a)
    if(m.stage==='回程'&&a.p===m.home)handleCargo(w,m,a,m.home,()=>{
     const b=homeDepot(w,g,m)
     if(b&&m.rations)moveCargo(w,b,m,m.rations,'余粮退回')
     rearReceipt(w,m,a,m.held?'后卫已返仓，轮值 '+m.stood+' 时':'后卫未能抵达哨位',!m.held)
     finish(w,m)
    })
   }else if(!watch(w,m,a,g))finish(w,m)
   continue
  }
  if(field){
   markMarch(w,m,a)
   feedMarch(w,m,active,a)
   if(m.stage!=='回程'){
    const leave=fieldRetreat(w,m,a)
    if(leave){back(w,m,!!m.held,leave);continue}
   }
  }else for(const v of active)if(v.food<48&&m.rations&&dist(v.p,a.p)<=2){m.rations--;v.food=Math.min(100,v.food+44);bite(w,v,'军粮')}
  if(m.stage==='回程'){
   if(a.p!==m.home)continue
   handleCargo(w,m,a,m.home,()=>{
    const b=homeDepot(w,g,m)
    if(b){
     const receipt=!m.success?'原货退回':armed(m.kind)?'掠夺入仓':m.kind==='请粮'?'调粮转入':'交易转入'
     const refund=m.terms&&regionalTrade(w)?m.payment:null
     for(const [k,n] of Object.entries(m.cargo))moveCargo(w,b,m,n,k===refund?'原货退回':receipt,k)
     moveCargo(w,b,m,m.rations||0,'余粮退回')
     if(field)m.campaign.refund=m.rations||0
     if(m.success&&m.cargo.stock&&refund!=='stock'&&m.kind!=='请粮'){
      const k=armed(m.kind)?'loot':'imported'
      g.ledger[k]=(g.ledger[k]||0)+m.cargo.stock
     }
     const cargo=Object.entries(m.cargo).map(([k,n])=>n+goods[k]).join(' ')
     tell(w,m,'归营',a.name+'返回'+g.name+(cargo?'，入库 '+cargo:''),a,null,{cargo:m.cargo})
     if(w.river){
      m.arrivedHome=w.t
      if(m.encounter||m.postcard)returnedEnvoy(w,g,m)
      if(w.river.schema>=35)reportResolution(w,g,m)
      if(m.visit&&(!field||!g.known[m.to]||g.known[m.to].t<=m.visit.t)){
       spot(w,g,m.to,m.p,m.visit)
       if(m.kind==='探路')(g.checked??={})[m.to]=w.t
      }
     }
     assess(w,m,m.success)
     recordReturn(w,m,g,pair(w,m.from,m.to),tell)
     if(w.river)delivered(w,g,m)
     if(['议和','投降'].includes(m.kind)&&m.success)runner(w,m,g)
    }else tell(w,m,'中断','仓毁，带回的物资散失',a)
    finish(w,m)
   })
   continue
  }
  if(armed(m.kind)&&active.length<2){back(w,m,false,'人手不足，撤队');continue}
  if(a.p===m.p&&marketApproach(w,m)===undefined&&active.every(v=>dist(v.p,m.p)<=2))
   handleCargo(w,m,a,m.p,()=>resolve(w,m,active))
 }
 s.parties=s.parties.filter(m=>!m.done)
 if(w.river?.lateArmies?.length)missingOrders(w)
 if(w.river?.guardDeadlines?.length)missingGuards(w)
 if(w.t%24===0){
  for(const g of Object.values(s.groups))if(!g.extinct){
   const goods=countGoods(w,g)
   g.history.push({t:w.t,...goods});if(g.history.length>8)g.history.shift()
   localReview(w,g,own(w,g),goods,council,story)
   if(w.river)localLaw(w,g)
  }
  govern(w,story)
 }
}
export function societyView(w){
 const s=w.civic
 if(!s)return null
 const treaties=liveTreaties(w)
 const missions=new Map(s.parties.map(m=>[m.id,m]))
 const groups=Object.values(s.groups).filter(g=>!g.extinct).map(g=>{
  const people=own(w,g),roles={}
  let leader
  for(const a of people){
   const task=a.duty&&missions.get(a.duty)
   const k=task?(armed(task.kind)?'守卫':task.payment?'商旅':task.kind==='迁居'?'迁居者':'使者'):a.role||'学徒'
   roles[k]=(roles[k]||0)+1
   if(a.accord>0&&(!leader||rating(a)>rating(leader)))leader=a
  }
  const stock=countGoods(w,g),last=g.history.at(g.history.at(-1)?.t===w.t?-2:-1)
  return {id:g.id,name:g.name,p:g.p,n:people.length,low:g.low,need:g.need,...stock,...governmentView(w,g),roles,history:g.history,ledger:g.ledger,
   leader:leader?.name,score:leader?.accord,depots:g.stores,delta:last?stock.stock-last.stock:0,
   cells:Object.keys(g.claims).map(Number).slice(-60)}
 })
 const nations=[]
 if(s.nations&&Object.keys(s.nations).length){
  // Governments vote once a day. Deaths, migration and arrivals appear on the
  // current frame even when the next electoral session has not taken place yet.
  const live=new Map(groups.map(g=>[g.id,g]))
  const transfers=new Map()
  for(const r of treaties)if(r.pact){
   const nation=live.get(r.i)?.nation
   if(nation&&nation===live.get(r.j)?.nation)transfers.set(nation,(transfers.get(nation)||0)+(r.aid||0))
  }
  for(const v of Object.values(s.nations)){
   const capital=live.get(v.capital),members=v.members.filter(k=>live.has(k))
   const n=members.reduce((sum,k)=>sum+live.get(k).n,0)
   if(n)nations.push({...v,members,n,chief:capital?.steward||'等待改选',p:capital?.p??v.p,delivered:transfers.get(v.id)||0})
  }
 }
 return {groups,nations,recent:s.recent,counts:s.counts,demo:s.demo,fruit:s.fruit,regrow:s.regrow,
  pairs:treaties
   .map(({i,j,war,ally,peace,trust,hate,border,trade,raids,debt,pact})=>({i,j,war:!!war,ally,peace,trust,hate,border,trade,raids,debt,pact:!!pact})),
  parties:s.parties.map(m=>({id:m.id,from:m.from,to:m.to,kind:m.kind,stage:m.stage,home:m.home,target:order(m),p:who(w,m.lead).p,
   names:team(w,m).map(a=>a.name),armed:armed(m.kind),cargo:m.cargo,rations:m.rations||0,reason:m.reason}))}
}
