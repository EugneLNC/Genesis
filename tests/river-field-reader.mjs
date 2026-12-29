import {parentPort} from 'node:worker_threads'
import {crc32} from 'node:zlib'
import {readField} from '../core/field-source.mjs'

parentPort.on('message',pin=>{
 parentPort.postMessage({started:true})
 try{
  const w=readField(pin)
  parentPort.postMessage({t:w.t,crc:crc32(Buffer.from(JSON.stringify(w))),note:w.privateNote})
 }catch(e){parentPort.postMessage({error:e.message})}
})
parentPort.postMessage({ready:true})
