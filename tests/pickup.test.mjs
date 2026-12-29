// Controlled council tests. No player states or API credentials.
import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {amendPickup,recordTrip,returnedEnvoy,finishEnvoy,closeLetters,meetEnvoy,holdingOffer,
 offerCode,pickupDecision,pickupView,freezePickup,localReply,paceEnvoy} from '../core/pickup.mjs'
import {charterDelivery,proposeCharter} from '../core/polity.mjs'
import {moveCargo,changeStock} from '../core/stockbook.mjs'

const clone=w=>JSON.parse(JSON.stringify(w))
const grp=(w,id)=>w.civic.groups[id]
const bin=(w,id)=>w.build[grp(w,id).p]
const members=(w,id)=>grp(w,id).members.map(v=>w.people[v-1])
function village(schema=69){
 const w={t:1,seed:375,build:{},events:[],people:[],civic:{groups:{}},river:{schema,play:'guardian'}}
 for(const id of [1,2]){
  const p=30000+10*id,g=w.civic.groups[id]={id,p,name:id+'村',stores:[p],members:[],known:{},
   tier:'村落',ledger:{},nation:1,speaker:1+w.people.length,need:5,low:0,scarcity:0}
  w.build[p]={clan:id,kind:'store',stock:id===1?12:0,wood:0,stone:0}
  for(let i=0;i<9;i++){
   const a={id:1+w.people.length,tribe:id,name:id+'村民'+(i+1),p,age:120,food:i===8?38:77,life:1,trait:'互助',role:'运粮人'}
   g.members.push(a.id);w.people.push(a)
  }
 }
 w.r={i:1,j:2,ally:true,pact:true,trust:85,hate:0,contact:3}
 return w
}
function ballot(w,id){
 const [a,...v]=members(w,id)
 return {a,yes:v.slice(0,-1),no:v.slice(-1)}
}
function journey(w,id,from,to,kind){
 return {id,from,to,kind,home:grp(w,from).p,p:grp(w,to).p,lead:members(w,from)[0].id,life:1,
  since:w.t,stage:'集结',cargo:{},ids:[members(w,from)[0].id]}
}
function arrive(w,m,p,t){
 w.t=t;w.people[m.lead-1].p=p
}
function failed(w,patch={}){
 const g=grp(w,1),m=journey(w,5,1,2,'赈济')
 recordTrip(w,m,ballot(w,1),{})
 m.left=w.t+1
 Object.assign(m,{noHost:true,delivered:w.t+14,visit:{t:w.t+23},success:false,cargo:{stock:3},stage:'回程'})
 if(m.encounter)Object.assign(m.encounter,{hours:40,terrain:'岩丘',rough:4,penalty:3,sent:3,...patch})
 g.known[2]={t:m.visit.t,p:m.p,stock:8}
 arrive(w,m,m.p,w.t+23);returnedEnvoy(w,g,m)
 assert(!g.handoff)
 arrive(w,m,g.p,m.since+40);m.arrivedHome=w.t
 returnedEnvoy(w,g,m);finishEnvoy(w,m)
 return m
}
function post(w){
 const g=grp(w,1)
 const pick={kind:'赈济',t:grp(w,2),p:grp(w,2).p,r:w.r}
 return amendPickup(w,g,bin(w,1),pick,ballot(w,1))
}
function issued(){
 const w=village();failed(w)
 assert(post(w))
 const q=grp(w,1).handoff.offers[0]
 const m=journey(w,9,2,1,'易物')
 arrive(w,m,m.p,w.t+12)
 meetEnvoy(w,grp(w,1),m,members(w,1)[1],w.r)
 assert(q.issued);assert(!grp(w,2).handoff)
 assert.notEqual(m.postcard,q.issued)
 return {w,m}
}
function deliver(w,m){
 arrive(w,m,m.home,w.t+12);m.arrivedHome=w.t
 returnedEnvoy(w,grp(w,2),m)
}
function choose(w){
 const g=grp(w,2),t=grp(w,1)
 const options=[]
 proposeCharter(w,g,bin(w,2),w.r,{p:t.p,t:w.t-12,stock:12},(kind,score,reason,other)=>options.push({kind,score,reason,t,r:w.r,...other}))
 return options
}
function request(pair=issued()){
 const {w,m}=pair;deliver(w,m)
 const pick=choose(w)[0]
 assert.equal(pick.kind,'请粮');assert.equal(pick.invitation.amount,3)
 const votes=ballot(w,2)
 assert(!amendPickup(w,grp(w,2),bin(w,2),pick,votes))
 const x=journey(w,14,2,1,'请粮')
 recordTrip(w,x,votes,pick)
 x.left=w.t+1
 arrive(w,x,x.p,w.t+14)
 x.delivered=w.t;x.visit={t:w.t}
 return {w,m:x}
}
function grant(w,m,mode){
 const t=grp(w,1)
 const votes=ballot(w,1)
 if(mode==='veto')[votes.yes,votes.no]=[votes.no,votes.yes]
 charterDelivery(w,m,t,bin(w,1),w.r,members(w,1),()=>votes,()=>{},(o,k,ok,text)=>{k.success=ok;k.stage='回程';k.lastReport=text})
}
test('只有实际带粮空返会改写条件，地形和往返负担都影响候领。新程序和公开代码一致',()=>{
 const old=village(68);failed(old);assert(!grp(old,1).handoff)
 for(const [hours,penalty,expected]of [[17,1,0],[17,6,1],[38,0,1]]){
  const w=village();failed(w,{hours,penalty})
  const g=grp(w,1),s=g.handoff
  assert.equal(s.v,expected)
  const code=offerCode(s.rules),fn=runInNewContext('('+code+')')
  const data={home:g.p,p:grp(w,2).p,to:2,timeLeft:129,distress:false,recentVisitor:false}
  for(const patch of [{},{timeLeft:4},{p:0},{to:7},{distress:true}]){
   const x={...data,...patch}
   assert.equal(fn(x),pickupDecision(s.rules,x)?'到仓接粮':'送粮')
  }
  assert.equal(!!post(w),!!expected)
 }
})
test('本人归来才报告，无人接待与表决拒绝不能混同，丢失和死亡不发回执',()=>{
 for(const patch of [{noHost:false},{cargo:{stock:0}},{life:5},{arrivedHome:12}]){
  const w=village(),g=grp(w,1),m=journey(w,4,1,2,'赈济')
  recordTrip(w,m,ballot(w,1),{})
  Object.assign(m,{left:3,noHost:true,delivered:20,visit:{t:29},cargo:{stock:3},arrivedHome:50,...patch})
  m.encounter.sent=3;m.encounter.hours=50
  w.t=50;returnedEnvoy(w,g,m)
  assert(!g.handoff?.edits.length)
 }
})
test('候领取代原议但不扣粮，不续仓约，反对者可查，个人投反对票能阻止改议',()=>{
 const w=village();failed(w)
 const a=grp(w,1),b=grp(w,2),stock=bin(w,1).stock
 const waiting=clone(w);freezePickup(waiting);assert(!post(waiting))
 const no=clone(w);for(const p of members(no,1))p.food=41
 assert(!post(no));assert.equal(grp(no,1).handoff.hearings[0].no.length,9)
 Object.defineProperty(w.build,b.p,{get(){throw Error('remote store access')}})
 assert(post(w));assert.equal(bin(w,1).stock,stock);assert.equal(w.r.contact,3)
 assert.equal(a.handoff.offers.length,1)
 assert(a.handoff.hearings[0].no.length)
 assert(!post(w));assert.equal(a.handoff.offers.length,1)
 assert(holdingOffer(w,a,w.r,a.known[2]))
 w.t=a.handoff.offers[0].expires+1;closeLetters(w,a)
 assert.equal(a.handoff.rules[0].requireGuest,true)
 assert.equal(a.handoff.edits.length,2)
 assert(!post(w))
})
test('只有使者真正见面带回的邀约才可提请。不能远读对方库存，已有余粮或赶不及时不派人',()=>{
 const {w,m}=issued()
 assert(!choose(w).length)
 const lost=clone(w);lost.people[m.lead-1].dead=true;deliver(lost,clone(m))
 assert(!grp(lost,2).handoff)
 deliver(w,m);returnedEnvoy(w,grp(w,2),m)
 assert.equal(grp(w,2).handoff.inbox.length,1)
 Object.defineProperty(w.build,m.p,{get(){throw Error('remote stock')}})
 assert.equal(choose(w).length,1)
 bin(w,2).stock=10
 assert.equal(choose(w).length,0)
 bin(w,2).stock=1
 w.t=m.postcard.expires
 assert.equal(choose(w).length,0)
})
test('接粮方重新表决，原仓有权反对。过期、伪造、换主、无授权、没有余粮都不能出仓',()=>{
 for(const mode of ['veto','expired','missing','above','relocated','clerk','empty']){
  const {w,m}=request()
  if(mode==='expired')w.t=m.encounter.letter.expires+1
  if(mode==='missing')m.encounter.letter.rep=1012
  if(mode==='above')m.encounter.letter.amount=4
  if(mode==='relocated')grp(w,1).p++
  if(mode==='clerk')grp(w,1).statute={id:8,officer:200,reserve:3,cap:3}
  if(mode==='empty')bin(w,1).stock=4
  const b=w.build[m.p],initial=b.stock
  charterDelivery(w,m,grp(w,1),b,w.r,members(w,1),()=>{const v=ballot(w,1);if(mode==='veto')[v.yes,v.no]=[v.no,v.yes];return v},
   ()=>{},(o,k,ok)=>k.success=ok)
  assert.equal(m.success,false,mode);assert.equal(b.stock,initial)
 }
})
test('请粮仍需授权，只扣一次。回程失散、已入仓和真正领食严格分开，旧评分不把救济算成易货',()=>{
 const {w,m}=request(),b=bin(w,1),a=bin(w,2)
 b.stock=7
 grant(w,m)
 assert.equal(b.stock,5)
 assert.equal(m.cargo.stock,2)
 assert.equal(a.stock,0);assert(!grp(w,2).freight)
 const repeated=clone(m);grant(w,repeated);assert.equal(b.stock,5)
 const interrupted=clone(w),lost=clone(m);finishEnvoy(interrupted,lost)
 assert.equal(interrupted.river.reliefCosts.at(-1).received,0)
 assert.equal(interrupted.river.reliefCosts.at(-1).approved,2)
 assert(!grp(interrupted,2).freight)
 arrive(w,m,m.home,w.t+16);m.arrivedHome=w.t
 moveCargo(w,a,m,2,'调粮转入')
 returnedEnvoy(w,grp(w,2),m);finishEnvoy(w,m)
 const v=g=>pickupView(w,g).pickup
 assert.equal(v(grp(w,2)).inbox[0].got,2)
 assert.equal(v(grp(w,2)).inbox[0].used,0)
 w.t+=8;changeStock(w,a,-1,'居民取用','小岚')
 assert.equal(v(grp(w,2)).inbox[0].used,1)
 assert.equal(v(grp(w,2)).inbox[0].first,w.t)
 assert(!grp(w,1).handoff.offers[0].used)
 assert(!grp(w,2).freight.totals.eligible)
 const before=JSON.stringify(w)
 v(grp(w,2)).inbox[0].used=12
 assert.equal(before,JSON.stringify(w))
})
test('未召集、当场否决、没有接待是三种经历。没能成会要两趟空返，不改写已经投下的反对票',()=>{
 for(const type of ['empty','vote','success','wrong road']){
  const w=village(),a=grp(w,1)
  for(let i=0;i<2;i++){
   const m=journey(w,5+i,1,2,'赈济')
   if(i&&type==='wrong road')m.p++
   recordTrip(w,m,ballot(w,1),{})
   Object.assign(m,{left:w.t+1,delivered:w.t+14,visit:{t:w.t+14},cargo:{stock:3},stage:'回程'})
   Object.assign(m.encounter,{hours:26,terrain:'牧草坡',sent:3})
   arrive(w,m,m.p,w.t+14)
   const host=ballot(w,2)
   if(!i&&type==='vote')[host.yes,host.no]=[host.no,host.yes]
   localReply(w,m,!i&&['vote','success'].includes(type)?host:null)
   arrive(w,m,m.home,w.t+11);m.arrivedHome=w.t
   returnedEnvoy(w,a,m)
   if(!i)assert.equal(a.handoff.v,0)
  }
  assert.equal(a.handoff.v,type==='empty'?1:0)
  if(type==='empty')assert.equal(a.handoff.edits[0].cost,52)
  if(type==='vote')assert.equal(a.handoff.rides[0].host.result,'反对')
 }
})
function satellite(mode){
 const w=village();failed(w);assert(post(w))
 const t=grp(w,1),q=t.handoff.offers[0],a=w.people[t.handoff.hearings[0].yes[0]-1]
 const m=journey(w,9,2,1,'易物')
 m.p+=15
 w.build[m.p]={kind:'store',clan:1,stock:13}
 arrive(w,m,m.p,w.t+12)
 const rep=members(w,1).at(-1)
 rep.p=m.p;a.p=m.p+2
 if(mode==='far')a.p++
 if(mode==='next life')a.life++
 if(mode==='busy')a.duty=99
 if(mode==='late')w.t=q.expires+1
 if(mode==='unaware')a.reliefSlips=[]
 const save=t.handoff
 t.handoff=new Proxy(save,{get(){throw Error('read central notice from another store')}})
 meetEnvoy(w,t,m,rep,w.r,[rep,a])
 t.handoff=save
 assert(!q.issued&&!q.presented)
 if(!mode){
  assert.equal(m.postcard.rep,a.id)
  assert.equal(m.postcard.site,m.p)
  const duplicate={...m,id:10,postcard:null}
  meetEnvoy(w,t,duplicate,rep,w.r,[rep,a])
  assert(!duplicate.postcard)
 }
 return {w,m}
}
test('远郊分仓只有实际在场的原签署人能交出手上的副本，不读写主仓，也不会隔代传信',()=>{
 for(const mode of ['far','next life','busy','late','unaware'])assert(!satellite(mode).m.postcard,mode)
 const {w,m}=satellite()
 assert(!grp(w,2).handoff)
 deliver(w,m)
 const q=grp(w,2).handoff.inbox[0]
 assert.deepEqual(q.arrival,{t:w.t,stock:0,need:5,draw:0,gap:5})
 assert.equal(q.site,m.p)
 assert.equal(choose(w)[0].p,grp(w,1).p)
 assert(!grp(w,1).handoff.offers[0].presented)
})
test('分仓副本可在主仓当面查验，原签名、份数与领取次数都受限',()=>{
 for(const patch of [{life:2},{n:7},{rep:9},{signed:0},{}]){
  const {w,m}=request(satellite())
  Object.assign(m.encounter.letter,patch)
  const b=bin(w,1),initial=b.stock
  grant(w,m)
  if(Object.keys(patch).length){assert.equal(b.stock,initial);assert(!m.success);continue}
  assert.equal(b.stock,initial-3)
  assert.equal(grp(w,1).handoff.offers[0].presented.site,grp(w,1).p+15)
  grant(w,clone(m));assert.equal(b.stock,initial-3)
 }
})
test('请领不抵消告急。集结、在途和回程逐人逐时记录，同一小时不能计两次',()=>{
 const {w,m}=issued();deliver(w,m)
 const g=grp(w,2)
 g.low=2;g.scarcity=7
 const order=choose(w)[0]
 assert.equal(order.kind,'请粮')
 assert(!order.invitation)
 const x=journey(w,25,2,1,'请粮')
 recordTrip(w,x,ballot(w,2),order)
 const crew=members(w,2).slice(0,2)
 paceEnvoy(w,x,crew);paceEnvoy(w,x,crew)
 x.stage='回程';w.t++;paceEnvoy(w,x,crew.slice(0,1));finishEnvoy(w,x);finishEnvoy(w,x)
 assert.equal(w.river.reliefCosts.filter(r=>r.m===25).length,1)
 assert.equal(w.river.reliefCosts.at(-1).hours,3)
})
test('使者逾期只能知道未归。对方发了粮也不能提前知道，晚到时再收实据',()=>{
 const {w,m}=request()
 grant(w,m)
 const g=grp(w,2),q=g.handoff.inbox[0]
 w.t=q.expires+2*q.leg+1
 closeLetters(w,g)
 assert.match(q.result,/未见回执/)
 assert(!q.got&&!q.end&&!q.first&&!q.used)
 assert.equal(bin(w,2).stock,0)
 arrive(w,m,m.home,w.t+2);m.arrivedHome=w.t
 moveCargo(w,bin(w,2),m,m.cargo.stock,'调粮转入')
 returnedEnvoy(w,g,m)
 assert.equal(q.result,'调粮入仓')
 assert.equal(q.got,m.cargo.stock)
 assert(q.end>q.overdue)
})
test('收到晚来的告急消息可重议亲送，不用老办法拦住灾情，也不能靠告示反复续期',()=>{
 const w=village()
 const m=failed(w),g=grp(w,1)
 assert(post(w))
 assert(holdingOffer(w,g,w.r,{t:m.visit.t,stock:1}))
 assert(!holdingOffer(w,g,w.r,{t:w.t+1,stock:1}))
 w.t++;g.known[2]={p:m.p,t:w.t,stock:1}
 assert(!post(w))
 assert.equal(g.handoff.offers.length,1)
 assert.equal(g.handoff.offers[0].result,'得知急缺，重议亲送')
 assert.equal(w.r.contact,3)
})
