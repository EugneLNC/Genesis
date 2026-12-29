// Internal requests only. There is no model, database connection, resident
// state or game command channel in this worker. Use the same fresh sandbox
// and output limits as a synchronous decision.
import {workerData,parentPort} from 'node:worker_threads'
import {think} from './agency-vm.mjs'
parentPort.on('message',({code,json,storage})=>{
 let count=-1
 const signal=new Int32Array(storage,0,1)
 try{
  const value=think(code,JSON.parse(json))
  const text=JSON.stringify(value)
  const length=Buffer.byteLength(text)
  if(length&&length<=8192){
   Buffer.from(storage,4).write(text,0,length,'utf8')
   count=length
  }
 }catch{
  // No exception details cross the channel. The owner will handle the
  // original call with its normal diagnostics and fallback.
 }
 Atomics.store(signal,0,count)
 Atomics.notify(signal,0,1)
})
Atomics.store(workerData.ready,0,1)
