import {practiceBatch} from './workbench.mjs'
import {clearSlot} from './roster.mjs'
import {irrigate,intakeReceipt} from './canals.mjs'
import {climate} from './weather.mjs'
import {changeStock} from './stockbook.mjs'
import {requestSeed,resumeSeed,issueSeed,usedSeed,returnSeedTrip} from './seed-trips.mjs'
import {dist,hash,item,near,season,tile,valid,xy,X,Y} from './web/land.js'
import {log} from './rules.mjs'

const livestock={sheep:'绵羊',hen:'鸡'}
const products={sheep:'羊奶',hen:'鸡蛋'}
const grain={wheat:'小麦',bean:'豆子'}
const size={wheat:52,bean:32}
const farm=b=>b?.kind==='field'||b?.kind==='pen'
export const farmName=b=>b?.kind==='field'?grain[b.crop]+'田':b?.animal==='hen'?'鸡舍':'羊圈'
const landOK=(w,p)=>valid(p)&&[4,5,6].includes(tile(w,p))&&!w.build[p]&&!['shard','fire'].includes(item(w,p))&&!w.custom[item(w,p)]
const sowable=(w,p)=>landOK(w,p)&&!item(w,p)&&!w.river.roads[p]
export const cropsAndPens=['wheat','beans','hen','sheep']
const stats=w=>w.farmStats??={harvest:0,eggs:0,milk:0,births:0,lost:0,feed:0,stored:0}
function actionLog(w,a,msg,type='farm'){
 log(w,a.name+msg,a.id,type,a.p)
 a.stories.unshift([w.t,msg]);a.stories.length=Math.min(18,a.stories.length)
}
export function footprint(w,p,kind){
 if(!Object.hasOwn(grain,kind)&&!Object.hasOwn(livestock,kind))throw Error('请选择作物或家畜')
 const yard=Object.hasOwn(livestock,kind),area=[]
 for(let x=yard?-1:0;x<=(yard?1:0);x++)for(let y=yard?-1:0;y<=(yard?1:0);y++){
  const q=p+x+y*256
  if(!landOK(w,q)||Math.abs(X(q)-X(p))>1)throw Error(yard?'请选一块 3 × 3 的空旷草地，避开建筑和水面。':'请在空地上耕种，避开水面、陨石与现有建筑。')
  area.push(q)
 }
 return area
}
export function plot(w,p,kind,initial=false,by=0){
 const area=footprint(w,p,kind),yard=area.length>1
 for(const q of area){
  w.items[q]='';delete w.used[q]
  w.build[q]={kind:'yard',center:p}
 }
 const ripe=initial?Math.floor(size[kind]*(0.38+hash(w.seed,p)*.62)):0
 w.build[p]=yard?{kind:'pen',animal:kind,by,area,stock:0,flock:[96,96,92],grass:84,feed:2,hunger:0,production:0,lastBirth:w.t}:
  {kind:'field',crop:kind,by,growth:ripe,seeded:initial,moisture:72,stock:0,harvests:0}
 stats(w)
 if(!initial)log(w,'新辟了'+farmName(w.build[p])+'。',by,'farm',p)
}
export function valleyFarm(w){
 for(let i=0;i<4;i++)for(let j=0;j<2;j++){
  const p=xy(122+i,124+j)
  if(landOK(w,p))plot(w,p,i===3?'bean':'wheat',true)
 }
 for(const [cx,cy,kind] of [[123,131,'sheep'],[130,134,'hen']]){
  for(let r=0;r<=4;r++){
   let ok=false
   for(let x=-r;x<=r&&!ok;x++)for(let y=-r;y<=r&&!ok;y++){
    if(Math.max(Math.abs(x),Math.abs(y))!==r)continue
    try{plot(w,xy(cx+x,cy+y),kind,true);ok=true}catch{}
   }
   if(ok)break
  }
 }
 log(w,'房舍外开了田垄，河谷开始了农牧生活。',0,'farm',xy(124,125))
}
export function tidyYards(w,keys=Object.keys(w.build)){
 const yards=[]
 for(const key of keys){
  const b=w.build[key]
  if(b.kind==='yard'){yards.push(key);continue}
  if(b.kind==='pen'&&b.area.some(q=>q!=key&&w.build[q]?.center!==+key)){
   delete w.build[key]
   log(w,farmName(b)+'的围栏破了，'+b.flock.length+' 只家畜离散。',0,'farm',+key)
  }
 }
 for(const key of yards)if(w.build[w.build[key].center]?.kind!=='pen')delete w.build[key]
}
import {hasSky,sky,observePlot} from './rain.mjs'
import {terrain} from './atlas.mjs'
import {considerLand,glean,reclaim} from './reclamation.mjs'
import {findSite,startCrop,reapCrop,closeCrop} from './landcare.mjs'
import {shouldWater} from './fieldwork.mjs'
import {usedTechnology} from './ages.mjs'
const wet=(w,p)=>near(p).some(q=>tile(w,q)<3||near(q).some(n=>tile(w,n)<3))
const rain=w=>season(w.t)!=='冬'&&hash(w.seed+56,Math.floor(w.t/24))<.28
// The job board only reserves work during this planning pass. Never persisted.
// A neighbour can take over next hour if the first worker had to flee.
const boards=new WeakMap()
const enclosures=new WeakMap()
function planPen(w,a,store,task){
 const kind=a.id%2?'sheep':'hen'
 const sites=[a.p,...near(a.p),...near(a.p).flatMap(near)]
 if(w.river)sites.sort((p,q)=>Number(terrain(w,q)===11)-Number(terrain(w,p)===11))
 for(const q of sites){
  try{footprint(w,q,kind)}catch{continue}
  a.yardPlan={p:q,store:store.p,kind,until:w.t+8}
  return task(q,'搭建圈舍','村中已有农田，试着饲养家畜')
 }
}
export function cycle(w){
 const keys=Object.keys(w.build)
 tidyYards(w,keys)
 const localRain=hasSky(w),general=rain(w)
 if(w.demography){boards.set(w,new Set());enclosures.set(w,[])}
 for(const key of keys){
  const b=w.build[key]
  if(!b||!farm(b))continue
  const p=+key,temp=climate(w,p)?.temp
  if(b.kind==='pen')enclosures.get(w)?.push(p)
  const winter=temp==null?season(w.t)==='冬':temp<0
  const hot=temp>35
  const day=localRain?sky(w,p):null
  const rainy=localRain?day.rain:general
  if(b.kind==='field'){
   if(!b.seeded||b.stock)continue
   if(winter){
    if(w.river?.schema>=3&&b.growing)b.growing.frost=(b.growing.frost||0)+1
    continue
   }
   if(hot)b.moisture=Math.max(0,b.moisture-6)
   const soil=w.river?terrain(w,p):0
   const natural=rainy||soil===8||soil===9||wet(w,p)
   const watered=w.river?.schema>=13?irrigate(w,p,b,rainy,natural):b.ditch||w.river&&(w.build[p-256]?.ditch||w.build[p+256]?.ditch||X(p)>0&&w.build[p-1]?.ditch||X(p)<255&&w.build[p+1]?.ditch)
   if(natural||watered)b.moisture=Math.min(100,b.moisture+3)
   else b.moisture=Math.max(0,b.moisture-(season(w.t)==='夏'?3:1.5)*(b.mulch?.42:1)*(soil===10?1.8:1))
   if(day){
    if(day.dry&&!natural&&!watered&&!b.mulch)b.moisture=Math.max(0,b.moisture-(b.crop==='bean'?.8:1.7))
    observePlot(w,b,soil,day,natural||watered)
   }
   if(b.moisture>0)b.growth++
   else if(w.river?.schema>=3&&b.growing)b.growing.thirst=(b.growing.thirst||0)+1
   if(b.growth>=size[b.crop]){
    b.stock=(b.crop==='wheat'?5:3)+(b.mulch?(b.crop==='wheat'?3:2):0)
    if(w.river)reapCrop(w,p,b)
    if(b.mulch)b.mulch--
   }
  }
  if(b.kind!=='pen'||!b.flock.length)continue
  const n=b.flock.length,needs=Math.ceil(n/2)
  b.grass=Math.min(100,b.grass+(winter||hot?0:(rainy?2:day?.dry?0:1)+(w.river&&terrain(w,p)===11?1:0)))
  if(b.grass>=needs)b.grass-=needs
  else if(b.feed){b.feed--;b.grass=18}
  else{
   if(++b.hunger>=48){
    b.flock.shift();b.hunger=0;stats(w).lost++
    log(w,farmName(b)+'长期缺粮，少了一只'+livestock[b.animal]+'。',0,'farm',p)
   }
   continue
  }
  b.hunger=0
  b.flock=b.flock.map(age=>age+1)
  const adults=b.flock.filter(age=>age>=72).length
  b.production+=adults
  const hours=b.animal==='sheep'?60:42
  if(b.production>=hours&&b.stock<6){b.stock++;b.production-=hours}
  b.production=Math.min(hours,b.production)
  if(!winter&&!hot&&adults>=2&&n<6&&w.t-b.lastBirth>=72){
   b.flock.push(0);b.lastBirth=w.t;stats(w).births++
   log(w,farmName(b)+(b.animal==='sheep'?'添了一只小羊羔。':'孵出了一只小鸡。'),0,'flock',p)
  }
 }
 // The council and traffic office meet before any construction is settled.
 // They can share this list. Broken pens may already have disappeared.
 return keys
}

