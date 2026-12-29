import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,center} from '../core/sim.mjs'
import {add,tick,death,revive} from '../core/world.mjs'
import {bond,socialStep} from '../core/social.mjs'
import {households} from '../core/demography.mjs'
import {dist} from '../core/web/land.js'

test('a crowd keeps rotating sight order, unrecorded kin and current enemy lives',()=>{
 const w=fresh('empty',753)
 w.t=5
 for(const delta of [0,1,-1,-256,6])w.tiles[center+delta]=4
 const mother=add(w,'human',center)
 const left=add(w,'human',center-1,[mother]),right=add(w,'human',center+1,[mother])
 // Siblings know their kin even if no relation entry has survived.
 for(const a of [mother,left,right])delete a.links
 for(let i=0;i<130;i++)add(w,'human',center+[0,0,0,1,-256,6][i%6])
 const bucket=a=>((a.p&255)>>3)+(a.p>>11)*32
 function check(){
  const live=w.people.filter(a=>!a.dead),shift=(w.t+1)%live.length
  const order=live.slice(shift).concat(live.slice(0,shift)).sort((a,b)=>bucket(a)-bucket(b))
  let seen=0
  tick(w,(_,a,others)=>{
   const want=order.filter(b=>b!==a&&dist(a.p,b.p)<=5)
   assert.deepEqual(others.map(b=>b.id),want.map(b=>b.id))
   seen++
   return {a,e:{},target:a.p,action:'休息',commitment:true,breather:true}
  })
  assert.equal(seen,live.length)
 }
 check()
 assert.ok(mother.tribe&&mother.tribe===left.tribe&&left.tribe===right.tribe)
 const [a,b,c]=w.people.slice(9,12)
 for(const foe of [b,c])bond(w,a,foe,0,-30,80,'争端').enemyLife=foe.life
 const others=[b,c,...w.people.filter(r=>r!==a&&r!==b&&r!==c)]
 assert.equal(socialStep(w,a,others,[]).foe,b)
 death(w,b,'决斗')
 assert.ok(revive(w,b,{p:center,hp:94,times:1,cost:0,memory:'none'},'rebirth'))
 assert.equal(socialStep(w,a,others,[]).foe,c)
 death(w,c,'争斗')
 check()
})

test('care on opposite corners counts the same residents, excluding births in this hour',()=>{
 const w=fresh('empty',751)
 w.river={};w.demography={births:0,peak:0,blocks:{}}
 for(let i=0;i<410;i++){
  const base=i<2||i>=10&&i%4<2?0:65535
  const p=i<10?base:base===0?i%14:65535-i%14
  w.tiles[p]=4
  const a=add(w,i>8&&i%5===0?'deer':'human',p)
  if([0,1,4,5].includes(i)){a.age=500;a.home=base;w.build[base]={kind:'home'}}
  else if(i%4===1)a.home=base
  if(i>8&&i%13===0)a.dead=true
 }
 // Both pairs meet at hour 125 with this seed.
 w.t=125
 const actors=w.people.slice(),pairs=[[actors[0],actors[1]],[actors[4],actors[5]]]
 households(w,actors,a=>pairs.find(([x])=>x===a)?.slice(1)||[],add,410)
 assert.equal(w.demography.births,2)
 const p=actors.filter(x=>x.kind==='human'&&!x.dead).map(x=>x.home??x.p)
 for(const u of pairs.flat()){
  assert.equal(u.care.rooms,p.filter(q=>q===u.p).length)
  assert.equal(u.care.block,p.filter(q=>dist(q,u.p)<=11).length)
 }
})
