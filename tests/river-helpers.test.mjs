import test from 'node:test'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {openWorld} from '../core/rivers.mjs'
import {step,frame} from '../core/sim.mjs'
import {allowHelpers,lanes,helpersReport,stopHelpers} from '../core/agency-helpers.mjs'
import {anticipate,think} from '../core/agency-vm.mjs'
import {prepareRoster} from '../core/roster.mjs'
import {scene,installed} from './dawn-samples.mjs'

async function setup(t){
 allowHelpers()
 t.after(stopHelpers)
 lanes(20)
 if(!helpersReport().workers){t.skip('此设备可用资源适合单线程');return false}
 for(let i=0;i<150&&lanes(20)<2;i++)await delay(30)
 assert.equal(lanes(20),2)
 return true
}
test('预先算出的选择只用一次，输入改变或程序不同就重算，主线程的输入检查始终生效',async t=>{
 if(!await setup(t))return
 const p='x=>({r:x.t,next:x.row.map(x=>x+1)})',a={t:3,row:[7,8]}
 const ticket=anticipate(p,a)
 assert.ok(ticket)
 const x=think(p,a,{ticket})
 x.next.push(4)
 assert.deepEqual(think(p,a,{ticket}),{r:3,next:[8,9]})
 const changed=anticipate(p,a)
 a.row[1]=11
 assert.deepEqual(think(p,a,{ticket:changed}),{r:3,next:[8,12]})
 const q=anticipate(p,a)
 assert.ok(q)
 assert.equal(think('x=>x.row[1]',a,{ticket:q}),11)
 let observed=0
 const getter={get side(){observed++;return 2}}
 assert.equal(anticipate(p,getter),undefined)
 assert.throws(()=>think(p,getter,{ticket:changed}))
 assert.equal(observed,0)
})
test('新旧协议，助手开启前后每一小时的内部世界、公开地图和讨论逐项一致',async t=>{
 // Retain only the immediate pair in memory. Use ordered object comparison,
 // as v8.serialize representation bytes depend on object allocation history.
 const worlds=[openWorld({agency:true,purpose:true,offline:true,n:23,seed:750}),
  ...(installed?[scene('bankroad',176),scene('delta',120)]:[])]
 if(!await setup(t))return
 const start=helpersReport().used
 for(const root of worlds){
  const a=prepareRoster(structuredClone(root)),b=prepareRoster(structuredClone(root))
  for(let t=0;t<24;t++){
   allowHelpers(0)
   a.pending=[]
   step(a)
   allowHelpers(2)
   b.pending=[]
   step(b)
   assert.ok(isDeepStrictEqual(a,b),'世界字段在第 '+a.t+' 小时不一致')
   assert.ok(JSON.stringify(frame(a))===JSON.stringify(frame(b)),'公开帧在第 '+a.t+' 小时不一致')
  }
 }
 assert.ok(helpersReport().used>start)
 assert.equal(helpersReport().errors,0)
})
