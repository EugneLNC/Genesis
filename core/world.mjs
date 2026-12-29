import {trimSight} from './sight-memory.mjs'
import {collectGrain,parcel} from './sky-grain.mjs'
import {bite,sip} from './bread-trail.mjs'
import {noteScout} from './scouting.mjs'
import {festivalShift} from './festival.mjs'
import {considerMeal,recordJunction} from './junction.mjs'
import {applied} from './field-notes.mjs'
import {activeResidents,clearSlot,rosterMember,invalidateRoster} from './roster.mjs'
import {hash,N,xy,X,Y,near,dist,valid,season,land,tile,item,names} from './web/land.js'
import {recordIntent} from './epoch.mjs'
import {prospect,sampleOre,smelt,reinforce} from './copper.mjs'
import {ground,workSite,walkCost,withdrawToCover} from './atlas.mjs'
import {confirmReport,observeDepot,heard,crossCheck,inspectPlan,teachMethod} from './inquiry.mjs'
import {repairPlan,repairAction} from './boats.mjs'
import {buildAction,buildPlan,reviewSites} from './works.mjs'
import {counterReturn} from './works-duty.mjs'
import {runContest} from './ages.mjs'
import {devotion,listenPlan,testify} from './divinity.mjs'
import {ice} from './ice.mjs'
import {roadNews} from './crossing.mjs'
import {routeBySight} from './path.mjs'
import {abandoned,recallFarm} from './reclamation.mjs'
import {findEmpty,reviewJourney,refugePlan,askMeal} from './refuge.mjs'
import {seekRelief,markMeal,noticeDepot,reviewTrip} from './relief.mjs'
import {wildRegrowth} from './rain.mjs'
import {lookForSign} from './grain-signs.mjs'
import {teachSoil} from './landcare.mjs'
import {restPlan} from './rhythm.mjs'
import {beginShift,turnDue} from './opportunity.mjs'
import {bloodline,hunt,fed} from './fauna.mjs'
import {traceMiracles} from './wishes.mjs'
import {healthIncident,hit,incident,rollback,stillRelevant} from './review.mjs'
import {log,within,refresh,effect,checkScope} from './rules.mjs'
import {publicStore,hearPolicy,decidePlan,checkPromise,exchange,respond,assessLesson} from './knowledge.mjs'
import {directive,strike,reflection,outreach,route} from './guidance.mjs'
import {work,teach} from './invention.mjs'
import {craftPlan,make,travel,produce,workEffort,familyCraft,leaveTool,closeCraft} from './craft.mjs'
import {prepare,markAction,observeResult,nextLife,finishLife,trace,visibleShortcut} from './learning.mjs'
import {farmPlan,settleFarm,cycle} from './farm.mjs'
import {changeStock} from './stockbook.mjs'
import {beginTraffic,endTraffic,moveTo,trafficCost,divert,atCounter} from './traffic.mjs'
import {startCensus,census,households,carePlan,deliver,recordDeath,lifespan} from './demography.mjs'
import {MAX_LIVE} from './capacity.mjs'
import {familyName} from './given-names.mjs'
import {observeTask} from './pursuit.mjs'
import {agencyPlans,agencyContact,agencyResult} from './agency.mjs'
import {witness} from './common-records.mjs'
import {beginWork,practiceBatch} from './workbench.mjs'
import {bequest,renewal} from './agency-circles.mjs'
import {relateFamily,kin,relation,bond,socialStep,communities,violence,pantry} from './social.mjs'
import {meet,commission,arrive,recognize,settleCouncil,reportTheft} from './society.mjs'
const first='禾岚栗青枫溪冬安木竹月舟鱼棠初石阳夏云白鹿宁川原雨星海草灯苔森芽'
const rand=(w,a,k)=>hash(w.seed+k,a.id,w.t)
const kinds=['human','deer','wolf','sprout']
export function walk(w,p){
 if(!valid(p))return false
 const k=tile(w,p)
 return k>=3&&k<7
}
export function add(w,kind,p,parents=[]){
 if((!kinds.includes(kind)&&!Object.hasOwn(w.species||{},kind))||!walk(w,p))throw Error('请在陆地上投放生命')
 const id=++w.seq,local=id>first.length&&kind==='human'&&w.river?.agency?.protocol>=4
 const n=local?familyName(w,id,parents):kind==='human'?'阿'+first[(id-1)%first.length]:w.species?.[kind]?.name??names[kind]
 const a=rosterMember(w,{id,kind,name:local?n:n+(id>first.length||kind!=='human'?id:''),p,from:p,born:w.t,age:parents.length?0:100,hp:100,food:82,water:90,
  life:1,start:w.t,parents:parents.map(x=>x.id),generation:parents.length?1+Math.max(...parents.map(x=>x.generation)):1,
  plans:[],priorities:{food:0,water:0},craft:0,
  trait:parents.length?parents[id%parents.length].trait:['探索','储备','互助'][id%3],
  memory:[],stories:[],habits:[],skills:[],bag:0,wood:0,stone:0,axe:0,work:0,revives:{},method:'root',act:'观察四周',dir:id%4,policy:null})
 w.people.push(a)
 if(parents.length){relateFamily(w,a,parents);bloodline(w,a,parents)}
 log(w,n+(parents.length?' 出生 · 第 '+a.generation+' 代':' 来到了世界'),id,'birth',p)
 familyCraft(w,a,parents)
 if(parents.length)bequest(w,a,parents)
 for(const parent of parents)for(const skill of parent.skills){
  if(hash(id+w.seed,parent.id,skill.name.length)<.45&&!a.habits.includes(skill.name)){
   a.habits.push(skill.name);story(w,a,'继承 '+parent.name+' 的'+skill.name+'倾向','inherit')
  }
 }
 return a
}
export function create(seed=753,mode='tribe',count=14){
 if(!Number.isInteger(seed)||!['origin','tribe','empty'].includes(mode))throw Error('请检查种子或开局')
 const focus=xy(128,128)
 const w={seed,mode,t:0,seq:0,focus,people:[],lost:[],events:[],items:{},tiles:{},used:{},custom:{},build:{},rules:[],methods:['root'],requests:[],visits:{},innovations:{},revision:0}
 land(seed,mode)
 if(mode==='origin'){
  add(w,'sprout',focus)
  for(let d of [2,-5,768,-513,259])w.items[focus+d]='bean'
 }else if(mode==='tribe'){
  for(let i=0;i<count;i++){
   // Let large settlements occupy more foraging ground under the longer fruit cycle.
   let radius=count>30?Math.min(80,Math.max(30,Math.ceil(4*Math.sqrt(count)))):8
   let p=focus
   if(i)for(let j=0;j<80;j++){
    p=xy(128+Math.round((hash(seed,i,j*2)-.5)*radius*2),128+Math.round((hash(seed,i,j*2+1)-.5)*radius*2))
    if(walk(w,p)&&!w.people.some(a=>a.p===p))break
    p=focus
   }
   add(w,i>=count-3&&count<30?'deer':'human',p);w.items[p]=''
  }
 }
 log(w,'新世界诞生 · 种子 '+seed)
 return w
}
function story(w,a,msg,type='act'){
 a.stories.unshift([w.t,msg]);a.stories.length=Math.min(18,a.stories.length)
 const e=log(w,a.name+' · '+msg,a.id,type,a.p)
 if(type==='death')e.detail={kind:a.kind,parents:a.parents,partner:a.partner,generation:a.generation,cause:a.cause}
}
function practice(w,a,name){
 if(!a.skills.some(s=>s.name===name)){
  a.skills.push({name,t:w.t});story(w,a,'首次成功'+name,'skill')
 }
}
// Keep the recorded opening runs reproducible. Live games, including replays
// started as new games, use the dated sightings and local testimony below.
const archived=w=>!w.livingHistory&&(w.craftDemo||w.civic?.demo||w.title==='山路行粮'||w.script)
import {neighbours} from './meal-circle.mjs'
import {seekMarket} from './markets.mjs'
import {fillMarket,afterMarketWork} from './customs.mjs'
import {afterSeedTrip,returnSeedTrip,closeSeedTrip} from './seed-trips.mjs'
import {planReturn,settleReturn,reviveReturns,closeReturn} from './footmarks.mjs'
import {reviveShore} from './shore-pause.mjs'
import {reviveWinter} from './winter-fishery.mjs'
import {seekSharing} from './estuary-sharing.mjs'
import {optionsFor,addWay,considerWay,afterWay,wayDeath} from './wayfinder.mjs'
import {chooseBank,castLine,learnByWater} from './fishery.mjs'
import {countHomes,seeDoor,settleInstead,occupy,overnight} from './homes.mjs'
function remember(w,a,p,k,source=0,reported,existing){
 const m=existing===undefined?a.memory.find(m=>m.p===p&&m.k===k):existing
 if(m&&source&&m.t>=(reported?.t??w.t))return
 const fact=m||(k==='house'?{p,k,stock:undefined,clan:undefined,building:undefined,t:0,source:0}:{p,k,t:0,source:0})
 if(k==='house'){
  const building=reported||w.build[p]
  if(w.river?.schema>=10&&!source&&m?.stock&&!building?.stock)findEmpty(w,a,p,m)
  if(w.river&&!source&&m?.source)confirmReport(w,a,m,building?.stock)
  if(!source&&m?.source&&!archived(w)&&m.stock!==building?.stock)
   story(w,a,'亲眼核对粮仓，听说的 '+(m.stock??0)+' 份已变成 '+(building?.stock??0)+' 份','reflection')
  fact.stock=building?.stock;fact.clan=building?.clan;fact.building=reported?reported.building:building?.kind
  if(w.river?.homes&&!source&&building?.kind==='home')seeDoor(w,building,fact)
 }
 fact.t=reported?.t??w.t;fact.source=source
 if(source&&k==='house')fact.origin=reported?.origin||reported?.source||source
 else if(fact.origin)delete fact.origin
 if(w.river&&k==='house'){
  if(m){delete fact.until;delete fact.how;delete fact.query;delete fact.conflict;delete fact.witness}
  if(source)heard(w,a,fact)
  else if(a.study?.check)observeDepot(w,a,fact,fact.stock)
 }
 if(!m)a.memory.push(fact)
 if(source)story(w,a,'听 '+(w.people[source-1]?.id===source?w.people[source-1]:w.people.find(x=>x.id===source))?.name+' 说起'+(names[k]||'水源')+' ('+X(p)+','+Y(p)+')','share')
 if(a.memory.length>60&&(!w.river||source)){
  if(w.river?.attention)return trimSight(a,w.t)
  let index=-1,far=0
  if(!archived(w))for(let i=0;i<a.memory.length;i++){
   const m=a.memory[i]
   if(m.k==='house'&&m.building!=='store'&&dist(a.p,m.p)>far){index=i;far=dist(a.p,m.p)}
  }
  if(index<0)index=a.memory.findIndex(m=>!['water','house'].includes(m.k))
  const drop=a.memory.splice(Math.max(index,0),1)[0]
  // Forget the per-observer index as well, so a later sighting this hour
  // cannot update an evicted object or trigger a scan of the entire list.
  if(facts[drop.p]===drop)facts[drop.p]=undefined
  if(structures[drop.p]===drop)structures[drop.p]=undefined
  return drop
 }
}
const fields=[4,5,6].map(radius=>{
 const points=[]
 for(let i=-radius;i<=radius;i++)for(let j=Math.abs(i)-radius;j<=radius-Math.abs(i);j++)points.push(i+256*j)
 return points
})
// Shared read-only observations for one synchronous pass. The stamp is local to
// the pass (not the world hour) so parallel-world replays cannot see each other.
const seen=new Uint32Array(65536),seenTile=new Uint8Array(65536),sights=Array(65536),properties=Array(65536)
let epoch=0
function visibleAt(w,p){
 if(seen[p]===epoch)return sights[p]
 seen[p]=epoch;properties[p]=w.build[p]
 const ground=seenTile[p]=tile(w,p)
 return sights[p]=ground<3?(near(p).some(q=>walk(w,q))?'water':''):item(w,p,ground)
}
const facts=Array(65536),structures=Array(65536)
function observe(w,observers){
 if(++epoch>0xffffffff){epoch=1;seen.fill(0)}
 for(const a of observers){
  if(w.river&&a.resume)continue
  see(w,a)
 }
}
function see(w,a){
 const range=a.kind==='human'?(w.river?(a.sight=ground(w,a.p).sight||4):5):4
 const origin=a.p,t=w.t,river=w.river,mem=a.memory
 const edge=X(origin)<range||X(origin)>255-range||Y(origin)<range||Y(origin)>255-range
 let kept=0
 for(let i=0,n=mem.length;i<n;i++){
  const m=mem[i],age=t-m.t,p=m.p,k=m.k
  if(age>=160||river&&m.until!=null&&t>m.until)continue
  if(river&&age>12&&!m.source&&m.building!=='store'&&k!=='water'&&k!=='bean'&&k!=='rock'&&k!=='tree')continue
  if(dist(p,origin)<=range){
   // The same immutable observation validates the resident's old memory
   // and supplies the fresh facts below. No lookup beyond their sight.
   const visible=seen[p]===epoch?sights[p]:visibleAt(w,p)
   if(k==='house'||k==='farm'){
    if(!properties[p]){
     if(river?.schema>=10&&m.stock)findEmpty(w,a,m.p,m)
     if(w.river&&m.source)confirmReport(w,a,m,0)
     continue
    }
    structures[p]=m
   }else{
    if(k==='water'?seenTile[p]>=3:visible!==k)continue
    // Remember isolated water until it expires. It has no walkable
    // shore today, so a fresh observation cannot refresh this fact.
    if(k!=='water'||visible)facts[p]=m
   }
  }
  if(i!==kept)mem[kept]=m
  kept++
 }
 if(kept!==mem.length)mem.length=kept
 const offsets=fields[range-4]
 for(let i=0;i<offsets.length;i++){
  const p=origin+offsets[i]
  if(edge&&(!valid(p)||dist(p,origin)>range))continue
  const k=seen[p]===epoch?sights[p]:visibleAt(w,p),b=properties[p]
  // An empty cell has no surviving memory in the two scratch arrays:
  // the validation loop removed both facts and structures at this spot.
  if(!k&&!b)continue
  const m=facts[p],s=structures[p]
  if(m)facts[p]=undefined
  if(s)structures[p]=undefined
  let evicted
  if(k){
   if(m?.k===k){m.t=t;if(m.source!==0)m.source=0}
   else evicted=remember(w,a,p,k,0,null,null)
  }
  if(b&&b.kind!=='yard'&&(!river||b.kind!=='home'&&b.kind!=='work'||dist(origin,p)<=1)){
   const key=b.kind==='pen'||b.kind==='field'?'farm':'house'
   if(s&&s!==evicted&&s.k===key&&!s.source){
    if(river?.schema>=10&&s.stock&&!b.stock)findEmpty(w,a,p,s)
    s.t=w.t
    if(key==='house'){s.stock=b.stock;s.clan=b.clan;s.building=b.kind;if(river?.homes&&b.kind==='home')seeDoor(w,b,s);if(w.river&&a.study?.check)observeDepot(w,a,s,b.stock)}
   }else remember(w,a,p,key,0,null,s!==evicted&&s?.k===key?s:null)
  }
 }
 if(w.river&&a.memory.length>60){
  if(w.river.attention){trimSight(a,w.t);return}
  // Trim once after scanning. In dense neighbourhoods throwing one item away
  // for every building in sight used to rescan the entire memory each time.
  let spare=a.memory.length-60,i=0
  for(const m of a.memory){
   if(spare&&m.t<w.t&&m.building!=='store'&&m.k!=='water'){spare--;continue}
   a.memory[i++]=m
  }
  a.memory.length=Math.min(60,i)
 }
}
function share(w,a,b,chosen){
 if(!b||a.kind!=='human'||b.kind!=='human'||w.t%8!==a.id%8)return
 if(relation(a,b).trust<28||relation(b,a).hate>=40)return
 teach(w,a,b)
 if(w.river){if(b.fordReports)roadNews(w,a,b);crossCheck(w,a,b);teachMethod(w,a,b);if(b.cultivation)teachSoil(w,a,b)}
 if(w.river?.play&&w.river.play!=='sandbox')testify(w,b,a)
 if(archived(w)){
  const m=b.memory.find(m=>['bean','water','house'].includes(m.k)&&!a.memory.some(o=>o.k===m.k&&o.p===m.p))
  if(m)remember(w,a,m.p,m.k,b.id)
 }else{
  const m=b.memory.find(m=>['bean','water','house'].includes(m.k)&&dist(a.p,m.p)>(w.river?a.sight:5)&&
   !a.memory.some(o=>o.k===m.k&&o.p===m.p&&(m.k!=='house'||o.t>=m.t||o.stock===m.stock)))
  if(m)remember(w,a,m.p,m.k,b.id,m)
  if(b.policy||b.beliefs||b.retracted)hearPolicy(w,a,b)
 }
 if(!w.crafts&&b.axe&&!a.taught){a.taught=true;story(w,a,'向 '+b.name+' 学习制作石斧','share')}
 if(a.food>=48&&(w.river?.schema>=53?!chosen:!a.policy)&&!a.exchange&&(a.trait==='互助'||a.mind?.goal==='照料亲友')&&a.bag&&b.food<35&&dist(a.p,b.p)<=1){
  a.bag--;b.food=Math.min(100,b.food+44);bite(w,b,'分粮',b.p,a);bond(w,b,a,20,16,-15,'分享口粮');story(w,a,'把一颗豆子交给 '+b.name,'trade')
  if(w.river?.schema>=63&&b.footmarks?.trip)b.footmarks.trip.shared={t:w.t,by:a.id}
 }
}
const adjacentBins=[-33,-32,-31,-1,0,1,31,32,33]
// Manhattan distance from one cell to the nearest edge of an 8x8 bucket.
// The offset order is part of the replay (ties are broken by first sight).
const visibleBins=Array.from({length:9},(_,range)=>Array.from({length:64},(_,n)=>{
 const dx=n&7,dy=n>>3
 return adjacentBins.filter(d=>{
  const row=Math.round(d/32),col=d-32*row
  return (col<0?dx+1:col>0?8-dx:0)+(row<0?dy+1:row>0?8-dy:0)<=range
 })
}))
function neighbourhood(actors){
 const bins=new Array(1024)
 let crowd
 for(const a of actors){
  const index=(X(a.p)>>3)+32*(Y(a.p)>>3)
  const group=bins[index]??=[]
  group.push(a)
 }
 return (a,still=false)=>{
  const p=a.p,index=(X(p)>>3)+32*(Y(p)>>3),others=[],sight=a.sight||5
  // During the household pass residents have moved but buckets have not.
  const mask=still&&visibleBins[sight]
  // Co-located residents share the ordered view, never each other's
  // relation state. This snapshot expires before movement and births.
  const dense=mask&&bins[index]?.length>=64
  const key=(p<<4)+sight
  if(dense){
   const same=crowd?.get(key)
   if(same)return same.toSpliced(same.indexOf(a),1)
  }
  const offsets=mask?mask[(p&7)|((p>>5)&56)]:adjacentBins
  for(let j=0;j<offsets.length;j++){
   const d=offsets[j]
   const region=bins[index+d]
   if(region)for(let i=0,n=region.length;i<n;i++){
    const b=region[i]
    if((dense||a!==b)&&dist(p,b.p)<=sight)others.push(b)
   }
  }
  if(dense){
   crowd??=new Map()
   crowd.set(key,others)
   return others.toSpliced(others.indexOf(a),1)
  }
  return others
 }
}
const continued=new Set(['采木','采石','收割','播种','覆田','浇灌','拾蛋','挤奶','取粮','取种','取饲料','添饲料','运粮入仓','入仓','觅食','建造','交存材料','核实仓粮','探索'])
// In a busy world a resident can follow an intention for several hours.
// Movement, metabolism, queue position and resource settlement still happen every hour.
function proceed(w,a,pace){
 const v=a.intentAt
 if(pace===1||!v||a.study?.check||v.t!==w.t-1||v.life!==a.life||v.tribe!==(a.tribe||0)||w.t%pace===a.id%pace||
    a.food<43||a.water<40||a.hp<72||a.duty||a.guide||a.project||(w.river?.schema>=53?a.policy?.lastAt===w.t-1:a.policy)||a.exchange||a.construction||a.suggestion||a.scared>=w.t||
    a.avoidUntil>=w.t||a.supplyTrip||(w.river?.schema>=32&&a.seedTrip)||a.hand?.job||!continued.has(v.act)||!valid(v.target))return
 let target=v.target
 if(target===a.p){
  if(v.act==='探索'){
   target=a.p+[-256,1,256,-1][a.dir]
   if(w.t%7===0||dist(target,a.p)!==1||!walk(w,target))return
  }else if(v.act==='采木'?item(w,a.p)!=='tree'||a.wood>=9:v.act==='采石'?item(w,a.p)!=='rock'||a.stone>=6:
     v.act!=='建造'||w.build[a.p]?.kind!=='work'||a.wood<4)return
 }
 const e=effect(w,a)
 if(e.action||e.thirst||e.heat||e.cold)return
 const z={a,e,action:v.act,target,reason:v.reason}
 if(v.act==='交存材料')z.civic=true
 else if(['收割','播种','覆田','浇灌','拾蛋','挤奶','取种','取饲料','添饲料','运粮入仓'].includes(v.act))z.farmJob=true
 return z
}
// Five tiles of Manhattan vision cover at most 61 cells. Reuse the queue and
// distance buffers within a single synchronous search; never cache walkability.
const reachable=new Uint32Array(65536),costs=new Uint8Array(65536),front=new Uint16Array(61)
let search=0
function supplyDistances(w,origin,radius=5){
 if(++search>0xffffffff){reachable.fill(0);search=1}
 front[0]=origin;reachable[origin]=search;costs[origin]=0
 let size=1
 for(let i=0;i<size;i++){
  const p=front[i]
  for(const q of near(p)){
   if(reachable[q]===search||dist(origin,q)>radius||!walk(w,q))continue
   reachable[q]=search;costs[q]=costs[p]+1;front[size++]=q
  }
 }
 return search
}
function stopInvalidPlan(w,a,err){
 const failed=a.method
 a.policy.off=true
 story(w,a,'策略停用 · '+err.message,'policy')
 if(a.policy.from)assessLesson(w,a,{version:a.method,source:'同伴'},true)
 else if(!w.fixedRoutines)a.retracted=a.method
 if(a.fallback&&!w.fixedRoutines){
  a.policy=a.fallback.policy;a.method=a.fallback.method
  clearSlot(a,'fallback')
  story(w,a,'重新采用「'+a.policy.name+'」','policy')
 }
 rollback(w,a,failed,'执行出错 · '+err.message,w.eventNo)
}
export function plan(w,a,others){
 if(a.refuge)reviewJourney(w,a)
 if(a.relief?.trip)reviewTrip(w,a)
 if(a.exchange)checkPromise(w,a)
 const e=effect(w,a)
 // A meal beats a delivery, an argument, or a long march. Use only remembered supplies.
 if(a.kind==='human'&&a.food<48&&a.bag>0&&(!e.thirst||a.food<=a.water||a.water>16))
  return {a,e,target:a.p,action:'进食',emergency:true,reason:'先吃一份随身口粮，再继续赶路'}
 let urgent
 if(a.kind==='human'&&a.food<36&&(!e.thirst||a.food<=a.water||a.water>16)){
  let supply,nearest=Infinity
  const modern=w.river?.schema>=23
  const watch=modern&&!w.fixedRoutines&&!a.guide&&!a.duty&&!a.project?optionsFor(w,a):null
  const rangeLimit=modern?Math.min(5,a.sight||4):5
  // A visible berry across the river can cost more than a granary behind us.
  let reach
  for(const m of a.memory){
   const store=m.k==='house'&&m.stock>0&&(!w.river||!m.how||a.food<12||m.witness)
   const field=w.demography&&m.k==='farm'&&m.t===w.t&&w.build[m.p]
   const glean=field&&field.stock&&w.river?.schema>=11&&abandoned(w,field)
   const crop=field?.stock&&(glean||!field.clan||field.clan===a.tribe)
   if(!store&&!crop&&m.k!=='bean'&&!w.custom[m.k]?.food)continue
   const range=dist(a.p,m.p)
   if(a.failedSupply?.p===m.p&&a.failedSupply.until>w.t)continue
   if(range<=rangeLimit){
    reach??=supplyDistances(w,a.p,rangeLimit)
    if(reachable[m.p]!==reach){
     if(watch)addWay(watch,m)
     continue
    }
   }
   const d=(range<=rangeLimit?costs[m.p]:range+3)-(m.p===a.resupply?.dest?6:0)
   if(watch||d<nearest){
    const point={p:m.p,store,crop,glean}
    if(watch)addWay(watch,m,point,d,m.t===w.t&&!m.how&&!m.source)
    if(d<nearest){nearest=d;supply=point;if(watch)watch.time=m.t}
   }
  }
  if(w.river?.schema>=4){
   const x=a.relief?.trip
   if(x&&dist(a.p,x.p)<=(a.sight||4)){
    const spotted=a.memory.find(m=>m.k==='house'&&m.p===x.p&&m.t===w.t&&!m.source)
    noticeDepot(w,a,x.p,spotted?.stock)
   }
   const local=supply
   if(w.river.schema>=6)supply=lookForSign(w,a,supply,remember)??supply
   if(watch&&local===supply)supply=considerWay(w,a,watch,supply)
   if(!supply&&a.glean&&w.river.schema>=11)supply=recallFarm(w,a)
   if(!supply)supply=seekRelief(w,a,others,remember)
  }
  if(supply)urgent={a,e,target:supply.p,action:supply.store?'取粮':'觅食',emergency:true,reason:supply.why||'停止手头的事，去最近的已知补给点'}
  if(supply?.routeNote)urgent.routeNote=supply.routeNote
  if(supply?.fromMark!=null)urgent.sawMark=supply.fromMark
  if(supply?.crop){
   const b=w.build[supply.p]
   urgent.farmJob=true
   if(supply.glean){
    urgent.action='拾穗';urgent.reason=supply.why||'看到村民离散后留下的收成，先取一份应急'
   }else urgent.action=b.kind==='field'?'收割':b.animal==='hen'?'拾蛋':'挤奶'
  }
 }
 if(urgent&&(!a.policy||a.policy.off))return urgent
 const insight=!urgent&&reflection(w,a,others,e)
 if(insight)return insight
 let friend,threat,prey
 const human=a.kind==='human',close=human?[]:null
 for(let i=0;i<others.length;i++){
  const b=others[i]
  if(b.kind===a.kind){
   if(dist(a.p,b.p)>2)continue
   if(human)close.push(b)
   if(!friend&&(!human||(a.links?.[b.id]?.hate??0)<30))friend=b
  }else if(b.kind==='wolf'||w.species?.[b.kind]?.diet==='predator')threat??=b
  else prey??=b
 }
 const social=!urgent&&socialStep(w,a,others,close)
 if(social){
  if(w.river?.schema>=47&&social.foe&&!a.guide&&a.policy&&!a.policy.off&&dist(a.p,social.foe.p)<=(a.sight||4)){
   // The decision to give chase can itself be reconsidered. Only the
   // prospective pursuer may step aside. A foe's own turn still proceeds.
   try{
    const quit=decidePlan(w,a,others,e,{},social.foe)
    if(quit)return {a,e,friend,...quit,policyChoice:true,reason:'权衡过追究的代价，先退到一旁'}
   }catch(err){stopInvalidPlan(w,a,err)}
  }
  if(social.flee){
   const choices=near(a.p).filter(p=>walk(w,p))
   const first=choices.slice().sort((p,q)=>dist(q,social.flee.p)-dist(p,social.flee.p))[0]??a.p
   social.target=first
   const lesson=a.shelterLesson
   if(w.river?.schema>=3&&lesson&&!w.fixedRoutines){
    const target=withdrawToCover(w,a,social.flee,choices)
    social.target=target
    if(target!==first){
     lesson.uses++
     lesson.last={t:w.t,from:a.p,first,target,enemy:social.flee.id,cover:ground(w,target).guard}
     social.reason='上次受了伤，这次往'+ground(w,target).name+'撤，避开追击'
    }
   }
  }
  return {a,friend,e,...social}
 }
 let target=null,action='探索',hunter=a.kind==='wolf'||w.species?.[a.kind]?.diet==='predator'
 let food,water,shelter,store,pantrySite,shade,wood,stone
 let df=Infinity,dw=Infinity,dh=Infinity,ds=Infinity,dp=Infinity,dc=Infinity,dt=Infinity,dr=Infinity
 const legacy=archived(w),origin=a.p,mem=a.memory
 for(let i=0,n=mem.length;i<n;i++){
  const m=mem[i],p=m.p,d=dist(p,origin),k=m.k
  // Keep memory order as the tie breaker. The common terrain classes can
  // be processed once instead of testing every remembered item six times.
  switch(k){
   case 'farm':break
   case 'water':
    if(d<dw){dw=d;water=p}
    if(d<dc){dc=d;shade=p}
    break
   case 'tree':
    if(d<dt){dt=d;wood=p}
    if(d<dc){dc=d;shade=p}
    break
   case 'rock':if(d<dr){dr=d;stone=p}break
   case 'bean':if(d<df){df=d;food=p}break
   case 'house':{
    if(d<dh){dh=d;shelter=p}
    if(d<dc){dc=d;shade=p}
    if(d>=ds&&d>=dp)break
    const usable=publicStore(a,m)
    if(d<ds&&(legacy?w.build[p]?.kind==='store'&&(!w.build[p].clan||w.build[p].clan===a.tribe):usable)){ds=d;store=p}
    if(d<dp&&m.stock>0&&usable&&(!w.river||!m.how)){dp=d;pantrySite=p}
    break
   }
   default:{
    const c=w.custom[k]
    if(d<df&&c?.food){df=d;food=p}
    if(d<dw&&c?.water){dw=d;water=p}
    if(d<dh&&(k==='fire'||c?.warm)){dh=d;shelter=p}
   }
  }
 }
 if(w.species?.[a.kind]?.diet==='omnivore'&&prey&&a.food<60&&!valid(food))hunter=true
 if((e.heat||e.cold)&&a.hp<90&&a.food>22){
  const cooler=e.heat&&a.water<65&&valid(water)?water:shade
  const safe=e.heat?cooler:shelter
  if(valid(safe))return {a,e,friend,target:safe,action:e.heat?(safe===water?'饮水':'避暑'):'避寒',emergency:true}
 }
 const guided=!urgent&&directive(w,a,others,e)
 if(guided&&valid(guided.step))return {a,friend,e,target:guided.step,action:guided.act,enemy:guided.enemy,guided:true}
 if(guided?.gather&&valid(food))return {a,friend,e,target:food,action:'觅食'}
 let options={觅食:food,饮水:water,避寒:shelter,采木:wood,采石:stone,入仓:store,探索:null}
 const promise=a.exchange&&!urgent&&!threat&&!e.action&&a.food>=48&&a.water>=35&&a.hp>=40&&respond(w,a,others,store)
 if(promise)return {a,e,friend,store,commitment:true,...promise}
 let choice,decision,selected
 // Stagger routine policy evaluations in large worlds, independent of the camera.
 const pace=Math.min(24,Math.ceil(w.people.length/100))
 if(a.policy&&!a.policy.off&&(a.exchange||urgent||(w.river?.schema>=54?turnDue(w,a):
    pace<=1||a.policy.since>=w.t-1||w.t%pace===a.id%pace))){
  try{
   if(human){options.取粮=pantrySite;options.进食=a.bag?a.p:undefined}
   selected=decidePlan(w,a,others,e,options)
   choice=selected?.action;decision=selected?.decision
  }catch(err){
   stopInvalidPlan(w,a,err)
  }
 }
 if(w.river?.schema>=46&&urgent&&selected&&!e.action&&!threat){
  const resolved=considerMeal(w,a,urgent,selected)
  if(resolved)return resolved
 }
 if(urgent&&!['探索','觅食','饮水'].includes(choice))return urgent
 if(!urgent&&!threat&&a.refuge&&!choice&&(!e.thirst||a.water>=40)){
  const next=refugePlan(w,a,e,others)
  if(next)return next
 }
 if(e.action==='休息')return {a,friend,e,target:a.p,action:'休息'}
 if(e.action==='默认')choice=undefined
 else if(e.action==='探索'||valid(options[e.action]))choice=e.action
 if(threat&&!hunter){
  action='逃离';target=near(a.p).filter(p=>walk(w,p)).sort((p,q)=>dist(q,threat.p)-dist(p,threat.p))[0]
 }else if(e.thirst&&a.water<40&&valid(water)){action='饮水';target=water}
 else if(hunter){target=prey?.p;action=prey?'捕猎':'探索'}
 else if(choice){
  if(!e.action&&selected?.cooperate)return {a,e,friend,store,...selected,policyChoice:true}
  action=choice;target=e.action?options[choice]:selected?.target
 }
 else if((e.cold>0&&a.hp<86)&&valid(shelter)){action='避寒';target=shelter}
 else if(e.thirst&&a.water<Math.min(87,(a.habits.includes('找水')?72:53)+a.priorities.water)&&valid(water)){action='饮水';target=water}
 else if(a.food<65&&a.bag){action='进食';target=a.p}
 else if(w.demography&&human&&a.food<64&&dp<12){action='取粮';target=pantrySite}
 else if(a.food<62&&valid(store)&&a.memory.some(m=>m.p===store&&m.stock&&(!w.river||!m.how))){action='取粮';target=store}
 else if(!human||a.food<Math.min(77,56+a.priorities.food)||a.age<40){action='觅食';target=food}
 else if(a.bag>=(a.gear?.uses?capacity(a):a.trait==='互助'?1:2)&&valid(store)){action='入仓';target=store}
 else if(!w.crafts&&a.wood>=3&&a.stone&&!a.axe){action='制作';target=a.p}
 else if(a.wood>=4&&!a.built){action='建造';target=workSite(w,a,a.p)}
 else if(a.wood<4&&(!a.built||!a.axe||a.policy?.recipe)&&valid(options.采木)){action='采木';target=options.采木}
 else if(!a.stone&&!a.axe&&valid(options.采石)){action='采石';target=options.采石}
 else if(a.bag<capacity(a)){action='觅食';target=food}
 if(a.trait==='探索'&&a.food>78&&!choice&&a.built&&a.bag===0&&w.t%18<6)target=null
 if(!valid(target)){
  if(w.t%7===0||!walk(w,a.p+[-256,1,256,-1][a.dir]))a.dir=Math.floor(rand(w,a,3)*4)
  target=a.p+[-256,1,256,-1][a.dir];action='探索'
 }
 if(selected?.declined&&!e.action&&action==='探索')return {a,target,action,e,friend,store,reason:selected.declined}
 return {a,target,action,e,friend,prey,store,decision,policyChoice:!!choice&&choice===action&&!e.action}
}
function capacity(a){return 3+(a.gear?.uses>0?a.gear.extra:0)}
function advance(w,a,target,range,z){
 if(dist(a.p,target)<=range)return
 let first,least=Infinity
 // Preserve neighbour order for ties. Each cost includes the current queues
 // and terrain, so compute it once per neighbour, never in a sort callback.
 for(const p of near(a.p)){
  if(!walk(w,p))continue
  const cost=dist(p,target)+(a.trail?.includes(p)&&!(p===target&&w.river?.schema>=84&&counterReturn(w,a,z,p))?3:0)+hash(w.t,a.id,p)+(w.traffic?trafficCost(w,p):0)+
   (w.river?(walkCost(w,p)-1)*(a.bag||a.load?1.1:.65)-(w.river.roads[p]?.35:0):0)
  if(first===undefined||cost<least){least=cost;first=p}
 }
 if(first!==undefined){
  if(a.journey?.v&&w.river&&valid(target)&&dist(a.p,target)>1&&!z?.emergency){
   const memo=a.journey.route??={}
   if(Object.keys(memo.ground||{}).length>600)delete memo.ground
   const next=routeBySight(w,a,memo,target)
   if(dist(next,a.p)===1&&walk(w,next)){
    if(next!==first){
     a.journey.walks++
     a.journey.last={t:w.t,from:a.p,would:first,chosen:next,target}
     if(z)z.reason='改走另一条路 · '+w.river.versions[a.journey.v].name
    }
    first=next
   }
  }
  if(z&&!a.journey?.v&&a.routine?.route&&!z.learned&&!z.emergency&&!z.policyChoice&&!z.e.action&&range===0&&
     ['采木','采石','入仓','觅食','取粮','收割','运粮入仓'].includes(z.action)&&dist(first,target)>dist(a.p,target)){
   const q=visibleShortcut(a,target,p=>walk(w,p))
   if(q!==undefined&&q!==first&&dist(q,target)<dist(a.p,target)){
    first=q;z.learned='route';z.reason='以前走过冤枉路，这次沿看得见的路折返'
   }
  }
  const start=a.p
  if(moveTo(w,a,first)){
    if(a.journey?.last?.t===w.t&&a.p===a.journey.last.chosen)applied(w,a.journey.v,a.p,'改走另一条路')
    const path=a.trail||[];path.unshift(start);if(path.length>6)path.length=6;a.trail=path
   }
 }
}
function use(w,a,p,hours){
 w.used[p]=w.t+hours
 a.work=0
}
function settle(w,z){
 let {a,target:p,action,e,prey,store}=z
 a.from=a.p;a.act=action;a.goal=p
 if(a.assistedAt===w.t&&action==='取粮'){
  a.act='同行捎粮';z.policyChoice=false
  z.reason='身边有人从窗口捎了粮，不再重复排队'
  return
 }
 if(z.sleeping&&w.river?.schema>=17)overnight(w,a)
 if(z.sleeping||z.breather)return
 if(z.angling!=null){castLine(w,z,advance);return}
 if(z.agencyAction){
  if(z.thought?.life!==a.life||a.dead||a.hp<=0)return
  if(action==='传信'||action==='分食'){agencyContact(w,z);return}
  if(action==='移动'){
   z.agencyOk=!!(dist(a.p,p)===1&&walk(w,p)&&moveTo(w,a,p))
   if(z.agencyOk){
    const trail=a.trail||[];trail.unshift(a.from);if(trail.length>6)trail.length=6;a.trail=trail
   }
   return
  }
 }
 if(z.policyChoice)z.before=[a.food,a.water,a.bag,a.wood,a.stone]
 if((action==='探路'||action==='避战')&&z.policyChoice&&(w.river?.schema>=37||w.terrainTrial>=37)){
  if(dist(a.p,p)!==1||!walk(w,p)){z.policyChoice=false;return}
  if(moveTo(w,a,p)){
   if(action==='探路')noteScout(w,a,a.from)
   const path=a.trail||[];path.unshift(a.from);if(path.length>6)path.length=6;a.trail=path
  }else z.policyChoice=false
  return
 }
 if(action==='入仓'||action==='运粮入仓')z.stockBefore=w.build[p]?.stock
 if(z.cooperate){
  exchange(w,z,advance)
  if(action==='交接'&&!z.handoff){
   z.policyChoice=false
   z.reason='尚未完成当面交接，保留原来的计划'
  }
  return
 }
 if(w.species?.[a.kind]&&hunt(w,z,w.species[a.kind],walk))return
 if(z.toFamily){advance(w,a,p,1);deliver(w,a,z.toFamily);return}
 if(z.returning){
  if(dist(a.p,p)>1){
   const path=a.resupply??={blocked:[]},q=route(w,a,path,p)
   if(walk(w,q)&&q!==a.p)moveTo(w,a,q)
  }
  askMeal(w,a,z.returning)
  return
 }
 if(z.quiet!=null&&action==='修葺旧屋'){occupy(w,a,z,advance);return}
 if(z.refit){repairAction(w,a,z,advance);return}
 if(z.site){buildAction(w,a,z,advance);return}
 if(z.civic){arrive(w,a,z);return}
 if(z.crafting){make(w,a,z);return}
 if(z.forge){smelt(w,z);return}
 if(z.foe){advance(w,a,p,1);violence(w,a,z.foe,z.others);return}
 if(z.guided){
  if(z.recipient)outreach(w,a,z.recipient,action)
  if(dist(a.p,p)===1&&walk(w,p))moveTo(w,a,p)
  if(z.enemy)strike(w,a,z.enemy)
  return
 }
 if(z.research){
  if(a.interrupted&&a.project&&action.startsWith('试制')){
   trace(w,a,'intention','回到试验，接着此前 '+a.project.work+' 小时的进度继续')
   clearSlot(a,'interrupted')
  }
  advance(w,a,p,0);work(w,z);return
 }
 if(z.farmJob){
  if(action==='拾穗'&&a.p!==p){
   const path=a.resupply??={blocked:[]},q=route(w,a,path,p)
   if(walk(w,q)&&q!==a.p)moveTo(w,a,q)
  }else advance(w,a,p,action==='打水'?1:0,z)
  if(w.traffic&&w.build[p]?.kind==='store')atCounter(w,a,p,action,()=>settleFarm(w,a,p,action))
  else settleFarm(w,a,p,action)
  return
 }
 const range=['饮水','捕猎','避寒','避暑'].includes(action)?1:0
 if(z.emergency&&['取粮','觅食'].includes(action)&&a.p!==p){
  const path=a.resupply??={blocked:[]}
  const q=route(w,a,path,p)
  if(walk(w,q)&&q!==a.p){moveTo(w,a,q);path.stuck=0}
  else if((path.stuck=(path.stuck||0)+1)>=2){
   a.failedSupply={p,until:w.t+24}
   a.memory=a.memory.filter(m=>m.p!==p)
   clearSlot(a,'resupply')
  }
 }else advance(w,a,p,range,z)
 travel(w,a,z)
 if(dist(a.p,p)>range)return
 const k=item(w,p),b=w.build[p],v=w.custom[k]
 if(action==='捕猎'&&prey&&!prey.dead&&dist(a.p,prey.p)<=1){
  if(prey.hp<=0&&w.species?.[a.kind])return
  fed(w,a)
  hit(w,prey,a,w.species?.[a.kind]?.attack??28,'捕食')
  prey.hp-=w.species?.[a.kind]?.attack??28;prey.cause='捕食';a.food=Math.min(100,a.food+32);bite(w,a,'猎物')
 }
 if(action==='饮水'&&(tile(w,p)<3||v?.water)){if(a.water<100)sip(w,a);a.water=100;practice(w,a,'找水')}
 if(action==='进食'&&a.bag){
  const cook=w.crafts&&a.wood>1&&a.built
  if(cook)a.wood--
  a.food=Math.min(100,a.food+(cook?52:44));bite(w,a,'随身粮');a.bag--;if(!a.bag)clearSlot(a,'load')
 }
 if(action==='觅食'&&(k==='bean'||v?.food)){
  const packed=a.kind==='human'&&a.food>60&&a.bag<capacity(a)
  if(w.items[p]===parcel){
   if(collectGrain(w,a,p,packed)){
    if(packed)a.bag++
    else a.food=Math.min(100,a.food+45)
    bite(w,a,packed?'收起雁粮':'雁粮',p)
   }
  }else{
  const fruit=w.river?.agency&&a.kind==='human'&&k==='bean'&&!v?.food
  if(packed)a.bag+=fruit?practiceBatch(w,a,p,'bean',1,capacity(a)-a.bag):1
  else if(fruit)a.food+=practiceBatch(w,a,p,'bean',55,Math.max(0,100-a.food),'meal')
  else a.food=Math.min(100,a.food+(v?.food||50))
  if(k==='bean')bite(w,a,packed?'采下野果':'野果',p)
  else if(!packed)bite(w,a,'野外食物',p)
  if(w.river?.schema>=20&&!w.fixedRoutines)z.forageAt=p
  use(w,a,p,k==='bean'&&w.civic?wildRegrowth(w,p,w.civic.regrow):36);practice(w,a,'采食')
  }
 }
 if(a.kind!=='human')return
 if(action==='采木'&&k==='tree'||action==='采石'&&k==='rock'){
  if(a.working!==p){a.working=p;a.work=0}
  if(w.crafts&&(k==='tree'?a.wood>=9:a.stone>=6))return
  a.work+=(w.crafts?workEffort(w,a,k):a.axe?2:1)+(w.river?Math.max(0,ground(w,p).labor-1)*.6:0)
  if(a.work>=(w.crafts?4:2)){
   if(k==='tree'){a.gainedWood=w.river?.agency?practiceBatch(w,a,p,k,3,9-a.wood):Math.min(9-a.wood,2);a.wood+=a.gainedWood}
   else{a.gainedStone=w.river?.agency?practiceBatch(w,a,p,k,2,6-a.stone):Math.min(6-a.stone,1);a.stone+=a.gainedStone}
   if(w.river?.schema>=12&&w.crafts){
    if(k==='rock'&&a.gainedStone)sampleOre(w,a,p)
    if(a.smith?.charges)reinforce(w,a,k,k==='tree'?a.gainedWood:a.gainedStone)
   }
   if(w.crafts)produce(w,a,k,k==='tree'?a.gainedWood:a.gainedStone)
   else if(a.axe)a.axe--
   use(w,a,p,192);practice(w,a,action)
  }
 }
 if(!w.crafts&&action==='制作'&&a.wood&&a.stone){
  if(!a.taught&&rand(w,a,123)>(a.habits.includes('制作石斧')?.85:.35)){a.act='摸索石斧做法';return}
  a.wood--;a.stone--;a.axe=12;a.taught=true;practice(w,a,'制作石斧')
 }
 if(action==='建造'&&!k&&(!b||b.kind==='work')&&a.wood>=4&&(!w.river||tile(w,p)>=4&&!w.river.roads[p])){
  const site=w.build[p]??={kind:'work',hours:0,by:a.id,result:valid(store)?'home':'store',stock:0}
  if(++site.hours>=3){
   a.wood-=4;site.kind=site.result;site.by=a.id;a.built=true
   if(w.demography&&site.kind==='home')a.home=p
   story(w,a,'建成'+names[site.kind],'build')
  }
 }else if(action==='建造'&&(!b||b.kind!=='work'))advance(w,a,near(p).find(q=>walk(w,q)&&!w.build[q]&&!item(w,q))??p,0)
 if(b?.kind==='store'&&(action==='入仓'||action==='取粮')){
  atCounter(w,a,p,action,()=>{
   if(action==='入仓'&&a.bag&&(!b.clan||b.clan===a.tribe)){
    const count=a.bag-(a.routine?.food&&!a.load&&a.bag>1?1:0)
    if(w.river?.schema>=32&&a.seedTrip&&returnSeedTrip(w,z,b,count))return
    changeStock(w,b,count,'普通入仓',a.name);story(w,a,'存入 '+count+' 份粮食','trade');a.bag-=count
    if(a.gear?.uses)a.gear.uses--
   }
   if(action==='取粮'&&b.stock){
    if(!pantry(w,a,b,p)){
     if(w.demography)a.failedSupply={p,until:w.t+5}
     a.act='等待领粮许可';return
    }
    changeStock(w,b,-1,b.entries[0].stolen?'偷取':'居民取用',a.name)
    a.food=Math.min(100,a.food+45);bite(w,a,'仓粮',p);story(w,a,'从粮仓取粮','trade')
    if(w.demography&&!a.bag&&!b.entries[0].stolen&&(!b.clan||b.clan===a.tribe)&&b.stock>=9){
     changeStock(w,b,-1,'携带干粮',a.name);a.bag++
     a.familyNote='从有余粮的仓里带了一份干粮，留给远行或家人'
    }
    if(w.river?.schema>=23)z.storeAt=p
    if(w.river?.schema>=4)markMeal(w,a,p,b.stock)
    if(b.entries[0].stolen&&b.clan)reportTheft(w,a,b.clan,p,1)
   }
  })
  if(a.act==='等待领粮许可'||a.lastTransit?.t===w.t&&a.lastTransit.result==='排队')return
 }
 let recipe=a.policy?.recipe
 if(recipe&&!a.gear?.uses&&a.wood>=recipe.wood&&a.stone>=recipe.stone){
  if((a.craft=(a.craft||0)+1)>=recipe.hours){
   a.wood-=recipe.wood;a.stone-=recipe.stone;a.gear={...recipe};a.craft=0
   story(w,a,'试制成功 · '+recipe.name,'invent')
  }
 }
 if(a.policy?.practiced&&!a.policy.off)practice(w,a,a.policy.name)
}
function queue(w,a,cause){
 if(w.epoch)return incident(w,a,cause)
 if(!['human','sprout'].includes(a.kind)||w.requests.length>=Math.min(96,12+(w.people.length>>4))||w.requests.some(r=>r.id===a.id&&r.life===a.life&&r.method===a.method&&r.cause===cause))return
 w.requests.push({id:a.id,life:a.life,t:w.t,cause,method:a.method})
}
export function revive(w,a,v,key){
 if(!a.dead||!v||a.bag<v.cost||(a.revives[key]||0)>=v.times)return false
 let p=v.p==='here'?a.p:v.p
 if(!walk(w,p))return false
 a.revives[key]=(a.revives[key]||0)+1;a.bag-=v.cost
 clearSlot(a,'guide')
 if(w.river?.schema>=62&&w.river.play!=='sandbox'){
  clearSlot(a,'heardRite');clearSlot(a,'ritualWish')
  if(v.memory==='none'){clearSlot(a,'festival');clearSlot(a,'customs')}
 }
 if(w.river?.schema>=13){
  clearSlot(a,'sailing');clearSlot(a,'boatJob')
  if(v.memory==='none')clearSlot(a,'boatSkill')
 }
 if(w.river?.schema>=16&&valid(a.home)){
  const house=w.build[a.home]
  // Nobody loses their home because a former occupant was brought back.
  if(house?.kind!=='home'||house.restored?.t>=a.deathT){
   clearSlot(a,'home');a.built=false
  }
  clearSlot(a,'lodging')
 }
 if(w.river?.schema>=18)clearSlot(a,'assistance')
 if(w.river?.schema>=19&&a.fishing){
  if(v.memory==='none')clearSlot(a,'fishing')
  else {
   a.fishing.life=a.life+1
   if(w.river.schema>=20&&!w.fixedRoutines){
    for(const key of ['v','checked','pause','feedback','decisions','walk','turn','run','foodRoad'])delete a.fishing[key]
    if(v.memory!=='all')for(const key of ['places','saved','dry','routes','foodRoads'])delete a.fishing[key]
   }
   delete a.fishing.rest
   if(v.memory!=='all')a.fishing.lessons=[{},{}]
  }
 }
 if(a.wayfinding)clearSlot(a,'wayfinding')
 if(a.aftermath)delete a.aftermath
 nextLife(a,v.memory==='none')
 if(v.memory==='none'){
  clearSlot(a,'hand')
  if(w.river?.schema>=3)for(const k of ['tillage','fieldTeacher','farmLesson','cultivation','shelterLesson'])clearSlot(a,k)
 }
 w.requests=w.requests.filter(r=>r.id!==a.id)
 if(w.river?.schema>=4&&v.memory!=='all'){clearSlot(a,'receipts');clearSlot(a,'relief')}
 if(w.river?.schema>=7){clearSlot(a,'assistedAt');clearSlot(a,'triedSign');if(a.relief)a.relief.trip=null}
 if(v.memory!=='all'){a.memory=[];a.trail=[];a.goal=null;a.working=null;a.stories=[]}
 if(v.memory==='none'){a.skills=[];a.habits=[];a.policy=null;a.taught=false;a.method='root';a.priorities={food:0,water:0};delete a.links;delete a.cases;delete a.tribe}
 Object.assign(a,{dead:false,hp:v.hp,food:80,water:80,age:75,life:a.life+1,start:w.t,p,from:p,act:'复活',cause:''})
 if(w.river?.agency)renewal(w,a,v.memory)
 if(a.footmarks)reviveReturns(a,v.memory)
 if(a.hand?.shore||a.hand?.job?.hungry)reviveShore(a,v.memory)
 if(a.hand?.iceHunt)reviveWinter(a,v.memory)
 invalidateRoster(w)
 story(w,a,'第 '+a.life+' 次生命 · 消耗 '+v.cost+' 颗豆子','revive')
 return true
}
export function death(w,a,cause,e=effect(w,a)){
 if(a.dead)return
 if(e.immortal){a.hp=100;return}
 if(a.wayfinding)wayDeath(w,a,cause)
 if(w.river?.schema>=32&&a.seedTrip)closeSeedTrip(w,a)
 if(a.footmarks?.trip)closeReturn(w,a)
 finishLife(w,a)
 leaveTool(w,a)
 a.dead=true;a.cause=cause;a.act='死亡';a.deathT=w.t
 if(a.refuge)reviewJourney(w,a)
 if(a.kind==='human')recordDeath(w,cause)
 w.lost.push({t:w.t,id:a.id,life:a.life,hours:w.t-a.start,cause,name:a.name,method:a.method,policy:a.policy?.name})
 story(w,a,cause+' · 活了 '+(w.t-a.start)+' 小时','death')
 queue(w,a,cause)
 if(e.revive)revive(w,a,e.revive,e.reviveId)
}
export function install(w,proposal){
 checkScope(proposal.scope)
 const prior=proposal.replace?w.rules.find(v=>v.id===proposal.replace&&!v.off):null
 if(proposal.replace&&!prior)throw Error('原规则已被更换或停用，请重新选择')
 if(w.rules.filter(r=>r!==prior&&!r.off&&(!r.end||w.t<r.end)).length>=24&&proposal.duration!==1)throw Error('请先停用不再需要的规则')
 const r={...proposal,id:'r'+ (w.revision+1),start:w.t,end:proposal.duration?w.t+proposal.duration:0,effects:{}}
 refresh(w,r,true,add)
 if(prior){
  prior.off=true;prior.effects={}
  for(const a of w.people)if(a.revives[prior.id])a.revives[r.id]=a.revives[prior.id]
 }
 w.revision++
 w.rules.push(r);log(w,'生效 · '+r.name,0,'rule')
 return r
}
export function tick(w,decide=plan,before){
 w.t++
 if(w.river?.agency)beginWork(w)
 startCensus(w)
 before?.(w)
 if(w.river){ice(w);traceMiracles(w)}
 for(const r of w.rules)if(!r.off)try{refresh(w,r,false,add)}catch(err){r.off=true;r.effects={};log(w,r.name+' 已隔离 · '+err.message,0,'error')}
 for(const p in w.used)if(w.t>=w.used[p]&&!w.rules.some(r=>!r.off&&r.effects.regen===false&&within(r.scope,+p)))delete w.used[p]
 const live=activeResidents(w)
 if(w.river?.schema>=54)beginShift(w,live.length)
 const buildings=cycle(w)
 if(w.river?.schema>=16)countHomes(w,live,buildings)
 if(!live.length){
  beginTraffic(w,[])
  census(w,live)
  if(w.civic){meet(w,[],()=>[]);settleCouncil(w)}
  endTraffic(w)
  closeCraft(w);if(w.river)runContest(w);return
 }
 const shift=w.t%live.length
 const actors=live.slice(shift).concat(live.slice(0,shift))
 if(w.river){
  const pace=live.length<128?1:live.length<330?3:live.length<760?4:live.length<1600?6:8
  const quiet=w.river.schema>=2&&w.t>=24&&!actors.some(b=>b.kind==='wolf'||w.species?.[b.kind]?.diet==='predator')
  for(const a of actors)a.resume=(quiet&&restPlan(w,a))||proceed(w,a,pace)
 }
 observe(w,actors)
 const around=neighbourhood(actors),contacts=[]
 // Deliberation shares an immutable spatial snapshot until the first move.
 // Households below are evaluated after movement and query positions again.
 const nearby=a=>contacts[a.id]??=around(a,true)
 communities(w,actors,nearby)
 if(w.civic)meet(w,actors,nearby,buildings)
 if(w.river)reviewSites(w)
 if(w.river)devotion(w,actors,nearby)
 const plans=actors.map(a=>{
  if(a.resume&&(a.duty||a.construction||a.boatJob||a.intentAt.tribe!==(a.tribe||0))){a.resume=undefined;see(w,a)}
  if(a.resume){
   const z=a.resume;a.resume=undefined
   return z
  }
  const others=nearby(a)
  const choice=decide(w,a,others)
  if(choice.commitment||choice.cooperate)return choice
  if(w.river&&a.suggestion){
   const voice=listenPlan(w,a,choice)
   if(voice)return voice
  }
  if(a.construction&&w.river){
   const work=buildPlan(w,a,choice)
   if(work)return work
  }
  if(a.boatJob&&w.river){
   const repair=repairPlan(w,a,choice)
   if(repair)return repair
  }
  const duty=w.civic&&commission(w,a,choice)
  if(duty)return duty
  if(w.river?.schema>=41){
   const trip=seekMarket(w,a,choice,others)
   if(trip)return trip
  }
  if(w.river?.schema>=34&&w.river.customs){
   const offer=fillMarket(w,a,choice)
   if(offer)return offer
  }
  if(w.river){
   const check=inspectPlan(w,a,choice)
   if(check)return check
  }
  if(w.river?.schema>=28){
   const ask=seekSharing(w,a,choice,others)
   if(ask)return ask
  }
  const care=carePlan(w,a,choice,others)
  if(care!==choice)return care
  const work=craftPlan(w,a,farmPlan(w,a,choice,others),others)
  if(w.river?.schema>=19&&a.food<58){
   const fishing=chooseBank(w,a,work)
   if(fishing!==work)return fishing
  }
  if(w.river?.schema>=49){
   const returning=planReturn(w,a,work,others)
   if(returning)return returning
  }
  if(w.river?.homes&&(work.action==='建造'||w.river.schema>=17&&a.lodging?.away>=3)){
   const move=settleInstead(w,a,work)
   if(move!==work)return move
  }
  return prepare(w,a,w.river?.schema>=12&&a.smith?prospect(w,a,work,others):work)
 })
 if(w.river?.schema>=62)festivalShift(w,plans,nearby)
 if(w.river?.agency)agencyPlans(w,plans,nearby)
 if(w.traffic){
  if(w.epoch===1)for(let i=0;i<plans.length;i++)plans[i]=divert(w,plans[i])
  beginTraffic(w,plans,buildings)
 }
 if(w.epoch)for(const z of plans)recordIntent(w,z)
 for(const {a,friend,policyChoice} of plans)share(w,a,friend,policyChoice)
 for(const z of plans){
  const before=w.civic&&z.a.kind==='human'?[z.a.bag,z.a.wood,z.a.stone,z.a.hand?.made||0]:null
  const startFood=z.a.food
  const previous=z.agencyAction&&z.thought?[startFood,z.a.water,z.a.bag,z.a.wood,z.a.stone]:null
  settle(w,z)
  if(z.a.agency?.aim&&before)observeTask(z,before[0])
  if(previous)witness(w,z,previous)
  // Only this action's own intake. A packed bean or a gift received before
  // or after settlement cannot turn an unsuccessful search into a meal.
  if(w.river?.schema>=63&&z.a.footmarks?.trip&&z.a.food>startFood)z.returnAte=z.a.food-startFood
  if(w.river?.schema>=46&&z.a.policy?.junction?.pending)recordJunction(w,z,startFood)
  if(z.marketWork||w.river?.customs&&z.action==='交存材料')afterMarketWork(w,z,before)
  if(w.river?.schema>=32&&z.a.seedTrip)afterSeedTrip(w,z,before)
  if(z.routeNote||z.a.wayfinding)afterWay(w,z,startFood,before?.[0])
  if(z.a.refuge)reviewJourney(w,z.a)
  if(z.a.lastTransit?.t===w.t&&z.a.lastTransit.result==='排队'){
   z.reason='前面有人，等待'+z.action+'，已等 '+z.a.lastTransit.wait+' 小时'
   z.policyChoice=false
  }
  if(before)recognize(w,z,before)
  markAction(w,z.a,z)
  if(z.policyChoice&&z.a.policy){
   const policy=z.a.policy
   if(z.decision?.state)policy.state=z.decision.state
   if(!policy.uses)story(w,z.a,'第一次采用「'+policy.name+'」 · '+z.action,'policy')
   policy.uses=(policy.uses||0)+1;policy.lastAction=z.action;policy.lastAt=w.t
   z.reason=typeof z.decision?.reason==='string'?z.decision.reason.slice(0,90):'采用「'+policy.name+'」的判断'
  }
  if(z.a.mind){
   const m=z.a.mind
   m.reason=z.reason||({逃离:'附近有捕食者',避开撞击:'刚刚目睹陨石坠落',避暑:'酷热中寻找阴凉处',避寒:'寒冷已经损伤体力',饮水:'口渴且知道附近的水源',取粮:'记得附近粮仓有存粮',进食:'随身带着食物',持针辨向:'已制成指向针，目标还在远处'})[z.action]||
    (z.a.guide?.reason||null)||(z.research?'正在验证手边的材料':z.guided?'接受了指引':null)
  }
 }
 if(w.river?.schema>=19&&w.river.fishing)learnByWater(w,plans)
 if(w.river?.schema>=18)neighbours(w,plans)
 let pop=live.length
 for(const z of plans){
  const {a,friend}=z
  if(w.river?.schema>=49&&a.footmarks&&(a.footmarks.trip||a.fed&&a.fed!==a.footmarks.fed))settleReturn(w,z)
  const e=effect(w,a)
  if(!e.ageless||a.age<(w.demography&&a.kind==='human'?126:100))a.age++
  a.food=Math.max(0,a.food-(e.hunger??(a.kind==='wolf'?.65:a.kind==='human'?z.sleeping?.7:1.1:1.35)))
  a.water=e.thirst?Math.max(0,a.water-e.thirst):Math.min(100,a.water+1)
  if(w.crafts&&a.built&&a.wood>1&&a.kind==='human'&&w.t%24===18){
   a.wood--;a.warmUntil=w.t+12
  }
  let cold=e.cold&&!(a.warmUntil>w.t)&&!([a.p,...near(a.p)].some(p=>['home','store'].includes(w.build[p]?.kind)||item(w,p)==='fire'||w.custom[item(w,p)]?.warm))
  const heat=e.heat&&![a.p,...near(a.p)].some(p=>tile(w,p)<3||item(w,p)==='tree'||['home','store'].includes(w.build[p]?.kind))
  const reason=a.hp<=0?a.cause||'受伤':!a.food?'饥饿':!a.water?'口渴':cold?'冻伤':heat?'中暑':!e.ageless&&a.age>=lifespan(w,a)?'衰老':''
  const hpBefore=a.hp
  if(reason)a.hp-=reason==='冻伤'?e.cold:reason==='中暑'?e.heat:reason==='衰老'?100:reason==='饥饿'&&a.kind==='human'?4:6
  else a.hp=Math.min(100,a.hp+1)
  observeResult(w,a,z)
  if(w.river?.agency)agencyResult(w,z)
  if(a.hp<=0){death(w,a,reason,e);if(a.dead)pop--;continue}
  for(const key of ['food','water'])if(a[key]<22&&a.priorities[key]<18&&(!a.lastLearn||w.t-a.lastLearn>18)){
   a.priorities[key]+=6;a.lastLearn=w.t
   story(w,a,'经历'+(key==='food'?'饥饿，提前觅食':'口渴，提前找水')+' · 阈值增加 '+a.priorities[key],'adapt')
  }
  if(w.epoch){
   if(w.epoch>=2)healthIncident(w,a)
   if(w.epoch===1&&a.hp<65||a.food<22||a.water<22){
    const cause=reason||(a.food<22?'饥饿':a.water<22?'口渴':'寻找补给')
    incident(w,a,cause,{hurt:Math.max(0,hpBefore-a.hp)})
   }
   const stop=a.lastTransit
   if(stop?.t===w.t&&['改道','无粮','无权领用','目标消失'].includes(stop.result))
    incident(w,a,'取用受阻',{keep:true,penalty:Math.min(36,8+(stop.wait||0)*4),
     detail:stop.action+' · '+stop.result+'，等待 '+(stop.wait||0)+' 小时'})
  }else{
   if(a.hp<65||a.food<23||a.water<24)queue(w,a,reason||'寻找补给')
   if(a.kind==='human'&&a.bag>=2&&!a.gear)queue(w,a,'搬运困难')
  }
  if(pop<MAX_LIVE&&(!w.demography||a.kind!=='human')&&a.kind!=='sprout'&&friend&&!friend.dead&&dist(a.p,friend.p)<=2&&!kin(a,friend)&&
   [a,friend].every(b=>b.food>=72&&b.hp>=70&&b.age>125&&(!b.childAt||w.t-b.childAt>190))&&rand(w,a,77)<.055){
    a.food-=21;friend.food-=21;a.childAt=friend.childAt=w.t
    add(w,a.kind,a.p,[a,friend]);pop++
  }
 }
 if(w.demography){
  households(w,actors,around,add,pop)
  census(w,w.people)
 }
 if(w.civic)settleCouncil(w)
 endTraffic(w)
 closeCraft(w)
 if(w.river)runContest(w)
 w.requests=w.requests.filter(r=>{
  const a=w.people[r.id-1]?.id===r.id?w.people[r.id-1]:w.people.find(p=>p.id===r.id)
  if(w.epoch)return stillRelevant(w,a,r)
  if(!a||a.life!==r.life||r.method!=null&&r.method!==a.method||w.t-r.t>=144)return false
  if(a.dead)return a.cause===r.cause
  return r.cause==='搬运困难'?a.bag>=2&&!a.gear:a.hp<65||a.water<30||a.food<30
 })
}
