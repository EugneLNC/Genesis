import {test} from 'node:test'
import assert from 'node:assert/strict'
import {run} from '../core/rules.mjs'
import {openWorld} from '../core/rivers.mjs'
import {revive,death,tick} from '../core/world.mjs'
import {planReturn,settleReturn,returnView,returnChoice,returnRecipe} from '../core/footmarks.mjs'
import {riverPage} from '../core/river-view.mjs'
import {discern} from '../core/divinity.mjs'
import {xy} from '../core/web/land.js'
const p=xy(120,120)
function fixture(){
 const w=openWorld({landscape:'ridge',seed:866,play:'guardian',offline:true},49);w.t=100
 const a=w.people[0],b=w.people[1]
 Object.assign(a,{food:11,water:80,sight:4,p,from:p,bag:0})
 const z={a,action:'探索',target:p+1,e:{}}
 const sight={k:'house',t:w.t,p:p+1,stock:7,building:'store',source:0}
 a.memory=[sight]
 const pick=(over={},others=[])=>planReturn(w,a,{...z,...over},others)
 const away=()=>{
  a.p=p+12;a.memory=[];a.from=a.p;w.t++
 }
 return {a,b,w,z,pick,away}
}
test('没有消息时不查全图，有空仓新见闻时不追旧消息。旧版行为不变',()=>{
 const {a,w,pick,away}=fixture()
 const real=w.build
 w.build=new Proxy({},{get:()=>{throw Error('全知')}})
 w.river.schema=48
 assert.ok(!pick()&&!a.footmarks)
 w.river.schema=49
 assert.equal(pick(),undefined)
 away()
 assert.equal(pick().target,p+1)
 a.p=p+1;w.t++
 a.memory=[{k:'house',p:p+1,t:w.t,stock:0,source:0,building:'store'}]
 assert.equal(pick(),undefined)
 assert.equal(a.footmarks.missed,1)
 assert.ok(!a.footmarks.seen.depot)
 away()
 assert.equal(pick(),undefined)
 w.build=real
})
test('家庭只传亲自领粮地点，陌生人、旧闻、转述和远处喊话无效',()=>{
 const {a,b,w,pick}=fixture()
 a.memory=[];a.parents=[b.id];a.links={};b.links={}
 Object.assign(b,{p:p+2,receipts:[{p:p+10,n:9,t:89}],memory:[{k:'house',t:98,p:p+12,stock:10}]})
 assert.equal(pick({},[b]),undefined)
 b.p=p+1
 b.receipts[0].t=-100
 assert.equal(pick({},[b]),undefined)
 b.receipts[0].t=90
 a.parents=[]
 b.parents=[]
 assert.equal(pick({},[b]),undefined)
 a.parents=[b.id]
 assert.equal(pick({},[b]).target,p+10)
 assert.equal(a.footmarks.seen.relative.by,b.id)
 b.receipts[0].p=p+20
 assert.equal(a.footmarks.seen.relative.p,p+10)
 assert.ok(!a.memory.length&&!a.footmarks.seen.depot&&!returnView(a).seen)
 const c=w.people[2]
 Object.assign(c,{parents:[a.id],food:34,water:80,sight:4,p:p+1,memory:[],bag:0})
 assert.equal(planReturn(w,c,{a:c,action:'探索',e:{}},[a]),undefined)
 assert.ok(!c.footmarks.seen.relative)
})
test('优先原本的食物去处和指定行动，不许挤掉别的任务',()=>{
 const {a,w,pick,away}=fixture()
 pick();away()
 for(const action of ['取粮','进食','摸鱼','捕鱼','觅食','饮水','交接','探路'])assert.equal(pick({action}),undefined)
 for(const key of ['policyChoice','emergency','cooperate','commitment','guided','foe'])assert.equal(pick({[key]:true}),undefined)
 for(const k of ['bag','guide','duty','supplyTrip','study','exchange','seedTrip']){
  const old=a[k]
  a[k]=k==='study'?{check:true}:1
  assert.equal(pick(),undefined)
  a[k]=old
 }
 w.fixedRoutines=true
 assert.equal(pick(),undefined)
 w.fixedRoutines=false
 assert.equal(pick().action,'觅食')
})
function teach(v){
 const {a,w,pick,away}=v
 pick();away()
 a.food=11
 let plan=pick()
 assert.ok(plan.foodTrail)
 for(let step=0;step<11;step++){
  if(step){
   w.t++
   if(a.p-p-1<=a.sight)a.memory=[{k:'house',t:w.t,p:p+1,stock:6,building:'store',source:0}]
   plan=pick({action:'取粮'})||{a,action:'取粮'}
  }
  a.from=a.p;a.p--
  settleReturn(w,plan,a.food)
 }
 a.lastTransit={t:w.t,p:a.p,kind:'store',result:'排队',action:'取粮',delta:0}
 settleReturn(w,{a,action:'取粮'},11)
 assert.equal(a.footmarks.claimed,0)
 w.t++
 a.food=55;a.from=a.p
 a.lastTransit={t:w.t,p:a.p,kind:'store',result:'完成',action:'取粮',delta:-1}
 settleReturn(w,{a,action:'取粮'},10)
 assert.equal(a.footmarks.claimed,1)
}
test('直到柜台真领到才改写下一次出发条件。新条件可执行，冻结学习不影响既有路标',()=>{
 for(const held of [false,true]){
  const v=fixture(),{w,a,away,pick}=v
  w.river.holdReturnLearning=held
  teach(v)
  const s=a.footmarks
  assert.equal(s.version,held?0:1)
  const xs=Array.from({length:128},(_,i)=>({store:!!(i&1),family:!!(i&2),field:!!(i&4),far:!!(i&8),old:!!(i&16),urgent:!!(i&32),last:!!(i&64)}))
  assert.deepEqual(run('xs=>xs.map('+returnRecipe(s.rules)+')',xs),xs.map(x=>returnChoice(s.rules,x)))
  away()
  a.food=27
  assert.equal(!!pick(),!held)
  assert.equal(s.early,held?0:1)
 }
})
test('死亡记中断，复活时遵守记忆等级。技能里不保留坐标、亲人和上回经历',()=>{
 for(const memory of ['none','skills','all']){
  const v=fixture(),{w,a,pick,away}=v
  teach(v);away();a.food=27;pick()
  w.tiles[a.p]=4
  death(w,a,'饥饿')
  assert.equal(a.footmarks.rows.at(-1).result,'没能回来')
  assert.ok(!a.footmarks.trip)
  assert.equal(revive(w,a,{memory,cost:0,times:1,p:'here',hp:80},99),true)
  if(memory==='none')assert.ok(!a.footmarks)
  else{
   const s=a.footmarks
   assert.equal(s.life,a.life)
   assert.equal(s.version,1)
   assert.ok(!s.trip)
   if(memory==='all')assert.equal(s.rows.length,2)
   else assert.deepEqual([s.seen,s.rows,s.changes,s.proof],[{},[],[],[]])
  }
 }
})

