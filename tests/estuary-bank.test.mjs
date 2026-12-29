import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {hash,dist} from '../core/web/land.js'
import {castLine,fisheryView,learnByWater,shoal,tryBank} from '../core/fishery.mjs'
import {beginTraffic,endTraffic} from '../core/traffic.mjs'
import {firstFisher,fisherOrigin,compileFisher,fisherDiff,fisherJob,fisherPrompt,viewFisher} from '../core/estuary-counsel.mjs'
import {studyOptions,prepareStudy,settleStudy} from '../core/reflection.mjs'
import {riverPage} from '../core/river-view.mjs'
import {revive} from '../core/world.mjs'

function sample({schema=20,play='sandbox',living=1}={}){
 const w=openWorld({seed:753,offline:true,play},schema)
 let p=31800
 while(hash(w.seed+3017,p)>.29)p++
 const q=p+1
 w.t=9
 for(let i=-12;i<=12;i++)for(let j=-9;j<=9;j++){
  const k=q+i+j*256
  w.tiles[k]=4;w.river.soil[k]=4;w.items[k]=''
  delete w.build[k];delete w.used[k]
 }
 w.tiles[p]=2
 const [a,b,c]=w.people
 for(const person of w.people){
  if(person.id>living){person.dead=true;continue}
  Object.assign(person,{p:q,from:q,age:300,water:85,food:27,hp:99,wood:0,bag:0,sight:5,links:{},parents:[],trait:'探索',
   memory:[{k:'water',p,t:w.t,source:0}]})
 }
 const action=(who=a,target=null)=>({a:who,e:{},action:target==null?'探索':'觅食',target})
 const plan=(who=a,target=null)=>tryBank(w,who,action(who,target))
 const phase=fn=>{
  while(!fn(hash(w.seed+3409,p,++w.t))||shoal(w,p).locked)assert.ok(w.t<3000)
  for(const x of [a,b,c])for(const m of x.memory)m.t=w.t
 }
 const cast=(who=a,i=0)=>{
  const z={a:who,e:{},target:p,action:'捕鱼',angling:i}
  castLine(w,z)
  return z
 }
 const fruit=(n=5)=>{
  const where=q+n
  w.items[where]='bean'
  a.memory.push({k:'bean',p:where,t:w.t,source:0})
  return where
 }
 return {w,a,b,c,p,q,phase,plan,cast,fruit,action}
}
function tick(w,n=1){
 for(let j=0;j<n;j++){step(w);w.pending=[]}
}

test('河岸只按视野内陆路接近，隔山不隔空试捕，排队与湿地仍算脚程',()=>{
 const {w,a,p,q,plan}=sample()
 a.p=q+2
 const before=JSON.stringify(w)
 assert.equal(plan().shore,q+1)
 assert.equal(JSON.stringify(w),before)
 w.traffic.points[q+1]={kind:'bridge',capacity:1,queue:[1,2,3,4,5]}
 assert.notEqual(plan().shore,q+1)
 delete w.traffic.points[q+1]
 w.river.soil[q]=9;w.river.soil[q+1]=9
 const bean=q+7
 a.memory.push({p:bean,k:'bean',t:w.t})
 assert.equal(plan(a,bean).angling,undefined)
 w.river.roads[q+1]=1
 assert.equal(plan(a,bean).shore,q+1)
 delete w.river.roads[q+1]
 w.river.soil[q]=4;w.river.soil[q+1]=4
 a.memory.pop()
 for(let y=-5;y<=5;y++)w.tiles[q+1+y*256]=7
 assert.equal(plan().angling,undefined)
 w.tiles[q+1+256]=4
 const z=plan()
 assert.equal(z.shore,a.p+256)
 const food=a.food
 beginTraffic(w,[z])
 castLine(w,z)
 endTraffic(w)
 assert.equal(a.p,q+2+256)
 assert.equal(a.food,food)
 assert(!a.fishing&&!w.river.fishing)
 assert.equal(dist(a.p,p),4)
 w.river.schema=19
 assert.equal(plan().shore,undefined)
 w.river.schema=20;w.fixedRoutines=true
 assert.equal(plan().angling,undefined)
})

