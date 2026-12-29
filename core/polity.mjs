// Local councils evaluate real deliveries at the end of the day. No settlement
// or treaty is scheduled by seed, elapsed time, camera position or population alone.
import {dist} from './web/land.js'
import {moveCargo} from './stockbook.mjs'
import {authorized,dispatchGrain} from './commons.mjs'
import {inviteBid,holdingOffer,verifyLetter,resolveLetter,localReply} from './pickup.mjs'

const surplus=(g,stock)=>Math.max(0,stock-g.need)
const resident=(w,g,id)=>{
 const a=w.people[id-1]
 return a&&a.id===id&&!a.dead&&a.tribe===g.id?a:null
}
const steward=(w,g)=>resident(w,g,g.speaker)
const offices=['采集者','农夫','牧人','运粮人','伐木者','石工','工匠','商旅']
const productive=new Set(offices)
const usable=(w,g)=>!g.extinct&&g.tier&&g.tier!=='营地'&&steward(w,g)

export function localReview(w,g,people,total,council,story){
 const production=(g.ledger.food||0)+(g.ledger.imported||0)+(g.ledger.market||0)
 const flow=Math.max(0,production-(g.lastProduction??production))
 g.lastProduction=production
 const roles=new Set()
 let local=0
 for(const a of people){
  if(dist(g.p,a.p)<=10)local++
  if(productive.has(a.role))roles.add(a.role)
 }
 const n=people.length,excess=surplus(g,total.stock)
 const supplied=!!(g.stores.length&&local>=3&&n>=5&&roles.size>=2&&flow>0&&total.stock)
 const market=supplied&&local>=5&&n>=12&&roles.size>=3&&excess>0&&flow>=Math.ceil(n/5)
 // Two consecutive days distinguish a permanent village from a passing party.
 // The city must supply several occupations over three days, even if food is plentiful.
 g.settled=supplied?Math.min(2,(g.settled||0)+1):Math.max(0,(g.settled||0)-1)
 g.market=market?Math.min(3,(g.market||0)+1):Math.max(0,(g.market||0)-1)
 const old=g.tier||'营地'
 g.tier=!g.stores.length||n<3?'营地':
  g.market===3||old==='城市'&&g.market?'城市':
  g.settled===2||old!=='营地'&&g.settled?'村落':'营地'
 g.prosper=Math.min(100,g.settled*20+g.market*20)
 g.basis='近仓 '+local+' 人 · '+roles.size+' 行当 · 日入粮 '+flow+' · 余粮 '+excess
 if(old!==g.tier){
  const kind=g.tier==='城市'?'建城':g.tier==='营地'||old==='城市'?'衰退':'成村'
  story(w,g,kind,old+'变为'+g.tier+'。'+g.basis,null,g.p,{old,tier:g.tier,flow,local,excess,roles:[...roles]})
 }
 if(g.tier==='营地'){
  delete g.speaker
  return
 }
 // A local delegate needs witnesses and a fresh mandate. Service does not
 // constitute indefinite rule, and a dead or departed steward cannot vote.
 if(steward(w,g)&&w.t<g.term)return
 const vote=council(w,g,people)
 const previous=g.speaker
 delete g.speaker
 if(!vote||vote.yes.length<vote.no.length)return
 g.speaker=vote.a.id
 g.term=w.t+120
 if(previous!==g.speaker)story(w,g,previous?'交接':'推举',
  vote.a.name+'受托管仓和会商，'+vote.yes.length+' 人支持，'+vote.no.length+' 人未支持',
  vote.a,g.p,{previous,delegate:g.speaker,yes:vote.yes.map(a=>a.id),no:vote.no.map(a=>a.id)})
}

