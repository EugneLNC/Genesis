// Conversations after this hour's actions, before hunger damage. Yesterday's
// coordinates and the intentions at the start of the walk are not enough.
import {bite} from './bread-trail.mjs'
import {dist,near,valid} from './web/land.js'
import {relation,bond} from './social.mjs'
import {log} from './rules.mjs'
import {ordinaryOffer,offerSharing,reviewSharing} from './estuary-sharing.mjs'

// A private replay can ask what would have happened without one
// particular request. The original world, donor's decision program and
// all later opportunities stay untouched. Never serialize an intervention.
const abstentions=new WeakMap()
export function foregoRequest(copy,focus){
 const match={id:focus.id,life:focus.life,by:focus.by,at:focus.at,used:false}
 abstentions.set(copy,match)
 return match
}
// Used only inside a paired replay. Each branch disables the focal
// resident's own requests. Other people, including the possible donors,
// remain free to ask, refuse or give to someone else.
export function abstainInReplay(copy,id,life){
 const trial={id,life,skipped:0}
 abstentions.set(copy,trial)
 return trial
}
function recent(a){
 return a.assistance?.life===a.life?a.assistance.events:[]
}
const remember=(a,row)=>{
 if(a.assistance?.life!==a.life)a.assistance={life:a.life,events:[]}
 const q=a.assistance.events
 q.unshift(row)
 if(q.length>6)q.pop()
}
const ready=a=>a.kind==='human'&&!a.dead&&a.hp>0&&!a.duty&&!a.guide&&!a.exchange
function willing(w,b,a,wait){
 const base=ordinaryOffer(w,b,a)
 return base===undefined?false:offerSharing(w,b,a,base,wait)
}
function choose(w,a,carriers,done,target){
 let pick,best=-Infinity
 const last=recent(a)
 for(const p of [a.p,...near(a.p)]){
  const group=carriers.get(p)
  if(!group)continue
  for(const b of group){
   if(target&&target!==b.id)continue
   if(!b.bag||b===a||done.has(b.id)||dist(a.p,b.p)>1)continue
   const u=relation(a,b)
   if(u.trust<28||u.hate>=32)continue
   const m=last.find(e=>e.other===b.id&&e.otherLife===b.life&&w.t-e.t<=672)
   if(m?.result==='未获帮助'&&w.t-m.t<24)continue
   const score=u.trust+u.friend*.25+(u.family?30:0)+(a.partner===b.id?20:0)+(m?.result==='获赠'?18:0)
   if(score>best){pick=b;best=score}
  }
 }
 return pick
}
const held=z=>z.angling!=null||z.sleeping||z.foe||z.guided||z.cooperate||z.toFamily||z.returning||z.e?.action
const delay=(w,a)=>a.lastTransit?.t===w.t&&a.lastTransit.result==='排队'?a.lastTransit.wait||1:0
export function neighbours(w,plans){
 if(w.fixedRoutines||!(w.river?.schema>=18))return
 let requests
 for(const z of plans){
  const a=z.a
  if(a.food>=18||a.bag||!ready(a)||held(z))continue
  const t=recent(a)[0]?.t
  if(t&&w.t-t<3)continue
  const wait=delay(w,a)
  const target=w.river.schema>=28?z.aidContact:undefined
  if(!target&&a.food>=8&&!wait&&!a.refuge&&!a.relief)continue
  ;(requests??=[]).push({a,wait,target})
 }
 if(!requests)return reviewSharing(w,plans)
 const carriers=new Map(),done=new Set()
 for(const z of plans){
  const b=z.a
  if(!b.bag||!ready(b)||held(z)||b.load||b.supplyTrip||b.age<126||!valid(b.p))continue
  let group=carriers.get(b.p)
  if(!group)carriers.set(b.p,group=[])
  group.push(b)
 }
 if(!carriers.size)return reviewSharing(w,plans)
 for(const {a,wait,target} of requests){
  const b=choose(w,a,carriers,done,target)
  if(!b)continue
  const test=abstentions.get(w)
  if(test&&test.id===a.id&&test.life===a.life&&test.skipped!=null){test.skipped++;continue}
  if(test&&test.id===a.id&&test.life===a.life&&test.at===w.t&&b.id===test.by){
   test.used=true
   abstentions.delete(w)
   continue
  }
  done.add(b.id)
  const data=w.river.mutual??={offers:0,given:0,refused:0,queue:0,returned:0,rows:[]}
  const help=willing(w,b,a,wait)
  const repeat=recent(b).some(e=>e.other===a.id&&e.otherLife===a.life&&e.result==='获赠'&&w.t-e.t<=672)
  data.offers++
  if(help){
   b.bag--
   a.food+=44;bite(w,a,'分粮',a.p,b)
   data.given++
   if(wait)data.queue++
   if(repeat)data.returned++
   bond(w,a,b,11,15,-4,'路上分粮')
   bond(w,b,a,3,2,0,'在路上相识')
  }else data.refused++
  remember(a,{t:w.t,other:b.id,otherLife:b.life,result:help?'获赠':'未获帮助',wait})
  remember(b,{t:w.t,other:a.id,otherLife:a.life,result:help?'分粮':'谢绝',wait})
  const item={t:w.t,p:a.p,other:b.p,ask:a.id,by:b.id,help,wait,returned:!!(help&&repeat)}
  data.rows.unshift(item)
  if(data.rows.length>32)data.rows.pop()
  log(w,a.name+(wait?'在队里':'在路上')+'向'+b.name+'求助，'+(help?(repeat?'对方还了一份人情':'分到一份干粮'):'对方婉拒了'),a.id,'supply',a.p).detail=item
 }
 reviewSharing(w,plans)
}
export function helpShown(w){
 const e=w.river?.mutual
 return e?{...e,rows:e.rows.slice(0,9)}:null
}
export function previousHelp(a,t){
 return recent(a).filter(e=>e.t>=t&&(e.result==='获赠'||e.result==='未获帮助')).map(e=>({at:e.t,wait:e.wait,result:e.result}))
}
