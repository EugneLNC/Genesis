// node --test tests/river-settlement-map.test.mjs
// Short, in-memory projections only. No client, database, saves or model calls.
import test from 'node:test'
import assert from 'node:assert/strict'
import {settlementMap} from '../core/settlement-map.mjs'

function town(){
 const book={recent:[]}
 const g={p:17,id:2,depots:[17],n:3,stock:9,need:3,name:'河湾'}
 const w={t:120,river:{guard:2,works:[],control:{},inventions:[]},
  crafts:{patterns:[{stone:0},{stone:2}],groups:{}},
  build:{17:{kind:'store',clan:2,stock:9,stockbook:book}}}
 const people=[{id:1,tribe:2,kind:'human',p:14,act:'收割',tool:{id:2}},
  {id:2,tribe:2,kind:'human',p:15,act:'收割'},
  {id:3,tribe:2,kind:'human',p:16,act:'采木',tool:{id:1}}]
 const society={groups:[g],parties:[],pairs:[]}
 return {w,g,book,society,people,read:()=>settlementMap(w,society,people)[2]}
}

test('only observed work and carried tools appear; ownership alone never grants an era',()=>{
 const {w,society,people,read}=town()
 people.push({...people[0],dead:true},{...people[1],tribe:3},{...people[1],kind:'wolf'})
 const before=structuredClone([w,society,people])
 assert.deepEqual(read(),{a:['收割',2,14],u:[1,1]})
 assert.deepEqual([w,society,people],before)
 w.crafts.groups[2]={era:1}
 people[0].act='试制秘密方案';people[1].act='前往授艺'
 assert.deepEqual(read(),{a:['试制工具',1,14],u:[1,1],era:1})
 assert.deepEqual(settlementMap(w,null,people),{})
 assert.deepEqual(settlementMap({},society,people),{})
})

test('a trip carrying food is not a delivery; a stale, displaced or foreign stockbook cannot speak for this town',()=>{
 const {w,g,book,society,read}=town()
 society.parties=[{kind:'赈济',stage:'去程',to:g.id,cargo:{stock:12}}]
 assert.equal(read().r,undefined)
 book.recent=[
  {t:119,kind:'居民取用',delta:-1},{t:117,kind:'赈济转入',delta:4,actor:'不可见'},
  {t:119,kind:'盘点差额',delta:5},{t:121,kind:'遭掠夺',delta:-3},{t:108,kind:'遭掠夺',delta:-3}]
 assert.deepEqual(read().r,['赈济转入',4,117,17])
 w.river.control[17]={captured:true}
 assert.equal(read().r,undefined)
 delete w.river.control[17]
 w.build[17].clan=3
 assert.equal(read().r,undefined)
 w.build[17]={kind:'store',clan:2}
 assert.equal(read().r,undefined)
 g.depots.push(19)
 w.build[19]={kind:'store',clan:2,stockbook:book}
 assert.deepEqual(read().r,['赈济转入',4,117,19])
 w.t=140
 assert.equal(read().r,undefined)
})

test('pending, finished, abandoned and destroyed projects are distinguished without reading the full history',()=>{
 const {w,read}=town()
 const pending={kind:'架桥',g:2,p:441,status:'备料',t:111}
 w.river.works=[pending,...Array(80).fill({kind:'修渠',g:3,p:21,status:'施工',t:109})]
 w.river.pendingWorks={20:0}
 const j={kind:'修渠',g:2,p:23,status:'落成',t:101,end:108}
 w.river.works.push(j)
 assert.deepEqual(read().b,['架桥','备料',111,441])
 pending.status='施工'
 assert.deepEqual(read().b,['架桥','施工',111,441])
 pending.status='停工';pending.end=119
 delete w.river.pendingWorks[20]
 w.river.works.push(pending)
 assert.deepEqual(read().b,['架桥','停工',119,441])
 pending.status='毁坏'
 assert.deepEqual(read().b,['修渠','落成',108,23])
 w.t=132
 assert.equal(read().b,undefined)
})

