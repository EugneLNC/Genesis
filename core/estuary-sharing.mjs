// Sharing experience belongs to the same life as the existing assistance
// journal. Food continues to change hands only in the ordinary meal circle.
import {dist,season,valid} from './web/land.js'
import {kin,relation} from './social.mjs'

const know=a=>a?.assistance?.life===a?.life?a?.assistance?.lesson:undefined
const on=w=>w.river?.schema>=28&&!w.fixedRoutines
const awake=a=>a.kind==='human'&&!a.dead&&a.hp>0&&!a.duty&&!a.guide&&!a.exchange
const held=(w,a)=>{
 const h=w.river?.holdSharing
 return w.offline&&h&&(h.all||h.id===a.id&&h.life===a.life&&(!h.t||h.t===w.t))
}
const append=(rows,x,n)=>{rows.push(x);if(rows.length>n)rows.shift()}
const keys=['empty','winter','lost','hurt','near','known','refused','spare','strong','waiting']
const labels=['已经断粮','冬天','没有食源','求助者受伤','伸手可及','相熟','此前遭拒','给完仍有粮','自己吃得饱','正在排队']
const inverse=['尚未空腹','春夏秋','另有食源','求助者体力尚可','还要走几步','不相熟','近日没被拒绝','只剩一份粮','自己也没吃饱','没在排队']
const seekBits=[2,0,1,6,4,5,3],giveBits=[7,0,4,1,3,8,5,9]
const encode=x=>keys.reduce((n,k,i)=>x[k]?n|1<<i:n,0)
const fires=(rule,row)=>rule.give===row.give&&(row.i&rule.mask)===rule.value
const decide=(rules,row)=>rules.find(r=>fires(r,row))?.yes??row.base
const walking=row=>row.give&&!(row.i&16)
const word=(row,yes)=>walking(row)?yes?'走近分粮':'继续原路':row.give?yes?'分粮':'留粮':yes?'上前求粮':'继续原路'
function conditions(rule,show){
 return keys.flatMap((k,i)=>{
  if(!(rule.mask&1<<i))return []
  const on=rule.value&1<<i
  return [show?(on?labels:inverse)[i]:(on?'':'!')+'x.'+k]
 }).join(show?'，':' && ')
}
// The list is the executable program. Text shown in the personal journal
// uses the same ordered clauses, with no names, positions or seed numbers.
export function sharingCode(rules){
 const part=give=>rules.filter(r=>r.give===give).map(r=>conditions(r,false)+' ? '+r.yes+' : ').join('')+'x.base'
 return 'x => x.give ? ('+part(true)+') : ('+part(false)+')'
}
export function sharingChoice(rules,x){
 return decide(rules,{give:x.give,base:x.base,i:encode(x)})
}
function journal(a){
 if(a.assistance?.life!==a.life)a.assistance={life:a.life,events:[]}
 return a.assistance.lesson??={version:0,rules:[],proof:[],changes:[],outcomes:[],trials:[],follow:[],
  attempts:0,walked:0,received:0,gave:0,retained:0,costly:0,visits:0,visitHours:0,delivered:0}
}
function masks(bits){
 const choices=[]
 for(let n=1;n<=3;n++)for(let i=1;i<(1<<bits.length);i++){
  const set=bits.filter((_,j)=>i&1<<j)
  if(set.length===n)choices.push(set.reduce((m,b)=>m|1<<b,0))
 }
 return choices
}
const candidates=[masks(seekBits),masks(giveBits)]
// Find a short exception which corrects the observed mistake. Test it against
// this person's earlier results before inserting it. A new failure may
// narrow, reverse, or retire an earlier exception. No forecast of aid is
// treated as proof that the unchosen alternative would have succeeded.
function revise(w,a,s,row,desired,reason){
 const point={t:row.t,end:w.t,at:row.at,give:row.give,i:row.i,base:row.base,actual:row.yes,desired,reason}
 // A real attempt supersedes the earlier *untested* hunch in that exact
 // situation. Keep the earlier observation visible in the outcome journal.
 if(row.yes&&!desired)s.proof=s.proof.filter(e=>e.give!==point.give||e.i!==point.i||e.actual||!e.desired)
 append(s.proof,point,12)
 append(s.outcomes,{...point,other:row.other,version:row.version,hours:row.hours,changed:row.base!==row.yes},6)
 if(w.offline&&w.river.holdSharing?.all)return
 if(decide(s.rules,point)===desired)return
 let best,corrected=0
 for(const mask of candidates[+point.give]){
  // Do not make a full bag or an empty stomach itself a reason to refuse.
  if(point.give&&mask&128&&!!(point.i&128)!==desired)continue
  if(mask&1&&!!(point.i&1)!==desired)continue
  const rule={give:point.give,mask,value:point.i&mask,yes:desired}
  const program=[rule,...s.rules.filter(r=>r.give!==rule.give||r.mask!==mask||r.value!==rule.value)].slice(0,6)
  let gains=0,losses=0
  for(const e of s.proof){
   const old=decide(s.rules,e)===e.desired,now=decide(program,e)===e.desired
   if(!old&&now)gains++
   if(old&&!now)losses++
  }
  if(!losses&&gains>corrected){best=program;corrected=gains}
 }
 if(!best)return
 const from=word(point,decide(s.rules,point)),to=word(point,desired)
 s.rules=best;s.version++
 const change={version:s.version,t:w.t,cause:row.t,at:row.at,from,to,reason,tested:s.proof.length,corrected,
  when:conditions(best[0],true),code:sharingCode(best)}
 append(s.changes,change,4)
 if(a.stories){
  a.stories.unshift([w.t,'第 '+row.t+' 时'+reason+'。今后遇到「'+change.when+'」改为'+to])
  if(a.stories.length>18)a.stories.pop()
 }
}

