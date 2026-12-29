import test from 'node:test'
import assert from 'node:assert/strict'
import {cycle,farmPlan} from '../core/farm.mjs'
import {plan} from '../core/world.mjs'

const p=128*256+128
function setup(schema=32){
 const w={seed:750,t:23,build:{},people:[],rules:[],river:{schema},demography:{},custom:{}}
 const a={kind:'human',id:1,age:130,food:71,hp:94,water:90,p,sight:4,tribe:3,memory:[],bag:1,load:true,wood:0,stone:0,priorities:{food:0}}
 w.people.push(a)
 function store(delta,clan=3,stock=5){
  const q=p+delta
  w.build[q]={kind:'store',clan,stock}
  const m={p:q,k:'house',building:'store',clan,stock,t:21,source:0}
  a.memory.push(m)
  return m
 }
 const task=()=>farmPlan(w,a,{action:'探索'})
 return {w,a,store,task}
}

test('job boards preserve the first tie, ignore a closer foreign store and keep the no-board rule',()=>{
 const {w,store,task}=setup()
 store(6);store(1,9);store(-2);store(2);store(5)
 assert.equal(task().target,p+6)
 cycle(w)
 assert.equal(task().target,p-2)
})

test('nearby ownership is current, distant ownership is recalled only in newer saves',()=>{
 for(const schema of [27,32]){
  const {w,store,task}=setup(schema)
  store(8);store(6);store(1)
  w.build[p+1].clan=9
  w.build[p+6].clan=9
  cycle(w)
  const pick=task()
  assert.equal(pick.action,'运粮入仓')
  assert.equal(pick.target,p+(schema===32?6:8))
 }
})

test('a nearer depot cannot conceal a separate harvest, including same-distance ties',()=>{
 const {w,a,store,task}=setup()
 store(1)
 a.load=false
 for(const delta of [-3,3]){
  a.memory.push({k:'farm',p:p+delta,t:w.t,source:0})
  w.build[p+delta]={kind:'field',crop:'wheat',stock:4,clan:3}
 }
 cycle(w)
 const first=task(),second=task()
 assert.equal(first.action,'收割')
 assert.equal(first.target,p-3)
 assert.equal(second.target,p+3)
})

test('a remembered distant farm can have turned into a nearer store under the old rules',()=>{
 for(const schema of [27,32]){
  const {w,a,store,task}=setup(schema)
  store(8)
  a.memory.push({k:'farm',p:p+6,t:7,source:0})
  w.build[p+6]={kind:'store',stock:3,clan:3}
  cycle(w)
  assert.equal(task().target,p+(schema===27?6:8))
 }
})

test('meal site and depot use separate distance minima and preserve memory order',()=>{
 const {w,a,store}=setup()
 a.bag=0;a.load=false;a.food=61
 store(1,3,0)
 store(2,3,4).how=1
 store(-4);store(4);store(-6)
 const meal=plan(w,a,[])
 assert.equal(meal.action,'取粮')
 assert.equal(meal.target,p-4)
 a.food=84;a.bag=3
 const carry=plan(w,a,[])
 assert.equal(carry.action,'入仓')
 assert.equal(carry.target,p+1)
})