test('a failed workshop attempt is paired only with a later build by that life and material in that tribe',()=>{
 const {w,read}=town()
 const fail={id:8,life:1,g:2,t:80,p:7,kind:'fail',grade:2,msg:'内部记录'}
 const success={...fail,t:113,p:12,kind:'copy'}
 for(const invalid of [{t:114},{t:48},{grade:1},{life:2},{g:3},{id:9},{kind:'idea'}]){
  w.river.inventions=[{...fail,...invalid},success]
  assert.deepEqual(read().i,['copy',2,113,12])
  assert.equal(read().m,undefined)
 }
 w.river.inventions=[fail,{...success,t:90},success]
 assert.deepEqual(read().i,['copy',2,113,12])
 w.river.inventions=[fail,success]
 assert.deepEqual(read().i,['copy',2,113,12,80,7])
 assert.deepEqual(read().m,[8,1])
 success.kind='heir'
 assert.deepEqual(read().i,['heir',2,113,12])
 w.t=125
 assert.equal(read().i,undefined)
})

test('a thousand residents and many camps keep one compact packet and prioritize the guardian',()=>{
 const {w,society}=town()
 w.t=153816
 w.river.almanac={chapters:[{t:0}],threads:[],start:{bins:[]}}
 const people=[]
 society.groups=[]
 for(let i=1;i<=100;i++){
  const p=32000+i
  society.groups.push({id:i,p,n:10,stock:20,need:7,depots:[p]})
  w.build[p]={kind:'store',clan:i,stockbook:{recent:[{t:w.t-2,kind:'收成入仓',delta:3}]}}
  w.crafts.groups[i]={era:2}
  const e={t:w.t,p,kind:'invent',id:i*10,life:1,g:i,grade:1}
  if([45,67,99,100].includes(i)||i<=2){
   w.river.almanac.start.bins.push([i,1])
   w.river.almanac.threads.push({t:150000,p,key:'tier'+i})
   w.river.inventions.push({...e,t:w.t-5,kind:'fail'},e)
   w.river.works.push({kind:'修渠',g:i,p,status:'施工',t:w.t-1})
  }
  for(let j=0;j<10;j++)people.push({id:10*i+j,life:1,tribe:i,kind:'human',p:p+j,act:'讲河灯故事',tool:{id:1+j%2}})
 }
 w.river.guard=100
 society.pairs.push({i:45,j:67,war:true})
 society.nations=[{capital:99}]
 const rows=settlementMap(w,society,people)
 assert.equal(Object.keys(rows).length,5)
 for(const id of [100,45,67,99])assert.deepEqual(rows[id].u,[5,5])
 assert.ok(Object.values(rows).every(d=>d.a&&d.b&&d.i&&d.m&&d.u&&d.era&&d.r))
 assert.ok(Buffer.byteLength(JSON.stringify({settlements:rows}))<1024)
})

test('only actual carried grain and a matching public granary produce a delivery arrow',()=>{
 const {w,people,read}=town()
 Object.assign(people[2],{p:257,from:256,trail:[256,255,254],life:2,act:'运粮入仓',bag:4,goal:17})
 assert.deepEqual(read().a,['运粮入仓',1,257])
 assert.deepEqual(read().w,[3,2,'W',4,17],'never draw across the horizontal seam')
 people[2].from=42
 assert.equal(read().w[2],'','no path through a teleport')
 people[2].from=258;people[2].trail=[258,259,260,516,772,1028]
 assert.equal(read().w[2],'EEESS')
 for(const change of [{bag:0},{goal:18},{act:'采木'},{goal:257}]){
  const old={...people[2]}
  Object.assign(people[2],change)
  assert.ok(!read().w||read().w.length===2)
  people[2]=old
 }
 w.river.control[17]={captured:true}
 assert.equal(read().w,undefined)
})

test('a caravan trail is attached to its publicly visible mission and the correct leader only',()=>{
 const {w,society,people,read}=town()
 const m={id:35,lead:1,from:2,stage:'回程',life:6,left:88,track:[525,269,270,14]}
 w.people=people;w.civic={parties:[m]}
 const a=people[0]
 Object.assign(a,{life:6,duty:35,from:270,trail:[270,271]})
 assert.equal(read().q,undefined)
 const publicMission={id:35,from:2,stage:'回程',p:14}
 society.parties.push(publicMission)
 assert.deepEqual(read().q,[35,1,6,88,'SWS'])
 assert.deepEqual(m.track,[525,269,270,14])
 m.track=[277,276]
 assert.deepEqual(read().q,[35,1,6,88,'S'],'stale track never joined to recent private history')
 a.from=14
 assert.deepEqual(read().q,[35,1,6,88,''])
 for(const change of [{life:7},{duty:33},{dead:true},{tribe:5},{p:15}]){
  const old={...a}
  Object.assign(a,change)
  assert.equal(read().q,undefined)
  Object.assign(a,old)
 }
 publicMission.stage='去程'
 assert.equal(read().q,undefined)
})