test('重新路过同一块没收成的田或相邻农田，不能把上回扑空变成新的补给线索',()=>{
 const {a,w,pick,away}=fixture()
 w.build[p+1]={kind:'field',stock:5}
 w.build[p+2]={kind:'field',stock:5}
 a.food=11
 a.memory=[{k:'farm',p:p+1,t:w.t,source:0}]
 a.act='探索'
 assert.equal(pick(),undefined)
 away()
 assert.equal(pick(),undefined)
 w.t+=8
 assert.equal(pick().target,p+1)
 w.t++
 a.p=p+5
 a.food=11
 a.memory=[{k:'farm',p:p+1,t:w.t,source:0}]
 assert.equal(pick(),undefined)
 assert.equal(a.footmarks.missed,1)
 for(const shift of [1,2]){
  a.p=p+4
  w.t++
  a.memory=[{k:'farm',p:p+shift,t:w.t,source:0}]
  assert.equal(pick(),undefined)
  away();w.t+=7
  assert.equal(pick(),undefined)
 }
 assert.equal(a.footmarks.tried,1)
 // New direct information about a real granary overrides the empty field.
 a.p=p+3
 w.t++
 a.memory=[{k:'house',p:p+1,t:w.t,stock:6,building:'store',source:0}]
 pick()
 away()
 assert.equal(pick().target,p+1)
})
test('接到直接食物线索后回到普通觅食，实际吃上也不能冒充粮仓交付',()=>{
 const {a,w,pick,away}=fixture()
 pick();away()
 const job=pick()
 a.from=a.p
 a.p--
 settleReturn(w,job,34)
 w.t++
 assert.equal(pick({action:'觅食',emergency:true}),undefined)
 a.food=79
 a.lastTransit={t:w.t,p:p+1,kind:'bridge',action:'取粮',result:'完成',delta:0}
 settleReturn(w,{a,action:'觅食'},34)
 assert.equal(a.footmarks.claimed,0)
 assert.equal(a.footmarks.nearby,0)
 assert.equal(a.footmarks.rows[0].result,'途中另寻')
})

