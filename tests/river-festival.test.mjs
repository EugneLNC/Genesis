import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {settleVictory,scoreboard} from '../core/ages.mjs'
import {testify,devotion} from '../core/divinity.mjs'
import {revive} from '../core/world.mjs'
import {reconsider} from '../core/horizon.mjs'
import {festivalShift} from '../core/festival.mjs'
import {hash} from '../core/web/land.js'

const sample=(schema=62)=>{
 const w=openWorld({landscape:'banks',play:'guardian',seed:916,offline:true},schema)
 w.t=100
 const g=w.civic.groups[2]
 for(const h of Object.values(w.civic.groups)){
  h.low=0;h.scarcity=0;h.danger=null
 }
 for(const a of w.people){
  Object.assign(a,{age:220,food:82,hp:94,water:90,p:g.p,act:'休息',bag:1,trait:'探索',
   links:{},memory:[],goal:g.p,kind:'human'})
 }
 return w
}
function residents(w){
 const [one,two,three,...more]=w.people
 const g=w.civic.groups[2]
 one.tribe=1;two.tribe=three.tribe=2
 for(const a of more)a.tribe=2
 return {one,two,three,more,g}
}
const use=a=>({a,e:{},target:a.p+1,action:'采木'})
function run(w,plans){
 const actors=plans.map(z=>z.a)
 festivalShift(w,plans,a=>actors.filter(b=>a!==b))
 return plans
}
function ask(w,a,b,trust=90,others=[]){
 b.links[a.id]={trust}
 while(hash(w.seed+w.t,a.id,b.id)>=.90)w.t++
 return run(w,[use(a),use(b),...others.map(use)])
}
const regular=(a,from=1)=>a.festival={origin:from,since:24,count:1,last:48,taughtBy:1,heard:12}
const book=w=>w.river.age.civs[1]?.book.习俗||{}
test('旧世界照旧交谈，新时代不会闲聊一次就学会，也不在熟睡时自动办节',()=>{
 for(const schema of [61,62]){
  const w=sample(schema),{two:a,three:b}=residents(w)
  regular(a)
  a.festival.count=0
  b.links[a.id]={trust:99}
  while(hash(w.seed+Math.floor(w.t/96),a.id,b.id)>=.93)w.t++
  testify(w,a,b)
  assert.equal(!!b.festival,schema===61)
  w.t=192
  while(hash(w.seed+a.id,w.t,2)>=.73)w.t+=48
  a.act='就寝'
  devotion(w,[a],()=>[])
  assert.equal(a.festival.count,schema===61?1:0)
  assert.equal(!!scoreboard(w).worlds[0].festival,schema===62)
 }
})
test('必须当面传，听者不信就能拒绝，讲述者实际失去一个工作小时',()=>{
 const w=sample(),{two:a,three:b,g}=residents(w)
 regular(a)
 b.p+=5
 const far=ask(w,a,b,5)
 assert.equal(far[0].action,'采木')
 assert.ok(!g.fairs)
 b.p=a.p+1
 const plans=ask(w,a,b,5)
 assert.equal(plans[0].action,'讲河灯故事')
 assert.equal(plans[0].target,a.p)
 assert.equal(plans[0].breather,true)
 assert.equal(plans[1].action,'采木')
 assert.equal(g.fairs.cost,1)
 assert.equal(g.fairs.declined,1)
 assert.equal(g.fairs.receipts[0].why,'不信任')
 assert.equal(b.heardRite,undefined)
 assert.deepEqual(book(w),{})
 w.t+=30
 assert.equal(ask(w,a,b)[0].action,'采木')
})
test('不挤占睡眠、军令、紧急行动、已经选好的策略及连续赶路',()=>{
 const w=sample(),{two:a,three:b,g}=residents(w)
 regular(a)
 for(const field of ['sleeping','emergency','guided','policyChoice','decision','mission','cooperate','marketWork','routeNote']){
  const z={...use(a),[field]:true}
  assert.equal(run(w,[z,use(b)])[0],z,field)
 }
 for(const field of ['duty','guide','construction','seedTrip','supplyTrip','load','project','exchange']){
  a[field]=true
  const z=use(a)
  assert.equal(run(w,[z,use(b)])[0],z,field)
  delete a[field]
 }
 a.act='采木';a.goal=a.p+1
 assert.equal(ask(w,a,b)[0].action,'采木')
 assert.equal(g.fairs,undefined)
 assert.equal(b.heardRite,undefined)
})
test('本地人传给来客，来客得另择空闲亲手做，继续教给第三人后新传人才入账',()=>{
 const w=sample(),{one:a,two:b,three:c,g}=residents(w)
 a.festival={origin:1,since:48,last:48,count:1}
 ask(w,a,b)
 const first=w.t
 assert.ok(b.heardRite)
 assert.equal(b.festival,undefined)
 assert.equal(g.fairs,undefined)
 w.t++
 assert.equal(ask(w,b,c)[0].action,'采木')
 assert.equal(c.heardRite,undefined)
 w.t=first+6
 const copy=structuredClone(w)
 for(const q of [w,copy]){
  const b=q.people[1],c=q.people[2]
  assert.equal(run(q,[use(b)])[0].action,'过河灯节')
  assert.deepEqual(book(q),{})
  q.t++
  ask(q,b,c)
  assert.equal(c.heardRite.source,a.id)
  assert.deepEqual(book(q),{})
  q.t+=7
  assert.equal(run(q,[use(c)])[0].action,'过河灯节')
  assert.deepEqual(book(q),{[c.id]:1})
  const receipt=q.river.age.civs[1].records.at(-1)
  assert.equal(receipt.teacher,b.id)
  assert.equal(receipt.source,a.id)
  assert.equal(receipt.learned,first)
  assert.ok(receipt.learned<receipt.practiced&&receipt.practiced<receipt.heard&&receipt.heard<receipt.t)
  assert.equal(receipt.work,'采木')
  q.t+=128
  ask(q,b,c)
  assert.equal(q.river.age.civs[1].records.length,1)
  assert.equal(q.river.festivalPupils[1][c.id],receipt.t)
  settleVictory(q)
  assert.ok(!q.river.age.winner)
 }
 assert.deepEqual(w,copy)
})
test('上个时代的最后一次活动、未到场的听者和已经换代的生命均不计新传人',()=>{
 for(const kind of ['boundary','expired','life']){
  const w=sample(),{two:a,three:b}=residents(w)
  regular(a)
  if(kind==='boundary'){
   w.river.age.start=48
   const plans=ask(w,a,b)
   assert.equal(plans[0].action,'过河灯节')
   assert.equal(b.heardRite,undefined)
  }else{
   ask(w,a,b)
   assert.ok(b.heardRite)
   if(kind==='life')b.life++
   w.t+=kind==='expired'?97:8
   run(w,[use(b)])
   assert.ok(!b.heardRite&&!b.festival)
  }
  assert.deepEqual(book(w),{})
 }
})
test('两次邀访受挫后用实际反例改换人选，下一次仍被拒绝便撤回',()=>{
 const w=sample(),{two:a,three:b,more,g}=residents(w)
 regular(a)
 a.links[b.id]={trust:80}
 ask(w,a,b)
 assert.equal(g.fairs.heard,1)
 for(const c of more.slice(0,2)){
  w.t+=25;c.tribe=3
  ask(w,a,c,5)
 }
 const v=g.fairs.versions[0]
 assert.equal(v.unless,'外乡')
 assert.equal(v.tests,0)
 assert.equal(v.failed.length,2)
 const decision=structuredClone(w)
 const act=(q,drop,trust)=>{
  const {two:a,more:m,g}=residents(q)
  if(drop)g.fairs.versions=[]
  const foreign=m[3],local=m[4]
  q.t+=25
  foreign.tribe=3
  local.links[a.id]={trust}
  a.links[local.id]={trust:72}
  while(hash(q.seed+q.t,a.id,local.id)>=.90||hash(q.seed+q.t,a.id,foreign.id)>=.90)q.t++
  ask(q,a,foreign,5,[local])
  return g.fairs.receipts.at(-1)
 }
 const old=act(structuredClone(decision),true,90),later=act(structuredClone(decision),false,90)
 assert.equal(old.k,'谢绝')
 assert.equal(later.k,'听说')
 assert.equal(later.instead,old.pupil)
 assert.equal(later.version,v.id)
 assert.equal(later.t,old.t)
 act(w,false,5)
 assert.equal(v.tests,1)
 assert.equal(v.misses,1)
 w.t+=96
 act(w,false,5)
 assert.equal(v.misses,2)
 assert.equal(v.retired,w.t)
})
test('议会只把真实受挫归给相应议题，改议仍可以被否决，不因换代捏造损失',()=>{
 const w=sample(),{two:a,g}=residents(w)
 regular(a)
 g.goal={name:'文化'}
 g.need=1
 w.build[g.p].stock=40
 const options=[{name:'文化'},{name:'经济'},{name:'军事'}]
 g.fairs={cost:0,declined:0,heard:0}
 let call=()=>reconsider(w,g,options,[a])
 assert.equal(call().top.name,'文化')
 w.t+=48;g.fairs.cost=2;g.fairs.declined=2
 const changed=call()
 assert.equal(changed.top.name,'经济')
 assert.equal(changed.entry.baseline,'文化')
 assert.equal(changed.entry.chosen,'文化')
 assert.ok(changed.entry.loss)
 w.t+=48;g.fairs.heard++
 assert.equal(call().top.name,'文化')
 g.goal.name='信仰'
 w.river.age.civs[g.id]={book:{传统:{1:1,2:1}}}
 w.t+=48
 call()
 w.river.age.number++;w.river.age.civs={}
 w.t+=48
 assert.equal(call().entry.loss,false)
})
test('收货不等于实用，议会复核时承认真实用货与互补供养',()=>{
 const w=sample(),{two:a,g}=residents(w)
 const q=w.river.age.civs[g.id]={book:{},physical:true}
 g.goal={name:'经济'}
 const call=()=>reconsider(w,g,[{name:'经济'}],[a])
 call()
 q.book.到货={11:5}
 w.t+=48
 const no=call()
 assert.equal(no.entry.gain,false)
 assert.match(no.entry.evidence,/确认用掉 0 份/)
 q.book.实用={11:1}
 w.t+=48
 const used=call()
 assert.equal(used.entry.gain,true)
 assert.match(used.entry.evidence,/确认用掉 1 份/)
 q.book.互市={22:1}
 w.t+=48
 const supplied=call()
 assert.equal(supplied.entry.gain,true)
 assert.match(supplied.entry.evidence,/互补供养/)
})
test('复生时尊重记忆规则，忘了旧事也不能重复成为同一习俗的新传人',()=>{
 const w=sample(),{two:a,three:b}=residents(w)
 regular(a)
 ask(w,a,b);w.t+=8;run(w,[use(b)])
 const record=w.river.festivalPupils[1][b.id]
 assert.ok(record)
 b.dead=true;b.deathT=w.t;b.cause='受伤';b.heardRite={life:b.life}
 assert.equal(revive(w,b,{cost:0,p:'here',memory:'none',hp:90,times:2},'probe'),true)
 assert.equal(b.festival,undefined)
 assert.equal(b.heardRite,undefined)
 Object.assign(b,{food:82,water:85,hp:90,age:200,tribe:2,links:{}})
 w.t+=30;ask(w,a,b);w.t+=8;run(w,[use(b)])
 assert.ok(b.festival)
 assert.equal(w.river.festivalPupils[1][b.id],record)
 assert.equal(w.river.age.civs[1].records.length,1)
})
test('同一小时同一人只被问一次；同一人的两次拒绝不能代表两位外乡人的想法',()=>{
 const w=sample(),{two:a,three:b,more:[p,u],g}=residents(w)
 regular(a);regular(b)
 p.tribe=3
 p.links[a.id]=p.links[b.id]={trust:5}
 const plans=run(w,[use(a),use(b),use(p)])
 assert.equal(plans.filter(x=>x.action==='讲河灯故事').length,1)
 assert.equal(g.fairs.cost,1)
 w.t+=7
 ask(w,b,p,5)
 w.t+=26
 ask(w,a,u)
 assert.equal(g.fairs.heard,1)
 assert.equal(g.fairs.declined,2)
 assert.equal(g.fairs.versions.length,0)
})
test('只有一个不合适的对象时能留待再问。暂缓没有产生一次虚构的成功',()=>{
 for(const found of [true,false]){
  const w=sample(),{two:a,three:b,more,g}=residents(w)
  regular(a)
  ask(w,a,b)
  for(const p of more.slice(0,2)){
   w.t+=26;p.tribe=3
   ask(w,a,p,5)
  }
  const first=g.fairs.versions[0]
  const guest=more[2]
  guest.tribe=3
  w.t+=26
  const kept=ask(w,a,guest,5)
  assert.equal(kept[0].action,'采木')
  assert.equal(first.waits,1)
  assert.equal(first.tests,0)
  assert.equal(g.fairs.cost,3)
  const wait=w.t
  if(found){
   w.t++
   const plans=ask(w,a,more[3])
   assert.equal(plans[0].action,'讲河灯故事')
   assert.equal(first.tests,1)
   assert.equal(first.accepted,1)
   assert.equal(g.fairs.receipts.at(-1).postponed,wait)
   assert.equal(g.fairs.receipts.at(-1).instead,guest.id)
   assert.equal(first.expired,0)
   assert.equal(g.fairs.cost,4)
   w.t+=8
   run(w,[use(more[3])])
   assert.equal(first.made,1)
   assert.equal(first.last.pupil,more[3].id)
   // Even a rule that once worked must be able to change again.
   for(let j=0;j<2;j++){
    w.t+=26
    assert.equal(ask(w,a,guest,5)[0].action,'采木')
    w.t+=25
    run(w,[{...use(a),action:'进食'}])
   }
   assert.equal(first.accepted,1)
   assert.equal(first.expired,2)
   assert.equal(first.retired,w.t)
   assert.equal(g.fairs.versions.at(-1).parent,first.id)
  }else{
   w.t+=25
   run(w,[{...use(a),action:'进食'}])
   assert.equal(first.expired,1)
   ask(w,a,guest,5)
   assert.equal(first.waits,2)
   w.t+=25
   run(w,[{...use(a),action:'进食'}])
   assert.equal(first.expired,2)
   assert.equal(first.tests,0)
   const second=g.fairs.versions.at(-1)
   assert.equal(second.parent,first.id)
   assert.equal(second.together,true)
   w.t++
   const plans=ask(w,a,guest,5)
   assert.equal(plans[0].action,'讲河灯故事')
   assert.equal(g.fairs.receipts.at(-1).k,'谢绝')
   assert.equal(g.fairs.cost,4)
  }
 }
})
