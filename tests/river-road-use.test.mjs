import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld,riverRevision} from '../core/rivers.mjs'
import {closeTerm,runContest,scoreboard} from '../core/ages.mjs'
import {usedRoad} from '../core/works.mjs'
import {moveCargo,changeStock} from '../core/stockbook.mjs'
import {roadTask,roadEvidence,roadAgenda,freezeRoadChoices,openRoadSurvey,checkRoads,reportedLanes} from '../core/road-use.mjs'

const same=assert.deepEqual
const inv=a=>[a.bag,a.wood,a.stone,a.hand?.made||0]
function town(schema=81){
 const w=openWorld({seed:913,play:'league',offline:true},Math.min(riverRevision,schema))
 const r=w.river,g=w.civic.groups[1],h=w.civic.groups[2]
 w.t=1;r.schema=schema
 const [a,b]=w.people
 for(const x of [a,b])Object.assign(x,{bag:0,wood:0,stone:0,food:90,service:20,age:80,role:x===a?'农夫':'牧人'})
 const west=g.p-1,east=g.p+1
 const job={id:1,g:g.id,kind:'铺路',p:west,home:g.p,path:[west,west-1],end:1,status:'落成',uses:0,observations:[],benefits:0}
 r.works=[job]
 r.useIndex={[west]:0,[west-1]:0}
 const box=w.build[g.p]
 const progress=()=>r.age.progress.道路?.[1]
 const pick=(x=a,n=1,task='收割',p=west-2)=>{
  x.p=p
  const before=inv(x)
  x.bag+=n
  roadTask(w,{action:task,a:x},before)
 }
 const walk=(x=a,...steps)=>{
  for(const p of steps.length?steps:[west]){
   w.t++
   usedRoad(w,x,p)
   x.p=p
  }
 }
 const give=(x=a,n=x.bag,patch={},loc=g.p)=>{
  walk(x,loc)
  const before=inv(x);x.bag-=n
  changeStock(w,w.build[loc],n,'普通入仓',x.name)
  const row={t:w.t,p:loc,kind:'store',action:'入仓',result:'完成',id:x.id,life:x.life,delta:n,...patch}
  ;(w.traffic.points[loc]??={receipts:[]}).receipts.unshift(row)
  roadTask(w,{action:'入仓',a:x},before)
 }
 const lanes=[west,east].map(p=>({kind:'铺路',p,path:[p],score:5}))
 const agenda=()=>roadAgenda(w,g,lanes,lanes,lanes[0])
 return {w,r,g,h,a,b,west,east,box,job,progress,pick,walk,give,lanes,agenda}
}

