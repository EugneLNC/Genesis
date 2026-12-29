import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorld} from '../core/rivers.mjs'
import {countHomes,seeDoor,settleInstead,occupy,overnight,dwelling} from '../core/homes.mjs'
import {tile} from '../core/web/land.js'
import {step} from '../core/sim.mjs'
import {revive} from '../core/world.mjs'
import {riverPage} from '../core/river-view.mjs'
const village=()=>{
 const w=openWorld({seed:750,play:'guardian',offline:true})
 step(w);w.pending=[]
 const p=w.people[0].p
 assert(tile(w,p)>=3&&tile(w,p)<7)
 w.build[p]={kind:'home',by:11,stock:0}
 for(const a of w.people)if(a.kind==='human'){
  Object.assign(a,{p,home:p+17,built:false,wood:4,age:186,hp:90,food:90,water:90,memory:[{p,k:'house',building:'home',t:1,source:0}]})
 }
 return {w,p}
}
function count(w,t){
 w.t=t;countHomes(w,w.people,Object.keys(w.build))
}
function choose(w,a,action='建造'){
 const m=a.memory[0]
 m.t=w.t;seeDoor(w,w.build[m.p],m)
 return settleInstead(w,a,{a,action,target:a.p,e:{}})
}
test('远行和出征不使住房空置，无人居住两日且亲眼看过才会考虑接手',()=>{
 const {w,p}=village(),[a,b]=w.people
 b.p+=35;b.home=p;b.duty=2
 count(w,1);count(w,121)
 assert.equal(w.build[p].quiet,undefined)
 assert.equal(choose(w,a).action,'建造')
 b.home+=12
 count(w,133);count(w,169)
 assert.equal(choose(w,a).action,'建造')
 count(w,181)
 const offer=choose(w,a)
 assert.equal(offer.action,'修葺旧屋')
 assert.equal(offer.quiet,133)
 a.memory[0].source=2
 assert.equal(choose(w,a).action,'建造')
 a.memory=[]
 assert.equal(settleInstead(w,a,{action:'建造'}).action,'建造')
})
test('同一间旧屋同时有人来修，只付一次木料，读档仍能接着修',()=>{
 const {w,p}=village(),[a,b]=w.people
 count(w,1);count(w,49)
 const x=choose(w,a),y=choose(w,b)
 occupy(w,a,x)
 occupy(w,b,y)
 assert.equal(w.build[p].refit.id,a.id)
 assert.equal(b.wood,4)
 assert.equal(b.memory[0].oldHouse,undefined)
 const saved=JSON.parse(JSON.stringify(w))
 for(const live of [w,saved]){
  live.t++
  const [u,v]=live.people
  occupy(live,u,choose(live,u))
  assert.equal(u.home,p)
  assert.equal(u.wood,3)
  assert.equal(live.build[p].by,11)
  assert.equal(live.build[p].restored.id,u.id)
  occupy(live,v,{...y,a:v})
  assert.equal(v.wood,4)
  assert.equal(live.river.homes.repairs,1)
  const report=riverPage(live,{page:'营造',p}).homes
  assert.ok(report.pins.some(([q,k])=>q===p&&k==='旧屋'))
  const site=riverPage(live,{page:'地块',p}).home
  assert.deepEqual(site.people,[a.id])
  assert.equal(site.available,false)
  assert.equal(site.entry.empty,49)
  assert.equal(report.spent,1)
 }
})
test('复查屋主、房屋消失、遭到洪水以及换代，均不可继续旧施工',()=>{
 for(const change of ['resident','destroyed','flood','life']){
  const {w,p}=village(),[a,b]=w.people
  count(w,1);count(w,49)
  const x=choose(w,a)
  occupy(w,a,x)
  w.t++
  if(change==='resident')b.home=p
  if(change==='destroyed')delete w.build[p]
  if(change==='flood')w.tiles[p]=1
  if(change==='life')a.life++
  occupy(w,a,x)
  assert.equal(a.wood,4,change)
  assert.equal(w.river.homes.repairs,0,change)
 }
})
test('成年人须在远方同一带实际过夜，短途经过、临时缺粮和别人传话均不迁居',()=>{
 const {w,p}=village(),[a]=w.people
 count(w,1);count(w,49)
 a.wood=1;a.built=true
 for(const t of [49,50,51,73]){
  w.t=t;overnight(w,a)
  assert.equal(choose(w,a,'探索').action,'探索')
 }
 w.t=97;overnight(w,a)
 a.food=58
 assert.equal(choose(w,a,'探索').action,'探索')
 a.food=90
 const z=choose(w,a,'探索')
 assert.equal(z.away,3)
 occupy(w,a,z);w.t++
 occupy(w,a,choose(w,a,'探索'))
 assert.equal(a.home,p)
 assert.equal(a.wood,0)
 assert.equal(w.river.homes.moved,1)
 assert.equal(w.build[p].restored.nights,3)
 a.home+=12;a.wood=3
 for(const t of [145,169,193]){w.t=t;overnight(w,a)}
 assert.equal(choose(w,a,'探索').action,'探索')
})
test('暂缓施工不保留永久锁，15 版存档不会获得入住功能',()=>{
 const {w,p}=village(),[a,b]=w.people
 count(w,1);count(w,49)
 occupy(w,a,choose(w,a))
 count(w,73)
 assert.equal(w.build[p].refit,undefined)
 occupy(w,b,choose(w,b))
 assert.equal(w.build[p].refit.id,b.id)
 w.river.schema=15
 delete w.river.homes
 count(w,97)
 assert.equal(dwelling(w,p),undefined)
 assert.equal(choose(w,a).action,'建造')
})

test('复活者保留未转手的旧居，已经转手的旧屋由新住户继续使用',()=>{
 for(const taken of [true,false]){
  const {w,p}=village(),[a,b]=w.people
  Object.assign(a,{home:p,built:true,dead:true,deathT:35,assistance:{life:a.life,events:[]}})
  w.t=96
  if(taken){w.build[p].restored={t:93,id:b.id};b.home=p}
  assert.equal(revive(w,a,{cost:0,p:'here',memory:'all',hp:100,times:1},'归来'),true)
  assert.equal(a.home,taken?undefined:p)
  assert.equal(a.built,!taken)
  assert.equal(a.assistance,undefined)
  if(taken)assert.equal(b.home,p)
 }
})
