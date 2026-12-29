import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fresh,step,apply,center as p,local,cell} from '../core/sim.mjs'
import {run} from '../core/rules.mjs'
import {Game} from '../core/game.mjs'
import {submit,work,researchPlan} from '../core/invention.mjs'
import {checkLaw,magnetic} from '../core/lab.mjs'
import {add} from '../core/world.mjs'
import {parseCompletion} from '../core/ai.mjs'
const meteor={op:'meteor',p,protect:true,radius:2}
const hours=(w,n)=>{for(let i=0;i<n;i++)step(w)}
test('first impact, witnesses, material and experiment outcomes',()=>{
 const w=fresh(),old=w.people.length
 apply(w,meteor)
 assert.equal(w.people.filter(a=>!a.dead).length,old)
 assert(!w.build[p]);assert.equal(w.items[p],'shard')
 assert.match(w.events.find(e=>e.type==='impact').msg,/12 份粮食/)
 hours(w,18)
 assert(w.law)
 assert.equal(w.sites[0].stage,4)
 assert(w.people.some(a=>a.instrument))
 assert(w.events.find(e=>e.type==='discovery').seq<w.events.find(e=>e.type==='invent').seq)
 assert(!w.people.find(a=>a.id===12).design)
})
test('no magnetic override or unconditional invention',()=>{
 for(const op of ['field','magnet']){
  const w=fresh();apply(w,{op,p,enabled:false});apply(w,meteor);hours(w,25)
  assert.equal(w.sites[0].stage,5)
  assert(!w.people.some(a=>a.instrument))
  assert.equal(!!w.law,op==='field')
 }
 assert.throws(()=>checkLaw({...magnetic,code:'()=>({pull:1,bearing:0})'}))
})
test('destructive mode, death, revival and continuous world',()=>{
 const w=fresh();const a=w.people[0]
 apply(w,{...meteor,p:a.p,protect:false});assert(a.dead)
 hours(w,4);apply(w,{op:'revive',id:a.id,p})
 assert(!a.dead);assert.equal(a.life,2);assert.equal(w.t,4)
 const empty=fresh('empty');hours(empty,6);assert.equal(empty.t,6)
})
test('custom rules can demolish and replace in one step, obey bounds and guard',()=>{
 const w=fresh()
 const c={op:'rule',scope:{kind:'zone',p,r:2},p,protect:true,rule:{name:'拆除',duration:1,code:'x=>({destroy:[x.p],place:[{p:x.p,kind:"shard"}]})'}}
 for(const bad of ['x=>({destroy:[x.p+99]})','x=>({pulse:[{id:1,health:-5}]})']){
  assert.throws(()=>apply(w,{...c,rule:{...c.rule,code:bad}}))
  assert.equal(w.build[p].stock,12)
 }
 apply(w,c);assert(!w.build[p]);assert.equal(w.sites.length,1)
 assert.equal(run('()=>typeof process',{}),'undefined')
 assert.throws(()=>run('()=>{while(true){}}',{}))
 assert.throws(()=>parseCompletion({choices:[{message:{content:'{"x":'}}]}),/不完整/)
})
test('new game modes, water, winter and uncapped timeline',()=>{
 const w=fresh('origin')
 assert.equal(w.people.length,1);assert(!Object.keys(w.build).length)
 apply(w,local(w,{p:p+7,text:'湖泊与口渴'}));hours(w,3)
 assert.equal(w.people[0].water,84);assert.equal(cell(w,p+7),2)
 const s=fresh('story',753,20,readFileSync('core/valley.txt','utf8'))
 const branch=structuredClone(s)
 hours(s,80)
 assert(s.pending.some(e=>e.t===39&&e.msg.includes('相聚')))
 hours(branch,20)
 apply(branch,{op:'place',kind:'lake',p})
 hours(branch,60);assert.equal(branch.t,80)
 assert(!branch.pending.some(e=>e.msg.includes('相聚')))
})
test('non-preset device, material cost, work, measured capacity, delivery and isolated knowledge',()=>{
 const w=fresh('empty')
 const a=add(w,'human',p),b=add(w,'human',p+1)
 a.wood=2;a.memory=[{p:p-1,k:'water',t:0}];w.tiles[p-1]=2;b.water=10
 const proposal={name:'桦皮筒',idea:'桦皮卷成筒帮同伴带水',material:'water',wood:2,stone:0,hours:2,uses:4,
 law:'x=>x.material==="water"?23:0',
 code:'x=>x.charge?{act:"分享",give:60,aid:x.neighbors[0]?.id}:{act:"舀水",draw:50}'}
 submit(w,a,proposal)
 const act=()=>work(w,researchPlan(w,a,[b],{a}))
 act();assert(!a.device);act();assert.equal(a.wood,0)
 act();assert.equal(a.device.charge,23);act();assert.equal(b.water,33)
 assert.equal(a.device.charge,0);assert(!b.learned)
})
test('database snapshots, exact replay in same hour, restart and fork without charging',async t=>{
 const file=join(mkdtempSync(join(tmpdir(),'genesis-sql-')),'test.sqlite')
 const calls=[]
 const g=new Game(file,x=>calls.push(x))
 t.after(()=>g.worker.terminate())
 await g.init()
 const base=g.id
 await g.command(meteor)
 const f=calls.find(m=>m.state?.sites.length).state.fid
 await g.command({op:'place',kind:'home',p})
 const past=await g.db('replay',{fid:f})
 assert.equal(past.changes[p],46);assert.equal(past.t,0)
 const current=await g.db('load')
 assert.equal(current.build[p].kind,'home')
 const list=await g.db('list')
 await g.command({op:'restore',id:list.saves.at(-1).id})
 assert.notEqual(g.id,base);assert.equal(g.w.build[p].kind,'store')
 assert.equal(g.budget.entries.length,0)
})
test('mock paid flow: proposal, trial, commit and budget ledger',async t=>{
 const msgs=[]
 const g=new Game(':memory:',v=>msgs.push(v))
 t.after(()=>g.worker.terminate());await g.init()
 g.cfg={key:'test-only',model:'deepseek-flash'}
 await g.command({op:'budget',total:2,reserve:1,cap:0})
 t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({usage:{prompt_tokens:120,completion_tokens:75},choices:[{message:{content:JSON.stringify({name:'风化',duration:1,code:'x=>({destroy:[x.p],place:[{p:x.p,kind:"rock"}]})'})}}]})}))
 await g.generate({op:'ai',radius:2,p,text:'变成石头',protect:true})
 assert.deepEqual(msgs.filter(x=>x.error),[]);assert.equal(g.w.items[p],'rock')
 assert.equal(g.budget.entries.length,1);assert.equal(g.status().budget.tokens,195)
})
