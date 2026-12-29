// The player sees observations, not invented thoughts or a prediction of
// who a miracle will help. A short, fixed cohort makes trade-offs visible
// without ever creating a task or setting a goal on a villager.
import {startTrail} from './bread-trail.mjs'
import {dist} from './web/land.js'
const healthy=w=>w?.river?.schema>=89&&w.river.play==='sandbox'
const living=a=>a&&!a.dead&&a.kind==='human'
function bin(w,g){
 if(!g)return null
 let n=0,held=false
 for(const p of new Set(g.stores)){
  const b=w.build[p]
  if(b?.kind==='store'&&b.clan===g.id&&!w.river.control?.[p]?.captured){
   n+=b.stock||0;held=true
  }
 }
 return held?n:null
}
const int=n=>Math.max(0,Math.floor(n))
const crop=w=>Object.keys(w.build).filter(p=>w.build[p].kind==='field'&&w.build[p].seeded&&!w.build[p].stock).map(Number)
function neighbour(w,fields,h){
 const {p,tribe}=h
 if(!tribe)return
 let found,best=Number.POSITIVE_INFINITY
 for(const q of fields){
  const plot=w.build[q]
  if(plot.clan!==tribe)continue
  const d=dist(p,q)
  if(d<best){best=d;found={p:q,kind:plot.crop==='bean'?'豆田':'麦田',d,moisture:int(plot.moisture??0)}}
 }
 return found
}
export function presentNeeds(w){
 if(!healthy(w))throw Error('请在自由沙盒的实况中查看。')
 const groups=w.civic?.groups||{},people=w.people.filter(living)
 const by=new Map()
 for(const a of people){
  const g=groups[a.tribe]
  // Unaffiliated travellers have no shared granary.
  const n=g&&!g.extinct?g.id:-a.id
  let b=by.get(n)
  if(!b){
   b={id:n,n:0,low:0,stock:n>0?bin(w,g):null,need:n>0?g.need||0:0,
    title:n>0?g.name:'独行者',home:n>0?g.p:a.p,priority:-Infinity}
   by.set(n,b)
  }
  b.n++
  if(Math.min(a.food,a.water)<30)b.low++
  const score=100-Math.min(a.food,a.water)+(!a.bag&&a.food<45?10:0)
  if(score>b.priority){
   b.person=a
   b.priority=score
  }
 }
 const ordered=[...by.values()].sort((a,b)=>b.priority-a.priority||a.person.id-b.person.id)
 // Avoid presenting a crowded town as several independent emergencies.
 const unique=[],extra=[],fields=crop(w)
 for(const x of ordered){
  if(unique.length>=3)break
  if(unique.some(y=>dist(y.person.p,x.person.p)<7)){extra.push(x);continue}
  unique.push(x)
 }
 const list=unique.concat(extra).slice(0,3).map(({person:h,priority,...row})=>{
  const {id,life,p,name,bag,food,water,hp,act}=h
  const field=neighbour(w,fields,h)
  return {...row,field,who:{id,life,p,name,bag,food:int(food),water:int(water),hp:int(hp),act:act||'歇脚'}}
 })
 return {t:w.t,total:people.length,low:people.filter(p=>Math.min(p.food,p.water)<30).length,list}
}
export function beginCare(w,selected){
 const day=presentNeeds(w)
 if(!day.list.some(x=>x.who.id===selected))throw Error('这段见闻已经过去，请再看一次村庄。')
 return day
}
export function witnesses(day){
 return day.list.map(({who:{id,life,p,name}})=>({id,life,p,name}))
}
export function followLives(w,day,rain,saved=null){
 // Record hours of shortage, not just the end-of-day food reading. Follow
 // identities even after leaving their home group, stop at death/resurrection.
 const list=saved??day.list.map(({id,title,who})=>({group:id,title,who:who.id,life:who.life,
  water:who.water,food:who.food,alive:true,hungry:0,thirsty:0,low:0,observed:0,readings:[],meals:[]}))
 const done=startTrail(w,day.t,list,rain)
 const record=()=>{
  if(w.t-day.t>=24)done()
  for(const r of list){
   const h=w.people[r.who-1]
   if(!r.alive||!living(h)||h.id!==r.who||h.life!==r.life){
    r.alive=false;r.readings.push(null);continue
   }
   const food=int(h.food),water=int(h.water),hour=w.t-day.t
   if(hour>0){
    r.observed++
    if(food<30)r.hungry++
    if(water<30)r.thirsty++
    if(Math.min(food,water)<30)r.low++
   }
   if(food>r.food)r.meal??=hour
   if(!hour&&rain&&water>r.water)r.drink??=0
   r.food=food;r.water=water
   r.readings.push([food,water,int(h.hp),h.p,h.act||'歇脚'])
  }
 }
 const result=()=>list.map(r=>({...r,stock:r.group>0?bin(w,w.civic?.groups?.[r.group]):null}))
 return {record,result,list,done,rebind(next){w=next;done.rebind(next)}}
}
