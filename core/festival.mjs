// A story is heard in person. Repeating it costs the speaker a shift even
// when refused. A listener must later find time to practise it independently.
import {dist,hash,tile} from './web/land.js'
import {log} from './rules.mjs'
import {record} from './ages.mjs'
import {layShift} from './lay-rites.mjs'

export const publicRites=w=>w.river?.schema>=62&&w.river.play!=='sandbox'&&!!w.river.age
const voluntary=new Set(['采木','采石','探索','觅食','取种','交存材料','拾穗','建造','入仓'])
const passage=new Set(['换粮','易物','结盟','议约','探路','赈济','请粮'])
const append=(xs,x,n)=>{xs.push(x);if(xs.length>n)xs.shift();return x}
const host=(w,a)=>w.civic?.groups[a.tribe]
const clock=(w,g)=>g.fairs??={started:w.t,cost:0,declined:0,heard:0,made:0,
 lessons:[],receipts:[],versions:[],seq:0}
const known=(a,o)=>a.festival?.origin===o||a.customs?.[o]
const eligible=(w,z)=>{
 const a=z.a
 return a.kind==='human'&&a.tribe&&!a.dead&&a.age>=36&&!z.emergency&&!z.sleeping&&!z.breather&&!z.foe&&
  !z.e?.action&&!z.e?.heat&&!z.e?.cold&&!z.guided&&!a.guide&&a.hp>=45&&a.food>=40&&a.water>=35&&
  !(a.avoidUntil>=w.t||a.scared>=w.t||a.fightAt>=w.t-4)
}
function willing(w,z,g){
 const a=z.a
 if(!voluntary.has(z.action)||!eligible(w,z)||!g||g.extinct||g.low>=2||g.scarcity>=12||g.danger?.until>=w.t||
    a.food<58||a.hp<68||a.water<46||a.duty||a.construction||a.project||a.hand?.job||a.boatJob||a.message||
    a.exchange||a.supplyTrip||a.seedTrip||a.load||a.study?.check||
    z.policyChoice||z.decision||z.commitment||z.cooperate||z.marketWork||z.returning||z.toFamily||z.research||
    z.crafting||z.site||z.angling!=null||z.forge||z.routeNote||z.mission||z.e?.thirst)return false
 // Do not abandon a walk half way or interrupt an overdue delivery.
 if(z.action!=='探索'&&z.action===a.act&&a.goal===z.target&&a.p!==z.target)return false
 return z.action!=='入仓'||g.scarcity===0
}
function spend(w,plans,i,journal,action,reason){
 const {a,e}=plans[i]
 journal.cost++
 plans[i]={a,e,action,reason,target:a.p,breather:true}
}
function note(w,g,k,detail){
 const s=clock(w,g)
 return append(s.receipts,{t:w.t,k,...detail},14)
}
function byWater(w,a){
 return a.memory.some(m=>m.k==='water'&&!m.source&&dist(a.p,m.p)<=4&&tile(w,m.p)<3)
}
const filters=['赶路','外乡','未曾来往','忙工']
const applies=(row,k)=>row.flags.includes(k)
// Fit a single conditional choice to the community's *own*, witnessed
// invitations. A new practice can change whom to ask, or allow one day
// to find another occasion. Only a real subsequent answer tests it.
function reflect(w,g,row){
 const s=clock(w,g)
 const history=s.lessons
 append(history,row,16)
 const v=s.versions.at(-1)
 if(v&&!v.retired){
  if(row.version===v.id){
   v.tests++
   if(row.ok){
    v.accepted++
    v.expiredAtReply=v.expired
   }
   else v.misses++
   v.outcome=row.t
   if(v.misses>=2&&v.misses>v.accepted){
    v.retired=w.t
    log(w,g.name+'试过换人邀约，仍有两次没谈成，暂时撤回做法。',row.by,'ritual',row.p)
   }
  }
  if(!v.retired&&v.tests<3&&w.t-v.t<192)return
 }
 const prior=history.filter(x=>x.t>(v?.retired??v?.t??0)&&w.t-x.t<=432)
 // Require a contrasting success; never infer from a string of refusals
 // that no one in a neighbouring settlement wants to participate.
 const options=filters.flatMap(k=>{
  const avoided=prior.filter(x=>applies(x,k))
  const heard=prior.find(x=>!applies(x,k)&&x.ok)
  if(avoided.length<2||avoided.some(x=>x.ok)||!heard||
     new Set(avoided.map(x=>x.t)).size<2||new Set(avoided.map(x=>x.pupil)).size<2)return []
  return [{unless:k,heard:heard.t,failed:avoided.map(x=>x.t)}]
 })
 const best=options.sort((a,b)=>b.failed.length-a.failed.length)[0]
 if(!best||best.unless===v?.unless)return
 if(v&&!v.retired)v.replaced=w.t
 const next=append(s.versions,{id:++s.seq,...(v?{parent:v.id}:{}),t:w.t,...best,
  tests:0,accepted:0,misses:0,waits:0,expired:0,made:0},5)
 log(w,g.name+'回想最近几次邀约。遇到“'+next.unless+'”的人，先问别人，或另找时机。',row.by,'ritual',row.p)
}
function checkDelay(w,a,g){
 const x=a.festival,d=x.later
 const s=g?.fairs,v=s?.versions.at(-1)
 if(d.from!==a.tribe||d.life!==a.life||!v||v.retired||v.id!==d.rule){
  const prior=w.civic.groups[d.from]?.fairs?.versions.find(x=>x.id===d.rule)
  if(prior)prior.cancelled=(prior.cancelled||0)+1
  x.later=null
  return
 }
 if(w.t<=d.until)return
 x.later=null
 v.expired++
 note(w,g,'错过',{by:a.id,pupil:d.pupil,p:a.p,origin:x.origin,deferred:d.t,version:v.id})
 // One earlier success is not a permanent exemption. Start another
 // observation after that answer and narrow the rule if it stalls again.
 if(v.expired-(v.expiredAtReply||0)<2||v.together)return
 // The first rule missed two real meetings. Restrict its condition: it
 // now needs a second guest in sight. Do not discard the original evidence.
 v.retired=w.t
 append(s.versions,{id:++s.seq,parent:v.id,unless:v.unless,t:w.t,heard:v.heard,failed:v.failed,
  together:true,tests:0,accepted:0,misses:0,waits:0,expired:0,made:0},5)
 log(w,g.name+'两次等不到下一场会面。以后有第二个人在场才换人，只有一人就当面问。',a.id,'ritual',a.p)
}
function guest(w,a,z){
 const b=z.a
 if(a===b||dist(a.p,b.p)>2||!eligible(w,z)||b.heardRite||known(b,a.festival.origin)||
    b.duty&&!passage.has(z.mission?.kind))return
 const tie=a.links?.[b.id]
 const flags=[]
 if(b.duty||b.load)flags.push('赶路')
 if(a.tribe!==b.tribe)flags.push('外乡')
 if(!tie||tie.trust<45)flags.push('未曾来往')
 if(!voluntary.has(z.action))flags.push('忙工')
 return {b,flags}
}
function invite(w,plans,i,nearby,at,g){
 const z=plans[i],a=z.a,x=a.festival
 if(!x?.count||x.last>=w.t||x.last<=w.river.age.start||x.rest>w.t)return
 const guests=[]
 for(const b of nearby(a)){
  const plan=plans[at[b.id]]
  if(!plan)continue
  const pick=guest(w,a,plan)
  if(!pick||x.no?.id===b.id&&x.no.life===b.life&&x.no.until>w.t)continue
  // No oracle of the listener's private trust. A local preference for
  // approaching a visitor is effective only when that visitor is present.
  const score=(b.tribe!==a.tribe?2:0)+(a.links?.[b.id]?.trust||0)/100
  guests.push({...pick,score})
 }
 if(!guests.length)return
 guests.sort((a,b)=>b.score-a.score)
 const local=dist(a.p,g.p)<=8
 const s=clock(w,g),v=local&&s.versions.at(-1)
 const taught=v&&!v.retired&&v.t<w.t
 const early=taught&&applies(guests[0],v.unless)
 const alternative=early&&guests.find(q=>!applies(q,v.unless))
 const later=x.later
 if(later&&(!taught||early&&!alternative))return
 if(early&&!alternative&&!v.together&&!(a.ritualWish>=w.t)){
  const pupil=guests[0].b.id
  x.later={from:a.tribe,life:a.life,t:w.t,until:w.t+24,pupil,rule:v.id}
  v.waits++
  note(w,g,'暂缓',{by:a.id,pupil,p:a.p,origin:x.origin,version:v.id,work:z.action})
  return
 }
 const changed=alternative||later
 const {b,flags}=alternative||guests[0]
 const other=later?.pupil||guests[0].b.id
 if(later)x.later=null
 const tie=b.links?.[a.id],trust=tie?.trust??36,hate=tie?.hate||0
 const taste=b.trait==='探索'?.18:b.trait==='互助'?.09:0
 const chance=Math.min(.94,.16+trust/140+taste-(b.festival?.11:0)-(b.duty?.1:0))
 const why=hate>20||trust<25?'不信任':b.food<49?'先顾吃饭':
  b.festival?.since>w.t-24?'还在学旧俗':hash(w.seed+w.t,a.id,b.id)>=chance?'另有打算':'愿意听'
 const ok=why==='愿意听'
 const r=note(w,g,ok?'听说':'谢绝',{by:a.id,pupil:b.id,origin:x.origin,p:a.p,listenerAt:b.p,work:z.action,why,
  ...(changed?{version:v.id,...(other!==b.id?{instead:other}:{}),...(later?{postponed:later.t}:{})}:{})})
 // A refusal is a single encounter. Do not ask the same listener again
 // from a second speaker in this tick or count it as independent evidence.
 at[b.id]=undefined
 x.rest=w.t+(g.goal?.name==='文化'?12:24)
 a.ritualWish=0
 spend(w,plans,i,s,'讲河灯故事','放下'+z.action+'，邀'+b.name+'听河灯故事。对方'+why)
 if(ok){
  s.heard++
  b.heardRite={t:w.t,by:a.id,life:a.life,listener:b.life,origin:x.origin,from:a.tribe,to:b.tribe,
   p:a.p,listenerAt:b.p,learned:x.heard??x.since,practice:x.last,source:x.taughtBy||0,version:r.version}
 }else{
  s.declined++
  x.no={id:b.id,life:b.life,until:w.t+96}
 }
 if(local)reflect(w,g,{...r,flags,ok})
 if(!ok||a.tribe!==b.tribe||changed)
  log(w,a.name+'放下'+z.action+'给'+b.name+'讲河灯故事。'+(ok?'对方愿意听，尚未亲自过节。':'对方'+why+'，这一小时没有开工。'),a.id,'ritual',a.p)
}
function practise(w,plans,i,g,receipt){
 const z=plans[i],a=z.a,origin=receipt?.origin??a.festival?.origin??a.tribe
 const old=a.festival,s=clock(w,g)
 const first=!known(a,origin)
 if(old&&old.origin!==origin)(a.customs??={})[old.origin]=old
 const tale=a.festival=first?{origin,since:w.t,count:0,...(receipt?{taughtBy:receipt.by,heard:receipt.t}:{})}:old
 tale.last=w.t;tale.count++
 s.made++
 spend(w,plans,i,s,'过河灯节',receipt?'上回听过故事，今天放下'+z.action+'亲手试一遍':'暂缓'+z.action+'，亲自办一回河灯节')
 const report=note(w,g,first?'初试':'重温',{by:a.id,origin,teacher:tale.taughtBy,p:a.p,work:z.action})
 if(!receipt){
  if(first)log(w,a.name+'在水边办起河灯节，这一小时搁下了'+z.action+'。',a.id,'ritual',a.p)
  return
 }
 a.heardRite=null
 const v=receipt
 // The local council can witness a new practitioner in its own village.
 // Hearsay or an unobserved ceremony elsewhere cannot confirm its teaching.
 if(v.version&&v.from===g.id&&dist(a.p,g.p)<=8){
  const trial=s.versions.find(x=>x.id===v.version)
  if(trial){
   trial.made++
   trial.last={t:w.t,p:a.p,by:v.by,pupil:a.id,heard:v.t,met:v.p,origin,work:z.action}
  }
 }
 const oldStart=w.river.age.start
 // Count a new foreign listener's independent practice, not a storyteller,
 // an inherited rumour, or the previous age's closing ceremony.
 if(!first||!v.source||v.source===a.id||v.from===origin||v.to===origin||a.tribe===origin||
    v.practice<=oldStart||v.t>=w.t||v.practice>=v.t||v.learned>v.practice)return
 const firsts=(w.river.festivalPupils??={})[origin]??={}
 if(firsts[a.id])return
 firsts[a.id]=w.t
 const evidence={teacher:v.by,teacherLife:v.life,source:v.source,pupil:a.id,life:a.life,to:a.tribe,from:v.from,
  learned:v.learned,practiced:v.practice,heard:v.t,p:a.p,met:v.p,listenerAt:v.listenerAt,work:z.action}
 if(record(w,origin,'习俗',a.id,1,evidence)){
  report.recognised=true
  log(w,a.name+'亲手过了从'+w.people[v.by-1].name+'那里学来的河灯节。'+
   (w.civic.groups[origin]?.name||'故乡')+'的习俗又有一名异乡传人。',a.id,'ritual',a.p)
 }
}
export function festivalShift(w,plans,nearby){
 if(!publicRites(w)||!w.civic)return
 let at
 for(let i=0;i<plans.length;i++){
  const z=plans[i],a=z.a
  if(a.kind!=='human'||!a.tribe)continue
  const x=a.festival,m=a.heardRite
  if(x?.later)checkDelay(w,a,host(w,a))
  if(m&&(m.listener!==a.life||w.t-m.t>96||known(a,m.origin))){
   const g=host(w,a)
   if(g&&m.listener===a.life&&!known(a,m.origin))note(w,g,'未实践',{by:a.id,teacher:m.by,origin:m.origin,p:a.p})
   a.heardRite=null
   continue
  }
  const g=host(w,a)
  if(!g||!willing(w,z,g))continue
  const home=dist(a.p,g.p)<=6
  if(m){
   if(w.t-m.t>=6&&(home||byWater(w,a)))practise(w,plans,i,g,m)
   continue
  }
  if(!x){
   if((a.bag||a.food>=68||a.ritualWish>=w.t)&&w.t>=8&&byWater(w,a))practise(w,plans,i,g)
   continue
  }
  if(x.last<=w.river.age.start){
   if((home||byWater(w,a))&&w.t-x.last>=48)practise(w,plans,i,g)
   continue
  }
  if(a.ritualWish>=w.t&&x.rest>w.t)x.rest=w.t
  if(x.last>=w.t||x.rest>w.t||at&&at[a.id]==null)continue
  if(!at){at=[];for(let j=0;j<plans.length;j++)at[plans[j].a.id]=j}
  invite(w,plans,i,nearby,at,g)
 }
 if(w.river.schema>=74)layShift(w,plans,nearby,willing)
}
