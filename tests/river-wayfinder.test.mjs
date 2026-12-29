import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {discern} from '../core/divinity.mjs'
import {riverPage} from '../core/river-view.mjs'
import {afterWay,considerWay,compileWay,firstWay,wayfinderJob,wayfinderPrompt,wayfinderDiff,wayDeath} from '../core/wayfinder.mjs'
import {prepareStudy,settleStudy,studyOptions} from '../core/reflection.mjs'
import {run} from '../core/rules.mjs'

const learner='x=>x.otherDepot?["找仓","otherDepot","turn","depot"]:["照旧"]'
const reply={name:'山脚不乱走',why:'另选有粮的仓',code:learner}
function setup(schema=23){
 const w=openWorld({play:'guardian',landscape:'steppe',seed:750,offline:true},schema)
 const a=w.people[0]
 a.p=33333;a.food=25;a.bag=0
 const point=(p,store=false)=>({p,store})
 const base=point(33339),old=point(33000),store=point(33300,true)
 const decide=(target=base,last=old)=>considerWay(w,a,{last:last?.p,old:last,stores:[{c:store,d:12}],news:[],blocked:[],time:w.t},target)
 const next=(s,to)=>{
  a.from=a.p;a.p=to
  afterWay(w,{a,action:s.store?'取粮':'觅食',target:s.p,emergency:true,routeNote:s.routeNote},a.food,a.bag)
 }
 const turn=()=>{
  w.t=100;next(decide(old,old),33334)
  w.t++;next(decide(),33333)
 }
 return {w,a,base,old,store,decide,next,turn}
}
test('辨路需要真的折返。沿路新规只改变相关线索，旧版与固定观察保持原状',()=>{
 for(const version of [19,22,23]){
  const {w,a,turn,decide,old}=setup(version)
  turn()
  if(version<23){assert.equal(a.wayfinding,undefined);continue}
  const v=w.river.versions[a.wayfinding.v]
  assert.equal(v.cause.t,101)
  assert.equal(v.cause.to,33339)
  assert.equal(decide().p,old.p)
  assert.equal(run(v.code,{turn:true,depot:false,oldDepot:false}),'沿路')
  assert.equal(run(v.code,{turn:false,depot:false,oldDepot:false}),'照旧')
  assert.equal(wayfinderDiff(v).revised,0)
  assert.equal(v.follow.changed,0)
  assert.ok(wayfinderJob(w,a))
 }
 const {w,a,turn}=setup()
 w.fixedRoutines=true;turn()
 assert.equal(a.wayfinding,undefined)
})
test('辨路不把休息、排队、有命令或转身后别人给的食物归功于选路',()=>{
 const {w,a,decide,next,turn}=setup()
 turn()
 const f=w.river.versions[a.wayfinding.v].follow
 w.t++
 next(decide(),a.p)
 assert.equal(f.changed,0)
 a.guide={};assert.equal(decide().p,33339);delete a.guide
 next(decide(),33334)
 assert.equal(f.changed,1)
 assert.equal(wayfinderJob(w,a),undefined)
 w.t++;a.food+=42
 afterWay(w,{a,action:'进食'},25,0)
 assert.deepEqual([f.fed,f.done,f.interrupted],[0,1,1])
 assert.equal(a.wayfinding.trip,undefined)
})
test('模型写学习程序，学习程序写选路程序，只有到达并亲自取粮才有结果',()=>{
 const {w,a,store,decide,next,turn}=setup()
 turn()
 const job=wayfinderJob(w,a)
 assert.ok(studyOptions(w).some(x=>x.role==='辨路'&&x.id===a.id))
 const input=JSON.parse(prepareStudy(w,job)[1])
 assert.ok(input.losses.at(-1).other.includes('找仓'))
 assert.ok(!JSON.stringify(input).includes('33339'))
 const entry=settleStudy(w,job,reply),v=w.river.versions[a.wayfinding.v]
 assert.equal(entry.adopted,true,entry.reason)
 assert.equal(v.learnCode,learner)
 assert.ok(wayfinderDiff(v,w.river.versions[v.parent]).revised>0)
 assert.equal(run(v.code,{turn:true,otherDepot:true,depot:false}),'找仓')
 assert.equal(decide().p,store.p)
 const c={page:'学法',id:a.id,version:v.id}
 const hidden=riverPage(w,c)
 assert.ok(!hidden.wayfinder&&!hidden.chosen&&!hidden.intelligence.length)
 discern(w,a.id)
 const open=riverPage(w,c)
 assert.equal(open.wayfinder.revisions,1)
 assert.ok(open.chosen)
 w.t++;next(decide(),33334)
 assert.equal(v.practiceLog.count,1)
 assert.equal(v.practiceLog.reports,0)
 w.t++
 a.p=store.p+1
 const chosen=decide(store,store)
 a.from=a.p;a.p=store.p;a.food=70
 afterWay(w,{a,routeNote:chosen.routeNote,emergency:true,action:'取粮',target:store.p,storeAt:store.p},25,0)
 assert.deepEqual([v.follow.changed,v.follow.fed,v.follow.failed,v.practiceLog.reports],[1,1,0,1])
 const copy=JSON.parse(JSON.stringify(w)),other=copy.people[0]
 assert.equal(other.wayfinding.v,v.id)
 assert.deepEqual(wayfinderDiff(copy.river.versions[v.id]),wayfinderDiff(v))
 other.life++
 assert.ok(!riverPage(copy,c).chosen)
})
test('学习表枚举了全部布尔组合，拒绝无条件换路、缺项、越权和返回类型错误',()=>{
 assert.equal(compileWay(firstWay.learnCode).length,256)
 for(const text of ['x=>["找仓"]','x=>["沿路","map"]','x=>x.turn?["照旧"]:17','x=>["找仓","turn","depot","oldDepot","barrier","otherDepot","fresh"]','x=>["随便走"]','x=>null'])assert.throws(()=>compileWay(text))
 const {w,a,turn}=setup();turn()
 const id=a.wayfinding.v,job=wayfinderJob(w,a)
 const x=settleStudy(w,job,{...reply,code:'x=>["沿路","opponent"]'})
 assert.ok(!x.adopted&&x.reason)
 assert.equal(a.wayfinding.v,id)
 assert.ok(!wayfinderJob(w,a))
})
test('过期方案不能改人，饥饿死亡结算失败但不能让死者继续学习',()=>{
 const {w,a,turn,decide,next}=setup();turn()
 const job=wayfinderJob(w,a)
 const v=a.wayfinding.v
 w.t++;next(decide(),33334)
 assert.equal(settleStudy(w,job,reply).adopted,false)
 w.t+=6
 wayDeath(w,a,'饥饿')
 assert.equal(w.river.versions[v].follow.failed,1)
 assert.equal(w.river.seq,v)
 assert.equal(a.wayfinding.v,v)
})

