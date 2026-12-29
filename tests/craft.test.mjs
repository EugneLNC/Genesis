import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,step,center} from '../core/sim.mjs'
import {Game} from '../core/game.mjs'
import {add,revive,death,tick} from '../core/world.mjs'
import {startCraft,craftPlan,make,produce,closeCraft,force,craftsmanship} from '../core/craft.mjs'
import {submit} from '../core/invention.mjs'

const advance=(w,t)=>{while(w.t<t)step(w)}
const idle=a=>({a,action:'探索',target:a.p,e:{}})
const events=(w,k)=>w.pending.filter(e=>e.detail?.kind===k)
const design={name:'偏心剥皮楔',idea:'让短柄偏转，沿树皮发力',long:false,wedge:true,stone:1,
 stroke:'({target,limit})=>target==="tree"?limit:1'}
function lab(){
 const w=fresh('empty',755)
 startCraft(w)
 for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
  const p=center+i+j*256
  w.tiles[p]=4;w.items[p]=''
 }
 const a=add(w,'human',center)
 a.memory=[{p:center+1,k:'tree',t:0},{p:center-1,k:'rock',t:0}]
 w.items[center+1]='tree';w.items[center-1]='rock'
 w.tribes={1:{id:1,name:'北谷'}}
 a.tribe=1
 return {w,a}
}
test('autonomous observation: labor, failed joint, cooperation, wear, oral teaching, retry and two local eras',()=>{
 const w=fresh('craft',755)
 assert(!w.script&&w.offline&&!w.crafts.serial)
 assert(w.people.every(a=>!a.axe&&!a.tool&&!a.stone&&!a.wood))
 advance(w,55)
 assert.equal(w.crafts.first['invent:2'],52)
 assert(!events(w,'era').length)
 assert(events(w,'invent').some(e=>e.detail.helper))
 assert(events(w,'break').some(e=>events(w,'remake').some(f=>f.id===e.id&&f.t>e.t)))
 advance(w,360)
 const changes=events(w,'era').filter(e=>e.tribe===1)
 assert.deepEqual(changes.map(e=>[e.t,e.detail.grade]),[[108,1],[360,2]])
 const h=changes.at(-1).detail.heir
 assert.equal(h.generation,2)
 assert.equal(h.t,346)
 assert.equal(events(w,'fail').filter(e=>e.id===h.id&&e.detail.design===h.design).length,2)
 assert(craftsmanship(w,h.design).lines.includes('阿木 → 阿溪 → 阿阳'))
 for(const e of changes)for(const {all:r} of e.detail.cycles){
  assert(r.work>=4&&r.workers>=3)
  assert(r.users[e.detail.grade]>r.workers/2&&r.units[e.detail.grade]>r.work/2)
 }
 assert(events(w,'era').some(e=>e.tribe!==1&&e.t<360&&e.detail.grade===2))
})
test('isolated sandbox design spends stock and time, refuses fabricated power and produces no name bonus',()=>{
 const {w,a}=lab()
 assert.throws(()=>submit(w,a,{...design,stroke:'()=>99'}),/承载/)
 submit(w,a,design)
 assert(!a.tool)
 make(w,a,{})
 assert.equal(a.hand.job.hours,0)
 a.wood=1;a.stone=1
 make(w,a,{});make(w,a,{})
 assert(!a.tool)
 make(w,a,{})
 assert.equal(a.wood+a.stone,0)
 assert(a.tool)
 const d=w.crafts.patterns[0]
 assert.equal(force(d,'rock'),1)
 assert.equal(force({...d,name:'木棍'},'tree'),4)
 for(const off of [true,false]){
  const copy=structuredClone(w)
  copy.noToolEffect=off
  for(let n=0;n<4&&!copy.used[center+1];n++)tick(copy,(_,b)=>({...idle(b),action:'采木',target:center+1,policyChoice:true}))
  assert.equal(copy.t,off?4:1)
  assert.equal(copy.people[0].wood,2)
  assert.equal(copy.crafts.totals[2].work,off?0:1)
 }
})
test('no ore permits wooden industry and independent designs, without a shared technology unlock',()=>{
 const {w,a}=lab()
 const b=add(w,'human',center+8)
 w.items[center-1]=''
 for(let i=0;i<6;i++)w.items[center+i*256]='tree'
 for(let i=0;i<6;i++)w.items[center+8+i*256]='tree'
 advance(w,18)
 assert(a.hand.known.length&&b.hand.known.length)
 assert.notEqual(a.hand.known[0],b.hand.known[0])
 assert(w.crafts.patterns.every(d=>!d.stone))
})
test('loss leaves a relic, a local apprentice has to reconstruct it and use it independently',()=>{
 const {w,a}=lab()
 a.wood=a.stone=1
 submit(w,a,design)
 for(let i=0;i<3;i++)make(w,a,{})
 const pupil=add(w,'human',center+1,[a])
 pupil.age=45;pupil.tribe=1
 w.t=1;closeCraft(w)
 death(w,a,'衰老',{});closeCraft(w)
 const group=w.crafts.groups[1]
 assert(group.lost[2]&&w.crafts.relics.length&&!group.holders[2].length)
 assert(!pupil.hand?.known.length)
 pupil.wood=pupil.stone=4
 for(let i=0;i<20&&!pupil.tool;i++){
  w.t++
  const z=craftPlan(w,pupil,idle(pupil),[])
  if(z.crafting)make(w,pupil,z)
  closeCraft(w)
 }
 assert(pupil.tool&&events(w,'relic').length&&events(w,'return').length)
 assert(!group.heirs[2])
 produce(w,pupil,'tree',2)
 assert.equal(group.heirs[2].id,pupil.id)
 assert.equal(group.era,0)
 assert(revive(w,a,{hp:100,memory:'none',times:1,cost:0,p:'here'},'test'))
 assert(!a.hand&&!a.tool)
})
test('material interruption, a revived maker, or insufficient production cannot advance the clock of civilization',()=>{
 const {w,a}=lab()
 a.wood=a.stone=1
 submit(w,a,design)
 for(let i=0;i<3;i++)make(w,a,{})
 w.t=1;closeCraft(w)
 const group=w.crafts.groups[1]
 death(w,a,'衰老',{});closeCraft(w)
 assert(revive(w,a,{hp:100,memory:'all',times:1,cost:0,p:'here'},'r'))
 w.items[center-1]='';a.memory=[];a.stone=0
 for(let i=1;i<=2;i++){
  w.t=i*36
  group.now.all={units:[0,0,6],people:{1:[0,0,2],2:[0,0,2],3:[0,0,2]}}
  closeCraft(w)
 }
 assert.equal(group.era,0)
 assert(group.holders[2].includes(a.id)&&!group.lost[2])
 assert(!group.heirs[2])
 group.era=2
 w.t=108;closeCraft(w)
 assert(!group.past[1].all.enough&&group.era===2)
})
test('craft timeline reads the archived maker at the correct hour and survives a fork',async t=>{
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate())
 await g.init();g.cfg.key=''
 await g.command({op:'new',mode:'craft',seed:755,livingHistory:false})
 for(let i=0;i<108;i++)await g.tick()
 const entry=(await g.db('craft')).find(e=>e.type==='era')
 const d=entry.detail.design
 assert((await g.db('craft',{design:d})).some(e=>e.detail.kind==='invent'))
 const snap=await g.db('at',{fid:entry.fid})
 assert.equal(snap.crafts.groups[1].era,1)
 for(let i=108;i<359;i++)await g.tick()
 assert(!g.paused)
 await g.tick()
 assert(g.paused&&g.w.observed&&g.w.crafts.groups[1].era===2)
 const id=g.id
 await g.command({op:'fork',fid:entry.fid})
 assert.notEqual(id,g.id)
 assert.deepEqual(g.w.crafts,snap.crafts)
})

