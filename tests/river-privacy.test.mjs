import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {initialBudget,acceptPolicy} from '../core/ai.mjs'
import {automaticState} from '../core/automation.mjs'
import {openWorld} from '../core/rivers.mjs'
import {discern,divineView} from '../core/divinity.mjs'
import {death,revive} from '../core/world.mjs'
import {startWatch} from '../core/learning.mjs'

// No formal save, environment file, real provider or recorded city is used.
async function fixture(t,play='guardian'){
 const packets=[]
 const g=new Game(':memory:',m=>packets.push(m))
 t.after(()=>g.worker.terminate())
 g.cfg={};g.methods=[];g.budget=initialBudget()
 const w=openWorld({play,offline:true,dual:true})
 await g.commit(w,null,'',true)
 const call=async(op,extra={})=>{
  const i=packets.length
  await g.command({op,...extra})
  return packets[i]
 }
 function record(version,extra={}){
  const a=g.w.people[0]
  g.methods.push({v:version,world:g.id,actor:a.name,person:a.id,life:a.life,t:g.w.t,
   name:'私人打算 '+version,method:'核对出门前的体力和补给距离',code:'私有代码 '+version,
   previous:'私有前版',summary:'私有遭遇',comparison:{before:{route:['私有路线']}},...extra})
 }
 return {g,call,record,packets}
}

test('守护神只能洞察同一个人的本次生命，旧时刻能否查阅按该帧判定',async t=>{
 const {g,call,record}=await fixture(t)
 const id=1,hidden=g.fid
 record('V1')
 for(const op of ['reviews','growth','version'])await assert.rejects(call(op,{id,version:'V1'}),/洞察/)
 await call('insight',{id})
 const old=g.fid
 for(const op of ['reviews','growth','version','contrast'])await assert.rejects(call(op,{id,version:'V1',fid:hidden}),/退出回放/)
 assert.equal((await call('version',{version:'V1'})).review.code,'私有代码 V1')
 const a=g.w.people[0]
 death(g.w,a,'失足',{})
 assert.ok(revive(g.w,a,{p:'here',memory:'none',times:1,cost:0,hp:80},'test'))
 record('V2')
 await g.commit(g.w,null,'')
 assert.deepEqual(divineView(g.w).insights,[])
 await assert.rejects(call('reviews',{id,life:1}),/洞察/)
 await assert.rejects(call('version',{version:'V1'}),/洞察/)
 assert.equal((await call('profile',{id,fid:hidden})).person.private,true)
 assert.equal((await call('moment',{id,life:1,fid:old})).moment.life,1)
 await call('insight',{id})
 assert.deepEqual((await call('reviews',{id})).study.reviews.map(x=>x.v),['V2'])
 const {growth}=await call('growth',{id})
 assert.deepEqual(growth.versions.map(x=>x.v),['V2'])
 assert.ok(growth.events.length&&growth.events.every(e=>e.life===2))
 await assert.rejects(call('growth',{id:'1'}),/洞察/)
 await assert.rejects(call('reviews',{id,life:1}),/洞察/)
 await assert.rejects(call('version',{version:'V1'}),/洞察/)
 assert.equal((await call('version',{version:'V2'})).review.life,2)
 g.w.t+=49
 await assert.rejects(call('version',{version:'V2'}),/洞察/)
})

test('沙盒和旧世界之间只复用通用方法，私人版、竞争原档及其分支均不外传',async t=>{
 const {g,call,record}=await fixture(t,'league')
 await call('insight',{id:1})
 record('V1')
 await call('fork',{fid:g.fid})
 await assert.rejects(call('version',{version:'V1'}),/洞察|没有找到/)
 await call('new',{mode:'origin',automatic:false,livingHistory:false})
 record('V2')
 record('V3',{rejected:'失败原因'})
 record('V4',{world:9999})
 record('V5',{method:g.w.people[0].name+'的身世'})
 // This section exercises the historical opt-in method library. A new
 // rivers game now starts an autonomous settlement, tested separately.
 await g.commit(openWorld({play:'sandbox',offline:true,dual:true}),null,'',true)
 assert.equal(g.w.river.agency,undefined)
 record('V6')
 const local=g.id
 const summary={v:'V2',publicMethod:true,name:'通用复盘方法',method:'核对出门前的体力和补给距离'}
 const {versions}=(await call('council')).council
 assert.deepEqual(versions,[summary,g.methods.at(-1)])
 assert.equal((await call('version',{version:'V6'})).review.code,'私有代码 V6')
 await assert.rejects(call('version',{version:'V2'}),/没有找到/)
 g.w.people[0].beliefs=g.methods.map(v=>({version:v.v}))
 for(const version of ['V1','V3','V4','V5']){
  await assert.rejects(call('version',{version}),/没有找到/)
  await assert.rejects(call('method',{version}),/没有找到/)
 }
 assert.deepEqual((await call('version',{version:'V2'})).review,summary)
 await call('method',{version:'V2'})
 assert.equal(g.w.research,'V2')
 assert.equal(g.w.people[0].policy,null)
 // A previously selected shared method supplies a question, no personality,
 // route, instruction or code. Stop the simulated reply at the request seam.
 let sent
 g.cfg={key:'offline-test',model:'deepseek-flash'}
 g.budget.total=10
 t.mock.method(globalThis,'fetch',async(_,arg)=>{
  sent=JSON.parse(JSON.parse(arg.body).messages[1].content)
  throw Error('fixture stops here')
 })
 await g.generate({op:'improve',id:2})
 assert.equal(sent.priorMethod,summary.method)
 assert.doesNotMatch(JSON.stringify(sent),/私有|私人打算/)
 await call('new',{mode:'origin',automatic:false})
 assert.equal((await call('council')).council.versions.find(x=>x.v==='V6').publicMethod,true)
 await call('method',{version:'V6'})
 assert.equal(g.w.research,'V6')
 await assert.rejects(call('reviews',{id:1,world:local}),/存档已切换/)
})