test('只认眼前有真实收成的田。远方田地、转述、空田和亲属仅仅路过都不产生返程锚点',()=>{
 const {w,a,b,pick,away}=fixture()
 const visited=[]
 w.build=new Proxy({[p+1]:{kind:'field',stock:0},[p+2]:{kind:'field',stock:4,clan:77}},{get:(t,k)=>{visited.push(Number(k));return t[k]}})
 a.memory=[1,2,3,10].map(d=>({p:p+d,t:w.t,k:'farm',source:+(d===3)}))
 a.parents=[b.id]
 b.p=p+1
 assert.equal(pick({},[b]),undefined)
 assert.deepEqual(visited,[p+1,p+2])
 assert.deepEqual(a.footmarks.seen,{})
 away()
 assert.equal(pick(),undefined)
})

test('一张旧收据能提示复查空仓，不能谎称有粮，也不能同一张凭据无限回头',()=>{
 for(const left of [0,5]){
  const {a,w,away,pick}=fixture()
  away()
  a.receipts=[{p:p+1,t:w.t-90,n:left}]
  a.memory=[{k:'house',building:'store',p:p+1,stock:0,t:w.t-23}]
  const world=w.build
  w.build=new Proxy({},{get:()=>{throw Error('偷看远仓')}})
  assert.equal(pick(),undefined)
  w.t++
  assert.equal(pick(),undefined)
  a.food=0
  const route=pick()
  assert.equal(route.target,p+1)
  assert.equal(route.action,'觅食')
  assert.ok(route.reason.includes('以前')||route.reason.includes('曾领'))
  assert.equal(a.memory[0].stock,0)
  w.build=world
  w.t+=9
  a.p=p+5
  a.memory[0].t=w.t
  assert.equal(pick(),undefined)
  assert.equal(a.footmarks.missed,1)
  away()
  w.t+=64
  assert.equal(pick(),undefined)
  a.receipts[0].t=w.t-30
  a.food=0
  assert.equal(pick().target,p+1)
 }
})

