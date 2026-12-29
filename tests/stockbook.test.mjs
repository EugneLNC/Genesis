import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,step,frame,center} from '../core/sim.mjs'
import {settleFarm} from '../core/farm.mjs'
import {changeStock,depotView,moveCargo} from '../core/stockbook.mjs'

function check(w,p){
 const {initial,stock,recent,totals}=depotView(w,p)
 assert.equal(initial+Object.values(totals).reduce((a,n)=>a+n,0),stock)
 assert.ok(stock>=0&&recent.length<=10)
 let balance=stock
 for(const entry of recent){
  assert.equal(entry.stock,balance)
  assert.ok(typeof entry.actor==='string'&&entry.actor.length>0&&entry.t<=w.t)
  balance-=entry.delta
 }
 if(recent.length<10)assert.equal(balance,initial)
 return totals
}

test('old saves open at the real balance, inspection is read-only and discrepancies never mint food',()=>{
 const b={kind:'store',stock:12},w={t:50,build:{0:b}}
 assert.deepEqual(depotView(w,0),{p:0,stock:12,clan:0,initial:12,totals:{},recent:[]})
 assert.equal(b.stockbook,undefined)
 changeStock(w,b,-2,'居民取用','阿禾')
 b.stock=7 // An old extension bypasses the ledger.
 const view=depotView(w,0)
 assert.equal(view.totals.盘点差额,-3)
 assert.equal(b.stockbook.recent.length,1)
 view.recent[1].actor='changed'
 assert.equal(b.stockbook.recent[0].actor,'阿禾')
 changeStock(w,b,1,'普通入仓','阿麦')
 assert.equal(b.stock,8)
 assert.deepEqual(check(w,0),{居民取用:-2,盘点差额:-3,普通入仓:1})
 assert.throws(()=>changeStock(w,b,-9,'偷取','甲'))
 assert.equal(b.stock,8)
 w.build[0]={kind:'store',stock:0}
 assert.deepEqual(depotView(w,0).recent,[])
})

test('grain is credited upon delivery, never at harvest, and withdrawals match the carried amounts',()=>{
 const w=fresh('valley',753,23),a=w.people[0],p=center,q=p+1
 w.build[p]={kind:'store',stock:4,clan:1}
 w.build[q]={kind:'field',stock:3,crop:'wheat',harvests:0,seeded:true}
 a.p=q;a.tribe=1
 settleFarm(w,a,q,'收割')
 assert.equal(a.bag,3)
 assert.equal(w.build[p].stock,4)
 assert.equal(depotView(w,q),null)
 assert.equal(depotView(w,-1),null)
 assert.throws(()=>changeStock(w,w.build[q],1,'普通入仓',a.name))
 assert.equal(w.build[q].stockbook,undefined)
 a.p=p
 settleFarm(w,a,p,'运粮入仓')
 settleFarm(w,a,p,'取种')
 assert.equal(w.build[p].stock+a.bag,7)
 a.p=q;settleFarm(w,a,q,'播种')
 a.p=p;settleFarm(w,a,p,'取饲料')
 assert.equal(w.build[p].stock+a.bag,6)
 assert.deepEqual(check(w,p),{收成入仓:3,取种:-1,取饲料:-1})
})

test('only grain appears on the ledger, including the interval when a convoy is still on the road',()=>{
 const a={kind:'store',stock:9,wood:5},b={kind:'store',stock:1}
 const w={t:1,build:{1:a,2:b},civic:{groups:{1:{name:'苍松'}}}}
 const m={id:8,from:1,kind:'赈济'}
 moveCargo(w,a,m,-2,'交易转出','wood')
 assert.equal(a.wood,3)
 assert.deepEqual(depotView(w,1).totals,{})
 moveCargo(w,a,m,-3,'赈济转出')
 assert.equal(a.stock+b.stock,7)
 w.t+=12
 moveCargo(w,b,m,3,'赈济转入')
 assert.equal(a.stock+b.stock,10)
 assert.equal(check(w,1).赈济转出+check(w,2).赈济转入,0)
 assert.equal(depotView(w,2).recent[0].actor,'苍松赈济队 #8')
})

test('real clan trade, raids, farming and family withdrawals balance every hour with bounded history',()=>{
 const categories=new Set()
 for(const [mode,seed,hours] of [['frontier',750,360],['valley',753,192]]){
  const w=fresh(mode,seed,23)
  w.livingHistory=true;w.offline=true
  const opening=new Map(Object.entries(w.build).filter(([,b])=>b.kind==='store').map(([p,b])=>[p,b.stock]))
  let full=false
  while(w.t<hours){
   w.pending=[];step(w)
   for(const [p,b] of Object.entries(w.build)){
    if(b.kind!=='store'){assert.equal(b.stockbook,undefined);continue}
    const entries=check(w,p)
    assert.equal(entries.盘点差额,undefined)
    assert.equal(b.stockbook?.initial??b.stock,opening.get(p)??0)
    if(b.stockbook?.recent.length===10)full=true
    for(const key in entries)categories.add(key)
   }
  }
  assert.ok(full)
  const branch=structuredClone(w)
  for(const b of Object.values(branch.build))delete b.stockbook
  for(const world of [w,branch]){world.pending=[];step(world)}
  assert.deepEqual(frame(w),frame(branch))
 }
 for(const kind of ['收成入仓','普通入仓','居民取用','偷取','携带干粮','交易转出','交易转入','原货退回','遭掠夺','掠夺入仓','出征口粮'])
  assert.ok(categories.has(kind),kind)
})