test('a teacher can only pass a lead on, not a free tool or proven mastery',()=>{
 const {w,a}=lab()
 a.wood=a.stone=1
 submit(w,a,design)
 for(let t=0;t<3;t++)make(w,a,{})
 const pupil=add(w,'human',center+2,[a])
 pupil.age=12
 produce(w,a,'tree',2)
 craftPlan(w,pupil,idle(pupil),[a])
 assert.equal(pupil.hand.lesson.teacher,a.id)
 assert.equal(pupil.hand.lesson.watch,false)
 pupil.p=center+1
 craftPlan(w,pupil,idle(pupil),[a])
 assert.equal(pupil.hand.lesson.watch,true)
 assert.equal(pupil.hand.known.length,0)
 assert(!pupil.tool&&!pupil.hand.used)
})

test('a remembered stone design is put aside if its material disappears, with knowledge intact',()=>{
 const {w,a}=lab()
 a.wood=4;a.stone=1
 submit(w,a,design)
 for(let t=0;t<3;t++)make(w,a,{})
 const id=a.tool.id
 for(let i=0;i<8;i++)produce(w,a,'tree',2)
 assert(!a.tool)
 const z=craftPlan(w,a,idle(a),[])
 assert.equal(z.action,'采石')
 a.memory=[];w.items[center-1]=''
 for(let t=0;t<9;t++)craftPlan(w,a,idle(a),[])
 assert(!a.hand.job&&!a.tool&&a.hand.known.includes(id))
 assert.equal(events(w,'shortage').length,1)
 a.stone=1
 for(let t=0;t<3;t++)make(w,a,craftPlan(w,a,idle(a),[]))
 assert.equal(a.tool.id,id)
})

test('two sustained periods of earlier technology can reverse an age and later evidence can restore it',()=>{
 const {w,a}=lab()
 a.wood=a.stone=1
 submit(w,a,design)
 for(let t=0;t<3;t++)make(w,a,{})
 w.t=1;closeCraft(w)
 const b=w.crafts.groups[1]
 b.era=2
 function period(i){
  const values=[0,0,0];values[i]=2
  b.now.all={people:{1:values,2:values,3:values},units:values.map(n=>3*n)}
  w.t=(Math.floor(w.t/36)+1)*36
  closeCraft(w)
 }
 period(0);assert.equal(b.era,2)
 period(0);assert.equal(b.era,0)
 b.heirs[2]={id:1,design:1}
 period(2);assert.equal(b.era,0)
 period(2);assert.equal(b.era,2)
 assert.deepEqual(events(w,'era').map(e=>e.detail.grade),[0,2])
})
