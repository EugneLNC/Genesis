import test from 'node:test'
import assert from 'node:assert/strict'
import {callOut,answer,askLesson,invitation} from './field-seed-ask82.mjs'
import {run} from '../core/rules.mjs'
import {adviceProgram,replyFacts,closeAdvice,adoption} from './field-seed-counsel82.mjs'

const p=30040,source=p+6
const person=id=>({id,life:1,kind:'human',p,hp:100,food:25,water:90,bag:0,sight:5,memory:[],parents:[],links:{}})
const trust=()=>({friend:61,trust:66,hate:0,last:26,family:false})
function setup(options={},kind='领粮'){
 const a=person(1),b=person(2)
 a.links[2]=trust();b.links[1]=trust()
 const w={t:109,river:{schema:79,roads:{},soil:{}},build:{},tiles:{}}
 for(let i=p-2;i<=source;i++){w.tiles[i]=4;w.river.soil[i]=4}
 const s=askLesson({offer:true,trail:true,review:true,...options})
 s.start()
 const actor=()=>s.data().get(1),peer=()=>s.data().get(2)
 b.p=source;b.food=70;b.receipts=[{p:source,t:w.t,n:3}]
 if(kind==='捕捞'){
  b.p=source-1;b.act='捕到鱼';w.tiles[source]=1
  b.fishing={life:b.life,places:[{p:source,left:2,bank:b.p,t:w.t}]}
  s.observed(w,{a:b,action:'捕鱼',target:source,angling:0},32,0)
 }else if(kind==='田牧'){
  b.food=25;b.bag=1;w.build[source]={stock:2}
  s.observed(w,{a:b,action:'收割',target:source,farmJob:true},25,0)
  w.t++;b.food=70;b.bag=0
  s.observed(w,{a:b,action:'进食'},25,1)
 }else s.observed(w,{a:b,action:'取粮',storeAt:source,target:source},25,0)
 b.p=p+1;b.trail=[p+2,p+3,p+4,p+5,source]
 w.t=114
 function next({to=a.p-1,action='探索',neighbors=[b],gift=false,food=false,hold=false,plan={},before,act}={}){
  const z={a,action,e:{},target:to,...plan}
  const at=a.p,bag=a.bag
  s.considered(w,a,z,neighbors)
  s.slot(w,[z])
  before?.(a)
  const initial=a.food
  a.act=z.action
  const changed=z.breather?undefined:s.foot(w,z,to)
  if(!z.breather&&!hold)a.p=changed??to
  if(food){
   a.food+=45
   if(action==='取粮')z.storeAt=to
  }
  act?.(a,z)
  s.observed(w,z,initial,bag)
  if(gift)a.food+=20
  s.settled(w,z)
  w.t++
  return {at,p:a.p,changed,z}
 }
 return {w,a,b,s,actor,peer,next}
}
test('听到有余粮才考虑问路，错过机会又落空后才写条件，问话消耗一整步',()=>{
 const {a,b,w,actor,peer,next}=setup()
 assert.deepEqual(callOut(b,a,peer(),w.t),{kind:'领粮'})
 assert.deepEqual(answer(b,a,peer(),w.t,{offer:true,trail:true}),
  {by:2,life:1,t:114,kind:'领粮',land:4,when:109,toward:1,route:[1,1]})
 assert.equal(next().z.action,'探索')
 assert.equal(actor().v,0)
 const ask=next()
 assert.equal(ask.z.action,'打听来路');assert.equal(ask.at,ask.p)
 assert.equal(actor().v,1);assert.equal(actor().heard.done,true)
 const code=invitation(actor().rules)
 assert.equal(run(code,{trusted:true}),true)
 assert.equal(run(code,{trusted:false}),false)
 assert.equal(next().changed,p)
 assert.equal(next().changed,p+1)
 assert.equal(actor().heard.turns,2)
 assert.equal(next().changed,undefined)
 assert.equal(actor().personal.length,0)
})
test('看见与领到是分开的。只有亲见且在本地把相符来源吃下才记成功',()=>{
 const {a,w,next,actor}=setup()
 for(let i=0;i<4;i++)next()
 for(let i=p+2;i<=source;i++){
  a.memory=[{k:'house',stock:1,p:source,t:w.t}]
  const z={a,action:'取粮',target:source,e:{}}
  // Use explicit movement to stay within one cell through this fixture.
  if(i<source){
   const clock=w.t
   const step=next({to:source,action:z.action,hold:true})
   assert.equal(step.changed,undefined);a.p=i
   assert.equal(actor().heard.saw,118);assert.ok(clock>=118)
   assert.equal(actor().personal.length,0)
  }else next({to:source,action:z.action,food:true})
 }
 const trip=actor().actions[0]
 assert.equal(trip.saw,118);assert.equal(trip.ate,122)
 assert.equal(trip.why,'顺路亲自取得')
 assert.equal(actor().helpful.length,1)
})
test('对照问话同样停一步，只忽略回答。外来赠食不能冒充问路收益',()=>{
 for(const cost of [false,true]){
  const {w,a,next,actor}=setup({cost})
  next();assert.equal(next().z.action,'打听来路')
  const turn=next()
  assert.equal(turn.changed,cost?undefined:p);next()
  a.memory=[{k:'house',stock:1,p:source,t:w.t}]
  next({to:source,action:'取粮',hold:true,gift:true})
  assert.equal(actor().actions[0].why,'外来补给')
  assert.equal(actor().personal.length+actor().helpful.length,0)
 }
})
test('食物进了包还不算，听到的传言也不能充当自己亲见',()=>{
 const {b,a,w,peer,s}=setup({},'田牧')
 assert.equal(peer().personal[0].t,109)
 assert.equal(peer().personal[0].ate,110)
 assert.deepEqual(callOut(b,a,peer(),w.t),{kind:'田牧'})
 b.life=2
 assert.equal(callOut(b,a,peer(),w.t),undefined)
 b.memory=[{t:w.t,k:'house',stock:1,p:source,source:3}]
 b.bag=1
 s.observed(w,{a:b,action:'收割',target:b.p,farmJob:true},b.food,0)
 assert.equal(peer().personal.length,0)
 assert.equal(callOut(b,a,peer(),w.t),undefined)
})
test('换季、本人看见仓空、后续领完或有别的任务，均拒绝继续指路',()=>{
 const {a,b,w,peer}=setup()
 assert.equal(callOut(b,a,peer(),168),undefined)
 b.memory=[{p:source,t:112,k:'house',stock:0}]
 assert.equal(callOut(b,a,peer(),w.t),undefined)
 b.memory[0].source=3
 assert.deepEqual(callOut(b,a,peer(),w.t),{kind:'领粮'})
 b.policy={}
 assert.equal(callOut(b,a,peer(),w.t),undefined)
 delete b.policy
 peer().personal.push({...peer().personal[0],left:false,t:112,ate:112})
 assert.equal(callOut(b,a,peer(),w.t),undefined)
})
test('说话者可以拒绝。求助者不会照抄另一个人的路线记忆或已写策略',()=>{
 const {b,w,peer,a,next,actor}=setup()
 b.links[1].trust=8
 assert.equal(answer(b,a,peer(),w.t,{offer:true}),undefined)
 next();next()
 assert.equal(actor().heard.message,undefined)
 assert.equal(next().changed,undefined)
 assert.equal(actor().actions[0].why,'没有答复')
 a.life++;a.policy={id:9}
 next()
 assert.equal(actor().v,0);assert.equal(actor().asked.length,0)
 assert.equal(actor().personal.length,0)
})
test('只有照着线索走过但仍没吃到，才撤回先前的问路条件',()=>{
 for(const review of [false,true]){
  const {next,actor}=setup({review})
  next();next();next()
  for(let i=0;i<10;i++)next({hold:true,neighbors:[]})
  assert.equal(actor().actions[0].why,'仍未吃到')
  assert.equal(actor().v,review?2:1)
  assert.equal(actor().rules.length,review?0:1)
 }
})
test('两人同样可信，指向东西两端，不用编号或队伍顺序裁决',()=>{
 for(const order of [false,true]){
  const {a,b,w,s,actor,next}=setup({point:true,fixed:true})
  const c=person(3),west=p-6
  c.p=west;c.food=68;c.receipts=[{p:west,t:w.t,n:2}]
  a.links[3]=trust();c.links[1]=trust()
  w.tiles[west]=4;w.river.soil[west]=4
  s.observed(w,{a:c,storeAt:west,action:'取粮',target:west},23,0)
  c.p=p-1;w.t++
  const z=next({neighbors:order?[b,c]:[c,b]})
  assert.equal(z.z.action,'探索')
  assert.equal(actor().actions.length,0)
  assert.equal(actor().audit.offer,2)
 }
})
test('只听东南西北，自己判断下一步路能否走。不能越过河道直取食物',()=>{
 const {a,b,w,peer,next,actor}=setup({point:true})
 const q=answer(b,a,peer(),w.t,{point:true,offer:true,trail:true})
 assert.deepEqual(q,{by:2,life:1,t:114,when:109,kind:'领粮',land:4,toward:1,distant:false})
 next();next()
 w.tiles[p]=1
 assert.equal(next().changed,undefined)
 assert.equal(actor().actions[0].walk,undefined)
 assert.equal(actor().actions[0].stopped,true)
})
test('新一季不沿用上一季的消息，中途有优先策略时照旧执行',()=>{
 for(const why of ['season','policy']){
  const {a,w,next,actor}=setup({point:true})
  next();next()
  if(why==='season')w.t=168
  else a.policy={v:2}
  assert.equal(next().changed,undefined)
  assert.equal(actor().actions[0].why,'中止')
  assert.equal(actor().personal.length,0)
 }
})
const ongoing={point:true,finish:true,personal:true,spoken:true}
function byWater(){
 const x=setup(ongoing,'捕捞')
 const {a,next,w,actor}=x
 next();next();next();next()
 function cast(result='空手而归',extras={}){
  a.memory=[{p:source,k:'water',t:w.t}]
  const approach=a.p+1<source
  next({to:source,hold:true,action:approach?'走向水湾':result==='做木叉'?result:'捕鱼',plan:{angling:0},
   act(person){
    if(approach){person.p++;return}
    person.act=result
    if(result==='捕到鱼')person.food+=38
   },...extras})
 }
 for(let i=0;i<4;i++)cast()
 assert.equal(actor().heard.saw,118)
 return {...x,cast}
}
test('找路已经结束，打到鱼的时间由反复尝试与做工具的过程决定',()=>{
 const {w,cast,actor}=byWater()
 const deadline=actor().heard.until
 while(w.t<=deadline)cast()
 const failed=actor().heard.misses
 assert.ok(failed>0)
 assert.equal(actor().v,1)
 const craft=w.t
 cast('做木叉')
 assert.deepEqual(actor().heard.tool,{t:craft,action:'做木叉'})
 const landed=w.t
 cast('捕到鱼')
 assert.equal(actor().actions[0].ate,landed)
 assert.equal(actor().actions[0].misses,failed)
 assert.equal(actor().actions[0].up,38)
 assert.equal(actor().helpful.length,1)
 assert.equal(actor().rejected.length,0)
})
test('看见水湾仍可空手离开。不同地方的鱼不能当作此次答复的兑现',()=>{
 const {a,w,cast,actor,next}=byWater()
 cast()
 a.memory=[{p:source+256,k:'water',t:w.t}]
 next({to:source+256,action:'捕鱼',plan:{angling:1},hold:true,
  act(person){person.act='捕到鱼';person.food+=38}})
 assert.equal(actor().actions[0].why,'看见后另作打算')
 assert.equal(actor().personal[0].p,source+256)
 assert.equal(actor().helpful.length,0)
 assert.equal(actor().rejected.length,0)
})
test('上一小时挨饿，此刻小额赠送仍不高于询问前的水平，也不能据此误判成空跑',()=>{
 for(const when of ['before','after']){
  const {a,next,actor}=setup(ongoing)
  next();next()
  a.food=2
  next({gift:when==='after',before:person=>{if(when==='before')person.food+=5}})
  assert.equal(actor().actions[0].why,when==='before'?'另获补给':'外来补给')
  assert.equal(actor().rejected.length+actor().helpful.length,0)
 }
})
test('完全相同的招呼和方向，模板、不看结果、复盘三者分别对照',()=>{
 for(const options of [{template:'always'},{template:'dry'},{review:false},{review:true}]){
  const {actor,next}=setup({...ongoing,...options})
  next()
  if(options.template!=='always')next()
  const h=actor().heard
  assert.equal(h.message.toward,1)
  assert.equal(h.at,options.template==='always'?p:p-1)
  assert.equal(actor().v,options.template?0:1)
  for(let i=0;i<11;i++)next({hold:i>=5,neighbors:[]})
  assert.equal(h.why,'仍未吃到')
  assert.equal(actor().v,options.template?0:options.review?2:1)
 }
})
test('问前只说亲自领过。眼前、远处、斜角说不清楚方向三种情况都可先问',()=>{
 for(const place of [p,p+30,p+256]){
  const {b,w,peer,next,actor}=setup({...ongoing,afterReply:true})
  const r=peer().personal[0]
  r.p=place
  next()
  assert.equal(actor().actions.length,0)
  const paid=next()
  assert.equal(paid.z.action,'打听来路')
  const h=actor().heard
  assert.equal(h.offer,'领粮')
  assert.ok(!('age' in h.x)&&!('toward' in h.x)&&!('land' in h.x))
  assert.equal(h.rule,'x => (!!x.trusted)')
  if(place===p+256){assert.equal(h.message,undefined);assert.equal(h.facts,undefined)}
  else assert.equal(h.facts.range,place===p?0:2)
 }
})
test('问前看不到地点。无论提示是否有效，欠下的一小时都必须先结算',()=>{
 const {a,b,w,peer,s,actor}=setup({...ongoing,afterReply:true,fixed:true})
 const r=peer().personal[0]
 const saved=r.p
 Object.defineProperty(r,'p',{configurable:true,get(){throw Error('提前查看位置')}})
 assert.deepEqual(callOut(b,a,peer(),w.t,ongoing),{kind:'领粮'})
 Object.defineProperty(r,'p',{configurable:true,value:saved})
 const z={a,action:'探索',e:{},target:a.p-1}
 s.considered(w,a,z,[b]);s.slot(w,[z])
 assert.equal(z.action,'打听来路')
 assert.equal(actor().heard.facts,undefined)
 assert.equal(actor().heard.message,undefined)
 assert.equal(actor().asked.length,0)
 a.act='跋涉'
 s.observed(w,z,a.food,a.bag)
 assert.equal(actor().actions[0].why,'未执行')
 assert.equal(actor().actions[0].message,undefined)
 assert.equal(actor().asked.length,0)
})
test('听到无改进的同类消息可收手。更新鲜、更近、更可信或有自己经验都能再次尝试',()=>{
 const {a,actor,next}=setup({...ongoing,afterReply:true})
 next();next()
 const h=actor().heard
 assert.equal(h.afterRule,'x => true')
 for(let i=0;i<11;i++)next({neighbors:[],hold:i>=5})
 const s=actor(),x=h.facts
 assert.equal(h.steps,h.reach)
 assert.equal(h.why,'仍未吃到')
 assert.equal(s.v,2)
 const code=adviceProgram(s.directionRules)
 assert.equal(s.edits.at(-1).after,code)
 assert.ok(!Object.hasOwn(x,'toward')&&!Object.hasOwn(x,'by')&&!Object.hasOwn(x,'p'))
 const check=(overrides,expected)=>{
  const input={...x,...overrides}
  assert.equal(adoption(s.directionRules,input),expected)
  assert.equal(run(code,input),expected)
 }
 check({},false)
 check({elapsed:x.elapsed+20,range:2,fullness:1},false)
 for(const patch of [{range:0},{elapsed:x.elapsed-1},{term:x.term+1},{kind:'fish'},
   {trust:x.trust+1},{kin:1},{helped:1},{recent:1},{familiarGround:1},{fullness:Math.floor(a.food)+1}])
  check(patch,true)
})
test('一次半途受阻或亲眼看见后捕鱼失败，不会让小人笼统认定这条方向不可信',()=>{
 const seed={facts:{kind:'field'},done:true,walk:9,why:'仍未吃到',reach:4,steps:4}
 for(const event of [{steps:2},{stopped:true},{saw:12},{done:false},{walk:undefined},{why:'外来补给'}]){
  const s={edits:[],v:0}
  closeAdvice(s,{...seed,...event},16,true)
  assert.equal(s.v,0)
  assert.equal(s.directionRules,undefined)
 }
})
test('同等信息两次一好一坏，明确保留矛盾；不因换一个方向就断言必胜',()=>{
 const {actor,next}=setup({...ongoing,afterReply:true})
 next();next()
 const x=actor().heard.facts
 const s={edits:[],v:0}
 const h={facts:x,done:true,walk:9,why:'仍未吃到',reach:4,steps:4}
 closeAdvice(s,{...h,ate:14,why:'顺路亲自取得'},14,true)
 closeAdvice(s,h,16,true)
 assert.match(s.edits[0].why,/有成有败/)
 for(const toward of [1,-1,256,-256])assert.equal(adoption(s.directionRules,{...x,toward}),false)
 assert.equal(adoption(s.directionRules,{...x,trust:x.trust+1}),true)
})
test('问话后方向判断实际可改，原来的询问规则保留；下一次更差的线索只付出问话代价',()=>{
 const {a,b,s,w,actor,next,peer}=setup({...ongoing,afterReply:true})
 next();next()
 const old=actor().heard
 for(let i=0;i<11;i++)next({neighbors:[],hold:i>=5})
 const c=person(3);c.p=source;c.food=75
 a.links[3]=trust();c.links[1]=trust()
 c.receipts=[{t:w.t,p:source,n:2}]
 s.observed(w,{a:c,action:'取粮',storeAt:source},25,0)
 w.t+=7;a.p=p;c.p=p+1
 const fee=next({neighbors:[c]})
 assert.equal(fee.z.action,'打听来路');assert.equal(fee.at,fee.p)
 const h=actor().heard
 assert.ok(h.done&&h.hold)
 assert.equal(h.by,c.id)
 assert.equal(h.rule,old.rule)
 assert.equal(h.afterRule,actor().edits.at(-1).after)
 assert.equal(next({neighbors:[]}).changed,undefined)
 assert.equal(h.why,'听完暂不采纳')
 assert.equal(actor().v,2)
})
test('失忆或转生后不能接用上一生问来的消息，也不能替从未吃过的地方作证',()=>{
 const {a,w,actor,next}=setup({...ongoing,afterReply:true})
 next();next()
 const visitor=person(3)
 assert.ok(actor().heard.message)
 assert.equal(callOut(a,visitor,actor(),w.t,ongoing),undefined)
 a.life++
 assert.equal(next().changed,undefined)
 assert.equal(actor().v,0)
 assert.equal(actor().heard,undefined)
 assert.equal(actor().edits.length+actor().asked.length+actor().personal.length,0)
})
test('发话人远处的菜地早已采空也不能先知。当前一刻的库存根本不应被读取',()=>{
 const {a,w,actor,next}=setup({...ongoing,afterReply:true},'田牧')
 w.build[source].stock=0
 w.build=new Proxy({},{get(){throw Error('读取了远处的农田')}})
 next();next()
 assert.equal(actor().heard.message.kind,'田牧')
 assert.equal(actor().heard.facts.elapsed,6)
 assert.equal(next().changed,p)
 assert.equal(actor().personal.length,0)
 assert.equal(a.bag,0)
})
test('已经插入自写代码或明确优先任务的人即使有有效方向也不受接管',()=>{
 for(const state of [{guide:{t:5}},{duty:'守卫'},{policy:{off:true}},
   {suggestion:{}},{project:{name:'新法'}},{footmarks:{trip:{}}},{supplyTrip:{}}]){
  const {a,next}=setup({...ongoing,template:'always'})
  Object.assign(a,state)
  const step=next()
  assert.equal(step.z.action,'探索')
  assert.equal(step.changed,undefined)
 }
 for(const plan of [{guided:true},{policyChoice:true},{emergency:true},{e:{action:'探索'}},{cooperate:true}]){
  const {next}=setup({...ongoing,template:'always'})
  const step=next({plan})
  assert.equal(step.z.action,'探索')
  assert.equal(step.changed,undefined)
 }
})
test('仅限指定实验。没有资格的人群不创建新记忆，不能占用常态居民的行动',()=>{
 const {s,w,a,next}=setup({...ongoing,template:'always'})
 a.food=75
 const before=s.data().size
 next()
 assert.equal(s.data().size,before)
 a.food=15
 for(const flag of ['fixedRoutines','script']){
  a.p=p
  w[flag]=true
  assert.equal(next().z.action,'探索')
  delete w[flag]
 }
 a.p=p;w.river.schema=78
 assert.equal(next().z.action,'探索')
})
test('能主动招呼取决于说话人自己的经历。问完才能说明自己亲领几次',()=>{
 const settings={...ongoing,offer:true,course:true}
 const {a,b,w,peer}=setup(settings)
 assert.equal(callOut(b,a,peer(),w.t,settings),undefined)
 b.p=p-1
 assert.deepEqual(callOut(b,a,peer(),w.t,settings),{kind:'领粮'})
 const first=peer().personal[0]
 peer().personal.unshift({...first,t:75,ate:75},{...first,t:80,ate:80,p:source+1})
 const message=answer(b,a,peer(),w.t,settings)
 assert.equal(message.visits,2);assert.equal(message.when,109)
 assert.ok(!Object.hasOwn(message,'p'))
})
test('问的是另一位捕鱼人，仍可用上一段路的经验。技能练习、季节和实收次数独立影响判断',()=>{
 const {a,b,w,peer,actor,s}=setup(ongoing,'捕捞')
 b.p=p-1
 const options={...ongoing,offer:true,course:true}
 const message=answer(b,a,peer(),w.t,options)
 const hearing={message,offer:message.kind}
 const ledger={personal:[]}
 const facts=replyFacts(a,ledger,hearing,w.t,true)
 const other={...hearing,message:{...message,by:3,toward:-1,land:7}}
 const heard=()=>replyFacts(a,ledger,other,w.t,true)
 assert.equal(adoption([facts],heard()),false)
 a.fishing={life:1,landed:0,missed:1}
 assert.equal(adoption([facts],heard()),true)
 delete a.fishing
 other.message.visits++
 assert.equal(adoption([facts],heard()),true)
 const script=adviceProgram([facts])
 assert.equal(run(script,heard()),true)
 assert.equal(run(script,facts),false)
 assert.equal(run(script,{...facts,term:(facts.term+1)%4}),true)
 assert.equal(replyFacts(a,ledger,other,168,true),undefined)
})
const patiently={...ongoing,course:true,patient:true,checkLocal:true,afterReply:true}
test('独自探索一段视距才视为扑空，地形强制停步不算步数',()=>{
 const {a,b,w,next,actor}=setup(patiently)
 b.p=p-1
 for(let n=0;n<5;n++){
  b.p=a.p-1
  assert.equal(next().z.action,'探索')
  if(n===1){
   a.restUntil=w.t
   const stop=next({hold:true,act:person=>person.act='跋涉'})
   assert.equal(stop.z.action,'探索')
  }
  assert.equal(actor().v,0)
 }
 b.p=a.p+1
 const asked=next()
 assert.equal(asked.z.action,'打听来路')
 assert.deepEqual(actor().heard.whyAsk,{from:114,steps:5,reach:5,returned:false})
})
test('确实走回原地也可学会问路，地图上的一次原地等待不能冒充折返',()=>{
 const {b,next,actor}=setup(patiently)
 b.p=p-1
 next({hold:true});next();next({to:p})
 assert.equal(next().z.action,'打听来路')
 assert.deepEqual(actor().heard.whyAsk,{from:115,steps:2,reach:5,returned:true})
})
test('对方说就在附近，自己没亲眼看见时，问话照付但不会照消息继续转向',()=>{
 const {a,b,next,actor}=setup({...patiently,template:'always'})
 a.p=p+1;b.p=p-1
 assert.equal(next().z.action,'打听来路')
 assert.equal(actor().heard.unverified,true)
 assert.ok(!actor().heard.hold)
 assert.equal(next({neighbors:[]}).changed,undefined)
 assert.equal(actor().actions[0].why,'近处未亲见')
 assert.equal(actor().v,0)
})

