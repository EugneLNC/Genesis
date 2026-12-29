import {workerData,parentPort} from 'node:worker_threads'
import {deserialize} from 'node:v8'
import {compareMeeting} from './meeting-study.mjs'
import {chooseAgain} from './choice-study.mjs'
import {letterForks} from './letter-study.mjs'
import {future} from './omen-study.mjs'
import {trial} from './learning-study.mjs'
// This worker has no model configuration, clients, storage or simulation
// timers. Re-evaluating a past decision can never spend a player's budget.
try{
 const w=deserialize(workerData.bytes)
 const update=(elapsed,rows)=>parentPort.postMessage({elapsed,rows})
 const result=workerData.decision?(workerData.decision.meeting?compareMeeting:chooseAgain)(w,workerData.decision,update,workerData.hours):workerData.omen?future(w,workerData.omen):workerData.mail?letterForks(w,workerData.mail.v,workerData.hours,update):trial(w,workerData.hours,update)
 parentPort.postMessage({result})
}catch{parentPort.postMessage({error:'对照中有一条历史未能继续，原世界保持不变。'})}
