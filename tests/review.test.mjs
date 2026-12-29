import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {add,tick} from '../core/world.mjs'
import {fresh,center,step} from '../core/sim.mjs'
import {acceptPolicy} from '../core/ai.mjs'
import {incident,summarizeIncident,settleIncident} from '../core/review.mjs'
import {nextReview,reviewList} from '../core/automation.mjs'
import {checkPromise} from '../core/knowledge.mjs'

test('epoch 2 counts settled injury across turn order, separates food shortage, and does not retry unchanged low health',()=>{
 for(const epoch of [1,2]){
  const w=fresh('empty',750)
  w.epoch=epoch
  const victim=add(w,'human',center)
  const attacker=add(w,'human',center+1)
  victim.hp=78
  victim.food=95
  const wait=(_w,a)=>({a,e:{},target:a.p,action:'等待'})
  const assault=(_w,a)=>a===victim?wait(w,a):{a,e:{},target:victim.p,foe:victim,action:'攻击'}
  tick(w,wait)
  tick(w,assault)
  tick(w,assault)
  const crisis=w.requests.find(r=>r.id===victim.id)
  if(epoch===1){
   assert.equal(crisis.cause,'寻找补给')
   assert(!victim.blows&&!victim.vital)
   continue
  }
  assert.equal(crisis.cause,'生命垂危')
  assert.equal(crisis.hpBefore,65)
  assert.equal(crisis.hpAfter,51)
  assert.equal(crisis.hurt,14)
  assert.deepEqual(crisis.attacks.map(e=>[e.t,e.attacker,e.damage]),[[2,attacker.id,15],[3,attacker.id,15]])
  assert.match(crisis.detail,/攻击/)
  assert.equal(crisis.low,0)
  settleIncident(w,victim,{at:w.t,failure:summarizeIncident(victim,crisis),previousVersion:victim.method})
  for(let i=0;i<5;i++)tick(w,wait)
  assert(!w.requests.some(r=>r.id===victim.id))
  tick(w,assault)
  const reopened=w.requests.find(r=>r.id===victim.id)
  assert.notEqual(reopened.key,crisis.key)
  assert.equal(reopened.attacks.length,1)
  const dispatched={at:w.t,failure:summarizeIncident(victim,reopened),previousVersion:victim.method}
  tick(w,assault)
  settleIncident(w,victim,dispatched)
  assert.equal(w.requests[0].attacks.length,2)
  assert.equal(dispatched.failure.attacks.length,1)
 }
})

// Real game dispatcher, SQLite, workers, JS sandbox and simulation. Only the
// model transport is substituted. Neither a credential nor a real save is read.
async function setup(t){
 const sent=[],calls=[],answers=[],jobs=[]
 const g=new Game(':memory:',m=>sent.push(m))
 t.after(async()=>{await g.worker.terminate();assert.equal(calls.length,answers.length)})
 t.mock.method(globalThis,'fetch',async(_url,options)=>{
  const input=JSON.parse(options.body)
  const slot=answers[calls.length]
  calls.push(JSON.parse(input.messages[1].content))
  assert(slot,'unexpected model request')
  slot.sent.resolve()
  const output=await slot.answer
  return {ok:true,json:async()=>({usage:{prompt_tokens:230,completion_tokens:80},
   choices:[{message:{content:JSON.stringify(output)}}]})}
 })
 const env={GENESIS_ENV:':memory:/missing.fixture',DEEPSEEK_API_KEY:'test-only',GENESIS_DESIGN_MODEL:'deepseek-flash'}
 const prior=Object.keys(env).map(k=>[k,process.env[k]])
 Object.assign(process.env,env)
 try{await g.init()}finally{for(const [k,v] of prior)v==null?delete process.env[k]:process.env[k]=v}
 const generate=g.generate.bind(g)
 t.mock.method(g,'generate',(...args)=>{
  const job=generate(...args)
  jobs.push(job)
  return job
 })
 await g.command({op:'new',mode:'empty',seed:750})
 await g.command({op:'budget',total:2,reserve:.1,cap:3})
 const w=g.w
 // A stranded resident cannot resolve a food shortage by choosing to wait.
 for(let dx=-6;dx<=6;dx++)for(let dy=-6;dy<=6;dy++){
  const p=center+dx+256*dy
  w.tiles[p]=Math.abs(dx)+Math.abs(dy)>3?1:4
  w.items[p]=''
 }
 const a=add(w,'human',center)
 a.food=21
 const respond=answer=>{
  const sent=Promise.withResolvers()
  answers.push({answer,sent})
  return sent.promise
 }
 return {g,a,calls,sent,jobs,respond}
}
const proposal=(name,code)=>({name,code,method:'比较饥饿时间以及实践后的失败记录',summary:'缺粮时尝试'+name})
const wait=proposal('等待同伴','x=>({action:x.food<22&&x.choices.觅食==null?"等待":"默认",reason:"等待同伴"})')
const search=proposal('四处寻找','x=>({action:x.food<22&&x.choices.觅食==null?"探索":"默认",reason:"寻找补给点"})')
const ticks=async(g,hours,auto=true)=>{while(hours-->0)await g.tick(auto)}