test('尊重辨路经验指定的改道和未完行程，照常走的远路仍可自行决定是否捕鱼',()=>{
 const {w,a,q,fruit}=sample({schema:23})
 const goal=fruit()
 const plan=routeNote=>tryBank(w,a,{a,e:{},action:'觅食',target:goal,routeNote})
 assert.equal(plan({how:'照旧'}).angling,0)
 assert.equal(plan({how:'求新'}).angling,undefined)
 assert.equal(plan({how:'照旧',locked:true}).target,goal)
 a.wayfinding={life:a.life,trip:{p:q,t:w.t}}
 assert.equal(plan({how:'照旧'}).angling,undefined)
})

test('只凭本人的旧收获回访，远处被填平或已被捕空都不能预知，重新进入视野才会改主意',()=>{
 const {w,a,p,q,phase,cast}=sample()
 phase(x=>x<.04);cast()
 assert.equal(a.fishing.places[0].bank,q)
 a.food=20;a.p=q+8;a.memory=[]
 const pair=[w,structuredClone(w)]
 pair[1].tiles[p]=4
 const traces=[]
 for(const state of pair){
  const who=state.people[0],trace=[]
  for(let i=0;i<4;i++){
   state.t++
   if(dist(who.p,p)<=who.sight&&!i)assert.fail('回访起点应位于视野外')
   const z=tryBank(state,who,{a:who,e:{},action:'探索'})
   assert.equal(z.visit,p)
   beginTraffic(state,[z]);castLine(state,z);learnByWater(state,[z]);endTraffic(state)
   trace.push([who.p,z.target])
  }
  assert.equal(state.river.fishing.practice.travel,4)
  assert.equal(state.river.fishing.caught,1)
  who.memory=[{p,k:'water',source:0,t:++state.t}]
  const z=tryBank(state,who,{a:who,e:{},action:'探索'})
  if(state===w)assert.equal(z.target,p)
  else assert.equal(z.angling,undefined)
  traces.push(trace)
 }
 assert.deepEqual(traces[0],traces[1])
 a.p=q+8;a.memory=[];a.life++
 assert.equal(tryBank(w,a,{a,e:{},action:'探索'}).angling,undefined)
})

test('见过捕空的人会暂留最后一尾，只有亲自重见鱼群才记录回游，危急时仍可求生',()=>{
 const {w,a,b,c,p,q,phase,plan,cast}=sample({living:3})
 phase(x=>x>.96);cast()
 phase(x=>x<.04)
 w.river.fishing.spots[p]={at:w.t,left:1,caught:3}
 const demo=cast()
 learnByWater(w,[demo,{a:b},{a:c,sleeping:true}])
 assert.equal(b.fishing.dry.observed,a.id)
 assert(!c.fishing)
 w.t+=96+shoal(w,p).rate
 for(const x of [b,c])x.memory[0].t=w.t
 assert.equal(shoal(w,p).n,1)
 const left=plan(b)
 assert.equal(left.leaveBank?.row.way,'留鱼')
 assert.equal(plan(c).angling,0)
 learnByWater(w,[left])
 assert.equal(w.river.fishing.practice.spared,1)
 assert.equal(shoal(w,p).n,1)
 b.food=4;assert.equal(plan(b).angling,0)
 w.t+=shoal(w,p).rate
 b.p=q+9
 learnByWater(w,[{a:b}])
 assert.equal(w.river.fishing.practice.regrown,0)
 b.p=q;b.memory[0].t=w.t
 learnByWater(w,[{a:b}])
 assert.equal(w.river.fishing.practice.regrown,1)
 assert.equal(shoal(w,p).n,2)
})

test('看见别人捕到鱼可记住岸边，但不算自己的渔获。远处和睡眠中的人不会得到坐标',()=>{
 const {w,a,b,c,p,q,phase,plan,cast}=sample({living:3})
 phase(x=>x<.04)
 const demo=cast()
 learnByWater(w,[demo,{a:b},{a:c,sleeping:true}])
 assert.deepEqual([b.fishing.places[0].teacher,b.fishing.places[0].wins,b.fishing.landed],[a.id,0,0])
 assert.equal(b.food,27)
 for(const person of [b,c]){person.p=q+8;person.memory=[]}
 w.t++
 assert.equal(plan(b).visit,p)
 assert.equal(plan(c).visit,undefined)
 w.t=504
 assert.equal(plan(b).visit,undefined)
})

