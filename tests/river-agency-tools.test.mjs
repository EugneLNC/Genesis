import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {offerActions,chooseAction} from '../core/agency-tools.mjs'
import {openWorld} from '../core/rivers.mjs'
import {add} from '../core/world.mjs'
import {beginTraffic,endTraffic} from '../core/traffic.mjs'
import {near} from '../core/web/land.js'

// Expose the real private settlement function in an isolated test import.
// No AI, production save, added settlement rule or full-world tick.
const url=new URL('../core/world.mjs?agency-tools-test',import.meta.url).href
const hook=registerHooks({load(id,ctx,next){
 const data=next(id,ctx)
 return id===url?{...data,source:String(data.source)+'\nexport {settle}\n'}:data
}})
const {settle}=await import(url).finally(()=>hook.deregister())

function scene(){
 const w=openWorld({map:'empty',offline:true},86),p=w.focus
 w.t=31
 for(const q of [p,...near(p)]){
  w.tiles[q]=4;w.river.soil[q]=10;w.items[q]=''
 }
 const a=add(w,'human',p)
 a.sight=5
 return {w,a,p,z:{a,e:{},action:'探索',target:p-1}}
}
function select({w,a,z},act,match=()=>true){
 const menu=offerActions(w,a,z,w.people)
 const ix=menu.choices.findIndex(v=>v.act===act&&match(v))
 assert.ok(ix>0,'缺少可选动作 '+act)
 return chooseAction(w,a,z,menu,ix)
}
function perform(w,...plans){
 // In the game propose() binds the actor life after choosing a slot. This
 // test calls settle() directly, so provide the same one-turn receipt.
 for(const z of plans)z.thought={life:z.a.life,v:1,chosen:z.action}
 submit(w,...plans)
}
function submit(w,...plans){
 beginTraffic(w,plans)
 for(const plan of plans)settle(w,plan)
 endTraffic(w)
}

test('the capability comes from the original offer, never actor-supplied fields',()=>{
 const s=scene(),{a,w,p,z}=s
 const menu=offerActions(w,a,z)
 assert.deepEqual(menu.choices[0],{act:'照原意',intent:'探索'})
 assert.equal(menu.locked,false)
 const ix=menu.choices.findIndex(x=>x.act==='移动')
 for(const n of [0,-1,1.5,'1',null,NaN,{},100])assert.equal(chooseAction(w,a,z,menu,n),z)
 assert.equal(chooseAction(w,a,z,structuredClone(menu),ix),z)
 const q=menu.choices[ix].p
 Object.assign(menu.choices[ix],{act:'取粮',p:0,agencyAction:true,peer:7})
 const result=chooseAction(w,a,z,menu,ix)
 assert.deepEqual(result,{a,e:z.e,action:'移动',target:q,agencyAction:true})
 assert.equal(a.p,p)
 for(const k of ['life','p']){
  a[k]++;assert.equal(chooseAction(w,a,z,menu,ix),z);a[k]--
 }
 const other={...z}
 assert.equal(chooseAction(w,a,other,menu,ix),other)
 assert.equal(chooseAction({...w},a,z,menu,ix),z)
 w.t++
 assert.equal(chooseAction(w,a,z,menu,ix),z)
})

test('forced hours and custody keep original settlement, needs remain choices',()=>{
 const {a,w,z}=scene()
 for(const flag of ['sleeping','breather','guided','inspired','forced','mission','commitment','handoff','site','refit','marketWork']){
  const m=offerActions(w,a,{...z,[flag]:true})
  assert.ok(m.locked,flag);assert.equal(m.choices.length,1)
 }
 for(const flag of ['dead','duty','exchange','seedTrip','supplyTrip']){
  a[flag]=1;assert.equal(offerActions(w,a,z).locked,true,flag);delete a[flag]
 }
 assert.equal(offerActions(w,a,{...z,e:{action:'取粮'}}).locked,true)
 const work={...z,emergency:true,policyChoice:true,farmJob:true,friend:a,decision:{action:'采木'}}
 const wait=select({a,w,z:work},'等待')
 assert.deepEqual(wait,{a,e:z.e,action:'等待',target:a.p,cooperate:true,agencyAction:true})
 const m=offerActions(w,a,z)
 a.exchange={stage:'送出'}
 assert.equal(chooseAction(w,a,z,m,1),z)
})

