import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {balance} from '../core/ai.mjs'

const reply=(data,n)=>({ok:true,json:async()=>({usage:{prompt_tokens:n,completion_tokens:2*n},choices:[{finish_reason:'stop',message:{content:JSON.stringify(data)}}]})})
const ice={name:'夏末的霜',miracles:[{op:'climate',duration:12,temp:-33}]}
const wait={name:'停一下',code:'x=>({action:"默认"})',summary:'本能先行',method:'核查放手的后果'}
const prepare=async t=>{
 const sent=[],g=new Game(':memory:',m=>sent.push(m))
 t.after(()=>g.worker.terminate())
 g.cfg={key:'isolated',model:'deepseek-flash'}
 g.budget={entries:[],total:1,reserve:.5,cap:1}
 g.methods=[]
 await g.db('init')
 const w=openWorld({map:'valley',seed:752,n:6,offline:true})
 w.river.schema=64
 await g.commit(w,null,'',true)
 const ready=[Promise.withResolvers(),Promise.withResolvers()]
 const sentTo=[Promise.withResolvers(),Promise.withResolvers()]
 let i=0
 t.mock.method(globalThis,'fetch',async()=>{
  assert.ok(i<2)
  const job=i++
  sentTo[job].resolve()
  return ready[job].promise
 })
 const citizen=()=>g.generate({op:'improve',id:1,reason:'饥饿'},true)
 const player=()=>g.generate({op:'ai',text:'一场寒霜',all:true,p:w.people[0].p})
 return {g,ready,sent,sentTo,citizen,player}
}
for(const order of [0,1])test('后台保留提问位置、不能挤掉玩家，账单与回应顺序无关 '+order,async t=>{
 const {g,ready,sent,sentTo,citizen,player}=await prepare(t)
 const a=citizen()
 await sentTo[0].promise
 assert.ok(g.status().studying)
 const b=player()
 await sentTo[1].promise
 assert.ok(g.status().responding)
 assert.equal(g.budget.entries.length,2)
 await player()
 assert.match(sent.at(-1).error,/正在处理/)
 await g.enqueue(()=>g.tick(false))
 assert.equal(g.w.t,1)
 for(const k of [order,1-order]){
  ready[k].resolve(k?reply(ice,9):reply(wait,20))
  await (k?b:a)
  if(k===order){
   assert.equal(g.busy,true)
   assert.equal(!!g.thinking,!!k)
   assert.equal(!!g.status().responding,!k)
  }
 }
 assert.equal(g.busy,false)
 assert.equal(g.thinking,null)
 assert.equal(balance(g.budget).calls,1)
 assert.equal(g.budget.entries[0].amount,.00036)
 assert.equal(g.budget.entries[1].amount,.000162)
 assert.equal(g.methods[0].cost,.00036)
 assert.equal(g.methods[0].actor,g.w.people[0].name)
 assert.equal(g.w.powers.some(x=>x.temp===-33),true)
 if(order)assert.match(g.methods[0].rejected,/改变/)
 else assert.equal(g.methods[0].rejected,undefined)
 const restored=await g.db('init')
 assert.deepEqual(restored.budget.entries.map(m=>m.input),[20,9])
})
