import assert from 'node:assert/strict'
import test from 'node:test'
import {startingValley} from '../core/origins.mjs'
import {openWorld} from '../core/rivers.mjs'
import {marketSite} from '../core/market-sites.mjs'
import {terrain} from '../core/atlas.mjs'
import {item,xy} from '../core/web/land.js'
import {Game} from '../core/game.mjs'

test('点选故乡前看到的是这张图的实物地点与库存，地图、年景和人数都按本次开局取值',()=>{
 for(const [i,landscape] of ['delta','steppe','ridge','banks'].entries()){
  const opts={landscape,seed:756+i,dual:i===0,rainMode:i%2===0?'lean':'wind'}
  const a=startingValley(opts)
  const w=openWorld({...opts,guard:opts.dual?1:3,play:i%2?'guardian':'league',offline:true})
  assert.equal(a.villages.length,opts.dual?2:3)
  assert.equal(a.width*a.height,a.squares.length)
  for(let i=0;i<a.squares.length;i++){
   const p=xy(i%a.width+104,113+Math.floor(i/a.width))
   assert.equal('0123456789ABCDEFG'.indexOf(a.squares[i]),terrain(w,p))
   assert.equal(a.features[i],({bean:'b',rock:'s',tree:'t'})[item(w,p)]||' ')
  }
  for(const v of a.villages){
   const b=w.tribes[v.id],{stock,wood,stone}=w.build[b.p]
   const tiles=marketSite(w,b,[]).terrain.spots
   assert.equal(xy(v.x+104,v.y+113),b.p)
   assert.deepEqual([v.name,v.stock,v.wood,v.stone],[b.name,stock,wood,stone])
   assert.deepEqual([v.open,v.rocks,v.trees],[tiles.plot?.n||0,tiles.stone?.n||0,tiles.wood?.n||0])
  }
 }
})

test('预览不必载入、修改或暂停当前世界，不向外发送消息',async()=>{
 const msgs=[]
 const x={id:42,send:y=>msgs.push(y),preview:{state:{t:77}},async materialize(){throw Error('不能载入')}}
 const c={op:'startValley',world:42,ticket:97,dual:false,seed:950,landscape:'ridge',rainMode:'steady'}
 await Game.prototype.command.call(x,c)
 assert.equal(x.preview.state.t,77)
 assert.equal(msgs[0].startingValley.ticket,97)
 assert.equal(msgs[0].startingValley.villages.length,3)
 for(const clone of [{seed:-1},{seed:20.5},{landscape:'new'},{dual:0},{seed:1e8}]){
  await assert.rejects(()=>Game.prototype.command.call(x,{...c,...clone}))
 }
 assert.equal(msgs.length,1)
})
