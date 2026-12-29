import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {plan} from '../core/world.mjs'
import {beginTraffic,endTraffic,atCounter,trafficDetail} from '../core/traffic.mjs'
import {markMeal,seekRelief,reviewTrip,noticeDepot} from '../core/relief.mjs'
import {checkStocks,lookForSign,signView} from '../core/grain-signs.mjs'
import {lineDiff,compileLine,lineRequest,reviewLine,dryRun} from '../core/line.mjs'
import {studyTask,prepareStudy,settleStudy} from '../core/reflection.mjs'
import {depotView,changeStock} from '../core/stockbook.mjs'
import {pantry,bond} from '../core/social.mjs'
import {riverPage} from '../core/river-view.mjs'

function waiting(play='sandbox',n=16){
 const w=openWorld({offline:true,play})
 w.t=100
 const people=w.people.slice(0,n)
 const s=Object.values(w.traffic.points).find(x=>x.kind==='store')
 const p=s.p,b=w.build[p]
 b.stock=100
 delete b.stockbook
 for(const [i,a] of people.entries()){
  Object.assign(a,{p,food:i<7?0:i<10?10:60,trait:'互助',bag:0,hp:i===0?4:95,memory:[],links:{},sight:4})
  s.queue.push({p,id:a.id,life:a.life,action:'取粮',since:w.t-6,t:w.t-1})
 }
 return {w,s,b,p,people}
}
function writeMemory(w,a,p,k,source,m){
 a.memory.push({p,k,...m,source,until:w.t+4})
}
test('无食物时根据亲身收据折返，不因远方库存变动获得全知视野',()=>{
 const {w,p,people:[a]}=waiting()
 markMeal(w,a,p,37)
 a.p=p-10;w.t+=12
 w.build[p].stock=0
 const z=plan(w,a,[])
 assert.equal(z.action,'取粮')
 assert.equal(z.target,p)
 assert.equal(a.p,p-10)
 assert.equal(a.relief.trip.n,37)
 noticeDepot(w,a,p,0)
 assert.equal(a.relief.misses,1)
 assert.equal(seekRelief(w,a,[],writeMemory),undefined)
 assert.equal(a.relief.recent[0].result,'扑空')
 w.t+=44
 assert.equal(seekRelief(w,a,[],writeMemory).p,p)
 w.t+=49;reviewTrip(w,a)
 assert.equal(a.relief.recent[0].result,'受阻')
 w.t+=99;seekRelief(w,a,[],writeMemory)
 a.food=70;reviewTrip(w,a)
 assert.equal(a.relief.recent[0].result,'途中另寻')
 assert.equal(a.relief.success,0)
})
test('求助受视距、信任、死亡和传闻的来源限制，洞察前不公开私人的去向',()=>{
 const {w,p,people:[a,b]}=waiting('guardian')
 b.p=a.p=p-12
 b.memory=[{p,k:'house',building:'store',stock:55,source:3,t:w.t}]
 assert.equal(seekRelief(w,a,[b],writeMemory),undefined)
 b.memory[0].source=0
 a.study={bad:[b.id]}
 w.t+=4
 assert.equal(seekRelief(w,a,[b],writeMemory),undefined)
 delete a.study
 b.p=a.p-4;w.t+=4
 assert.equal(seekRelief(w,a,[b],writeMemory),undefined)
 b.p=a.p;b.dead=true;w.t+=4
 assert.equal(seekRelief(w,a,[b],writeMemory),undefined)
 b.dead=false;w.t+=4
 assert.equal(seekRelief(w,a,[b],writeMemory).p,p)
 const first=a.relief.trip.t
 assert.equal(a.relief.trip.by,b.id)
 a.p=p;w.t+=12
 markMeal(w,a,p,10)
 assert.equal(a.relief.guided,1)
 assert.equal(a.relief.recent[0].end-first,12)
 const view=riverPage(w,{page:'学法',id:a.id})
 assert.ok(view.hidden&&!view.relief&&!view.rescued.length)
})
test('饥饿队伍改次序，长等者有保底，其他业务与任务的位置不变，旧版保持原次序',()=>{
 const {w,s}=waiting()
 s.queue.reverse()
 s.queue[0].since=w.t-32
 s.queue[3].mission=7
 s.queue[6].action='取种'
 const old=s.queue.map(x=>x.id)
 w.river.schema=4;reviewLine(w,s)
 assert.deepEqual(s.queue.map(x=>x.id),old)
 assert.ok(!s.distribution)
 w.river.schema=5;reviewLine(w,s)
 assert.equal(s.queue[0].id,old[0])
 assert.equal(s.queue[3].id,old[3])
 assert.equal(s.queue[6].id,old[6])
 assert.ok(s.queue[1].id<=7)
 assert.deepEqual(s.queue.map(x=>x.id).sort(),old.sort())
 assert.equal(s.capacity,2)
})
test('程序失误时保留试验，提供失败顺序再改写，不能重复提交或跨仓篡改',()=>{
 const {w,s,b,p}=waiting('guardian')
 reviewLine(w,s)
 w.t+=3
 const a=studyTask(w),d=s.distribution,old=d.v
 assert.equal(a.p,p)
 assert.equal(a.role,'配粮')
 const bad={name:'颠倒',code:'x=>[x.hungry?-97:99,false]'}
 const first=settleStudy(w,a,bad)
 assert.equal(first.adopted,false)
 assert.equal(d.v,old)
 assert.match(settleStudy(w,a,bad).reason,/已有变化/)
 w.t+=4
 const c=lineRequest(w,s)
 assert.equal(c.retry,first.codeVersion)
 const second=settleStudy(w,c,bad)
 assert.equal(second.adopted,false)
 assert.ok(w.river.versions[second.codeVersion].rankCheck.position>1)
 w.t+=4
 const next=lineRequest(w,s)
 const detail=JSON.parse(prepareStudy(w,next)[1])
 assert.equal(detail.queueInActualOrder.urgent.rank,-97)
 assert.equal(detail.queueInActualOrder.first.rank,99)
 const improvement={name:'帮邻居捎粮',code:'x=>[x.empty?8:x.hungry?5:0,x.plenty]'}
 const alternate=structuredClone(w);alternate.build[p].clan=55
 assert.match(settleStudy(alternate,next,improvement).reason,/已有变化/)
 const got=settleStudy(w,next,improvement)
 assert.ok(got.adopted)
 const v=w.river.versions[got.codeVersion]
 assert.equal(v.revises,second.codeVersion)
 assert.ok(v.trial.before.wait>v.trial.after.wait)
 assert.equal(v.id,d.v)
 const view=riverPage(w,{page:'学法',version:v.id})
 assert.ok(view.chosen.changes.changed>0)
 assert.ok(!JSON.stringify(view.counters).includes('will'))
 assert.ok(!('table' in view.chosen))
 assert.equal(view.previous.id,old)
 assert.equal(lineDiff(undefined,v).all,72)
 assert.ok(dryRun(d.sample,v).wait<dryRun(d.sample).wait)
 assert.equal(b.stock,100)
 assert.equal(lineRequest(w,s),undefined)
 assert.throws(()=>compileLine('x=>[1000,1]'))
 assert.throws(()=>compileLine('x=>[0,"false"]'))
})
test('两扇窗口可以自愿代领，真实领用一份扣除一份，不能把捎粮认成再次开窗',()=>{
 const {w,s,b,p,people}=waiting()
 people[0].hp=55
 reviewLine(w,s)
 w.t+=3
 const job=lineRequest(w,s)
 const x=settleStudy(w,job,{code:'x=>[x.hungry?1:0,true]'})
 assert.ok(x.adopted)
 for(const e of s.queue)e.t=w.t-1
 const plans=people.map(a=>({a,action:'取粮',target:p}))
 beginTraffic(w,plans)
 let served=0
 for(const a of people){
  if(a.assistedAt===w.t)continue
  atCounter(w,a,p,'取粮',()=>{
   assert.ok(pantry(w,a,b,p))
   changeStock(w,b,-1,'居民取用',a.name);a.food+=45;served++
  })
 }
 endTraffic(w)
 assert.equal(served,2)
 assert.equal(s.served,2)
 assert.equal(s.distribution.stat.shared,2)
 assert.equal(b.stock,96)
 assert.equal(depotView(w,p).totals.代领,-2)
 assert.equal(depotView(w,p).totals.盘点差额,undefined)
 assert.equal(s.queue.length,people.length-4)
 assert.equal(people.filter(a=>a.assistedAt===w.t).length,2)
 const next=trafficDetail(w,p)
 assert.equal(next.ration,x.codeVersion)
 assert.ok(!next.distribution)
})
test('预警按本仓近日报账，求粮路标需要亲历者到场，过时、远离或仇恨会失效',()=>{
 const {w,s,p,b,people:[a,buddy]}=waiting()
 reviewLine(w,s)
 checkStocks(w,s)
 const remote=p-14
 buddy.receipts=[{p:remote,n:38,t:w.t}]
 buddy.p=p+4
 w.t+=12;b.stock=9;checkStocks(w,s)
 assert.ok(signView(w,s).forecast<12)
 assert.equal(lookForSign(w,a,null,writeMemory),undefined)
 buddy.p=p+1;w.t+=4;checkStocks(w,s)
 assert.equal(signView(w,s).notices[0].n,38)
 a.p=p-2
 assert.equal(lookForSign(w,a,null,writeMemory),undefined)
 a.p=p;a.hp=95
 bond(w,a,buddy,0,-21,64,'粮食纠纷')
 assert.equal(lookForSign(w,a,null,writeMemory),undefined)
 delete a.links[buddy.id]
 assert.equal(w.build[remote],undefined)
 assert.equal(lookForSign(w,a,null,writeMemory).p,remote)
 assert.equal(a.p,p)
 assert.equal(signView(w,s).trips,1)
 a.p=remote;noticeDepot(w,a,remote,0)
 assert.equal(signView(w,s).misses,1)
 w.t+=97
 assert.ok(!signView(w,s).notices.length)
})