// Delegates may carry only the surplus their own depot can spare. A receiver
// re-evaluates its own vote on arrival rather than trusting a distant promise.
export function proposeCharter(w,g,b,r,seen,offer){
 if(!usable(w,g)||!r.ally||r.war||r.hate>=32||r.trust<58||r.suspend>w.t)return
 if(w.river?.schema>=69&&inviteBid(w,g,b,r,seen,offer))return
 if(g.nation&&r.pact&&g.low&&g.scarcity>=6&&(!r.petition||w.t-r.petition>=36)){
  offer('请粮',83,'已有 '+g.low+' 人缺粮，请同邦村落依仓约调拨余粮')
  return
 }
 const available=surplus(g,b.stock)
 if(!available)return
 if(!r.pact){
  if(g.tier==='城市'&&r.trade>=2&&r.fulfilled>=2)
   offer('议约',78,'两地守约通商，提议共储余粮、遇袭互保')
 }else if((seen.stock<=2||w.t-r.contact>=96)&&!(w.river?.schema>=69&&holdingOffer(w,g,r,seen)))
  offer('赈济',76,seen.stock<=2?'上次探访时邻村粮少，拨出余粮':'携粮巡访，续办共同粮仓')
}

export function charterDelivery(w,m,t,b,r,locals,council,tell,back){
 const rep=council(w,t,locals),g=w.civic.groups[m.from]
 const fail=why=>{
  if(m.encounter?.letter)resolveLetter(w,m,t,0,why)
  r.suspend=w.t+48
  tell(w,m,'失约',why,null,t.p)
  back(w,m,false,why)
 }
 if(!r.ally||r.war||r.hate>=32||r.trust<58||!usable(w,t)||!usable(w,g))
  return fail('会商条件已变，原粮带回')
 if(m.encounter)localReply(w,m,rep)
 if(rep&&m.encounter?.letter&&!verifyLetter(w,m,t,r,rep))return fail('接粮邀约过期或仓前未能核对，暂不拨粮')
 if(!rep||rep.yes.length<rep.no.length)return fail('当地仍有分歧，暂不接受')
 if(m.kind==='请粮'){
  if(!r.pact||!g.nation||g.nation!==t.nation)return fail('仓约已断，不能调粮')
  const amount=authorized(w,t,b.stock,Math.min(t.statute?.cap||3,surplus(t,b.stock),m.encounter?.letter?.amount??Infinity))
  if(!amount)return fail('当地也缺粮，无法调拨')
  moveCargo(w,b,m,-amount,'调粮转出')
  if(m.encounter){m.encounter.approved=amount;resolveLetter(w,m,t,amount)}
  if(w.river)dispatchGrain(w,t,m,b,amount)
  m.cargo.stock=amount
  t.ledger.sent=(t.ledger.sent||0)+amount
  tell(w,m,'调粮',rep.a.name+'代表议事者批准 '+amount+' 粮，尚在路上',rep.a,m.p,
   {sent:amount,delegate:rep.a.id,yes:rep.yes.map(a=>a.id),no:rep.no.map(a=>a.id)})
  return back(w,m,true,'获准调粮，带回救济')
 }
 if(m.kind==='赈济'&&!r.pact)return fail('共同仓约已解散')
 const sent=m.cargo.stock
 if(!sent)return fail('来使未带来粮食')
 moveCargo(w,b,m,sent,'赈济转入');m.cargo={}
 r.aid=(r.aid||0)+sent;r.contact=w.t
 t.ledger.aid=(t.ledger.aid||0)+sent
 g.ledger.sent=(g.ledger.sent||0)+sent
 if(m.kind==='议约')r.signed=w.t
 r.trust=Math.min(100,r.trust+4)
 tell(w,m,'赈济',rep.a.name+'及 '+rep.yes.length+' 人同意，实收 '+sent+' 份粮',
  rep.a,m.p,{sent,delegate:rep.a.id,yes:rep.yes.map(a=>a.id),no:rep.no.map(a=>a.id)})
 back(w,m,true,m.kind==='议约'?'邻村同意仓约，回程报告':'完成援粮交接')
}

export function recordReturn(w,m,g,r,tell){
 if(!m.success)return
 if(m.kind==='请粮'){
  const n=m.cargo.stock
  r.aid=(r.aid||0)+n
  g.ledger.aid=(g.ledger.aid||0)+n
  r.trust=Math.min(100,r.trust+4)
  tell(w,m,'赈济','使者从共同粮仓领回 '+n+' 份救济粮',steward(w,g),g.p,{sent:n})
 }
 if(m.payment||m.kind==='驰援'||m.kind==='赈济'||m.kind==='议约'||m.kind==='请粮'){
  r.fulfilled=(r.fulfilled||0)+1;r.contact=w.t
 }
 if(m.kind==='议约'&&r.signed>=m.since&&r.ally&&!r.war&&r.hate<32&&usable(w,g)&&usable(w,w.civic.groups[m.to])){
  r.pact=true
  tell(w,m,'立约','使者带回应允，双方承诺共储、救荒、联防',steward(w,g),g.p)
 }
}

