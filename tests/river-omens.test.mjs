import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {add,walk} from '../core/world.mjs'
import {previewOmen} from '../core/omens.mjs'
import {cast,parsePower} from '../core/powers.mjs'
import {trialWish,commitWish} from '../core/wishes.mjs'
import {apply,frame,local,step} from '../core/sim.mjs'
import {Game} from '../core/game.mjs'
import {initialBudget} from '../core/ai.mjs'
import {touchAlmanac,almanacView} from '../core/almanac.mjs'
import {plot,cycle,settleFarm} from '../core/farm.mjs'
import {X,Y,xy,tile,craterMask,item,near} from '../core/web/land.js'

const p=xy(128,128)
function plain(){
 const w=openWorld({map:'empty',offline:true})
 for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
  const q=p+i+256*j
  w.tiles[q]=4;w.river.soil[q]=10;w.items[q]=''
 }
 return w
}
const omen=(kind,at=p,radius=4)=>({op:'omen',kind,p:at,radius})

test('preview never changes world state, advances time or spends a point, even with old revision saves',()=>{
 const w=openWorld({offline:true,play:'guardian'},39)
 const before=structuredClone(w)
 for(const kind of ['rain','spring','ford','meteor']){
  const c=omen(kind,kind==='ford'?w.focus+256*5:w.focus,5)
  const first=previewOmen(w,c)
  assert.ok(first.text,first.error)
  assert.deepEqual(previewOmen(w,c),first)
 }
 assert.deepEqual(structuredClone(w),before)
})

test('rain reaches living people, seeded crops and pasture, with a real subsequent harvest and no free stock',()=>{
 const w=plain()
 const a=add(w,'human',p),b=add(w,'human',p+5)
 a.water=17;b.water=20;a.bag=0
 plot(w,p,'bean',true);plot(w,p-1,'wheat');plot(w,p+3,'sheep',true)
 const crop=w.build[p],pen=w.build[p+3]
 crop.growth=22;crop.moisture=2;pen.grass=4
 const c=omen('rain'),preview=previewOmen(w,c)
 const e=cast(w,c)
 assert.equal(e.type,'omen')
 assert.equal(e.detail.refreshed,1)
 assert.equal(a.water,100);assert.equal(b.water,20)
 assert.equal(crop.growth,31);assert.equal(crop.moisture,100)
 assert.deepEqual(preview.sample,{p,crop:'bean',before:68,after:96})
 assert.deepEqual(e.detail.fields,[p]);assert.equal(w.build[p-1].seeded,false)
 assert.equal(pen.grass,100);assert.equal(pen.stock,0)
 assert.equal(w.farmStats.harvest,0);assert.equal(crop.stock,0)
 assert.deepEqual(preview.places,e.detail.places)
 assert.ok(e.detail.beans>0)
 assert.ok(e.detail.places.every(q=>item(w,q)==='bean'))
 w.t++
 cycle(w)
 const yieldOnDrySoil=crop.last.n
 assert.ok(yieldOnDrySoil>0&&yieldOnDrySoil<=3)
 assert.equal(crop.stock,yieldOnDrySoil);assert.equal(w.farmStats.harvest,0)
 settleFarm(w,a,p,'收割')
 assert.equal(w.farmStats.harvest,yieldOnDrySoil);assert.equal(crop.harvests,1)
 assert.equal(crop.stock,0);assert.equal(a.bag,yieldOnDrySoil)
})

test('rain restores the crater footprint without bringing back destroyed houses, erasing fragments or damaging research',()=>{
 const w=plain()
 const person=add(w,'human',p+1)
 w.build[p-1]={kind:'store',stock:7,by:person.id}
 cast(w,{op:'meteor',radius:3,p,protect:false})
 const impact=w.events.findLast(e=>e.type==='impact')
 assert.equal(impact.damage.losses,7);assert.equal(impact.damage.ruins,1)
 assert.equal(impact.damage.hurt,1)
 assert.equal(tile(w,p-1),6);assert.equal(item(w,p),'shard')
 const sites=structuredClone(w.sites),alive=person.dead
 const aim=previewOmen(w,omen('rain',p,2)),untouched=structuredClone(w)
 assert.equal(aim.ash.length,13)
 assert.ok(aim.ash.includes(p)&&!aim.ash.includes(p+3))
 assert.equal(previewOmen(w,omen('rain',p,5)).ash.length,29)
 assert.deepEqual(structuredClone(w),untouched)
 const e=cast(w,omen('rain',p,2))
 assert.equal(e.detail.deadLand,13)
 assert.ok(!Object.hasOwn(e.detail,'ash'))
 assert.ok(aim.ash.every(q=>tile(w,q)===4))
 assert.equal(previewOmen(w,omen('rain',p,5)).ash.length,16)
 assert.equal(w.build[p-1],undefined);assert.equal(item(w,p),'shard')
 assert.equal(person.dead,alive);assert.deepEqual(w.sites,sites)
 assert.equal(tile(w,p-1),4);assert.equal(tile(w,p+3),6)
 const reload=structuredClone(w)
 assert.equal(craterMask(reload)[p>>3]&(1<<(p&7)),0)
 assert.equal(tile(reload,p-1),4);assert.equal(item(reload,p),'shard')
 assert.equal(tile(reload,p+3),6)
})

