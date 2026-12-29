// A suspended service lets passengers disembark. Only an abrupt collapse
// costs life and cargo. A multi-tile span is one event for each traveller.
import {dist,near,tile} from './web/land.js'
import {log} from './rules.mjs'
import {incident} from './review.mjs'
import {ring} from './expedition.mjs'
import {clearSlot} from './roster.mjs'
import {kin} from './social.mjs'

function ashore(w,p,span){
 const seen=new Set(span),steps=[p]
 for(let i=0;i<steps.length&&i<512;i++){
  const here=steps[i]
  for(const q of near(here)){
   if(seen.has(q))continue
   if(tile(w,q)>=3&&tile(w,q)<=6)return q
   seen.add(q);steps.push(q)
  }
  if(i===0)steps.push(...span.filter(q=>q!==p).sort((a,b)=>dist(p,a)-dist(p,b)))
 }
 return p
}
// Only a cart on the span or at its entrance can be swept away.
export const spill=(a,d,scheduled=false)=>!scheduled&&d<=1&&(a.load||a.duty||a.bag>1||!d)?a.bag||0:0
const describe=fall=>fall.name+'在渡口损失 '+fall.lost+' 份口粮'+(fall.cargo?'和 '+fall.cargo+' 份货物':'')+(fall.hurt?'，落水受伤':'')
function loadLost(w,a,event){
 const m=a.duty&&w.civic?.parties.find(m=>m.id===a.duty&&m.lead===a.id&&m.left)
 if(!m||m.stage==='集结'||!m.cargo||m.shipwreck?.accident===event.key)return 0
 const count=Object.values(m.cargo).reduce((x,y)=>x+y,0)
 if(!count)return 0
 // The cargo is in the lead cart. Guards don't each lose a copy.
 m.shipwreck={accident:event.key,t:w.t,goods:{...m.cargo},stage:m.stage}
 m.cargo={};m.stage='回程';m.success=false;m.lastReport='渡口中断，货物落水，空车折返'
 return count
}
export function stranded(w,span,why,scheduled=false){
 const p=span[0]
 const event={p,t:w.t,key:'bridge-'+p+'-'+w.t,why,span,delays:0,losses:[]}
 for(const a of w.people){
  if(a.dead||a.kind!=='human')continue
  const d=Math.min(...span.map(q=>dist(a.p,q)))
  if(d>5)continue
  if(!d)a.p=dist(a.from,a.p)===1&&!span.includes(a.from)&&tile(w,a.from)>=3&&tile(w,a.from)<=6?a.from:ashore(w,a.p,span)
  const hurt=!d&&!scheduled?Math.min(24,Math.max(0,a.hp-1)):0
  const cargo=!scheduled&&d<=1?loadLost(w,a,event):0
  const lost=spill(a,d,scheduled)
  const major=!!(hurt||lost||cargo)
  a.crossingLost={p,t:w.t,major}
  if(!major){event.delays++;continue}
  a.hp-=hurt
  if(lost){a.bag=0;clearSlot(a,'load')}
  const fall={accident:event.key,t:w.t,p,name:a.name,id:a.id,life:a.life,lost,cargo,hurt}
  event.losses.push(fall)
  ring(a.fordReports??=[],fall,5)
  const text=describe(fall)
  const r=incident(w,a,'渡口断供',{keep:true,hurt,penalty:52+8*lost+10*cargo,detail:why+'。'+text+'，原行程受阻',accident:event.key})
  if(r)r.accident=event.key
  log(w,text,a.id,'works',p).detail={...fall}
 }
 ring(w.river.crossings??=[],event,32)
 log(w,(scheduled?'渡船停航。':'渡口中断。')+why+'。'+(event.losses.length?event.losses.length+' 人受损，':'')+event.delays+' 人就近改道。',0,'works',p)
 return event
}
// Only a conversation within earshot passes on a report. Each recipient
// keeps the witness, casualty, life, elapsed time and transmission count.
export function roadNews(w,a,b){
 if(!b.fordReports||a.dead||b.dead||dist(a.p,b.p)>2)return
 for(const x of b.fordReports){
  if(x.t>=w.t||w.t-x.t>144||x.id===a.id||(x.hops||0)>=3||x.heard===w.t)continue
  const victim=w.people[x.id-1]
  const family=victim&&kin(a,victim)
  if(!family&&x.id!==b.id&&!kin(a,b))continue
  if(a.fordReports?.some(y=>y.accident===x.accident&&y.id===x.id&&y.life===x.life))continue
  const report={...x,heard:w.t,by:b.id,hops:(x.hops||0)+1,family:!!family}
  ring(a.fordReports??=[],report,5)
  const detail='从'+b.name+'处得知，'+(w.t-x.t)+' 小时前'+describe(x)
  if(family){
   a.stories.unshift([w.t,detail]);if(a.stories.length>18)a.stories.pop()
   const distress=!a.bag&&a.food<35
   if(distress){
    const r=incident(w,a,'亲属断粮',{keep:true,penalty:18,detail:detail+'。自己也已缺粮',accident:x.accident})
    if(r)r.accident=x.accident
   }
  }
  return report
 }
}
