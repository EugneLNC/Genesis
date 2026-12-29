import assert from 'node:assert/strict'
import test from 'node:test'
import {Game} from '../core/game.mjs'
import {initialBudget} from '../core/ai.mjs'
import {tides} from './river-guide-tides.mjs'
import {angler} from './river-guide-fishing.mjs'

test('收竿三例只清一次连败记忆，六个世界逐时核验；旧版阿鱼的手记仍可原样回看',async()=>{
 // Avoid Game.init and any provider configuration. This is the actual
 // storage worker and codec, with a transient, memory-only SQLite database.
 const errors=[],guide={chapters:[]},check=[]
 const g=new Game(':memory:',x=>{if(x.error)errors.push(x.error)})
 Object.assign(g,{cfg:{},budget:initialBudget(),methods:[],synchronous:true})
 const add=(title,summary,world,info)=>guide.chapters.push({title,summary,world,...info})
 try{
  await tides({g,guide,check,add})
  assert.equal(guide.elsewhere.length,5)
  assert.equal(guide.chapters[0].page,'收竿')
  const d=guide.tides.scenes
  assert.equal(check.length,3)
  assert.equal(d.grain.worlds.kept,guide.chapters[0].world)
  assert.equal(d.grain.views.kept[31].food-d.grain.views.clear[31].food,45)
  assert.equal(d.catch.views.clear[20].bag,1)
  assert.equal(d.wood.views.kept[126].fork,4)
  const ids=new Set([guide.chapters[0].world,...guide.elsewhere])
  assert.equal(ids.size,6)
  for(const s of Object.values(d))for(const [side,id] of Object.entries(s.worlds)){
   assert(ids.has(id))
   for(let t=s.start;t<=s.end;t++){
    const screen=await g.db('time',{id,t})
    const at=screen.people.find(z=>z[0]===s.id)
    assert.equal(at[1],s.views[side][t].p)
    assert.equal(at[5],s.views[side][t].act)
   }
  }
  await angler({g,guide,check,add})
  assert.equal(guide.chapters.at(-1).page,'渔火')
  assert.equal(guide.angler.scenes[56].views.kept[58].act,'捕到鱼')
  assert.equal(guide.angler.scenes[84].views.kept[85].act,'做鱼篓')
  assert.deepEqual(errors,[])
 }finally{await g.worker.terminate()}
})
