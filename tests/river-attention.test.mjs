import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {chooseReview,recentLanes} from '../core/attention.mjs'
import {openWorld} from '../core/rivers.mjs'
import {automaticState,nextReview} from '../core/automation.mjs'
import {discern} from '../core/divinity.mjs'

function seed(){
 const w=openWorld({play:'guardian',seed:753,offline:false})
 w.t=100
 const [a,b,d]=w.people
 Object.assign(a,{hp:77,food:15,bag:0,refuge:{v:0,count:1,meals:0,life:a.life,attempts:[{t:w.t,choices:[{i:9}],food:15,hp:77,known:2}]}})
 Object.assign(b,{dead:true,cause:'饥饿'})
 Object.assign(d,{hp:25,food:8})
 w.requests=[b,d].map((v,i)=>({key:i+1,id:v.id,life:v.life,cause:'饥饿',t:w.t-5,impact:i===0?418:98}))
 const list=[]
 const game=Object.assign(Object.create(Game.prototype),{w,id:25,cfg:{key:'stub'},budget:{total:1,cap:40,entries:[],reserve:0},generate:c=>list.push(c)})
 return {w,a,b,d,game,list}
}

test('正在找退路的居民能赶在死亡复盘之前思考，旧档按原顺序运行',()=>{
 const {w,a,b,game,list}=seed()
 assert.equal(nextReview(w).id,b.id)
 game.auto()
 assert.equal(list[0].id,a.id)
 assert.equal(list[0].job.role,'退路')
 w.river.schema=10;w.t+=4
 game.auto()
 assert.equal(list[1].id,b.id)
})
test('已饱腹、自带粮、已结束或已死的旅人不再占用紧急思考机会',()=>{
 for(const op of [a=>a.food=61,a=>a.bag=1,a=>a.refuge.attempts[0].end=100,a=>a.dead=true]){
  const {w,a,game,list}=seed();op(a);game.auto()
  assert.notEqual(list[0].lane,'退路')
  w.offline=true;w.t+=6
  game.auto();assert.equal(list.length,1)
 }
})
test('同一世界内不同事情轮到机会，切档和手动调用不能干扰排队',()=>{
 const {game,w,d,b}=seed()
 const rows=game.budget.entries,receipt={world:25,auto:true,trigger:{at:99,lane:'退路'}}
 rows.push({...receipt,world:26},{...receipt,auto:false},{...receipt,trigger:{at:110,lane:'身后'}})
 assert.deepEqual(recentLanes(game),[])
 rows.push(receipt)
 assert.equal(chooseReview(w,0,recentLanes(game)).id,d.id)
 rows.push({...receipt,trigger:{at:100,lane:'生计'}})
 assert.equal(chooseReview(w,0,recentLanes(game)).id,b.id)
})
test('渡口急难优先，重复上报不给同一事故插队',()=>{
 const {game,w,d,list}=seed()
 d.fordReports=[{t:96}]
 Object.assign(w.requests[1],{cause:'渡口断供',keep:true,impact:78})
 game.auto()
 assert.equal(list[0].job.role,'行路')
 game.budget.entries.push({world:25,auto:true,trigger:{at:99,lane:'渡口'}})
 assert.notEqual(chooseReview(w,0,recentLanes(game)).lane,'渡口')
})
test('花费和忙碌状态可见，洞察前不透露个人思考的具体问题',()=>{
 const {game,w,a}=seed()
 game.budget.entries=[{world:25,auto:true,amount:.003,label:'复盘 · 退路',trigger:{id:a.id,at:98,reason:'饥饿',life:a.life}}]
 game.thinking=game.budget.entries[0].trigger;game.busy=true
 let s=automaticState(game)
 assert.equal(s.last.amount,.003)
 assert.equal(s.thinking,0)
 assert.deepEqual(s.last.trigger,{at:98})
 assert.ok(!JSON.stringify(s).includes('退路'))
 discern(w,a.id);s=automaticState(game)
 assert.equal(s.thinking,a.id);assert.equal(s.last.trigger.reason,'饥饿')
})
