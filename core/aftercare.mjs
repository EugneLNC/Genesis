// Keep a bounded account of what ACTUALLY followed a failed hungry search.
// This is separate from any speculative continuation of a historical frame.
// It never triggers a model call, reinstates a policy, or keeps one running.
export function hungryReport(w,a,j,row){
 if(w.river?.schema<50||!w.river||a.dead||a.hp<=0||row.used<1||row.end-row.begin!==12||
    !row.facts.hungry||row.facts.ate||j.person!==a.id||j.life!==a.life||!j.version)return
 // Omit other people's names, absolute places, and material in their bags.
 const y={begin:row.begin,from:w.t,through:w.t,stop:row.begin+48,food:a.food,hp:a.hp,
  low:0,danger:0,hurt:0,effort:0}
 if(w.river.schema>=80&&j.writer)y.seen=[]
 j.follow=y
 const q=a.aftermath??=[]
 if(q.length>=3)q.shift()
 q.push({v:j.version,life:a.life,from:w.t})
}

export function followMeal(w,a){
 const q=a.aftermath
 if(!q)return
 let next=0
 for(const token of q){
  const j=w.reviewRuns?.[token.v]?.evaluator
  const y=j?.follow
  if(!y||a.life!==token.life||a.id!==j.person||a.life!==j.life||y.from!==token.from||y.done)continue
  if(w.t===y.through){q[next++]=token;continue}
  if(w.t!==y.through+1){
   y.done='追踪中断'
   continue
  }
  y.through=w.t
  if(y.seen)y.seen.push([a.p,a.act,Math.round(a.hp),Math.round(a.food),Math.round(a.water)])
  if(a.hp<=0||a.dead)y.done='途中离世'
  else{
   if(!y.meal&&a.food>y.food+8)y.meal={at:w.t,act:a.act}
   if(a.food<22)y.low++
   if(a.food<22||a.water<22||a.hp<40)y.danger++
   if(a.act==='跋涉')y.effort++
  }
  y.hurt+=Math.max(0,Math.round(y.hp)-Math.max(0,Math.round(a.hp)))
  y.food=a.food;y.hp=a.hp
  if(!y.done&&w.t>=y.stop)y.done='看满两天'
  if(!y.done)q[next++]=token
 }
 q.length=next
 if(!next)delete a.aftermath
}

// This observation belongs to one person and one observation window.
// Code selection receives no address or memory from the later world.
export function sequel(j){
 const y=j?.follow
 if(!y)return
 return {begin:y.begin,elapsed:y.through-y.from,low:y.low,danger:y.danger,hurt:y.hurt,
  meal:y.meal?y.meal.at-y.begin:null,how:y.meal?.act,done:y.done}
}