function thwart(o){
 const {w,a,next,decide}=o
 w.t+=7
 const x=decide()
 next(x,33334)
 assert.equal(a.wayfinding.trip.to,x.p)
 w.t+=3
 a.failedSupply={p:x.p,until:w.t+12}
 afterWay(w,{a,action:'等候'},a.food,a.bag)
 return w.river.versions[a.wayfinding.v]
}
test('第二次失手从自己的成败里归纳一条例外。冷启动、保留旧例与旧档各自独立',()=>{
 const learned=[]
 for(const know of [false,true]){
  const o=setup(24),{w,a,turn,decide,old,store}=o
  turn()
  const s=a.wayfinding,prior=w.river.versions[s.v]
  if(know)s.meals.push({...prior.cause,i:prior.cause.i|32,to:old.p,how:'沿路'})
  const v=thwart(o)
  assert.equal(v.inference.examined,2)
  assert.equal(v.inference.wins,+know)
  assert.equal(v.parent,prior.id)
  assert.equal(v.proposal,store.p)
  assert.ok(v.revised)
  assert.ok(!/33339|33300|33000/.test(v.learnCode))
  assert.deepEqual(compileWay(v.learnCode),v.table)
  assert.equal(wayfinderDiff(v,prior).revised,v.inference.count)
  assert.equal(decide().p,store.p)
  a.food=5
  assert.equal(decide().p,know?old.p:store.p)
  assert.equal(run(v.code,{turn:true,otherDepot:true,weak:true}),know?'沿路':'找仓')
  learned.push(v.learnCode)
 }
 assert.notEqual(learned[0],learned[1])
 const old=setup(23)
 old.turn()
 assert.equal(thwart(old).inference,undefined)
})
test('在模型生成的直接选择器上再次学出新分支。256 种解释与存档表逐项吻合',()=>{
 const p=setup(27),{w,a,turn}=p
 turn()
 const entry=settleStudy(w,wayfinderJob(w,a),{...reply,code:'x => x.turn && x.otherDepot ? "找仓" : "照旧"'})
 assert.ok(entry.adopted,entry.reason)
 const model=w.river.versions[entry.codeVersion]
 const v=thwart(p)
 assert.equal(v.parent,model.id)
 assert.ok(v.inference?.kept)
 assert.ok(v.learnCode.includes(model.learnCode))
 assert.ok(v.derived>0&&v.derived<256)
 assert.deepEqual(compileWay(v.learnCode),v.table)
 const q=JSON.parse(JSON.stringify(v))
 assert.deepEqual(wayfinderDiff(q,model),wayfinderDiff(v,model))
})