test('the red targets are occupied squares while the impact reports every life, excludes yards and stays inside the circle',()=>{
 const w=plain()
 const a=add(w,'human',p+2)
 add(w,'human',p+2);add(w,'human',p-256);add(w,'human',p+258)
 w.build[p-1]={kind:'store',stock:9,by:a.id}
 w.build[p+256]={kind:'yard',by:a.id}
 w.build[p+2*256+1]={kind:'store',stock:17,by:a.id}
 const before=structuredClone(w),aim=previewOmen(w,omen('meteor',p,2))
 assert.deepEqual(aim.risk.structures,[p-1])
 assert.deepEqual(aim.risk.lives,[p+2,p-256])
 assert.match(aim.text,/3 个生命、1 座建筑、9 份存粮/)
 assert.deepEqual(structuredClone(w),before)
 cast(w,{op:'meteor',radius:2,p,protect:false})
 const e=w.events.findLast(e=>e.type==='impact')
 assert.deepEqual(e.damage,{hurt:3,losses:9,ruins:1,stores:1})
 assert.ok(!Object.hasOwn(e,'risk'))
 assert.equal(w.build[p+2*256+1].stock,17)
})

test('frozen fields wait for a thaw, springs cannot break ice, and a redundant rain does not charge again',()=>{
 const w=plain()
 plot(w,p,'wheat',true)
 const crop=w.build[p],growth=crop.growth
 apply(w,{op:'climate',p,temp:-35,duration:3,all:false,radius:4,protect:true})
 const e=cast(w,omen('rain'))
 assert.equal(e.detail.sample,undefined)
 assert.equal(crop.growth,growth)
 assert.equal(crop.moisture,100)
 assert.throws(()=>cast(w,omen('spring')),/结冰/)
 const before=structuredClone(w)
 assert.throws(()=>cast(w,omen('rain')),/不缺雨/)
 assert.deepEqual(structuredClone(w),before)
})

test('spring survey chooses one connected pool, avoids people and public works, and feeds natural irrigation',()=>{
 const w=plain()
 const a=add(w,'human',p-1)
 plot(w,p+1,'wheat',true)
 w.build[p+1].moisture=4
 w.items[p-256]='tree'
 w.river.roads[p+256]=5
 w.river.works.push({path:[p-2],status:'落成',kind:'修渠'})
 const e=cast(w,omen('spring',p,6))
 const cells=new Set(e.detail.places)
 assert.ok(cells.size>0);assert.equal(e.p,p);assert.equal(e.detail.water,cells.size)
 assert.ok(!cells.has(p-1)&&!cells.has(p+1)&&!cells.has(p-2)&&!cells.has(p+256)&&!cells.has(p-256))
 assert.deepEqual(e.detail.fields,[p+1])
 assert.ok([...cells].every(q=>!walk(w,q)&&tile(w,q)===2))
 const visited=new Set([e.p])
 for(const q of visited)for(const n of near(q))if(cells.has(n))visited.add(n)
 assert.deepEqual(cells,visited);assert.ok(walk(w,a.p));assert.equal(item(w,p-256),'tree')
 settleFarm(w,a,p,'打水');assert.equal(a.jug,true)
 w.t++;cycle(w)
 assert.equal(w.build[p+1].moisture,7)
})

test('a ford spans both banks and never cuts a canal inlet, wraps at x=0, or ends midway in water',()=>{
 const w=plain()
 for(let y=-6;y<=6;y++)for(let x=-1;x<=1;x++)w.tiles[p+y*256+x]=2
 const c=omen('ford',p,2)
 w.river.works.push({kind:'修渠',status:'落成',path:[p-4,p-3,p-2,p-1]})
 assert.throws(()=>cast(w,c),/两岸/)
 w.river.works=[]
 assert.throws(()=>cast(w,{...c,radius:1}),/两岸/)
 const e=cast(w,c)
 assert.deepEqual(e.detail.ends,[p-2,p+2])
 assert.deepEqual(e.detail.places,[p-1,p,p+1])
 assert.ok(e.detail.places.every(q=>walk(w,q)&&!w.traffic.bridges[q]))
 assert.equal(tile(w,p+256),2)
 for(const q of [xy(0,127),xy(255,127)]){
  for(let y=122;y<=132;y++)w.tiles[xy(X(q),y)]=2
  const shore=q+(X(q)===0?1:-1)
  w.tiles[shore]=4;w.items[shore]=''
  assert.ok(previewOmen(w,omen('ford',q,3)).error)
  assert.ok(previewOmen(w,omen('rain',q,3)).places.every(z=>Math.abs(X(z)-X(q))<=3&&Math.abs(Y(z)-Y(q))<=3))
 }
})

