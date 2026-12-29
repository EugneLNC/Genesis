// A resident sees the course of their own undertaking, not a diagnosis.
// Hours of recorded activity can overlap travel. A full pantry at some
// point is different from still having food when the deadline comes.
const tenth=x=>Math.round(x*10)/10
export function beginEffort(a){
 return {home:a.p,origin:[a.food,a.water,a.hp],actions:[],spent:{seen:0,same:0,moved:0,waiting:0,other:'',otherHours:0,
  peak:null,first:null,food:0,water:0,hp:0}}
}
export function observeEffort(w,a,r,now,label){
 const e=r.spent
 if(!e||r.t+e.seen!==w.t)return
 e.seen++
 if(r.home!==a.p)e.moved++
 r.home=a.p
 if(a.lastTransit?.t===w.t&&a.lastTransit.result==='排队')e.waiting++
 if(label===r.act)e.same++
 else if(label){
  let old=r.actions.find(x=>x[0]===label)
  if(!old){old=[label,0];r.actions.push(old)}
  old[1]++
  if(old[1]>e.otherHours){e.other=label;e.otherHours=old[1]}
 }
 if(a.hp>0&&Number.isFinite(now)){
  if(e.peak==null||now>e.peak)e.peak=now
  if(e.first==null&&now>=r.goal)e.first=e.seen
 }
 e.food=tenth(a.food-r.origin[0])
 e.water=tenth(a.water-r.origin[1])
 e.hp=tenth(a.hp-r.origin[2])
}
// The public copy includes no position, identifier, neighbouring person's
// status, blocked target or raw per-hour log. Unknown stays unknown.
export function effort(r){
 const e=r.spent
 return e?{spent:{seen:e.seen,same:e.same,moved:e.moved,waiting:e.waiting,other:e.other,otherHours:e.otherHours,
  peak:e.peak,first:e.first,food:e.food,water:e.water,hp:e.hp}}:{}
}
