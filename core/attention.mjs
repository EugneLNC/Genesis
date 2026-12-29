// Compare candidates without putting one person's story into another's prompt.
// A fatal incident is still a valid lesson, but its 200-point death bonus only
// ranks it against other post-mortems, never against a chance to escape.
import {nextReview} from './automation.mjs'
import {studyOptions,routeTask} from './reflection.mjs'

const laneOf=job=>job.role==='退路'?'退路':job.id?'学艺':'协作'
const priority=(tier,shock,age)=>tier+Math.min(46,Math.max(0,shock||0)*.56)+Math.min(24,Math.max(0,age)*.31)

export function chooseReview(w,lastTribe=0,history=[]){
 const lanes=new Map()
 const add=(lane,c,score)=>{
  const prev=lanes.get(lane)
  if(!prev||score>prev.score)lanes.set(lane,{c,lane,score})
 }
 const legs=nextReview(w,lastTribe,(a,r)=>r.cause==='渡口断供'&&!a.dead&&a.fordReports)
 if(legs){
  const job=routeTask(w,legs)
  if(job)add('渡口',{op:'reflect',job,id:job.id,reason:job.role},130)
 }
 for(const dead of [false,true]){
  const task=nextReview(w,lastTribe,(a,r)=>!!a.dead===dead&&(dead||r.cause!=='渡口断供'||!a.fordReports))
  if(!task)continue
  const victim=w.people[task.id-1]
  const impact=w.requests.find(e=>e.key===task.incidentKey)?.impact
  const urgent=victim.hp<38||Math.min(victim.food,victim.water)<13
  add(dead?'身后':'生计',task,priority(dead?23:urgent?55:37,dead?impact-200:impact,w.t-task.queuedAt))
 }
 for(const job of studyOptions(w)){
  const subject=job.id&&w.people[job.id-1]
  let urgency=job.role==='配粮'&&job.impact>=62?70:job.id?48:55
  if(job.role==='退路'){
   if(subject.food>=36||subject.bag||subject.refuge?.attempts.at(-1)?.end!=null)continue
   urgency=subject.food<=18?86:65
  }
  add(laneOf(job),{op:'reflect',job,id:job.id,reason:job.role},priority(urgency,job.impact,w.t-job.t))
 }
 // Only use the last few requests *in this world*. Give waiting lanes a turn,
 // even if dozens of similar emergencies have filled the same lane.
 const recent=history.slice(-6).reverse()
 const options=[]
 for(const {lane,c,score} of lanes.values()){
  const index=recent.indexOf(lane)
  const served=index<0?0:Math.max(0,58-index*16)+recent.filter(k=>k===lane).length*9
  const credit=index<0?Math.min(6,recent.length)*8:0
  options.push({c,lane,rank:score+credit-served})
 }
 const winner=options.sort((a,b)=>b.rank-a.rank)[0]
 return winner?{...winner.c,lane:winner.lane}:undefined
}
export function recentLanes(game){
 const list=[],entries=game.budget.entries
 for(let i=entries.length-1;i>=0&&list.length<6;i--){
  const e=entries[i]
  if(e.auto&&e.world===game.id&&e.trigger?.lane&&e.trigger.at<=game.w.t)list.unshift(e.trigger.lane)
 }
 return list
}
