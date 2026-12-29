import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {startCrop,closeCrop} from '../core/landcare.mjs'
import {fieldJob,sower,compileSowing,sowingChanges,shouldWater,fieldPrompt,teachWater} from '../core/fieldwork.mjs'
import {studyTask,studyOptions,settleStudy} from '../core/reflection.mjs'
import {riverPage} from '../core/river-view.mjs'
import {discern} from '../core/divinity.mjs'
import {terrain,withdrawToCover} from '../core/atlas.mjs'
import {settleFarm} from '../core/farm.mjs'
import {violence} from '../core/social.mjs'
import {plan} from '../core/world.mjs'
const world=()=>openWorld({seed:753,play:'guardian',offline:true})
const run=(w,n)=>{for(let i=0;i<n;i++){step(w);w.pending=[]}}
test('农夫凭自己收过的田提早打水，邻居须见面且实践后才能交流',()=>{
 const w=world(),a=w.people[0],b=w.people[1],p=30000,q=p+1
 w.tiles[p]=4;w.tiles[q]=4;w.river.soil[p]=10;w.river.soil[q]=4
 const plot=w.build[p]={kind:'field',moisture:30,growth:0,stock:0,mulch:0}
 w.t=101
 startCrop(w,a,p,plot)
 plot.growing.thirst=50
 w.t+=102
 plot.last={t:w.t,crop:'wheat',span:102,n:3,stress:0}
 closeCrop(w,a,p,plot)
 assert.equal(a.tillage.lastDrought.hours,50)
 assert.equal(shouldWater(w,a,plot,p),true)
 assert.equal(shouldWater(w,a,plot,q),false)
 assert.equal(shouldWater(w,b,plot,p),false)
 teachWater(w,b,a)
 assert.equal(b.tillage,undefined)
 a.p=p;a.jug=true;plot.seeded=true
 settleFarm(w,a,p,'浇灌')
 assert.equal(plot.moisture,100)
 assert.equal(a.tillage.watered,1)
 teachWater(w,b,a)
 assert.equal(b.tillage,undefined)
 b.p=p+1
 teachWater(w,b,a)
 assert.equal(b.tillage.lastDrought.by,a.id)
 assert.equal(b.tillage.v,0)
})
test('亲身受伤后才在同样安全的退路中优先寻找地形掩护',()=>{
 const w=world(),a=w.people[0],b=w.people[8],p=30000
 w.t=50;a.p=p;b.p=p+256
 for(const d of [-256,1,-1,0,256]){w.tiles[p+d]=4;w.river.soil[p+d]=4}
 w.tiles[p-1]=6
 Object.assign(a,{hp:58,food:90,water:85,avoidUntil:120,avoidId:b.id})
 assert.equal(plan(w,a,[b]).target,p-256)
 violence(w,b,a,[])
 assert.equal(a.shelterLesson.hurt.loss,15)
 const intent=plan(w,a,[b])
 assert.equal(intent.target,p-1)
 assert.equal(a.shelterLesson.uses,1)
 assert.match(intent.reason,/受了伤/)
 assert.equal(withdrawToCover(w,a,b,[p+256,p+1]),p+1)
})
test('真实歉收唤起田作复盘。跨天气的反例阻止误用，复议仅一次，只改本人',()=>{
 // This double-blind field trial predates the population's public works agenda.
 // Preserve its real dry spell and the same farmer in both retry branches.
 const w=world()
 w.river.schema=3
 run(w,462)
 const j=studyTask(w)
 assert.equal(j.id,22)
 assert.equal(j.role,'田作')
 const a=w.people[j.id-1]
 const note=JSON.parse(fieldPrompt(w,j)[1])
 assert.ok(note.recent.some(x=>x.dryHours>=42))
 assert.ok(!('people' in note||'seed' in note))
 const bad={name:'只看旱原',why:'只在旱原试种',code:'x=>x.dry&&!x.canal?1:0'}
 const rejected=settleStudy(w,j,bad)
 assert.equal(rejected.adopted,false)
 assert.ok(rejected.before.rate<rejected.after.rate)
 assert.ok(rejected.retest.before.short<rejected.retest.after.short)
 assert.equal(sower(w,a).id,0)
 assert.equal(fieldJob(w,a),undefined)
 run(w,24)
 const fresh=studyTask(w)
 assert.equal(fresh.role,'田作');assert.ok(fresh.retry)
 assert.ok(JSON.parse(fieldPrompt(w,fresh)[1]).lastTrial.errors.length)
 const copy=structuredClone(w)
 assert.equal(settleStudy(copy,fresh,bad).adopted,false)
 run(copy,24);assert.equal(fieldJob(copy,copy.people[j.id-1]),undefined)
 const proposal={...bad,alternatives:[{code:'x=>({})'},{name:'留意霜期',why:'看土壤和冬期',code:"x=>x.window&&(!x.dry||x.canal||x.mulch)?'bean':'local'"}]}
 const e=settleStudy(w,fresh,proposal)
 assert.ok(e.adopted,e.reason)
 const v=sower(w,a)
 assert.ok(v.id&&v.selected===2)
 assert.ok(sowingChanges(undefined,v).changed>0)
 assert.equal(sower(w,w.people[0]).id,0)
 assert.throws(()=>compileSowing('x=>999'))
 assert.throws(()=>fieldPrompt(w,fresh))
 const opts={id:a.id,page:'学法',version:v.id}
 const hidden=riverPage(w,opts)
 assert.equal(hidden.chosen,undefined);assert.equal(hidden.tillage,undefined)
 assert.ok(!JSON.stringify(hidden).includes(v.code))
 discern(w,a.id)
 assert.equal(riverPage(w,opts).chosen.id,v.id)
 assert.equal(riverPage(w,{...opts,id:1}).chosen,undefined)
 const p=30000
 w.tiles[p]=4;w.river.soil[p]=4
 const f=w.build[p]={kind:'field',moisture:70,stock:0,growth:0}
 let switched=false
 for(w.t=1126;w.t<=1143&&!switched;w.t++){
  f.stress=0;f.mulch=3;a.food=100
  startCrop(w,a,p,f)
  switched=f.growing.original==='wheat'&&f.crop==='bean'
 }
 assert.ok(switched)
 assert.equal(terrain(w,p),4)
})

for(const [schema,at,priority] of [[13,462,'营建'],[14,486,'炉法'],[15,486,'炉法']]){
test('规则 '+schema+' 在第 '+at+' 小时报告歉收，优先复盘更紧急的'+priority,()=>{
 const w=world()
 w.river.schema=schema
 run(w,at)
 const cases=studyOptions(w)
 const fields=cases.filter(x=>x.role==='田作')
 assert.ok(fields.length)
 const job=studyTask(w)
 assert.equal(job.role,priority)
 assert.ok(job.impact>fields[0].impact)
 assert.ok(JSON.parse(fieldPrompt(w,fields[0])[1]).recent.some(x=>x.t<=w.t||x.dryHours||x.cause))
})
}
