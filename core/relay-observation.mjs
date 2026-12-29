import {fresh,step,center} from './sim.mjs'
import {add} from './world.mjs'
import {acceptPolicy} from './ai.mjs'
import {bond} from './social.mjs'
import {relay} from './relay-sample.mjs'

const version='relay',hours=58

// Equal residents, supplies, initial relationships and random seed. The only
// change between worlds is whether the three river cells can be walked on.
function opening(connected){
 const w=fresh('empty',757)
 w.livingHistory=true
 for(let x=-14;x<=14;x++)for(let y=-12;y<=12;y++){
  const p=center+x+256*y
  const bank=Math.abs(x)>1&&Math.abs(x)<=4&&Math.abs(y)<=1
  const crossing=connected&&Math.abs(x)<=1&&y===0
  w.tiles[p]=bank||crossing?4:1
  w.items[p]=bank?'bean':''
 }
 const group=[-2,2,3,258].map(d=>add(w,'human',center+d))
 const [teacher,neighbour,traveller]=group
 for(const p of [center-3,center+3]){
  w.build[p]={kind:'store',by:p<center?teacher.id:neighbour.id,stock:4}
  w.items[p]=''
 }
 for(const a of [neighbour,traveller])for(const b of group){
  if(a!==b)bond(w,a,b,12,20,0,'旧识')
 }
 teacher.bag=2
 acceptPolicy(w,teacher,{...relay,summary:'背满粮食时邀请附近同伴接力'},version)
 return {w,teacher}
}

// Read only settled evidence. A conversation, an attempted action, and the
// first completed handoff are distinct, and can occur at different times.
function observe(connected){
 const {w,teacher}=opening(connected)
 for(let i=0;i<hours;i++)step(w)
 const events=[],handedOver=new Map()
 for(const {t,id,type,msg,detail:d} of w.pending){
  if(type==='trade'&&d?.peer&&d.quantity&&d.stage==null){
   // Both parties record the handoff. Only count it on the sender's side.
   if(!msg.includes('当面交给'))continue
   if(!handedOver.has(id))events.push({t,text:msg})
   handedOver.set(id,(handedOver.get(id)||0)+d.quantity)
  }else if(type==='birth'&&t>0){
   events.push({t,text:msg})
  }else if(d?.version===version){
   if(type==='share')events.push({t,text:msg+'，采信 '+d.confidence})
   if(type==='practice'||type==='reflection')events.push({t,text:msg})
   if(type==='outcome'&&(!d.applied||id===teacher.id)){
    events.push({t,text:d.successes?msg+'，完成补给或交接 '+d.successes+' 次':msg})
   }
  }
 }
 const people=w.people.map(a=>{
  const starter=a===teacher
  const fact=a.beliefs?.find(f=>f.version===version)
  const uses=a.method===version?a.policy?.uses||0:fact?.uses||0
  const stage=starter?'起始者':fact?.stage||'未听说'
  let why=starter?'开局时唯一拥有手写策略的居民':fact?.why||'截至观察结束，没有听到这套办法'
  if(fact&&stage==='试用'&&!uses)why+='，已决定试用，尚未执行'
  if(handedOver.has(a.id))why+='。亲手交出 '+handedOver.get(a.id)+' 份粮'
  return {id:a.id,name:a.name,stage,uses,from:fact?.from||0,origin:starter?a.id:fact?.source||0,why}
 })
 const heard=people.filter(a=>a.from)
 const tried=heard.filter(a=>a.uses>0).length
 const relayed=heard.filter(a=>a.from!==a.origin).length
 const description=heard.length?
  heard.length+' 人听说这个办法，'+(relayed?'其中 '+relayed+' 人最近一次听的是同伴转述。':'消息都来自'+teacher.name+'。')+tried+' 人实际用过。':
  teacher.name+' 自己试过这套办法，其他人还没听说。'
 return {name:connected?'有浅滩，能过河':'河水阻隔',description,people,events}
}

let cached
export function relayObservation(){
 cached??={
  summary:'离线演示 · 同样的四人，开局时只有阿禾带着手写的接力运粮策略。只改变河面三格能否通行，各推演 '+hours+' 小时。次数统计策略触发的动作，交粮另计。',
  scenes:[observe(true),observe(false)]
 }
 return structuredClone(cached)
}