const finalProof={press:'own',social:true,offer:true,trail:true,personal:true,point:true,spoken:true,
  course:true,finish:true,continueSite:true,caution:true,latest:true,afterReply:true}
test('喂饱自己的是更新的一顿，就不把更早的经历包装成最近收获',()=>{
 const {a,b,w,peer}=setup(finalProof)
 b.p=p
 assert.deepEqual(callOut(b,a,peer(),w.t,finalProof),{kind:'领粮'})
 peer().personal.push({kind:'采食',ate:111,at:p+3,p:p+3,t:111})
 assert.equal(callOut(b,a,peer(),w.t,finalProof),undefined)
 assert.deepEqual(callOut(b,a,peer(),w.t,{...finalProof,latest:false}),{kind:'领粮'})
})
test('同一声招呼、同样空腹，上一小时的损伤影响能不能承担完整试路',()=>{
 for(const life of [28,52]){
  const {a,b,next,actor}=setup(finalProof)
  b.p=p;a.food=0;a.hp=life+4
  next();a.hp=life
  const r=next()
  if(life===28){
   assert.equal(r.z.action,'探索')
   assert.equal(actor().cautions[0].remaining,7)
   assert.equal(actor().cautions[0].horizon,11)
   assert.equal(actor().actions.length,0)
  }else{
   assert.equal(r.z.action,'打听来路')
   assert.equal(r.at,r.p)
   assert.equal(actor().heard.done,true)
  }
 }
})
test('水平接近才保留首次目击的核对，漫游远离时不能把后来一餐归给口信',()=>{
 for(const sign of [-1,1]){
  const {a,b,w,next,actor}=setup(finalProof)
  b.p=p
  next();next()
  assert.equal(actor().heard.t,115)
  next();next()
  assert.equal(a.p,p+1)
  a.memory=[{p:source,k:'house',t:w.t,stock:1}]
  next({to:source,action:'取粮',hold:true})
  const h=actor().actions[0]
  assert.equal(h.saw,118)
  a.memory=[]
  const e=next({to:a.p+sign,neighbors:[]})
  assert.equal(e.changed,undefined)
  if(sign<0)assert.equal(h.why,'看见后另作打算')
  else assert.equal(h.progress[0].to,p+2)
  while(a.p<source-1){
   a.memory=[{p:source,k:'house',t:w.t,stock:1}]
   next({to:source,hold:true,action:'取粮',act:b=>b.p++})
  }
  a.memory=[{p:source,k:'house',t:w.t,stock:1}]
  next({to:source,food:true,action:'取粮'})
  assert.equal(Boolean(h.ate),sign>0)
  assert.equal(actor().edits.some(e=>e.stage==='再问'),sign>0)
 }
})
