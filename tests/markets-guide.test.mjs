import assert from 'node:assert/strict'
import test from 'node:test'
import {Game} from '../core/game.mjs'
import {initialBudget} from '../core/ai.mjs'
import {riverPage} from '../core/river-view.mjs'
import {caravans} from './river-guide-caravans.mjs'

test('阿栗换石的四个分支逐帧回读，观察窗口分别认出成交、归仓和无货',async()=>{
 const errors=[],guide={},chapters=[],check=[]
 // Do not initialize user configuration. The scenario needs only the local
 // commit path and an in-memory SQLite worker with a zero allocation.
 const g=new Game(':memory:',m=>{if(m.error)errors.push(m.error)})
 g.synchronous=true;g.cfg={};g.budget=initialBudget();g.methods=[]
 try{
  await g.db('init')
  await caravans({g,guide,check,add:(title,summary,world,data)=>chapters.push({title,summary,world,...data})})
  const q=guide.caravans
  assert.equal(chapters[0].world,q.worlds.rich_learn)
  assert.equal(chapters[0].page,'行商')
  assert.equal(new Set(check.map(x=>x.world)).size,4)
  assert.equal(check.reduce((n,x)=>n+x.frames,0),36)
  for(const [key,id] of Object.entries(q.worlds)){
   const markets=async t=>{
    const {fid}=await g.db('time',{id,t})
    const w=await g.db('at',{id,fid})
    assert.equal(w.t,t)
    return riverPage(w,{page:'营造',p:q.home}).markets
   }
   const at81=await markets(81),at106=await markets(106)
   if(key==='rich_learn'){
    assert.equal(at81.active[0].cargo.stone,2)
    assert.equal(at81.places[0].received.stone,0)
   }
   assert.equal(at106.places[0].received.stone,key==='rich_learn'?2:key==='rich_old'?3:0)
  }
  assert(!errors.length)
  assert(!g.budget.entries.length)
 }finally{await g.worker.terminate()}
})
