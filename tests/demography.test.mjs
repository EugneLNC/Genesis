import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,step,center} from '../core/sim.mjs'
import {startCensus,populationView,familyView,households,lifespan,carePlan,deliver} from '../core/demography.mjs'
import {add,death} from '../core/world.mjs'
import {cycle,farmPlan,plot,settleFarm} from '../core/farm.mjs'
import {MAX_LIVE} from '../core/capacity.mjs'

function family(){
 const w=fresh('tribe',750,1)
 const a=add(w,'human',center),b=add(w,'human',center+1)
 const relative=add(w,'human',center+1,[a])
 const hungry=add(w,'human',center-1)
 for(const x of [a,b,relative,hungry])x.age=240
 hungry.food=12
 w.t=250;startCensus(w)
 return {w,a,b,relative,hungry}
}
test('a willing adult behind relatives and hungry neighbours can form a family; food is conserved',()=>{
 const {w,a,b,relative,hungry}=family()
 a.bag=1;a.childAt=48 // Legacy save, no nextBirth.
 const total=a.food+b.food
 for(let i=0;i<150&&w.demography.births===1;i++,w.t++)
  households(w,[a],()=>[relative,hungry,b],add,300)
 const child=w.people.at(-1)
 assert.deepEqual(child.parents,[a.id,b.id])
 assert.equal(a.food+b.food+child.food,total)
 assert.equal(a.bag+b.bag+child.bag,1)
 assert.equal(child.age,0)
 assert.equal(familyView(w,a).partner.id,b.id)
 assert.equal(familyView(w,b).children[0].id,child.id)
 assert.equal(populationView(w).couples,1)
 assert.equal(populationView(w).births,2)
 assert.equal(populationView(w).animals,1)
 const count=w.people.length
 a.food=b.food=100
 for(let i=0;i<100;i++,w.t++)households(w,[a,b],p=>[p===a?b:a],add,count)
 assert.equal(w.people.length,count)
 death(w,a,'衰老')
 assert.equal(populationView(w).causes.衰老,1)
 assert.equal(populationView(w).couples,0)
 assert.equal(familyView(w,child).parents[0].dead,true)
})
test('the shared ceiling is respected; no births when either parent is unfit',()=>{
 const {w,a,b}=family()
 assert(MAX_LIVE>300)
 const n=w.people.length
 for(let i=0;i<80;i++,w.t++)households(w,[a],()=>[b],add,MAX_LIVE)
 assert(w.demography.blocks.世界容量>0)
 b.hp=3
 for(let i=0;i<80;i++,w.t++)households(w,[a],()=>[b],add,n)
 assert.equal(w.people.length,n)
})
test('family deliveries require a physical handoff and consume a carried ration exactly once',()=>{
 const {w,a,relative}=family()
 a.bag=1;relative.food=20;relative.p=center+3
 const job=carePlan(w,a,{action:'探索'},[relative])
 assert.equal(job.action,'送饭')
 deliver(w,a,relative)
 assert.equal(relative.food,20)
 a.p=center+2
 deliver(w,a,relative);deliver(w,a,relative)
 assert.equal(a.bag,0);assert.equal(relative.food,64)
 assert.equal(familyView(w,relative).care,1)
 assert.equal(populationView(w).deliveries,1)
})
test('one person claims a field, spends wood to conserve moisture and still needs seeds',()=>{
 const {w,a,b}=family()
 w.t=45
 plot(w,center,'bean',true,a.id)
 const field=w.build[center]
 field.moisture=60;field.growth=2
 for(const p of [a,b]){p.wood=1;p.memory=[{k:'farm',p:center,t:w.t}]}
 cycle(w)
 const task=farmPlan(w,a,{action:'探索'})
 assert.equal(task.action,'覆田')
 assert.notEqual(farmPlan(w,b,{action:'探索'}).action,'覆田')
 settleFarm(w,a,center,task.action)
 assert.equal(a.wood,0)
 for(let i=0;i<32;i++){w.t++;cycle(w)}
 assert.equal(field.stock,5)
 settleFarm(w,a,center,'收割');a.bag=0
 settleFarm(w,a,center,'收割')
 assert(!field.seeded)
 const before=a.bag
 settleFarm(w,a,center,'播种')
 assert(field.seeded);assert.equal(a.bag,before-1)
})
test('founders are staggered and exactly replayable, observation does not alter the population',()=>{
 const w=fresh('valley',750,23)
 assert.equal(populationView(w).human,20)
 step(w)
 const people=w.people.filter(a=>a.kind==='human')
 assert(new Set(people.map(a=>lifespan(w,a)-a.age)).size>10)
 const copy=structuredClone(w)
 for(const v of [w,copy])for(let i=0;i<49;i++){
  if(v===w)populationView(v)
  v.pending=[];step(v)
 }
 assert.deepEqual(w,copy)
 assert.equal(w.demography.trend.at(-1)[0],48)
 const demo=fresh('frontier',750)
 step(demo)
 assert.equal(populationView(demo).enabled,false)
 assert.equal(demo.demography,undefined)
})
