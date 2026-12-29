import {parentPort,workerData} from 'node:worker_threads'
import {step,apply} from './sim.mjs'
import {commitWish} from './wishes.mjs'

// Only the counterfactual receives this spell. Both copies use the same hour,
// identities, field state and random streams. No Game, paid model or database.
function scene(w,cast){
 const g=w.river.gods[1],entry=g.miracles.find(m=>m.id===cast)
 let humans=0,creatures=0,buildings=0,grain=0
 for(const a of w.people)if(!a.dead)a.kind==='human'?humans++:creatures++
 for(const b of Object.values(w.build))if(b.kind!=='yard'){
  buildings++
  if(b.kind==='store')grain+=b.stock||0
 }
 return {humans,creatures,buildings,grain,ice:Object.keys(w.river.ice).length,upkeep:entry?.paid||0,
  ended:entry?.ended,reason:entry?.reason,power:g.power,age:w.river.age.number}
}
export function predict({w,c,identity,source,hours=48}){
 const test=commitWish(w,c,apply,identity,1,source)
 const from=w.t,cast=test.river.divineSeq
 const trace=[]
 const sample=()=>trace.push({h:w.t-from,control:scene(w),trial:scene(test,cast)})
 sample()
 let stopped
 for(let i=0;i<hours;i++){
  if(w.river.choice||test.river.choice){stopped='发生分裂，等待选择守护对象';break}
  step(w);step(test)
  const failure=test.pending.find(e=>e.type==='error')
  w.pending=[];test.pending=[]
  if(failure){stopped='试验中的规则已被隔离。'+failure.msg;break}
  if((i+1)%12===0)sample()
 }
 if(trace.at(-1).h!==w.t-from)sample()
 return {from,to:w.t,trace,stopped}
}
if(parentPort&&workerData?.wishForecast){
 try{parentPort.postMessage({data:predict(workerData.wishForecast)})}
 catch(e){parentPort.postMessage({error:e.message})}
}