test('第二次提前回去没找到饭，收窄到近路。保留第一桩经历，并能直接执行修订前后的条件',()=>{
 const v=fixture(),{w,a,pick,away}=v
 teach(v);away();a.food=27;a.p=p+17
 const s=a.footmarks
 assert.equal(pick().target,p+1)
 assert.equal(s.early,1)
 w.t+=12
 a.p=p+5
 a.memory=[]
 assert.equal(pick(),undefined)
 assert.equal(s.version,2)
 const [first,last]=s.changes
 assert.equal(last.prior,first.code)
 assert.equal(last.early,false)
 const near={store:true,far:false},far={store:true,far:true}
 assert.equal(run(last.prior,far),true)
 assert.equal(run(last.code,far),false)
 assert.equal(run(last.code,near),true)
 assert.equal(returnChoice(s.rules,near),true)
 assert.equal(returnChoice(s.rules,far),false)
 assert.equal(last.cause,'到场没找到吃的')
 assert.equal(s.claimed,1)
 assert.equal(s.missed,1)
 assert.equal(riverPage(w,{page:'学法',id:a.id}).footmarks,undefined)
 discern(w,a.id)
 const info=riverPage(w,{page:'学法',id:a.id}).footmarks
 assert.equal(info.code,last.code)
 assert.equal(info.changes.length,2)
 info.changes[0].v=101
 assert.equal(s.changes[0].v,1)
})
test('只有离线复盘能暂缓指定人、指定生涯、指定小时的第一步，不能改变正常世界',()=>{
 for(const [offline,field] of [[true,'id'],[true,'life'],[true,'t'],[true,null],[false,null]]){
  const {w,a,pick,away}=fixture()
  pick();away()
  w.offline=offline
  const hold=w.river.holdReturnStart={t:w.t,id:a.id,life:a.life}
  if(field)hold[field]++
  if(offline&&!field){
   assert.equal(pick(),undefined)
   assert.equal(a.footmarks.tried,0)
   w.t++
  }
  assert.equal(pick().target,p+1)
 }
})
test('从没在回来的路上吃过苦的居民，只在眼前没食物、确实很饿时才愿意折返',()=>{
 const {a,pick,away}=fixture()
 pick();away()
 for(const food of [53,36,35,18,12]){
  a.food=food
  assert.equal(pick(),undefined)
 }
 a.food=11
 assert.equal(pick().target,p+1)
 assert.equal(a.footmarks.early,0)
})

test('失败的回头路会使下一次少走一趟，但不能白等到连折返时间都没了',()=>{
 const {a,w,away,pick}=fixture()
 pick();away()
 assert.equal(pick().target,p+1)
 a.p=p+5
 a.memory=[]
 w.t+=8
 assert.equal(pick(),undefined)
 const s=a.footmarks
 assert.equal(s.version,1)
 assert.equal(s.changes[0].early,false)
 a.p=p+2
 w.t++
 a.memory=[{k:'house',building:'store',stock:8,t:w.t,p:p+1,source:0}]
 pick()
 away()
 a.food=10
 assert.equal(pick(),undefined)
 assert.equal(s.deferred,1)
 assert.equal(s.waits[0].p,p+1)
 assert.equal(s.waits[0].v,1)
 const x={store:true,urgent:true,last:false}
 assert.equal(run(s.changes[0].prior,x),true)
 assert.equal(run(s.changes[0].code,x),false)
 assert.equal(run(s.changes[0].code,{...x,last:true}),true)
 a.food=4
 w.t++
 assert.equal(pick().target,p+1)
 assert.equal(s.deferred,1)
})
test('分粮发生在结算之后也要记在当天。家人送饭、邻人送饭、仓前帮取不能算自领',()=>{
 for(const mode of ['家人送饭','路上分粮','仓前代领']){
  const {a,b,w,z,away,pick}=fixture()
  pick();away()
  const plan=pick()
  a.p=p+3
  a.food=44
  if(mode==='家人送饭')a.fed=(a.fed||0)+1
  if(mode==='路上分粮')a.assistance={life:a.life,events:[{t:w.t,result:'获赠',other:b.id}]}
  if(mode==='仓前代领'){
   a.assistedAt=w.t
   a.lastTransit={t:w.t,result:'同行捎粮',kind:'store',by:b.id,p:p+1,action:'取粮',delta:0}
  }
  settleReturn(w,plan)
  const s=a.footmarks
  assert.equal(s.rows[0].help.kind,mode)
  assert.equal(s.rows[0].result,'附近获赠')
  assert.equal(s.helped,1)
  assert.equal(s.claimed,0)
  assert.equal(s.nearby,0)
  assert.equal(!!s.seen.village,mode==='家人送饭')
  const where=a.p
  a.p=p+20
  w.t++
  settleReturn(w,z)
  if(mode==='家人送饭')assert.equal(s.seen.village.p,where)
 }
})