function noteTrial(s,row){
 if(row.yes===row.base)return
 append(s.trials,{t:row.t,at:row.at,version:row.version,give:row.give,other:row.other,
  before:word(row,row.base),after:word(row,row.yes),i:row.i,otherLife:row.life},6)
}

function context(w,a,b){
 return {empty:a.food<=0,winter:season(w.t)==='冬',hurt:a.hp<65,
  near:dist(a.p,b.p)<=1,known:relation(a,b).trust>=54||a.partner===b.id}
}
function seenBefore(a,b){
 return a.assistance?.events.find(e=>e.other===b.id&&e.otherLife===b.life)
}

// The same eligibility and disposition decide both whether a carrier would
// approach voluntarily and whether a real request is granted at arm's length.
// Only the latter can spend a ration. Recheck even after a long walk.
export function ordinaryOffer(w,b,a){
 if(!b.bag||b.food<58||b.hp<48||b.load||b.age<126||b.supplyTrip)return
 const u=relation(b,a)
 if(u.hate>=32||u.trust<28)return
 const child=w.people[b.youngest-1]
 if(child&&!child.dead&&child.age<126&&child!==a&&b.bag<2)return
 const old=b.assistance&&b.assistance.life===b.life&&b.assistance.events.some(e=>
  e.other===a.id&&e.otherLife===a.life&&e.result==='获赠'&&w.t-e.t<=672)
 return !!(u.family||a.id===b.partner||u.trust>=54||b.trait==='互助'||old||
  b.bag>=2&&b.food>=76&&b.trait!=='储备'&&u.trust>=40)
}
function giveContext(w,b,a,wait){
 return encode({...context(w,a,b),known:relation(b,a).trust>=54||b.partner===a.id,
  spare:b.bag>=2,strong:b.food>=76,waiting:!!wait})
}
function approach(w,b,z,others){
 if(b.age<126||b.food<58||b.hp<48||z.emergency||!['觅食','探索','入仓','采木','采石'].includes(z.action))return
 const memory=know(b),pending=memory?.visit
 let target,best=-Infinity
 for(const a of others){
  if(a===b||a.kind!=='human'||a.dead||a.bag||a.food>=42)continue
  const d=dist(a.p,b.p)
  if(d>(b.sight||4))continue
  if(b.partner===a.id||kin(b,a))return // leave family deliveries to carePlan
  if(!awake(a)||a.food>=8||d<=1&&!pending)continue
  if(pending&&(pending.other!==a.id||pending.life!==a.life))continue
  if(memory?.away?.id===a.id&&memory.away.life===a.life&&memory.away.until>w.t)continue
  const prev=seenBefore(b,a)
  if(prev?.result==='谢绝'&&w.t-prev.t<24)continue
  const base=ordinaryOffer(w,b,a)
  if(base===undefined)continue
  const i=giveContext(w,b,a,0)
  const score=(a.food<=0?20:0)+(a.hp<65?10:0)-d
  if(score>best){best=score;target={a,i,d,base}}
 }
 if(!target)return
 const {a,i,d,base}=target,s=journal(b)
 if(!pending){
  const row={give:true,t:w.t,at:b.p,version:s.version,other:a.id,life:a.life,base:false,i,
   hours:0,until:w.t+d+2}
  // Don't volunteer for a trip if the same rules would decline a face-to-face request.
  row.yes=!held(w,b)&&decide(s.rules,row)&&decide(s.rules,{give:true,i:i|16,base})
  s.visit=row
  noteTrial(s,row)
  if(row.yes)s.visits++
 }
 if(!s.visit.yes||s.visit.until<w.t)return
 return {a:b,e:z.e,target:d<=1?b.p:a.p,action:'走近分粮',aidVisit:a.id,
  emergency:true,reason:'上次看见有人挨饿却走开了。这次走近'+a.name+'，看能不能把随身的粮分一份'}
}