test('a missing or stale receipt cannot move a different lifetime or spend a ration',()=>{
 const s=scene(),{w,a,p}=s
 a.bag=1;a.food=25
 const food=select(s,'进食')
 submit(w,food)
 assert.equal(a.food,25);assert.equal(a.bag,1)
 const move=select(s,'移动',r=>r.p===p-1)
 move.thought={life:a.life,v:1,chosen:move.action}
 a.life++
 submit(w,move)
 assert.equal(a.p,p)
})

test('visible local terrain and an actual paid step include fatigue and trail',()=>{
 const s=scene(),{a,w,z,p}=s
 w.tiles[p-1]=2;w.tiles[p-256]=7;w.river.soil[p+1]=9;w.river.roads[p+256]=1
 const moves=offerActions(w,a,z).choices.filter(x=>x.act==='移动')
 assert.deepEqual(moves.map(x=>[x.p,x.land,x.march,x.road]),[[p+1,'芦泽',2,false],[p+256,'旱原',1,true]])
 perform(w,select(s,'移动',v=>v.p===p+1))
 assert.equal(a.p,p+1);assert.deepEqual(a.trail,[p]);assert.equal(w.traffic.wear[a.p],1)
 w.t++
 assert.equal(a.restUntil,w.t)
 assert.ok(!offerActions(w,a,z).choices.some(v=>v.act==='移动'))
})

test('competing residents cannot walk through the same one-place bridge',()=>{
 const s=scene(),{a,w,p}=s
 const b=add(w,'human',p),q=p-1
 w.tiles[q]=3;w.traffic.bridges[q]=1
 const move=who=>select({a:who,w,z:{a:who,e:{},action:'探索'}},'移动',v=>v.p===q)
 perform(w,move(a),move(b))
 assert.equal(a.p,q);assert.equal(b.p,p);assert.equal(b.lastTransit.result,'排队')
 assert.equal(w.traffic.points[q].queue[0].id,b.id)
})

test('memory is dated, a reported farm, depot or food does not reveal current stock',()=>{
 const {a,w,z,p}=scene()
 const q=p+25
 a.memory=[{p:q,k:'house',building:'store',stock:2,t:21,source:7},
  {p:q+3,k:'farm',t:w.t},{p:p+1,k:'farm',t:w.t,source:7},
  {p:q-1,k:'bean',t:19},{p:q+4,k:'tree',t:34},{p:q+5,k:'rock',t:9,until:30}]
 const deny=new Proxy({},{get:()=>assert.fail('looked beyond personal observation')})
 w.people=w.used=w.items=w.build=deny
 const m=offerActions(w,a,z)
 assert.deepEqual(m.choices.find(v=>v.act==='取粮'),{act:'取粮',p:q,k:'house',age:10,d:25,stock:2,source:7})
 assert.ok(!m.choices.some(v=>['采木','采石','收割','挤奶'].includes(v.act)))
 assert.ok(m.choices.some(v=>v.act==='觅食'&&v.p===q-1&&v.age===12))
 assert.ok(m.choices.some(v=>v.act==='前往'&&v.p===q+3))
})