test('同一张收据，近来常在湿地跋涉的人会多留时间，也不会隔着山偷看地形或仓储',()=>{
 const {a,w,away,pick}=fixture()
 away()
 const world=w.build
 w.build=new Proxy({},{get:()=>{throw Error('窃取远处路况')}})
 a.receipts=[{p:p+1,t:w.t-64,n:5}]
 a.p=p+17
 a.from=a.p
 a.food=0
 a.hp=90
 a.act='跋涉'
 for(let i=0;i<6;i++){
  pick({action:'饮水'})
  w.t++
 }
 assert.ok(a.footmarks.pace.slow>=5)
 assert.equal(pick(),undefined)
 // No new news about food. A recent streak of actual strides changes
 // the traveller's estimate, never the true cost of the unseen road.
 a.act='探索'
 a.from=a.p-1
 for(let i=0;i<16;i++){
  w.t++
  pick({action:'饮水'})
 }
 w.t++
 assert.equal(pick().target,p+1)
 assert.ok(a.footmarks.trip.estimated>=16&&a.footmarks.trip.estimated<23)
 w.build=world
})
test('田里有收成的亲眼记录，到场时将超过一天就不应当靠它折返',()=>{
 const {a,w,pick,away}=fixture()
 a.act='探索'
 w.build[p+1]={kind:'field',stock:8}
 a.memory=[{k:'farm',p:p+1,t:w.t,source:0}]
 pick()
 away()
 w.t+=12
 assert.equal(pick(),undefined)
 assert.equal(a.footmarks.tried,0)
})

test('二手见闻替换普通记忆后，仍记得自己亲眼见空的仓。新的一次领粮可以纠正判断',()=>{
 const {a,w,pick,away}=fixture()
 a.receipts=[{t:w.t-48,n:5,p:p+1}]
 a.memory[0].stock=0
 pick()
 away()
 w.t+=30
 a.memory=[{k:'house',building:'store',source:7,t:w.t-5,p:p+1,stock:9}]
 assert.equal(pick(),undefined)
 a.receipts[0].t=w.t-25
 assert.equal(pick().target,p+1)
})

test('旧退路程序有几小时会显示探索。正在执行搜寻时不另立行程，也不抢先复写下个目标',()=>{
 const {a,w,away,pick}=fixture()
 pick();away()
 a.refuge={life:a.life,attempts:[{t:w.t-3,choices:[{t:w.t-3,how:'搜寻'}]}]}
 assert.equal(pick(),undefined)
 assert.equal(a.footmarks.tried,0)
 a.refuge.attempts[0].end=w.t
 assert.equal(pick().target,p+1)
 w.t++
 a.refuge.attempts.push({t:w.t,choices:[]})
 assert.equal(pick({returning:{goal:p+90}}),undefined)
 assert.equal(a.footmarks.rows[0].result,'另有求生计划')
 assert.equal(a.footmarks.version,0)
 assert.equal(a.footmarks.missed,0)
})
test('路上接到指引，当小时其他任务的移动不能算进自己的探路里',()=>{
 const {a,w,pick,away}=fixture()
 pick();away()
 pick()
 a.from=a.p
 a.p++
 settleReturn(w,{a,action:'探索',guided:true,target:p+90})
 assert.equal(a.footmarks.rows[0].steps,0)
 assert.equal(a.footmarks.rows[0].result,'另有求生计划')
 assert.equal(a.footmarks.version,0)
})

