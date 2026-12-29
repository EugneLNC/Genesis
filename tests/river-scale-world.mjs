// A performance fixture, never automatically used in a player-created world.
// 3000 simultaneous settlers get a finite travelling ration and distributed
// village stores. There is no immunity, refill, replacement or accelerated birth.
import {openWorld} from '../core/rivers.mjs'
import {X,Y} from '../core/web/land.js'
export function stressWorld(bare=false){
 const w=openWorld({map:'valley',n:3000,seed:753,offline:true})
 if(bare)return w
 const locals=new Map()
 for(const a of w.people){
  a.bag=2
  const key=Math.floor(X(a.p)/7)+40*Math.floor(Y(a.p)/7)
  if(!locals.has(key))locals.set(key,[])
  locals.get(key).push(a)
 }
 for(const [id,members] of locals){
  const x=(id%40)*7+3,y=Math.floor(id/40)*7+3
  const distance=a=>Math.abs(X(a.p)-x)+Math.abs(Y(a.p)-y)
  const who=members.filter(a=>!w.build[a.p]).sort((a,b)=>distance(a)-distance(b))[0]
  if(!who)continue
  w.build[who.p]={kind:'store',by:who.id,stock:members.length*6,wood:2,stone:1}
  w.items[who.p]=''
  for(const a of members)a.home=who.p
 }
 w.title='三千人粮站压力测试'
 return w
}
