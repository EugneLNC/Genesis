import {field48} from './scouting.mjs'
import {hasSky,sky} from './rain.mjs'
import {X,Y,xy,valid,near,dist,tile} from './web/land.js'
// Estimate how much of a neighbouring horizon is new using silhouettes of
// the resident's own recent fields of view. No lookup beyond current sight.
function edgeCount(p,trail,r){
 let n=0
 for(let i=-r;i<=r;i++){
  const x=X(p)+i
  if(x<0||x>255)continue
  const k=r-Math.abs(i)
  for(let j=-k;j<=k;j+=k===0?1:2*k){
   const q=xy(x,Y(p)+j)
   if(valid(q)&&trail.every(t=>dist(t,q)>r))n++
  }
 }
 return n
}
// A straight stretch and the side tracks an observer can actually see.
// Never examine a cell across the map edge or beyond the resident's radius.
// Mountains stop that stretch. A cul-de-sac is not a promise of food.
export function nearPassage(origin,p,radius,open){
 const delta=p-origin
 const r=Math.max(0,Math.min(6,radius|0))
 const cross=Math.abs(delta)===1?256:1
 let ahead=0,sideExits=0
 if(!valid(p)||!valid(origin)||dist(p,origin)!==1)return {ahead,sideExits}
 for(let i=1;i<=r;i++){
  const q=origin+delta*i
  if(!valid(q)||dist(origin,q)!==i||!open(q))break
  ahead++
  if(i===r)break
  for(const j of [q+cross,q-cross])if(valid(j)&&dist(j,origin)===i+1&&open(j))sideExits++
 }
 return {ahead,sideExits}
}
export function exploreView(w,a,view,others){
 if(w.river?.schema>=38||w.terrainTrial>=38){
  const f=a.lastSetback
  view.hour=w.t
  view.failure=f?.life===a.life&&w.t>=f.t&&w.t-f.t<=24?
   {cause:f.cause,action:f.action,hours:f.hours,age:w.t-f.t}:null
 }
 if(hasSky(w)){
  const {sky:weather,lee,wind}=sky(w,a.p)
  Object.assign(view.here,{weather,lee,wind})
  for(const q of view.nearby){
   const v=sky(w,q.p)
   q.weather=v.sky;q.lee=v.lee
  }
 }
 const trail=(a.trail||[]).slice(0,6)
 view.hurt=!!(a.vital?.t>=w.t-1&&a.hp<a.vital.hp||a.blows?.some(e=>w.t-e.t<6)||
  a.exploring?.life===a.life&&a.exploring?.hurtAt>=w.t-6)
 view.trail=trail
 const recent=[a.p,...trail]
 view.laps=recent.length-new Set(recent).size
 if((w.river?.schema||w.terrainTrial)>=80){
  // Personal memory. A handoff into my pack is not a meal. Newborns
  // need two observed samples before any change can be inferred.
  const recent=a.recent
  view.ate=!!recent?.some((r,i)=>i>0&&r[0]>recent[i-1][0]+8)
 }
 if((w.river?.schema||w.terrainTrial)>=65)view.turns=backtracks(recent)
 const prior=field48(w)&&a.policy?.bearing?.steps?.filter(s=>s.t>=w.t-24&&s.life===a.life)
 const span=prior?.length?[...new Set(recent.concat(prior.map(s=>s.p)))]:null
 const r=Math.min(6,Math.max(1,a.sight||4))
 for(const m of view.nearby){
  if((w.river?.schema||w.terrainTrial)>=86||w.river?.practice===86)Object.assign(m,
   nearPassage(a.p,m.p,r,p=>{const t=tile(w,p);return t>=3&&t<7}))
  m.recent=trail.includes(m.p)
  m.fresh=edgeCount(m.p,recent,r)
  if(field48(w))m.unseen=span?edgeCount(m.p,span,r):m.fresh
  // Only visible ways out. Movement prices and crowds can change next hour.
  m.exits=near(m.p).filter(q=>q!==a.p&&dist(a.p,q)<=r&&tile(w,q)>=3&&tile(w,q)<7).length
  m.crowd=others.filter(b=>!b.dead&&b!==a&&b.p===m.p).length
 }
}
// The walk log holds the last six departures, newest first. Waiting is
// absent, so the return A → B → A still counts after a pause on B.
export function backtracks(path){
 let n=0
 for(let i=2;i<path.length;i++)if(path[i]===path[i-2]&&path[i]!==path[i-1])n++
 return n
}
export const explorerPrompt='x.hurt 是刚受伤，x.trail 是最近走过的格号（新到旧，至多6个），x.laps 是含当前位置的重复次数。x.nearby 每个可走相邻格另有 recent(最近到过)、fresh(估计能看到多少新地)、exits(可见的前方出口数)、crowd(眼前人数)。可用 {action:"探路",target:该项.p} 走向特定相邻格。探路只改变第一步，仍付行军成本、等候和遇险。不要写死方向、坐标或编号。默认本能在无粮线索时仍会继续探索。想改变搜寻，须给出不同的可走方向，不能用前往同一地点原地等待。'
