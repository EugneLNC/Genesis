// Field-source integration probes. All worlds and scripts in these tests are
// fictitious and offline. No configuration or provider is loaded.
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {openWorld} from '../core/rivers.mjs'
import {compare} from '../core/compare.mjs'
import {readField} from '../core/field-source.mjs'
import {registerReview,personalEpoch} from '../core/review.mjs'
import {selectLesson,recallLesson} from '../core/rehearsal.mjs'
import {chooseAudit} from '../core/experimenter.mjs'
import {acceptPolicy} from '../core/ai.mjs'
import {startWatch} from '../core/learning.mjs'
import {apply} from '../core/sim.mjs'
import {base,game,world} from './river-archive-offline.mjs'
import {freezeTrial,currentTrial,previousTrial,retryTrial,trialArgs,compareAsync} from '../core/field-plan.mjs'

const proposal={name:'等人同行',summary:'停下等同伴',method:'检查等待的代价',code:"x=>'等待'",
 audit:"x=>x.wait?['重想','伤后']:['保留','干渴']"}
const pass={...proposal,name:'照常生活',code:"x=>'默认'"}
const pin=(path,g)=>({path,id:g.id,fid:g.fid,t:g.w.t,seed:g.w.seed,gen:g.w.gen})
async function run(schema,f){
 mkdirSync(base,{recursive:true})
 const path=join(mkdtempSync(join(base,'epochs-')),'test.sqlite')
 const g=game(path)
 try{
  const w=openWorld({map:'valley',seed:751,n:25,offline:true})
  w.river.schema=schema
  w.people[0].food=90
  await g.commit(w,null,'',true)
  await f(g,path)
 }finally{await g.worker.terminate()}
}

test('延迟确认写入期间，直接读取时间和 fid 会错位，进入游戏队列取值能绑定同一版',()=>run(54,async(g,path)=>{
 const before=pin(path,g),db=g.db
 const gate=Promise.withResolvers(),arrived=Promise.withResolvers()
 g.db=async(op,arg)=>{
  if(op==='commit'){arrived.resolve();await gate.promise}
  return db(op,arg)
 }
 const progress=g.enqueue(()=>g.tick(false))
 await arrived.promise
 try{
  const mixed=pin(path,g)
  assert.equal(mixed.fid,before.fid)
  assert.equal(mixed.t,before.t+1)
  assert.throws(()=>readField(mixed),/不一致/)
 }finally{gate.resolve()}
 const after=await g.enqueue(()=>pin(path,g))
 await progress
 assert.ok(after.fid>before.fid)
 assert.equal(readField(before).t,0)
 assert.equal(readField(after).t,1)
}))

test('旧 v27 存档直接读取和原存档线程返回的原版、候选、基础本能轨迹相同',()=>run(27,async(g,path)=>{
 await g.tick(false)
 const at=pin(path,g)
 await g.tick(false)
 const loaded=readField(at),prior=await g.db('at',{fid:at.fid})
 assert.equal(loaded.river.schema,27)
 assert.deepEqual(loaded,prior)
 assert.deepEqual(compare(loaded,1,proposal,'V1',4),compare(prior,1,proposal,'V1',4))
 assert.equal(g.w.t,2)
}))

test('候用版在第一个小时才生效，同一时刻要找到含待生效想法的准确帧并复现 12 小时实况',()=>run(54,async(g,path)=>{
 const blank=pin(path,g),w=structuredClone(g.w),a=w.people[0],v='V1'
 registerReview(w,a,v,chooseAudit(w,a,proposal,{}))
 a.idea={id:a.id,life:a.life,method:a.method,playerEpoch:personalEpoch(w),version:v,reason:'试行受挫',proposal,at:w.t}
 await g.commit(w)
 const held=pin(path,g)
 assert.equal(held.t,blank.t)
 assert.ok(held.fid>blank.fid)
 for(let i=0;i<12;i++)await g.tick(false)
 const lesson=selectLesson(g.w,g.w.people[0],{previousVersion:v})
 assert.equal(lesson.at,0)
 assert.equal(lesson.end,12)
 const recall=await recallLesson(g,g.id,lesson)
 assert.equal(recall.lesson.fid,held.fid)
 assert.equal(readField(blank).people[0].idea,undefined)
 assert.equal(readField(held).people[0].idea.version,v)
 assert.equal(recall.source.people[0].method,v)
 const {before}=compare(recall.source,1,pass,'V2',12,null,true)
 assert.deepEqual(before.timeline.slice(1),recall.course.map(r=>r[1]))
 assert.deepEqual(before.score.slice(1),recall.course.map(r=>r.slice(2)))
 assert.equal(g.w.t,12)
}))