// Only assign work for sites the resident can see or remembers. Higher priorities
// such as danger, social commitments, experiments and thirst stay in control.
function sitesNear(w,p,type,r,stop=Infinity){
 let count=0
 for(let dx=-r;dx<=r;dx++){
  const x=(p&255)+dx,h=r-Math.abs(dx)
  if(x<0||x>=256)continue
  for(let y=Math.max(0,(p>>8)-h),end=Math.min(255,(p>>8)+h);y<=end;y++){
   if(w.build[y*256+x]?.kind===type&&++count===stop)return count
  }
 }
 return count
}
export function farmPlan(w,a,z,others=[]){
 if(a.kind!=='human'||a.age<40||a.guide||(a.project&&a.food>50)||z.policyChoice||z.emergency||z.guided||z.foe||z.research||z.e?.action||a.hp<55||a.water<34||
    ['逃离','避寒','进食','取粮','饮水','捕猎','休息'].includes(z.action))return z
 const jobs=boards.get(w),packet=w.river?.schema>=32
 const close=p=>dist(a.p,p)<=(a.sight||4)
 const task=(target,action,why)=>{
  if(jobs&&(!packet||close(target))&&(farm(w.build[target])||action==='垦田'))jobs.add(target)
  return {...z,target,action,farmJob:true,reason:why}
 }
 if(packet&&a.seedTrip){
  const delivery=resumeSeed(w,a,z,task,jobs,sowable,others)
  if(delivery)return delivery
 }
 let store,found=false,feed,ripe,dry,empty,bed,local=false
 const memory=a.memory,origin=a.p,range=a.sight||4
 let ds=Infinity,df=Infinity,dr=Infinity,dd=Infinity,de=Infinity,db=Infinity
 for(let i=0,n=memory.length;i<n;i++){
  const m=memory[i],k=m.k
  if(k!=='farm'&&k!=='house')continue
  const p=m.p,d=dist(origin,p)
  // After the first usable depot, only a nearer one can displace it.
  // Farms within reach must still be checked for independently available jobs.
  if(store&&(k==='house'||d>5)&&(!jobs||d>=ds))continue
  if(packet&&d>range){
   if(k==='house'&&m.building==='store'&&(!m.clan||m.clan===a.tribe)){
    found=true
    if(!store||jobs&&d<ds){store=m;ds=d}
   }
   continue
  }
  const b=w.build[p]
  if(b?.clan&&b.clan!==a.tribe)continue
  found=true
  if(b?.kind==='store'&&(!store||jobs&&d<ds)){store=m;ds=d}
  if(d>5||k!=='farm'||!farm(b)||jobs?.has(p))continue
  local=true
  if(b.stock>0&&d<dr){ripe=m;dr=d}
  if(b.kind==='pen'){
   if(b.flock.length&&b.feed<2&&b.grass<26&&(!feed||jobs&&d<df)){feed=m;df=d}
  }else if(!b.seeded){
   if(!empty||jobs&&d<de){empty=m;de=d}
  }else if(!b.stock){
   if(shouldWater(w,a,b,p)&&(!dry||jobs&&d<dd)){dry=m;dd=d}
   if(!b.mulch&&(!bed||jobs&&d<db)){bed=m;db=d}
  }
 }
 if(!found&&!(w.river?.schema>=11&&a.bag&&a.wood))return z
 const issue=(p,action)=>requestSeed(w,a,z,close(store.p)?{...store,stock:w.build[store.p]?.stock}:store,p,action,task,jobs,others)
 if(a.load&&a.bag&&store)return task(store.p,'运粮入仓','收获需要送回粮仓')
 if(a.load&&!a.bag)clearSlot(a,'load')
 if(a.yardPlan){
  const y=a.yardPlan
  if(w.t>y.until||w.build[y.p])clearSlot(a,'yardPlan')
  else return task(y.p,'搭建圈舍','村中已有农田，试着饲养家畜')
 }
 if(jobs&&store&&local&&(!packet||close(store.p))&&a.wood>=2&&a.food>60&&w.t>=72&&w.t%4===a.id%4&&season(w.t)!=='冬'&&
    w.build[store.p].stock>=4&&dist(a.p,store.p)<=4&&!enclosures.get(w).some(p=>dist(p,store.p)<10)){
  const job=planPen(w,a,store,task)
  if(job)return job
 }
 if(feed&&a.food>55){
  if(a.bag)return task(feed.p,'添饲料','牧草快吃完了')
  if(packet&&store){
   const fetch=issue(feed.p,'添饲料')
   if(fetch)return fetch
  }else if(store&&w.build[store.p].stock>3)return task(store.p,'取饲料','从粮仓调拨余粮')
 }
 if(ripe&&a.bag<3){
  const b=w.build[ripe.p]
  return task(ripe.p,b.kind==='field'?'收割':b.animal==='hen'?'拾蛋':'挤奶','附近有可收的食物')
 }
 if(a.food<56)return z
 if(w.river?.schema>=11&&a.bag&&a.wood&&!empty){
  const reuse=considerLand(w,a,jobs)
  if(reuse)return task(reuse.p,reuse.action,reuse.why)
 }
 if(empty&&season(w.t)!=='冬'){
  if(a.bag)return task(empty.p,'播种','用一份口粮作种子')
  if(packet&&store){
   const fetch=issue(empty.p,'播种')
   if(fetch)return fetch
  }else if(store&&w.build[store.p].stock>2)return task(store.p,'取种','田里还缺种子')
 }
 if(dry&&season(w.t)!=='冬'){
  const early=w.build[dry.p].moisture>=22
  if(a.jug)return task(dry.p,'浇灌',early?'记得同类田地曾缺水，趁早浇田':'田土已经干了')
  const water=a.memory.find(m=>m.k==='water')
  if(water)return task(water.p,'打水',early?'这种土曾经干到停长，提早打水':'给干涸的田地取水')
 }
 if(jobs&&season(w.t)!=='冬'){
  if(bed&&a.wood>0)return task(bed.p,'覆田','用碎木覆盖土壤，保湿增产')
  if(store&&dist(a.p,store.p)<=5&&(!packet||close(store.p))&&!a.yardPlan&&w.t%6===a.id%6){
   const granary=w.build[store.p]
   const residents=granary.clan?w.civic.groups[granary.clan]?.members.length:0
   const reserve=Math.max(18,(residents||4)*6)
   if(granary.stock<reserve&&a.wood&&landOK(w,a.p)&&!item(w,a.p)&&!jobs.has(a.p)){
    const fields=a.memory.filter(m=>m.k==='farm'&&(!packet||close(m.p))&&w.build[m.p]?.kind==='field'&&(!w.build[m.p].clan||w.build[m.p].clan===a.tribe)&&dist(m.p,store.p)<=5)
    const need=Math.max(4,Math.ceil((residents||4)*.7))
    if(fields.length<need&&a.bag){
     let q=a.p
     if(w.river){
      const sites=[q,...near(q)].filter(p=>!jobs.has(p)&&landOK(w,p)&&!item(w,p)&&!w.river.roads[p])
      if(!sites.length)return z
      q=findSite(w,a,store,sites)
     }
     jobs.add(q)
     return task(q,'垦田',q===a.p?'越冬余粮不足，开辟新田':'比较过身边几块地，去肥沃的一边下种')
    }
    if(fields.length<need&&!a.bag&&granary.stock>2){
     if(!packet)return task(store.p,'取种','用仓中余粮扩种')
     const sites=[a.p,...near(a.p)].filter(p=>!jobs.has(p)&&sowable(w,p))
     if(sites.length)return issue(findSite(w,a,store,sites),'垦田')||z
    }
   }
  }
 }
 // Residents can found small farms in a new settlement after building a granary.
 if(!jobs&&store&&(!packet||close(store.p))&&dist(a.p,store.p)<=4&&(a.bag||w.civic)&&a.wood>=1&&a.built&&w.t%12===a.id%12&&season(w.t)!=='冬'){
  const count=sitesNear(w,store.p,'field',5,4)
  if(count&&a.wood>=2&&w.build[store.p].stock>=(w.civic?4:6)&&w.t>=72&&
   !sitesNear(w,store.p,'pen',9,1)){
   const job=planPen(w,a,store,task)
   if(job)return job
  }
  if(a.bag&&count<4&&landOK(w,a.p)&&!item(w,a.p))return task(a.p,'垦田','粮仓附近还有空地')
 }
 return z
}
export function settleFarm(w,a,p,action){
 const b=w.build[p],s=stats(w)
 if(action==='打水'&&dist(a.p,p)<=1&&tile(w,p)<3){a.jug=true;return}
 if(a.p!==p)return
 if(action==='拾穗')return glean(w,a,b,p)
 if(action==='复耕'||action==='接养')return reclaim(w,a,b,p,action)
 if(b?.clan&&b.clan!==a.tribe)return
 if(action==='搭建圈舍'&&a.yardPlan){
  const {kind,store}=a.yardPlan;clearSlot(a,'yardPlan')
  const granary=w.build[store]
  if(granary?.kind!=='store'||granary.clan&&granary.clan!==a.tribe||granary.stock<(w.civic?4:6)||a.wood<2||sitesNear(w,store,'pen',9,1))return
  try{plot(w,p,kind,false,a.id)}catch{return}
  changeStock(w,granary,-3,'换取家畜',a.name);a.wood-=2
  actionLog(w,a,'用两份木料搭起'+farmName(w.build[p])+'，拿三份粮食换来了家畜。')
  return
 }
 if(action==='垦田'&&a.wood&&a.bag&&landOK(w,p)){
  if(w.river?.schema>=32&&a.seedTrip&&!sowable(w,p))return
  plot(w,p,a.id%2?'bean':'wheat',false,a.id);a.wood--
  if(w.demography){
   if(w.river)startCrop(w,a,p,w.build[p])
   a.bag--;w.build[p].seeded=true
   if(w.river?.schema>=32&&a.seedTrip)usedSeed(w,a,action,p)
  }
  return
 }
 if(!b)return
 if(b.kind==='store'){
  if(action==='运粮入仓'&&a.bag){
   if(w.river?.schema>=32&&a.seedTrip)returnSeedTrip(w,{a},b,1)
   if(a.bag){
    changeStock(w,b,a.bag,'收成入仓',a.name);s.stored+=a.bag
    actionLog(w,a,'把 '+a.bag+' 份'+a.load+'送进粮仓。','delivery')
   }
   a.bag=0;clearSlot(a,'load')
  }else if(['取种','取饲料'].includes(action)&&b.stock>2&&!a.bag){
   if(w.river?.schema>=32)issueSeed(w,a,p,action,sowable)
   else{changeStock(w,b,-1,action,a.name);a.bag++}
  }
  return
 }
 if(!farm(b))return
 if(action==='覆田'&&a.wood&&b.kind==='field'&&b.seeded&&!b.stock&&!b.mulch){
  a.wood--;b.mulch=3
  s.mulched=(s.mulched||0)+1
  actionLog(w,a,'铺下一层碎木，未来三茬的田土能留住更多水。')
 }
 if(action==='浇灌'&&a.jug&&b.kind==='field'){
  if(a.tillage&&b.moisture>=22&&shouldWater(w,a,b,p)){
   const s=a.tillage
   s.watered=(s.watered||0)+1
   s.water={p,t:w.t,soil:terrain(w,p),moisture:b.moisture}
   if(s.watered===1)actionLog(w,a,'在土干透之前浇了水。')
  }
  b.moisture=100;a.jug=false
 }
 if(action==='播种'&&a.bag&&!b.seeded&&b.kind==='field'){
  if(w.river)startCrop(w,a,p,b)
  a.bag--;b.seeded=true;b.growth=0;b.moisture=Math.max(60,b.moisture)
  if(w.river?.schema>=32&&a.seedTrip)usedSeed(w,a,action,p)
  actionLog(w,a,'在田里播下了'+grain[b.crop]+'。')
 }
 if(action==='添饲料'&&b.kind==='pen'&&a.bag&&b.feed<3){
  if(w.river?.schema>=32&&a.seedTrip&&(b.feed>=2||b.grass>=26||!b.flock.length))return
  a.bag--;b.feed++;s.feed++
  if(w.river?.schema>=32&&a.seedTrip)usedSeed(w,a,action,p)
  actionLog(w,a,'给'+farmName(b)+'添了一份饲料。')
 }
 if(['收割','拾蛋','挤奶'].includes(action)&&b.stock&&a.bag<3){
  const gross=Math.min(b.stock,3-a.bag)
  const qty=w.river?.agency&&b.kind==='field'?practiceBatch(w,a,p,'field',gross,gross):gross
  a.bag+=qty;b.stock-=gross
  if(w.river){
   usedTechnology(w,a.tribe,b.kind==='field'?'农耕':'畜牧',a.id,qty,a.role||action)
   if(w.river.schema>=13){
    const j=b.kind==='field'&&intakeReceipt(w,p,b,a,qty)
    if(j)usedTechnology(w,a.tribe,'水利',a.id,qty,a.role||action,false,0,{site:p,project:j.id,delivered:qty})
   }else if(b.ditch)usedTechnology(w,a.tribe,'水利',a.id,qty,a.role||action)
  }
  a.load=b.kind==='field'?grain[b.crop]:products[b.animal]
  if(b.kind==='field'){
   s.harvest+=qty
   if(!b.stock){if(w.river)closeCrop(w,a,p,b);b.seeded=false;b.growth=0;b.harvests++}
  }else if(b.animal==='sheep')s.milk+=qty
  else s.eggs+=qty
  actionLog(w,a,'收了 '+qty+' 份'+a.load+'。','harvest')
 }
}
export function farmView(w,buildingKeys=Object.keys(w.build),stores){
 const fields=[],pens=[]
 let stock=0
 for(const key of buildingKeys){
  const b=w.build[key]
  if(b.kind==='store'){stock+=b.stock||0;stores?.push(+key)}
  if(b.kind==='field')fields.push([+key,b.crop,b.seeded?b.stock?3:b.growth<size[b.crop]*.42?1:2:0,Math.round(b.moisture),b.stock,Math.floor(b.growth*100/size[b.crop])])
  if(b.kind==='pen')pens.push([+key,b.animal,b.flock.length,b.flock.filter(age=>age<72).length,b.grass,b.feed,b.stock,b.hunger])
 }
 return {fields,pens,stock,rain:rain(w),stats:w.farmStats||{}}
}
