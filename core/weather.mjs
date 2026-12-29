import {X,Y} from './web/land.js'

export const distance=(a,b)=>Math.hypot(X(a)-X(b),Y(a)-Y(b))
export function climate(w,p){
 return w.powers?.findLast(v=>v.op==='climate'&&(v.all||distance(p,v.p)<=v.radius))
}
export function exposure(w,a,e){
 const v=climate(w,a.p)
 if(!v)return e
 const sp=w.species?.[a.kind]
 const cold=Math.max(0,-v.temp-(sp?.cold||0)),heat=Math.max(0,v.temp-35-(sp?.heat||0))
 if(heat)e.thirst=Math.max(e.thirst||0,Math.ceil(heat/9))
 if(!v.protect){
  if(cold)e.cold=Math.max(e.cold||0,Math.ceil(cold/10))
  if(heat)e.heat=Math.ceil(heat/8)
 }
 return e
}
