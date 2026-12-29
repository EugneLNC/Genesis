// Learning a way to weigh a detour is separate from choosing a destination.
// A resident may remember a washed out crossing, never a future flood.
import {run} from './rules.mjs'
import {spill} from './crossing.mjs'
import {register} from './inquiry.mjs'
import {dist} from './web/land.js'
import {routeBySight} from './path.mjs'

const bits=['ford','own','told','loaded','urgent','crowd','road','rough']
const inputs=Array.from({length:256},(_,i)=>bits.map((_,k)=>(i>>k)&1))
const base={id:0,name:'按脚程和队伍长短走',kind:'行路',code:'x=>0',table:inputs.map(()=>0)}
export function routeMethod(w,a){return w.river?.versions?.[a?.journey?.v]||base}
export function compileRoute(code){
 if(typeof code!=='string'||code.length>2500)throw Error('需要一段简短的行路程序')
 const props=bits.map((k,i)=>k+':a['+i+']===1').join(',')
 const rows=run('xs=>xs.map(a=>{const x={'+props+'};return ('+code+'\n)(x)})',inputs)
 if(!Array.isArray(rows)||rows.length!==256||rows.some(v=>!Number.isInteger(v)||v<-1||v>10))throw Error('每种地形须返回 -1 到 10 之间的整数')
 return rows
}
export function routeAdjustment(w,a,q,effort,queue){
 const v=w.river.versions[a.journey.v]
 if(!v?.table)return 0
 let i=w.traffic?.bridges[q]||w.river.ice[q]!=null?1:0
 for(const x of a.fordReports||[]){
  if(w.t-x.t<=24&&dist(q,x.p)<=1)i|=x.id===a.id&&x.life===a.life?2:4
 }
 if(a.bag>=2||a.load||a.duty)i|=8
 if(a.food<32||a.water<24||a.hp<42)i|=16
 if(queue>=2)i|=32
 if(w.river.roads[q])i|=64
 if(effort>=14)i|=128
 return v.table[i]*10
}
export function routeDifferences(before=base,after){
 const changed=[]
 for(let i=0;i<256;i++)if(before.table[i]!==after.table[i])changed.push(i)
 const words=['过河','本人遇险','听闻事故','载重','急需补给','排队','有路','难走']
 const show=(v,i)=>v.table[i]?v.table[i]<0?'优先从这里走':'相当于多走 '+v.table[i]+' 格':'按路况计时'
 return {all:256,changed:changed.length,examples:changed.sort((x,y)=>Math.abs(y-11)-Math.abs(x-11)).reverse().slice(0,4)
  .map(i=>({case:words.filter((_,k)=>i>>k&1).join('、')||'平常赶路',before:show(before,i),after:show(after,i)}))}
}
// Matched route exercises run the actual finite-sight path search. Only
// these tiny copies contain a scripted second flood. They grant no resources.
function exercise(v,index){
 const p=32896,alternate=p+(index%2?256:-256)*(2+((index>>1)&1))
 const repeated=(index&4)===0,old=!!(index&8),single=!!(index&16)
 const w={seed:753,t:200,tiles:{},traffic:{points:{},bridges:{[p]:1}},river:{versions:{[v.id]:v},ferries:{},ice:{},soil:{},roads:{}}}
 for(let x=-12;x<=12;x++)for(let y=-12;y<=12;y++){
  const q=p+x+256*y
  w.tiles[q]=!x?2:4;w.river.soil[q]=4
 }
 w.tiles[p]=3
 if(!single){w.tiles[alternate]=3;w.traffic.bridges[alternate]=1}
 const a={p:p-2,sight:6,life:1,id:7,food:80,water:90,hp:100,bag:3,journey:{v:v.id},fordReports:[{id:7,life:1,p,t:old?120:199}]}
 const g={},track=[a.p],goal=p+2
 let lost=0,via='未渡'
 for(let h=0;h<18&&a.p!==goal;h++){
  a.p=routeBySight(w,a,g,goal);track.push(a.p);w.t++
  if(a.p===p)via='原桥'
  if(repeated&&!old&&w.t===202){
   lost=spill(a,dist(a.p,p));a.bag-=lost
   if(a.p===p){a.hp-=24;a.p=track.at(-2);track.push(a.p)}
   w.tiles[p]=2;delete w.traffic.bridges[p]
  }
  if(a.p===alternate)via='绕行'
 }
 return {alternate:!single,repeated,old,via,track,arrived:a.p===goal,left:a.p===goal?a.bag:0,lost,hours:w.t-200}
}
export function routeTrials(v=base){
 const rows=Array.from({length:32},(_,i)=>exercise(v,i))
 return {total:rows.length,delivered:rows.reduce((s,r)=>s+r.left,0),hours:rows.reduce((s,r)=>s+r.hours,0),
  lost:rows.reduce((s,r)=>s+r.lost,0),missed:rows.filter(r=>!r.arrived).length,rows}
}
const brief=({rows,...v})=>v
export function routePrompt(w,job){
 const a=w.people[job.id-1],q=w.requests.find(m=>m.key===job.incidentKey)
 if(!a||a.dead||a.life!==job.life||routeMethod(w,a).id!==job.v||!q||!q.accident||q.id!==a.id||q.life!==a.life)throw Error('出事的人、经历或行路办法已改变')
 const evidence=a.fordReports?.find(x=>x.accident===q.accident&&x.id===a.id&&x.life===a.life)
 if(!evidence)throw Error('本人已记不清这次事故')
 const prior=routeMethod(w,a)
 return ['你是河谷中一名运粮人。结合这次亲历的损失改写自己在沿途每格的行路判断，只返回 JSON {"name":"办法名","why":"亲历、如何取舍、代价","code":"x=>整数"}。code 是纯 JavaScript 同步箭头函数，输入只有下述布尔字段。返回 -1 到 10 的整数，对这格附加相当于多走几格的风险。0 为照旧，-1 稍偏好，正数为尽量避开，仍允许在没有替代路线时通过。已知路本身省力，拥堵与崎岖路已有基础成本。x.ford 是过河格，x.own 附近一天内亲历事故，x.told 附近一天内听闻事故，x.loaded 负重或出任务，x.urgent 生命或补给告急，x.crowd 排队，x.road 铺过路，x.rough 陡坡等费力地形。区分刚发生事故的渡口和正常渡口，考虑急救时绕远、传闻不实与空车代价。没有年龄和时钟可用。无需操纵目的地，寻路会比较总路费。不能宣称成功。',JSON.stringify({name:a.name,trait:a.trait,loss:evidence,detail:q.detail,previous:prior.code,feedback:a.journey?.feedback,previousActionProblem:job.diagnosis})]
}
export function adoptRoute(w,job,reply,x){
 const a=w.people[job.id-1],before=routeMethod(w,a)
 const candidate={kind:'行路',name:String(reply.name||'渡口防险').slice(0,30),source:'DeepSeek',parent:before.id,
  owner:a.id,life:a.life,tribe:a.tribe||0,why:String(reply.why||'重新判断何时绕行').slice(0,280),code:reply.code,
  table:compileRoute(reply.code),incident:job.incidentKey}
 const old=routeTrials(before),fresh=routeTrials(candidate)
 x.before=brief(old);x.after=brief(fresh)
 const i=old.rows.findIndex((r,i)=>r.lost>fresh.rows[i].lost)
 candidate.race={before:x.before,after:x.after,example:i<0?null:{before:old.rows[i],after:fresh.rows[i]}}
 const j=a.journey??={v:0,walks:0}
 const changed=routeDifferences(before,candidate)
 const ok=!!changed.changed&&fresh.lost<=old.lost&&fresh.missed<=old.missed&&fresh.delivered>=old.delivered&&
   (fresh.lost<old.lost||fresh.delivered>old.delivered||fresh.hours<old.hours)
 if(!ok)x.reason='模拟试运中没有减少损失或缩短路程，保留旧办法'
 j.feedback={t:w.t,previous:x.before,proposed:x.after,adopted:ok}
 const v=register(w,{...candidate,adopted:ok})
 if(ok){
  j.v=v.id;j.walks=0;delete j.route
  if(a.idea?.reason==='渡口断供')delete a.idea
 }
 x.codeVersion=v.id;x.adopted=ok
}
