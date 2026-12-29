import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorld} from '../core/rivers.mjs'
import {revive} from '../core/world.mjs'
import {shoal,chooseBank,tryBank,castLine,learnByWater} from '../core/fishery.mjs'
import {pauseChoice,pauseRecipe,viewShorePause} from '../core/shore-pause.mjs'
import {hash,season} from '../core/web/land.js'
import {riverPage} from '../core/river-view.mjs'
import {run} from '../core/rules.mjs'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)

function edge(){
 // Fix only physical conditions and previous plans, not decisions, feedback
 // or a release-world result. A young pupil and teacher can stand here too.
 const w=openWorld({seed:753,play:'guardian',offline:true},72)
 w.river.schema=73;w.t=12
 let p=31768
 for(;p<35000;p++){
  w.tiles[p]=2;w.tiles[p+1]=4
  if(shoal(w,p)&&p%256<241)break
 }
 assert.ok(p<35000)
 const q=p+1,[a,b]=w.people
 for(const x of [a,b])Object.assign(x,{p:q,from:q,sight:4,memory:[{k:'water',p,t:w.t}],age:201,bag:0,wood:2,food:11,water:70,hp:90,
  hand:{job:{draft:{name:'小斧',wood:2},hours:1},known:[],made:0},parents:[],links:{},trait:'探索'})
 const plan=(more={},who=a)=>tryBank(w,who,{a:who,e:{},action:'探索',...more})
 const after=()=>{
  a.act='探索';a.from=a.p;a.food=Math.max(0,a.food-1.1)
  w.t++
  a.memory[0].t=w.t
 }
 const learn=()=>{
  assert.equal(plan().angling,undefined)
  after()
  const z=plan()
  assert.equal(z.angling,0)
  assert.equal(z.shorePause.v,1)
  return z
 }
 function roll(wins){
  do{w.t++}while(season(w.t)==='冬'||(wins?hash(w.seed+3409,p,w.t)>=.04:hash(w.seed+3409,p,w.t)<.95))
  a.memory[0].t=w.t
  const z=plan()
  assert.equal(z.target,p)
  castLine(w,z);learnByWater(w,[z])
  return z
 }
 return {w,a,b,p,q,plan,after,learn,roll}
}
test('只有本人探索落空且制具没有进展，才形成这条临时做法',()=>{
 for(const mutate of [
  ({a})=>a.act='跋涉',({a})=>a.bag=1,({a})=>a.food=32,({a})=>a.life++,
  ({a})=>a.hand.job.hours++,({a})=>a.hand.job={hours:1},({a})=>a.from++,
  ({w})=>w.t++,({w})=>w.river.shoreTrial='held',({w})=>w.river.schema=72,
 ]){
  const x=edge()
  assert.equal(x.plan().angling,undefined)
  x.after();mutate(x)
  assert.equal(x.plan().angling,undefined)
  assert.ok(!viewShorePause(x.a))
 }
 const {a,b,learn}=edge()
 learn()
 assert.equal(viewShorePause(a).v,1)
 assert.ok(!viewShorePause(b))
})
test('自己尝试，自己用餐后才学回访。失败、赠予和传闻不生成收获',()=>{
 const {w,a,p,learn,roll,plan}=edge()
 learn()
 const previous=structuredClone(a.hand.job)
 const count=shoal(w,p).n
 roll(false)
 assert.equal(a.fishing.last.ok,false)
 assert.equal(viewShorePause(a).v,1)
 assert.equal(a.wood,2)
 const target=plan()
 a.food+=12
 w.river.ice[p]={end:w.t+1}
 castLine(w,target)
 assert.equal(viewShorePause(a).v,1)
 assert.equal(remaining(a),0)
 function remaining(person){return viewShorePause(person).meals}
 delete w.river.ice[p]
 a.food=8
 roll(true)
 assert.equal(a.food,46)
 assert.equal(remaining(a),1)
 assert.equal(shoal(w,p).n,count-1)
 assert.equal(a.wood,2)
 assert.deepEqual(a.hand.job,previous)
 assert.equal(viewShorePause(a).v,2)
 const old=w.t
 a.p+=10;a.food=5;w.t+=10;a.memory=[]
 const trip=plan()
 assert.equal(trip.visit,p)
 assert.equal(trip.seen,old)
 assert.equal(trip.shorePause.v,2)
 assert.ok(trip.shorePause.input.earned)
 // Secret, remote depletion cannot change the remembered route.
 w.river.fishing.spots[p].left=0
 assert.equal(plan().visit,p)
 a.fishing.places[0].teacher=2
 assert.equal(plan().visit,undefined)
})
test('捕获使用真实鱼群和旧渔具，不挪制具材料；优先级、冰封与旧世界保持有效',()=>{
 const {w,a,p,learn,roll,plan}=edge()
 learn();roll(false)
 for(const [owner,key,v] of [
  ...['duty','guide','load','supplyTrip','seedTrip','project','construction','boatJob','exchange','suggestion','bag'].map(k=>[a,k,1]),
  [w,'fixedRoutines',true],[w.river,'schema',72],[w.river.ice,p,{end:w.t+10}],[a,'age',89],[a,'food',12],
  [a,'water',31],[a,'refuge',{life:a.life,attempts:[{}]}],[a,'footmarks',{life:a.life,trip:{}}],[a,'wayfinding',{trip:{}}],
  [a.memory[0],'source',4],[a.memory[0],'t',w.t-1],[a,'scared',w.t],[a,'avoidUntil',w.t],[w,'t',504],
 ]){
  const value=owner[key];owner[key]=v
  assert.equal(plan().angling,undefined,String(key))
  if(value===undefined)delete owner[key];else owner[key]=value
 }
 for(const key of ['policyChoice','emergency','cooperate','commitment','returning','guided','foe','farmJob','sleeping','breather'])
  assert.equal(plan({[key]:true}).angling,undefined,key)
 for(const action of ['取粮','觅食'])assert.equal(plan({action}).angling,undefined)
 a.policy={name:'先探路'}
 const z={a,e:{},action:'探路',target:p+2,policyChoice:true}
 assert.equal(chooseBank(w,a,z),z)
 delete a.policy
 a.fishing.gear[1]=3
 const h=plan()
 assert.equal(h.angling,1)
 castLine(w,h)
 assert.equal(a.wood,2)
 assert.equal(a.fishing.gear[1],2)
 assert.equal(a.hand.job.hours,1)
})
test('个人日记与新旧程序可复核，受限模式须先洞察，传闻不会泄露',()=>{
 const {w,a,p,learn,roll}=edge()
 learn();roll(true)
 const ask={page:'学法',id:a.id}
 assert.equal(riverPage(w,ask).shorePause,undefined)
 w.river.gods[1].insights[a.id]={at:w.t,until:w.t+1,life:a.life}
 const state=riverPage(w,ask).shorePause
 assert.equal(state.v,2)
 assert.equal(state.first.meal,p)
 const x=Array.from({length:8},(_,i)=>({visible:!!(i&1),urgent:!!(i&2),earned:!!(i&4)}))
 const rows=a.hand.shore.rows
 assert.deepEqual(state.lessons.map(c=>c.code),[pauseRecipe(rows.slice(0,1)),pauseRecipe(rows)])
 const choices=[state.lessons[0].prior,...state.lessons.map(e=>e.code)].map(c=>run('xs=>xs.map('+c+')',x))
 for(let i=0;i<=2;i++)assert.deepEqual(choices[i],x.map(sample=>pauseChoice(rows.slice(0,i),sample)))
 state.lessons.length=0
 assert.equal(viewShorePause(a).lessons.length,2)
 w.t+=2
 assert.equal(riverPage(w,ask).shorePause,undefined)
})
test('死亡和复活遵守玩家自选记忆，失忆后不会拿老粮票或照搬前世的空跑',()=>{
 for(const memory of ['none','skills','all']){
  const {w,a,learn,roll}=edge()
  learn();roll(true)
  a.dead=true;a.deathT=w.t
  a.hand.job.hungry={t:w.t,life:a.life,p:a.p}
  assert.ok(revive(w,a,{p:'here',hp:90,cost:0,times:1,memory},'test'))
  const m=viewShorePause(a)
  assert.ok(!a.hand?.job?.hungry)
  if(memory==='none'){assert.equal(m,undefined);continue}
  assert.equal(m.v,2)
  assert.equal(m.meals,memory==='all'?1:0)
  assert.equal(m.lessons.length,memory==='all'?2:0)
  if(memory==='skills')assert.equal(a.fishing?.places,undefined)
 }
})
test('离线冻结不干预实况，按个人冻结也不改变旁人',()=>{
 const {w,a,b,p,plan,after}=edge()
 w.river.shoreTrial={id:a.id,life:a.life,mode:'held'}
 plan();plan({},b)
 after();b.food-=1;b.act='探索';b.memory[0].t=w.t
 assert.equal(plan().angling,undefined)
 assert.equal(plan({},b).angling,0)
 w.offline=false
 after()
 assert.equal(plan().target,p)
})
