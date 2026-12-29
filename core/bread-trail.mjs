// Only record transactions while the observer is following a small group.
// Deliberately outside the state and the NPC inputs. A location/action label
// alone cannot tell us whether the villager actually found something to eat.
const watching=new WeakMap()
export function startTrail(w,t,lives,rain,hours=24){
 const seeds=new Set(rain?.filter(p=>w.items[p]==='bean'))
 const active={t,hours,seeds,people:new Map(lives.map(r=>[r.who,r]))}
 watching.set(w,active)
 const done=()=>{if(watching.get(w)===active)watching.delete(w)}
 done.seeds=()=>[...seeds]
 done.rebind=next=>{
  if(next===w||watching.get(w)!==active)return
  done()
  w=next
  for(const q of seeds)if(w.items[q]!=='bean')seeds.delete(q)
  watching.set(w,active)
 }
 return done
}
// Count actual replenishment, never the passive +1/hour without thirst.
export function sip(w,a){
 const watch=watching.get(w)
 if(!watch)return
 const row=watch.people.get(a.id),hour=w.t-watch.t
 if(row?.alive&&row.life===a.life&&hour>=0&&hour<=watch.hours)row.drink??=hour
}
export function bite(w,a,what,p=a.p,by){
 const watch=watching.get(w)
 if(!watch)return
 const hour=w.t-watch.t
 if(hour<0||hour>watch.hours){watching.delete(w);return}
 // Once harvested even by somebody else, a regrown plant can no longer
 // be unambiguously attributed to the original shower.
 if((what==='野果'||what==='采下野果')&&watch.seeds.delete(p)){
  what=what==='野果'?'雨后新生的野果':'采下雨后新生的野果'
 }
 const row=watch.people.get(a.id)
 if(row?.alive&&row.life===a.life&&row.meals.length<64){
  const record={hour,p,what}
  if(by){record.by=by.name;record.id=by.id}
  row.meals.push(record)
  if(!what.startsWith('采下')&&!what.startsWith('收起'))row.ate??=hour
 }
}