// The connected components of *ratified* supply pacts form governments.
// Rebuilding the graph also handles breaks at an intermediate settlement.
export function govern(w,story){
 const s=w.civic,groups=s.groups
 const old=s.nations||{},next={},edges=new Map()
 const connect=(a,b)=>{if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b)}
 for(const r of Object.values(s.pairs)){
  if(!r.pact)continue
  const a=groups[r.i],b=groups[r.j]
  const why=r.war||!r.ally||r.hate>=40||r.trust<42?'盟约破裂':
   !usable(w,a)||!usable(w,b)?'会商代表或聚落已失':
   w.t-r.contact>240?'商路中断，长期未能履约':''
  if(why){
   delete r.pact
   r.suspend=w.t+72
   story(w,a,'退出盟约',why+'，与'+b.name+'停止共储',null,a.p,{other:b.id})
   continue
  }
  connect(r.i,r.j);connect(r.j,r.i)
 }
 for(const g of Object.values(groups))g.nation=0
 const seen=new Set()
 // Retain a country's identity in the component containing its capital first.
 const seeds=[...Object.values(old).map(n=>n.capital),...edges.keys()]
 for(const seed of seeds){
  if(seen.has(seed)||!edges.has(seed))continue
  const members=[seed]
  seen.add(seed)
  let delivered=0,n=0
  for(const id of members){
   n+=groups[id].members.length
   for(const other of edges.get(id)){
    if(other>id)delivered+=s.pairs[id+'-'+other].aid||0
    if(!seen.has(other)){seen.add(other);members.push(other)}
   }
  }
  const cities=members.map(id=>groups[id]).filter(g=>g.tier==='城市')
  if(!cities.length)continue
  const prev=Object.values(old).find(x=>!next[x.id]&&members.includes(x.capital))
  const capital=cities.find(g=>g.id===prev?.capital)||cities.sort((a,b)=>b.members.length-a.members.length||a.id-b.id)[0]
  const leader=steward(w,capital)
  const id=prev?.id??(s.nationSeq=(s.nationSeq||0)+1)
  const name=prev?.name??capital.name+'邦'
  members.sort((a,b)=>a-b)
  next[id]={id,name,capital:capital.id,p:capital.p,chief:leader.name,delegate:leader.id,members,n,
   since:prev?.since??w.t,delivered,reason:'共储粮食、联合防务 · '+cities.length+' 城 '+(members.length-cities.length)+' 村'}
  for(const gid of members)groups[gid].nation=id
  if(!prev)story(w,capital,'建国',members.map(k=>groups[k].name).join('、')+'相约共治，成立'+name+'。'+leader.name+'主持会商',leader,capital.p,{nation:id,members:[...members],delivered})
  else{
   if(prev.delegate!==leader.id)story(w,capital,'交接',name+'由'+leader.name+'接任议事，前任为'+prev.chief,leader,capital.p,{nation:id,previous:prev.delegate})
   for(const k of members)if(!prev.members.includes(k))story(w,groups[k],'入盟','加入'+name+'，承诺共储与联防',null,groups[k].p,{nation:id})
  }
 }
 for(const v of Object.values(old))if(!next[v.id]){
  const capital=groups[v.capital]
  story(w,capital,'解体',v.name+(capital.nation?'并入'+next[capital.nation].name:'失去共同治理的城市与仓约，旧约各自保留'),null,capital.p,{nation:v.id})
 }
 s.nations=next
}

export function governmentView(w,g){
 return {tier:g.tier||'营地',prosper:g.prosper||0,basis:g.basis||'等待首日结算',
  nation:g.nation||0,steward:steward(w,g)?.name||''}
}
