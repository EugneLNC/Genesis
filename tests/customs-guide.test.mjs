import assert from 'node:assert/strict'
import test from 'node:test'
import {Game} from '../core/game.mjs'
import {initialBudget} from '../core/ai.mjs'
import {riverPage} from '../core/river-view.mjs'
import {customs} from './river-guide-customs.mjs'

test('阿棠两次出车与草原择匠六路展本逐帧回读，开市前不泄露远仓，回款前不记收入',async()=>{
 const errors=[],guide={},chapters=[],check=[]
 const g=new Game(':memory:',m=>{if(m.error)errors.push(m.error)})
 g.synchronous=true;g.cfg={};g.budget=initialBudget();g.methods=[]
 try{
  await g.db('init')
  await customs({g,guide,check,add:(title,summary,world,data)=>chapters.push({title,summary,world,...data})})
  const q=guide.customs
  assert.equal(chapters[0].world,q.worlds.full)
  assert.equal(chapters[0].page,'转口')
  assert.equal(new Set(check.map(x=>x.world)).size,6)
  assert.equal(check.reduce((n,x)=>n+x.frames,0),54)
  assert.equal(guide.elsewhere.length,5)
  const at=async(key,t,id=q.worlds[key])=>{
    const {fid}=await g.db('time',{id,t})
    const w=await g.db('at',{id,fid})
    assert.equal(w.t,t)
    return riverPage(w,{page:'营造',p:q.mid}).markets.customs
  }
  const b=(x,id=2)=>x.places.find(v=>v.g===id)
  // No news can reach the intermediary before the carrier makes it home.
  assert.deepEqual(b(await at('thin',51)),b(await at('full',51)))
  const early=await at('full',74)
  assert.equal(early.stats.returns,0)
  const later=await at('full',80)
  assert.equal(later.stats.returns,1)
  assert.equal(later.stats.turns,1)
  assert.equal(b(later).runs[0].sell.n,2)
  assert.equal(b(await at('thin',60)).runs[0].profit,-.24)
  const v=b(await at('learn',503),1)
  assert.equal(v.clause.act,'缓接')
  assert.equal(v.changes[0].old,v.changes[1].code)
  assert.equal(v.changes[0].changed,1)
  assert.deepEqual(v.changes[0].evidence,[5,9])
  assert(!errors.length)
  assert(!g.budget.entries.length)
 }finally{await g.worker.terminate()}
})
