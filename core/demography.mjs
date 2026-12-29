import {bite} from './bread-trail.mjs'
import {clearSlot} from './roster.mjs'
import {dist,hash,valid} from './web/land.js'
import {bond,kin} from './social.mjs'
import {log} from './rules.mjs'
import {MAX_LIVE} from './capacity.mjs'

const ADULT=126
const who=(w,id)=>id&&w.people[id-1]?.id===id?w.people[id-1]:null
const human=a=>a.kind==='human'
const active=w=>w.mode==='tribe'&&!!w.civic&&(!w.civic.demo||w.households===true)&&!w.script&&!w.craftDemo
const record=(w,a,text)=>{
 a.familyNote=text
 a.stories.unshift([w.t,text]);a.stories.length=Math.min(a.stories.length,18)
 log(w,a.name+' · '+text,a.id,'family',a.p)
}
// A new census never rewrites the ages, relations or birth dates of an old save.
export function startCensus(w){
 if(!active(w)||w.demography)return
 const d=w.demography={trend:[],causes:{},blocks:{},births:0,deaths:0,deliveries:0,peak:0}
 for(const a of w.people)if(human(a)){
  if(w.t===1&&a.born===0&&!a.parents.length&&a.age===100)a.age+=Math.floor(hash(w.seed,a.id,301)*420)
  if(a.parents.length)d.births++
 }
 for(const e of w.lost)if(who(w,e.id)?.kind==='human')recordDeath(w,e.cause)
 census(w,w.people,true)
}
export function recordDeath(w,reason){
 const d=w.demography
 if(!d)return
 d.deaths++
 const key=reason?.includes('攻击')?'冲突':reason||'其他'
 d.causes[key]=(d.causes[key]||0)+1
}
export const lifespan=(w,a)=>w.demography&&human(a)?(w.river?2040:1240)+Math.floor(hash(w.seed+17,a.id,a.life)*460):1350
const block=(d,key)=>{d.blocks[key]=(d.blocks[key]||0)+1}
const adulthood=w=>w.river?350:ADULT
const ready=(w,a)=>!a.dead&&a.age>=adulthood(w)&&w.t-(a.born??0)>=24&&(!a.childAt||w.t>=(a.nextBirth??a.childAt+191))
const fit=a=>a.food>=62&&a.water>38&&a.hp>=70
function apart(w,a,b){
 if(kin(a,b))return false
 for(const id of a.parents)if(who(w,id)?.parents.includes(b.id))return false
 for(const id of b.parents)if(who(w,id)?.parents.includes(a.id))return false
 return true
}
function partner(w,a){
 const mate=who(w,a.partner)
 if(mate&&!mate.dead&&mate.partner===a.id&&w.t-a.metMate<144)return mate
 return null
}
function pair(w,a,b){
 a.metMate=b.metMate=w.t
 if(a.partner===b.id&&b.partner===a.id)return
 for(const [u,v] of [[a,b],[b,a]]){
  const previous=who(w,u.partner)
  if(previous?.partner===u.id)clearSlot(previous,'partner')
  u.partner=v.id
  bond(w,u,v,18,15,-5,'结为伴侣')
  record(w,u,'和'+v.name+'结为伴侣')
 }
}
// A newborn ties up care for longer in crowded neighbourhoods. Count local
// households around each parent's dwelling, never the world's population.
function homeCounts(actors){
 // Movement and health have settled. The actor list never includes children
 // born in this pass, and partnership changes do not move either parent.
 const counts=new Uint16Array(65536)
 for(const b of actors)if(!b.dead&&human(b))counts[valid(b.home)?b.home:b.p]++
 return counts
}
function careBurden(w,u,actors,counts){
 const home=valid(u.home)&&w.build[u.home]?.kind==='home'?u.home:u.p
 let block=0,rooms=0
 if(counts){
  const x=home&255,y=home>>8
  rooms=counts[home]
  for(let j=Math.max(-11,-y);j<=Math.min(11,255-y);j++){
   const row=(y+j)*256,d=11-Math.abs(j),last=row+Math.min(255,x+d)
   for(let p=row+Math.max(0,x-d);p<=last;p++)block+=counts[p]
  }
 }else for(const b of actors)if(!b.dead&&human(b)){
  const p=valid(b.home)?b.home:b.p
  if(dist(p,home)<=11)block++
  if(p===home)rooms++
 }
 const wait=Math.min(630,Math.max(0,block-33)*15+Math.max(0,rooms-5)*27)
 u.care={at:w.t,home,rooms,block,wait}
 return wait
}
// Called after movement and health are settled. Only nearby adults can meet.
// The first neighbour used to block all subsequent choices, even a sibling.
export function households(w,actors,nearby,add,pop){
 const d=w.demography
 let counts,alive=0
 for(const a of actors){
  if(!human(a)||a.dead)continue
  alive++
  if(a.childAt&&a.nextBirth==null)a.nextBirth=a.childAt+191
  const mate=partner(w,a)
  if(mate&&dist(a.p,mate.p)<=5)a.metMate=w.t
  if(w.t%4!==a.id%4||a.age<ADULT)continue
  if(!ready(w,a)){block(d,'抚育中');continue}
  if(!fit(a)){block(d,'食水或健康不足');continue}
  if(pop>=MAX_LIVE){block(d,'世界容量');continue}
  let best,score=-Infinity
  for(const b of nearby(a)){
   if(!human(b)||!ready(w,b)||!fit(b)||dist(a.p,b.p)>2||mate&&mate!==b||!apart(w,a,b))continue
   const other=partner(w,b)
   if(other&&other!==a)continue
   const r=a.links?.[b.id],s=b.links?.[a.id]
   if(r?.hate>=30||s?.hate>=30||r?.trust<28||s?.trust<28)continue
   const willingness=(r?.trust??40)+(s?.trust??40)+(r?.friend??0)+(s?.friend??0)
   const choice=willingness+(a.tribe&&a.tribe===b.tribe?16:0)-dist(a.p,b.p)
   if(choice>score){best=b;score=choice}
  }
  if(!best){block(d,'未遇合适伴侣');continue}
  if(hash(w.seed+77,a.id,w.t)>(mate ? .72 : .39)){block(d,'暂缓成家');continue}
  pair(w,a,best)
  if(w.river&&actors!==w.people&&actors.length>=384)counts??=homeCounts(actors)
  for(const u of [a,best]){
   u.food-=30;u.childAt=w.t
   u.nextBirth=w.t+(w.river?592+careBurden(w,u,actors,counts):184)+Math.floor(hash(w.seed+81,u.id,w.t)*(w.river?88:49))
  }
  const child=add(w,'human',a.p,[a,best])
  if(w.river)a.youngest=best.youngest=child.id
  // Transfer exactly what parents spent. No extra food on birth.
  child.food=60
  const donor=a.bag?a:best.bag?best:null
  if(donor){donor.bag--;child.bag++;if(!donor.bag)clearSlot(donor,'load')}
  if(valid(a.home))child.home=a.home
  d.births++;pop++;alive++
  a.familyNote=best.familyNote='与伴侣共同养育'+child.name
  log(w,a.name+'和'+best.name+'迎来了'+child.name+'，共同分出两人的口粮。',child.id,'family',child.p)
 }
 d.peak=Math.max(d.peak,alive)
}
// Household relief costs one carried ration, with the same nutritional value
// as the ordinary meal. A delivery never bypasses movement or a locked store.
export function carePlan(w,a,z,others){
 if(!w.demography||!human(a)||a.age<ADULT||a.food<55||a.hp<55||a.guide||a.duty||a.project||
    z.e?.action||z.emergency||z.foe||z.guided||z.policyChoice||z.research||['逃离','饮水','避寒','避暑'].includes(z.action))return z
 if(a.bag){
  const recipient=others.find(b=>human(b)&&!b.dead&&!b.bag&&b.food<42&&(a.partner===b.id||kin(a,b)))
  if(recipient)return {...z,action:'送饭',target:recipient.p,toFamily:recipient,reason:'家人饥饿，送去随身的口粮'}
 }
 const mate=partner(w,a)
 if(mate&&dist(a.p,mate.p)<=5&&dist(a.p,mate.p)>2&&ready(w,a)&&ready(w,mate)&&fit(a)&&fit(mate)&&
    a.id<mate.id&&!a.load&&z.action==='探索')
  return {...z,action:'与伴侣团聚',target:mate.p,reason:'伴侣就在不远处，去看看家人'}
 return z
}
export function deliver(w,a,b){
 if(!a.bag||b.dead||b.food>=42||dist(a.p,b.p)>1)return
 a.bag--;if(!a.bag)clearSlot(a,'load')
 b.food+=44;bite(w,b,'送饭',b.p,a)
 a.sent=(a.sent||0)+1;b.fed=(b.fed||0)+1;w.demography.deliveries++
 bond(w,b,a,10,7,-4,'家人送饭')
 record(w,a,'给'+b.name+'送去一份口粮')
 b.familyNote=a.name+'送来一份口粮'
}
function totals(w,people,summary){
 let human=0,children=0,hungry=0,couples=0,animals=0,stores=0,stock=0
 for(const a of people)if(!a.dead){
  if(a.kind!=='human'){animals++;continue}
  human++;if(a.age<adulthood(w))children++
  if(a.food<36)hungry++
  if(a.partner>a.id&&partner(w,a))couples++
 }
 if(summary){stores=summary.stores;stock=summary.stock}
 else for(const b of Object.values(w.build))if(b.kind==='store'){stores++;stock+=b.stock||0}
 return {human,animals,adults:human-children,children,couples,hungry,stores,stock}
}
export function census(w,people,initial=false){
 const d=w.demography
 if(!d||(!initial&&w.t%24))return
 const s=totals(w,people)
 d.peak=Math.max(s.human,d.peak)
 d.trend.push([initial?Math.max(0,w.t-1):w.t,s.human,d.births,d.deaths,s.hungry,s.stock])
 if(d.trend.length>56)d.trend.shift()
}
export function populationView(w,summary){
 const d=w.demography
 const s=totals(w,summary?.live||w.people,summary)
 return {...s,enabled:active(w),births:d?.births??w.people.filter(a=>human(a)&&a.parents.length).length,
  deaths:d?.deaths??w.lost.filter(e=>who(w,e.id)?.kind==='human').length,peak:Math.max(s.human,d?.peak??0),
  deliveries:d?.deliveries||0,trend:d?.trend||[],causes:d?.causes||{},blocks:d?.blocks||{}}
}
export function familyView(w,a){
 const ref=b=>b?{id:b.id,name:b.name,dead:!!b.dead,job:b.role||b.act,food:Math.floor(b.food),bag:b.bag}:null
 const children=w.people.filter(b=>b.parents.includes(a.id)).map(ref)
 const members=[a,partner(w,a),...children.filter(b=>!b.dead).map(b=>who(w,b.id)).filter(b=>b?.age<ADULT)].filter(b=>b&&!b.dead)
 const carried=members.reduce((n,b)=>n+b.bag,0)
 const reports=a.memory.filter(m=>m.source&&m.building==='store').sort((a,b)=>b.t-a.t).slice(0,4)
  .map(m=>({p:m.p,stock:m.stock??0,source:m.source,origin:m.origin||m.source,t:m.t}))
 return {reports,carried,dependents:members.length,partner:ref(partner(w,a)),parents:a.parents.map(id=>ref(who(w,id))).filter(Boolean),children,
  home:valid(a.home)&&w.build[a.home]?.kind==='home'?a.home:null,age:a.age,adult:a.age>=adulthood(w),births:children.length,
  ...(w.river?{care:a.care,remaining:Math.max(0,(a.nextBirth||0)-w.t)}:{}),
  deliveries:a.sent||0,care:a.fed||0,last:a.familyNote||''}
}
