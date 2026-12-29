// Boarding is reversible. Only reaching the opposite bank counts as carriage.
// Maintenance is a trip by an actual named person with real wood.
import {dist,near,tile} from './web/land.js'
import {log} from './rules.mjs'
import {ring} from './expedition.mjs'
import {usedTechnology} from './ages.mjs'
import {clearSlot} from './roster.mjs'
import {atCounter} from './traffic.mjs'

const tool=a=>a.hand?.known?.length
const master=(a,j)=>tool(a)&&(!!j.contributions[a.id]&&j.crew.includes(a.id)&&j.lives?.[a.id]===a.life||a.boatSkill?.[j.id]?.practiced)
const adjacent=(a,j,n=1)=>j.path.some(p=>dist(a.p,p)<=n)
const available=a=>a&&!a.dead&&a.age>=48&&a.hp>55&&a.food>53&&a.water>34&&!a.duty&&!a.guide&&!a.project&&!a.construction
const able=(w,j,a)=>available(a)&&a.tribe===j.g&&master(a,j)
const banks=(w,j)=>[...new Set(j.path.flatMap(near).filter(p=>!j.path.includes(p)&&tile(w,p)>=3&&tile(w,p)<7&&!w.river.ferries[p]&&w.river.ice[p]==null))]
function mentor(w,a,j){
 const ids=[...j.crew,...(j.apprentices||[]).map(x=>x.id)]
 return ids.map(id=>w.people[id-1]).find(b=>b&&!b.dead&&b.id!==a.id&&master(b,j)&&dist(b.p,a.p)<=3&&adjacent(b,j,3))
}
function learn(w,a,j,x){
 if(!tool(a)||master(a,j))return
 const s=(a.boatSkill??={})[j.id]??={visits:0}
 s.visits++
 if(x.teacher)s.teacher=x.teacher
 if(s.visits<3||!s.teacher||s.practiced)return
 s.practiced=w.t
 ring(j.apprentices??=[],{t:w.t,id:a.id,by:s.teacher},12)
 log(w,a.name+'看船工操作，又走完三趟水路，学会了修船。',a.id,'works',a.p)
}
// A mission badge and an old product label are not freight. Party cargo
// travels with the lead cart only, as it does when a bridge gives way.
function freight(w,a){
 if(a.bag>0||a.stone>0||a.wood>0)return true
 if(!a.duty)return false
 const m=w.civic?.parties.find(m=>m.id===a.duty&&m.lead===a.id&&m.left&&m.stage!=='集结')
 return !!m?.cargo&&Object.values(m.cargo).some(n=>n>0)
}
export function cross(w,a,q){
 const r=w.river,boat=r.ferries[q]
 const start=a.sailing
 if(start&&start.id!==boat?.id){
  const j=r.works[start.ix]
  clearSlot(a,'sailing')
  if(j?.id===start.id&&j.status==='落成'&&start.life===a.life&&w.t-start.t<=48&&
   j.path.includes(a.p)&&dist(q,a.p)===1&&dist(start.from,q)>=j.path.length+1&&
   (j.path.length===1||start.entry!==a.p&&[j.path[0],j.path.at(-1)].includes(a.p))&&
   tile(w,q)>=3&&tile(w,q)<7&&!boat){
   const cargo=!!start.loaded&&freight(w,a)
   const near=mentor(w,a,j)
   if(near)start.teacher=near.id
   learn(w,a,j,start)
   j.uses++;j.last=w.t
   if(cargo)j.benefits++
   a.lastSailing={id:j.id,t:w.t}
   const tutor=master(a,j)?a:near||w.people[start.teacher-1]
   const local=tutor&&tutor.tribe===a.tribe&&!tutor.dead&&master(tutor,j)
   usedTechnology(w,a.tribe,'航运',a.id,1,a.role||a.act,false,0,{site:j.p,project:j.id,delivered:Number(cargo),tutor:local?tutor.id:0})
   ring(j.observations,{id:a.id,t:w.t,life:a.life,action:a.act,bag:a.bag,from:start.from,to:q,cargo},8)
  }
 }
 if(!boat||a.sailing||r.ferries[a.p]||dist(a.p,q)!==1)return
 const j=r.works[boat.ix]
 if(!j||j.status!=='落成'||![j.path[0],j.path.at(-1)].includes(q))return
 a.sailing={ix:boat.ix,id:j.id,from:a.p,entry:q,t:w.t,life:a.life,loaded:freight(w,a),teacher:mentor(w,a,j)?.id||0}
}
export function serviceCandidate(w,g,j){
 if(!g||g.extinct||!j.uses||j.last<w.t-168)return
 const prior=w.people[j.keeper-1]
 if(prior?.boatJob?.id===j.id&&prior.boatJob.until>w.t&&able(w,j,prior))return
 const stock=w.build[g.p]
 const possible=g.members.map(id=>w.people[id-1]).filter(a=>able(w,j,a)&&!a.boatJob&&
  (a.wood||stock?.wood>1&&stock.clan===g.id&&dist(a.p,g.p)<=8)&&adjacent(a,j,14))
 const score=a=>Number(!a.wood)*8+dist(a.p,j.p)+Number(a.trait==='储备')*2
 const keeper=possible.sort((a,b)=>score(a)-score(b)||a.id-b.id)[0]
 if(!keeper)return
 const target=banks(w,j).sort((x,y)=>dist(keeper.p,x)-dist(keeper.p,y))[0]
 if(target==null)return
 j.keeper=keeper.id
 keeper.boatJob={id:j.id,ix:w.river.ferries[j.p].ix,since:w.t,until:w.t+36,bank:target}
 ring(j.calls??=[],{t:w.t,id:keeper.id,stock:!keeper.wood},6)
}
function repair(w,j,a){
 if(!a.wood||!adjacent(a,j)||w.t-(j.serviced??j.end)<168||!able(w,j,a))return false
 a.wood--;a.restUntil=w.t+1
 j.serviced=w.t;j.upkeep=(j.upkeep||0)+1
 ring(j.repairs??=[],{id:a.id,t:w.t,wood:1},8)
 log(w,a.name+'带木料回到岸边，修好了'+(w.civic.groups[j.g]?.name||'河谷')+'的渡船。',a.id,'works',a.p).detail={work:j.id,kind:j.kind,status:'整修',g:j.g}
 return true
}
export function repairPlan(w,a,z){
 const order=a.boatJob,j=w.river.works[order.ix]
 if(!j||j.id!==order.id||j.status!=='落成'||j.keeper!==a.id||w.t>=order.until||!able(w,j,a)||(j.serviced??0)>=order.since){
  clearSlot(a,'boatJob');return
 }
 if(z.emergency||z.foe||z.guided||z.e?.action||z.policyChoice||z.action==='逃离')return
 const site=w.civic.groups[j.g]?.p
 if(site==null)return
 return {a,refit:j,target:a.wood?order.bank:site,e:z.e,action:a.wood?'整修渡船':'领取船材',reason:'渡船常有人过，趁还没断航补船板'}
}
export function repairAction(w,a,z,advance){
 const j=z.refit
 if(!able(w,j,a)||j.status!=='落成')return
 advance(w,a,z.target,0,z)
 if(a.p!==z.target)return
 if(a.wood){
  if(repair(w,j,a))clearSlot(a,'boatJob')
 }else atCounter(w,a,z.target,z.action,()=>{
  const b=w.build[z.target]
  if(b?.clan!==a.tribe||!(b.wood>1))return
  b.wood--;a.wood++
  if(w.river?.schema>=61)depotMovement(w,b,'wood',-1,'领取船材',a.name)
  j.borrowed=(j.borrowed||0)+1
 })
}
import {depotMovement} from './merchant.mjs'
