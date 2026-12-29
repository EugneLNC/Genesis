import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {automaticState,concern,nextReview,reviewList} from '../core/automation.mjs'
import {add,death,revive} from '../core/world.mjs'
import {fresh,center} from '../core/sim.mjs'

const proposal={name:'稳妥地观察',summary:'保留当前补给行为',method:'记录每次补给前后的饱食',code:'x=>({action:"默认"})'}
const reply=(out=proposal)=>({ok:true,json:async()=>({
 usage:{prompt_tokens:1000,completion_tokens:250},
 choices:[{message:{content:JSON.stringify(out)}}]
})})

// No external configuration, credentials, database or transport. Even an
// unexpected background request fails in the mock and is reported at teardown.
async function fixture(t){
 const messages=[],calls=[],pending=[],started=[],unexpected=[]
 t.mock.method(globalThis,'fetch',async(_url,options)=>{
  const slot=pending.shift()
  if(!slot){unexpected.push('unexpected model request');throw Error('unexpected model request')}
  calls.push(JSON.parse(options.body))
  slot.started.resolve()
  return typeof slot.response==='function'?slot.response():slot.response
 })
 const g=new Game(':memory:',m=>messages.push(m))
 t.after(async()=>{
  await g.worker.terminate()
  assert.deepEqual(unexpected,[])
  assert.equal(pending.length,0,'a planned mock response was never requested')
 })
 const config={GENESIS_ENV:':memory:/missing.fixture',DEEPSEEK_API_KEY:'only-test',GENESIS_DESIGN_MODEL:'deepseek-flash'}
 const saved=Object.fromEntries(Object.keys(config).map(k=>[k,process.env[k]]))
 Object.assign(process.env,config)
 try{await g.init()}finally{
  for(const [k,v] of Object.entries(saved))if(v===undefined)delete process.env[k];else process.env[k]=v
 }
 const generate=g.generate.bind(g)
 t.mock.method(g,'generate',(...args)=>{
  const done=generate(...args)
  started.push(done)
  return done
 })
 function expect(response=reply()){
  const started=Promise.withResolvers()
  pending.push({started,response})
  if(response instanceof Promise){
   const timer=setTimeout(()=>started.reject(Error('automatic request did not reach the mock')),10000)
   return started.promise.finally(()=>clearTimeout(timer))
  }
  return started.promise
 }
 return {g,messages,calls,expect,started}
}
const budget=(g,total=1,reserve=.4,cap=3)=>g.command({op:'budget',total,reserve,cap})
const need=(a,cause='寻找补给',t=6)=>({id:a.id,life:a.life,method:a.method,cause,t})
async function incident(t){
 const env=await fixture(t),{g}=env
 await g.command({op:'new',mode:'empty'})
 const a=add(g.w,'human',center)
 a.hp=41
 g.w.t=10
 g.w.requests=[need(a)]
 await budget(g)
 await g.command({op:'pause'})
 assert(!g.paused)
 return env
}

test('new worlds default to automatic; explicit offline, opening an old world and branching never generate requests',async t=>{
 const {g,calls}=await fixture(t)
 assert.equal(automaticState(g).enabled,true)
 assert.equal(automaticState(g).ready,false)
 await budget(g)
 for(const mode of ['origin','empty','tribe','valley','journey','craft','frontier','plenty']){
  await g.command({op:'new',mode})
  assert.equal(automaticState(g).enabled,true,mode)
  assert.equal(g.w.t,0)
 }
 await g.command({op:'new',mode:'origin',automatic:false})
 const original=g.id
 assert.equal(automaticState(g).enabled,false)
 await g.command({op:'fork',fid:g.fid})
 assert.notEqual(g.id,original)
 assert.equal(automaticState(g).enabled,false)
 await g.command({op:'automatic',enabled:true})
 assert.equal(automaticState(g).ready,true)
 await g.command({op:'open',id:original})
 assert.equal(automaticState(g).enabled,false)
 // A pre-upgrade fixture retains its own offline setting when reopened.
 const legacy=fresh('journey')
 assert(legacy.offline)
 await g.commit(legacy,null,'',true)
 await g.command({op:'open',id:g.id})
 assert.equal(automaticState(g).enabled,false)
 assert.equal(calls.length,0)
 assert.equal(g.budget.entries.length,0)
})

