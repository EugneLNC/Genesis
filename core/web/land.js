export const N=256, X=p=>p&255,Y=p=>p>>8,xy=(x,y)=>x+N*y
export function hash(s,x,y=0){
 let n=Math.imul(s|0,1597334677)^Math.imul(x|0,3812015801)^Math.imul(y|0,2798796415)
 n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b)
 return ((n^n>>>16)>>>0)/4294967296
}
export const valid=p=>Number.isInteger(p)&&p>=0&&p<65536
export const dist=(p,q)=>Math.abs(X(p)-X(q))+Math.abs(Y(p)-Y(q))
export function near(p){
 if(valid(p)&&p>=256&&p<65280&&(p&255)!==0&&(p&255)!==255)return [p-256,p+1,p+256,p-1]
 return [p-256,p+1,p+256,p-1].filter(q=>valid(q)&&dist(p,q)===1)
}
export const seasons=['春','夏','秋','冬'],season=t=>seasons[Math.floor(t/168)%4]
export const terrains=['深海','浅海','滨水','沙岸','草甸','林地','高地','山峰']
export function noise(s,x,y,step){
 x/=step;y/=step
 let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
 a*=a*(3-2*a);b*=b*(3-2*b)
 return (hash(s,i,j)*(1-a)+hash(s,i+1,j)*a)*(1-b)+(hash(s,i,j+1)*(1-a)+hash(s,i+1,j+1)*a)*b
}
const cache=new Map()
let lastSeed,lastMode,lastTerrain
export function land(seed,mode){
 if(seed===lastSeed&&mode===lastMode&&lastTerrain)return lastTerrain
 lastSeed=seed;lastMode=mode
 let key=seed+mode
 if(cache.has(key))return lastTerrain=cache.get(key)
 let tiles=new Uint8Array(65536)
 if(mode==='origin')tiles.fill(4)
 else for(let p=0;p<tiles.length;p++){
  let x=X(p),y=Y(p),u=x-128,v=y-128
  const n=(i,s)=>noise(seed+i,x,y,s)-.5
  let h=1-Math.hypot(u,v)/110+n(1,32)*.82+n(2,13)*.32+n(3,5)*.13+n(4,2)*.06
  let river=Math.abs(u-11-8*Math.sin(v/13)-4*Math.sin(v/6)-n(5,9)*5)
  let lake=Math.hypot((u+25)/1.5,v-11)-8+n(7,9)*6+n(8,3)*2
  h=Math.min(h,(river-2-.9*Math.cos(v/7))*.065,lake*.06,(Math.min(x,y,255-x,255-y)-3)/9)
  const hills=n(10,20)*.74+n(6,6)*.29+Math.min(.25,Math.hypot(u,v)/115)
  tiles[p]=h<-.125?0:h<-.05?1:h<0?2:h<.05?3:hills>.465?7:hills>.355?6:n(11,12)+n(12,4)*.38>.14?5:4
 }
 if(mode!=='origin')for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++)tiles[xy(128+x,128+y)]=4
 if(cache.size>=6)cache.delete(cache.keys().next().value)
 cache.set(key,tiles);return lastTerrain=tiles
}
export function baseItem(seed,mode,p,t){
 if(t<4||t>6)return ''
 const r=hash(seed+44,p)
 if(mode==='origin')return r<.045?'bean':''
 if(t===6)return r<.2?'rock':r<.25?'tree':''
 if(t===5&&r<.48||t===4&&r<.045)return 'tree'
 if(r>.928)return 'bean'
 if(r>.90)return 'rock'
 return ''
}
// One bit per cell keeps even continent-sized impacts small in saves and replays.
const masks=new WeakMap()
export function craterMask(w){
 let mask=masks.get(w)
 if(!mask){mask=w.scars?Buffer.from(w.scars,'base64'):Buffer.alloc(8192);masks.set(w,mask)}
 return mask
}
const crater=(w,p)=>w.scars&&(craterMask(w)[p>>3]&(1<<(p&7)))
export function tile(w,p){return w.tiles[p]??(crater(w,p)?6:land(w.seed,w.mode)[p])}
export function item(w,p,terrain){
 if(w.used[p])return ''
 if(w.items[p]!=null)return w.items[p]==='~grain'?'bean':w.items[p]
 const k=crater(w,p)?'':baseItem(w.seed,w.mode,p,terrain??tile(w,p))
 return k==='bean'&&w.civic&&hash(w.seed+87,p)>w.civic.fruit?'':k
}
export const names={bean:'豆子',rock:'石料',tree:'树木',fire:'营火',store:'粮仓',home:'草屋',work:'工地',wolf:'野狼',deer:'鹿',human:'人类',sprout:'芽灵'}
export const shortTime=t=>'第 '+(1+Math.floor(t/24))+' 天 '+String(t%24).padStart(2,'0')+':00'