export function seekSharing(w,a,z,others){
 if(!on(w)||!awake(a)||a.water<30||a.load||a.supplyTrip||a.project||
  a.boatJob||a.construction||a.scared>=w.t||a.avoidUntil>=w.t||a.wayfinding?.trip||
  z.routeNote&&(z.routeNote.how!=='照旧'||z.routeNote.locked)||z.sawMark!=null||
  z.foe||z.guided||z.research||z.policyChoice||z.e?.action||z.returning||z.sleeping||z.breather||z.farmJob||
  z.commitment||z.cooperate||z.toFamily||z.angling!=null)return
 if(a.bag)return approach(w,a,z,others)
 if(a.food>=18||!['觅食','取粮','探索'].includes(z.action))return
 const path=z.action==='探索'||!valid(z.target)?Infinity:dist(a.p,z.target)
 if(path<=3||w.t-a.assistance?.events[0]?.t<3)return
 const memory=know(a)
 let target,best=-Infinity
 for(const b of others){
  if(b===a||!awake(b)||!b.bag||b.load||b.supplyTrip||b.age<126)continue
  const d=dist(a.p,b.p)
  if(d>(a.sight||4)||d+1>=path)continue
  const u=relation(a,b),prev=seenBefore(a,b)
  if(u.trust<28||u.hate>=32||prev?.result==='未获帮助'&&w.t-prev.t<24)continue
  if(memory?.miss?.id===b.id&&memory.miss.life===b.life&&memory.miss.until>w.t)continue
  const score=u.trust+u.friend*.25+(prev?.result==='获赠'?18:0)-d*4+
   (memory?.ask?.yes&&memory.ask.other===b.id&&memory.ask.life===b.life?20:0)
  if(score>best){target=b;best=score}
 }
 if(!target)return
 const s=journal(a),b=target
 if(!s.ask){
  const x={...context(w,a,b),lost:path===Infinity,refused:a.assistance.events.some(e=>e.result==='未获帮助'&&w.t-e.t<=168)}
  const row={t:w.t,at:a.p,give:false,i:encode(x),other:b.id,life:b.life,version:s.version,base:false,
   food:a.food,hours:0,until:w.t+dist(a.p,b.p)+3}
  row.yes=!held(w,a)&&decide(s.rules,row)
  s.ask=row
  noteTrial(s,row)
  if(row.yes)s.attempts++
 }
 const pending=s.ask
 if(!pending.yes||pending.other!==b.id||pending.life!==b.life||pending.until<w.t)return
 const close=dist(a.p,b.p)<=1
 return {a,e:z.e,target:close?a.p:b.p,action:close?'当面求粮':'上前求粮',aidContact:b.id,
  emergency:true,reason:'以前错过了求助的机会，趁现在看得见'+b.name+'，当面问一问'}
}

// Called only after the original age, child-care, food, trust and ownership
// checks. Record a decision, but leave the actual transfer to neighbours().
export function offerSharing(w,b,a,base,wait){
 if(!on(w))return base
 const s=journal(b)
 const row={give:true,t:w.t,at:b.p,version:s.version,other:a.id,life:a.life,base:!!base,i:giveContext(w,b,a,wait),
  bag:b.bag,food:b.food}
 row.yes=held(w,b)?row.base:decide(s.rules,row)
 noteTrial(s,row)
 if(row.yes!==row.base){
  if(row.yes)s.gave++
  else s.retained++
 }
 if(row.yes)s.follow=s.follow.filter(e=>!e.yes)
 append(s.follow,row,3)
 return row.yes
}

