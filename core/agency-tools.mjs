// One synchronous offer, made before the traffic pass. Only the small public
// rows go to resident code. Neither coordinates nor settlement flags are read
// back from it. Slots never survive a change of hour, actor, life or world.
import {near,dist,tile,valid} from './web/land.js'
import {ground,walkCost} from './atlas.mjs'
import {publicStore} from './knowledge.mjs'
import {relation} from './social.mjs'

const bindings=new WeakMap()
const MAX_CHOICES=32,MAX_PEERS=6
const resident=a=>a?.kind==='human'&&!a.dead&&a.hp>0&&valid(a.p)
const canMove=(w,a)=>!(w.river&&a.restUntil>=w.t)

// These plans either consume the hour elsewhere, already bind a second
// party, or account for goods/reservations outside ordinary inventory.
// A need, an ordinary job or a suggested goal alone is not a commitment.
function locked(a,z){
 return !!(!resident(a)||!z||z.a!==a||z.e?.action||z.guided||z.inspired||z.forced||
  z.sleeping||z.breather||a.duty||z.mission||z.waitFor||a.exchange||z.commitment||
  z.handoff||z.site||z.refit||z.marketWork||a.seedTrip||a.supplyTrip||z.agencyAction)
}

function contacts(a,others){
 // Keep only the local snapshot supplied by the spatial index. People in
 // conversation range and those still a walk away have different affordances.
 const close=[],far=[]
 for(const b of others){
  if(!resident(b)||b.id===a.id)continue
  const d=dist(a.p,b.p)
  if(d>(a.sight||5))continue
  if(d<=2)close.push(b)
  else if(far.length<MAX_PEERS)far.push(b)
  if(close.length===MAX_PEERS)break
 }
 return close.concat(far.slice(0,MAX_PEERS-close.length))
}

function fields(a,b,put){
 if(!b||b.clan&&b.clan!==a.tribe)return
 if(b.kind==='field'){
  if(b.stock>0&&a.bag<3)put('收割',b.stock)
  if(!b.seeded&&a.bag)put('播种')
  if(a.jug)put('浇灌')
  if(a.wood&&b.seeded&&!b.stock&&!b.mulch)put('覆田')
 }else if(b.kind==='pen'){
  if(b.stock>0&&a.bag<3)put(b.animal==='hen'?'拾蛋':'挤奶',b.stock)
  if(a.bag&&b.feed<3)put('添饲料')
 }
}

function knownPlaces(w,a,moving,add){
 // One slot per operation, one example per type of destination. Collapse
 // repetitions in sight/memory order, keeping on-site operations distinct
 // from those that would first require travel. No hidden world lookups.
 const jobs=new Map(),places=new Map()
 for(const m of a.memory||[]){
  if(!valid(m.p)||!Number.isFinite(m.t)||m.t>w.t||w.t-m.t>=160||m.until<w.t)continue
  const {p,k}=m,d=dist(a.p,p),age=w.t-m.t,source=m.source||0
  const seen=!source&&!age&&d<=(a.sight||5)
  const data={p,d,k,age,source}
  if(moving&&d&&k!=='water'&&!places.has(k))places.set(k,data)
  const put=(act,stock,farmJob=false)=>{
   const here=d<=(act==='饮水'||act==='打水'?1:0)
   if(!here&&!moving)return
   const prev=jobs.get(act)
   if(prev&&(prev.here||!here&&(prev.seen||!seen)))return
   jobs.set(act,{here,seen,data:stock==null?data:{...data,stock},farmJob})
  }
  if(k==='farm'){
   // Farm memories attest to a plot, not its current contents.
   if(seen)fields(a,w.build[p],(act,n)=>put(act,n,true))
  }else if(k==='house'){
   if(!publicStore(a,m))continue
   if(m.stock>0)put('取粮',m.stock)
   if(a.bag)put(a.load?'运粮入仓':'入仓',m.stock,!!a.load)
  }else if(k==='tree'){if(a.wood<9)put('采木')}
  else if(k==='rock'){if(a.stone<6)put('采石')}
  else if(k==='water'){
   put('饮水')
   if(!a.jug)put('打水',undefined,true)
  }else{
   if(k==='bean'||w.custom?.[k]?.food)put('觅食')
   if(w.custom?.[k]?.water)put('饮水')
  }
 }
 for(const [act,j] of jobs)add(act,j.data,j.data.p,j.farmJob?{farmJob:true}:null)
 if(moving&&valid(a.home)&&a.home!==a.p)
  add('前往',{p:a.home,d:dist(a.p,a.home),k:'home'},a.home,{cooperate:true})
 for(const m of places.values())if(m.p!==a.home)add('前往',m,m.p,{cooperate:true})
}

export function offerActions(w,a,z,others=[]){
 const menu={choices:[{act:'照原意',intent:z?.action||''}],peers:[],locked:locked(a,z)}
 if(!resident(a)||z?.sleeping)return menu
 const peers=contacts(a,others)
 menu.peers=peers.map(b=>{
  const r=relation(a,b)
  return {id:b.id,life:b.life,d:dist(a.p,b.p),p:b.p,trust:r.trust,family:r.family,bag:b.bag,food:b.food}
 })
 if(menu.locked)return menu
 const ops=[null],moving=canMove(w,a)
 bindings.set(menu,{w,a,z,ops,t:w.t,life:a.life,p:a.p})
 const add=(act,data,target,flags,partner)=>{
  if(ops.length>=MAX_CHOICES)return
  menu.choices.push({act,...data})
  ops.push({action:act,target,flags,partner})
 }
 add('等待',{p:a.p},a.p,{cooperate:true})
 if(a.bag>0)add('进食',{p:a.p},a.p)
 if(moving)for(const p of near(a.p)){
  const k=tile(w,p)
  if(k<3||k>=7)continue
  const g=ground(w,p)
  add('移动',{p,d:1,land:g.name,march:w.river?walkCost(w,p,k):g.march,
   grain:g.grain,guard:g.guard,road:!!w.river?.roads[p]},p)
 }
 for(let i=0;i<peers.length;i++){
  const b=peers[i],{d,p}=menu.peers[i],pair={peer:b.id,life:b.life}
  if(d<=2){
   add('传信',pair,a.p,pair,b)
   if(a.bag>0&&!a.load&&!b.load)add('分食',pair,a.p,pair,b)
  }else if(moving)add('前往',{...pair,p,d},p,{...pair,cooperate:true},b)
 }
 knownPlaces(w,a,moving,add)
 return menu
}

export function chooseAction(w,a,z,menu,index){
 if(!Number.isSafeInteger(index)||index<1)return z
 const m=bindings.get(menu)
 if(!m||m.w!==w||m.a!==a||m.z!==z||m.t!==w.t||m.life!==a.life||m.p!==a.p||locked(a,z))return z
 const op=m.ops[index]
 if(!op)return z
 const {action,target,flags,partner:b}=op
 if(b&&(!resident(b)||b.life!==flags.life||b.id!==flags.peer||
  (action==='前往'?b.p!==target:dist(a.p,b.p)>2)))return z
 if((action==='进食'||action==='分食')&&!a.bag)return z
 return {a,e:z.e,action,target,...flags,agencyAction:true}
}
