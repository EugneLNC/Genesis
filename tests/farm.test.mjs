import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,apply,local,step,frame,center as p} from '../core/sim.mjs'
import {plot,cycle,settleFarm,farmView} from '../core/farm.mjs'
import {Game} from '../core/game.mjs'
const hours=(w,n)=>{for(let i=0;i<n;i++)step(w)}
test('starter subsistence and grain delivery work without player input',()=>{
 const w=fresh()
 const f=farmView(w)
 assert.equal(f.fields.length,8)
 assert.equal(f.pens.length,2)
 hours(w,168)
 for(const k of ['harvest','eggs','milk','births','feed','stored'])assert(w.farmStats[k]>0,k)
 assert(w.pending.some(e=>e.type==='delivery'))
 assert(w.pending.some(e=>e.type==='flock'))
 assert(w.pending.some(e=>e.msg.includes('播下')))
 assert(w.pending.some(e=>e.msg.includes('给羊圈')||e.msg.includes('给鸡舍')))
})
test('a new settlement can build fields and domesticate animals only after gathering resources',()=>{
 const w=fresh('tribe')
 assert.equal(farmView(w).fields.length,0)
 hours(w,340)
 assert(farmView(w).fields.length>0)
 assert(farmView(w).pens.length>0)
 const basic=fresh('origin');hours(basic,60)
 assert.deepEqual(basic.build,{})
})
test('winter suspends crop growth, exhaustion matters, and a flooded pen disappears',()=>{
 const w=fresh('empty')
 assert.throws(()=>local(w,{op:'local',p,text:'开垦麦田'}),/自己耕种/)
 plot(w,p,'wheat')
 const a={id:1,name:'甲',p,bag:1,stories:[]}
 settleFarm(w,a,p,'播种')
 assert.equal(a.bag,0)
 const q=p+3;plot(w,q,'hen')
 const pen=w.build[q];pen.grass=0;pen.feed=0;w.t=504
 hours(w,48)
 assert.equal(w.build[p].growth,0)
 assert.equal(pen.flock.length,2)
 assert.equal(w.farmStats.lost,1)
 apply(w,{op:'place',kind:'lake',p:q+1})
 assert.equal(farmView(w).pens.length,0)
 assert(!Object.values(w.build).some(b=>b.kind==='yard'))
})
test('seed, water and harvest conserve resources under simultaneous work',()=>{
 const w=fresh('empty')
 plot(w,p,'bean');w.tiles[p-1]=2
 const a={id:1,p,name:'田',bag:1,stories:[]}
 settleFarm(w,a,p,'播种')
 w.build[p].moisture=0
 for(let i=0;i<32;i++)cycle(w)
 assert.equal(w.build[p].stock,3)
 settleFarm(w,a,p,'收割')
 settleFarm(w,{...a,bag:0},p,'收割')
 assert.equal(w.farmStats.harvest,3)
 assert.equal(a.bag,3)
 assert(!w.build[p].seeded)
})
test('AI instructions respect a 3x3 grazing footprint, buildings and the scope',()=>{
 const w=fresh('empty')
 const rule={op:'rule',p,scope:{kind:'zone',p,r:1},rule:{name:'家畜',duration:1,code:'x=>({place:[{p:x.p,kind:"sheep"}]})'}}
 assert.throws(()=>apply(w,rule))
 assert.deepEqual(w.build,{})
 rule.scope.r=2;apply(w,rule)
 assert.equal(farmView(w).pens[0][2],3)
 assert.throws(()=>plot(w,p+1,'bean'))
 apply(w,{op:'meteor',p,radius:0,protect:true})
 assert.deepEqual(w.build,{})
})
test('pasture, crops and herd size survive readback, replay and rollback',async t=>{
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate());await g.init();g.cfg.key=''
 await g.command({op:'save'})
 const start=frame(g.w).farm
 const snap=(await g.db('list')).saves[0].id
 await g.command({op:'place',kind:'clear',p:start.pens[0][0]})
 const live=await g.db('load')
 assert.equal(frame(live).farm.pens.length,1)
 const e=(await g.db('notes')).find(e=>e.type==='farm')
 assert.equal((await g.db('replay',{fid:e.fid})).farm.pens.length,2)
 await g.command({op:'restore',id:snap})
 assert.deepEqual(frame(g.w).farm,start)
})