test('无文件的世界、旧版大城、小世界都继续用独立副本',()=>{
 for(const [schema,storagePath,n] of [[59,':memory:',380],[58,'unused.sqlite',380],[59,'unused.sqlite',359]]){
  const w=openWorld({map:'valley',n,offline:true})
  w.river.schema=schema
  const g={w,id:17,fid:77,storagePath}
  const trial=freezeTrial(g,w.people[3])
  assert.equal(trial.people.length,w.people.length)
  assert.notEqual(trial,w)
  assert.notEqual(trial.people[3],w.people[3])
  assert.equal(trialArgs([trial]).now,undefined)
  assert.equal(previousTrial(trial,{},1),undefined)
  assert.equal(retryTrial(g,1,{}),undefined)
  const rebased=currentTrial(g)
  assert.deepEqual(rebased,w)
  assert.notEqual(rebased,w)
 }
})

test('精简副本只取同一人同一生的经历，序列化或仿造坐标不能获得读取权限',()=>{
 const me={id:9,life:2,food:58,policy:{name:'原办法'}}
 const mine={person:9,life:2,evaluator:{history:[{begin:11,course:[[100,'饮水']]}]}}
 const w={t:55,seed:751,gen:3,river:{schema:59},people:Array(360),reviewRuns:{
  V1:mine,V2:{person:9,life:1},V3:{person:8,life:2},V4:{...mine}}}
 w.people[8]=me
 const g={w,id:17,fid:77,storagePath:'unused.sqlite'}
 const original=freezeTrial(g,me,{failedVersion:'V2',previousVersion:'V3',lesson:{v:'V1'}})
 me.food=9
 me.policy.name='新办法'
 mine.evaluator.history[0].course=[]
 g.fid=81;g.w.t=59;g.w.gen=5
 assert.deepEqual(Object.keys(original.reviewRuns),['V1'])
 assert.equal(original.people[0].food,58)
 assert.equal(original.people[0].policy.name,'原办法')
 assert.deepEqual(original.reviewRuns.V1.evaluator.history[0].course,[[100,'饮水']])
 const {now}=trialArgs([original])
 assert.deepEqual(now,{path:g.storagePath,id:17,fid:77,t:55,seed:751,gen:3,people:360})
 const copied=structuredClone(original)
 assert.equal(trialArgs([copied]).now,undefined)
 assert.equal(previousTrial(copied,{at:11},1),undefined)
 assert.equal(trialArgs([{...now}]).now,undefined)
 const next=currentTrial(g)
 assert.equal(trialArgs([next]).now.fid,81)
 assert.equal(trialArgs([next]).now.gen,5)
 const retry=retryTrial(g,51,{at:43,person:9,life:2})
 assert.deepEqual(trialArgs([retry]).now,{path:g.storagePath,id:17,fid:51,t:43,seed:751,person:9,life:2})
})

test('v59 文件库只发出帧坐标，旧案、当前试验与对手干预后补试分别固定各自时刻',async()=>{
 mkdirSync(base,{recursive:true})
 const path=join(mkdtempSync(join(base,'epochs-')),'test.sqlite')
 const g=game(path)
 g.synchronous=true
 try{
  // Use the large-roster path but only 25 live actors. This is a branch
  // and evidence test, not a performance measurement.
  const w=world(25,0)
  w.river.schema=59
  const id=4,v='V1'
  Object.assign(w.people[id-1],{hp:98,food:93,water:97})
  await g.commit(w,null,'',true)
  const pending=structuredClone(g.w),a=pending.people[id-1]
  registerReview(pending,a,v,chooseAudit(pending,a,proposal,{}))
  a.idea={id,life:a.life,method:a.method,playerEpoch:personalEpoch(pending),version:v,reason:'试行受挫',proposal,at:0}
  await g.commit(pending)
  const held=pin(path,g)
  for(let i=0;i<12;i++)await g.tick(false)
  const at=pin(path,g),person=g.w.people[id-1]
  const lesson=selectLesson(g.w,person,{previousVersion:v})
  assert.ok(lesson,'旧版应有一次可以复核的亲历事件')
  assert.equal(lesson.end,12)
  const trial=freezeTrial(g,person,{previousVersion:v,lesson})
  assert.equal(trial.people.length,1)
  assert.equal(trial.people[0].id,id)
  assert.equal(JSON.stringify(trial).includes(path),false)
  // New observations can replace old diary entries during model latency.
  // The frozen course still belongs to the original request.
  const edit=structuredClone(g.w)
  edit.reviewRuns[v].evaluator.history=[]
  edit.gen++
  edit.river.rivalChanges=(edit.river.rivalChanges||0)+1
  await g.commit(edit)
  await g.tick(false)
  const active=pin(path,g)
  assert.ok(active.fid>at.fid&&active.gen>at.gen)
  const db=g.db
  g.db=(op,arg)=>{
   assert.notEqual(op,'at','do not hydrate a city on the storage thread')
   return db(op,arg)
  }
  const recall=await recallLesson(g,g.id,lesson,trial)
  assert.equal(recall.source,undefined)
  assert.equal(recall.course.length,12)
  const args=trialArgs([trial,id,pass,'candidate',null,'干渴',recall])
  assert.equal(args.comparison[0],null)
  assert.equal(args.now.fid,at.fid)
  assert.equal(args.past.fid,held.fid)
  assert.equal(args.past.id,at.id)
  const result=await compareAsync(trial,id,pass,'candidate',null,'干渴',recall)
  assert.equal(result.at,at.t)
  assert.equal(result.lesson.at,held.t)
  assert.equal(result.lesson.reproduced,true)
  assert.equal(result.probe.test,'干渴')
  assert.equal(result.probe.before.score[0][2],12)
  assert.equal(result.scarcity.before.score[0][1],15)
  assert.equal(result.living.length,result.city.hours)
  const rebase=await g.enqueue(()=>currentTrial(g))
  const compared=await compareAsync(rebase,id,pass,'candidate',null,null,null,'rival')
  assert.equal(compared.at,active.t)
  assert.equal(compared.length,12)
  assert.deepEqual(pin(path,g),active)
  const wrong=retryTrial(g,at.fid,{person:id,life:a.life+1,at:at.t})
  await assert.rejects(compareAsync(wrong,id,pass,'candidate',proposal),/找不到改写前的本人/)
 }finally{await g.worker.terminate()}
})