test('global budget, reserve, cap, local mode, missing key and insufficient quote block transport',async t=>{
 const {g,started,calls}=await incident(t)
 for(const values of [[0,0,0],[1,1,2],[1,0,0]]){
  await budget(g,...values)
  assert.equal(g.status().automation.ready,false)
  g.auto()
 }
 await budget(g)
 g.cfg.key=''
 g.auto()
 assert.match(g.status().automation.reason,/未配置/)
 g.cfg.key='only-test'
 await g.command({op:'automatic',enabled:false})
 g.auto()
 assert(!g.status().automation.enabled)
 assert.equal(started.length,0)
 await g.command({op:'automatic',enabled:true})
 await budget(g,.4001,.4)
 g.auto()
 await Promise.all(started)
 assert.match(g.status().automation.reason,/预算不足|额度不足/)
 assert.equal(calls.length,0)
 assert.equal(g.budget.entries.length,0)
 assert.equal(g.status().budget.held,.4)
 await assert.rejects(budget(g,.3,.4))
 await assert.rejects(budget(g,1,.4,1.5))
})

test('manual stepping and a scheduled pause do not start paid work; offline idle stays local',async t=>{
 const {g,started}=await incident(t)
 await g.command({op:'step'})
 assert(g.paused)
 assert.equal(g.w.t,11)
 assert.match(automaticState(g).reason,/暂停/)
 await g.command({op:'pause'})
 g.stopAt=g.w.t+1
 await g.tick()
 assert(g.paused)
 assert(g.w.requests.length)
 await g.command({op:'automatic',enabled:false})
 await g.command({op:'idle',minutes:1})
 assert(!g.paused&&g.idle>0)
 await g.tick()
 await g.command({op:'pause'})
 assert(g.paused&&!g.idle)
 assert.equal(started.length,0)
 assert.equal(g.budget.entries.length,0)
})

test('one event reserves once before dispatch, settles actual usage and shares its cap with other worlds',async t=>{
 const {g,started,expect,calls}=await incident(t)
 await budget(g,1,.4,1)
 const deferred=Promise.withResolvers(),sent=expect(deferred.promise)
 g.auto()
 await sent
 assert(g.busy)
 assert.equal(automaticState(g).thinking,1)
 const reserved=(await g.db('init')).budget.entries[0]
 assert.equal(reserved.status,'待核')
 assert.equal(reserved.trigger.at,10)
 assert.equal(reserved.trigger.id,1)
 assert.ok(reserved.trigger.reason)
 assert(reserved.amount>0)
 assert.equal(reserved.world,g.id)
 assert.equal(reserved.auto,true)
 await assert.rejects(g.command({op:'automatic',enabled:false}))
 await assert.rejects(g.command({op:'new',mode:'empty'}))
 await assert.rejects(budget(g))
 for(let i=0;i<6;i++)await g.tick()
 assert.equal(g.w.t,16)
 assert.equal(started.length,1)
 assert.equal(calls.length,1)
 deferred.resolve(reply())
 await started[0]
 assert(!g.busy)
 assert.equal(g.status().budget.calls,1)
 assert.equal(g.status().budget.tokens,1250)
 assert.equal(g.status().budget.used,.004)
 assert.equal(g.status().budget.held,.4)
 assert.deepEqual((await g.db('init')).budget,g.budget)
 assert.equal(g.methods[0].auto,true)
 assert.equal(g.methods[0].at,10)
 assert.equal(g.methods[0].received,16)
 assert.equal(g.methods[0].t,16)
 assert.equal(g.methods[0].cost,.004)
 assert.equal(g.w.people[0].method,g.methods[0].v)
 assert.equal(g.w.people[0].evidence.source,'AI')
 assert.equal(g.w.requests.length,0)
 assert.equal(reviewList(g)[0].status,'待实践')
 assert.equal(automaticState(g).last.amount,.004)
 await g.command({op:'new',mode:'empty'})
 const a=add(g.w,'human',center)
 a.hp=35;g.w.t=30;g.w.requests=[need(a)]
 g.auto()
 assert.equal(automaticState(g).last,null)
 assert.equal(automaticState(g).ready,false)
 assert.equal(reviewList(g).length,0)
 assert.equal(started.length,1)
 assert.equal(calls.length,1)
 // A manual request can still use the player's reserve despite the automatic cap.
 await budget(g,1,1,1)
 expect(reply({text:'本地测试用的史文'}))
 await g.generate({op:'chapter'})
 assert.equal(g.status().budget.calls,1)
 assert.equal(g.budget.entries.length,2)
 assert.equal(g.budget.entries[1].auto,false)
 assert.equal(g.status().budget.tokens,2500)
 assert.equal(calls.length,2)
})

