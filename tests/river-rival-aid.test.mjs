import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {appoint} from '../core/divinity.mjs'
import {personalWish,rivalPulse,trialWish} from '../core/wishes.mjs'
import {evaluate,log,refresh,run} from '../core/rules.mjs'
import {rivalTurn} from '../core/rival.mjs'
import {apply,step} from '../core/sim.mjs'

function sample(food=false,schema=62){
 const w=openWorld({play:'guardian',offline:true,seed:751},schema)
 w.t=12
 for(const a of w.people)Object.assign(a,{age:110,act:'采木',food:72,hp:96})
 Object.assign(w.people[7],{hp:food?87:40,food:20,act:food?'取粮':'负伤撤离'})
 return w
}

// Reconstruct the former successful transaction. A space leaves the
// programme unchanged but forces the reference through the isolated VM.
function reference(w){
 const g=w.river.gods[2]
 if(!g.apostle)appoint(w,w.people.find(a=>a.tribe&&a.tribe!==w.river.guard).id,2)
 const wish=personalWish(w,w.people[7].p,4,2)
 const result=trialWish(w,wish,(copy,c)=>{
  apply(copy,{...c,rule:{...c.rule,code:' '+c.rule.code}})
  copy.rules.at(-1).code=c.rule.code
 },2,'弦月的祈愿')
 result.w.river.gods[2].lastAid=w.t
 if(w.river.schema>=39)result.w.river.rivalChanges=(w.river.rivalChanges||0)+result.w.gen-w.gen
 return result.w
}
const same=(a,b)=>{
 const x=JSON.stringify(a),y=JSON.stringify(b)
 if(x!==y){
  const i=Array.from(x).findIndex((c,i)=>y[i]!==c)
  assert.fail('第 '+i+' 个字符起不同 '+x.slice(i-25,i+75)+' / '+y.slice(i-25,i+75))
 }
}

for(const food of [true,false]){
 const kind=food?'补给':'疗伤'
 test(kind+'只匹配引擎固定程序，边界、顺序、人数及作用域与隔离执行相同',()=>{
  const w=sample(food),wish=personalWish(w,w.people[7].p,4,2)
  const rule={...wish.rule,scope:wish.scope,divinity:2,start:w.t}
  const input=Array.from({length:192},(_,i)=>({id:i+1,hp:65-i%5,food:42-i%4}))
  const pulse=rivalPulse(w,rule,input)
  assert.equal(pulse.pulse.length,128)
  assert.deepEqual(pulse,run(rule.code,{people:input}))
  assert.equal(pulse.pulse[0].id,2)
  const field=food?'food':'health'
  assert.equal(pulse.pulse[0][field],6)
  for(const change of [{divinity:1},{duration:1},{scope:{kind:'all'}},{code:' '+rule.code},{code:rule.code+' '}]){
   assert.equal(rivalPulse(w,{...rule,...change},input),undefined)
  }
  assert.equal(rivalPulse(w,rule,[{id:1,food:Infinity,hp:NaN}]),undefined)
  assert.throws(()=>evaluate(w,{...rule,code:'x=>{throw Error("保留真实异常")}'},false),/隔离执行失败.*保留真实异常/)
  const p=w.people[7].p
  w.people[0].p=p;w.people[0].dead=true;w.people[1].p=p+8
  for(const a of w.people.slice(0,2))Object.assign(a,{hp:30,food:10})
  assert.deepEqual(evaluate(w,rule,false).pulse,[{id:8,[field]:6}])
 })

 test(kind+'从选择使徒、扣款、奖励到次日到期，与原成功路径逐小时一致',()=>{
  for(const revision of [27,62]){
   const w=sample(food,revision)
   if(revision===27)appoint(w,9,2)
   const expected=reference(structuredClone(w))
   rivalTurn(w,apply)
   same(expected,w)
   const before=expected.rules.at(-1),current=w.rules.at(-1)
   for(let i=1;i<=24;i++){
    w.t++;expected.t++
    before.code=' '+current.code
    refresh(expected,before,false)
    before.code=current.code
    refresh(w,current,false)
    same(expected,w)
   }
  }
 })
}

test('弦月固定的试演和后续救援都不读取墙钟',t=>{
 const w=sample()
 const now=t.mock.method(performance,'now',()=>{throw Error('意外读取墙钟')})
 try{
  rivalTurn(w,apply)
  assert.equal(w.people[7].hp,46)
  w.t++
  refresh(w,w.rules.at(-1),false)
  assert.equal(w.people[7].hp,52)
  assert.equal(now.mock.callCount(),0)
 }finally{now.mock.restore()}
})

function onlyError(w,before,reason){
 const g=before.river.gods[2]
 g.aidFailedAt=before.t
 log(before,'弦月的祈愿未生效，未扣神力。'+reason,0,'error',w.people[7].p)
 same(w,before)
}
test('救援写入试演副本后中断，保留原错误和旧状态，当场不再试，下次可独立救援',()=>{
 const w=sample(),before=structuredClone(w)
 const reason='隔离执行失败 · interrupted'
 let calls=0
 const fail=(draft,c)=>{
  calls++
  apply(draft,c)
  assert.equal(draft.rules.length,1)
  assert.equal(draft.people[7].hp,46)
  assert.equal(draft.river.gods[2].spent,2)
  throw Error(reason)
 }
 rivalTurn(w,fail)
 rivalTurn(w,fail)
 assert.equal(calls,1)
 onlyError(w,before,reason)
 step(w)
 assert.equal(w.t,13)
 w.t=72;w.people[7].hp=36
 rivalTurn(w,apply)
 assert.equal(w.river.gods[2].lastAid,72)
 assert.equal(w.rules.length,1)
})

test('原有规则已满时未扣使徒费用，未覆盖原规则，世界仍能继续',()=>{
 const w=sample()
 w.rules=Array.from({length:24},(_,i)=>({id:'r'+i,start:1,end:13,effects:{},scope:{kind:'all'},name:'已有规则'}))
 const before=structuredClone(w)
 rivalTurn(w,apply)
 onlyError(w,before,'请先停用不再需要的规则')
 step(w)
 assert.equal(w.t,13)
})
test('费用不够同时选择使徒和救援，不发布半份交易',()=>{
 const w=sample()
 for(const a of w.people)Object.assign(a,{p:w.focus,hp:20})
 w.river.gods[2].power=8
 const before=structuredClone(w)
 let calls=0
 rivalTurn(w,(copy,c)=>{calls++;apply(copy,c)})
 assert.equal(calls,1)
 same(w,before)
})
test('无关的程序错误继续上报，副本内选使徒不会污染原世界',()=>{
 const w=sample(),before=structuredClone(w)
 assert.throws(()=>rivalTurn(w,()=>{throw TypeError('测试缺少配置')}),/测试缺少配置/)
 same(w,before)
})
