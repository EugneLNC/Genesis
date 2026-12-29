import test from 'node:test'
import assert from 'node:assert/strict'
import {scene,installed} from './dawn-samples.mjs'
import {openWorld} from '../core/rivers.mjs'
import {glassFrame,affected,crust,rainDiary} from '../core/glass.mjs'
import {previewOmen} from '../core/omens.mjs'
import {apply,step} from '../core/sim.mjs'
import {touchAlmanac} from '../core/almanac.mjs'
import {Game} from '../core/game.mjs'
const rain=(p=31350,radius=10)=>({op:'omen',kind:'glass',p,radius})
const work=()=>({resistance:.5,work:{sign:'硬壳'}})
const next=w=>{w.pending=[];step(w)}
function fresh(){return openWorld({offline:true,agency:true,play:'sandbox'})}

test('glass rain does not teach a recipe, change a life, replace terrain or consume time on preview',()=>{
 const w=fresh()
 const before=structuredClone(w)
 assert.ok(previewOmen(w,rain()).text.includes('七天'))
 assert.deepEqual(structuredClone(w),before)
 apply(w,rain())
 touchAlmanac(w)
 assert.equal(w.t,before.t)
 for(const key of ['people','tiles','items','build','used','rng'])assert.deepEqual(structuredClone(w[key]),before[key])
 assert.deepEqual(structuredClone(w.river.agency),before.river.agency)
 const p=rain().p
 assert.equal(glassFrame(w).n,0)
 assert.equal(affected(w,p+10).id,1)
 assert.equal(affected(w,p+11),undefined)
 assert.equal(crust(w,p+11,2,work()).resistance,.5)
 assert.notEqual(crust(w,p,2,work()).resistance,.5)
 assert.equal(crust(w,p,2,work()).work.sign,'琉璃·硬壳')
 assert.equal(rainDiary(w).lessons.length,0)
 assert.throws(()=>apply(openWorld({offline:true},72),rain()),/自主学习/)
})

test('newer crystals take precedence without stacking, weather expires and does not wrap around map edges',()=>{
 const w=fresh()
 const p=128*256
 apply(w,rain(p,5))
 assert.equal(affected(w,p-1),undefined)
 const quick=crust(w,p,2,work()).resistance
 apply(w,rain(p+1,2))
 assert.equal(affected(w,p).id,2)
 assert.equal(affected(w,p+4).id,1)
 assert.equal(crust(w,p,2,work()).resistance,quick)
 apply(w,rain(p,5))
 assert.equal(w.river.glaze.zones.length,1)
 assert.equal(glassFrame(w).id,3)
 w.t+=168
 assert.equal(affected(w,p).id,3)
 w.t++
 assert.equal(affected(w,p),undefined)
 assert.equal(crust(w,p,2,work()).resistance,.5)
})

test('watching is interruptible and a stale command cannot start time or change worlds',async()=>{
 const game=new Game(':memory:',()=>{})
 try{
  game.synchronous=true
  await game.init(fresh());game.cfg.key=''
  const call=(op,more={})=>game.command({op,...more})
  await assert.rejects(call('dawnGlass'),/离线演示/)
  await call('omen',rain())
  await assert.rejects(call('watchRain',{zone:2,hours:24}),/晶层/)
  await assert.rejects(call('watchRain',{zone:1,hours:999}))
  assert.ok(game.paused)
  await call('watchRain',{zone:1,hours:48})
  assert.equal(game.stopAt,game.w.t+48)
  assert.equal(game.speed,3)
  await call('pause')
  assert.equal(game.stopAt,0)
  assert.equal(game.speed,1)
  assert.ok(!game.rainWatch)
  await call('watchRain',{zone:1,hours:24})
  await call('step')
  assert.ok(game.paused&&!game.rainWatch&&!game.stopAt)
 }finally{await game.worker.terminate()}
})

test('playable rainfall, daily receipts, material replay and follow-up story agree in two landscapes',{skip:!installed},()=>{
 for(const [key,stats]of [['delta',[80,68,76,76,22,5]],['ridge',[36,73,79,80,10,2]]]){
  const w=scene(key)
  apply(w,rain())
  touchAlmanac(w)
  let noticed=false
  for(let i=0;i<168;i++){
   next(w)
   const turn=w.river.glaze.zones[0].turn
   if(turn?.t===w.t){
    const found=w.river.almanac.chapters.find(x=>x.t===w.t&&x.from===336&&x.kind==='神迹')
    assert.equal(found.pair.quality,turn.quality)
    assert.equal(found.origin,rain().p)
    noticed=true
   }
  }
  assert.ok(noticed)
  const d=rainDiary(w)
  const {n,start,solo,q,better,worse}=d.stats
  assert.deepEqual([n,start,solo,q,better,worse],stats)
  assert.equal(d.fields.reduce((n,e)=>n+e.n,0),n)
  assert.equal(d.days.reduce((n,e)=>n+e[1],0),n)
  assert.ok(d.lessons.length>0)
  if(key==='delta'){
   const x=d.lessons.find(u=>u.t===378)
   assert.deepEqual([x.name,x.last.quality,x.prior,x.quality,x.expected,x.qty],['阿禾',38,38,81,1,3])
  }
  assert.ok(w.river.almanac.chapters.some(x=>x.t===504&&x.title==='薄晶消融'))
  next(w)
  assert.equal(rainDiary(w).stats.n,n)
 }
})