test('quotes use actual consequences; changing a target invalidates confirmation and natural follow-on growth is free',()=>{
 const w=openWorld({offline:true,play:'league'}),c=omen('ford',w.focus+5*256,5)
 const before=w.river.gods[1].power
 const {quote,identity}=trialWish(w,c,cast)
 assert.ok(quote.amount>0&&quote.omenText.includes('沙洲'));assert.ok(!quote.upkeep)
 assert.equal(w.river.gods[1].power,before)
 assert.ok(quote.targets.every(q=>!walk(w,q)))
 const changed=structuredClone(w)
 changed.tiles[c.p]=1===tile(changed,c.p)?2:1
 assert.throws(()=>commitWish(changed,c,cast,identity),/重新预览/)
 const poor=structuredClone(w)
 poor.river.gods[1].power=0
 assert.throws(()=>commitWish(poor,c,cast,identity),/神力不足/)
 const next=commitWish(w,c,cast,identity)
 assert.ok(quote.targets.every(q=>walk(next,q)))
 assert.equal(next.river.gods[1].power,Math.round((before-quote.amount)*100)/100)
 assert.equal(next.river.gods[1].miracles.at(-1).ended,w.t)
})

test('an occupied target is never submerged; the actual spring and witness entry share the same location',()=>{
 const w=openWorld({offline:true,play:'guardian'})
 const center=w.tribes[1].p,c=omen('spring',center)
 const aim=previewOmen(w,c),result=trialWish(w,c,apply)
 const event=result.w.pending.findLast(x=>x.type==='omen')
 assert.notEqual(event.p,center)
 assert.equal(event.p,aim.p)
 assert.deepEqual(event.detail.places,aim.places)
 assert.ok(!aim.places.includes(center))
 assert.equal(event.p,result.quote.p)
 assert.equal(event.p,result.w.pending.findLast(x=>x.type==='grace').p)
 assert.equal(result.w.build[center].stock,w.build[center].stock)
})

test('bad commands and impossible terrain do not alter saves or turn a benign sign into a destructive spell',()=>{
 const w=plain()
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)w.tiles[p+i+j*256]=7
 const before=structuredClone(w)
 for(const key of ['rain','spring','ford','meteor','unknown','__proto__','toString',['rain']]){
  assert.throws(()=>cast(w,omen(key)))
 }
 for(const r of [-1,0,2.5,13,128])assert.throws(()=>cast(w,omen('rain',p,r)),/范围/)
 assert.deepEqual(structuredClone(w),before)
})

test('simple wishes and map actions use the same engine and publish a replayable event',()=>{
 const w=plain()
 const c=local(w,{p,text:'请在这里降下一场甘霖，半径三格'})
 assert.equal(c.op,'omen');assert.equal(c.kind,'rain');assert.equal(c.radius,3)
 assert.equal(parsePower({text:'如果发生干旱就降下甘霖',p}),undefined)
 assert.equal(parsePower({text:'创造叫做「星泉」的动物',p}).op,'species')
 const replay=structuredClone(w)
 apply(w,c);apply(replay,c)
 const e=frame(w).events.findLast(v=>v.type==='omen')
 assert.equal(e.source,'power')
 assert.deepEqual(replay.events,w.events)
 assert.deepEqual(frame(replay).changes,frame(w).changes)
})

// No guidance, teleports or hard-coded orders. Only the initial need and
// geography are arranged. The same local planner runs both sides.
function compare(w,command,hours){
 const control=structuredClone(w)
 apply(w,command)
 touchAlmanac(w)
 for(let i=0;i<hours;i++)for(const v of [w,control]){
  v.pending=[]
  step(v)
 }
 assert.equal(w.t,control.t)
 return control
}