test('a founding bin and dated tier change require actual public records',()=>{
 const {w,g,read}=town()
 g.tier='城市'
 assert.equal(read().v,undefined)
 w.river.almanac={chapters:[{t:0}],start:{bins:[[2,15]]},threads:[{key:'tier1',p:18,t:83},{key:'tier2',p:17,t:121}]}
 assert.deepEqual(read().v,[0,15])
 w.river.almanac.threads[1].t=96
 assert.deepEqual(read().v,[0,15,96,17])
 w.river.almanac.start.bins=[]
 assert.deepEqual(read().v,[-1,-1,96,17])
 w.river.almanac.turns=[
  {g:2,t:96,theme:'tier',words:'河湾长成了一座城。'},
  {g:1,t:109,theme:'tier',words:'邻居的变化'},
  {g:2,t:121,theme:'tier',words:'未来的变化'},
  {g:2,t:111,theme:'start',words:'另一个主题'}]
 w.river.almanac.threads=[]
 assert.equal(read().v,undefined)
 assert.deepEqual(read().h,[96,'河湾长成了一座城。'])
})

test('a real offline village can replay both attempts from the public map without changing old saves',async()=>{
 const {openWorld}=await import('../core/rivers.mjs')
 const {frame,step}=await import('../core/sim.mjs')
 const w=openWorld({seed:750,play:'guardian',offline:true})
 const current=w.river.schema
 w.river.schema=88
 assert.equal('settlements' in frame(w),false)
 w.river.schema=current
 const scenes=new Map()
 let sawRetry=false,sawBuild=false,sawReceipt=false,sawCargo=false,sawParty=false,sawTier=false,sawAccount=false
 for(let i=0;i<=110;i++){
  const s=frame(w)
  const rows=s.settlements
  scenes.set(s.t,s.people)
  assert.ok(Buffer.byteLength(JSON.stringify(rows))<1024)
  for(const [id,d] of Object.entries(rows)){
   if(d.w?.length===5){
    const [who,life,path,quantity,goal]=d.w
    const a=w.people[who-1]
    assert.equal(a.p,d.a[2]);assert.equal(a.life,life)
    assert.equal(w.build[goal].clan,+id)
    assert.equal(a.bag,quantity)
    assert.match(path,/^[NESW]{0,5}$/)
    sawCargo=true
   }
   if(d.q){
    const [party,who,life,t,path]=d.q
    const m=w.civic.parties.find(a=>a.id===party)
    assert.equal(m.lead,who);assert.equal(m.life,life);assert.equal(m.left??-1,t)
    assert.match(path,/^[NESW]{0,5}$/)
    if(path)sawParty=true
   }
   if(d.v?.length===4){
    assert.ok(w.river.almanac.threads.some(x=>x.key==='tier'+id&&x.t===d.v[2]&&x.p===d.v[3]))
    sawTier=true
   }
   if(d.h){
    assert.ok(w.river.almanac.turns.some(e=>e.theme==='tier'&&e.g===+id&&e.t===d.h[0]&&e.words===d.h[1]))
    sawAccount=true
   }
   if(d.b){
    const [kind,status,,p]=d.b
    assert.ok(w.river.works.some(j=>j.g===+id&&j.kind===kind&&j.p===p&&j.status===status))
    sawBuild=true
   }
   if(d.r){
    const [kind,delta,t,p]=d.r
    assert.ok(w.build[p].stockbook.recent.some(x=>x.kind===kind&&x.delta===delta&&x.t===t))
    sawReceipt=true
   }
   if(d.i?.length===6){
    const [kind,grade,t,p,before,where]=d.i
    const e=w.river.inventions.find(x=>x.g===+id&&x.grade===grade&&x.kind===kind&&x.t===t&&x.p===p)
    const f=w.river.inventions.find(x=>x.g===+id&&x.grade===grade&&x.kind==='fail'&&x.t===before&&x.p===where)
    assert.equal(e.id,f.id)
    assert.equal(e.life,f.life)
    assert.deepEqual(d.m,[f.id,f.life])
    const stoodAt=(hour,pos)=>scenes.get(hour)?.some(a=>a[0]===e.id&&a[1]===pos&&a[4]===+id&&a[6]===e.life)
    assert.ok(stoodAt(before,where)&&stoodAt(t,p))
    sawRetry=true
   }
  }
  if(i<110)step(w)
 }
 assert.ok(sawRetry&&sawBuild&&sawReceipt)
 assert.ok(sawCargo&&sawParty&&sawTier&&sawAccount)
})
