import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,local,step,center as p,fresh,frame} from '../core/sim.mjs'
import {add} from '../core/world.mjs'
import {item,tile} from '../core/web/land.js'
import {Game} from '../core/game.mjs'
import {relation} from '../core/social.mjs'
import {plot} from '../core/farm.mjs'

const hours=(w,n)=>{for(let i=0;i<n;i++)step(w)}
const whisper='世界上的所有人都是你的敌人'
test('a warning changes only the listener’s view of people actually encountered',()=>{
 const w=fresh('empty')
 const a=add(w,'human',p),b=add(w,'human',p+1),c=add(w,'human',p+20)
 apply(w,{op:'guide',id:a.id,text:whisper,p:0,hours:2})
 step(w)
 assert.equal(a.act,'攻击')
 assert(b.hp<100)
 assert(relation(a,b).hate>=50)
 assert(!a.links?.[c.id]&&!b.guide&&!c.guide)
 assert.match(a.guide.reason,/敌人/)
 hours(w,2)
 assert(!a.guide)
 const family=fresh('empty')
 const parent=add(family,'human',p),child=add(family,'human',p+1,[parent])
 apply(family,{op:'guide',p,text:whisper,id:child.id})
 step(family)
 assert.equal(child.act,'避开')
 assert.equal(parent.hp,100)
 apply(family,{op:'dismiss',p,id:child.id})
 assert(!child.guide)
})
test('AI personal strategy has private memory and is removed on invalid targets',()=>{
 const w=fresh('empty'),a=add(w,'human',p),b=add(w,'human',p+1)
 a.bag=1;b.food=40
 apply(w,{op:'guide',p:b.p,id:b.id,text:'驻守这里'})
 apply(w,{op:'guide',p,id:a.id,text:'救济路人',life:1,interpretation:{intent:'script',summary:'只分一次',code:
 'x=>x.state.sent?{action:"默认"}:{action:"分粮",target:x.nearby[0].id,state:{sent:true}}'}})
 step(w)
 assert.equal(a.bag,0)
 assert(a.guide.state.sent&&b.food>70)
 const copy=structuredClone(w)
 step(copy);assert.equal(copy.people[0].guide.lastAction,'默认')
 assert.throws(()=>apply(w,{op:'guide',p,id:a.id,life:1,text:'测试',interpretation:{intent:'script',summary:'测试',code:'x=>({action:"攻击",target:400})'}}),/视野/)
 assert.equal(a.guide.summary,'只分一次')
 assert.throws(()=>apply(w,{op:'guide',p,id:a.id,life:2,text:whisper}),/结束/)
})
test('giant circular craters clip borders, preserve overlays, and support deterministic recurring impacts',()=>{
 const w=fresh('empty')
 w.tiles[255]=4;w.items[255]='bean'
 apply(w,{op:'meteor',p:256,radius:32})
 assert.equal(item(w,255),'bean')
 assert.equal(tile(w,256+32),6)
 assert.equal(item(w,256+32),'')
 assert(frame(w).scars.length<11000)
 apply(w,{op:'place',kind:'tree',p:256+12})
 assert.equal(item(w,256+12),'tree')
 apply(w,local(w,{p,text:'每隔两天随机降下一颗半径20格的巨大陨石，共2次'}))
 const copy=structuredClone(w)
 hours(w,47);assert.equal(w.labSeq,1)
 hours(w,49);hours(copy,96)
 assert.equal(w.labSeq,3);assert.equal(w.powers.length,0)
 assert.deepEqual(frame(w).scars,frame(copy).scars)
 assert.equal(w.events.findLast(e=>e.type==='impact').radius,20)
 apply(w,local(w,{p,text:'让巨型陨石自主落下'}))
 assert.equal(w.powers[0].radius,24)
 apply(w,{op:'cancelPower',powerId:w.powers[0].id,p})
 hours(w,48);assert.equal(w.labSeq,3)
})
test('cold and heat affect residents, protected areas, farms, and expire',()=>{
 const w=fresh('empty')
 const a=add(w,'human',p),b=add(w,'human',p+4)
 plot(w,p-2,'wheat')
 const f=w.build[p-2];f.seeded=true
 apply(w,local(w,{p,text:'局部极寒零下四十度，半径2格，持续1小时'}))
 step(w)
 assert.equal(a.hp,96);assert.equal(b.hp,100)
 assert.equal(f.growth,0)
 step(w);assert.equal(w.powers.length,0);assert.equal(f.growth,1)
 const old=f.moisture
 apply(w,local(w,{p,text:'极热60度持续三天'}))
 step(w);assert(a.water<90);assert(f.moisture<old)
 assert.equal(w.powers[0].end,74)
})
test('named creatures have distinct physiology, predation, offspring and sprite data',()=>{
 const w=fresh('empty')
 apply(w,local(w,{p,text:'创造一种叫「霜狼」的蓝色食肉动物，耐寒，2只'}))
 const a=w.people[0]
 const baby=add(w,a.kind,p,w.people.slice())
 assert.equal(baby.generation,2)
 assert.equal(frame(w).species[baby.kind].pixels.length,8)
 const b=add(w,'deer',p+1)
 apply(w,{op:'climate',p,temp:-50,all:true})
 step(w)
 assert.equal(a.act,'捕猎')
 assert.equal(a.hp,100)
 assert(b.hp<95)
 assert.throws(()=>apply(w,{op:'species',name:'霜狼',p}),/尚未使用/)
 assert.throws(()=>apply(w,{op:'species',name:'坏数据',p,count:4097}),/数量/)
})
test('a sandboxed program can time strikes and choose a different size at each impact',()=>{
 const w=fresh('empty')
 apply(w,{op:'rule',p,protect:true,scope:{kind:'all',p},rule:{name:'星潮',duration:8,
  code:'x=>x.elapsed%3?{}:{meteor:{p:x.p,radius:7+x.elapsed}}'}})
 hours(w,10)
 assert.deepEqual(w.events.filter(e=>e.type==='impact').map(e=>e.radius),[7,10,13])
 assert.equal(w.sites.length,1)
 assert.throws(()=>apply(w,{op:'rule',p,scope:{kind:'zone',p,r:3},rule:{name:'越界',duration:1,code:'x=>({meteor:{p:x.p,radius:22}})'}}),/选区/)
})
test('mock model writes a personal program and combines world effects, with replay and rollback',async t=>{
 const sent=[]
 const g=new Game(':memory:',m=>sent.push(m))
 t.after(()=>g.worker.terminate())
 await g.init()
 g.cfg={key:'mock',model:'deepseek-flash'}
 await g.command({op:'budget',total:2,reserve:1,cap:0})
 const replies=[
  {intent:'script',summary:'遇到人就远离',code:'x=>{const a=x.nearby.find(b=>b.kind==="human");return {action:a?"避开":"默认",target:a?.id,state:{time:x.elapsed}}}'},
  {name:'冷星',miracles:[{op:'species',name:'霜狼',count:2,cold:60},{op:'climate',duration:12,temp:-40},{op:'meteor',radius:22,every:4,count:1}]}
 ]
 t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({usage:{prompt_tokens:100,completion_tokens:90},choices:[{message:{content:JSON.stringify(replies.shift())}}]})}))
 await g.generate({op:'interpret',id:6,p,text:whisper,life:1})
 await g.command({op:'step'})
 assert.equal((await g.db('load')).people[5].guide.state.time,1)
 await g.generate({op:'ai',p,all:true,text:'霜狼与陨星',protect:true})
 assert.deepEqual(sent.filter(m=>m.error),[])
 const snapshot=(await g.db('list')).saves[0].id
 for(let i=0;i<4;i++)await g.command({op:'step'})
 const e=(await g.db('notes')).find(e=>e.type==='impact')
 const frameAt=await g.db('replay',{fid:e.fid})
 assert.equal(frameAt.powers[0].temp,-40);assert(frameAt.scars)
 assert.equal(frameAt.species.sp_1.name,'霜狼')
 assert.equal(g.budget.entries.length,2)
 await g.command({op:'restore',id:snapshot})
 assert.equal(g.w.t,1);assert(!g.w.scars);assert(g.w.people[5].guide)
})
