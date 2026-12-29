import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {tile,dist} from '../core/web/land.js'
import {surveyDrought,canalIntact,openCanal,irrigation,irrigate,finishWater,intakeReceipt} from '../core/canals.mjs'
import {usedRoad,damageRoad} from '../core/works.mjs'
import {serviceCandidate,repairPlan,repairAction} from '../core/boats.mjs'
import {closeTerm,usedTechnology,runContest,scoreboard} from '../core/ages.mjs'

const play=landscape=>openWorld({seed:753,play:'guardian',landscape,offline:true})
const p=30000
function plain(){
 const w=play('steppe')
 for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)w.tiles[p+i+256*j]=4
 w.t=100
 return w
}
test('四个流域从相同的人、居所及储备开始，改变河道、山口和水土',()=>{
 const towns=w=>[w.people.map(a=>[a.id,a.name,a.p,a.tribe]),Object.values(w.civic.groups).map(g=>[g.p,w.build[g.p].stock,w.build[g.p].wood,w.build[g.p].stone])]
 const w=play('banks')
 for(const style of ['delta','ridge','steppe']){
  const z=play(style)
  assert.deepEqual(towns(z),towns(w))
  assert.notDeepEqual(z.tiles,w.tiles)
  assert.ok(z.people.every(a=>tile(z,a.p)>=3&&tile(z,a.p)<7))
 }
 assert.throws(()=>play('unknown'))
})
test('水渠必须实地勘察、避开岩峰。冻泉停灌、化冻复流，收成只按实际收获记录',()=>{
 const w=plain(),a=w.people[0],r=w.river
 const crop=w.build[p]={kind:'field',seeded:true,moisture:13,stock:0,growing:{}}
 w.build[p-1]={kind:'field'}
 const spring=p+3
 w.tiles[spring]=2;w.tiles[p+2]=7
 a.p=p+1;a.sight=5
 a.memory=[{k:'farm',p,t:w.t},{k:'water',p:spring,t:w.t,source:2}]
 assert.equal(surveyDrought(w,[a]),undefined,'转述不能代替亲自勘察')
 a.memory[1].source=0
 a.memory[1].t-=13
 assert.equal(surveyDrought(w,[a]),undefined)
 a.memory[1].t=w.t
 const cut=surveyDrought(w,[a])
 assert.equal(cut.who,a.id)
 assert.equal(cut.affected,2)
 assert.ok(!cut.path.includes(p+2)&&cut.path.every((q,i)=>!i||dist(q,cut.path[i-1])===1))
 const j={...cut,kind:'修渠',g:a.tribe,by:a.id,id:101,uses:0,benefits:0,observations:[],status:'落成'}
 assert.ok(canalIntact(w,j))
 const barrier=j.path[2]
 r.roads[barrier]=1
 assert.equal(canalIntact(w,j),false)
 delete r.roads[barrier]
 r.pendingWorks={101:r.works.length}
 r.works.push(j);openCanal(w,j)
 assert.equal(irrigation(w,p-1),true)
 assert.equal(irrigation(w,p-5),false)
 assert.equal(irrigate(w,p,crop,true,false),false)
 assert.equal(irrigate(w,p,crop,false,true),false)
 w.tiles[spring]=3;r.ice[spring]=2
 assert.equal(irrigate(w,p,crop,false,false),false)
 w.tiles[spring]=2;delete r.ice[spring]
 assert.equal(irrigate(w,p,crop,false,false),true)
 assert.equal(j.hours,1);assert.equal(j.uses,0)
 crop.last={}
 finishWater(w,p,crop,10)
 assert.equal(crop.last.channel,j.id)
 damageRoad(w,barrier,'暴雨冲断')
 assert.equal(j.status,'损毁')
 assert.equal(irrigation(w,p-1),false)
 assert.equal(crop.ditch,undefined)
 // The water used before the breach remains part of this harvest.
 intakeReceipt(w,p,crop,a,2)
 assert.equal(j.uses,1);assert.equal(j.benefits,2)
})
function boat(){
 const w=plain(),[a,b]=w.people,r=w.river,group=w.civic.groups[a.tribe]
 const j={p,path:[p,p+1],kind:'渡船',id:501,g:a.tribe,by:b.id,end:1,crew:[b.id],
  contributions:{[b.id]:2},lives:{[b.id]:b.life},status:'落成',uses:0,benefits:0,observations:[]}
 for(const q of j.path){r.ferries[q]={ix:r.works.length,id:j.id};w.tiles[q]=3}
 r.works.push(j)
 for(const actor of [a,b]){
  actor.p=p-1;actor.hand={known:[1]};actor.age=102;actor.hp=100;actor.food=100;actor.water=95
  actor.bag=actor.stone=actor.wood=0
 }
 const cross=(...cells)=>{for(const q of cells){w.t++;usedRoad(w,a,q);a.p=q}}
 return {w,a,b,group,j,cross}
}
test('登船、掉头、在船上复活均不算抵达。目睹示范并完成三趟后才可独立修船',()=>{
 const {w,a,b,group,j,cross}=boat()
 cross(p,p-1,p,p+1)
 a.life++;cross(p+2)
 assert.equal(j.uses,0)
 a.duty=27;a.load='旧麦袋'
 cross(p+1,p,p-1)
 assert.equal(j.uses,1)
 assert.equal(j.benefits,0)
 w.civic.parties.push({id:27,lead:a.id,left:true,stage:'送往',cargo:{food:2}})
 cross(p,p+1,p+2)
 assert.equal(j.benefits,1)
 assert.equal(a.boatSkill[j.id].practiced,undefined)
 b.dead=true
 delete a.duty
 a.bag=1
 cross(p+1,p,p-1)
 assert.equal(j.uses,3)
 assert.equal(j.benefits,2)
 assert.equal(j.apprentices[0].by,b.id)
 assert.equal(a.boatSkill[j.id].practiced,w.t)
 w.t=197;a.wood=1
 serviceCandidate(w,group,j)
 assert.equal(j.keeper,a.id)
 const z=repairPlan(w,a,{})
 assert.equal(z.action,'整修渡船')
 repairAction(w,a,z,()=>{})
 assert.equal(a.wood,0)
 assert.equal(j.upkeep,1)
 assert.equal(a.boatJob,undefined)
 assert.equal(j.repairs[0].id,a.id)
})
test('没有传授者就算反复渡河也不能称为船工，护卫不重复计算领队的货物',()=>{
 const {w,a,b,j,cross}=boat()
 b.p=p+24
 a.duty=45
 w.civic.parties.push({id:45,lead:b.id,left:true,stage:'回程',cargo:{wood:4}})
 for(let i=0;i<3;i++)cross(p,p+1,p+2,p+1,p,p-1)
 assert.equal(j.uses,6)
 assert.equal(j.benefits,0)
 assert.equal(a.boatSkill[j.id].practiced,undefined)
})