test('徒手失败后，花真实工时采木，再消耗自己的材料制具。眼前有吃的优先保命',()=>{
 const {w,a,q,phase,cast,fruit,plan}=sample()
 phase(x=>x>.9);cast()
 phase(x=>x>.5);cast()
 assert.equal(a.fishing.run.n,2)
 w.items[q]='tree'
 a.memory.push({t:w.t,p:q,k:'tree'})
 const close=fruit(1)
 assert.equal(plan(a,close).action,'觅食')
 w.items[close]=''
 a.memory.pop()
 assert.equal(plan().action,'采木')
 tick(w)
 assert.equal(a.act,'采木')
 assert.equal(a.wood,0)
 assert.equal(w.river.fishing.practice.timberHours,1)
 for(let i=0;i<7&&!a.wood;i++)tick(w)
 const r=w.river.fishing
 assert.equal(a.wood,2)
 assert.equal(r.practice.timberDone,1)
 assert(r.practice.timberHours>=2&&w.used[q]>w.t)
 assert.equal(r.attempts,2)
 tick(w)
 assert.equal(r.practice.timberMade,1)
 assert.equal(a.wood+r.wood,2)
 assert.equal(r.attempts,2)
 assert(a.fishing.gear[1]||a.fishing.gear[2])
})

test('真实失手触发渔计，新旧程序按亲历比较，未曾改过失败选择的提案会被拒绝',()=>{
 const {w,a,phase,fruit,plan}=sample()
 const target=fruit()
 phase(x=>x>.95)
 const z=plan(a,target)
 castLine(w,z)
 const job=studyOptions(w).find(j=>j.role==='渔计')
 assert(job)
 const [question,context]=prepareStudy(w,job)
 assert.match(question,/渔计/)
 const own=JSON.parse(context)
 assert.equal(own.history.length,1)
 assert.equal(own.history[0].x.meal,true)
 assert(!/chance|seed|stock|teacher|blood|hash/.test(context))
 assert.deepEqual(compileFisher(firstFisher.code),firstFisher.table)
 assert.throws(()=>compileFisher("x=>'凭空造粮'"),/只能/)
 const other=structuredClone(w)
 const no=settleStudy(other,job,{name:'照旧',code:firstFisher.code},{model:'本地测试'})
 assert(!no.adopted)
 assert.match(no.reason,/没有改变/)
 assert.equal(other.people[0].fishing.v,undefined)
 assert(!fisherJob(other,other.people[0]))
 const change=settleStudy(w,job,{name:'先找另一顿',code:"x=>x.meal?'转食':'试捕'"},{model:'本地测试'})
 const v=w.river.versions[change.codeVersion]
 assert(change.adopted)
 assert.equal(v.support.bad,1)
 assert.equal(fisherDiff(v).observed,1)
 const details=riverPage(w,{page:'学法',id:a.id,version:v.id})
 assert.equal(details.chosen.kind,'渔计')
 assert.equal(details.fisher.v,v.id)
 assert.equal(details.previous.id,0)
 assert.throws(()=>fisherPrompt(w,job),/改变|变化/)
 const fork=JSON.parse(JSON.stringify(w))
 for(const state of [w,fork]){
  tick(state,6)
  const book=state.river.fishing
  assert.equal(book.practice.turned,1)
  assert.equal(book.practice.ate,1)
  assert.equal(state.river.versions[v.id].follow.fed,1)
  assert.equal(state.river.versions[v.id].practiceLog.reports,1)
  assert.equal(state.people[0].fishing.turn,undefined)
  assert(state.people[0].food>36)
 }
 assert.deepEqual(viewFisher(a),viewFisher(fork.people[0]))
})

