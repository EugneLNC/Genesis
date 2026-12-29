// Historical learner observations. Only use distances and local terrain to
// predict how much of a future field of view would be new. Food on those
// tiles is unknown at departure. No invisible tile is read.
import {near,valid,dist} from '../core/web/land.js'
import {ground,walkCost} from '../core/atlas.mjs'
const main=a=>a.kind==='human'&&!a.dead&&a.food<36&&!a.bag&&!a.policy&&!a.duty&&!a.guide&&!a.project&&!a.load&&
 !a.exchange&&!a.construction&&!a.boatJob&&!a.supplyTrip
export function eligible(w,z){
 const a=z.a
 if(z.action!=='探索'||z.policyChoice||z.guided||z.emergency||z.foe||z.e?.action||z.farmJob||z.sleeping||z.research||
    a.scared>=w.t||a.avoidUntil>=w.t||a.water<33||!main(a))return false
 return !a.memory.some(m=>m.k==='bean'||m.k==='house'&&m.stock>0||
  (m.k==='farm'&&m.t===w.t&&!m.source&&dist(a.p,m.p)<=(a.sight||4)&&w.build[m.p]?.stock>0))
}
const shapes=[4,5,6].map(n=>{
 const offsets=[]
 for(let x=-n;x<=n;x++)for(let y=Math.abs(x)-n;y<=n-Math.abs(x);y++)offsets.push(x+y*256)
 return offsets
})
function border(w,p,s,a){
 const k=ground(w,p)
 if(!(k.sight>=4)||!(k.march>0))return null
 let fresh=0
 const r=k.sight
 search:for(const d of shapes[r-4]){
  const q=p+d
  if(!valid(q)||dist(q,p)>r)continue
  for(let i=s.views.length-1;i>=0;i--){
   const u=s.views[i]
   if(dist(q,u.p)<=u.r)continue search
  }
  fresh++
 }
 const effort=walkCost(w,p),lag=(a.effort||0)+Math.round((effort-1)*100)>=100
 return {p,r,fresh,lag,score:fresh/(1+Number(lag)),old:s.views.some(q=>q.p===p)}
}
export function look(w,z,s){
 const {a}=z
 const p=a.p,t=w.t
 s.views=(s.views||[]).filter(u=>t-u.t<=18)
 s.views.push({t,p,r:a.sight||4})
 const stretch=s.stretch=s.last===t-1?s.stretch+1:1
 s.last=t
 if(a.restUntil>=t)return {t,p,rest:true,stretch}
 const routes=near(p).map(q=>border(w,q,s,a)).filter(Boolean)
 const old=routes.find(q=>z.target===q.p)
 const rank=routes.filter(r=>!r.old).sort((x,y)=>y.score-x.score)
 const top=rank[0],unique=!!top&&(!rank[1]||top.score>rank[1].score)
 const possible=old&&top&&top.score>old.score&&top.fresh>old.fresh
 const better=!!(possible&&unique&&(!top.lag||old.lag))
 return {t,p,target:z.target,old,top,possible:!!possible,unique,better,stretch,food:a.food,hp:a.hp,exits:routes.length,
  x:old?{blind:!old.fresh,narrow:old.fresh<(2*old.r+1)/2,rough:old.lag,known:old.old,lower:old.r<a.sight}:null}
}
export function movement(s,w,z,caseInfo){
 const f=look(w,z,s)
 caseInfo.push(f)
 return f
}
