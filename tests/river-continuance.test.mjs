import assert from 'node:assert/strict'
import {test} from 'node:test'
import {openWorld} from '../core/rivers.mjs'
import {record,settleVictory,scoreboard} from '../core/ages.mjs'

function light(w,id){
 for(let i=0;i<w.river.age.rules.devout;i++)record(w,id,'传统',i)
}
test('一个时代保留同刻和后来达成的路线，不能重复计奖或改写当时的守护选择',()=>{
 const w=openWorld({play:'guardian',offline:true})
 const r=w.river
 r.schema=24;w.t=71
 light(w,1);light(w,2)
 settleVictory(w)
 const win=structuredClone(r.age.winner)
 assert.equal(r.age.crossings.length,2)
 assert.equal(r.age.crossings.filter(x=>x.first).length,1)
 r.guard=3;w.t++
 for(const k of ['据点','补给'])for(const i of [1,2])record(w,3,k,i)
 for(let i=0;i<4;i++)record(w,1,'事迹',i,1,{},true)
 settleVictory(w);settleVictory(w)
 const v=scoreboard(w)
 assert.deepEqual(v.winner,win)
 assert.equal(v.crossings.length,3)
 assert.equal(v.crossings[2].via,'军事')
 assert.equal(v.crossings[2].t,72)
 assert.equal(v.crossings[2].guard,3)
 assert.equal(v.crossings[2].proof.length,4)
 assert.equal(v.godCrossings.length,1)
 assert.equal(v.immortal.player,true)
 assert.equal(w.events.filter(x=>x.kind==='victory'||x.type==='victory').length,2)
})
test('旧版本不补造历史，沙盒没有竞逐',()=>{
 for(const play of ['league','sandbox']){
  const w=openWorld({play,offline:true},play==='sandbox'?24:23)
  light(w,1);settleVictory(w)
  assert.equal(w.river.age.crossings,undefined)
  assert.equal(!!w.river.age.winner,play==='league')
 }
})
