// Residents can question a suggested turn. Their search diary contains
// only positions at which they have already been, never unexplored cells.
import {dist} from './web/land.js'

export const field48=w=>w.river?.schema>=48||w.terrainTrial>=48

// With no supplies in sight or in the traveller's memory, a new detour
// must buy some visibility. The traveller may refuse the suggestion,
// leaving routes, actual movement, cost and credit to the normal planner.
export function considerTurn(w,a,ctx,place){
 if(!field48(w)||a.kind!=='human'||a.food>=36||a.bag||ctx.sites.some(m=>m.actions.some(k=>k==='取粮'||k==='觅食')))return
 const q=ctx.nearby.find(x=>x.p===place)
 if(!q||q.unseen==null)return
 const b=a.policy.bearing??={doubts:0,probes:0,steps:[]}
 const other=ctx.nearby.filter(x=>x!==q&&x.exits>0&&!x.recent).sort((l,r)=>r.unseen*l.march-l.unseen*r.march)[0]
 const costly=other&&other.unseen>0&&q.unseen*other.march*2<other.unseen*q.march
 const trace=(b.steps||[]).filter(s=>s.t>=w.t-24&&s.life===a.life)
 const circle=trace.some(s=>s.p===place)
 if(!other||!other.unseen||!circle&&!costly)return
 const reason=circle?'先前刚在那一带找过，还是按自己的路走':'绕过去看不到多少新地方，先按自己的路走'
 b.at=w.t;b.doubts++
 b.last={from:a.p,place,unseen:q.unseen,other:other.p,more:other.unseen,circle,reason}
 return {declined:reason}
}

export function noteScout(w,a,start){
 if(!field48(w)||a.kind!=='human'||!a.policy||dist(a.p,start)!==1)return
 const b=a.policy.bearing
 if(!b)return
 b.probes++
 b.steps=b.steps.filter(s=>s.t>=w.t-24&&s.life===a.life)
 b.steps.push({t:w.t,p:start,life:a.life})
}