test('HTTP failure is visible, retains the estimate and suppresses immediate retries',async t=>{
 const {g,started,expect,messages,calls}=await incident(t)
 expect({ok:false,status:429})
 g.auto()
 await started[0]
 assert(!g.busy)
 assert(messages.some(m=>m.error?.includes('429')))
 assert.match(automaticState(g).reason,/429/)
 const entry=g.budget.entries[0]
 assert.equal(entry.status,'待核')
 assert(entry.amount>0)
 assert.equal(g.status().budget.calls,1)
 assert.equal(g.methods.length,0)
 assert(!g.w.people[0].policy)
 assert(g.w.events.some(e=>e.type==='reflection'&&e.msg.includes('429')))
 assert.equal(g.w.requests.length,0)
 g.w.requests=[need(g.w.people[0])]
 await g.tick()
 assert.equal(calls.length,1)
 assert.equal(started.length,1)
 assert.deepEqual((await g.db('init')).budget,g.budget)
})

test('a rejected proposal records the attempt and cost without replacing the resident program',async t=>{
 const {g,started,expect}=await incident(t)
 expect(reply({...proposal,code:'x=>({action:"穿墙"})'}))
 g.auto()
 await started[0]
 assert.equal(g.w.people[0].method,'root')
 assert(!g.w.people[0].policy)
 assert.equal(g.status().budget.tokens,1250)
 assert.match(g.methods.at(-1).rejected,/行动无效/)
 assert.equal(reviewList(g)[0].status,'未采用')
 await assert.rejects(g.command({op:'method',version:g.methods[0].v}))
})

for(const [label,response,expected,tokens] of [
 ['timeout',()=>{throw new DOMException('interrupted','TimeoutError')},/超时/,0],
 ['broken connection',()=>({ok:true,json:async()=>{throw Error('disconnected')}}),/连接中断/,0],
 ['truncated output',()=>({ok:true,json:async()=>({usage:{prompt_tokens:110,completion_tokens:90},
  choices:[{finish_reason:'length',message:{content:'{"code":'}}]})}),/长度上限/,200],
 ['reserved comparison field',()=>reply({...proposal,localRoutine:'food'}),/保留字段/,1250]
]){
 test('failed automatic response stays charged and never silently retries · '+label,async t=>{
  const {g,started,expect,calls,messages}=await incident(t)
  expect(response)
  g.auto()
  await started[0]
  assert.equal(calls.length,1)
  assert.equal(g.status().budget.calls,1)
  assert.equal(g.status().budget.tokens,tokens)
  assert(g.status().budget.used>0)
  assert.equal(g.budget.entries[0].status,tokens?'已估算':'待核')
  assert.deepEqual((await g.db('init')).budget,g.budget)
  assert(messages.some(m=>expected.test(m.error)))
  assert(!g.busy&&!g.thinking)
  assert(!g.w.people[0].policy&&!g.w.people[0].idea)
  g.w.requests=[need(g.w.people[0])]
  g.auto()
  assert.equal(started.length,1)
 })
}

test('late advice waits for the same need, persists across reload and is tried once without another model call',async t=>{
 const {g,started,expect,calls}=await incident(t)
 const a=g.w.people[0]
 a.hp=100;a.food=0
 g.w.requests=[need(a,'饥饿')]
 const deferred=Promise.withResolvers(),sent=expect(deferred.promise)
 g.auto()
 await sent
 a.food=90
 await g.tick()
 deferred.resolve(reply())
 await started[0]
 const v=g.methods.at(-1)
 assert(v.held&&!v.rejected)
 assert.equal(g.w.people[0].idea.version,v.v)
 assert.equal(g.w.people[0].policy,null)
 assert.equal(reviewList(g)[0].status,'等待相似困境')
 await g.command({op:'open',id:g.id})
 const b=g.w.people[0]
 assert.equal(b.idea.version,v.v)
 b.water=10
 await g.tick(false)
 assert.equal(g.w.people[0].policy,null)
 assert.equal(g.w.people[0].idea.version,v.v)
 b.food=18;b.water=90
 await g.tick(false)
 assert.equal(g.w.people[0].method,v.v)
 assert(!g.w.people[0].idea)
 assert.equal(g.w.people[0].evidence.source,'AI')
 assert.equal(g.w.events.filter(e=>e.type==='adapt'&&e.detail?.version===v.v).length,1)
 assert.equal(calls.length,1)
 assert.equal(g.budget.entries.length,1)
 assert.equal(g.methods.length,1)
})

