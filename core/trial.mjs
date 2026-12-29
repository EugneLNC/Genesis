import {parentPort,workerData} from 'node:worker_threads'
import {apply,step} from './sim.mjs'
import {evaluate} from './rules.mjs'
try{
 const {w,c}=workerData
 apply(w,c)
 const rule=c.rule?w.rules.at(-1):null
 let hit=!rule||rule.touched||Object.keys(rule.effects).length
 for(let t=0;t<48;t++){
  step(w)
  if(rule?.off)throw Error('试跑中规则失效')
  hit ||=rule.touched||Object.keys(rule.effects).length
 }
 if(!hit){
  for(let offset=1;offset<=4;offset++){
   const when=Math.floor(rule.start/168)*168+168*offset
   if(rule.end&&when>=rule.end)break
   const out=evaluate({...w,t:when},rule,false)
   if(Object.keys(out).some(k=>k!=='state'&&(!Array.isArray(out[k])||out[k].length)))hit=true
  }
 }
 if(!hit)throw Error('48 小时与换季检查中均未观察到效果，请明确触发条件')
 parentPort.postMessage({})
}catch(e){parentPort.postMessage({error:e.message})}
