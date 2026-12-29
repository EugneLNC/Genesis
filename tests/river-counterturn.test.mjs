import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseAudit,assessField} from '../core/experimenter.mjs'
import {compileLearner,localRevision,noteRevision,revisionRisk} from '../core/autodidact.mjs'
import {nextReview} from '../core/automation.mjs'
import {incident,registerReview} from '../core/review.mjs'
import {counterTurns,writerGuard,inferPause,saferTurn} from '../core/counterturn.mjs'

const learn='f=>f.hurt&&!f.ate?x=>({action:"等待"}):null'
function fixture(schema=71){
 const a={id:1,p:8269,life:2,name:'小枣',hp:82,food:55,water:53,kind:'human',method:'V4',policy:{code:'x=>({action:"探路"})'}}
 const w={epoch:3,t:93,river:{schema},people:[a],requests:[],reviewRuns:{}}
 const j=chooseAudit(w,a,{audit:'f=>f.dry?["重想","干渴"]:["保留","远行"]'},{})
 j.writer=compileLearner(learn)
 registerReview(w,a,'V4',j)
 const r=w.reviewRuns.V4
 const assay={used:3,hurt:12,ate:1,turns:0,wait:0,course:Array.from({length:12},()=>[8269,'探路',82,55,53])}
 const record={before:{low:0,dry:0},after:{low:0,dry:0,hours:12,wood:0,stone:0,delivered:0,handoffs:0},
  version:'V4',why:'观察结束',applied:3,assay}
 return {w,a,r,j:r.evaluator,assay,record}
}

test('成功和受伤并存时，只在本地重新取证。原判断、归属和费用均不改动',()=>{
 const {a,w,j,r,record}=fixture()
 const row=assessField(w,a,r,record)
 assert.equal(j.last.action,'保留')
 assert.equal(row.localOnly,true)
 assert.equal(j.inquiry,93)
 assert.equal(j.review,undefined)
 incident(w,a,'试行受挫',row)
 w.t+=3
 assert.equal(nextReview(w),undefined)
 const {change}=localRevision(w)
 assert.equal(change.from,'V4')
 assert.equal(change.induce,true)
 assert.equal(change.arm,-1)
 assert.ok(revisionRisk({lesson:{},inductionOnly:'没有新代码'}))
 a.life++
 assert.equal(localRevision(w),undefined)
 a.life--
 a.policy.from=8
 assert.equal(localRevision(w),undefined)
 delete a.policy.from
 noteRevision(w,{person:1,life:2,local:change},'V5','没有进展')
 assert.equal(localRevision(w),undefined)
 assert.equal(nextReview(w),undefined)
})

test('旧规则、轻伤、未受伤或未完整试行、转教和引导都不会触发这次局部质疑',()=>{
 for(const change of [
  ({w})=>w.river.schema=70,({assay})=>assay.hurt=9,({assay})=>assay.ate=0,
  ({assay})=>assay.used=1,({assay})=>assay.course.pop(),({a})=>a.policy.from=7,
  ({a})=>a.guide=true,({a})=>a.life=3,({j})=>delete j.writer,({a})=>a.policy.off=true
 ]){
  const x=fixture()
  change(x)
  assert.equal(assessField(x.w,x.a,x.r,x.record),undefined)
 }
})

test('256 种经历全部核对，保留旧分支。离散条件不可外推成一个新范围',()=>{
 for(const rule of [i=>(i&36)===36,i=>[3,27,106,177,254].includes(i)]){
  const rows=Array.from({length:256},(_,i)=>rule(i))
  const check=writerGuard(rows)
  const child=compileLearner('f=>('+check+')?x=>({action:"默认"}):null')
  assert.deepEqual(Array.from(child.plan,c=>c!=='-'),rows)
 }
 assert.throws(()=>writerGuard(Array(256).fill(false)))
 assert.throws(()=>writerGuard([true]))
})

test('一条反例能否定归纳出的例外，即便好例子更多',()=>{
 const wins=[{flags:1,win:true,at:30},{flags:3,win:true,at:31}]
 assert.equal(inferPause(wins)[0].mask,1)
 const withLoss=[...wins,{flags:1,loss:true,at:32}]
 assert.ok(inferPause(withLoss).every(q=>!q.turns.includes(30)))
 assert.deepEqual(inferPause([...withLoss,{flags:3,loss:true,at:33}]),[])
})

