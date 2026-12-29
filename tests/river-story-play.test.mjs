import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmdirSync,unlinkSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Game} from '../core/game.mjs'
import {future,chapterView} from '../core/omen-study.mjs'
import {presentNeeds} from '../core/needs.mjs'
import {playerTitle,storyStart} from '../core/story-valley.mjs'
import {installed} from './dawn-samples.mjs'

test('标题只接受短名字，故事入口不能任意查询原始世界',()=>{
 assert.equal(playerTitle('  一片海  '),'一片海')
 for(const title of ['甲\n乙','🌳'.repeat(15),42,'\u202e回家'])assert.throws(()=>playerTitle(title))
 for(const name of ['ghost','__proto__','constructor', null])assert.throws(()=>storyStart(name))
})

const play=async(t,chapter,cast=true)=>{
 const folder=mkdtempSync(join(tmpdir(),'genesis-tale-')),file=join(folder,'story.sqlite')
 process.env.GENESIS_ENV=join(folder,'offline')
 delete process.env.DEEPSEEK_API_KEY
 let game,last
 t.after(async()=>{
  if(game)await game.worker.terminate()
  for(const ext of ['-shm','-wal','-journal',''])if(existsSync(file+ext))unlinkSync(file+ext)
  rmdirSync(folder)
 })
 const load=async()=>{
  if(game)await game.worker.terminate()
  game=new Game(file,m=>{if(m.base)last=m})
  await game.init()
  game.cfg={}
  return game
 }
 const g=await load(),home=g.id
 await g.command({op:'storyStart',tale:chapter})
 const {id,w}=g
 assert.ok(w.offline);assert.notEqual(id,home);assert.equal(w.storyValley.id,chapter)
 const person=chapter!=='letter'?presentNeeds(w).list[0].who:null
 const instructions=chapter==='letter'?{kind:'wind',edition:78,p:34938}:
  chapter==='rain'?{kind:'rain',p:person.p,care:person.id}:
  {kind:'flock',p:35720,store:34938,bundles:3,care:person.id}
 const plan=future(w,{...instructions,radius:5,hours:24})
 g.prediction={world:id,fid:g.fid,request:51,result:plan}
 await g.command({op:'followOmen',request:51,id:plan.cases[0]?.id,cast})
 assert.equal(chapterView(g).watching.cast,cast)
 return {g,home,id,load,plan,view:()=>last}
}

for(const tale of ['grain','letter','rain'])test(tale+' · 关窗及跨存档后续玩，不重复施展，完整保留实况和另一条路',{skip:!installed},async t=>{
 const {g,id,home,load,plan,view}=await play(t,tale)
 for(let h=0;h<7;h++)await g.tick(false)
 await g.command({op:'stopAtMenu'})
 const f=await load()
 assert.equal(f.id,id);assert.ok(f.paused)
 assert.equal(f.stopAt,plan.t+24)
 assert.deepEqual(chapterView(f).plan,plan)
 assert.equal(f.w.t,plan.t+7)
 const caption=(await f.db("list")).worlds.find(x=>x.id===id).ribbon
 assert.equal(caption.cast,true);assert.equal(caption.kind,plan.kind)
 assert.equal(caption.start,plan.t);assert.equal(caption.name,plan.care?.day.list[0].who.name??"")
 await f.command({op:'pause'})
 for(let h=0;h<5;h++)await f.tick(false)
 await f.command({op:'open',id:home})
 assert.ok(!chapterView(f));assert.ok(!view().storyMemory)
 await f.command({op:'open',id})
 assert.ok(f.paused)
 assert.equal(view().storyMemory.watching.request,51)
 assert.equal(f.w.t,plan.t+12)
 await f.command({op:'pause'})
 for(let h=0;h<12;h++)await f.tick(false)
 assert.ok(f.paused)
 const {last}=chapterView(f)
 assert.deepEqual(last.summary,plan.with)
 if(tale!=='letter')assert.deepEqual(last.lives,plan.care.with)
 if(tale==='grain')assert.deepEqual(last.air,plan.air.with)
 if(tale==='letter')assert.deepEqual(last.wind,plan.wind)
 const e=await load()
 assert.deepEqual(chapterView(e).last,last)
 await e.tick(false)
 assert.equal(chapterView(e),undefined)
})
test('旁观可以保存，主动中止后重新进同一世界不会继续倒数',{skip:!installed},async t=>{
 const {g,id,home,load}=await play(t,'grain',false)
 await g.tick(false)
 await g.command({op:'open',id:home})
 await g.command({op:'open',id})
 assert.equal(chapterView(g).watching.cast,false)
 await g.command({op:'stopOmenWatch'})
 const q=await load()
 assert.ok(!chapterView(q)&&!q.followingOmen&&!q.stopAt)
 assert.ok(!(await q.db("list")).worlds.some(x=>x.ribbon))
})