function sober(){
 const f=fixture()
 f.w.river.schema=63
 f.a.memory=[]
 f.a.receipts=[{p:p+11,t:63,n:3}]
 return f
}
test('63 只看曾经有余粮的凭证。最后一份粮、看见过收成和访客来过都不能让人赌上性命',()=>{
 const {w,a,pick}=sober()
 a.receipts[0].n=0
 a.food=0
 assert.equal(pick(),undefined)
 a.footmarks.seen={depot:{p:p+11,t:62,k:'depot'},fields:{p:p+8,t:92,k:'fields'},village:{p:p+7,t:94,k:'village'}}
 w.build=new Proxy({},{get:()=>{throw Error('偷看远仓')}})
 assert.equal(pick(),undefined)
 a.receipts[0].n=1
 assert.equal(pick().target,p+11)
 assert.equal(a.footmarks.trip.k,'receipt')
})
test('63 亲人报信必须能在消息发生当天赶到，不能覆盖本人后来看空或领空的仓',()=>{
 const {a,b,w,pick}=sober()
 Object.assign(a,{parents:[b.id],links:{}})
 Object.assign(b,{links:{},p:p+1,receipts:[{p:p+9,t:84,n:5}]})
 a.receipts=[]
 assert.equal(pick({},[b]),undefined)
 b.receipts[0].t=91
 a.receipts=[{p:p+9,t:96,n:0}]
 assert.equal(pick({},[b]),undefined)
 b.receipts[0].t=97
 a.footmarks.emptyReceipt=[{p:p+9,t:98}]
 assert.equal(pick({},[b]),undefined)
 b.receipts[0].t=99
 assert.equal(pick({},[b]).target,p+9)
 assert.equal(a.footmarks.trip.by,b.id)
 assert.equal(w.t,100)
})
test('63 空仓纠正以抵达当天为准。一条发生在旧线索和实际扑空之间的较新消息也不能重开',()=>{
 const {a,w,pick}=sober()
 assert.ok(pick())
 a.p=p+8;w.t++
 a.memory=[{k:'house',p:p+11,building:'store',t:w.t,stock:0}]
 assert.equal(pick(),undefined)
 assert.equal(a.footmarks.avoid.t,101)
 a.p=p;w.t=151;a.memory=[]
 a.food=0
 a.receipts=[{p:p+11,t:95,n:5}]
 assert.equal(pick(),undefined)
 a.receipts[0].t=105
 assert.equal(pick().target,p+11)
})
test('63 过远的去处和旧饭票都留给其他求生判断。走到时已过四天也算过期',()=>{
 const {a,pick}=sober()
 a.food=0
 a.receipts[0].t=17
 assert.equal(pick(),undefined)
 a.receipts[0].t=18
 assert.ok(pick())
 assert.equal(a.footmarks.trip.estimated,14)
})
test('63 已收豆子和本人已进食各凭实据，不能把路人分粮算成自己采食，也不靠同小时混合进食学错',()=>{
 for(const kind of ['豆子','混吃','另得','装包','捕鱼','领取']){
  const {a,w,pick}=sober()
  const z=pick()
  const r=a.footmarks.trip
  a.p=p+8
  const before=a.food
  if(['豆子','混吃'].includes(kind)){r.shared={t:w.t,by:7};a.food+=44}
  if(kind==='混吃'||kind==='领取'){
   z.action='取粮';z.storeAt=r.p
   a.food+=45;z.returnAte=45
   a.lastTransit={t:w.t,kind:'store',action:'取粮',p:r.p,delta:-1,result:'完成'}
  }
  if(kind==='另得')a.food+=44
  if(kind==='装包'){
   a.bag=1
   z.forageAt=r.p
   a.food+=44
   a.fed=(a.fed||0)+1
  }
  if(kind==='捕鱼'){
   a.food+=38
   Object.assign(z,{action:'捕鱼',angling:0,returnAte:38})
   a.act='捕到鱼'
  }
  settleReturn(w,z,before)
  const s=a.footmarks,x=s.rows.at(-1)
  assert.equal(x.result,({豆子:'附近获赠',混吃:'同一时收到多份补给',另得:'补给来源未核实',装包:'附近获赠',捕鱼:'附近吃上',领取:'领到粮'})[kind])
  assert.equal(s.claimed,Number(kind==='领取'))
  assert.equal(s.nearby,Number(kind==='捕鱼'))
  assert.equal(s.helped,Number(['豆子','混吃','装包'].includes(kind)))
  assert.equal(s.version,0)
  if(kind==='混吃')assert.deepEqual(x.sources.map(t=>t.kind),['本人取粮','同伴赠豆'])
  if(kind==='豆子')assert.equal(x.help.by,7)
 }
})
test('63 离线可以单独停用返程做对照，线上不会响应检查开关',()=>{
 const {w,pick}=sober()
 w.river.returnTrial='without'
 assert.equal(pick(),undefined)
 w.offline=false
 assert.equal(pick().target,p+11)
})

