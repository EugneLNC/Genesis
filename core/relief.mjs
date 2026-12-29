// What did I do the last time I could not find a meal? No world stock list
// is available to this planner. A receipt records a place, never current stock.
import {dist} from './web/land.js'
import {relation,bond} from './social.mjs'
import {crossCheck} from './inquiry.mjs'
import {log} from './rules.mjs'
import {countTrip} from './grain-signs.mjs'

function closeCase(a,r,w,result){
 const x=r.trip
 if(!x)return
 const t=w.t
 if(x.gate!=null)countTrip(w,x,result)
 const row={...x,end:t,result}
 r.recent.unshift(row)
 if(r.recent.length>6)r.recent.pop()
 if(result==='扑空'||result==='受阻'){
  r.misses++
  r.avoid=[{p:x.p,t},...r.avoid.filter(s=>s.p!==x.p)].slice(0,4)
 }
 r.trip=null
}

export function markMeal(w,a,p,stock){
 if(!(w.river?.schema>=4)||w.fixedRoutines)return
 const rows=a.receipts??=[]
 const index=rows.findIndex(r=>r.p===p)
 if(index>=0)rows.splice(index,1)
 // The next party may have taken the last sack by the time we return.
 rows.unshift({p,t:w.t,n:stock})
 if(rows.length>4)rows.pop()
 const r=a.relief
 if(!r?.trip)return
 if(w.river.schema>=7&&w.t-r.trip.t>48){closeCase(a,r,w,'受阻');return}
 if(r.trip.p!==p){closeCase(a,r,w,'途中另寻');return}
 const x=r.trip
 r.success++
 if(x.by){
  const who=w.people[x.by-1]
  if(who&&!who.dead&&who.life===x.byLife)bond(w,a,who,3,7,-2,'问来的粮仓救了急')
  r.guided++
 }
 if(r.success===1||x.by&&r.guided===1)
  log(w,a.name+(x.by?'问路后在':'折返')+'粮仓领到了口粮',a.id,'supply',p)
 closeCase(a,r,w,'领到粮')
}

const blocked=(w,a,r,p)=>a.failedSupply?.p===p&&a.failedSupply.until>w.t||
  r.avoid.some(z=>z.p===p&&w.t-z.t<36)
function usable(w,a,r,m){
 if(!m.stock||m.building!=='store'||w.t-m.t>66||blocked(w,a,r,m.p))return false
 // Never replace a more recent personal observation with an older claim.
 const seen=a.memory.find(z=>z.p===m.p&&z.k==='house')
 return !seen||m.t>seen.t
}
function ask(w,a,others,r,remember){
 const peers=[]
 for(const b of others){
  if(b.kind!=='human'||b.dead||b===a||dist(b.p,a.p)>2)continue
  const us=relation(a,b),them=relation(b,a)
  if(us.hate>=40||them.hate>=40||them.trust<30||us.trust<(a.trait==='谨慎'?44:30)||a.study?.bad?.includes(b.id))continue
  const point=us.trust+them.friend*.3+Number(us.family)*12
  peers.push({b,point})
 }
 peers.sort((x,y)=>y.point-x.point||x.b.id-y.b.id)
 let choice,score=-Infinity
 for(const {b,point} of peers.slice(0,4)){
  for(const m of b.memory){
   if(m.k!=='house'||m.source||!usable(w,a,r,m))continue
   const d=dist(a.p,m.p)
   if(d<=a.sight||d>36)continue
   const q=point*.16+Math.min(14,m.stock)-d*1.6-(w.t-m.t)*.6
   if(q>score){score=q;choice={m,b}}
  }
 }
 if(!choice)return
 const {m,b}=choice
 r.questions++
 remember(w,a,m.p,'house',b.id,m)
 const h=a.memory.find(z=>z.p===m.p&&z.k==='house'&&z.source===b.id)
 if(!h||h.until<w.t)return
 if(h.how===2){
  for(const peer of peers.slice(0,4))if(peer.b!==b&&a.study?.ask)crossCheck(w,a,peer.b)
 }
 const evidence={p:h.p,by:b.id,byLife:b.life,t:w.t,seen:m.t,n:h.stock,witness:h.witness||0}
 r.lastQuestion={...evidence,how:h.how}
 if(h.how&&!h.witness&&a.food>=12)return
 return evidence
}
function recall(w,a,r){
 let best,score=-Infinity
 for(const m of a.receipts||[]){
  const d=dist(a.p,m.p)
  if(!m.n||w.t-m.t>288||d<=a.sight||d>36||blocked(w,a,r,m.p))continue
  if(a.memory.some(v=>v.k==='house'&&v.p===m.p&&v.t>=m.t&&!v.stock))continue
  const q=Math.min(m.n,16)-d*1.5-(w.t-m.t)*.16
  if(q>score){score=q;best={p:m.p,by:0,t:w.t,seen:m.t,n:m.n}}
 }
 return best
}

// Called only when an ordinary search failed. Losing sight of a depot is
// different from learning it is empty. An exhausted lead is not tried forever.
export function seekRelief(w,a,others,remember){
 if(!(w.river?.schema>=4)||w.fixedRoutines||a.kind!=='human'||a.bag>0||a.food>=36)return
 const r=a.relief??={first:w.t,missing:0,questions:0,success:0,guided:0,misses:0,recent:[],avoid:[]}
 if(r.last!==w.t){r.missing++;r.last=w.t}
 if(r.missing<2&&a.food>=24)return
 let x=r.trip
 if(x){
  if(w.t-x.t>48||blocked(w,a,r,x.p))closeCase(a,r,w,'受阻')
  else if(dist(x.p,a.p)<=a.sight&&!a.memory.some(v=>v.p===x.p&&v.k==='house'&&v.stock&&v.t===w.t))
   closeCase(a,r,w,'扑空')
  x=r.trip
 }
 if(!x){
  const home=recall(w,a,r)
  if((!home||dist(home.p,a.p)>10)&&(!r.asked||w.t-r.asked>=3)){
   r.asked=w.t
   x=ask(w,a,others,r,remember)
  }
  x??=home
  if(!x)return
  x.from=a.p;x.food=Math.floor(a.food)
  r.trip=x
 }
 return {p:x.p,store:true,why:x.by?'四周没找到吃的，按'+w.people[x.by-1].name+'说的位置去找粮仓':'断粮后想起上次领粮的地方，折回去看看'}
}

export function noticeDepot(w,a,p,n){
 const r=a.relief
 if(r?.trip?.p===p&&!n)closeCase(a,r,w,'扑空')
}

// Record a detour made unnecessary by an actual meal, even if the next
// ordinary plan never enters the emergency search branch.
export function reviewTrip(w,a){
 const r=a.relief
 if(!r?.trip||w.fixedRoutines||!(w.river?.schema>=7))return
 if(a.food>=36)closeCase(a,r,w,'途中另寻')
 else if(w.t-r.trip.t>48)closeCase(a,r,w,'受阻')
}
