import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {settleFarm} from '../core/farm.mjs'
import {abandoned,recallFarm,considerLand,landLedger} from '../core/reclamation.mjs'
import {startCensus} from '../core/demography.mjs'
import {plan} from '../core/world.mjs'
import {riverPage} from '../core/river-view.mjs'
import {discern} from '../core/divinity.mjs'

function sample(){
 const w=openWorld({play:'guardian',offline:true}),p=30000,a=w.people[0],d=w.people[1]
 startCensus(w)
 w.t=50;w.tiles[p]=4;w.river.soil[p]=4
 const b=w.build[p]={kind:'field',clan:2,crop:'wheat',stock:2,moisture:40,growth:99,seeded:true,harvests:0,
   last:{t:40,n:2,span:49,crop:'wheat',stress:0}}
 const g=Object.assign(w.civic.groups[2],{members:[],emptySince:2,extinct:true})
 for(const x of [a,d])Object.assign(x,{p,food:23,bag:0,wood:1,memory:[{k:'farm',t:50,p}]})
 return {w,p,a,b,g,d}
}
test('仓空、失联、离散未满两天、村民归来均不能使田地无主',()=>{
 const {w,b,g,p,a}=sample()
 for(const change of [{members:[14]},{members:[],emptySince:3},{extinct:false,emptySince:0}]){
  Object.assign(g,change)
  assert.equal(abandoned(w,b),false)
  assert.equal(settleFarm(w,a,p,'拾穗'),false)
 }
 assert.equal(b.stock,2);assert.equal(a.bag,0)
 g.extinct=true
 w.river.schema=10
 assert.equal(abandoned(w,b),false)
 assert.equal(landLedger(w),undefined)
 delete w.river
 assert.equal(landLedger(w),undefined)
})
test('拾穗者必须走到田间，一人一份，余量耗尽不能重复结算，也不冒领耕作经验',()=>{
 const {w,b,p,a,d}=sample()
 assert.equal(plan(w,a,[]).action,'拾穗')
 a.p=p+1
 settleFarm(w,a,p,'拾穗');assert.equal(b.stock,2)
 a.p=p
 assert.ok(settleFarm(w,a,p,'拾穗'))
 assert.equal(settleFarm(w,a,p,'拾穗'),false)
 assert.ok(settleFarm(w,d,p,'拾穗'))
 assert.equal(b.stock,0);assert.equal(a.bag+d.bag,2);assert.equal(b.harvests,1)
 assert.equal(b.seeded,false);assert.equal(b.last.gleaned,true);assert.equal(d.cultivation,undefined)
 assert.equal(landLedger(w).gathered,2)
 assert.equal(riverPage(w,{page:'地块',p}).land.events.length,2)
 assert.equal(riverPage(w,{page:'营造'}).land.stock,0)
 assert.equal(riverPage(w,{page:'学法',id:a.id}).glean,undefined)
 discern(w,a.id)
 assert.equal(riverPage(w,{page:'学法',id:a.id}).glean.portions,1)
})
test('记住的是上次离开时的余粮，远处不知已空，走近才放弃，复活不沿用前世的捷径',()=>{
 const {w,b,p,a,d}=sample()
 settleFarm(w,a,p,'拾穗');settleFarm(w,d,p,'拾穗')
 a.bag=0;a.p=p+10;w.t+=6
 assert.equal(recallFarm(w,a).p,p)
 a.life++;assert.equal(recallFarm(w,a),undefined)
 a.life--;a.p=p+2
 assert.equal(recallFarm(w,a),undefined)
 assert.equal(a.glean.misses,1)
 a.p=p+10;b.stock=1
 assert.equal(recallFarm(w,a),undefined)
})
test('复耕须亲眼观察，重查归属、成员资格和成本，同一块地只能结算一次',()=>{
 const {w,b,p,a,d,g}=sample()
 settleFarm(w,a,p,'拾穗');settleFarm(w,d,p,'拾穗')
 a.food=80;d.food=82;a.memory[0].t--
 assert.equal(considerLand(w,a),undefined)
 a.memory[0].t++
 assert.equal(considerLand(w,a).action,'复耕')
 g.members=[10];assert.equal(settleFarm(w,a,p,'复耕'),false)
 g.members=[];a.wood=0;assert.equal(settleFarm(w,a,p,'复耕'),false)
 a.wood=1;a.tribe=3;assert.equal(settleFarm(w,a,p,'复耕'),false)
 a.tribe=1;assert.ok(settleFarm(w,a,p,'复耕'))
 assert.equal(settleFarm(w,d,p,'复耕'),false)
 assert.deepEqual([a.wood,a.bag,d.wood,d.bag,b.seeded,b.clan,b.custody.previous],[0,0,1,1,true,1,2])
 const l=landLedger(w)
 assert.deepEqual([l.claimed,l.seed,l.timber,l.vacant],[1,1,1,0])
})
test('无人照料的圈舍中必须还有活畜，余粮先用于喂养',()=>{
 const {w,b,p,a}=sample()
 Object.assign(b,{kind:'pen',stock:0,feed:0,flock:[],animal:'sheep'})
 a.food=80;a.bag=1
 assert.equal(settleFarm(w,a,p,'接养'),false)
 b.flock=[{}];assert.ok(settleFarm(w,a,p,'接养'))
 assert.equal(b.feed,1);assert.equal(a.bag,0);assert.equal(b.clan,1)
})