test('63 完整结算同伴递豆与本人觅食。进包、真正吃下、多一餐分别留证',()=>{
 for(const kind of ['只受赠','装包','同时吃','自己吃','自己领']){
  const {a,b,w,pick}=sober()
  const goal=pick().target
  const share=['只受赠','装包','同时吃'].includes(kind)
  const raw=kind==='装包'?19:11
  const action=kind==='只受赠'?'休息':kind==='自己领'?'取粮':'觅食'
  w.t=105
  w.tiles[goal]=4
  w.tiles[goal+1]=4
  if(kind==='自己领')w.build[goal]={kind:'store',stock:5,clan:a.tribe}
  else{delete w.build[goal];w.items[goal]='bean'}
  Object.assign(a,{p:goal,from:goal,food:raw,bag:0})
  Object.assign(b,{p:goal+1,from:goal+1,bag:1,food:80,trait:'互助'})
  a.footmarks.trip.steps=5
  tick(w,(world,x)=>x===a?{a:x,target:x.p,action,emergency:true,e:{}}:{
   a:x,target:x.p,action:'休息',e:{},commitment:true,friend:share&&x===b?a:undefined
  })
  const s=a.footmarks,last=s.rows.at(-1)
  assert.equal(b.bag,share?0:1,kind)
  assert.equal(a.bag,Number(kind==='装包'),kind)
  assert.equal(last.result,({只受赠:'附近获赠',装包:'附近获赠',同时吃:'同一时收到多份补给',自己吃:'附近吃上',自己领:'领到粮'})[kind],kind)
  assert.equal(last.sources.length,kind==='同时吃'?2:1)
  assert.equal(last.help?.by,share?b.id:undefined)
  assert.equal(s.version,Number(!share))
  if(kind==='自己领')assert.equal(w.build[goal].stock,4)
  if(kind==='装包')assert.equal(a.food,raw+44-1.1)
 }
})