test('自动复盘失败不在通知或费用状态暴露私有回话，仍有实际预算反馈',async t=>{
 const {g,packets}=await fixture(t)
 g.cfg={key:'offline-test',model:'deepseek-flash'}
 g.paused=false;g.w.offline=false;g.budget.total=10;g.budget.cap=2
 const privateError='私有错误内容'
 t.mock.method(globalThis,'fetch',async()=>{throw Error(privateError)})
 await g.generate({op:'improve',id:1,life:1,reason:'私有目标'},true)
 assert.equal(g.budget.entries.length,1)
 assert.equal(g.budget.entries[0].result,privateError)
 assert.ok(automaticState(g).last.amount>0)
 assert.doesNotMatch(JSON.stringify(packets),/私有/)
 discern(g.w,1)
 assert.equal(automaticState(g).last.status,privateError)
 g.w.t+=49
 assert.doesNotMatch(JSON.stringify(automaticState(g)),/私有/)
 g.budget.entries[0].result=g.lastBlock='DeepSeek 返回 429，请检查模型或余额'
 assert.equal(automaticState(g).last.status,g.lastBlock)
 assert.equal(automaticState(g).reason,g.lastBlock)
})

test('一名河谷居民的身后复盘不会自动传给其他人，主动引用后重开仍只借用方法',async t=>{
 const {g,call,record}=await fixture(t,'sandbox')
 const a=g.w.people[0]
 death(g.w,a,'失足',{})
 const draft={name:'稳住脚步',code:'x=>({action:"默认"})',summary:'私有遭遇',method:'先核对路况和可用补给'}
 acceptPolicy(g.w,a,draft,'V1')
 record('V1',draft)
 await g.commit(g.w,null,'',false,g.methods)
 assert.equal(g.w.research,'V1')
 const inputs=[]
 g.cfg={key:'offline-test',model:'deepseek-flash'}
 g.budget.total=10
 t.mock.method(globalThis,'fetch',async(_,arg)=>{
  inputs.push(JSON.parse(JSON.parse(arg.body).messages[1].content))
  throw Error('fixture stops here')
 })
 await g.generate({op:'improve',id:2})
 await call('method',{version:'V1'})
 await call('open',{id:g.id})
 await g.generate({op:'improve',id:2})
 assert.deepEqual(inputs.map(m=>m.priorMethod),[undefined,draft.method])
 assert.doesNotMatch(JSON.stringify(inputs),/私有遭遇|稳住脚步/)
 assert.equal(g.w.people[1].policy,null)
})

test('异步试跑结束前洞察到期，回执不再携带个人对照',async t=>{
 const {g,call}=await fixture(t)
 const a=g.w.people[0]
 discern(g.w,a.id)
 a.routine={food:{at:0,name:'先看存粮'}}
 startWatch(g.w,a,'先看存粮','空手','先去取粮','亲身经历','food')
 await g.commit(g.w,null,'')
 const done=Promise.withResolvers()
 g.send=done.resolve
 await call('testRoutine',{fid:g.fid,id:a.id,life:a.life})
 g.w.t+=49
 const packet=await done.promise
 assert.match(packet.error,/洞察已结束/)
 assert.equal(packet.review,undefined)
})

test('自主河谷不提供定向训练。对未授权方法和通用方法给出完全相同的回答',async t=>{
 const {g,call,record}=await fixture(t)
 record('private')
 await call('new',{mode:'origin',automatic:false})
 record('public')
 await call('rivers',{play:'sandbox',automatic:false})
 assert.ok(g.w.river.agency)
 const id=g.id,frame=g.fid,before=structuredClone(g.w)
 for(const op of ['method','improve','invent']){
  let reason
  for(const version of ['private','public','absent'])await assert.rejects(call(op,{version,id:1}),e=>{
   assert.match(e.message,/居民自己/)
   reason??=e.message
   assert.equal(e.message,reason)
   return true
  })
 }
 assert.equal(g.id,id)
 assert.equal(g.fid,frame)
 assert.deepEqual(g.w,before)
})