test('从地图看到下一天，暂停与自动停车不改变居民，也能中途放开时间',async t=>{
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate())
 await g.init()
 g.cfg={}
 await g.command({op:'rivers',automatic:false,name:' 回家 ',seed:753,play:'sandbox',map:'strait',landscape:'banks'})
 const id=g.id
 assert.equal(g.w.title,'回家')
 await assert.rejects(g.command({op:'watchDay',fid:g.fid-1}),/时间/)
 const watch=()=>g.command({op:'watchDay',fid:g.fid})
 await watch()
 assert.equal(g.status().dayEnd,24)
 await assert.rejects(watch(),/观察/)
 for(let k=0;k<12;k++)await g.tick(false)
 await g.command({op:'stopAtMenu'})
 await g.command({op:'stopAtMenu'})
 assert.ok(g.paused)
 assert.equal(g.w.t,12)
 await g.command({op:'pause'})
 for(let k=0;k<12;k++)await g.tick(false)
 assert.equal(g.w.t,24)
 assert.equal(g.status().dayEnd,undefined)
 assert.ok(g.paused)
 const day=await g.db('daybook',{fid:g.fid})
 assert.equal(day.span,24)
 assert.ok(day.cast.length)
 assert.equal(day.writes,g.w.river.agency.counts.writes)
 const after=JSON.stringify(g.w)
 await watch()
 await g.command({op:'freeTime'})
 assert.equal(g.status().dayEnd,undefined)
 assert.ok(!g.paused)
 await g.command({op:'stopAtMenu'})
 assert.equal(JSON.stringify(g.w),after)
 await watch()
 await g.command({op:'open',id:1})
 assert.equal(g.status().dayEnd,undefined)
 assert.notEqual(g.id,id)
 await g.command({op:'open',id})
 assert.equal(g.w.t,24)
 assert.ok(g.paused)
})

test('暴雨、追信和长时间挂机不会被普通的一天提前截住',async t=>{
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate())
 await g.init()
 g.cfg={}
 await g.command({op:'rivers',play:'guardian',map:'strait',guard:1,seed:753,automatic:false})
 for(const f of ['idle','stopAt','followingOmen','rainWatch']){
  const old=g[f];g[f]=f==='idle'?Date.now()+60000:1
  await assert.rejects(g.command({op:'watchDay',fid:g.fid}),/观察/)
  assert.equal(g.status().dayEnd,undefined)
  g[f]=old
 }
 await g.command({op:'watchDay',fid:g.fid})
 await g.command({op:'idle',minutes:0})
 assert.equal(g.status().dayEnd,undefined)
 assert.ok(g.paused)
})

test('送粮当小时分支保留粮食和人，不再出现新的开篇选择，原世界仍在跟看',{skip:!installed},async t=>{
 const {g,id,view}=await play(t,'grain')
 await g.command({op:'stopAtMenu'})
 const start=g.w.t
 const warehouses=()=>Object.entries(g.w.build).filter(([,b])=>b.kind==='store').map(([p,b])=>[+p,b.stock])
 assert.ok(warehouses().length)
 const grain=structuredClone(warehouses()),people=g.w.people.map(x=>[x.id,x.p,x.food,x.bag])
 await g.command({op:'save'})
 const saved=(await g.db('list')).saves[0]
 assert.ok(saved?.id)
 const fid=g.fid
 for(const c of [{op:'restore',id:saved.id},{op:'fork',fid}]){
  await g.command(c)
  assert.notEqual(g.id,id)
  assert.equal(g.w.t,start)
  assert.ok(g.paused&&g.w.offline)
  assert.deepEqual(warehouses(),grain)
  assert.deepEqual(g.w.people.map(x=>[x.id,x.p,x.food,x.bag]),people)
  assert.ok(!view().tale&&!g.w.storyValley&&!g.followingOmen&&!chapterView(g))
  await g.command({op:'open',id})
  assert.equal(view().tale.id,'grain')
  assert.ok(chapterView(g)?.watching?.cast)
 }
})