test('at the same hot hour a thirsty resident discovers the new water and the chronicle records the drink',()=>{
 const w=plain(),a=add(w,'human',p-1)
 a.water=20;a.food=90
 apply(w,{op:'climate',p,temp:42,duration:2,all:false,radius:2,protect:true})
 touchAlmanac(w)
 const control=compare(w,omen('spring',p,1),1)
 assert.equal(a.act,'饮水');assert.equal(a.water,99)
 assert.equal(control.people[0].water,19)
 const record=almanacView(w).chapters.find(x=>x.origin===p&&x.from===0&&x.t===1)
 assert.match(record.body,/泉边饮水/)
 assert.equal(almanacView(control).chapters.some(x=>x.origin===p&&x.from===0&&x.t===1),false)
})

test('a walker finds a route across a three-cell river and eats the fruit that remains unreachable on the other branch',()=>{
 const w=plain()
 for(let y=-7;y<=7;y++)for(let x=-1;x<=1;x++)w.tiles[p+x+256*y]=2
 const a=add(w,'human',p-2)
 a.water=95;a.food=23;a.sight=5;a.bag=0
 w.items[p+2]='bean'
 const control=compare(w,omen('ford'),4)
 assert.equal(a.p,p+2);assert.ok(a.food>60)
 assert.equal(item(w,p+2),'')
 assert.ok(X(control.people[0].p)<X(p));assert.ok(control.people[0].food<20)
 assert.equal(item(control,p+2),'bean')
 const record=almanacView(w).chapters.find(x=>x.origin===p&&x.from===0&&x.t===1)
 assert.match(record.body,/踏上了新露出的沙洲/)
})

test('game packets expose the actual landing and charge only after consent, without touching a player database',async()=>{
 for(const play of ['sandbox','league','guardian']){
  const packets=[],w=openWorld({play,offline:true})
  let writes=0
  const game=Object.assign(Object.create(Game.prototype),{
   id:10,fid:1,w,paused:true,speed:1,synchronous:true,cfg:{},methods:[],budget:initialBudget(),idle:0,
   send:m=>packets.push(m),
   async db(op,data){
    assert.equal(op,'commit')
    assert.ok(data.label)
    return {id:10,fid:2+writes++}
   }
  })
  w.pending=[]
  const c=omen('ford',w.focus+5*256,5)
  await game.command({...c,op:'omenPreview',request:6})
  const response=packets.at(-1).omenPreview
  assert.equal(response.request,6);assert.equal(response.world,game.id)
  assert.equal(response.places.length,3);assert.equal(writes,0)
  await game.command(c)
  if(play!=='sandbox'){
   const {wish}=packets.at(-1)
   assert.ok(wish.amount>0);assert.equal(writes,0)
   assert.equal(game.w.river.gods[1].power,wish.available)
   await game.command({op:'confirmWish',ticket:wish.ticket})
   assert.ok(game.w.river.gods[1].power<wish.available)
  }
  assert.equal(writes,1)
  const state=packets.find(x=>x.state).state
  const e=state.events.find(x=>x.type==='omen')
  assert.deepEqual(e.detail.places,response.places)
  assert.equal(e.p,response.p)
  assert.ok(response.places.every(q=>state.changes[q]===3))
  assert.equal(state.bulletin.kind,'神迹')
 }
})

test('a legacy river save retains rain and spring in the journal, real frame, reloaded state and pre-cast snapshot',async t=>{
 const game=new Game(':memory:',()=>{})
 t.after(()=>game.worker.terminate())
 // Prime the real SQLite store in memory. Do not read the player's .env.
 Object.assign(game,{cfg:{},budget:initialBudget(),methods:[]})
 await game.db('init')
 await game.commit(openWorld({offline:true},39),null,'',true)
 const site=game.w.tribes[1].p
 const before=frame(game.w)
 const beforeWater=game.w.people.map(a=>[a.id,a.water])
 await game.command(omen('rain',site,4))
 const rainFrame=game.fid
 const snapshot=(await game.db('list')).saves[0].id
 await game.command(omen('spring',site,4))
 const notes=(await game.db('notes')).filter(e=>e.type==='omen')
 assert.deepEqual(notes.map(e=>e.detail.kind),['spring','rain'])
 assert.equal(notes[1].fid,rainFrame)
 const rain=await game.db('replay',{fid:rainFrame})
 const spring=await game.db('replay',{fid:game.fid})
 const loaded=await game.db('load')
 assert.deepEqual(rain.events.find(e=>e.type==='omen').detail,notes[1].detail)
 assert.ok(notes[0].detail.places.every(q=>spring.changes[q]===2&&tile(loaded,q)===2))
 assert.equal(loaded.river.schema,39)
 const previous=await game.db('restore',{snap:snapshot})
 assert.deepEqual(frame(previous).changes,before.changes)
 assert.deepEqual(previous.people.map(a=>[a.id,a.water]),beforeWater)
})
