// Local relief pacts. A returned delegation may propose that the other village
// collect provisions instead. Only a physically carried letter allows an early
// collection request. Dispatch, presentation, local authorization, the return
// journey and actual meals are separate events.
import {dist} from './web/land.js'
import {ground} from './atlas.mjs'
import {ask} from './works.mjs'
import {log} from './rules.mjs'

const active=w=>w.river?.schema>=69&&w.river.play!=='sandbox'&&!w.fixedRoutines
const eligible=h=>h?.ally&&h.pact&&!h.war&&h.hate<32&&h.trust>=58
const at=(w,id)=>w.people[id-1]
const clip=(a,x,n=10)=>{a.push(x);if(a.length>n)a.shift();return x}
const office=g=>g.handoff??={v:0,rides:[],rules:[],edits:[],hearings:[],offers:[],inbox:[],visits:[]}
const suppressed=new WeakSet()
// Per-experiment switch. It never enters player data or synthetic replays.
export function freezePickup(w,on=true){if(on)suppressed.add(w);else suppressed.delete(w)}
function notice(w,g,what,other,who,text,mission,p=g.p){
 const e=log(w,g.name+' · '+text,who||0,'civic',p)
 e.tribe=g.id;e.detail={kind:what,other,mission}
}
function delegate(w,m,p){
 const a=at(w,m.lead)
 return a&&a.id===m.lead&&!a.dead&&a.tribe===m.from&&a.life===m.life&&a.p===p
}
const routeOf=(s,home,id,p)=>s.rides.findLast(x=>x.kind==='赈济'&&x.home===home&&x.to===id&&x.p===p)
function exposed(x){
 // A failed visit that cost less than two normal 14-hour council intervals
 // warrants no new procedure. Count observed difficult ground at its own
 // travel cost, not as additional elapsed hours in the accounts.
 return x.hours>=28||x.hours>=14&&x.penalty>=4
}
function procedure(r){
 const match=['x.home === '+r.home,'x.to === '+r.to,'x.p === '+r.p,
  'x.timeLeft >= '+(2*r.leg+6),'!x.distress']
 if(r.requireGuest)match.push('x.recentVisitor')
 return match.join(' && ')+' ? "到仓接粮" : '
}
export const offerCode=rules=>'x => '+rules.map(procedure).join('')+'"送粮"'
export function pickupDecision(rules,x){
 return rules.find(a=>x.home===a.home&&x.to===a.to&&x.p===a.p&&
  x.timeLeft>=2*a.leg+6&&!x.distress&&(!a.requireGuest||x.recentVisitor))
}
// A quiet return after a disputed vote is not an absent host. Each road has
// its own receipts, and a successful later delivery can retire a failed rule.
function train(w,g,x,expired=false){
 const s=office(g)
 const before=offerCode(s.rules)
 const prior=s.rules.find(a=>a.home===x.home&&a.p===x.p&&a.to===x.to)
 if(expired&&(!prior||prior.m!==x.m))return
 if(!expired&&!x.noHost&&!x.noAssembly&&!x.signed)return
 const priorMiss=s.rides.findLast(a=>a.m!==x.m&&a.to===x.to&&a.home===x.home&&a.p===x.p&&
  a.kind==='赈济'&&x.t-a.t<=240)
 const twice=x.noAssembly&&priorMiss?.noAssembly
 const burden=twice?{hours:x.hours+priorMiss.hours,penalty:x.penalty+priorMiss.penalty}:x
 if(!expired&&!x.signed&&(!exposed(burden)||x.noAssembly&&!twice))return
 s.rules=s.rules.filter(a=>a!==prior)
 let why
 if(expired){
  s.rules.push({...prior,requireGuest:true})
  why='告示到期仍没人来领粮，下次得先有近期来客'
 }else if(x.signed){
  why='这趟亲自送到了，撤下旧办法'
 }else{
  const leg=Math.max(x.out,Math.ceil(dist(x.home,x.p)+x.penalty),x.back,
   twice?Math.max(priorMiss.out,priorMiss.back):0)
  const retry=!!prior?.requireGuest
  s.rules.push({home:x.home,p:x.p,to:x.to,m:x.m,leg,requireGuest:retry})
  why=twice?'两趟共花了 '+burden.hours+' 人时，经过'+x.terrain+'，都有接待人却没能召集当地议会':
   '往返用了 '+x.hours+' 人时，经过'+x.terrain+'，在仓前等了 '+x.wait+' 时仍没人接粮'
 }
 if(s.rules.length>6)s.rules.shift()
 const code=offerCode(s.rules)
 if(before===code)return
 const revision=clip(s.edits,{t:w.t,v:++s.v,proof:x.m,prior:twice?priorMiss.m:0,before,code,why,to:x.to,
  p:x.p,home:x.home,terrain:x.terrain,cost:burden.hours},8)
 notice(w,g,'商量接粮',x.to,x.lead,why+'。接粮办法第 '+revision.v+' 版。',x.m)
}
export function recordTrip(w,m,ballot,pick){
 if(!active(w)||!m||!['赈济','请粮'].includes(m.kind))return
 m.encounter={hours:0,rough:0,cross:0,penalty:0,terrain:'平路',peak:0,
  yes:ballot.yes.map(a=>a.id),no:ballot.no.map(a=>a.id)}
 if(pick.invitation){
  m.encounter.letter={...pick.invitation}
  const s=w.civic.groups[m.from].handoff
  const q=s?.inbox.find(v=>v.id===pick.invitation.id&&!v.end&&!v.order)
  if(q){q.order=m.id;q.result='已委托使者'}
  const vote=s?.hearings.findLast(v=>v.letter===pick.invitation.id&&v.t===w.t)
  if(vote)vote.order=m.id
 }
}
export function paceEnvoy(w,m,crew){
 const z=m.encounter
 if(!z||!active(w)||z.hour===w.t)return
 z.hour=w.t;z.hours+=crew.length
 if(m.stage!=='去程'||m.delivered)return
 const a=crew.find(u=>u.id===m.lead)
 if(!a||a.p===z.last||a.p===m.home)return
 z.last=a.p
 const t=ground(w,a.p)
 const river=['木桥','冰面','摆渡'].includes(t.name)
 const cost=w.river.roads?.[a.p]?1:t.march
 z.penalty+=Math.max(0,cost-1)
 if(cost>=1.5)z.rough++
 if(river)z.cross++
 const score=river?2.2:cost
 if(score>z.peak){z.peak=score;z.terrain=t.name}
}
// Observer accounting only. The observer may know that a party disappeared,
// but no village reads this ledger when deciding what to do.
export function finishEnvoy(w,m){
 const z=m.encounter
 if(!z||!active(w)||z.journaled)return
 z.journaled=true
 clip(w.river.reliefCosts??=[],{m:m.id,t:w.t,kind:m.kind,from:m.from,to:m.to,
  since:m.since,hours:z.hours,terrain:z.terrain,invitation:z.letter?.id,
  home:m.arrivedHome??0,delivered:m.acknowledged?.qty||0,approved:z.approved||0,
  loaded:z.sent||0,received:m.arrivedHome&&m.success&&m.kind==='请粮'?m.cargo.stock||0:0,
  returned:m.arrivedHome&&!m.success?m.cargo.stock||0:0,rations:z.rations||0,
  refunded:m.arrivedHome?m.rations||0:0,yes:z.yes,no:z.no,host:z.hostVote},40)
}
// Only statements heard at the counter travel with the envoy. Failure to
// convene is distinct from a recorded majority rejecting the transfer.
export function localReply(w,m,rep){
 if(!active(w)||!m.encounter||!delegate(w,m,m.p))return
 m.encounter.hostVote={t:w.t,result:!rep?'未成会':rep.yes.length<rep.no.length?'反对':'通过',
  leader:rep?.a.id||0,yes:rep?.yes.map(v=>v.id)||[],no:rep?.no.map(v=>v.id)||[]}
}
function homeReceipt(w,g,m){
 const z=m.encounter
 if(!z||!m.left)return
 const s=office(g)
 const x=clip(s.rides,{m:m.id,at:m.since,t:w.t,kind:m.kind,to:m.to,p:m.p,home:m.home,
  hours:z.hours,rough:z.rough,cross:z.cross,penalty:Math.round(z.penalty*10)/10,
  terrain:z.terrain,lead:m.lead,yes:z.yes,no:z.no,visit:m.visit?.t||0,
  wait:Math.max(0,(m.visit?.t||0)-(m.delivered||0)),out:(m.delivered||w.t)-m.since,
  back:w.t-(m.visit?.t||w.t),signed:!!(m.acknowledged?.qty&&m.success),
  noHost:!!(m.noHost&&m.kind==='赈济'&&!m.success&&z.sent&&m.cargo.stock===z.sent),
  noAssembly:!!(z.hostVote?.result==='未成会'&&m.kind==='赈济'&&!m.success&&z.sent&&m.cargo.stock===z.sent),
  host:z.hostVote,
  sent:z.sent||0,returned:!m.success?m.cargo.stock||0:0,
  got:m.kind==='请粮'&&m.success?m.cargo.stock||0:0,why:m.lastReport||''},16)
 if(m.kind==='赈济')train(w,g,x)
 if(z.letter){
  const letter=s.inbox.find(q=>q.id===z.letter.id)
  if(letter){
   letter.end=w.t;letter.got=x.got;letter.hours=x.hours
   letter.result=x.got?'调粮入仓':m.lastReport||'未领回粮'
  }
 }
}
const partner=(g,r)=>g.id===r.i?r.j:r.i
function letterOffice(w,g,id){
 const s=g.handoff
 if(!s)return
 const post=s.offers.findLast(p=>p.to===id&&!p.end)
 if(!post)return
 if(post.expires>=w.t&&post.home===g.p)return post
 post.end=w.t;post.result=post.home!==g.p?'仓址已变':'告示到期'
 if(post.home===g.p){
  const x=routeOf(s,post.home,id,post.p)
  if(x&&x.m===post.proof)train(w,g,x,true)
  notice(w,g,'候领到期',id,post.by,'告示已到期，没等到来领粮的人。仓里没有扣粮。',post.proof)
 }
}
export function closeLetters(w,g){
 const s=g.handoff
 if(!s||!active(w))return
 for(const v of s.offers)if(!v.end)letterOffice(w,g,v.to)
 for(const q of s.inbox){
  if(q.end||w.t<=q.expires)continue
  if(!q.order){q.end=w.t;q.result='错过接粮期限'}
  // An absent delegate cannot notify home of a rejection, breakdown or
  // death. A late return can still replace this purely local observation.
  else if(!q.overdue&&w.t>q.expires+2*q.leg){q.overdue=w.t;q.result='过了预计回程时间，仍未见回执'}
 }
}
export function holdingOffer(w,g,r,seen){
 if(!active(w)||!g.handoff)return false
 const q=letterOffice(w,g,partner(g,r))
 if(!q)return false
 // A fresh distress report can end the wait and restore an ordinary offer.
 if(seen.t>q.t&&seen.stock<=2){q.end=w.t;q.result='得知急缺，重议亲送';return false}
 return true
}
function ballotResult(w,g,ballot,title,risk){
 const voters=[ballot.a,...ballot.yes,...ballot.no]
 return ask(w,g,voters,title,risk)
}
function voteRecord(w,g,pick,ballot,title,risk){
 const votes=ballotResult(w,g,ballot,title,risk)
 return clip(office(g).hearings,{t:w.t,to:pick.t.id,home:g.p,p:pick.p,proposal:title,
  leader:ballot.a.id,original:pick.kind,priorYes:ballot.yes.map(a=>a.id),priorNo:ballot.no.map(a=>a.id),
  ...votes,passed:votes.yes.length>votes.no.length})
}
export function amendPickup(w,g,b,pick,ballot){
 if(!active(w)||!g.handoff||!eligible(pick.r)||!g.nation||b.clan!==g.id||g.p==null)return false
 const s=g.handoff
 if(pick.invitation){
  const letter=s.inbox.find(q=>q.id===pick.invitation.id&&!q.end&&!q.order)
  if(!letter||letter.expires<w.t)return true
  const vote=voteRecord(w,g,pick,ballot,'赴仓请粮',Math.min(.18,letter.leg/300))
  vote.letter=letter.id;vote.gap=pick.invitation.gap
  if(!vote.passed){
   letter.end=w.t;letter.result='本地没通过'
   notice(w,g,'辞谢邀约',pick.t.id,ballot.a.id,'请粮得 '+vote.yes.length+' 票，反对 '+vote.no.length+' 票，不派人。',letter.trip)
   g.next=w.t+14
   return true
  }
  return false
 }
 if(pick.kind!=='赈济'||!s.rules.length||suppressed.has(w)||pick.review?.act)return false
 const id=pick.t.id,old=routeOf(s,g.p,id,pick.p),seen=g.known[id]
 if(!(old?.noHost||old?.noAssembly)||!seen||w.t-old.t>360||letterOffice(w,g,id))return false
 const facts={home:g.p,to:id,p:pick.p,timeLeft:(pick.r.contact||0)+240-w.t,
  distress:seen.stock<=2&&seen.t>old.visit,
  recentVisitor:s.visits.some(a=>a.from===id&&a.home===g.p&&a.t>w.t-72)}
 const rule=pickupDecision(s.rules,facts)
 const n=Math.max(0,Math.min(g.statute?.cap||3,b.stock-Math.max(g.need,g.statute?.reserve||0)))
 if(!rule||!n)return false
 const vote=voteRecord(w,g,pick,ballot,'就地接粮',0)
 Object.assign(vote,{v:s.v,proof:rule.m,leg:rule.leg,facts})
 const result=vote.yes.length+' 人赞成，'+vote.no.length+' 人反对'
 if(!vote.passed){
  notice(w,g,'维持亲送',id,ballot.a.id,'改请对方来领粮，'+result+'，仍按原议亲送。',rule.m)
  return false
 }
 const life=Math.min(facts.timeLeft,4*rule.leg+24)
 const idText=[g.id,g.p,id,rule.m,w.t].join('/')
 const terms={id:idText,t:w.t,issuer:g.id,to:id,home:g.p,proof:rule.m,n,expires:w.t+life}
 const signers={}
 for(const voter of vote.yes){
  const a=at(w,voter)
  signers[voter]=a.life
  clip(a.reliefSlips??=[],{...terms,rep:voter,life:a.life},3)
 }
 clip(s.offers,{...terms,signers,p:pick.p,by:ballot.a.id,leg:rule.leg,result:'等来客带信'})
 g.next=w.t+14
 notice(w,g,'就地接粮',id,ballot.a.id,'上次带粮空返。'+result+'，这次在自家仓前贴出告示，'+life+' 时内可来商量领取至多 '+n+' 份粮。',rule.m)
 return true
}
const visits=new Set(['易物','换粮','结盟','议约','赔偿','赈济','请粮','求援'])
// A visitor can carry a copy at negligible extra weight. It is not a free
// trip: the original party must make it home. No remote bulletin is read.
export function meetEnvoy(w,t,m,rep,r,locals=[rep]){
 if(!active(w)||!t.handoff||!rep||m.postcard||!visits.has(m.kind)||!eligible(r)||
  rep.dead||rep.duty||rep.guide||rep.tribe!==t.id||dist(rep.p,m.p)>5||!delegate(w,m,m.p))return
 // At an outlying warehouse a voter can pass on the physical copy he
 // signed. No lookup or update of the distant central notice is allowed.
 if(t.p!==m.p){
  for(const a of locals){
   if(!a?.reliefSlips||a.dead||a.duty||a.guide||a.tribe!==t.id||dist(a.p,m.p)>2)continue
   const q=a.reliefSlips.findLast(z=>z.rep===a.id&&z.life===a.life&&z.issuer===t.id&&
    z.to===m.from&&z.t<=w.t&&w.t<=z.expires&&!z.given)
   if(!q)continue
   m.postcard={...q,site:m.p,signed:w.t,carrier:m.lead,trip:m.id}
   q.given=m.id
   notice(w,t,'面交邀约',m.from,a.id,a.name+'在分仓把自己签过的接粮条件交给'+at(w,m.lead).name+'。主仓还不知情。',m.id,m.p)
   return
  }
  return
 }
 const s=t.handoff
 if(!s.visits.some(v=>v.m===m.id))clip(s.visits,{m:m.id,t:w.t,from:m.from,home:t.p,rep:rep.id})
 const q=letterOffice(w,t,m.from)
 if(!q||q.issued||q.n<1||q.to!==m.from)return
 const paper={id:q.id,t:q.t,issuer:t.id,to:m.from,home:t.p,expires:q.expires,n:q.n,
  signed:w.t,rep:rep.id,carrier:m.lead,trip:m.id,proof:q.proof}
 q.issued=paper;q.result='来客已带走邀约'
 m.postcard={...paper}
 notice(w,t,'面交邀约',m.from,rep.id,rep.name+'把接粮条件交给了'+at(w,m.lead).name+'。须等来客自己带回去。',m.id)
}
export function returnedEnvoy(w,g,m){
 if(!active(w)||m.arrivedHome!==w.t||m.home!==g.p||!delegate(w,m,g.p)||m.encounter?.heard)return
 if(m.encounter){m.encounter.heard=w.t;homeReceipt(w,g,m)}
 const q=m.postcard
 if(!q||q.carrier!==m.lead||q.trip!==m.id||q.issuer!==m.to||q.to!==m.from||(q.site??q.home)!==m.p||
  q.signed<m.since||q.signed>w.t)return
 const s=office(g)
 if(s.inbox.some(z=>z.id===q.id))return
 const leg=Math.max(dist(q.home,m.home),w.t-q.signed)
 const letter=clip(s.inbox,{...q,heard:w.t,here:g.p,leg,result:'待议'})
 const b=w.build[g.p]
 if(b?.clan===g.id)letter.arrival=forecast(w,g,b,letter)
 if(w.t+leg>q.expires){letter.end=w.t;letter.result='带信回来时已赶不上'}
 notice(w,g,'收到邀约',m.to,m.lead,at(w,m.lead).name+'带回接粮条件，最迟第 '+q.expires+' 时到对方仓前。'+letter.result+'。',m.id)
}
function expectedDraw(w,b,leg,need){
 // Do not infer a famine from a single large payment. Compare only recent
 // withdrawals for people and local replenishment. Use at least a day in
 // the denominator when the sample is only a few hours old.
 const moves=(b.stockbook?.recent||[]).filter(a=>w.t-a.t<=48)
 const observed=Math.max(24,w.t-(moves.at(-1)?.t??w.t))
 let net=0
 for(const x of moves)if(x.kind==='居民取用'||x.kind==='代领'||x.delta>0)net-=x.delta
 return Math.min(need,Math.max(0,Math.ceil(net*Math.min(48,leg*2)/observed)))
}
function forecast(w,g,b,q){
 const draw=expectedDraw(w,b,q.leg,g.need)
 return {t:w.t,stock:b.stock,need:g.need,draw,gap:Math.max(0,g.need+draw-b.stock)}
}
export function inviteBid(w,g,b,r,seen,offer){
 if(!active(w)||!g.handoff||!g.nation||!eligible(r)||r.suspend>w.t||
    r.petition&&w.t-r.petition<36)return false
 const id=partner(g,r)
 const q=g.handoff.inbox.findLast(v=>v.issuer===id&&!v.end&&!v.order&&v.here===g.p)
 if(!q||q.heard>w.t||seen.t>q.signed&&seen.p!==q.home)return false
 if(w.t+q.leg>q.expires){
  q.end=w.t;q.result='预计赶不上了'
  return false
 }
 q.balance=forecast(w,g,b,q)
 const {gap}=q.balance
 if(!gap||g.low&&g.scarcity>=6)return false // never replace emergency aid
 const amount=Math.min(q.n,gap)
 offer('请粮',80,'已有当面邀约。回程约需 '+q.leg+' 时，按本仓收支请领 '+amount+' 粮',
  {p:q.home,invitation:{id:q.id,trip:q.trip,issuer:q.issuer,proof:q.proof,t:q.t,signed:q.signed,
   heard:q.heard,expires:q.expires,rep:q.rep,carrier:q.carrier,n:q.n,amount,gap,
   ...(q.site==null?{}:{site:q.site,life:q.life})}})
 return true
}
// Recheck the actual counter-copy in person. The notice was a ceiling on
// what might be granted, not a lien on grain or a guarantee of approval.
export function verifyLetter(w,m,t,r,rep){
 const a=m.encounter?.letter
 if(!active(w)||!a)return true
 const q=letterOffice(w,t,m.from)
 if(!q||m.kind!=='请粮'||!delegate(w,m,m.p)||!eligible(r)||t.p!==m.p||t.id!==m.to||q.home!==m.p||q.to!==m.from||
   q.end||q.expires<w.t||a.trip===m.id||!(a.t<=a.signed&&a.signed<=a.heard&&a.heard<=m.since)||
   !(a.amount>0&&a.amount<=q.n)||!Number.isSafeInteger(a.amount)||
   ['id','issuer','proof','t','expires','n'].some(k=>a[k]!==q[k]))return false
 if(a.site!=null){
  if(a.site===q.home||!Number.isSafeInteger(a.life)||q.signers?.[a.rep]!==a.life)return false
  q.presented={...a}
 }else if(!q.issued||['trip','signed','rep','carrier'].some(k=>a[k]!==q.issued[k]))return false
 q.vote={t:w.t,m:m.id,lead:rep.a.id,yes:rep.yes.map(v=>v.id),no:rep.no.map(v=>v.id)}
 return true
}
export function resolveLetter(w,m,t,n,why){
 if(!active(w)||!m.encounter?.letter)return
 const q=t.handoff?.offers.find(p=>p.id===m.encounter.letter.id&&!p.end)
 if(!q||q.vote?.m!==m.id)return
 q.end=w.t;q.given=n;q.result=n?'已交给来使':why
 if(n)m.encounter.approved=n
}
// Public reading is separate from decision data. A donor cannot consult the
// beneficiary's inbox, ledger, hunger, ballot or travel progress remotely.
export function pickupView(w,g){
 if(!active(w)||!g.handoff)return {}
 const s=g.handoff
 const offers=s.offers.slice(-3)
 const rides=s.rides.slice(-4)
 const inbox=s.inbox.slice(-3).map(v=>{
  const l=v.order&&(g.freight?.lots?.[v.order]||g.freight?.archive.findLast(q=>q.m===v.order))
  return l?{...v,used:l.used,first:l.first}:v
 })
 if(!s.edits.length&&!offers.length&&!inbox.length)return {}
 return {pickup:structuredClone({edits:s.edits.slice(-3),hearings:s.hearings.slice(-3),offers,rides,inbox})}
}
