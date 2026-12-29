import {parentPort,workerData} from 'node:worker_threads'
import {deserialize} from 'node:v8'
import {parallelStudy} from './parallel-study.mjs'

try{
 const {bytes,id,version,hours}=workerData
 parentPort.postMessage({result:parallelStudy(deserialize(bytes),id,version,hours,true)})
}catch(e){parentPort.postMessage({error:e.message})}
