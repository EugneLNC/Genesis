import test from 'node:test'
import assert from 'node:assert/strict'
import {sip} from '../core/bread-trail.mjs'
import {presentNeeds,followLives,beginCare} from '../core/needs.mjs'
import {openWorld} from '../core/rivers.mjs'
import {firstFord} from '../core/first-ford.mjs'
import {future,followOmen,witnessOmen} from '../core/omen-study.mjs'
import {apply,step} from '../core/sim.mjs'
import {touchAlmanac} from '../core/almanac.mjs'
import {scene,installed} from './dawn-samples.mjs'
const villagers=()=>openWorld({purpose:true,agency:true,play:'sandbox',seed:7318,offline:true})
test('these are observations of different groups, not simulated requests',()=>{
 const w=villagers(),before=structuredClone(w)
 const a=presentNeeds(w)
 assert.deepEqual(structuredClone(w),before)
 assert.equal(a.list.length,3)
 assert.equal(new Set(a.list.map(q=>q.id)).size,3)
 for(const row of a.list){
  const person=w.people[row.who.id-1]
  assert.equal(row.who.p,person.p)
  assert.equal(row.who.food,Math.floor(person.food))
  assert.ok(!row.who.agency&&!row.who.memory)
 }
 assert.throws(()=>beginCare(w,10000))
 w.river.play='league'
 assert.throws(()=>presentNeeds(w))
 assert.throws(()=>beginCare(w,1))
 assert.equal(presentNeeds(openWorld({map:'empty'})).list.length,0)
})
test('one observation per settled hour, missing lives never become relief',()=>{
 const w=firstFord(),a=w.people[0],s=presentNeeds(w),watch=followLives(w,s)
 a.water=20
 watch.record()
 w.t++;watch.record()
 w.t++;a.food=50;watch.record()
 w.t++;a.water=50;watch.record()
 assert.equal(watch.result()[0].drink,undefined)
 w.t++;sip(w,a);a.water=100;watch.record()
 w.t++;a.life++;watch.record()
 w.t++;a.life--;watch.record()
 const r=watch.result()[0]
 assert.deepEqual([r.hungry,r.thirsty,r.low,r.observed,r.meal,r.drink,r.alive],[1,2,2,4,2,4,false])
 assert.deepEqual(r.readings.slice(-2),[null,null])
})
test('free water regeneration is not drinking, immediate relief from rain counts at zero',async()=>{
 const w=firstFord(),a=w.people[0]
 a.water=60
 const result=future(w,{kind:'rain',p:a.p,radius:5,hours:4,care:a.id})
 assert.ok(result.cases[0].without.water>60)
 assert.equal(result.cases[0].without.drank,false)
 assert.equal(result.cases[0].with.drank,true)
 assert.equal(result.care.with[0].drink,0)
 const packets=[],g={w,id:1,fid:3,paused:true,prediction:{world:1,fid:3,request:7,result},
  status:()=>({}),send:x=>packets.push(x),command:c=>{g.w=structuredClone(w);apply(g.w,c);touchAlmanac(g.w)}}
 await followOmen(g,{request:7,id:a.id,cast:true})
 for(let i=0;i<4;i++){step(g.w);witnessOmen(g)}
 assert.equal(packets.at(-1).omenOutcome.seen.drank,true)
 assert.deepEqual(packets.at(-1).omenOutcome.lives,result.care.with)
})
test('earlier forecasts remain unchanged without a cohort',()=>{
 const w=firstFord(),p=w.people[0].p
 const r=future(w,{kind:'rain',p,radius:5,hours:4})
 assert.ok(!r.care)
 const d=future(w,{kind:'rain',p,radius:5,hours:4,care:w.people[0].id})
 assert.deepEqual(r.with,d.with)
 assert.deepEqual(r.without,d.without)
 assert.deepEqual(r.cases,d.cases)
})
test('the hill village: downstream results for real travel, no rescue instruction, same snapshot at both starts',{skip:!installed},async()=>{
 const w=scene('ridge')
 const before=structuredClone(w)
 const list=presentNeeds(w).list
 const cases=[]
 for(const x of list.slice(0,2)){
  const a=future(w,{kind:'rain',p:x.who.p,radius:5,hours:24,care:x.who.id})
  cases.push(a)
  assert.equal(a.cases[0].id,x.who.id)
  assert.equal(a.care.with[0].readings.length,25)
  assert.equal(a.care.with[1].readings.length,25)
 }
 assert.deepEqual(cases[0].care.with[0].meals,[{hour:1,p:32628,what:'雨后新生的野果'}])
 assert.deepEqual(cases[0].care.without[0].meals,[{hour:11,p:31350,what:'仓粮'}])
 assert.deepEqual(cases[1].care.with[1].meals.map(x=>[x.hour,x.what]),
  [[4,'雨后新生的野果'],[6,'采下雨后新生的野果'],[11,'随身粮']])
 assert.equal(cases[1].care.without[1].meals[0].what,'鲜鱼')
 assert.deepEqual(cases[0].care.without,cases[1].care.without)
 assert.deepEqual(cases[0].care.without.map(x=>x.low),[10,5,0])
 assert.deepEqual(cases[0].care.with.map(x=>x.low),[0,5,0])
 assert.deepEqual(cases[1].care.with.map(x=>x.low),[10,3,0])
 assert.deepEqual(structuredClone(w),before)
 for(const cast of [false,true]){
  const v=scene('ridge'),result=cases[0],messages=[]
  const mock={id:33,w:v,paused:true,fid:11,prediction:{request:9,world:33,fid:11,result},
   status:()=>({}),send:x=>messages.push(x),command:x=>{apply(v,x);touchAlmanac(v)}}
  await followOmen(mock,{cast,request:9,id:list[0].who.id})
  for(let t=0;t<24;t++){
   v.pending=[];step(v);witnessOmen(mock)
  }
  const actual=messages.at(-1).omenOutcome
  assert.ok(actual)
  assert.equal(actual.end,360)
  assert.deepEqual(actual.lives,cast?result.care.with:result.care.without)
  assert.equal(mock.prediction,null)
  assert.equal(mock.followingOmen,null)
 }
})