test('an environment change invalidates an in-flight answer, with cost preserved and no dormant adoption',async t=>{
 const {g,started,expect}=await incident(t)
 const deferred=Promise.withResolvers(),sent=expect(deferred.promise)
 g.auto()
 await sent
 g.w.gen++
 deferred.resolve(reply())
 await started[0]
 const a=g.w.people[0]
 assert(!a.idea&&!a.policy)
 assert.equal(a.method,'root')
 assert.match(g.methods.at(-1).rejected,/作废|改变/)
 assert.equal(g.status().budget.calls,1)
 assert.equal(reviewList(g)[0].status,'未采用')
})

test('a response from the previous life cannot attach to the revived resident or spend again',async t=>{
 const {g,started,expect,calls,messages}=await incident(t)
 const deferred=Promise.withResolvers(),sent=expect(deferred.promise)
 g.auto()
 await sent
 const a=g.w.people[0]
 death(g.w,a,'饥饿')
 assert(revive(g.w,a,{cost:0,times:1,p:'here',memory:'none',hp:100},'test'))
 assert.equal(a.life,2)
 deferred.resolve(reply())
 await started[0]
 assert.equal(calls.length,1)
 assert.equal(g.status().budget.calls,1)
 assert.equal(g.w.people[0].method,'root')
 assert(!g.w.people[0].policy&&!g.w.people[0].idea)
 assert(!g.methods.some(v=>v.life===2))
 assert(messages.some(m=>/作废|更替/.test(m.error)))
})

test('stored ideas are discarded after a rule, method or life change, even if the same need reappears',async t=>{
 const {g,started}=await incident(t)
 const a=g.w.people[0]
 for(const patch of [{life:0},{method:'old-method'},{gen:g.w.gen+1}]){
  a.idea={life:a.life,method:a.method,gen:g.w.gen,reason:'寻找补给',proposal,version:'held',...patch}
  await g.tick(false)
  assert(!a.idea&&!a.policy)
  assert.equal(a.method,'root')
 }
 assert.equal(started.length,0)
 assert.equal(g.budget.entries.length,0)
})

test('a natural death contributes a method without resurrection or automatic lessons for a survivor',async t=>{
 const {g,started,expect}=await incident(t)
 const a=g.w.people[0],b=add(g.w,'human',center+1)
 death(g.w,a,'饥饿')
 g.w.t+=3
 expect()
 g.auto()
 await started[0]
 const v=g.methods.at(-1)
 assert.equal(g.w.research,v.v)
 assert.equal(v.reason,'饥饿')
 assert(!v.comparison)
 assert(g.w.people[0].dead)
 assert.equal(g.w.people[0].life,1)
 assert.equal(g.w.people[1].id,b.id)
 assert.equal(g.w.people[1].method,'root')
 assert(!g.w.people[1].policy&&!g.w.people[1].idea)
})

test('event prioritisation excludes stale lives and strategies, active projects, instructions and pending ideas',()=>{
 const a={id:1,life:2,method:'V2',kind:'human',hp:46,food:80,water:85,tribe:1}
 const b={...a,id:2,tribe:2}
 const w={t:10,people:[a,b],requests:[need(a),need(b)]}
 assert.equal(nextReview(w,1).id,2)
 assert.equal(nextReview(w,2).id,1)
 for(const change of [{method:'V1'},{life:1},{t:9}]){
  w.requests=[{...need(a),...change}]
  assert(!nextReview(w))
 }
 w.requests=[need(a)]
 for(const key of ['idea','guide','project']){
  a[key]={}
  assert(!nextReview(w),key)
  delete a[key]
 }
 // Requests from pre-versioned save data remain valid.
 delete w.requests[0].method
 assert.equal(nextReview(w).id,1)
 w.t=24;w.requests=[]
 a.hp=100;a.hand={fail:2}
 assert.equal(nextReview(w).reason,'技术瓶颈')
 a.lastStudy=23
 assert(!nextReview(w))
 b.duty=1;b.weapon=true
 assert.equal(nextReview(w).reason,'部落冲突')
 assert(!concern({...a,food:80,water:10},'饥饿'))
 assert(!concern({...a,food:10,water:80},'口渴'))
 assert(!concern({...a,bag:2,gear:{uses:1}},'搬运困难'))
})