for(const intervene of [false,true])test('正式生成入口在文件库中回顾旧案，'+
 (intervene?'玩家另改世界时取消提案':'遇见对手神迹后独立补试且只请求一次'),async t=>{
 mkdirSync(base,{recursive:true})
 const path=join(mkdtempSync(join(base,'query-')),'test.sqlite')
 const g=game(path),arrived=Promise.withResolvers(),reply=Promise.withResolvers()
 const messages=[]
 g.send=m=>{if(m.error)messages.push(m.error)}
 g.synchronous=true
 t.after(()=>{reply.resolve();return g.worker.terminate()})
 let calls=0,payload
 t.mock.method(globalThis,'fetch',async(_url,options)=>{
  calls++
  payload=JSON.parse(options.body)
  arrived.resolve()
  await reply.promise
  return {ok:true,json:async()=>({usage:{prompt_tokens:21,completion_tokens:21},choices:[{message:{content:JSON.stringify(pass)}}]})}
 })
 g.cfg={key:'offline-test-only',model:'deepseek-flash'}
 g.budget={entries:[],total:2,cap:2,reserve:0}
 const w=openWorld({play:'guardian',landscape:'banks',seed:751,offline:true},59)
 w.t=59
 w.people[7].hp=40
 // Include chronological records so the storage path enters the city mode
 // at its exact boundary. The actual 27 live people remain in their tribes.
 const past=world(w.people.length,59)
 w.people.push(...past.people.slice(w.people.length,360))
 w.seq=w.people.length
 w.lost=past.lost.filter(r=>r.id<=360)
 await g.commit(w,null,'',true)
 const start=structuredClone(g.w),a=start.people[0],v='V1'
 a.hp=96;a.water=93;a.food=92
 registerReview(start,a,v,chooseAudit(start,a,proposal,{}))
 acceptPolicy(start,a,proposal,v)
 startWatch(start,a,proposal.name,'本能',proposal.summary,'AI',v)
 const methods=[{v,world:g.id,at:59,t:59,person:a.id,life:a.life,actor:a.name,...proposal}]
 await g.commit(start,null,'',false,methods)
 const old=pin(path,g)
 for(let i=0;i<12;i++)await g.tick(false)
 const now=pin(path,g)
 assert.equal(now.t,71)
 assert.equal(selectLesson(g.w,g.w.people[0],{previousVersion:v})?.at,old.t)
 const task=g.generate({op:'improve',id:1,reason:'试行受挫'},true)
 await Promise.race([arrived.promise,task.then(()=>assert.fail('未进入隔离的模拟请求 '+messages.join('，')))])
 assert.equal(JSON.stringify(payload).includes(path),false)
 assert.ok(g.busy)
 await g.enqueue(()=>g.command({op:'speed'}))
 await g.enqueue(()=>g.tick(false))
 const judged=pin(path,g)
 assert.equal(judged.t,72)
 assert.equal(g.w.river.rivalChanges,1)
 if(intervene){
  const edit=structuredClone(g.w)
  apply(edit,{op:'magnet',p:edit.people[0].p,enabled:false})
  await g.commit(edit)
 }
 reply.resolve()
 await task
 assert.equal(calls,1)
 assert.equal(g.budget.entries.length,1)
 assert.equal(g.busy,false)
 assert.equal(g.methods.length,2,messages.join('，'))
 const review=g.methods.at(-1)
 assert.equal(review.atFid,now.fid)
 assert.equal(review.at,now.t)
 assert.equal(review.lesson.at,old.t)
 assert.equal(g.w.t,judged.t)
 if(intervene){
  assert.match(review.rejected,/改变/)
  assert.equal(g.w.people[0].method,v)
 }else{
  assert.equal(review.rejected,undefined,review.rejected)
  assert.equal(review.comparison.at,now.t)
  assert.equal(review.comparison.lesson.at,old.t)
  assert.equal(review.comparison.lesson.reproduced,true)
  assert.equal(review.comparison.rival.at,judged.t)
  assert.equal(review.rechecked.changes,1)
  assert.equal(g.w.people[0].method===review.v||g.w.people[0].idea?.version===review.v,true)
 }
 assert.equal((await g.db('load')).t,judged.t)
})