function path(hp=82){
 return {hours:12,low:0,dry:0,danger:0,uses:2,timeline:['觅食',hp>82?'覆田':'等待','等待'],
  score:[[94,50,99],[hp,49,99],[hp,49,97]],route:[[1,1],[1,1],[1,1]]}
}
test('不能用一次少挨打掩盖新饥饿、缺水、生命缩短或死亡',()=>{
 assert.ok(saferTurn(path(),path(94)))
 for(const worse of [{hours:11},{danger:1},{low:1},{dry:1},{cause:'冲突'}]){
  assert.equal(saferTurn(path(),{...path(94),...worse}),null)
 }
 assert.equal(saferTurn(path(),path()),null)
})

function prove(f=()=>{}){
 const {w,a}=fixture()
 const x={from:'V4',at:93,learn,facts:{ate:true,hurt:true},induce:true,source:'x=>null'}
 const past=structuredClone(w)
 past.t=81
 const recalled={source:past,lesson:{v:'V4',person:1,life:2,at:81,end:93}}
 const old={reproduced:true,at:81,length:12,before:path()}
 const input={last:'进食',food:54,water:80,hurt:true,bag:0,here:{},choices:{},peers:[],nearby:[],sites:[]}
 const q={input,output:{action:'等待'},used:true,at:82}
 f({w,a,x,old,past,recalled,q})
 const run=(...args)=>{
  const {rows,omit}=args.at(-1)
  rows?.push(q,{...q,at:83,input:{...input,last:'等候'}})
  return path(omit?.has(82)?94:82)
 }
 return counterTurns(w,1,x,recalled,old,run)
}
test('模拟只改变一刻，归纳时不带出时刻、坐标或人名，改法只动原学法的空白',()=>{
 const result=prove()
 assert.equal(result.evidence.trials.length,2)
 assert.equal(result.evidence.trials[0].win,true)
 assert.equal(result.evidence.trials[1].win,false)
 const {proof,proposal}=result.options[0]
 assert.equal(proof.changed,64)
 assert.match(proposal.code,/x.last==="进食"/)
 assert.doesNotMatch(proposal.code,/8269|小枣|\b8[123]\b/)
 const writer=compileLearner(proposal.learn),base=compileLearner(learn)
 for(let i=0;i<256;i++){
  if((i&36)===36)assert.match(writer.branches[writer.plan[i]],/默认/)
  else assert.equal(base.branches[base.plan[i]],writer.branches[writer.plan[i]])
 }
})
test('经历不符、别人的旧路、未执行的提议和缺水挑战都不能产生新程序',()=>{
 for(const f of [
  ({x})=>x.at++,({old})=>old.reproduced=false,({old})=>old.before.uses=0,
  ({a})=>a.life++,({a})=>a.method='V1',({a})=>a.policy.from=9,
  ({past})=>past.people[0].policy.code='x=>null',({a})=>a.dead=true,
  ({x})=>x.induce=false,({q})=>q.used=false,({q})=>q.input.water=9,
  ({q})=>q.input.challenge=true,({q})=>q.input.exchange=true,({q})=>q.input.bag=1
 ])assert.equal(prove(f),undefined,String(f))
 assert.throws(()=>prove(({old})=>old.before.route[1]=[5,5]),/未对上/)
})

import {Game} from '../core/game.mjs'

test('模型等待期间也能启动另一人的本地复盘，不会把付费调用提前，也不重复提交',()=>{
 for(const schema of [86,87]){
  const {a,w,r,record}=fixture(schema)
  const row=assessField(w,a,r,record)
  incident(w,a,'试行受挫',row)
  w.t+=3
  const earlier=w.t,requests=[]
  const g={w,budget:{entries:[],total:1,cap:4,reserve:0},nextAuto:earlier+40,cfg:{key:''},
    generate(c,auto){assert.equal(auto,true);requests.push(c)}}
  const pulse=()=>Game.prototype.auto.call(g)
  g.busy=true;pulse()
  assert.equal(requests.length,0)
  g.busy=false;pulse()
  if(schema===86){
   assert.equal(requests.length,0)
   w.t=earlier+40
   pulse()
  }
  assert.equal(requests.length,1)
  const seen=requests[0]
  assert.equal(seen.change.from,'V4')
  assert.equal(seen.lane,'自修')
  if(schema===87){
   assert.equal(g.nextAuto,earlier+40)
   assert.equal(g.nextLocal,earlier+4)
  }
  pulse()
  assert.equal(requests.length,1)
  noteRevision(w,{local:seen.change,person:a.id,life:a.life},'V5','没发现新办法')
  w.t+=5;pulse()
  assert.equal(requests.length,1)
  assert.equal(g.budget.entries.length,0)
 }
})