function cross(schema=68){
 const v=sober(),{a,w,pick}=v
 w.river.schema=schema
 if(schema>=68)w.river.returnTrial='candidate'
 a.food=0;a.hp=80;a.effort=0
 a.receipts=[{p:p+14,n:4,t:37}]
 a.memory=[{k:'house',building:'store',stock:0,source:0,p:p+14,t:65}]
 const visible=[p,p-1,p+1,p-256,p+256]
 for(const q of visible){w.tiles[q]=4;w.river.roads[q]=1}
 a.trail=[]
 return {...v,visible}
}
test('68 上次亲眼看空，够多走一格来回就先照常探索一次，只有一回',()=>{
 const {w,a,pick,visible}=cross()
 w.build=new Proxy({},{get:()=>{throw Error('不该知道此刻远仓库存')}})
 w.tiles=new Proxy(w.tiles,{get:(obj,key)=>{
  assert.ok(visible.includes(+key),'只能察看相邻地形')
  return obj[key]
 }})
 assert.equal(pick(),undefined)
 const s=a.footmarks,x=returnView(a)
 assert.equal(x.scouted,1)
 assert.equal(s.tried,0)
 assert.equal(s.version,0)
 assert.deepEqual([x.looks[0].round,x.looks[0].left,x.looks[0].scout],[2,2,true])
 x.looks[0].p=p
 assert.equal(s.looks[0].p,p+14)
 w.t++
 assert.equal(pick().target,p+14)
 assert.equal(s.scouted,1)
 assert.equal(s.looks[0].end,w.t)
 assert.ok(s.looks[0].result.includes('出发'))
 assert.equal(s.deferred,0)
})
test('68 根据本人状态、最近脚程和相邻地形估算来回，重路、没有新方向、生命不足都不拖延',()=>{
 for(const reason of ['受伤','湿地','腿累','熟路','慢行','歇脚']){
  const {a,w,pick,visible}=cross()
  if(reason==='受伤')a.hp=76
  if(reason==='湿地'||reason==='腿累'){
   for(const q of visible){
    w.river.roads[q]=0
    w.river.soil[q]=reason==='湿地'?9:8
   }
   if(reason==='腿累')a.effort=90
  }
  if(reason==='熟路')a.trail=visible.slice(1)
  if(reason==='慢行'){
   pick({action:'饮水'})
   a.footmarks.pace={moved:12,slow:4,t:w.t}
  }
  if(reason==='歇脚')a.restUntil=w.t
  assert.equal(pick()?.target,p+14,reason)
  assert.ok(!a.footmarks.scouted)
  if(reason==='湿地')assert.equal(a.footmarks.looks[0].round,4)
  if(reason==='腿累')assert.equal(a.footmarks.looks[0].round,3)
 }
})
test('68 看到别人的说法不冒充亲眼看空。新线索优先，等待与受赠不写成亲自取粮经验',()=>{
 const {a,w,pick}=cross()
 a.memory[0].source=9
 assert.equal(pick()?.target,p+14)
 assert.ok(!a.footmarks.looks)
 const v=cross()
 assert.equal(v.pick(),undefined)
 v.w.t++
 assert.equal(v.pick({action:'觅食'}),undefined)
 v.a.food=47;v.w.t++
 assert.equal(v.pick(),undefined)
 const s=v.a.footmarks
 assert.equal(s.looks[0].next,'觅食')
 assert.equal(s.looks[0].result,'后来饱腹回升')
 assert.equal(s.claimed,0)
 assert.equal(s.version,0)
 assert.equal(s.tried,0)
})
test('63 至 67 旧世界照旧，68 可以在离线实验精确切回旧判断',()=>{
 for(const rev of [63,64,65,66,67,68]){
  const {w,a,pick}=cross(rev)
  if(rev===68)w.river.returnTrial='v63'
  assert.equal(pick()?.target,p+14)
  assert.ok(!a.footmarks.looks)
 }
 for(const trial of ['v63','candidate','without',undefined]){
  const v=cross()
  v.w.offline=false;v.w.river.returnTrial=trial
  assert.equal(v.pick(),undefined)
  assert.ok(!v.a.footmarks.scouted&&!v.a.footmarks.trip)
 }
})
test('68 起实况拒绝已亲眼看空的旧票，之后本人又领到或家人有新回执才可以改道',()=>{
 for(const version of [68,69]){
  const {a,b,w,pick}=cross(version)
  delete w.river.returnTrial
  assert.equal(pick(),undefined)
  assert.equal(a.footmarks.tried,0)
  assert.ok(!a.footmarks.looks)
  const old=a.memory[0]
  a.footmarks.emptyReceipt=[{p:old.p,t:old.t}]
  a.memory=[{...old,stock:9,source:25,t:w.t-1}]
  assert.equal(pick(),undefined)
  a.receipts=[{p:old.p,t:old.t+2,n:4}]
  assert.equal(pick()?.target,old.p)
  assert.equal(a.footmarks.trip.k,'receipt')

  const trial=cross(version)
  delete trial.w.river.returnTrial
  trial.a.parents=[trial.b.id]
  trial.a.links={};trial.b.links={}
  trial.b.p=p+1
  trial.b.receipts=[{p:old.p,t:trial.w.t-3,n:4}]
  assert.equal(trial.pick({},[trial.b])?.target,old.p)
  assert.equal(trial.a.footmarks.trip.k,'relative')
  assert.equal(trial.a.footmarks.trip.by,trial.b.id)
  const guarded=cross(version)
  delete guarded.w.river.returnTrial
  guarded.a.memory=[]
  guarded.a.receipts=[{p:p+11,n:1,t:guarded.w.t-35}]
  assert.equal(guarded.pick()?.target,p+11)
 }
})
