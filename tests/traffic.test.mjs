import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,step,center as P} from '../core/sim.mjs'
import {add,tick} from '../core/world.mjs'
import {beginEpoch} from '../core/epoch.mjs'
import {arrive,commission,meet,propose,settleCouncil,startSociety} from '../core/society.mjs'
import {beginTraffic,endTraffic,trafficView,trafficDetail,enableTraffic,atCounter,moveTo,trafficCost,storyBridge} from '../core/traffic.mjs'
import {changeStock,moveCargo} from '../core/stockbook.mjs'
import {trafficFixture} from './traffic-fixture.mjs'

function town(n,stock=12){
 const w=fresh('empty',750)
 for(let x=-6;x<=14;x++)for(let y=-5;y<=5;y++){
  const p=P+x+y*256
  w.items[p]='';w.tiles[p]=4
 }
 w.build[P]={kind:'store',stock,by:0}
 for(let i=0;i<n;i++)add(w,'human',P-1)
 return w
}
const rest=a=>({a,e:{},target:a.p,action:'休息'})
const food=(w,a)=>a.lastTransit?.result==='完成'?rest(a):{a,e:{},target:P,action:'取粮',emergency:true}

test('unversioned sessions preserve the old movement and unlimited service',()=>{
 const w=town(6)
 tick(w,food)
 assert.equal(trafficView(w),undefined)
 assert.equal(trafficDetail(w,P),null)
 assert.equal(w.build[P].stock,6)
 assert(w.people.every(a=>a.p===P))
})
test('tickets survive a save, admit the oldest irrespective of actor order and do not reserve stock',()=>{
 const w=town(7)
 enableTraffic(w)
 tick(w,food)
 const at=trafficDetail(w,P)
 assert.equal(at.served,2)
 assert.equal(at.queue.length,5)
 assert.equal(w.build[P].stock,10)
 assert.equal(w.people.filter(a=>a.p===P-1).length,5)
 const clone=JSON.parse(JSON.stringify(w))
 enableTraffic(clone)
 for(let i=0;i<3;i++){tick(w,food);tick(clone,food)}
 const log=trafficDetail(w,P)
 assert.deepEqual(trafficDetail(clone,P),log)
 assert.deepEqual(log.receipts.slice(0,5).reverse().map(r=>r.id).sort(),at.queue.map(r=>r.id).sort())
 for(let i=0;i<5;i++)assert.equal(log.receipts.find(r=>r.id===at.queue[i].id).wait,1+Math.floor(i/2))
 assert.equal(log.queue.length,0)
 assert.equal(w.build[P].stock,5)
 assert.equal(new Set(log.receipts.map(r=>r.id)).size,7)
 assert(log.receipts.every(r=>r.delta===-1))
 assert.equal(w.build[P].stockbook.totals['居民取用'],-7)
 log.receipts[0].delta=500
 assert.equal(trafficDetail(w,P).receipts[0].delta,-1)
})
test('withdrawals, seed, feed and harvest compete for the same slots and journal net quantities once',()=>{
 const w=town(5,9)
 enableTraffic(w)
 const jobs=['取粮','取种','取饲料','运粮入仓','入仓']
 for(const a of w.people){
  a.job=jobs[a.id-1]
  if(a.job.endsWith('入仓'))a.bag=2
  if(a.job==='运粮入仓')a.load='小麦'
 }
 for(let i=0;i<3;i++)tick(w,(_,a)=>a.lastTransit?.result==='完成'?rest(a):{
  a,e:{action:a.job},action:a.job,target:P,farmJob:a.id>=2&&a.id<=4
 })
 const s=trafficDetail(w,P)
 assert.equal(s.queue.length,0)
 assert.equal(s.receipts.length,5)
 assert.equal(s.receipts.filter(x=>x.t===1).length,2)
 assert.equal(w.farmStats.stored,2)
 assert.deepEqual(w.people.map(a=>a.bag),[0,1,1,0,0])
 assert.equal(w.build[P].stock,10)
 assert.equal(s.receipts.reduce((n,r)=>n+r.delta,9),10)
})
test('a denied ration or depleted shelf does not create food or a successful receipt',()=>{
 const w=town(3,1)
 enableTraffic(w)
 w.build[P].clan=9
 tick(w,food)
 assert.equal(w.build[P].stock,1)
 assert(trafficDetail(w,P).receipts.every(r=>r.result==='无权领用'&&!r.delta))
 delete w.build[P].clan
 tick(w,food)
 assert.equal(w.build[P].stock,0)
 const r=trafficDetail(w,P).receipts
 assert.equal(r.filter(e=>e.delta===-1).length,1)
 assert.equal(r.filter(e=>e.result==='无粮').length,1)
 assert.equal(w.build[P].stockbook.recent.length,1)
})
test('leaving, dying and rebuilding at the same coordinate invalidate old tickets and receipts',()=>{
 const w=town(7)
 enableTraffic(w)
 tick(w,food)
 const [first,second]=trafficDetail(w,P).queue
 w.people[first.id-1].dead=true
 tick(w,(w,a)=>a.id===second.id?rest(a):food(w,a))
 assert.equal(trafficDetail(w,P).queue.length,1)
 assert.equal(w.build[P].stock,8)
 const [old]=trafficDetail(w,P).queue
 w.build[P]={kind:'store',stock:20,by:0}
 assert.equal(trafficDetail(w,P),null)
 tick(w,(_,a)=>rest(a))
 assert.equal(trafficDetail(w,P).receipts.length,0)
 assert.equal(trafficDetail(w,P).queue.length,0)
 assert.equal(w.people[old.id-1].lastTransit.result,'目标消失')
 assert.equal(w.build[P].stock,20)
})
test('an overcrowded depot causes a detour only to a visible usable alternative',()=>{
 const w=town(12,30)
 enableTraffic(w)
 tick(w,food)
 w.build[P-2]={kind:'store',stock:12,by:0}
 tick(w,food)
 assert(w.traffic.rerouted>0)
 assert(w.build[P-2].stock<12)
 assert.equal(w.build[P].stock+w.build[P-2].stock,36)
 assert(trafficDetail(w,P).queue.every(e=>!trafficDetail(w,P-2).queue.some(f=>f.id===e.id)))
})
test('ordinary land is shared, repeated footfall lowers cost and neglected trails fade',()=>{
 const w=town(7)
 enableTraffic(w)
 const dest=P-2
 tick(w,(_,a)=>({a,e:{},target:dest,action:'探索'}))
 assert(w.people.every(a=>a.p===dest))
 assert.deepEqual(trafficView(w).roads,[[dest,1]])
 assert.equal(trafficDetail(w,dest).kind,'road')
 assert.equal(trafficDetail(w,dest).wear,7)
 assert(trafficCost(w,dest)<trafficCost(w,dest-1))
 for(let i=0;i<48;i++)tick(w,(_,a)=>rest(a))
 assert.deepEqual(trafficView(w).roads,[])
})
test('display budget hides only the least-used roads, never deleting an actual route',()=>{
 const w=town(0)
 enableTraffic(w)
 for(let p=0;p<=4096;p++){w.tiles[p]=4;w.traffic.wear[p]=4}
 w.traffic.wear[4096]=18
 const cost=trafficCost(w,4095),v=trafficView(w)
 assert.equal(v.roadCount,4097)
 assert.equal(v.roads.length,4096)
 assert.deepEqual(v.roads[0],[4096,3])
 assert.equal(trafficDetail(w,4095).level,1)
 assert.equal(trafficCost(w,4095),cost)
})
test('one- and two-depot experiments differ only in storage distribution and use normal autonomous decisions',()=>{
 const left=trafficFixture(1),right=trafficFixture(2)
 assert.deepEqual(left.people,right.people)
 assert.deepEqual(left.items,right.items)
 assert.deepEqual(left.tiles,right.tiles)
 const grain=w=>Object.values(w.build).reduce((n,b)=>n+b.stock,0)
 const hungry=w=>w.people.filter(a=>a.food<36).length
 for(const w of [left,right])assert.equal(grain(w),48)
 for(let i=0;i<6;i++){step(left);step(right)}
 assert.equal(hungry(left),12)
 assert.equal(hungry(right),0)
 assert.equal(trafficView(left).waits,102)
 assert.equal(trafficView(right).waits,60)
 assert.equal(trafficView(right).rerouted,12)
 assert.equal(grain(left),36)
 assert.equal(grain(right),24)
 for(let i=0;i<6;i++){step(left);step(right)}
 assert.equal(trafficView(left).waits,132)
 assert.equal(trafficView(right).waits,60)
 for(const w of [left,right]){
  assert.equal(grain(w),24)
  assert.equal(hungry(w),0)
  assert.equal(trafficView(w).queues.length,0)
 }
})
test('old epoch still replays its original dispatch order and can be compared with the balanced dispatch',()=>{
 const w=trafficFixture(2)
 w.epoch=1
 step(w)
 assert.deepEqual(trafficView(w).queues,[[P-1,22,0]])
 step(w)
 assert.equal(trafficView(w).rerouted,20)
})
test('bridges placed at story setup and opened during play use the same controlled crossing',()=>{
 const text=['标题 渡河','地图 河谷','时长 20','角色 阿禾 -8 0','0 架桥 0','3 断桥 0','6 架桥 1'].join('\n')
 const w=beginEpoch(fresh('story',750,1,text),'story')
 assert.equal(trafficDetail(w,P).kind,'bridge')
 for(let i=0;i<6;i++)step(w)
 assert.equal(trafficDetail(w,P),null)
 assert.equal(trafficDetail(w,P+256).kind,'bridge')
})
test('a bridge admits a single traveller, a genuine alternate path releases a long queue and closure invalidates it',()=>{
 const w=town(7)
 delete w.build[P]
 enableTraffic(w)
 w.tiles[P]=3
 storyBridge(w,P,true)
 for(let i=1;i<=3;i++){
  w.t=i
  const plans=w.people.filter(a=>a.p===P-1).map(a=>({a,action:'探索',target:P+2}))
  beginTraffic(w,plans)
  for(const {a} of plans)moveTo(w,a,P)
  endTraffic(w)
  assert.equal(trafficDetail(w,P).served,1)
  if(i===1)assert.equal(trafficDetail(w,P).queue.length,6)
 }
 assert(w.traffic.rerouted>0)
 assert(w.people.some(a=>a.p!==P-1&&a.p!==P))
 w.tiles[P]=1
 storyBridge(w,P,false)
 assert.equal(trafficDetail(w,P),null)
 assert.equal(trafficView(w).queues.length,0)
})
test('a staffed market and gate on a real approach enforce their own finite capacities',()=>{
 const w=town(6)
 enableTraffic(w)
 w.traffic.wear[P-4]=12
 w.civic={groups:{1:{id:1,p:P,tier:'城市',market:3}}}
 const plans=w.people.map(a=>({a,action:'探索',target:P+1}))
 beginTraffic(w,plans)
 const v=trafficView(w)
 for(const kind of ['market','gate']){
  const [p,,cap]=v.sites.find(s=>s[1]===kind)
  const visitors=kind==='market'?w.people.slice(0,3):w.people.slice(3)
  for(const a of visitors){a.p=p-1;moveTo(w,a,p)}
  assert.equal(trafficDetail(w,p).served,cap)
  assert.equal(trafficDetail(w,p).queue.length,3-cap)
 }
 endTraffic(w)
 w.civic.groups[1].tier='营地';w.civic.groups[1].market=0
 assert.deepEqual(trafficView(w).sites.map(s=>s[1]),['store'])
})
function caravan(){
 const w=town(0,9)
 startSociety(w)
 w.tribes={};w.t=1
 for(const id of [1,2]){
  const p=id===1?P:P+10
  w.tribes[id]={id,p,name:'部'+id,founder:w.seq+1}
  w.build[p]={kind:'store',by:w.seq+1,stock:9,wood:5,stone:5}
  for(let j=0;j<5;j++)add(w,'human',p).tribe=id
 }
 meet(w,w.people,()=>[])
 const [g,t]=Object.values(w.civic.groups)
 t.market=1
 const [a,b,c,d]=w.people
 const r=w.civic.pairs['1-2']={i:1,j:2,hate:0,border:0,trade:0,trust:55,hits:0,peace:0,raids:0}
 const m=propose(w,g,{a,yes:[b,c],no:[d]},{kind:'换粮',t,p:t.p,r,reason:'测试',payment:'wood'})
 enableTraffic(w)
 function hour(block=false){
  w.t++
  const task=commission(w,a,{a,action:'探索'})
  beginTraffic(w,[task,{a:b,action:'取粮',target:P},{a:c,action:'取粮',target:P}])
  if(block)for(const v of [b,c])atCounter(w,v,P,'取粮',()=>changeStock(w,w.build[P],-1,'居民取用',v.name))
  arrive(w,a,task)
  settleCouncil(w)
  endTraffic(w)
 }
 return {w,m,a,g,hour}
}
test('a caravan waits to draw real goods, trades in person and unloads once after waiting at home',()=>{
 const {w,m,a,hour}=caravan()
 hour(true)
 assert.equal(m.stage,'集结')
 assert.deepEqual(m.cargo,{})
 assert.equal(w.build[P].wood,5)
 hour()
 assert.equal(m.cargo.wood,2)
 assert.equal(w.build[P].wood,3)
 for(let i=0;i<16&&m.stage==='去程';i++)hour()
 assert.equal(m.stage,'回程')
 assert(m.checkedIn)
 assert.deepEqual(m.cargo,{stock:3})
 assert.equal(w.build[P].stock,7)
 assert.equal(w.build[P+10].stock,6)
 while(a.p!==P+1&&w.t<30)hour()
 hour(true)
 assert.equal(w.build[P].stock,5)
 assert.equal(m.stage,'回程')
 hour()
 assert(m.done)
 assert.equal(w.build[P].stock,8)
 assert.equal(w.build[P].stockbook.totals['交易转入'],3)
 const slips=trafficDetail(w,P).receipts.filter(e=>e.mission===m.id)
 assert.equal(slips.length,2)
 assert.equal(slips[1].wood,-2)
 assert.equal(slips[0].delta,3)
 assert(slips.every(e=>e.wait===1))
})
test('a destroyed depot cannot credit a returning caravan at another address',()=>{
 const {w,m,g,hour}=caravan()
 hour()
 for(let i=0;i<16&&m.stage==='去程';i++)hour()
 assert.equal(m.cargo.stock,3)
 delete w.build[P]
 g.p=P+3
 const newDepot=w.build[g.p]={kind:'store',stock:2,wood:1,clan:g.id}
 for(let i=0;i<16&&!m.done;i++)hour()
 assert(m.done)
 assert.equal(newDepot.stock,2)
 assert.equal(newDepot.stockbook,undefined)
 assert.equal(trafficDetail(w,g.p).receipts.length,0)
 assert.throws(()=>moveCargo(w,newDepot,m,-2,'交易转出','wood'))
 assert.equal(newDepot.wood,1)
})
test('autonomous traffic resumes identically from a serialized checkpoint with no camera',()=>{
 const w=beginEpoch({...fresh('plenty',750),livingHistory:true,households:true},'plenty')
 for(let i=0;i<100;i++)step(w)
 assert(trafficView(w).roads.length>0)
 const copy=JSON.parse(JSON.stringify(w))
 for(let i=0;i<70;i++){step(w);step(copy)}
 assert.deepEqual(trafficView(w),trafficView(copy))
 assert.deepEqual(w.people.map(a=>a.p),copy.people.map(a=>a.p))
 for(const [p,kind] of trafficView(w).sites)if(kind==='store'){
  const b=w.build[p],book=b.stockbook
  if(book)assert.equal(b.stock,book.initial+Object.values(book.totals).reduce((a,b)=>a+b,0))
 }
})
