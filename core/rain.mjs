import {X,Y,hash,tile,noise,season} from './web/land.js'

// The rain band crosses a different part of the river each day. The player
// may inspect it, but villagers only ever read their own immediate sky.
// Contrast maps keep their topology, starting population and mineral deposits.
export const rains={steady:'平年',wind:'风雨年',lean:'薄收年'}
export const hasSky=w=>w.river?.schema>=40&&!!w.river.rain
export function beginRains(w,mode){
 if(!Object.hasOwn(rains,mode))throw Error('请选择平年、风雨年或薄收年')
 if(mode==='steady')return
 const lean=mode==='lean'
 w.title+=' · '+rains[mode]
 w.river.rain={mode,cut:0,soaked:0,saved:0,bonus:0,ripened:0,fields:0,loss:0,wet:0,lee:0,late:0}
 // Only initial wild patches are thinned. A player's planted fruit or a
 // newly introduced custom species is never removed by this filter.
 if(lean){
  w.civic.fruit=Math.min(w.civic.fruit??1,.45)
  w.civic.regrow=Math.max(w.civic.regrow||0,110)
  for(const p of Object.keys(w.items))if(w.items[p]==='bean'&&hash(w.seed+87,+p)>.45)w.items[p]=''
 }
}
const gusts=new WeakMap()
function front(w){
 const day=Math.floor(w.t/24)
 const old=gusts.get(w)
 if(old&&old.day===day&&old.seed===w.seed)return old
 const winter=season(w.t)==='冬'
 const east=hash(w.seed+1983,Math.floor(day/3))<.52
 const dir=east?1:-1
 const seed=w.seed+4810+Math.floor(day/5)*37
 const bias=(hash(seed+753,day>>1)-.5)*.32
 const value={day,seed:w.seed,dir,winter,key:seed,bias,wind:east?'西风':'东风'}
 gusts.set(w,value)
 return value
}

// Terrain on the windward path is consulted at the time the rain falls.
// A new lake or a breached ridge immediately changes the next weather check.
export function sky(w,p){
 if(!hasSky(w))return
 const f=front(w),x=X(p),y=Y(p)
 let lee=0,fetch=0
 for(let i=1;i<=7;i++){
  const sx=x-i*f.dir
  if(sx<0||sx>255)break
  const k=tile(w,p-i*f.dir)
  if(k===7||k===6)lee=Math.max(lee,(k===7?.32:.18)*(1-i/12))
  else if(k<3)fetch=Math.min(.15,fetch+.055)
 }
 const air=noise(f.key,x-5*f.dir*(f.day%5),y,10)+f.bias
 const summer=season(w.t)==='夏'
 const deficit=w.river.rain.mode==='lean'?.135:0
 const threshold=air+fetch-lee-deficit-(summer?.035:0)
 const frost=f.winter
 const rain=!frost&&threshold>=.58
 const dry=!frost&&threshold<.30
 const downpour=rain&&threshold>=.79
 return {rain,dry,downpour,lee:lee>.075,shore:fetch>0,wind:f.wind,
  sky:frost?'冬歇':downpour?'暴雨':rain?'有雨':dry?'干风':'晴间云'}
}

export function wildRegrowth(w,p,normal){
 if(!hasSky(w))return normal
 const v=sky(w,p)
 // Regrowth delay is committed once, when the berry is taken. The clock
 // cannot jump backwards when another observer looks at the same square.
 return Math.max(16,normal+(v.dry?30:v.rain?-12:0))
}

// Accumulate exposure over the growing season. A cloudburst on harvest day
// alone cannot destroy a wheat crop and a last minute shower cannot save it.
export function observePlot(w,b,soil,day,supplied){
 const g=b.growing
 const books=w.river.rain
 if(!g)return
 const x=g.weather??={hours:0,dry:0,water:0,rain:0,flood:0,lee:0}
 x.hours++
 if(day.lee)x.lee++
 if(day.rain)x.rain++
 if(day.dry){
  if(supplied||b.moisture>=48||b.mulch&&b.moisture>0){x.water++;books.saved++}
  else if(b.moisture<24){x.dry++;books.cut++}
 }
 if((soil===8||soil===9)&&day.downpour){x.flood++;books.soaked++}
}
export function weatherDelta(x,crop){
 if(!x)return 0
 const beans=crop==='bean'
 const short=x.dry>=(beans?24:14)?1+Number(!beans&&x.dry>=36):0
 const excess=x.flood>=(beans?13:24)?1+Number(beans&&x.flood>=28):0
 const good=x.rain>=18&&!short&&!excess&&x.rain<=x.hours*.84
 return Number(good)-short-excess
}
export function weatherHarvest(w,b){
 const g=b.growing,base=b.stock,r=w.river.rain
 if(!g?.weather)return
 const x=g.weather
 const n=Math.max(1,base+weatherDelta(x,b.crop))
 const delta=n-base
 b.stock=n
 Object.assign(b.last,{n,delta,weather:{...x},firstSky:g.sky||'未记'})
 r.fields++
 r.ripened+=n
 r.loss+=Math.max(0,-delta)
 r.bonus+=Math.max(0,delta)
 if(x.lee)r.lee++
 if(x.flood)r.wet++
 if(x.dry)r.late++
}
export function weatherPublic(w,p,soil){
 if(!hasSky(w))return
 const day=sky(w,p)
 const read=w.build[p]?.growing?.weather
 return {...day,mode:rains[w.river.rain.mode],delta:read?weatherDelta(read,w.build[p].crop):0,
  exposure:read?{...read}:undefined,risk:soil===8||soil===9,whole:{...w.river.rain}}
}
