import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openWorld} from '../core/rivers.mjs'
import {step,apply,frame} from '../core/sim.mjs'
import {log} from '../core/rules.mjs'
import {Game} from '../core/game.mjs'
import {xy,tile} from '../core/web/land.js'
import {ground,terrain,survey,walkCost} from '../core/atlas.mjs'
import {confirmReport,method,compileMethod,advice,transfer} from '../core/inquiry.mjs'
import {divide,chooseHeir} from '../core/commons.mjs'
import {compileTeam,recruit,conclude} from '../core/expedition.mjs'
import {trialWish,commitWish,personalWish} from '../core/wishes.mjs'
import {appoint,oracle,publicOracle,discern,rememberTale,devotion,reward,revealed} from '../core/divinity.mjs'
import {record,progress,settleVictory,closeTerm,delivered} from '../core/ages.mjs'
import {damageRoad} from '../core/works.mjs'
import {nextReview} from '../core/automation.mjs'
import {incident} from '../core/review.mjs'
const realm=(play='guardian',extra={})=>openWorld({play,offline:true,...extra})
test('旧版到货和新版实际用货各自计分，不能只改开局以后的版本号',()=>{
 for(const schema of [27,60,61,62,67]){
  const w=openWorld({play:'guardian',offline:true},schema)
  assert.equal(!!w.river.age.rules.physical,schema>=61)
  assert.equal(!!w.river.age.rules.practised,schema>=62)
  for(let j=1;j<=3;j++)record(w,1,'安居',j)
  for(let j=1;j<=19;j++)record(w,1,'到货',j)
  settleVictory(w)
  assert.equal(!!w.river.age.winner,schema<61)
  if(schema>=61){
   for(let j=1;j<=19;j++)record(w,1,'实用',j)
   settleVictory(w);assert.ok(w.river.age.winner)
  }
 }
})
const run=(w,n)=>{for(let i=0;i<n;i++){step(w);w.pending=[]}}
const hero=(w)=>w.people[0]
const power=(w,c)=>trialWish(w,c,apply).w
const methodEvidence=(w,a)=>{w.t+=12;confirmReport(w,a,{k:'house',building:'store',p:w.focus,stock:8,source:2,t:w.t-10},0)}
const client=async(t,path=':memory:')=>{
 const events=[]
 const game=new Game(path,x=>events.push(x))
 await game.init();game.cfg.key=''
 t.after(()=>game.worker.terminate())
 return {game,events}
}
test('一片地图上的旱原、河田、岗哨和道路具有不同的实际收益',()=>{
 const w=realm(),p=w.focus
 const a=p-2,b=p+4,c=p+7
 for(const q of [a,b])w.tiles[q]=4
 w.tiles[c]=6;w.river.soil[a]=8;w.river.soil[b]=10;w.t=169
 assert.equal(terrain(w,p),14)
 assert.ok(survey(w,a).food>survey(w,b).food)
 assert.ok(ground(w,c).guard>ground(w,b).guard)
 assert.ok(walkCost(w,c)>1)
 w.river.roads[c]=1
 assert.equal(walkCost(w,c),1)
 damageRoad(w,p,'木桥烧毁');assert.ok(tile(w,p)<3);assert.equal(w.traffic.bridges[p],undefined)
})
test('反复扑空改变学习程序，并能在完全不同的传闻中重新判断',()=>{
 const w=realm(),a=hero(w),b=w.people[9]
 const before=method(w,a)
 methodEvidence(w,a)
 const v=method(w,a)
 assert.ok(v.id)
 assert.deepEqual(compileMethod(v.code),v.table)
 assert.equal(method(w,b).id,0)
 assert.equal(advice(v,{old:true}).how,1)
 const old=transfer(before),next=transfer(v)
 assert.ok(next.errors<old.errors)
 assert.ok(next.cost>old.cost)
 assert.throws(()=>compileMethod('x=>[99,0,0,0]'))
 assert.throws(()=>compileTeam('x=>["神明直接判胜"]'))
})
test('商队根据出行失约生成的侦察分工只在本地生效',()=>{
 const w=realm(),g=w.civic.groups[1],a=w.people[0]
 const m={id:10,flags:{},lead:a.id,from:1,to:2,kind:'换粮',since:0,home:g.p,support:[2,3],ids:[1],team:{role:'商队',flags:{stale:true},orders:[]}}
 conclude(w,g,m)
 const v=w.river.versions[g.school.商队]
 assert.deepEqual(compileTeam(v.code),v.table)
 assert.equal(w.civic.groups[2].school,undefined)
 const d=recruit(w,g,{a,yes:[w.people[1]],no:[]},{kind:'换粮',payment:'wood',t:w.civic.groups[2],r:{},p:w.focus})
 assert.ok(d.scout)
})
test('神迹先试跑，预算不足、地形变化和组合失败都不损伤原件',()=>{
 const w=realm(),p=w.civic.groups[1].p
 const old=structuredClone(w)
 const bad={op:'divine',p,miracles:[{op:'meteor',radius:2},{op:'species',count:99999,name:'虚构兽'}]}
 assert.throws(()=>trialWish(w,bad,apply))
 assert.deepEqual(w,old)
 const meteor={op:'meteor',p,radius:3}
 const x=trialWish(w,meteor,apply)
 assert.ok(x.quote.effect.ruins>0)
 assert.deepEqual(w,old)
 w.build[p].by=11
 assert.throws(()=>commitWish(w,meteor,apply,x.identity))
 w.river.gods[1].power=0
 assert.ok(trialWish(w,meteor,apply).insufficient)
 assert.throws(()=>commitWish(w,meteor,apply,x.identity))
 assert.ok(w.build[p])
})
test('六只自定义生物在停供后仍存在，额外神力只用于持续脉冲',()=>{
 const w=realm('league'),c={op:'divine',p:w.focus-5,scope:{kind:'all'},miracles:[{op:'species',name:'星龙',count:6,diet:'predator',attack:32}]}
 const a=power(w,c),b=power(w,{...c,rule:{duration:88,name:'哺育',code:'x=>({pulse:x.people.filter(a=>a.kind==="sp_1").map(a=>({id:a.id,food:5}))})'}})
 assert.equal(a.people.filter(p=>p.origin).length,6)
 const before=a.river.gods[1].spent,free=b.river.gods[1].spent
 run(a,4);run(b,4)
 assert.equal(a.river.gods[1].spent,before);assert.ok(b.river.gods[1].spent>free)
 b.river.gods[1].power=0;run(b,1)
 assert.equal(b.rules.at(-1).off,true)
 assert.equal(b.people.filter(p=>p.kind==='sp_1').length,6)
 assert.equal(b.species.sp_1.attack,32)
})
test('冰路可以过人，世界回暖后复原，分割同一范围不打折',()=>{
 const w=realm('league'),p=w.focus+256
 const cast={op:'climate',p,temp:-15,duration:4,all:false,radius:4}
 const a=trialWish(w,cast,apply),b=trialWish(w,{...cast,radius:2},apply)
 assert.ok(a.quote.amount<4*b.quote.amount)
 assert.equal(terrain(a.w,p),15)
 hero(a.w).p=p
 run(a.w,5)
 assert.equal(tile(a.w,p),tile(w,p));assert.ok(tile(a.w,hero(a.w).p)>=3)
 assert.equal(a.w.river.gods[1].miracles[0].ended,5)
})
test('使徒的原话、传言、证言与私下判断按洞察时间隔离',()=>{
 for(const choice of ['转达','误传','拒绝','欺瞒']){
  const w=realm();appoint(w,1)
  const x=oracle(w,'今晚让粮车先过桥',w.focus,1,{choice,why:'私下原因'})
  assert.equal(publicOracle(w,x).choice,undefined)
  assert.equal(x.witnesses.length,0)
  run(w,1)
  if(choice==='拒绝')assert.ok(!x.witnesses.length)
  else assert.ok(x.witnesses.length>0)
  discern(w,1)
  assert.equal(publicOracle(w,x).choice,choice)
  w.t+=49;assert.equal(revealed(w,1),false)
 }
})
test('同一危机只奖励一次，信仰传统不等于神明人数',()=>{
 const w=realm(),g=w.river.gods[1],a=hero(w)
 assert.ok(reward(w,g,'守护','同一场',2,3));assert.equal(reward(w,g,'守护','同一场',6,4),false)
 assert.equal(g.ledger.length,1)
 rememberTale(w,a,1,'丰收',4,2)
 a.opinion={1:{trust:100,resent:0}}
 for(let i=1;i<15;i++){w.t=i*48;devotion(w,[a],()=>[])}
 assert.equal(Object.keys(g.followers).length,1)
 assert.ok(w.river.age.civs[2].book.传统[1])
 assert.ok(w.river.age.gods[1].book.追随[1])
 assert.equal(g.legend.丰收,1)
})
const goals=[
 [['据点',2],['补给',2]],[['实用',19],['安居',3]],[['手艺',4],['后继',2]],[['伙伴',2],['守约',3]],[['习俗',4]],[['传统',6]],
 [['追随',14],['教区',2]],[['事迹',4]],[['传人',2]]
]
for(const [i,goal]of goals.entries())test('胜负对照 '+goal[0][0]+'，差一份不能夺冠，重复上报不计',()=>{
 const w=realm(),r=w.river,v=r.age,divine=i>5
 let id
 for(const [k,n]of goal){
  for(let j=1;j<=n;j++){
   if(k===goal.at(-1)[0]&&j===n){id=[k,j];break}
   assert.ok(record(w,1,k,j,1,{},divine));assert.equal(record(w,1,k,j,1,{},divine),false)
  }
 }
 settleVictory(w)
 assert.equal(v.winner,undefined);assert.equal(v.immortal,undefined)
 record(w,1,...id,1,{},divine);settleVictory(w)
 assert.ok(!!v.winner!==!!v.immortal)
 assert.equal(!!v.immortal,divine)
 const cells=progress((divine?v.gods:v.civs)[1],v.rules,divine)
 assert.equal(cells.filter(c=>c.ratio>=1).length,1)
 const first=structuredClone(v.winner||v.immortal)
 w.t=200;settleVictory(w);assert.deepEqual(v.winner||v.immortal,first)
})
test('成交只有安全归仓才是经济成果，同一车货物只算一次',()=>{
 const w=realm(),g=w.civic.groups[1]
 const m={id:9,from:1,to:2,kind:'换粮',payment:'wood',success:true,cargo:{stock:4}}
 delivered(w,g,m);assert.equal(w.river.age.civs[1],undefined)
 m.arrivedHome=81
 delivered(w,g,m);delivered(w,g,m)
 assert.deepEqual(w.river.age.civs[1].book.到货,{9:4})
})
test('技术样品、短期变革均不切换时代，同时允许无霸主和后来者取胜',()=>{
 const w=realm(),r=w.river
 function stage(kind,n,changed=true,practitioners=3){
  for(let i=0;i<n;i++){
   w.t+=48
   closeTerm(w,{[kind]:[1,2].map(g=>({g,units:7,canTeach:true,practitioners,changed}))})
  }
 }
 stage('航运',4,true,1);stage('航运',3,false);stage('航运',2)
 assert.equal(r.history.length,0)
 stage('航运',1)
 assert.equal(r.history[0].result,'无霸主')
 for(let i=0;i<4;i++)record(w,2,'习俗',i)
 settleVictory(w);stage('石作',3)
 assert.equal(r.history[1].winner.id,2)
 assert.equal(r.history[0].result,'无霸主')
 assert.equal(r.age.winner,undefined)
 stage('航运',5);assert.equal(r.history.length,2)
})
test('三种模式都能继续、回放、分支，旧帧不泄露个人记忆',async t=>{
 const {game:g,events}=await client(t)
 for(const play of ['sandbox','league','guardian']){
  await g.command({op:'rivers',play,seed:753,automatic:false})
  for(let i=0;i<16;i++)await g.tick(false)
  const w=g.id,fid=g.fid,before=structuredClone(g.w)
  await g.command({op:'profile',id:1})
  if(play!=='sandbox'){
   assert.equal(events.at(-1).person.private,true)
   assert.ok(!('mind'in events.at(-1).person))
   await g.command({op:'insight',id:1})
   await g.command({op:'profile',id:1})
   assert.ok(events.at(-1).person.stories)
   await g.command({op:'profile',id:1,fid})
   assert.equal(events.at(-1).person.private,true)
   await assert.rejects(g.command({op:'moment',id:1,fid}))
   await assert.rejects(g.command({op:'guide',id:1,text:'突袭',p:g.w.focus}))
  }
  await g.command({op:'fork',fid})
  assert.notEqual(g.id,w)
  assert.equal(g.w.river.play,play)
  assert.deepEqual(g.w.people,before.people)
  // The only event the child added was the branch marker. The almanac
  // must consume that marker exactly once, without changing any story.
  const marker=g.w.events.at(-1)
  assert.equal(marker.type,'opening')
  assert.equal(marker.seq,before.river.almanac.seq+1)
  const expected={...before.river,almanac:{...before.river.almanac,seq:marker.seq}}
  assert.deepEqual(g.w.river,expected)
  await g.command({op:'open',id:w});assert.equal(g.id,w)
 }
})
test('一次提案不能重复扣费，复读历史不调用模型',async t=>{
 const {game:g,events}=await client(t)
 await g.command({op:'rivers',play:'league',automatic:false})
 await g.command({op:'climate',p:g.w.focus,radius:3,temp:-18,all:false,duration:6})
 const {ticket}=events.at(-1).wish
 assert.equal(g.w.river.gods[1].spent,0)
 await g.command({op:'confirmWish',ticket})
 const n=g.w.river.gods[1].spent
 assert.ok(n>0)
 await assert.rejects(g.command({op:'confirmWish',ticket}))
 await g.command({op:'replay',fid:g.fid})
 assert.equal(g.w.river.gods[1].spent,n)
 assert.equal(g.budget.entries.length,0)
})
test('分裂时中止挂机，两个继承者可以分别续护，跨重启保持独立',async t=>{
 const path=join(mkdtempSync(join(tmpdir(),'genesis-heir-')),'game.sqlite')
 const {game:g}=await client(t,path)
 const w=realm(),v=w.civic.groups[1],q=v.p+2
 w.build[q]={kind:'store',by:1,clan:1,stock:4};v.stores.push(q)
 const split=divide(w,v,q,[1,2,3],'分仓自治')
 assert.ok(split);await g.commit(w,null,'',true)
 const fid=g.fid
 await assert.rejects(g.command({op:'idle',minutes:2}))
 const {game:h}=await client(t,path)
 assert.deepEqual(h.w.river.choice.options,[1,split.id])
 await h.command({op:'inherit',id:split.id})
 const id=h.id
 await h.command({op:'fork',fid})
 await h.command({op:'inherit',id:1})
 assert.equal(h.w.river.guard,1)
 await h.command({op:'open',id})
 assert.equal(h.w.river.guard,split.id)
})
test('严重断桥事故超过已有轻微请求，近处绕行无需模型',()=>{
 const w=realm(),p=w.focus,a=hero(w),b=w.people[1];w.t=10
 for(const x of w.people.slice(2,23))incident(w,x,'取用受阻',{penalty:8,keep:true})
 a.p=p-1;a.bag=3;b.p=p+1;b.bag=0
 damageRoad(w,p,'断桥')
 w.t+=3
 assert.equal(nextReview(w).id,a.id)
 assert.equal(w.requests.some(x=>x.id===b.id),false)
})


