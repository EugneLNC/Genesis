import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {Game} from '../core/game.mjs'
import {personalEpoch,validThought} from '../core/review.mjs'
import {finishAction,checkField} from '../core/field-check.mjs'
import {apply} from '../core/sim.mjs'
process.env.GENESIS_ENV='test-results/rivers/no-network'
delete process.env.DEEPSEEK_API_KEY
const draft={name:'辨方向',summary:'试着按眼前的道路走',method:'核对有没有走出去',
 code:"x=>{if(x.water<24&&x.choices.饮水!=null)return{action:'饮水',reason:'近水';}return{action:'默认'}}"}
test('只对语句结束符跑进行动对象内的孤例做最小修复，截断与改语义仍拒绝',()=>{
 const fixed=finishAction(draft.code)
 assert.equal(fixed,draft.code.replace("近水';}","近水'};"))
 checkField(fixed)
 assert.equal(finishAction(fixed),undefined)
 assert.equal(finishAction(draft.code.slice(0,-1)),undefined)
 assert.equal(finishAction(draft.code.replace("默认","撤销生命")),undefined)
 assert.equal(finishAction("x=>{return{action:'等待',reason:'原样;}'}}"),undefined)
})

for(const intervene of [false,true])test('思考途中弦月出手，'+(intervene?'又有玩家改动，旧提案取消':'补试当前处境，不额外发出请求'),async t=>{
 const w=openWorld({play:'guardian',landscape:'banks',seed:751,offline:false},39);w.t=11;w.people[7].hp=40
 const game=new Game(':memory:',()=>{})
 t.after(()=>game.worker.terminate())
 const arrived=Promise.withResolvers(),reply=Promise.withResolvers()
 let calls=0
 t.mock.method(globalThis,'fetch',async()=>{
  calls++;arrived.resolve()
  await reply.promise
  return {ok:true,json:async()=>({usage:{prompt_tokens:400,completion_tokens:85},choices:[{message:{content:JSON.stringify(draft)}}]})}
 })
 await game.init(w)
 game.cfg={key:'offline-test',model:'deepseek-flash'}
 game.budget={entries:[],total:2,cap:2,reserve:0}
 const idea={gen:game.w.gen,playerEpoch:personalEpoch(game.w)}
 const task=game.generate({op:'improve',id:1,reason:'取用受阻'},true)
 await Promise.race([arrived.promise,task.then(()=>assert.fail('未到达模拟供应方'))])
 await game.tick(false)
 assert.equal(game.w.river.rivalChanges,1)
 assert.ok(validThought(game.w,idea))
 if(intervene){
  apply(game.w,{p:game.w.people[0].p,op:'magnet',enabled:false})
  assert.ok(!validThought(game.w,idea))
 }
 reply.resolve()
 await task
 assert.equal(calls,1)
 assert.equal(game.budget.entries.length,1)
 const v=game.methods.at(-1)
 assert.equal(v.submitted,draft.code)
 if(intervene){
  assert.match(v.rejected,/改变/)
  assert.equal(game.w.people[0].method,'root')
 }else{
  assert.ok(!v.rejected,v.rejected)
  assert.equal(v.comparison.rival.at,12)
  assert.equal(v.comparison.rival.length,12)
  assert.equal(v.comparison.at,11)
  assert.equal(v.rechecked.changes,1)
  assert.equal((await game.db('load')).t,12)
 }
})

import {decidePlan} from '../core/knowledge.mjs'
test('主动交还本能时的私有状态可以结束上一段绕行，不冒领行动次数',()=>{
 const w=openWorld({play:'guardian',offline:true,seed:751})
 const a=w.people[0]
 const policy=a.policy={state:{detour:true,doneAt:354},uses:1,code:
  "x=>x.state.detour&&x.hour-x.state.doneAt>=4?{action:'默认',state:{detour:false}}:{action:'等待'}"}
 w.t=358;w.river.schema=38
 assert.equal(decidePlan(w,a,[],{},{}),undefined)
 assert.equal(policy.state.detour,true)
 w.river.schema=39
 assert.equal(decidePlan(w,a,[],{},{}),undefined)
 assert.equal(policy.state.detour,false)
 assert.equal(policy.uses,1)
 assert.equal(decidePlan(w,a,[],{},{}).action,'等待')
})