test('peer rows expose only local observations and the chooser’s own trust',()=>{
 const {w,a,z,p}=scene()
 const b=add(w,'human',p+1),far=add(w,'human',p-1),out=add(w,'human',p)
 far.p=p+4;out.p=p+6
 a.bag=1;a.links={[b.id]:{family:true,trust:13}}
 b.links={[a.id]:{family:true,trust:99}};b.policy={private:'x'}
 const m=offerActions(w,a,z,[a,far,b,out])
 assert.deepEqual(m.peers[0],{id:b.id,life:1,p:b.p,d:1,food:b.food,bag:0,trust:13,family:true})
 assert.equal(m.peers.length,2)
 assert.ok(!m.choices.some(c=>['分食','传信'].includes(c.act)&&c.peer===far.id))
 assert.ok(m.choices.some(c=>c.act==='前往'&&c.peer===far.id&&c.p===far.p))
 for(const act of ['传信','分食']){
  const ix=m.choices.findIndex(v=>v.act===act&&v.peer===b.id)
  assert.deepEqual(m.choices[ix],{act,peer:b.id,life:1})
  const x=chooseAction(w,a,z,m,ix)
  assert.deepEqual(x,{a,e:z.e,action:act,peer:b.id,life:1,target:p,agencyAction:true})
  b.life++;assert.equal(chooseAction(w,a,z,m,ix),z);b.life--
  b.p=p+3;assert.equal(chooseAction(w,a,z,m,ix),z);b.p=p+1
 }
 assert.equal(a.bag,1);assert.equal(b.bag,0)
 a.bag=0
 assert.ok(!offerActions(w,a,z,[b]).choices.some(v=>v.act==='分食'))
})

test('eating, gathering, collecting water and harvesting settle against physical objects',()=>{
 const s=scene(),{a,w,p}=s
 a.food=25;a.bag=1
 perform(w,select(s,'进食'));assert.equal(a.bag,0);assert.equal(a.food,69)
 w.t++;w.items[p]='bean';a.memory=[{p,k:'bean',t:w.t}]
 perform(w,select(s,'觅食'));assert.equal(a.bag,1);assert.ok(w.used[p]>w.t)
 w.t++;w.tiles[p+1]=2;a.memory=[{p:p+1,k:'water',t:w.t}]
 perform(w,select(s,'打水'));assert.equal(a.jug,true)
 w.t++;a.memory=[{p,k:'farm',t:w.t}]
 const b=w.build[p]={kind:'field',seeded:true,moisture:7,crop:'wheat',stock:3,harvests:0}
 perform(w,select(s,'浇灌'));assert.equal(b.moisture,100);assert.equal(a.jug,false)
 w.t++;a.memory[0].t=w.t
 perform(w,select(s,'收割'));assert.equal(b.stock,1);assert.equal(a.bag,3);assert.equal(a.load,'小麦')
 w.t++;a.memory=[{p,k:'house',building:'store',stock:1,t:w.t}]
 const bin=w.build[p]={kind:'store',stock:1}
 perform(w,select(s,'运粮入仓'))
 assert.equal(a.bag,0);assert.equal(bin.stock,4);assert.equal(bin.stockbook.totals.收成入仓,3)
})

test('settlement at the counter cannot spend the same last ration twice',()=>{
 const s=scene(),{w,a,p}=s
 const b=add(w,'human',p)
 w.build[p]={kind:'store',stock:1}
 for(const actor of [a,b]){
  actor.memory=[{p,k:'house',building:'store',stock:1,t:w.t}]
  actor.food=35
 }
 perform(w,select(s,'取粮'),select({w,a:b,z:{a:b,e:{},action:'探索'}},'取粮'))
 assert.equal(w.build[p].stock,0);assert.equal(a.food,80);assert.equal(b.food,35)
 assert.equal(w.build[p].stockbook.totals.居民取用,-1);assert.equal(b.lastTransit.result,'无粮')
})

test('in a crowd both exposure and available operations stay bounded',()=>{
 const {w,a,z,p}=scene()
 for(let i=0;i<20;i++)add(w,'human',p)
 a.bag=1
 a.memory=Array.from({length:60},(_,i)=>({p:p+i,k:'plant'+i,t:w.t-2}))
 const m=offerActions(w,a,z,w.people)
 assert.equal(m.peers.length,6);assert.equal(m.choices.length,32)
 assert.equal(JSON.stringify(m).includes('policy'),false)
})
