import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorld} from '../core/rivers.mjs'
import {shoal,chooseBank,tryBank,castLine,learnByWater,fisheryView} from '../core/fishery.mjs'
import {near,hash} from '../core/web/land.js'
import {step} from '../core/sim.mjs'
import {riverPage} from '../core/river-view.mjs'
function inlet(){
 const w=openWorld({seed:753,offline:true})
 let p=31768
 w.t=11
 while(!shoal(w,p)){p++;w.tiles[p]=2;w.tiles[p+1]=4}
 const q=p+1,[a,b,c]=w.people
 for(const person of [a,b,c])Object.assign(person,{age:305,p:q,food:14,water:72,hp:100,wood:2,bag:0,parents:[],trait:'探索',links:{},
   memory:[{k:'water',p,t:w.t,source:0}]})
 const go=(a,angling=0)=>({a,e:{},target:p,angling,action:'捕鱼'})
 const plan=(a,extra={})=>tryBank(w,a,{a,e:{},action:'探索',...extra})
 return {a,b,c,w,p,q,go,plan}
}
const next=(w,a,p,fn)=>{
 for(let i=0;i<672;i++){
  w.t++
  if(fn(hash(w.seed+3409,p,w.t))&&!shoal(w,p).locked)break
 }
 for(const m of a.memory)m.t=w.t
}
test('饥饿时可自行搁置探路。流言、冰封、职责及旧世界不会改变建议',()=>{
 const {a,w,p}=inlet()
 w.river.schema=52
 a.policy={name:'走远一点'}
 const work={a,e:{},target:a.p+1,action:'探路',policyChoice:true,decision:{state:{started:1}}}
 for(const [obj,key,v] of [[w,'fixedRoutines',true],[a,'bag',1],[a,'guide',{}],[a,'food',40],
                           [a.memory[0],'source',8],[w.river.ice,p,{end:w.t+4}],[w.river,'schema',51]]){
  const old=obj[key]
  obj[key]=v
  assert.equal(chooseBank(w,a,work),work,key)
  if(old==null)delete obj[key];else obj[key]=old
 }
 const run=chooseBank(w,a,work)
 assert.equal(run.action,'捕鱼')
 assert.equal(run.target,p)
 assert.ok(!run.policyChoice&&!run.decision)
 assert.equal(a.policy.shore.proposed,a.p+1)
 assert.equal(a.policy.shore.times,1)
 assert.equal(work.policyChoice,true)
 assert.deepEqual(work.decision.state,{started:1})
})
test('鱼群只在清晰可见的现有岸边试捕，保护执行中的职责和近处口粮',()=>{
 const {a,w,p,plan}=inlet()
 assert.equal(plan(a).angling,0)
 assert.equal(plan(a,{action:'取粮',target:a.p}).angling,undefined)
 for(const flag of ['duty','guide','load','bag','supplyTrip','project','boatJob']){
  a[flag]=1;assert.equal(plan(a).angling,undefined);a[flag]=0
 }
 a.memory[0].source=17;assert.equal(plan(a).angling,undefined)
 a.memory[0].source=0;a.memory[0].t--
 assert.equal(plan(a).angling,undefined)
 a.memory[0].t++
 w.tiles[p]=4
 assert(!shoal(w,p));assert.equal(plan(a).angling,undefined)
 w.tiles[p]=2
 w.river.ice[p]={end:w.t+20}
 assert.equal(plan(a).angling,undefined)
 delete w.river.ice[p]
 w.river.schema=18
 assert(!shoal(w,p));assert(!fisheryView(w,p));assert.equal(plan(a).angling,undefined)
})
test('一次捕获只进一个人的口粮，鱼群会捕尽，严冬不生长，休养以后重新游回来',()=>{
 const {a,b,w,p,go}=inlet()
 next(w,a,p,n=>n<.03)
 w.river.fishing={...fisheryView(w),spots:{[p]:{at:w.t,left:1,caught:4}},caught:4,depleted:0,barren:0,attempts:0,methods:[{tried:0,caught:0}]}
 castLine(w,go(a));castLine(w,go(b))
 assert.equal(w.river.fishing.caught,5)
 assert.equal(w.river.fishing.barren,1)
 assert.equal(a.food,52);assert.equal(b.food,14)
 assert.equal(shoal(w,p).n,0)
 let t=w.t,rate=shoal(w,p).rate
 w.t=t+96+rate-1;assert.equal(shoal(w,p).n,0)
 w.t++;assert.equal(shoal(w,p).n,1)
 w.t=504;let row=w.river.fishing.spots[p]
 Object.assign(row,{at:504,left:1})
 assert.equal(shoal(w,p).locked,true)
 w.t=672;assert.equal(shoal(w,p).n,1)
 w.t+=rate;assert.equal(shoal(w,p).n,2)
 const before=JSON.stringify(w)
 const d=riverPage(w,{page:'地块',p})
 assert.equal(d.fish.places[0].n,2)
 assert.equal(d.area.find(a=>a[0]===p)[11],2)
 assert.equal(JSON.stringify(w),before)
})
test('失手后自己尝试新渔具，要先付木料，不能当小时再捕获，存读档不丢损耗',()=>{
 const {w,a,p,go,plan}=inlet()
 next(w,a,p,n=>n>.95)
 castLine(w,go(a));assert.equal(a.fishing.missed,1)
 w.t++;a.memory[0].t++
 const gear=plan(a)
 assert(gear.angling>0)
 const left=shoal(w,p).n
 castLine(w,gear)
 assert.equal(shoal(w,p).n,left)
 assert.equal(w.river.fishing.attempts,1)
 assert.equal(a.wood,2-gear.angling)
 const durable=a.fishing.gear[gear.angling]
 next(w,a,p,n=>n<.05)
 const clone=JSON.parse(JSON.stringify(w)),b=clone.people[a.id-1]
 for(const [world,who] of [[w,a],[clone,b]]){
  castLine(world,go(who,gear.angling))
  assert.equal(who.fishing.gear[gear.angling],durable-1)
  assert.equal(who.fishing.landed,1)
  assert.equal(shoal(world,p).n,left-1)
  assert.equal(world.river.fishing.revised,1)
 }
 assert.deepEqual(clone.river.fishing,w.river.fishing)
})
test('岸边见习只留下线索，远处与睡着的人没看见，亲自制具和捕获才算学会',()=>{
 const {w,a,b,c,p,go,plan}=inlet(),demo=go(a,1)
 castLine(w,demo)
 next(w,a,p,n=>n<.06)
 castLine(w,demo)
 assert(demo.display)
 const pos=b.p;b.p+=5
 learnByWater(w,[demo,{a:b},{a:c,sleeping:true}])
 assert(!c.fishing&&!b.fishing)
 b.p=pos
 learnByWater(w,[demo,{a:b}])
 assert.equal(b.fishing.watched,1);assert.equal(w.river.fishing.repeated,0)
 assert.equal(b.food,14)
 w.t++;b.memory[0].t=w.t
 const idea=plan(b);assert.equal(idea.angling,1)
 castLine(w,idea);assert.equal(b.wood,1)
 next(w,b,p,n=>n<.06)
 castLine(w,go(b,1))
 assert.equal(w.river.fishing.repeated,1)
 const event=riverPage(w,{page:'营造'}).fish.history[0]
 assert.equal(event.tag,'学会')
 assert.equal(event.mentor,a.id);assert.equal(event.taughtAt,p)
 assert.ok(event.seen<w.t)
 next(w,b,p,n=>n<.06)
 castLine(w,go(b,1))
 assert.equal(w.river.fishing.repeated,1)
})
test('新世界居民自己在可见水边尝试，无需玩家指定行动',()=>{
 const {w,a,p,q}=inlet()
 for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){
  const h=q+x+y*256
  if(h!==p){w.items[h]='';w.tiles[h]=4}
 }
 for(const b of w.people)if(b!==a)b.dead=true
 w.t=40
 a.memory=[]
 for(let i=0;i<4;i++){step(w);w.pending=[]}
 assert(w.river.fishing?.attempts>0)
 assert(near(q).includes(p))
})
