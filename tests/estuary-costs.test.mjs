import test from 'node:test'
import assert from 'node:assert/strict'
import {estimateRoad,rememberRoad,priceWalks} from '../core/estuary-steps.mjs'
import {fisherOrigin,firstFisher,compileFisher,fishingChoice} from '../core/estuary-counsel.mjs'

test('只在新版采用估时。离线回放只切换一人一次的决定，不能影响在线居民',()=>{
 const a={id:2,kind:'human',life:1,fishing:{life:1}},w={t:7,river:{versions:[],schema:27}}
 const x={failed:true,meal:true,costly:false}
 const current=fisherOrigin(w)
 assert.notEqual(current,firstFisher)
 assert.deepEqual(compileFisher(current.code,current),current.table)
 assert.equal(fishingChoice(w,a,x).way,'试捕')
 assert.equal(fishingChoice(w,a,{...x,costly:true}).way,'转食')
 assert.equal(fishingChoice(w,a,{...x,thin:true,dry:true}).way,'留鱼')
 assert.equal(fishingChoice(w,a,{...x,meal:false,thin:true,dry:true,hungry:true}).way,'试捕')
 w.river.holdFisher={id:2,life:1,t:7}
 assert.equal(fishingChoice(w,a,x).way,'试捕')
 w.offline=true
 assert.equal(fishingChoice(w,a,x).way,'转食')
 assert(priceWalks(w,{...a,id:3}))
 assert(priceWalks(w,{...a,life:2}))
 w.t++
 assert.equal(fishingChoice(w,a,x).way,'试捕')
 w.fixedRoutines=true
 assert.equal(fisherOrigin(w,a),firstFisher)
 w.fixedRoutines=false
 for(let schema=20;schema<=26;schema++){
  w.river.schema=schema
  assert.equal(fisherOrigin(w,a),firstFisher)
  assert.equal(fishingChoice(w,a,x).way,'转食')
 }
})

test('旧路走慢了先补脚程，后来的路走得快会改回原估法。估计在出发时保存，不把这次结果算进来',()=>{
 const w={t:11,custom:{}},s={},a={from:20000,p:20001,memory:[]},goal=20003
 const z={action:'觅食',target:goal,a}
 const forecast=()=>estimateRoad(s,w.t,goal,'觅食',3,3,0)
 function journey(span){
  a.memory=[{k:'bean',p:goal,t:w.t}]
  a.from=goal-3;a.p=goal-2
  const expected=forecast().costs
  rememberRoad(w,z,s)
  assert.deepEqual(s.foodRoad.costs,expected)
  w.t+=span-1;a.p=goal;a.from=goal-1
  rememberRoad(w,{...z,forageAt:goal},s);w.t++
  assert.equal(s.foodRoad,undefined)
  const row=s.foodRoads.at(-1)
  assert.equal(row.hours,span)
  assert.deepEqual(row.costs,expected)
 }
 assert.equal(forecast().hours,3)
 journey(8)
 assert.equal(forecast().hours,6)
 assert.equal(forecast().via,'同一去处')
 assert.equal(estimateRoad(s,w.t,goal+1,'觅食',3,3,0).via,'同类食源')
 assert.equal(estimateRoad(s,w.t,goal,'取粮',3,3,0).hours,3)
 journey(3)
 assert.equal(forecast().via,'眼前脚程')
 assert.equal(forecast().hours,3)
 journey(8);journey(8)
 assert.equal(forecast().via,'同一去处')
 assert.equal(forecast().hours,6)
 for(let i=0;i<6;i++)journey(3)
 assert.equal(s.foodRoads.length,8)
 assert.equal(forecast().n,8)
 w.t+=168
 assert.equal(forecast().n,0)
})

test('排到柜台才知仓空，下一次估入白走的工时。受赠或临时改道不记为取粮成功',()=>{
 const w={t:20,custom:{}},s={},goal=23005
 const a={from:goal-4,p:goal-3,sight:5,memory:[{p:goal,k:'house',stock:3,t:w.t}]}
 const z={a,action:'取粮',target:goal}
 rememberRoad(w,z,s)
 w.t+=3;a.p=goal;a.from=goal-1
 a.lastTransit={t:w.t,result:'排队'}
 rememberRoad(w,z,s)
 assert(s.foodRoad&&!s.foodRoads)
 w.t++;a.from=goal
 rememberRoad(w,z,s)
 assert.equal(s.foodRoads[0].hours,5)
 assert.equal(s.foodRoads[0].fed,false)
 const next=estimateRoad(s,w.t+1,goal,z.action,4,4,0)
 assert.deepEqual(next.costs,[4,9,9])
 assert.deepEqual(next.errors,[2,2,2])
 assert.equal(next.hours,9)
 a.p=goal-3;a.from=goal-4
 w.t++;a.memory[0].t=w.t
 rememberRoad(w,z,s)
 w.t++;a.food=80
 rememberRoad(w,{a,action:'进食',target:a.p},s)
 assert.equal(s.foodRoad,undefined)
 assert.equal(s.foodRoads.length,1)
 w.t++;a.memory[0].t=w.t
 rememberRoad(w,z,s)
 w.t+=4;a.p=goal;a.from=goal
 rememberRoad(w,{...z,storeAt:goal},s)
 assert.equal(s.foodRoads[1].fed,true)
})

test('只有亲眼看见目的地空了才把折返记作扑空，远处失去线索算中断',()=>{
 for(const range of [3,8]){
  const w={t:20,custom:{}},s={},a={from:21300,p:21301,sight:4,memory:[{p:21308,k:'bean',t:18}]}
  rememberRoad(w,{a,action:'觅食',target:21308},s)
  w.t+=6;a.from=21308-range;a.p=a.from-1;a.memory=[]
  rememberRoad(w,{a,action:'探索',target:a.p},s)
  assert.equal(s.foodRoad,undefined)
  if(range===3)assert.equal(s.foodRoads[0].fed,false)
  else assert.equal(s.foodRoads,undefined)
 }
})
