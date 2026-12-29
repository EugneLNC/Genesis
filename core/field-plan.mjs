import {Worker} from 'node:worker_threads'

// Only the game knows a database filename. Neither a proposal, an imported
// save nor a client command can supply an arbitrary worker file reference.
const frames=new WeakMap()
export const cityTrial=w=>w.river?.schema>=59&&w.people.length>=360
const canRead=g=>!!(g.storagePath&&g.storagePath!==':memory:'&&g.fid&&cityTrial(g.w))
const tie=(object,frame)=>{frames.set(object,frame);return object}
const target=g=>({path:g.storagePath,id:g.id,fid:g.fid,t:g.w.t,seed:g.w.seed,gen:g.w.gen,people:g.w.people.length})

// Called inside the commit queue before inference. Copy the decision-maker
// and only the evidence their audit can actually cite. The worker restores
// the complete, immutable city including all of the other inhabitants.
export function freezeTrial(g,a,origin={}){
 const w=g.w
 if(!canRead(g))return structuredClone(w)
 const reviewRuns={}
 for(const key of [origin.failedVersion,origin.previousVersion,origin.lesson?.v]){
  const r=w.reviewRuns?.[key]
  if(key&&r?.person===a.id&&r.life===a.life)reviewRuns[key]=r
 }
 return tie(structuredClone({people:[a],river:{schema:w.river.schema},t:w.t,reviewRuns}),target(g))
}
export function currentTrial(g){
 return canRead(g)?tie({},target(g)):structuredClone(g.w)
}
export function previousTrial(baseline,lesson,fid,course){
 const frame=frames.get(baseline)
 if(!frame)return
 return tie({lesson:{...lesson,fid},course},{path:frame.path,id:frame.id,fid,t:lesson.at,seed:frame.seed})
}
export function retryTrial(g,fid,v){
 if(canRead(g))return tie({},{path:g.storagePath,id:g.id,fid,t:v.at,seed:g.w.seed,person:v.person,life:v.life})
}
export function trialArgs(comparison){
 const now=frames.get(comparison[0]),past=frames.get(comparison[6])
 if(now)comparison[0]=null
 return {comparison,now,past}
}
export function compareAsync(...args){
 const data=trialArgs(args)
 const large=!!data.now||cityTrial(data.comparison[0])
 return new Promise((ok,fail)=>{
  // Keep the worker's discarded branch graphs from filling the host memory.
  // A large historical comparison can own two input worlds at the same time.
  const people=data.now?.people??data.comparison[0]?.people?.length??0
  const maxOldGenerationSizeMb=Math.max(480,Math.min(3200,Math.ceil(people*(data.past ? .30 : .22))))
  const worker=new Worker(new URL('compare.mjs',import.meta.url),{workerData:data,execArgv:[],
   ...(large&&people?{resourceLimits:{maxOldGenerationSizeMb}}:{})})
  const timeout=setTimeout(()=>{worker.terminate();fail(Error('策略对照超时'))},large?420000:120000)
  worker.once('message',m=>{clearTimeout(timeout);m.error?fail(Error(m.error)):ok(m.data)})
  worker.once('error',e=>{clearTimeout(timeout);fail(e)})
  worker.once('exit',()=>{clearTimeout(timeout);fail(Error('策略对照提前结束，原世界不受影响'))})
 })
}
