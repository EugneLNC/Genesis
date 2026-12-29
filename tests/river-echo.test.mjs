import assert from 'node:assert/strict'
import test from 'node:test'
import {backtracks} from '../core/exploring.mjs'
import {compileLearner} from '../core/autodidact.mjs'
import {hearPolicy} from '../core/knowledge.mjs'

test('按实际离开过的格子算折返，绕一圈与来回两步不混淆，旧规则不接受新线索',()=>{
 assert.deepEqual([[],[2,2,2],[3,2,4,3],[1,2,1],[1,2,1,2],[3,2,1,2,1,3]].map(backtracks),[0,0,0,1,2,2])
 const code='f=>f.turns?x=>x.turns>=2?{action:"探索"}:null:null'
 assert.throws(()=>compileLearner(code,60),/turns/)
 assert.equal(compileLearner(code,65).branches.length,1)
 assert.throws(()=>compileLearner(code.replace('x.turns','x.secret'),66),/secret/)
})

function encounter(schema=66){
 const a={id:1,name:'阿月',parents:[],stories:[],life:2,trait:'探索',links:{3:{trust:92}},method:'V10',policy:{practiced:true}}
 const b={id:3,name:'阿水',parents:[],life:1,method:'V7',policy:{origin:a.id,originLife:2,from:2,code:'x=>({action:"探索"})',practiced:true,uses:2,name:'核实余粮'}}
 const w={t:859,events:[],people:[a,b],river:{schema},reviewRuns:{V7:{person:1,life:2}}}
 return {w,a,b}
}
test('有信任的第三人说回本人的旧做法，留下一个回流时刻，不能仅因转述就丢掉新版',()=>{
 const {a,b,w}=encounter()
 hearPolicy(w,a,b)
 assert.equal(a.beliefs[0].stage,'旧法回流')
 assert.equal(a.beliefs[0].confidence,0)
 assert.equal(a.consider,undefined)
 assert.equal(a.method,'V10')
 assert.deepEqual(w.reviewRuns.V7.returned,{t:859,from:b.id,teacher:b.name,current:'V10'})
 w.t++
 hearPolicy(w,a,b)
 assert.equal(w.events.length,1)
 assert.equal(w.reviewRuns.V7.returned.t,859)
 assert.equal(a.beliefs.length,1)
})
test('同名不同生、朋友自主改写、旧版世界可以照常试用，不能借回流读私人状态',()=>{
 for(const why of ['old','life','friend']){
  const {a,b,w}=encounter(why==='old'?65:66)
  b.policy.state={privateNote:112}
  if(why==='life')a.life++
  if(why==='friend')b.policy.origin=2
  hearPolicy(w,a,b)
  assert.equal(a.beliefs[0].stage,'想试')
  assert.deepEqual(a.consider,{version:b.method,code:b.policy.code})
  assert(!w.reviewRuns.V7.returned)
  assert(!JSON.stringify(w.events).includes('privateNote'))
 }
})
test('尚未实践、自己刚讲给对方的、对方已经收回的都不能当作新的消息',()=>{
 for(const change of [{from:1},{uses:0},{practiced:false},{off:true},{since:859}]){
  const {a,b,w}=encounter()
  Object.assign(b.policy,change)
  hearPolicy(w,a,b)
  assert(!a.consider&&!a.beliefs?.length&&!w.reviewRuns.V7.returned)
 }
})
