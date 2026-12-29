import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,step,frame} from '../core/sim.mjs'
import {openWorld} from '../core/rivers.mjs'
import {touchAlmanac} from '../core/almanac.mjs'
import {trialWish,commitWish} from '../core/wishes.mjs'
import {previewOmen} from '../core/omens.mjs'
import {flightView,granaries,parcel} from '../core/sky-grain.mjs'
import {depotView} from '../core/stockbook.mjs'
import {presentNeeds} from '../core/needs.mjs'
import {trimSight} from '../core/sight-memory.mjs'
import {followOmen,future,witnessOmen} from '../core/omen-study.mjs'
import {readField} from '../core/field-source.mjs'
import {item} from '../core/web/land.js'
import {scene,installed,path} from './dawn-samples.mjs'
const command={op:'omen',kind:'flock',p:35720,radius:5,store:34938,bundles:3}
const day=()=>{const w=readField({path,id:2,fid:458,t:120});w.river.attention=1;return w}
const advance=(w,n)=>{for(let i=0;i<n;i++){w.pending=[];step(w)}}
const balance=t=>assert.equal(t.n,t.claimed.length+t.lost+t.expired+t.left.length)
test('a crowded shoreline cannot push visible food out of memory, and a report still has to be seen or heard',()=>{
 const seen={p:101,k:'bean',t:63},records=Array.from({length:60},(_,i)=>({p:i,k:'water',t:1}))
 const a={memory:[...records,seen]}
 trimSight(a,63)
 assert.ok(a.memory.includes(seen))
 assert.equal(a.memory.length,60)
 assert.ok(a.memory.every(m=>m===seen||records.includes(m)))
 assert.equal(openWorld({purpose:true,agency:true,offline:true}).river.attention,1)
 assert.equal(openWorld({agency:true,offline:true}).river.attention,undefined)
})
test('attention is opt in for old rivers, including the actual 58-cell shore in the exhibit',{skip:!installed},()=>{
 const w=scene('delta'),x=structuredClone(w),a=w.people[16],c={...command,p:a.p}
 assert.equal(a.memory.filter(m=>m.k==='water').length,58)
 x.river.attention=1
 for(const s of [w,x]){apply(s,c);advance(s,1)}
 assert.ok(!a.memory.some(m=>m.k==='bean'&&m.p===c.p))
 const v=x.people[16]
 assert.ok(v.memory.some(m=>m.k==='bean'&&m.p===c.p))
 assert.ok(v.memory.length<=60)
 assert.equal(flightView(x,1).claimed.length,0,'seeing a delivery is not an order to eat')
})
test('survey is free, deposit is debited once, identity pinned, old plant and field untouched',{skip:!installed},()=>{
 const w=day(),old=structuredClone(w)
 const q=previewOmen(w,command)
 assert.deepEqual(q.sources.map(x=>x.stock),[12,2,1])
 assert.equal(q.places.length,3)
 for(const x of [{store:null},{store:1},{owner:5},{bundles:0},{bundles:2.1},{bundles:13},{bundles:8,store:31350},{bundles:12,radius:1}]){
  assert.ok(previewOmen(w,{...command,...x}).error)
  assert.throws(()=>apply(w,{...command,...x}))
 }
 assert.deepEqual(structuredClone(w),old)
 apply(w,command);touchAlmanac(w)
 assert.equal(w.build[command.store].stock,9)
 assert.equal(depotView(w,command.store).totals['鸿雁送粮'],-3)
 for(const p of q.places){
  assert.ok(!item(old,p)&&!old.build[p]&&!old.used[p])
  assert.equal(w.items[p],parcel)
  assert.equal(item(w,p),'bean')
 }
 assert.equal(frame(w).river.flock.latest.n,3)
 assert.deepEqual(w.people,old.people)
 advance(w,24)
 const f=flightView(w,1)
 balance(f)
 assert.deepEqual(f.claimed.map(x=>[x.hour,x.name,x.packed]),[[1,'阿灯',false],[4,'阿云',false],[6,'阿灯',false]])
 assert.equal(f.end,126)
 for(const p of q.places){assert.notEqual(w.items[p],parcel);assert.ok(!w.used[p])}
 assert.ok(w.events.some(e=>e.type==='sky'))
})
test('displacement and disappearance are recorded once, no respawning food',()=>{
 const w=openWorld({map:'empty',offline:true}),p=32896
 for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){w.tiles[p+256*i+j]=4;w.items[p+256*i+j]=''}
 w.build[p+6]={kind:'store',stock:3}
 apply(w,{...command,p,radius:2,store:p+6})
 const q=flightView(w,1).left[0]
 w.items[q]='rock'
 advance(w,24)
 const f=flightView(w,1)
 balance(f);assert.equal(f.lost,1);assert.equal(f.expired,2)
 assert.equal(item(w,q),'rock')
 assert.equal(granaries(w).length,0)
 assert.ok(!Object.values(w.items).includes(parcel))
 advance(w,48)
 assert.ok(!Object.values(w.items).includes(parcel))
})
test('same budget, different recipient, never conflate actually eating with packing the grain',{skip:!installed},async()=>{
 const w=day(),d=presentNeeds(w),old=structuredClone(w)
 const [first,other]=d.list.map(x=>x.who)
 const a=future(w,{...command,care:first.id,hours:24})
 const b=future(w,{...command,p:other.p,care:other.id,hours:24})
 const y=future(w,{...command,care:first.id,hours:24,store:31350,bundles:1})
 assert.deepEqual(structuredClone(w),old)
 assert.deepEqual(a.care.without,b.care.without)
 assert.equal(a.air.with.trip.n,3)
 assert.deepEqual([a.air.without.stock,a.air.with.stock],[11,8])
 assert.equal(a.care.without[0].hungry,24)
 assert.equal(a.care.with[0].hungry,0)
 assert.equal(a.care.with[0].food,69)
 assert.equal(b.care.with[0].hungry,24)
 assert.deepEqual(b.air.with.trip.claimed.map(x=>[x.hour,x.name,x.packed]),[[6,'阿溪',true],[12,'阿青',false],[15,'阿溪',true]])
 assert.equal(y.care.with[1].food,35)
 assert.equal(y.care.without[1].food,78)
 for(const result of [a,b,y])for(const cast of [false,true]){
  const start=day(),packets=[]
  const g={id:1,fid:21,w:start,paused:true,prediction:{world:1,fid:21,request:5,result},status:()=>({}),send:x=>packets.push(x),
   command:c=>{g.w=structuredClone(start);apply(g.w,c);touchAlmanac(g.w)}}
  await followOmen(g,{request:5,id:result.cases[0].id,cast})
  for(let i=1;i<=24;i++){
   if(i===3){
    g.w=structuredClone(g.w)
    g.followingOmen.care.rebind(g.w)
    g.followingOmen.flight.rebind(g.w)
   }
   advance(g.w,1);witnessOmen(g)
  }
  const actual=packets.at(-1).omenOutcome
  assert.deepEqual(actual.air,cast?result.air.with:result.air.without)
  assert.deepEqual(actual.lives,cast?result.care.with:result.care.without)
  assert.deepEqual(actual.seen,cast?result.cases[0].with:result.cases[0].without)
 }
})
test('a deity pays once, a quote with a changed donor is rejected',{skip:!installed},()=>{
 const w=day()
 w.river.play='league'
 const {quote,identity}=trialWish(w,command,apply)
 const power=w.river.gods[1].power
 assert.ok(quote.amount>0&&!quote.upkeep)
 assert.ok(quote.targets.includes(command.store))
 assert.equal(w.build[command.store].stock,12)
 const changed=structuredClone(w)
 changed.build[command.store].stock--
 assert.throws(()=>commitWish(changed,command,apply,identity),/重新预览/)
 const x=commitWish(w,command,apply,identity)
 assert.equal(x.build[command.store].stock,9)
 assert.equal(x.river.gods[1].power,Math.round((power-quote.amount)*100)/100)
})