test('水利、航运、铜作需要相同两个聚落持续普及，轮换第三地无法顶替',()=>{
 for(const kind of ['航运','水利','铜作']){
  const w=play('banks'),r=w.river
  const row=g=>({g,practitioners:2,canTeach:true,units:3,changed:true})
  for(const towns of [[1,2],[1,3],[1,2],[1,2],[1,2]]){
   for(let i=1;i<=3;i++){
    w.t+=48
    const change=closeTerm(w,{[kind]:i===3?towns.map(row):null})
    if(w.t<720)assert.equal(change,undefined)
   }
  }
  assert.equal(r.history.length,1)
  assert.equal(r.history[0].change,kind)
  assert.equal(r.history[0].result,'无霸主')
  assert.deepEqual(r.history[0].evidence.map(t=>t.t),[432,576,720])
 }
})
test('实际航运考核要求跨日、分工、活着的船工和实物，造船本身不授予时代',()=>{
 function tried({cargo=1,absent=false,separate=true,multiple=true}={}){
  const w=play('delta')
  // Two communities use the same number of boats. Vary one condition at a time.
  for(let round=0;round<3;round++){
   const base=144*round
   for(const g of Object.values(w.civic.groups).slice(0,2)){
    const [first,next,teacher]=g.members
    w.t=base+1
    const receipt={site:g.p,project:6,delivered:cargo,tutor:teacher}
    usedTechnology(w,g.id,'航运',first,2,'船夫',false,0,receipt)
    if(separate)w.t+=24
    usedTechnology(w,g.id,'航运',next,1,multiple?'商旅':'船夫',false,0,receipt)
    if(absent)w.people[teacher-1].life++
   }
   for(const p of [48,96,144]){
    w.t=base+p;runContest(w)
    if(w.t===48)assert.equal(scoreboard(w).checkpoints.航运.end,144)
   }
  }
  return w.river
 }
 for(const args of [{cargo:0},{absent:true},{separate:false},{multiple:false}])assert.equal(tried(args).history.length,0)
 const r=tried()
 assert.equal(r.history[0].change,'航运')
 assert.equal(r.history[0].end,432)
 assert.equal(r.history[0].evidence[0].groups[0].days,2)
 assert.deepEqual(r.age.progress,{})
})