test('同一场救援跨过 48 时边界或移动落点不能重复领奖，持续规则按首次实效计',()=>{
 let w=realm('league'),p=w.focus-5
 const request={op:'rule',p,scope:{kind:'all'},rule:{name:'及时雨',duration:1,code:'x=>({pulse:[{id:1,food:7}]})'}}
 hero(w).food=12;w.t=47
 w=power(w,request)
 assert.equal(w.river.gods[1].income,4)
 w.t=48;hero(w).p=w.focus-20
 w=power(w,{...request,p:w.focus-22})
 assert.equal(w.river.gods[1].income,4)
 assert.equal(w.river.gods[1].miracles[1].credit,undefined)
 w.t=97
 w=power(w,request)
 assert.equal(w.river.gods[1].income,8)
 const b=realm('league')
 hero(b).food=18
 const pending=power(b,{...request,rule:{name:'明日施粥',duration:6,code:'x=>({pulse:x.init?[]:[{id:1,food:7}]})'}})
 assert.equal(pending.river.gods[1].income,0)
 run(pending,4)
 assert.equal(pending.river.gods[1].income,4)
 assert.equal(pending.river.gods[1].miracles[0].credit.t,1)
})
test('同一处受伤和饥饿，神格依据真实获救历史提出不同效果',()=>{
 const prototypes=[]
 for(const canal of [false,true]){
  const w=realm('league'),p=canal?w.focus-20:w.focus
  hero(w).p=p;hero(w).food=13;hero(w).hp=20
  if(canal)w.build[p+1]={kind:'field',crop:'wheat',ditch:7}
  const a=power(w,{op:'rule',p,scope:{kind:'all'},rule:{name:'施粥',duration:1,code:'x=>({pulse:[{id:1,food:7}]})'}})
  const miracle=personalWish(a,p,4)
  assert.match(miracle.basis,canal?/渠田/:/渡口/)
  const b=power(a,miracle)
  prototypes.push([hero(b).hp-hero(a).hp,hero(b).food-hero(a).food])
 }
 assert.deepEqual(prototypes,[[6,0],[0,6]])
})


test('研究陨石只在发现当时链接上一帧，重开存档后可从实验前的真实原点推演',async t=>{
 const path=join(mkdtempSync(join(tmpdir(),'genesis-crater-')),'case.sqlite')
 const {game:g}=await client(t,path)
 const w=realm('sandbox')
 const p=hero(w).p
 apply(w,{op:'meteor',protect:true,radius:1,p})
 w.sites[0].owner=1
 for(const a of w.people)a.scared=-1
 w.sites[0].work=2
 const archive=new Map()
 await g.commit(w,null,'',true)
 for(let i=0;i<40&&!g.w.law;i++){
  archive.set(w.t,structuredClone(w))
  await g.tick(false)
 }
 assert.ok(w.law)
 const snaps=(await g.db('list')).saves
 assert.equal(snaps.length,1)
 assert.equal(snaps[0].t,w.t-1)
 assert.equal(snaps[0].title,'研究前')
 const actual=frame(w)
 await g.worker.terminate()
 const {game:h}=await client(t,path)
 const restored=await h.db('restore',{snap:snaps[0].id})
 assert.deepEqual(restored,archive.get(snaps[0].t))
 assert.ok(!restored.law)
 step(restored);restored.pending=[]
 assert.deepEqual(frame(restored),actual)
})
