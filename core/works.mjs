import {cross,serviceCandidate} from './boats.mjs'
import {surveyDrought,canalIntact,openCanal,breach} from './canals.mjs'
import {clearSlot} from './roster.mjs'
// Public works are jobs, not a drawing tool. The council can promise more than it
// owns, but only real wood, stone, specialist time and a surviving site finish a job.
import {tile,item,dist,valid,near,hash} from './web/land.js'
import {log} from './rules.mjs'
import {storyBridge,atCounter} from './traffic.mjs'
import {ring} from './expedition.mjs'
import {changeStock} from './stockbook.mjs'
import {takeMaterials,finishMaterials} from './merchant.mjs'
import {stranded} from './crossing.mjs'
import {usedTechnology} from './ages.mjs'
import {discuss,hearWorks,zoning} from './surveyors.mjs'
import {roadStep,checkRoads,reportedLanes} from './road-use.mjs'
import {checkWorkDuty,proposeSecondSigner,canCollect,issuedWorkOrder} from './works-duty.mjs'
const works={
 铺路:[2,0,5],拓宽:[2,1,6],分仓:[5,1,9],架桥:[6,2,12],渡船:[4,0,9],迁居:[4,0,12],修渠:[3,1,8]
}
const pass=p=>p>=3&&p<7
const each=(w,g)=>g.members.map(id=>w.people[id-1]).filter(a=>a&&!a.dead&&a.tribe===g.id)
const man=(w,id)=>w.people[id-1]
const waterway=j=>j.kind==='架桥'||j.kind==='渡船'
const tool=(w,a,stone=false)=>a.hand?.known.some(k=>w.crafts.patterns[k-1]&&(!stone||w.crafts.patterns[k-1].stone))
const vacant=(w,p)=>valid(p)&&tile(w,p)>=4&&tile(w,p)<7&&!w.build[p]&&!item(w,p)&&!w.river.roads[p]
const capable=(w,a,kind)=>kind==='铺路'||kind==='迁居'||tool(w,a,kind==='架桥'||kind==='拓宽')
const sent=(w,j)=>j.crew.filter(id=>{const a=man(w,id);return !a.dead&&a.tribe===j.g&&a.construction===j.id})
const state=(w,j,msg)=>{
 const s=w.civic.groups[j.g]
 log(w,(s?.name||'河谷')+' · '+msg,j.by,'works',j.p).detail={work:j.id,kind:j.kind,status:j.status,g:j.g}
}
export function ask(w,g,voters,proposal,risk=0){
 const votes={yes:[],no:[],reasons:[]}
 for(const a of voters){
  if(a.dead||a.tribe!==g.id||dist(a.p,g.p)>9||a.age<48||a.guide||a.duty)continue
  const family=a.youngest&&man(w,a.youngest)
  const scarce=family&&!family.dead&&dist(family.p,a.p)<=5&&family.food<44
  const safety=a.trait==='储备'
  const transport=a.role==='运粮人'||a.role==='商旅'||a.lastTransit?.wait>0
  const want=proposal==='保种粮'?safety||scarce:proposal==='迁居'?a.trait==='探索':proposal==='接管'?g.low>1&&!safety:transport||a.trait==='互助'
  const accept=a.food>=42&&!scarce&&hash(w.seed+a.id,w.t,proposal.length)<.64+(want?.24:0)-(safety?.14:0)-risk
  ;(accept?votes.yes:votes.no).push(a.id)
  if(votes.reasons.length<9)votes.reasons.push([a.id,accept,accept?(transport?'常在路上受阻':want?'家人和伙伴用得上':'愿出一份力'):(scarce?'先照顾挨饿的孩子':safety?'想留些过冬物资':'不愿耽误手头工作')])
 }
 return votes
}
function end(w,j,why){
 j.status=why?'停工':'落成'
 if(w.river?.schema>=61)finishMaterials(w,j)
 j.reason=why||'材料和人手到齐';j.end=w.t
 for(const id of j.crew)if(man(w,id)?.construction===j.id){clearSlot(man(w,id),'construction');clearSlot(man(w,id),'jobPath')}
 const g=w.civic.groups[j.g]
 if(g?.project===j.id)delete g.project
 if(g)g.lastBuild=w.t
 delete w.river.pendingWorks[j.id]
 state(w,j,j.kind+j.status+'。'+(why||'用了 '+j.wood+' 木、'+j.stone+' 石和 '+j.labor+' 工时'))
 if(j.survey)hearWorks(w,g,j)
}
function feasible(w,j){
 if(waterway(j))return j.path.every(q=>tile(w,q)<3&&!w.build[q])
 if(j.kind==='拓宽')return !!w.traffic.points[j.p]
 if(j.kind==='铺路')return j.path.every(q=>pass(tile(w,q))&&!w.build[q]&&!w.traffic.bridges[q])
 if(j.kind==='修渠')return w.build[j.p]?.kind==='field'&&(!(w.river.schema>=13)||canalIntact(w,j))
 return vacant(w,j.p)
}
export function petition(w,g,kind,p,voters,why,path=[p]){
 if(g.project||!Object.hasOwn(works,kind)||!valid(p))return
 const r=w.river
 r.pendingWorks??={}
 const {yes,no,reasons}=ask(w,g,voters,kind)
 const teacher=voters.find(a=>yes.includes(a.id)&&capable(w,a,kind))
 const crew=yes.filter(id=>!man(w,id).construction&&!man(w,id).project)
 if(teacher&&crew.includes(teacher.id))crew.sort((a,b)=>Number(b===teacher.id)-Number(a===teacher.id))
 const [wood,stone,required]=works[kind]
 const j={id:++r.seq,kind,p,path,by:voters[0]?.id||0,g:g.id,home:g.p,why,yes,no,reasons,crew:crew.slice(0,3),teacher:teacher?.id,
  t:w.t,labor:0,wood,stone,required,paid:false,status:'表决',contributions:{},uses:0,benefits:0,observations:[]}
 if(kind==='修渠'&&r.schema>=13)j.required+=2*Math.max(0,path.length-4)
 const reject=yes.length<2||yes.length<no.length?'未获多数同意':!teacher||!crew.includes(teacher.id)?'没有愿意动手的熟练工':!feasible(w,j)?'选址已变':''
 if(reject){
  j.status='搁置';j.reason=reject;j.end=w.t;g.lastBuild=w.t
  ring(r.councils,{t:w.t,g:g.id,proposal:kind,yes,no,why,outcome:reject},60)
  if(!g.rejected||g.rejected!==reject)state(w,j,kind+'没有开工，'+reject)
  g.rejected=reject;return j
 }
 j.status='备料';g.project=j.id
 r.pendingWorks[j.id]=r.works.length
 r.works.push(j)
 for(const id of j.crew)man(w,id).construction=j.id
 state(w,j,man(w,j.by).name+'提议'+kind+'。'+why+'。赞成 '+yes.length+' 人，反对 '+no.length+' 人。')
 if(r.schema>=84&&g.workDuty)proposeSecondSigner(w,g,j,voters,ask)
 return j
}
function chooseFord(w,voters){
 for(const a of voters){
  if(!a.hand?.known.length)continue
  for(const m of a.memory){
   if(m.k!=='water'||w.t-m.t>40||tile(w,m.p)>=3||m.source)continue
   const p=m.p
   if(dist(p,a.p)>6)continue
   for(const dir of [1,256]){
    if(!pass(tile(w,p-dir))||dist(p,p-dir)!==1)continue
    const path=[p]
    while(path.length<=3&&!pass(tile(w,p+dir*path.length)))path.push(p+dir*path.length)
    if(path.length<=3&&path.every(q=>valid(q)&&tile(w,q)<3&&dist(a.p,q)<=a.sight)&&dist(a.p,p+dir*path.length)<=a.sight)
     return {p,path,kind:path.length===1&&tool(w,a,true)?'架桥':'渡船',who:a.id}
   }
  }
 }
}
function propose(w,g){
 if(g.members.length<3||g.lastBuild>w.t-36||g.project||!g.stores.length)return
 const b=w.build[g.p]
 if(!b||b.kind!=='store'||b.clan!==g.id||b.stock<1)return
 const local=each(w,g).filter(a=>dist(a.p,g.p)<=9&&a.age>=48&&a.food>42&&!a.duty&&!a.guide&&!a.construction)
 if(local.length<2)return
 const options=zoning(w)&&!w.fixedRoutines?new Map():null
 const lanes=options&&w.river.schema>=81?reportedLanes(w,g):null
 let path=[],crowd,water,gate,remote,road=-1
 for(const a of local){
  if(dist(a.p,g.p)>4&&vacant(w,a.p))remote=a.p
  if(a.lastTransit?.wait>1&&w.t-a.lastTransit.t<24)crowd=a.lastTransit.p
  for(const p of near(a.p)){
   if(w.traffic.points[p]?.queue.length>1)gate=p
   if(w.build[p]?.kind==='field'&&w.build[p].moisture<16&&!w.build[p].ditch)water=p
   const traffic=w.traffic.wear[p]||0
   if(options&&(traffic>=6||lanes?.has(p)&&traffic>=3)&&vacant(w,p)&&!options.has(p))options.set(p,{p,traffic,who:a.id})
   if(traffic<=road||traffic<6||!vacant(w,p))continue
   path=[p,...near(p).filter(q=>vacant(w,q)&&w.traffic.wear[q]>=3).slice(0,2)];road=traffic
  }
 }
 if(options){
  const sites=[]
  const add=(kind,p,why,pressure,route,who)=>{
   const observer=who||local.find(a=>dist(a.p,p)<=(a.sight||4))?.id
   if(observer)sites.push({kind,p,why,pressure,path:route,who:observer})
  }
  if((g.broken||Object.keys(g.known).length||g.scarcity>=6)&&b.wood>=4&&!(g.lastFord>w.t-200)){
   const ford=chooseFord(w,local)
   if(ford)add(ford.kind,ford.p,'商旅找到了可以过河的浅水面',crowd!=null||g.low>0,ford.path,ford.who)
  }
  if(gate!=null&&w.traffic.points[gate].capacity<4)add('拓宽',gate,'排队妨碍运粮',true)
  if(w.river.schema>=13){
   const plan=b.wood>=3&&surveyDrought(w,local)
   if(plan)add('修渠',plan.p,'看见田地缺水，从岸边开渠可灌到 '+plan.affected+' 块田',true,plan.path,plan.who)
  }else if(water!=null&&b.wood>=3&&local.some(a=>a.memory.some(m=>m.k==='water'&&!m.source&&w.t-m.t<72&&dist(m.p,water)<=5)))
   add('修渠',water,'田地干涸，附近有人见到水源',true)
  if(remote!=null&&(crowd!=null||g.members.length>=g.stores.length*13||g.scarcity>32)&&b.wood>=4)
   add(g.scarcity>32?'迁居':'分仓',remote,g.scarcity>32?'营地接连缺粮，几家人想换个地方':'仓库离住处太远，送粮要走两趟',g.low>0||crowd!=null)
  if(path.length&&b.wood>=2){
   // A recent delivery can prompt an inspection beyond the four adjacent
   // neighbours. Still require a present witness in sight of the exact tile.
   if(lanes)for(const p of lanes.keys()){
    if(options.has(p))continue
    const witness=local.find(a=>dist(a.p,p)<=(a.sight||4))
    if(!witness)continue
    const traffic=w.traffic.wear[p]||0
    if(traffic>=3&&vacant(w,p))options.set(p,{p,traffic,who:witness.id,report:true})
   }
   const choices=[...options.values()].sort((a,b)=>b.traffic-a.traffic)
   const streets=[]
   for(const {p,traffic,who,report} of choices){
    if(traffic<6||report)continue
    if(streets.some(q=>dist(p,q)<3))continue
    const way=[p,...near(p).filter(q=>vacant(w,q)&&w.traffic.wear[q]>=3).slice(0,2)]
    add('铺路',p,'行人常走这里，路面已有车辙',traffic>=18,way,who)
    streets.push(p)
    if(streets.length>=3)break
   }
   if(lanes?.size){
    const planned=sites.filter(x=>x.kind==='铺路').flatMap(x=>x.path)
    let extra=0
    for(const {p,traffic,who} of choices.filter(q=>lanes.has(q.p)).sort((a,b)=>lanes.get(b.p)-lanes.get(a.p))){
     if(planned.includes(p))continue
     const witness=man(w,who)
     const way=[p,...near(p).filter(q=>dist(witness.p,q)<=(witness.sight||4)&&!planned.includes(q)&&vacant(w,q)&&w.traffic.wear[q]>=3).slice(0,2)]
     add('铺路',p,'送货者报过这条路，乡邻在附近查看了地面',traffic>=18,way,who)
     planned.push(...way)
     if(++extra>=2)break
    }
   }
  }
  return discuss(w,g,local,sites,works,capable,petition)
 }
 if((g.broken||Object.keys(g.known).length||g.scarcity>=6)&&b.wood>=4){
  const j=chooseFord(w,local)
  if(j&&!(g.lastFord>w.t-200))return petition(w,g,j.kind,j.p,local,'往返要绕水路，商旅希望有另一处过河点',j.path)
 }
 if(gate!=null&&w.traffic.points[gate].capacity<4)return petition(w,g,'拓宽',gate,local,'排队妨碍运粮')
 if(w.river.schema>=13&&b.wood>=3&&!w.fixedRoutines){
  const plan=surveyDrought(w,local)
  if(plan)return petition(w,g,'修渠',plan.p,local,'田地接连缺水，附近能引泉灌田',plan.path)
 }
 if(!(w.river.schema>=13)&&water!=null&&b.wood>=3&&local.some(a=>a.memory.some(m=>m.k==='water'&&dist(m.p,water)<=5)))
  return petition(w,g,'修渠',water,local,'田地干涸，附近有人发现水源')
 if(remote!=null&&(crowd!=null||g.members.length>=g.stores.length*13||g.scarcity>32)&&b.wood>=4)
  return petition(w,g,g.scarcity>32?'迁居':'分仓',remote,local,g.scarcity>32?'营地接连缺粮，几家人想换个地方':'仓库离住处很远，送粮要走两趟')
 if(path.length&&b.wood>=2)return petition(w,g,'铺路',path[0],local,'脚下的土已被来往的行人踩实',path)
}
// A ferry is maintained on site. A villager who repeatedly used it can
// learn from the crew, but reading a message never makes a shipwright.
export function serviceFerries(w){
 const r=w.river,seen=new Set(),busy=new Set()
 for(const p in r.ferries){
  const boat=r.ferries[p]
  if(!boat||seen.has(boat.id))continue
  seen.add(boat.id)
  const j=r.works[boat.ix??r.useIndex?.[p]]
  if(!j||j.status!=='落成'||j.id!==boat.id)continue
  const elapsed=w.t-(j.serviced??j.end)
  if(elapsed<168)continue
  const g=w.civic.groups[j.g]
  const keeper=g&&!g.extinct&&each(w,g).find(a=>a.food>48&&a.hp>55&&a.wood>=1&&!a.guide&&!a.duty&&!a.construction&&!busy.has(a.id)&&
   ((j.crew.includes(a.id)&&(!(w.river.schema>=13)||j.contributions[a.id]&&j.lives?.[a.id]===a.life))||a.boatSkill?.[j.id]?.practiced)&&tool(w,a)&&j.path.some(q=>dist(q,a.p)<=1))
  if(keeper){
   busy.add(keeper.id);keeper.wood--;keeper.restUntil=w.t+1;j.serviced=w.t;j.upkeep=(j.upkeep||0)+1
   ring(j.repairs??=[],{id:keeper.id,t:w.t,wood:1},8)
   state(w,j,keeper.name+'在岸边用一份木料整修渡船。')
   continue
  }
  if(r.schema>=13&&elapsed<264)serviceCandidate(w,g,j)
  if(elapsed>=264){
   for(const q of j.path)if(w.traffic.bridges[q])damageRoad(w,q,'等不到带木料的船工，旅客上岸',true)
  }
 }
}
export function reviewSites(w){
 const r=w.river
 if(!w.civic||!r||w.t%12)return
 serviceFerries(w)
 for(const k in r.pendingWorks){
  const j=r.works[r.pendingWorks[k]],g=w.civic.groups[j.g]
  if(!g||g.extinct||!feasible(w,j)||!sent(w,j).length||w.t-j.t>100||!sent(w,j).some(id=>capable(w,man(w,id),j.kind)))
   end(w,j,'人手、物资或通路未能维持')
  else if(r.schema>=84&&j.dutyBook)checkWorkDuty(w,g,j)
 }
 for(const g of Object.values(w.civic.groups))if(!g.extinct&&g.id%3===w.t/12%3){
  if(r.schema>=81)checkRoads(w,g)
  propose(w,g)
 }
}
export function buildPlan(w,a,z){
 if(!a.construction||a.duty||a.guide||a.project||z.emergency||z.foe||z.policyChoice||z.guided||z.e?.action||a.food<50||a.hp<55||a.water<40||z.action==='逃离')return
 const j=w.river.works[w.river.pendingWorks[a.construction]]
 if(!j||a.tribe!==j.g||a.dead)return
 if(!j.paid&&!canCollect(w,j,a))return
 const target=j.paid?(waterway(j)?near(j.p).filter(q=>pass(tile(w,q))).sort((x,y)=>dist(x,a.p)-dist(y,a.p))[0]:j.p):j.home
 if(!valid(target))return
 return {a,target,action:j.paid?'施工 · '+j.kind:'领取建材',e:z.e,reason:j.why,site:j}
}
function complete(w,a,j){
 const r=w.river,g=w.civic.groups[j.g],p=j.p
 if(!feasible(w,j))return end(w,j,'选址被占用或已损毁')
 if(waterway(j)){
  g.lastFord=w.t
  if(r.schema>=13)j.lives=Object.fromEntries(j.crew.map(id=>[id,man(w,id).life]))
  j.bed={}
  for(const q of j.path){
   j.bed[q]=tile(w,q)
   w.tiles[q]=3;w.items[q]=''
   if(j.kind==='渡船')r.ferries[q]={g:j.g,id:j.id,ix:r.pendingWorks[j.id],teacher:j.teacher,t:w.t}
   storyBridge(w,q,true)
  }
 }else if(j.kind==='铺路'){
  for(const q of j.path)r.roads[q]=j.id
 }else if(j.kind==='拓宽'){
  w.traffic.points[p].capacity=Math.min(4,w.traffic.points[p].capacity+1)
 }else if(j.kind==='修渠'){
  if(r.schema>=13)openCanal(w,j)
  else w.build[p].ditch=j.id
 }
 else{
  w.build[p]={kind:'store',stock:0,wood:0,stone:0,clan:j.g,by:a.id,works:j.id}
  w.items[p]=''
  if(j.kind==='迁居')for(const id of sent(w,j))man(w,id).home=p
 }
 const ix=r.useIndex??={}
 if(!(r.schema>=13&&j.kind==='修渠'))for(const q of j.path)ix[q]=r.works.indexOf(j)
 end(w,j)
}
export function buildAction(w,a,z,advance){
 const j=z.site
 if(j.end!=null||!j.crew.includes(a.id)||a.tribe!==j.g)return
 if(j.signer?.id===a.id&&w.river?.schema>=84&&z.action==='领取建材')j.signer.work++
 advance(w,a,z.target,0,z)
 if(a.p!==z.target)return
 if(!j.paid){
  if(!canCollect(w,j,a))return
  atCounter(w,a,j.home,z.action,()=>{
   const b=w.build[j.home]
   if(!b||b.clan!==j.g||(b.wood||0)<j.wood||(b.stone||0)<j.stone||b.stock<1)return
   b.wood-=j.wood;b.stone=(b.stone||0)-j.stone;changeStock(w,b,-1,'工粮',a.name)
   if(w.river?.schema>=61)takeMaterials(w,b,j,a)
   j.paid=true;j.carrier=a.id;j.status='施工';j.loaded=w.t
  })
  if(j.signer&&w.river?.schema>=84)issuedWorkOrder(w,j,a)
  return
 }
 if(!j.delivered&&a.id!==j.carrier)return
 j.delivered??=w.t
 j.labor++;j.contributions[a.id]=(j.contributions[a.id]||0)+1
 if(capable(w,a,j.kind))j.specialist=a.id
 if(j.labor>=j.required&&j.specialist)complete(w,a,j)
}
export function usedRoad(w,a,p){
 const r=w.river,j=r.works[r.ferries[p]?.ix??r.useIndex?.[p]]
 if(r.schema>=81)roadStep(w,a,p,j)
 if(r.schema>=13&&(a.sailing||r.ferries[p]))cross(w,a,p)
 if(!j||j.status!=='落成')return
 if(j.kind==='渡船'){
  if(r.schema>=13)return
  if(a.kind!=='human'||a.lastSailing?.id===j.id&&w.t-a.lastSailing.t<=j.path.length)return
  a.lastSailing={id:j.id,t:w.t}
  if(tool(w,a)&&!j.crew.includes(a.id)){
   const x=(a.boatSkill??={})[j.id]??={visits:0}
   x.visits++
   const mentor=j.crew.map(id=>man(w,id)).find(b=>b&&!b.dead&&dist(b.p,p)<=3&&tool(w,b))
   if(mentor)x.teacher=mentor.id
   if(!x.practiced&&x.visits>=3&&x.teacher){
    x.practiced=w.t
    ring(j.apprentices??=[],{t:w.t,id:a.id,by:x.teacher},12)
    log(w,a.name+'看过船工的做法，多次过河后学会了维修渡船。',a.id,'works',p)
   }
  }
 }
 j.uses++;j.last=w.t
 if(j.kind==='渡船'||!(r.schema>=81)&&(j.kind==='铺路'||j.kind==='架桥'))
  usedTechnology(w,a.tribe,j.kind==='渡船'?'航运':'道路',a.id,1,a.role||a.act)
 if(a.load||a.bag||a.duty)j.benefits++
 if(j.observations.length<6||w.t-(j.observations.at(-1)?.t||0)>24)
  ring(j.observations,{id:a.id,t:w.t,life:a.life,action:a.act,bag:a.bag},8)
}
export function damageRoad(w,p,why,scheduled=false){
 const r=w.river
 if(!r)return
 delete r.roads[p];delete r.ice[p]
 const canal=breach(w,p)
 if(canal){canal.status='损毁';canal.ruin=w.t;state(w,canal,'水渠断流，'+why)}
 const job=r.works[r.ferries[p]?.ix??r.useIndex?.[p]]
 const active=job&&job.status==='落成'
 if(active){job.status='损毁';job.ruin=w.t;state(w,job,job.kind+(scheduled?'停航，':'损毁，')+why)}
 if(!w.traffic?.bridges[p])return
 const span=active&&waterway(job)?job.path.filter(q=>w.traffic.bridges[q]):[p]
 for(const q of span){
  delete r.ferries[q];delete r.ice[q]
  if(!w.scars||tile(w,q)!==6)w.tiles[q]=job?.bed?.[q]??2
  storyBridge(w,q,false)
 }
 return stranded(w,span,why,scheduled)
}