test('换法后两次转食扑空会撤回。取粮途中得到别的援助不冒充转食成功',()=>{
 const {w,a,phase,fruit,plan,action}=sample()
 const target=fruit()
 phase(x=>x>.95)
 castLine(w,plan(a,target))
 const job=fisherJob(w,a)
 const change=settleStudy(w,job,{name:'先找另一顿',code:"x=>x.meal?'转食':'试捕'"},{model:'本地测试'})
 const v=w.river.versions[change.codeVersion]
 for(let i=0;i<3;i++){
  w.t++
  for(const m of a.memory)m.t=w.t
  const z=plan(a,target)
  assert.equal(z.leaveBank.row.way,'转食')
  learnByWater(w,[z])
  assert.equal(v.follow.done,Math.max(0,i-1))
  w.t++
  if(!i){
   a.food+=42
   learnByWater(w,[{...action(),action:'进食'}])
   assert.equal(w.river.fishing.practice.interrupted,1)
   assert.equal(v.follow.fed,0)
   a.food-=42
  }else{
   a.memory.pop();w.items[target]=''
   learnByWater(w,[action()])
   fruit()
  }
 }
 assert.equal(v.follow.losses,2)
 assert.equal(v.follow.withdrew,w.t)
 assert.equal(a.fishing.v,0)
 assert.equal(w.river.fishing.practice.missedMeal,2)
 assert.match(a.fishing.feedback.why,/换回/)
})

test('复生只保留技能时，旧岸线、未完行程和渔计都不会跨生命结算',()=>{
 const {w,a,phase,fruit,plan}=sample()
 const target=fruit()
 phase(x=>x>.95)
 castLine(w,plan(a,target))
 const old=fisherJob(w,a)
 assert(old)
 const prior=structuredClone(a.fishing.results)
 const reply=settleStudy(w,old,{name:'先找另一顿',code:"x=>x.meal?'转食':'试捕'"},{model:'本地测试'})
 assert(reply.adopted)
 ++w.t
 for(const m of a.memory)m.t=w.t
 learnByWater(w,[plan(a,target)])
 assert(a.fishing.turn)
 a.dead=true;a.deathT=w.t
 assert(revive(w,a,{p:'here',times:1,cost:0,hp:80,memory:'skills'},'estuary'))
 assert.equal(a.fishing.life,old.life+1)
 assert.deepEqual(a.fishing.results,prior)
 for(const k of ['turn','walk','places','run','v','decisions','checked'])assert.equal(a.fishing[k],undefined)
 assert.throws(()=>fisherPrompt(w,old),/已经变化/)
 assert.equal(w.river.versions[reply.codeVersion].follow.done,0)
})

test('竞争模式的渔事汇总不泄漏渔计、起因地点和私人判断，固定习惯与旧版不写新笔记',()=>{
 const {w,a,p,phase,fruit,plan}=sample({play:'guardian'})
 const target=fruit(3)
 phase(x=>x>.95);castLine(w,plan(a,target))
 w.t++;for(const m of a.memory)m.t=w.t
 learnByWater(w,[plan(a,target)])
 const before=JSON.stringify(w),d=fisheryView(w,p)
 assert.equal(d.practice.turned,1)
 assert(!d.shifts[0].startP&&!d.shifts[0].from)
 assert(!d.shifts[0].what.includes('不划算'))
 assert(!riverPage(w,{page:'学法',id:a.id}).fisher)
 assert.equal(JSON.stringify(w),before)
 for(const [schema,fixed] of [[19,false],[20,true]]){
  const s=sample({schema});s.w.fixedRoutines=fixed
  s.phase(x=>x>.95)
  if(!fixed)castLine(s.w,s.plan(s.a,s.fruit()))
  assert(!s.a.fishing?.decisions&&!s.a.fishing?.run)
  assert(!fisherJob(s.w,s.a))
 }
})

test('阿木复盘时看到的是出手前的两次输入。被拒的办法、原动作和替代选项可核对',()=>{
 const w=openWorld({play:'guardian',landscape:'delta',seed:750,offline:true},20)
 tick(w,22)
 const a=w.people[8],job=fisherJob(w,a),data=JSON.parse(fisherPrompt(w,job)[1])
 assert.equal(data.now.failed,true)
 assert.deepEqual(data.tests[0].failures,[21,22])
 assert.equal(data.tests[0].x.failed,false)
 assert.equal(data.tests[0].before,'试捕')
 assert.deepEqual(data.tests[0].changeTo,['转食'])
 assert.match(data.tests[0].differsNow[0],/failed 当时为 false，现在为 true/)
 const code="x=>x.failed&&x.meal?'转食':'试捕'"
 const rejected=settleStudy(w,job,{name:'事后才转食',code},{model:'离线测试'})
 assert(!rejected.adopted)
 assert.match(rejected.reason,/第 21 时 failed=false/)
 // Create a later failed fork without bypassing the old attempt's cooldown.
 w.t+=73
 const record=structuredClone(a.fishing.decisions.at(-1))
 record.t=w.t;record.end=w.t
 a.fishing.decisions.push(record)
 const after=JSON.parse(fisherPrompt(w,fisherJob(w,a))[1])
 assert.equal(after.feedback.attempt,code)
 assert.equal(after.feedback.answers[0].returned,'试捕')
 assert.deepEqual(after.feedback.answers[0].need,['转食'])
})