function checkRequest(w,z,a,s){
 const r=s.ask
 if(!r)return
 const contact=a.assistance.events[0]
 const answer=contact?.t===w.t&&contact.other===r.other&&contact.otherLife===r.life&&
  ['获赠','未获帮助'].includes(contact.result)?contact.result:null
 if(z.aidContact===r.other){s.walked++;r.hours++}
 if(r.yes){
  if(answer==='获赠'){
   s.received++
   revise(w,a,s,r,true,'上前求助，当面拿到一份粮')
  }else if(a.bag||a.food>=18||z.foe||z.sleeping||z.guided||z.e?.action||a.duty||a.guide){
   delete s.ask
   return
  }else if(answer==='未获帮助'||w.t>=r.until||z.aidContact!==r.other){
   s.miss={id:r.other,life:r.life,until:w.t+12}
   revise(w,a,s,r,false,answer?'当面求助被婉拒':'走过去没等到对方')
  }else return
 }else if(!a.bag&&a.food<=0&&w.t>r.t){
  revise(w,a,s,r,true,'看见带粮的人，没追上去，后来仍然空腹')
 }else if(a.bag||a.food>=18){
  revise(w,a,s,r,false,answer==='获赠'?'在原路上就得到了帮助':'沿原路找到了口粮')
 }else if(w.t-r.t<24)return
 delete s.ask
}
function checkVisit(w,z,b,s){
 const r=s.visit
 if(!r)return
 const contact=b.assistance.events[0]
 const met=contact?.t===w.t&&contact.other===r.other&&contact.otherLife===r.life
 if(z.aidVisit===r.other){s.visitHours++;r.hours++}
 if(met&&contact.result==='分粮'){
  if(r.yes)s.delivered++
  revise(w,b,s,r,r.yes,r.yes?'走近后对方开口，分出了一份粮':'沿原路就遇到了对方，分出一份粮')
 }else if(r.yes&&(!b.bag||b.food<58||b.hp<48)||z.foe||z.sleeping||z.guided||z.e?.action||b.duty||b.guide){
  // Interrupted by care, health or a different commitment. No evidence of failure.
 }else if(r.yes){
  if(!met&&z.aidVisit===r.other&&w.t<r.until)return
  s.away={id:r.other,life:r.life,until:w.t+12}
  revise(w,b,s,r,false,met?'走近后没能把粮交给对方':'赶去分粮，没碰上对方开口求助')
 }else if(!met&&w.t-r.t<12){
  if(w.t===r.t)return
  const a=w.people[r.other-1]
  if(a&&dist(a.p,b.p)>(b.sight||4))return
  if(a&&!a.dead&&a.life===r.life){
   if(!a.bag&&a.food<=0)revise(w,b,s,r,true,'当时没走近，后来又见对方还空着肚子')
   else if(a.bag||a.food>=18)revise(w,b,s,r,false,'沿原路走，后来见对方已找到口粮')
   else return
  }
 }
 delete s.visit
}
function checkOffer(w,b,s,r){
 if(w.t<=r.t)return false
 if(r.yes){
  if(b.food<=0&&!b.bag){
   s.costly++
   revise(w,b,s,r,false,'分出一份后，没等到下顿，自己先断粮了')
  }else if(b.bag>r.bag-1||b.food>r.food+5){
   revise(w,b,s,r,true,'分出一份后，自己又取得口粮')
  }else if(w.t-r.t<96){r.food=b.food;return false}
 }else{
  const a=w.people[r.other-1]
  if(!a||w.t-r.t>18)return true
  if(dist(a.p,b.p)>(b.sight||4))return false
  if(a.dead||a.life!==r.life)return true
  if(a.food<=0&&!a.bag){
   revise(w,b,s,r,true,'拒绝了求助，后来又看见对方还饿着')
  }else if(a.food>=18||a.bag)revise(w,b,s,r,false,'婉拒后，亲眼看见对方已找到食物')
  else return false
 }
 return true
}
export function reviewSharing(w,plans){
 if(!on(w))return
 for(const z of plans){
  const a=z.a,s=know(a)
  if(!s||a.dead)continue
  checkRequest(w,z,a,s)
  checkVisit(w,z,a,s)
  if(!s.follow.length||z.sleeping)continue
  s.follow=s.follow.filter(row=>!checkOffer(w,a,s,row))
 }
}

export function viewSharing(a){
 const s=know(a)
 if(!s||!s.outcomes.length)return
 return {version:s.version,code:sharingCode(s.rules),changes:s.changes.slice(-3),outcomes:s.outcomes.slice(-3),
  visits:s.visits,visitHours:s.visitHours,delivered:s.delivered,
  attempts:s.attempts,walked:s.walked,received:s.received,gave:s.gave,retained:s.retained,costly:s.costly}
}