test('旧版照原样数脚步，自由沙盒没有选址评估',()=>{
 const x=town(80)
 x.pick();x.walk();x.give()
 same(x.progress().amount,1)
 same(x.a.roadPack,undefined);same(x.g.roadBook,undefined)
 same(x.job.carriage,undefined)
 const y=town()
 y.r.play='sandbox'
 y.pick();y.walk();y.give()
 same(y.g.roadBook,undefined);same(y.a.roadPack,undefined)
})
test('两种人空手反复过路，别处有普通入仓，也不能替这条路做证',()=>{
 const {w,r,g,a,b,walk,west}=town()
 for(const x of [a,b])walk(x,west-1,west,west-1,west)
 g.ledger.food=1000
 w.t=48;runContest(w)
 const e=r.age.milestones.道路.terms[0]
 same(e.n,0)
 const x=e.attempts[0]
 same([x.units,x.steps,x.practitioners,x.canTeach,x.changed],[0,8,0,false,false])
})
test('一批货过同一工程许多格只记一趟，过路和入仓分别记时',()=>{
 const {w,r,g,a,box,pick,walk,give,west,job,progress}=town()
 pick(a,3);walk(a,west-1,west)
 same([job.uses,progress().amount,progress().count],[2,0,0])
 const start=box.stock
 give()
 const s=progress()
 same([s.amount,s.steps,s.count,s.trips[a.id],s.last.load,s.last.pass,s.last.t],[3,2,1,1,1,2,4])
 same([s.last.source,s.last.depot,s.last.project],[west-2,g.p,job.id])
 same([job.carriage.trips,job.carriage.units,box.stock-start],[1,3,3])
 same(r.age.civs[1],undefined)
 const before=JSON.stringify(w)
 const display=scoreboard(w).checkpoints.道路
 same(display.active[0].trips,1)
 same(JSON.stringify(w),before)
})
test('在同一趟沿路经过两项工程，各留凭据，时代只算一次货',()=>{
 const {w,r,a,west,job,pick,walk,give,progress}=town()
 const bridge={...job,id:2,kind:'架桥',p:west-1,path:[west-1]}
 r.works.push(bridge);r.useIndex[west-1]=1
 pick(a,2);walk(a,west-1,west);give()
 same([job.carriage.units,bridge.carriage.units,progress().amount,progress().count],[2,2,2,1])
 same(w.t,4)
})
test('领出再存回、原路折返和换人换命都无效，口头声称交付没有用',()=>{
 for(const how of ['领出','折返','复活','换村','中途分享','柜台无权','数量不符','换人','受指引','超期']){
  const {w,a,g,b,pick,walk,give,west,progress}=town()
  pick(a,2,how==='领出'?'取粮':'收割');walk()
  const patch={}
  if(how==='折返')walk(a,west-2)
  if(how==='复活')a.life++
  if(how==='换村')a.tribe=2
  if(how==='中途分享')a.bag--
  if(how==='柜台无权')patch.result='无权领用'
  if(how==='数量不符')patch.delta=1
  if(how==='换人')patch.id=b.id
  if(how==='受指引')a.guide={p:g.p}
  if(how==='超期')w.t+=125
  give(a,a.bag,patch)
  same(progress().amount,0,how)
 }
})
test('随身旧粮先发出，未核实的旧粮不算为新收成',()=>{
 const {a,w,pick,walk,give,progress}=town()
 a.bag=1;pick(a,2);walk();give(a,2)
 same(progress().amount,1)
 const before=inv(a);a.bag=0;roadTask(w,{a,action:'进食'},before)
 same(progress().amount,1);same(a.roadPack,undefined)
})
test('不同来源要跨两天到货，同一位活着的乡亲要送过两趟才能给人领路',()=>{
 const {a,b,w,r,pick,walk,give,progress}=town()
 pick();walk();give()
 pick(b,1,'拾蛋');walk(b);give(b)
 const check=()=>roadEvidence(progress(),[a.id,b.id])
 same([check().canTeach,check().changed,check().days],[false,false,1])
 w.t=25;pick();walk();give()
 same([check().canTeach,check().changed,check().days,check().guide],[true,true,2,a.id])
 w.t=48;runContest(w)
 const c=r.age.milestones.道路.terms[0].groups[0]
 same([c.g,c.units,c.practitioners,c.guide,c.trips],[1,3,2,1,3])
})
test('换代时仍在途的货留给工程记账，新旧时代不重复记',()=>{
 const {a,r,w,pick,walk,give,progress,job}=town()
 pick(a,2);walk()
 r.age.start=w.t;r.age.progress={}
 give()
 same(job.carriage.units,2)
 same(progress(),undefined)
})
test('不同聚落轮换达标不能接成连续三期，农耕、石作和畜牧也要连续',()=>{
 for(const k of ['道路','农耕','畜牧','石作']){
  const {w,r}=town()
  const item=g=>({g,practitioners:2,units:3,changed:true,canTeach:true})
  for(const ids of [[1,2],[2,3],[1,3],[1,3],[1,3]]){
   w.t+=48;closeTerm(w,{[k]:ids.map(item)})
   if(w.t<240)same(r.history.length,0)
  }
  same([r.history.length,r.history[0].change,r.history[0].result],[1,k,'无霸主'])
 }
})
test('商旅去程、回程各有自己的货单。退款、空车和随员不得再记',()=>{
 const {w,g,h,a,b,box,walk,progress,job}=town()
 const other=w.build[h.p],stock=box.stock
 const m={id:31,from:g.id,to:h.id,home:g.p,p:h.p,since:w.t,lead:a.id,life:a.life,kind:'易物',payment:'stock',want:'wood',cargo:{}}
 a.duty=31;b.duty=31;w.civic.parties=[m]
 a.p=g.p;moveCargo(w,box,m,-3,'交易转出');m.cargo.stock=3
 walk(b);same(progress().amount,0)
 walk();walk(a,h.p)
 moveCargo(w,other,m,2,'交易转入')
 same([progress().amount,progress().count,progress().last.depot],[2,1,h.p])
 moveCargo(w,other,m,-1,'交易转出','wood');m.cargo={wood:1,stock:1}
 walk();walk(a,g.p);moveCargo(w,box,m,1,'交易转入','wood');moveCargo(w,box,m,1,'原货退回')
 same([box.stock-stock,progress().amount,job.carriage.units,job.carriage.trips],[-2,3,3,2])
 same([progress().last.k,progress().last.source,progress().last.depot],['wood',h.p,g.p])
 same(g.roadBook.rows.length,1)
 same(h.roadBook,undefined)
 same(g.freight.totals.eligible,0)
})
test('只有主仓亲历的交货能参与选址，分仓不能隔空传来',()=>{
 const {w,g,a,pick,walk,give,east}=town()
 const other=g.p+3
 w.build[other]={kind:'store',clan:g.id,stock:0}
 pick();walk(a,east);give(a,1,{},other)
 same(reportedLanes(w,g).size,0)
 pick();walk(a,east);give()
 same(reportedLanes(w,g).get(east),1)
 w.t+=74
 same(reportedLanes(w,g).size,0)
})
function course(mode){
 const x=town()
 const {w,g,a,west,east,pick,walk,give,agenda,job}=x
 const send=()=>{pick();walk(a,east);give()}
 send();send()
 const first=agenda()
 same(first.p,west)
 w.t++;job.end=w.t
 openRoadSurvey(w,g,{t:4,road:first},job)
 if(mode==='毁路')job.ruin=w.t+2
 if(mode!=='没货'){send();send()}
 w.t=job.end+48;checkRoads(w,g)
 same(job.roadCheck,undefined)
 w.t++;checkRoads(w,g)
 return x
}
test('失手后小镇修改选址，下一票只在同级道路间改变次序，保留原快照',()=>{
 const x=course('改选')
 const {w,g,job,agenda,east,west,lanes}=x
 const c=job.roadCheck
 same([c.actual,c.alternative,c.change.before,c.change.score],[0,2,0,2])
 same(agenda().p,east)
 freezeRoadChoices(w)
 same(agenda().p,west)
 const restored=structuredClone(w)
 same(roadAgenda(restored,restored.civic.groups[g.id],lanes,lanes,lanes[0]).p,east)
 freezeRoadChoices(w,false)
 lanes[1].score=4
 same(agenda(),undefined)
 same(roadAgenda(w,g,lanes,lanes,{kind:'修渠'}),undefined)
 checkRoads(w,g);same(g.roadBook.edition,1)
})
test('无交货证据或道路已损毁，不能推定别处更好',()=>{
 for(const mode of ['没货','毁路']){
  const {g,agenda,west}=course(mode)
  same(g.roadBook.edition,0);same(agenda().p,west)
 }
})