test('连败后比较远处食源、眼前的豆子和亲自走过的慢路，渔事汇总隐藏私人估时',()=>{
 const {w,a,p,phase,fruit,plan,cast}=sample({schema:27,play:'guardian'})
 const far=fruit(9)
 phase(x=>x>.9);cast()
 phase(x=>x>.5);cast()
 phase(x=>x>.4)
 a.memory.find(m=>m.p===far).t=w.t-2
 const pre=JSON.stringify(w),z=plan(a,far)
 const e=z.bankChoice.estimate
 assert.equal(z.bankChoice.way,'试捕')
 assert.deepEqual([e.prior,e.priorCasts,e.wins,e.fish,e.span,e.road],['转食',2,0,4,9,11])
 assert.equal(JSON.stringify(w),pre)
 const fork=JSON.parse(pre)
 fork.river.holdFisher={id:a.id,life:a.life,t:w.t}
 const other=fork.people[0],alternative=tryBank(fork,other,{a:other,e:{},action:'觅食',target:far})
 assert.equal(alternative.leaveBank.row.way,'转食')
 const close=fruit(3)
 assert.equal(plan(a,close).leaveBank.row.way,'转食')
 a.fishing.foodRoads=[{goal:close,action:'觅食',span:3,hours:9,end:w.t-2,fed:true,costs:[3,3,3]}]
 const slow=plan(a,close)
 assert.equal(slow.bankChoice.way,'试捕')
 assert.equal(slow.bankChoice.estimate.via,'同一去处')
 assert.equal(slow.bankChoice.estimate.road,6)
 a.memory.pop()
 delete a.fishing.foodRoads
 castLine(w,z);learnByWater(w,[z])
 assert.equal(a.act,'空手而归')
 const event=fisheryView(w,p).shifts[0]
 assert.equal(event.tag,'估脚程')
 assert(!event.from&&!event.startP&&!event.what.includes('11'))
 assert(!riverPage(w,{page:'学法',id:a.id}).fisher)
 const own=viewFisher(a).decisions.at(-1)
 assert.equal(own.estimate.road,11)
 assert.equal(own.won,false)
 assert.equal(a.fishing.run.n,3)
})

test('估计只供渔计复盘，模型仍只能改布尔决策。改版对比和复生清理都按这条生命处理',()=>{
 const {w,a,phase,fruit,plan}=sample({schema:27})
 const target=fruit()
 phase(x=>x>.95)
 castLine(w,plan(a,target))
 const job=fisherJob(w,a)
 const [instruction,context]=fisherPrompt(w,job)
 const data=JSON.parse(context)
 assert.match(instruction,/当时的估计/)
 assert.equal(data.previous,fisherOrigin(w).code)
 assert.equal(data.history[0].estimate.priorCasts,0)
 assert.equal(data.history[0].estimate.fish,2)
 assert(!/seed|stock|teacher|blood|hash/.test(context))
 const reply=settleStudy(w,job,{name:'改选食路',code:"x=>x.meal?'转食':'试捕'"},{model:'离线测试'})
 assert(reply.adopted)
 const pair=riverPage(w,{page:'学法',id:a.id,version:reply.codeVersion})
 assert.equal(pair.previous.code,data.previous)
 assert.equal(pair.chosen.changes.observed,1)
 ++w.t
 for(const m of a.memory)m.t=w.t
 learnByWater(w,[plan(a,target)])
 assert(a.fishing.foodRoad&&a.fishing.turn)
 a.fishing.foodRoads=[{goal:target,fed:true,end:w.t-1}]
 a.dead=true;a.deathT=w.t
 assert(revive(w,a,{p:'here',times:1,cost:0,hp:80,memory:'skills'},'estuary'))
 for(const k of ['turn','foodRoad','foodRoads','decisions','v'])assert.equal(a.fishing[k],undefined)
})
