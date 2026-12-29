import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {fresh,apply,step,center} from '../core/sim.mjs'
import {magnetic} from '../core/lab.mjs'
import {chronicle} from '../core/history.mjs'
import {compare} from '../core/compare.mjs'
import {balance} from '../core/ai.mjs'

const proposal={name:'先找水',summary:'看见水源后提前饮水',method:'记录体力最低点与补给距离',code:'x=>({action:x.choices.饮水!=null?"饮水":"默认"})'}
test('strategy comparison uses two isolated copies of the same life',()=>{
 const w=fresh(),old=structuredClone(w)
 const v=compare(w,1,proposal,'test')
 assert.deepEqual(w,old)
 assert.deepEqual(v.before.route[0],v.after.route[0])
 assert.equal(v.before.hours,48)
 assert.equal(v.after.name,'先找水')
})
test('model-generated version has trails and can be referenced from another world without copying memories',async t=>{
 const replies=[],g=new Game(':memory:',m=>replies.push(m))
 t.after(()=>g.worker.terminate());await g.init()
 g.cfg={key:'fake',model:'deepseek-flash'}
 t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(proposal)}}]})}))
 await g.command({op:'budget',total:1,reserve:.5,cap:2})
 await g.generate({op:'improve',id:1})
 assert.deepEqual(replies.filter(m=>m.error),[])
 assert(g.methods[0].comparison.after.route.length>1)
 await g.command({op:'new',mode:'origin'})
 await g.command({op:'method',version:'V1'})
 assert.equal(g.w.research,'V1')
 assert.equal(g.w.people[0].memory.length,0)
 assert.equal(g.w.people[0].policy,null)
})
test('while model is away the world advances but the experiment does not preempt the new law',()=>{
 const w=fresh()
 apply(w,{op:'meteor',p:center,radius:2,protect:true})
 for(let i=0;i<12;i++)step(w,true)
 assert.equal(w.sites[0].stage,1);assert(!w.law)
 w.candidate={...magnetic,name:'新假说'}
 step(w)
 assert.equal(w.law.name,'新假说')
})
test('story evidence is scoped to those present, and replay is read only',async t=>{
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate());await g.init();g.cfg.key=''
 await g.command({op:'meteor',p:center,radius:2,protect:true})
 for(let i=0;i<16;i++)await g.tick()
 const list=await g.db('notes')
 const article=chronicle(list)
 assert.match(article.text,/陨石/);assert.match(article.text,/指向针/)
 const a=await g.db('notes',{person:1}),remote=await g.db('notes',{person:12})
 assert(a.some(e=>e.type==='witness'));assert(!remote.some(e=>e.type==='witness'))
 const replay=await g.db('replay',{fid:article.refs[0]})
 assert.equal(replay.t,0);assert.equal(g.w.t,16)
 assert.equal(balance(g.budget).used,0)
})
test('reserve protects player, long output is not token capped',async t=>{
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate());await g.init()
 await g.command({op:'budget',total:1,reserve:1,cap:20})
 g.cfg={key:'fake',model:'deepseek-flash'}
 t.mock.method(globalThis,'fetch',async(url,opt)=>{
  assert(!Object.hasOwn(JSON.parse(opt.body),'max_tokens'))
  return {ok:true,json:async()=>({choices:[{message:{content:'{"text":"河谷初记"}'}}]})}
 })
 await g.generate({op:'chapter'},true)
 assert.equal(g.budget.entries.length,0)
 await g.generate({op:'chapter'})
 assert.equal(g.budget.entries.length,1)
})
