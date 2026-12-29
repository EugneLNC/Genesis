import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {sky,wildRegrowth,weatherDelta} from '../core/rain.mjs'
import {cycle} from '../core/farm.mjs'
import {run} from '../core/rules.mjs'
import {rainCrop,verifyCrop,writeSowing,readStubble,consultClouds} from '../core/season-school.mjs'
import {riverPage} from '../core/river-view.mjs'
import {step} from '../core/sim.mjs'
import {seen} from '../core/knowledge.mjs'
import {discern} from '../core/divinity.mjs'

process.env.GENESIS_ENV='test-results/rivers/climate/disabled'
delete process.env.DEEPSEEK_API_KEY
const create=rainMode=>openWorld({play:'guardian',seed:751,rainMode,offline:true})
test('先固定地貌和村民，再换天气与野果。指令种下的豆子不被减粮',()=>{
 const a=create('steady'),b=create('wind'),c=create('lean')
 const beans=w=>Object.values(w.items).filter(x=>x==='bean').length
 assert.equal(beans(a),beans(b))
 assert.ok(beans(c)<beans(a))
 assert.equal(wildRegrowth(a,a.focus,72),72)
 assert.equal(sky(a,a.focus),undefined)
 for(const w of [b,c]){
  assert.deepEqual(w.people,a.people)
  assert.deepEqual(w.tiles,a.tiles)
  assert.deepEqual(w.build,a.build)
  w.items[w.focus]='bean'
  for(let i=0;i<12;i++)sky(w,w.focus)
  assert.equal(w.items[w.focus],'bean')
  const p=w.people[0].p,page=riverPage(w,{page:'地块',p})
  assert.equal(seen(w,w.people[0],w.people).here.weather,page.rain.sky)
  assert.equal(page.area.find(r=>r[0]===p)[12],page.rain.sky)
 }
})
test('背风山脊只挡下风处，在相同的风向和雨带下改变降水',()=>{
 const w=create('wind'),p=128*256+92
 let tested=0
 for(let t=0;t<480;t+=24){
  w.t=t
  for(let u=-7;u<=7;u++)w.tiles[p+u]=4
  const normal=sky(w,p),dir=normal.wind==='东风'?1:-1
  w.tiles[p-dir]=7
  assert.deepEqual(sky(w,p),normal)
  w.tiles[p+dir]=7
  const hill=sky(w,p)
  assert.ok(hill.lee)
  assert.ok(!hill.rain||normal.rain)
  if(!hill.rain&&normal.rain)tested++
  assert.ok(wildRegrowth(w,p,72)>=60)
 }
 assert.ok(tested>0)
})
test('旱地覆田可以保持土中水分。水涝按真实小时计，单个暴雨时刻不能毁田',()=>{
 const w=create('lean')
 let p=w.focus-25
 for(let dx=-3;dx<=3;dx++)for(let dy=-3;dy<=3;dy++)w.tiles[p+dx+dy*256]=4
 w.river.soil[p]=10
 w.build[p]={kind:'field',seeded:true,stock:0,moisture:22,crop:'wheat',growth:0,growing:{t:0}}
 while(w.t<480&&!sky(w,p).dry)w.t+=24
 assert.ok(sky(w,p).dry)
 const second=structuredClone(w)
 second.build[p].mulch=1
 for(let i=0;i<16;i++){
  for(const m of [w,second]){cycle(m);m.t++}
 }
 const field=w.build[p],covered=second.build[p]
 assert.equal(field.growing.weather.dry,16)
 assert.equal(covered.growing.weather.water,16)
 assert.equal(weatherDelta(field.growing.weather,'wheat'),-1)
 assert.equal(weatherDelta(field.growing.weather,'bean'),0)
 assert.equal(weatherDelta({rain:1,dry:0,flood:1,hours:52},'bean'),0)
 assert.equal(weatherDelta({rain:26,dry:0,flood:26,hours:52},'bean'),-1)
})
test('学习只依据到过的地块，反例会收窄判断，成绩差的两种作物都不再坚持',()=>{
 const loss={t:1,short:true,flags:8,p:44,loss:'缺水',crop:'wheat'}
 const good={t:4,short:false,flags:9,p:44,loss:'',crop:'wheat'}
 const again={t:7,short:true,flags:8,p:44,loss:'缺水',crop:'bean'}
 const once=writeSowing([loss])
 const except=writeSowing([loss,good])
 const dropped=writeSowing([loss,good,again])
 assert.equal(rainCrop(once,8,'wheat'),'bean')
 assert.equal(rainCrop(except,9,'wheat'),'wheat')
 assert.equal(rainCrop(dropped,8,'wheat'),'wheat')
 for(const program of [once,except,dropped]){
  const table=verifyCrop(program.source,run)
  for(let i=0;i<512;i++)assert.equal(table[i],rainCrop(program,i&255,i<256?'bean':'wheat')==='bean'?'1':'0')
 }
 const w=create('wind'),a=w.people[0],p=a.p
 w.t=24
 const b={last:{weather:{dry:40,flood:0},flags:8,crop:'wheat',n:2,t:22,span:52,delta:-2}}
 readStubble(w,a,p,b)
 readStubble(w,a,p,b)
 assert.equal(a.rainBook.observations.length,1)
 assert.ok(!w.people[1].rainBook)
 const look=()=>riverPage(w,{page:'学法',id:1,p}).rainBook
 assert.equal(look(),undefined)
 discern(w,1)
 assert.equal(look().v,1)
})
test('风雨年重新载入后接着推演，雨带与耕地不漂移',async t=>{
 const w=create('wind')
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate())
 await g.init(w)
 for(let i=0;i<30;i++)await g.tick(false)
 await g.checkpoint()
 const b=await g.db('load'),a=structuredClone(g.w)
 for(let i=0;i<28;i++)for(const world of [a,b]){step(world);world.pending=[]}
 assert.deepEqual(a.river.rain,b.river.rain)
 assert.deepEqual(sky(a,a.focus),sky(b,b.focus))
 assert.equal(JSON.stringify(a.build),JSON.stringify(b.build))
})