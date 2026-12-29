// A porch goes quiet only when everyone registered there has gone.
// Travellers, campaigners and absent children still have a home. The
// simulation checks title, while the resident sees only a nearby door.
import {dist,valid,tile} from './web/land.js'
import {activeResidents} from './roster.mjs'
import {log} from './rules.mjs'

const grace=48
const here=(a,p)=>!a.dead&&a.kind==='human'&&a.home===p
const owner=(w,p)=>activeResidents(w).some(a=>here(a,p))
const physical=(w,p)=>valid(p)&&w.build[p]?.kind==='home'&&tile(w,p)>=3&&tile(w,p)<7
const opened=(w,b)=>b?.kind==='home'&&b.quiet!=null&&w.t-b.quiet>=grace
export function countHomes(w,people,keys){
 if(!(w.river?.schema>=16&&w.demography)||w.t%12!==1)return
 const r=w.river,h=r.homes??={repairs:0,spent:0,refused:0,log:[],history:[]}
 const heads=new Map()
 for(const a of people)if(!a.dead&&a.kind==='human'&&valid(a.home))heads.set(a.home,(heads.get(a.home)||0)+1)
 let total=0,lived=0,empty=0,available=0,crowded=0,largest=0
 for(const key of keys){
  const b=w.build[key]
  if(b?.kind!=='home')continue
  total++
  const p=+key,n=heads.get(p)||0
  if(n){
   lived+=n
   if(n>5)crowded++
   largest=Math.max(n,largest)
   if(b.quiet!=null)delete b.quiet
   if(b.refit)delete b.refit
  }else{
   empty++
   b.quiet??=w.t
   if(opened(w,b)&&physical(w,p))available++
   if(b.refit&&w.t-b.refit.t>12)delete b.refit
  }
 }
 h.last={t:w.t,total,lived,empty,available,crowded,largest,repairs:h.repairs}
 if(w.t%168===1){
  h.history.push(h.last)
  if(h.history.length>32)h.history.shift()
 }
}
export function seeDoor(w,b,m){
 if(!m||m.k!=='house')return
 if(opened(w,b))m.oldHouse=b.quiet
 else if(m.oldHouse!=null)delete m.oldHouse
}
// Remember the last few nights of this life. Do not look up the number
// of occupants or whether there are other villages on the far side.
export function overnight(w,a){
 if(a.kind!=='human'||a.age<126||!valid(a.home)||w.fixedRoutines)return
 const day=Math.floor((w.t+8)/24)
 let m=a.lodging
 if(m?.day===day&&m.life===a.life&&m.home===a.home)return
 if(dist(a.home,a.p)<=10){
  if(m)m.away=0
  return
 }
 const nearby=m&&m.life===a.life&&m.home===a.home&&day-m.day<=2&&dist(a.p,m.p)<=8
 a.lodging={day,life:a.life,home:a.home,p:a.p,away:nearby?Math.min(7,m.away+1):1,moved:m?.moved}
}
export function longAway(w,a){
 const m=a.lodging
 return m&&m.life===a.life&&m.home===a.home&&m.away>=3&&Math.floor((w.t+8)/24)-m.day<=1&&
    dist(a.p,m.p)<=7&&dist(a.p,a.home)>10&&(!m.moved||w.t-m.moved>=672)
}
// Keep the lower-priority construction decision. Hunger, an order,
// ongoing care and farm work have already had first refusal.
export function settleInstead(w,a,z){
 if(!w.river?.homes||a.kind!=='human'||a.wood<1||a.age<126||a.duty||a.project||a.guide||a.hand?.job||
    z.policyChoice||z.emergency||z.e?.action||w.fixedRoutines)return z
 const builder=z.action==='建造'&&!a.built&&a.wood>=4
 const moving=!builder&&w.river.schema>=17&&a.food>65&&a.water>46&&a.hp>=70&&
    (z.action==='探索'||z.action==='采木'||z.action==='采石')&&longAway(w,a)
 if(!builder&&!moving)return z
 let pick,score=-Infinity
 for(const m of a.memory){
  if(m.oldHouse==null||m.source||m.building!=='home'||m.p===a.home||w.t-m.t>24)continue
  const d=dist(m.p,a.p)
  if(d>Math.min(a.sight||4,5))continue
  const value=32-d*4-(w.t-m.t)*.5
  if(value>score){pick=m;score=value}
 }
 if(!pick)return z
 return {a,e:z.e,friend:z.friend,target:pick.p,action:'修葺旧屋',quiet:pick.oldHouse,
    ...(moving?{away:a.lodging.away}:{}),reason:moving?'已经在这片地方过了好几夜，试着在附近安家':'亲眼见过这间空屋。修补只需一份木料，省下三份另作他用'}
}
export function occupy(w,a,z,advance){
 const p=z.target
 if(dist(a.p,p)>1){advance(w,a,p,1,z);return}
 const b=w.build[p],book=w.river.homes
 const denied=why=>{
  book.refused++
  z.reason=why
  a.act='查看旧屋'
  for(const m of a.memory)if(m.p===p&&m.oldHouse!=null)delete m.oldHouse
 }
 if(!physical(w,p)||!opened(w,b)||b.quiet!==z.quiet||a.dead||a.built&&!z.away||z.away&&!longAway(w,a)||a.wood<1||owner(w,p)){
  if(b?.kind==='home'&&owner(w,p)){delete b.quiet;delete b.refit}
  denied('到门前发现旧屋已不能入住，另寻地方')
  return
 }
 const prev=b.refit
 if(prev&&w.t-prev.t<=12&&(prev.id!==a.id||prev.life!==a.life)){
  denied('已经有人在修这间屋，先让给对方')
  return
 }
 if(!prev||w.t-prev.t>12){
  b.refit={id:a.id,life:a.life,t:w.t}
  a.act='检查梁柱'
  return
 }
 if(prev.t===w.t)return
 const entry={t:w.t,p,id:a.id,life:a.life,name:a.name,previous:a.home,by:b.by||0,empty:w.t-b.quiet,began:prev.t}
 if(z.away){entry.nights=z.away;book.moved=(book.moved||0)+1}
 if(a.lodging){a.lodging.moved=w.t;a.lodging.away=0}
 a.wood--;a.built=true;a.home=p
 delete b.quiet;delete b.refit
 b.restored=entry
 book.repairs++;book.spent++
 book.log.push(entry)
 if(book.log.length>32)book.log.shift()
 a.act='迁入旧屋'
 const text='花一份木料修好空了 '+entry.empty+' 小时的旧屋，搬了进去'
 a.stories.unshift([w.t,text]);if(a.stories.length>18)a.stories.pop()
 log(w,a.name+' · '+text,a.id,'build',p).detail={home:p,settled:entry}
}

export function dwelling(w,p,overview=false){
 const h=w.river?.homes
 if(!h)return
 const b=w.build[p]
 const site=b?.kind==='home'?{p,people:activeResidents(w).filter(a=>here(a,p)).map(a=>a.id),quiet:b.quiet,available:opened(w,b)&&physical(w,p)&&!owner(w,p),repair:b.refit,entry:b.restored}:null
 if(!overview)return site
 const heads=new Map(),pins=[]
 for(const a of activeResidents(w))if(!a.dead&&a.kind==='human'&&valid(a.home))heads.set(a.home,(heads.get(a.home)||0)+1)
 for(const q in w.build){
  const y=+q,house=w.build[q]
  if(house.kind!=='home')continue
  const n=heads.get(y)||0
  const state=n>5?'拥挤':n?(house.restored?'旧屋':null):opened(w,house)&&physical(w,y)?'可修':null
  if(state)pins.push([y,state,n])
 }
 if(valid(p))pins.sort((a,b)=>dist(a[0],p)-dist(b[0],p))
 return {last:h.last,history:h.history,repairs:h.repairs,spent:h.spent,refused:h.refused,entries:h.log.slice(-12).reverse(),pins}
}