test('two automatic rewrites carry real evidence across a rollback and reload, without using the trial as live history',async t=>{
 const {g,a,calls,sent,jobs,respond}=await setup(t)
 const fallback=proposal('保留本能','x=>({action:"默认"})')
 acceptPolicy(g.w,a,fallback,'baseline')
 respond(wait)
 await ticks(g,3)
 assert.equal(jobs.length,1)
 await jobs[0]
 assert.equal(g.w.people[0].method,'V1',JSON.stringify(sent.filter(m=>m.error)))
 assert.equal(calls[0].failure.low,3)
 assert.equal(calls[0].failure.cause,'饥饿')
 assert.equal(calls[0].previous,fallback.code)
 assert(!reviewList(g)[0].firstChange)
 assert(!reviewList(g)[0].outcome)
 await ticks(g,12)
 const old=reviewList(g)[0]
 assert.equal(old.status,'已回退',JSON.stringify(old))
 assert.equal(old.firstChange.after,'等待')
 assert.equal(old.firstChange.t,4)
 assert.equal(old.outcome.after.hours,12)
 assert.equal(old.outcome.after.low,12)
 assert.equal(g.w.people[0].method,'baseline')
 await g.command({op:'open',id:g.id})
 assert.deepEqual(reviewList(g)[0],old)
 respond(search)
 await ticks(g,12)
 assert.equal(jobs.length,2)
 await jobs[1]
 assert.equal(calls[1].previous,fallback.code)
 assert.equal(calls[1].failedVersion,'V1')
 assert.equal(calls[1].failedCode,wait.code)
 assert.equal(calls[1].failedResult.after.hours,12)
 assert.equal(calls[1].previousChange.after,'等待')
 assert.equal(g.w.people[0].method,'V2',JSON.stringify(sent.filter(m=>m.error)))
 await ticks(g,12,false)
 await g.command({op:'reviews',id:1,life:1})
 const [latest,first]=sent.at(-1).study.reviews
 assert.equal(first.nextVersion,'V2')
 assert.equal(latest.parentVersion,'V1')
 assert.equal(latest.previousVersion,'baseline')
 assert.equal(latest.failedVersion,'V1')
 assert.equal(latest.outcome.first,'探索')
 assert.equal(latest.outcome.applied,28)
 await g.command({op:'version',version:'V2'})
 const detail=sent.at(-1).review
 assert.equal(detail.failedCode,wait.code)
 assert.equal(detail.code,search.code)
 assert(detail.diff.includes(fallback.code)&&detail.diff.includes(search.code))
 assert(detail.comparison.before.score.length>0)
 assert.equal(g.budget.entries.length,2)
 assert.deepEqual(reviewList(g,1,2),[])
})

test('another failure during inference survives both adoption and reload',async t=>{
 const {g,a,jobs,respond}=await setup(t)
 const deferred=Promise.withResolvers()
 const requested=respond(deferred.promise)
 await ticks(g,3);await requested
 a.exchange={peer:7,life:1,stage:'送出',quantity:2,until:2}
 checkPromise(g.w,a)
 const later=g.w.requests.find(r=>r.cause==='交接失约')
 assert.equal(later.protect,'#7')
 deferred.resolve(wait)
 await jobs[0]
 await g.command({op:'open',id:g.id})
 assert.equal(g.w.requests.length,1)
 assert.equal(g.w.requests[0].key,later.key)
 assert.equal(g.w.requests[0].method,'V1')
 assert.equal(g.w.requests[0].failedVersion,'root')
})

test('a dormant response belongs to one actor, life and world only',async t=>{
 const {g,a,jobs,respond}=await setup(t)
 const deferred=Promise.withResolvers()
 const requested=respond(deferred.promise)
 await ticks(g,3);await requested
 a.food=80
 await g.tick()
 deferred.resolve(wait)
 await jobs[0]
 assert.equal(g.w.people[0].idea.id,1)
 const original=g.id
 await g.command({op:'fork',fid:g.fid})
 assert.notEqual(g.id,original)
 assert(!g.w.people[0].idea)
 assert.deepEqual(reviewList(g),[])
 await assert.rejects(g.command({op:'version',version:'V1'}),/没有找到/)
 await g.command({op:'open',id:original})
 const b=add(g.w,'human',center+1)
 b.food=15;b.idea=g.w.people[0].idea
 await g.tick(false)
 assert(!b.idea&&!b.policy)
 assert(g.w.people[0].idea)
})

test('only observed intent is frozen, repeated losses merge, severe injuries outrank small delays and full bags are harmless',()=>{
 const w=fresh('empty',750)
 w.epoch=1
 const a=add(w,'human',center),b=add(w,'human',center+1)
 a.bag=2
 step(w)
 assert(!w.requests.some(r=>r.cause==='搬运困难'))
 a.intentAt={t:w.t,life:1,goal:'照料亲友',tribe:3,protect:2,
  known:{p:center,t:0,k:'house',building:'store',source:8,stock:3}}
 w.build[center]={kind:'store',stock:999}
 const first=incident(w,a,'取用受阻',{keep:true,penalty:4})
 a.intentAt.goal='别的事情';a.intentAt.known.stock=27
 b.hp=23
 incident(w,b,'寻找补给',{hurt:14})
 w.t++
 incident(w,b,'寻找补给',{hurt:5})
 w.t++
 const s=summarizeIncident(a,first)
 assert.equal(s.goal,'照料亲友')
 assert.match(s.known,/#8.*库存 3/)
 assert(!s.known.includes('999'))
 assert.equal(s.protect,'#2')
 assert.equal(w.requests.length,2)
 assert.equal(w.requests[1].hurt,19)
 assert.equal(nextReview(w).id,b.id)
})
