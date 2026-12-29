// Reconstruct ONLY acknowledged ordinary game hours. No Game, provider,
// sockets or database here. Every intervention starts a different stream.
import {parentPort,workerData,isMarkedAsUntransferable} from 'node:worker_threads'
import {serialize,deserialize} from 'node:v8'
import {crc32} from 'node:zlib'
import {expandState,compressState} from './archive-codec.mjs'
import {step,frame} from './sim.mjs'
import {prepareRoster} from './roster.mjs'
import {anchorSeries} from './anchor-codec.mjs'
let w,series=anchorSeries()
parentPort.on('message',({first,t,wait,fid,proof})=>{
 try{
  if(first)w=prepareRoster(deserialize(expandState(first)))
  if(!w||w.t+1!==t)throw Error('演化时钟没有接上')
  const start=performance.now()
  step(w,wait)
  if(proof){
   const state=frame(w)
   if(JSON.stringify(state)!==JSON.stringify(deserialize(proof)))throw Error('公开画面或事件未能复现')
   w.pending=[]
   const packed=performance.now()
   const bytes=serialize(w)
   const compressed=compressState(bytes,true)
   const checksum=crc32(bytes)
   let prior,compactError
   try{prior=series(workerData,fid,t,bytes,compressed,checksum)}
   catch(e){series=anchorSeries();compactError=String(e.message).slice(0,160)}
   const transfer=[]
   for(const b of [compressed,prior?.data])if(b&&b.byteOffset===0&&b.byteLength===b.buffer.byteLength&&!isMarkedAsUntransferable(b.buffer))transfer.push(b.buffer)
   parentPort.postMessage({t,fid,checksum,block:compressed,prior,compactError,ms:performance.now()-packed,raw:bytes.length},transfer)
  }else w.pending=[]
 }catch(e){parentPort.postMessage({t,error:e.message})}
})
