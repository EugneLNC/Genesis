// Only speculative, independent calculations live in these lanes. Commit
// order, VM validation and all writes stay on the simulation thread.
import {Worker,isMainThread} from 'node:worker_threads'
import {availableParallelism,freemem} from 'node:os'
const slots=[]
const tickets=new WeakMap()
let enabled=0
const counters={sent:0,used:0,expired:0,miss:0,errors:0,late:0}

export function allowHelpers(count=2){
 if(count<=0){enabled=0;return}
 if(!isMainThread||availableParallelism()<4||!slots.length&&freemem()<550*1024**2)return
 enabled=Math.max(0,Math.min(2,Math.floor(count)||0))
}
export function helpersReport(){
 return {...counters,workers:slots.length}
}
export async function stopHelpers(){
 enabled=0
 await Promise.all(slots.splice(0).map(s=>s.worker.terminate()))
}
const url=new URL('./agency-helper.worker.mjs',import.meta.url)
function spawn(){
 const ready=new Int32Array(new SharedArrayBuffer(4))
 const worker=new Worker(url,{workerData:{ready},execArgv:[],env:{},name:'genesis-quickjs'})
 const slot={ready,worker,job:null}
 worker.on('error',()=>{counters.errors++;Atomics.store(ready,0,-1)})
 worker.on('exit',()=>Atomics.store(ready,0,-1))
 worker.unref()
 return slot
}
// Lazily start once at game speed. Neither loading a save nor opening a
// history page starts any extra compute. No worker threads inside workers.
export function lanes(n){
 if(!enabled||n<12)return 0
 if(slots.length<enabled){
  try{while(slots.length<enabled)slots.push(spawn())}
  catch{enabled=slots.length}
 }
 let count=0
 for(const s of slots)if(Atomics.load(s.ready,0)===1)count++
 return count
}
export function schedule(code,json){
 const slot=slots.find(s=>Atomics.load(s.ready,0)===1&&(!s.job||Atomics.load(s.job,0)!==0))
 if(!slot)return
 const storage=new SharedArrayBuffer(8192+4)
 const signal=new Int32Array(storage,0,1)
 const ticket={}
 slot.job=signal
 try{
  slot.worker.postMessage({code,json,storage})
  tickets.set(ticket,{signal,storage,code,json})
  counters.sent++
  return ticket
 }catch{
  counters.errors++
  slot.job=null
 }
}

export function resultOf(ticket,code,json){
 const task=tickets.get(ticket)
 if(!task)return
 tickets.delete(ticket)
 // Match the actual checked input byte for byte. Another person's memory,
 // even a different ordering of the same keys, is never an acceptable hit.
 if(task.code!==code||task.json!==json){counters.miss++;return}
 const {signal,storage}=task
 // This is only a performance decision. A late or failed helper never
 // changes an in-game timeout or substitutes a different answer.
 if(Atomics.load(signal,0)===0&&Atomics.wait(signal,0,0,18)==='timed-out'){
  counters.late++
  return
 }
 const len=Atomics.load(signal,0)
 if(len<1||len>8192){counters.expired++;return}
 const text=Buffer.from(storage,4,len).toString('utf8')
 try{
  const out=JSON.parse(text)
  counters.used++
  return out
 }catch{counters.errors++}
}
