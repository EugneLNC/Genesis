import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {almanacView} from '../core/almanac.mjs'
import {scene,installed} from './dawn-samples.mjs'
const read=w=>almanacView(w).review
const opts={skip:!installed}

test('the public book puts one hungry person in the context of all four stores, without touching time',opts,()=>{
 const w=scene('delta')
 const before=JSON.stringify(w)
 const r=read(w)
 assert.equal(r.past.dip.t,48)
 assert.equal(r.past.dip.food,11)
 assert.deepEqual([r.past.births,r.past.deaths],[9,0])
 assert.deepEqual(r.rows.map(a=>[a.n,a.food,a.stores]),[[8,4,2],[9,60,1],[11,114,1]])
 assert.deepEqual(r.rows[0].bins,[{p:32650,stock:3},{p:32932,stock:1}])
 assert.deepEqual([r.alone,r.now.n,r.now.food,r.hungry],[5,33,178,1])
 assert.deepEqual([r.low[0].id,r.low[0].name,r.low[0].p],[17,'阿阳',31361])
 const a=r.account
 assert.deepEqual([a.initial,a.plus,a.minus,a.mismatch],[40,427,289,0])
 assert.equal(a.initial+a.plus-a.minus+a.mismatch,r.now.food)
 assert.deepEqual(a.income[0],{k:'收成入仓',label:'收成入仓',n:382})
 assert.ok(a.receipts.some(x=>x.actor==='阿鱼'&&x.p===34938&&x.delta===3&&x.t===336))
 r.past.at.food=300
 a.income.length=0
 r.rows[0].bins[0].stock=100
 assert.equal(JSON.stringify(w),before)
})

test('a branch never passes off a parent receipt, opening ledger or missing day as its own',opts,()=>{
 const w=scene('delta')
 w.parent={t:276}
 w.origin={source:{t:288}}
 w.demography.trend.splice(-2,1)
 const s=read(w)
 assert.equal(s.past.at.t,288)
 assert.equal(s.past.gap,true)
 assert.equal(s.past.dip,null)
 assert.doesNotMatch(s.body,/起初|第 3 天/)
 assert.equal(s.account.prior,true)
 assert.equal(s.account.plus,0)
 assert.ok(s.account.receipts.every(x=>x.t>288))
 w.origin.source.t=w.t
 assert.equal(read(w).account.receipts.length,0)
 assert.equal(read(w).past.days.length,1)
 assert.equal(read(w).past.births,0)
})

test('competitive worlds expose no new personal information, captured bins and unexplained changes are not donations',opts,()=>{
 const w=scene('delta')
 w.river.play='competition'
 w.river.control[34938]={captured:true}
 w.build[34938].stock+=7
 const r=read(w)
 assert.deepEqual(r.low,[])
 assert.equal(r.account.captured,121)
 assert.equal(r.rows.find(x=>x.id===2).stores,0)
 assert.equal(r.now.food,185)
 assert.equal(r.account.mismatch,7)
 assert.equal(r.account.plus,427)
 assert.ok(r.account.receipts.every(x=>x.kind!=='盘点差额'))
})

test('the present census wins over an earlier reading at the very same hour',opts,()=>{
 const w=scene('ridge')
 delete w.build[34938]
 const r=read(w)
 assert.equal(r.past.days.at(-1).food,12)
 assert.equal(r.past.days.filter(x=>x.t===w.t).length,1)
 assert.equal(r.low[0].name,'阿青')
 assert.equal(r.account.initial+r.account.plus-r.account.minus+r.account.mismatch,12)
})

test('a human opening, empty valley, old replay and first sprout remain readable',()=>{
 for(const [map,v,enabled] of [['strait',89,true],['tribe',89,true],['origin',89,false],['empty',89,false],['strait',88,false]]){
  const w=openWorld({offline:true,seed:750,agency:false,map},v)
  const r=read(w)
  assert.equal(!!r,enabled)
  if(r){
   assert.equal(r.past.days.length,1)
   assert.equal(r.past.dip,null)
   assert.doesNotMatch(r.body,/NaN|null|undefined|起初/)
  }
 }
})
