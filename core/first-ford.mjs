// An offline opening. Arrange only the river, one hungry traveller and a
// visible fruit. No destinations, orders, unlocked skills or scripted walks.
import {openWorld} from './rivers.mjs'
import {beginAlmanac} from './almanac.mjs'
import {add} from './world.mjs'
import {hash,xy} from './web/land.js'
export function firstFord(seed=750){
 const w=openWorld({map:'empty',offline:true,agency:true,seed})
 const p=xy(128,128)
 w.title='河对岸的野果'
 w.focus=p
 const r=w.river
 for(let dy=-17;dy<=17;dy++)for(let dx=-23;dx<=23;dx++){
  const q=p+dx+dy*256
  const coord=dx+(dy>4?Math.min(4,Math.floor((dy-2)/3)):dy< -2?-Math.min(4,Math.floor((-dy)/3)):0)
  const land=Math.abs(coord)
  const near=Math.abs(dy)<=2&&Math.abs(dx)<7
  const noise=hash(seed+49,q)
  const forest=hash(seed+45,(dx+27>>2)*22+(dy+18>>2))<.4
  r.soil[q]=10
  w.tiles[q]=land<2?(land?2:1):land===2&&!near?3:forest&&!near&&land>3?5:4
  w.items[q]=near||land<3?'':noise<(forest?.4:.12)?'tree':noise>.942?'rock':''
  if(land>3&&Math.abs(dy)>7&&hash(seed+902,q)>.96)w.items[q]='bean'
 }
 const a=add(w,'human',p-2)
 a.food=23;a.water=95;a.sight=5;a.bag=0
 w.items[p+2]='bean'
 beginAlmanac(w)
 return w
}
