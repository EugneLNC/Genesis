import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorld} from '../core/rivers.mjs'
import {neighbours,previousHelp,helpShown} from '../core/meal-circle.mjs'
import {riverPage} from '../core/river-view.mjs'
import {compileRefuge,refugePrompt} from '../core/refuge.mjs'

function setup(){
 const w=openWorld({play:'guardian',offline:true})
 const [a,b,c]=w.people
 w.t=130
 for(const v of [a,b,c]){
  Object.assign(v,{age:240,food:4,hp:100,bag:0,p:21530,trait:'探索',parents:[],links:{}})
 }
 Object.assign(b,{p:21531,food:86,bag:1,trait:'互助'})
 return {w,a,b,c,pass:(...people)=>neighbours(w,people.map(a=>({a,action:'探索'})))}
}
test('求助在两人均移动后结算，一次交接给一人，同一份粮不能再领',()=>{
 const {w,a,b,c,pass}=setup()
 a.lastTransit={t:w.t,result:'排队',wait:11}
 pass(a,b,c)
 assert.equal(a.food,48)
 assert.equal(c.food,4)
 assert.equal(b.bag,0)
 assert.equal(w.river.mutual.queue,1)
 assert.equal(w.river.mutual.given,1)
 const x=riverPage(w,{page:'营造'}).mutual
 assert.equal(x.rows[0].ask,a.id)
 assert.equal(x.rows[0].wait,11)
 assert.ok(!JSON.stringify(x).includes('trust'))
 assert.deepEqual(previousHelp(a,100),[{at:130,wait:11,result:'获赠'}])
 const r=JSON.parse(JSON.stringify(w))
 r.t++
 neighbours(r,r.people.slice(0,3).map(a=>({a})))
 assert.equal(r.river.mutual.given,1)
})
test('外出运货、给家人送饭、离开听力范围、快断粮、护幼与敌对者均不交粮',()=>{
 for(const option of ['load','duty','service','far','child','low','hostile','guide','active','dead']){
  const {w,a,b,c}=setup()
  const q={a:b}
  if(option==='load')b.load={p:a.p}
  if(option==='duty')b.duty=4
  if(option==='service')q.toFamily=c
  if(option==='far')b.p++
  if(option==='child'){b.youngest=c.id;c.age=87}
  if(option==='low')b.food=52
  if(option==='hostile')b.links[a.id]={hate:77,trust:72}
  if(option==='guide')a.guide={intent:'wait'}
  if(option==='active')q.e={action:'休息'}
  if(option==='dead')a.dead=true
  neighbours(w,[{a},q])
  assert.equal(b.bag,1,option)
  assert.equal(a.food,4,option)
 }
})
test('旧日受助者会还人情，拒绝后记住一天，换一世不携带上一世的决定',()=>{
 const {w,a,b,c,pass}=setup()
 b.trait='储备'
 pass(a,b)
 assert.equal(helpShown(w).refused,1)
 b.trait='互助'
 w.t+=9
 pass(a,b)
 assert.equal(w.river.mutual.offers,1)
 w.t+=16
 pass(a,b)
 assert.equal(w.river.mutual.given,1)
 w.t+=20
 a.food=85;a.bag=1;a.trait='储备';a.links={}
 b.food=3
 pass(b,a)
 assert.equal(helpShown(w).returned,1)
 assert.equal(b.food,47)
 a.life++
 assert.deepEqual(previousHelp(a,0),[])
})
test('申请复盘时只带本人实际求助的结果，不传对方的性格和私下判断',()=>{
 const {w,a,b,pass}=setup()
 pass(a,b)
 a.refuge={life:a.life,v:0,attempts:[{t:w.t,seen:w.t-4,food:4,hp:100,known:7,choices:[]}]}
 const job={life:a.life,id:a.id,t:w.t,v:0}
 const msg=JSON.parse(refugePrompt(w,job)[1])
 assert.deepEqual(msg.路上实际求助,[{at:130,wait:0,result:'获赠'}])
 assert.ok(!JSON.stringify(msg).includes(b.name))
 assert.equal(compileRefuge(msg.prior).length,128)
})
test('旧版世界和暂停自适应的对照没有额外捐粮',()=>{
 const {w,a,b,pass}=setup()
 w.river.schema=17;pass(a,b)
 w.river.schema=18;w.fixedRoutines=true;pass(a,b)
 assert.equal(helpShown(w),null)
 assert.equal(b.bag,1)
})
