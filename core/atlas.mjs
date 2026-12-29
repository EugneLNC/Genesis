// Static watershed, dynamic land use. Terrain is never cached from a mutable save.
// Columns: seasonal harvest adjustment, resource work, walking cost, cover, sight.
import {irrigation} from './canals.mjs'
import {noise,hash,land,tile,item,valid,X,Y,xy,near,dist,season} from './web/land.js'

const row=(name,grain,labor,march,guard,sight,note)=>({name,grain,labor,march,guard,sight,note})
export const relief=[
 row('远洋',0,0,0,0,0,'深水隔绝陆路'),
 row('河道',0,0,0,0,0,'可架设渡船，严寒时会封冻'),
 row('浅滩',0,0,0,0,0,'毗邻田地可引水，也适合架桥'),
 row('沙洲',0,0,1.15,0,5,'河岸通道，不能直接耕作'),
 row('草甸',1,1,1,0,5,'易于耕作和定居'),
 row('密林',0,2,1.55,24,4,'木材多，能掩护守军，林中视线受阻'),
 row('岩丘',-1,2,1.65,35,6,'石材丰富，登高可望远'),
 row('绝峰',0,0,0,0,0,'阻断地面交通'),
 row('冲积沃土',3,1,1.1,0,5,'河水灌溉，春汛时有减产风险'),
 row('芦泽',2,1,2,12,4,'常湿，无需汲水，滞缓步兵'),
 row('旱原',-2,1,1.12,0,5,'夏季耗水快，覆田有益'),
 row('牧草坡',0,1,1,8,5,'草料充足，适合牧养'),
 row('寒松林',-1,2,1.75,28,4,'材质坚实，冬季通行缓慢'),
 row('矿脊',-2,3,1.8,40,6,'敲石省力，适合居高防守'),
 row('木桥',0,0,1,0,5,'同一时刻只能通过有限的人和车'),
 row('冰面',0,0,1.25,0,5,'通道会在解冻时消失'),
 row('摆渡',0,0,1.2,0,5,'船工摆渡，需要维护与传人')
]
const charts=new Map()
function chart(w){
 const key=w.seed+':'+w.mode
 if(charts.has(key))return charts.get(key)
 const grid=new Uint8Array(65536),base=land(w.seed,w.mode)
 for(let p=0;p<65536;p++){
  const x=X(p),y=Y(p),h=noise(w.seed+2765,x,y,13)
  let wet=false
  if(base[p]>=3)for(const d of [-512,-256,-257,-255,-2,-1,1,2,255,256,257,512])if(base[p+d]<3){wet=true;break}
  grid[p]=(wet?1:0)|(h<.31?2:h>.72?4:0)|(noise(w.seed+2103,x,y,8)>.6?8:0)
 }
 if(charts.size>=12)charts.delete(charts.keys().next().value)
 charts.set(key,grid)
 return grid
}
const sheets=new WeakMap()
export function terrain(w,p,k=tile(w,p)){
 const r=w.river
 if(!r)return k
 if(k===3)return w.traffic?.bridges[p]?(r.ferries[p]?16:14):r.ice[p]!=null?15:3
 if(k<4||k===7)return k
 // Explicit floodplain and test plots do not need a full world survey.
 if(k===4&&r.soil[p])return r.soil[p]
 let c=sheets.get(w)
 if(!c){c=chart(w);sheets.set(w,c)}
 const v=c[p]
 if(k===6)return v&8?13:6
 if(k===5)return Y(p)<102||v&2?12:5
 if(v&1)return v&4?9:8
 return v&2?10:v&4?11:4
}
export const ground=(w,p)=>relief[terrain(w,p)]
export function survey(w,p,detail=true){
 if(!valid(p))throw Error('地块越界')
 const index=terrain(w,p),t=relief[index],k=tile(w,p)
 const b=w.build[p],f=season(w.t),agri=k>=4&&k<=6
 const road=w.river.roads[p]||0
 const plot=agri?plotReport(w,p):null
 return {index,...t,p,road,walk:walkCost(w,p),food:plot?.wheat||0,plot,
  wet:index===8||index===9||near(p).some(q=>tile(w,q)<3),
  crop:b?.crop,stock:b?.stock,feature:item(w,p),season:f,
  flood:index===8&&f==='春'&&flood(w,p),works:detail?w.river.works.filter(j=>j.p===p||j.path?.includes(p)).slice(-4):[]}
}
export function atlasBytes(w){
 const buf=Buffer.alloc(65536)
 for(let p=0;p<buf.length;p++)buf[p]=terrain(w,p)
 return buf.toString('base64')
}
const flood=(w,p)=>hash(w.seed+2190,p>>10,Math.floor(w.t/48))<.24
export function yieldBonus(w,p){
 const k=terrain(w,p)
 return relief[k].grain-(k===8&&season(w.t)==='春'&&flood(w,p)?4:0)
}
// The field, rather than the tribe, holds its observed rotation and exhaustion.
// A ditch helps its immediate neighbours, not every field in the territory.
export function plotReport(w,p){
 const b=w.build[p],field=b?.kind==='field'?b:null
 const rest=field&&!field.seeded&&field.end!=null?Math.floor((w.t-field.end)/96):0
 const stress=Math.max(0,(field?.stress||0)-rest)
 let canal=w.river?.schema>=13?irrigation(w,p):!!field?.ditch,manure=false,workers=0
 for(const q of near(p)){
  const site=w.build[q]
  if(!site)continue
  if(site.kind==='field'){
   if(site.ditch&&!(w.river?.schema>=13))canal=true
   if(site.seeded)workers++
  }
  if(site.kind==='pen'||site.kind==='yard'){
   const pen=site.kind==='yard'?w.build[site.center]:site
   if(pen?.flock?.length&&!pen.hunger)manure=true
  }
 }
 const mulch=!!field?.mulch,local=Number(manure)+Number(canal&&terrain(w,p)===10)
 const yieldHere=yieldBonus(w,p)+Math.min(2,local)
 const grain=5+yieldHere+(mulch?3:0)-stress
 const beans=3+yieldHere+(mulch?2:0)+Number(stress>=2)
 return {canal,manure,mulch,stress,workers,wheat:Math.max(1,grain),bean:Math.max(1,beans),
  last:field?.last||null,why:field?.growing?.why,farmer:field?.growing?.by}
}
export function walkCost(w,p,known){
 if(w.river.roads[p])return 1
 const k=terrain(w,p,known)
 return relief[k].march+(k===12&&season(w.t)==='冬'?.25:0)
}
export function stepPrice(w,a,q){
 const n=walkCost(w,q)
 if(a.kind!=='human'||n<=1)return
 a.effort=(a.effort||0)+Math.round((n-1)*100)
 if(a.effort>=100){a.effort-=100;a.restUntil=w.t+1}
}
// Rank only adjacent ground a wounded resident can actually see.
// Stay out of arm's reach first. Among equally safe moves, prefer cover,
// then a free path. The departure is still subject to the normal queue.
export function withdrawToCover(w,a,threat,possible){
 let best=a.p,high=-Infinity
 for(const p of possible){
  const d=dist(p,threat.p),k=ground(w,p)
  const queue=w.traffic?.points[p]?.queue.length||0
  const score=d*100+k.guard-(walkCost(w,p)-1)*7-Math.min(12,queue*2)
  if(score>high){high=score;best=p}
 }
 return best
}
export function workSite(w,a,p){
 if(!w.river||!valid(p))return p
 let best=null,rating=-Infinity
 for(const q of [p,...near(p),...near(p).flatMap(near)]){
  if(tile(w,q)<4||tile(w,q)>6||item(w,q)||w.river.roads[q]||w.traffic.bridges[q]||w.build[q]&&w.build[q].kind!=='work')continue
  const score=(w.build[q]?.kind==='work'?60:0)+near(q).reduce((n,t)=>n+(w.river.roads[t]?10:Math.min(4,(w.traffic.wear[t]||0)*.3)),0)
   -dist(a.p,q)*1.6-(w.traffic.wear[q]||0)*.24-ground(w,q).grain*.4
  if(score>rating){rating=score;best=q}
 }
 return best??p
}
// A finite river section connects the northern and southern bends of the natural delta.
// Only geology, neighbours, and starting provisions are authored. No sequence of events.
// Same sites, people, stocks, and random seed across the four river basins.
// Change the watershed itself before sight, trade, paths or farm choices exist.
function shapeValley(w,hubs){
 const r=w.river,style=r.landscape
 if(!style||style==='banks')return
 const spring=[[-14,-5],[-5,-7],[-10,7],[-4,12],[6,0],[13,3],[10,-7],[3,10]]
 const home=p=>hubs.some(h=>dist(h,p)<=2)
 const put=(p,k,soil)=>{
  if(home(p))return
  w.tiles[p]=k
  if(k===4)r.soil[p]=soil
  else delete r.soil[p]
  const chance=hash(w.seed+300,p)
  w.items[p]=k===5?(chance<.48?'tree':''):k===6?(chance<.51?'rock':''):k===4?chance<.06?'tree':chance<.102?'rock':chance<.15?'bean':'':''
 }
 if(style==='delta'){
  for(const side of [-1,1]){
   for(let y=-18;y<=18;y++){
    const d=Math.round(Math.sin(y/6)*2)
    const offset=side*Math.round(Math.max(0,Math.min(1,(18-Math.abs(y))/6))*(5+1.2*Math.sin(y/3)+1.2*noise(w.seed,128+y,side+4,4)))
    const x=d+offset
    for(let dx=-1;dx<=2;dx++){
     const p=xy(128+x+dx,128+y)
     if(!offset||Math.abs(x+dx-d)<2||!y||y===-12&&side<0||y===10&&side>0)continue
     if(dx===0||dx===1)put(p,2)
     else if(tile(w,p)===4)r.soil[p]=Math.abs(y)%6<2?9:8
    }
   }
  }
 }else if(style==='steppe'){
  for(let y=-19;y<=20;y++)for(let x=-23;x<=24;x++){
   const p=xy(128+x,128+y)
   if(tile(w,p)===4&&Math.abs(x-Math.round(Math.sin(y/6)*2))>=3&&noise(w.seed+98,x+128,y+128,4)>.18)r.soil[p]=10
  }
  for(const [x,y]of spring)put(xy(128+x,128+y),2)
 }else if(style==='ridge'){
  for(let y=-19;y<=19;y++)for(let x=-21;x<=21;x++){
   const p=xy(128+x,128+y),k=tile(w,p)
   if(k<4||Math.abs(x)<4)continue
   const spine=Math.abs(Math.abs(x)-Math.round(12+Math.sin(y/4)*3))
   const gap=Math.abs(y)<=1||Math.abs(y-8)<=1||Math.abs(y+7)<=1
   const v=noise(w.seed+319,x+128,y+128,4)
   if(spine<=1&&!gap&&v>.21)put(p,7)
   else if(spine<=4&&v>.38&&(!gap||Math.abs(x)%3!==0))put(p,6)
   else if(spine<=6&&v<.35)put(p,5)
  }
 }
}
export function basin(w,count,bond){
 const r=w.river
 w.tiles={};w.items={};w.tribes={};w.tribeSeq=count
 // Keep the two ford sites readable, then feather the upper and lower
 // reaches into the native river. Avoid rectangular land cut-outs on the atlas.
 const riverAt=y=>11+8*Math.sin(y/13)+4*Math.sin(y/6)+(noise(w.seed+5,141,128+y,9)-.5)*5
 for(let y=-42;y<=42;y++){
  const mix=Math.min(1,Math.max(0,(Math.abs(y)-18)/17))
  const bend=Math.round(Math.sin(y/6)*2*(1-mix)+riverAt(y)*mix)
  const width=Math.abs(y)<2||Math.abs(y-12)<2?0:1+Number(Math.abs(y)>19)
  for(let x=-32;x<=33;x++){
   const border=noise(w.seed+76,128+x,128+y,8)*.21+noise(w.seed+12,128+x,128+y,3)*.11
   const radial=Math.hypot(x/33,y/40)
   if(radial>.71+border&&(Math.abs(x-bend)>width+1||Math.abs(y)>35))continue
   const p=xy(128+x,128+y),d=Math.abs(x-bend)
   const v=noise(w.seed+8,x+128,y+128,5),f=hash(w.seed+300,p)
   const west=x<0&&y<0,stone=x>6&&y<12
   let k=d<=width?(d===width?2:1):d===width+1?3:
    Math.abs(x)>20&&v>.61?7:stone&&v>.5?6:west&&v>.49||v>.78?5:4
   // Restore a fringe of the original hill chains and the western lake.
   const natural=tile(w,p)
   if(d>width+1&&radial>.57+border*.45&&(natural<4&&x<0||natural>=6))k=natural
   w.tiles[p]=k
   if(k===4)r.soil[p]=d<5?y>6&&v>.6?9:8:y>3&&x<1?8:stone?10:v>.45?11:4
   if(k>3&&k<7){
    const trees=k===5?.46:west?.16:.065,rocks=k===6?.37:stone?.135:.035
    const food=k===6?.022:x<=1&&y>3?.097:.052
    w.items[p]=f<trees?'tree':f<trees+rocks?'rock':f<trees+rocks+food?'bean':''
   }
  }
 }
 w.focus=xy(128,128)
 w.tiles[w.focus]=3;w.traffic.bridges[w.focus]=1
 r.fords=[w.focus,xy(130,140),xy(126,117)]
 const hubs=[xy(118,122),xy(122,136),xy(138,127)]
 shapeValley(w,hubs)
 for(let i=0;i<count;i++){
  const id=i+1,p=hubs[i],name=['苍松','芦苇','暮石'][i]
  const clan=w.tribes[id]={id,name,t:0,founder:i*8+1,p}
  w.tiles[p]=4;w.items[p]=''
  w.build[p]={kind:'store',clan:id,stock:[12,21,7][i],wood:[10,5,5][i],stone:[1,1,9][i],by:clan.founder}
  const family=w.people.slice(i*8,i*8+8)
  for(const [j,a]of family.entries()){
   a.tribe=id;a.lastAlly=0;a.age=150+Math.floor(hash(w.seed,id,j)*270)
   a.p=a.from=p+[-1,1,256,-256,257,-257,255,-255][j]
   w.tiles[a.p]=4;w.items[a.p]=''
   a.home=p;a.wood=j%3;a.food=76+j
   for(const b of family)if(b!==a)bond(w,a,b,24,18,0,'共同守护河谷')
  }
 }
 for(const [i,a]of w.people.slice(count*8).entries()){
  a.p=a.from=hubs[i%count]+4+256*2;w.tiles[a.p]=4
 }
}
