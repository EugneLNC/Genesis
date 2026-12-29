import test from 'node:test'
import assert from 'node:assert/strict'
import {callOut} from './field-seed-ask82.mjs'
import {run} from '../core/rules.mjs'
import {repeatedClaim,watchedPeer,noteWitness,publicFacts,chooseTalk,consentProgram,reconsider,runway} from './field-seed-standing82.mjs'

const record=(t,extra={})=>({kind:'捕捞',p:30210,at:30209,t,ate:t,left:true,...extra})
test('地点与相邻两次亲手收获间隔必须真实，重复上鱼不能无限期背书',()=>{
 const r=record(70)
 for(const [prev,yes] of [[record(40),true],[record(39),true],[record(41),false],[record(40,{kind:'领粮'}),false],
  [record(40,{p:30211}),false],[record(40,{ate:70}),false]]){
  assert.equal(repeatedClaim({personal:[prev,r]},r,100),yes)
 }
 assert.equal(repeatedClaim({personal:[record(20),record(69),r]},r,100),false)
 assert.equal(repeatedClaim({personal:[record(160),record(170)]},record(170),173),false)
})
test('开口前仅说明来源和重复收获的自述，不提前透露年龄、方位、坐标、次数与库存',()=>{
 const b={id:1,life:2,kind:'human',p:30197,sight:5,hp:60,food:64,parents:[]}
 const a={...b,id:2,p:30196},s={id:1,life:2,personal:[record(40),record(70)]}
 const options={course:true,spoken:true,offer:true,point:true,press:'own'}
 assert.deepEqual(callOut(b,a,s,100,options),{kind:'捕捞',again:true})
 assert.deepEqual(callOut(b,a,s,101,options),{kind:'捕捞'})
 assert.deepEqual(callOut(b,a,s,100,{...options,press:null}),{kind:'捕捞'})
 assert.equal(callOut(b,a,s,168,options),undefined)
 b.fishing={dry:{p:30210,t:85}}
 assert.equal(callOut(b,a,s,100,options),undefined)
})
test('亲见的老师跟另一次生命、另一个人、另一门手艺分开',()=>{
 const s={personal:[]},w={t:70,people:[{id:1,kind:'human',life:2}]}
 const a={id:2,life:1,fishing:{life:1,places:[{p:30500,bank:30499,t:70,teacher:1}]}}
 const teacher=watchedPeer(w,a)
 assert.deepEqual(teacher,{by:1,life:2,t:70,kind:'捕捞'})
 noteWitness(s,teacher);noteWitness(s,teacher)
 assert.equal(s.seenPeers.length,1)
 const facts=(by=1,life=2,kind='捕捞',t=75)=>publicFacts(s,{by,life},{kind},t)
 assert.equal(facts().watched,true)
 assert.equal(facts(2).watched||facts(1,3).watched||facts(1,2,'田牧').watched,false)
 assert.equal(facts(1,2,'捕捞',70).watched||facts(1,2,'捕捞',168).watched,false)
 a.life++
 assert.equal(watchedPeer(w,a),undefined)
})
function trip(x,win){
 return {t:67,done:true,walk:68,message:{kind:x.kind},offered:x,saw:win?70:null,ate:win?71:null,
  steps:5,reach:5,why:win?'顺路亲自取得':'仍未吃到'}
}
const scene={kind:'捕捞',again:true,watched:false,tried:false}
test('本人听后实收才给同类线索再一次机会，验证落空后仍会改口',()=>{
 const s={v:0,edits:[]}
 const fact={...scene,tried:true}
 const choice=(x,t=72)=>chooseTalk(s,x,t,'own')
 assert.equal(choice(scene),true)
 assert.equal(choice(fact),false)
 reconsider(s,trip(scene,true),71)
 assert.equal(choice(fact),true)
 assert.equal(chooseTalk(s,fact,72,'first'),false)
 assert.equal(choice({...fact,kind:'田牧'}),false)
 assert.equal(choice(fact,168),false)
 assert.equal(s.edits[0].stage,'再问')
 reconsider(s,{...trip(fact,false),t:80,walk:81},89)
 assert.equal(choice(fact,90),false)
 assert.equal(choice(scene,90),false)
 assert.equal(choice(scene,168),true)
 assert.equal(s.edits.length,2)
})
test('见到后失手、走一半受阻、自己没吃到均不改变下次问的条件',()=>{
 for(const trial of [{...trip(scene,false),saw:70},{...trip(scene,false),steps:3},{...trip(scene,false),stopped:true},
  {...trip(scene,true),walk:null},{...trip(scene,true),done:false},{...trip(scene,true),ate:null}]){
  const s={v:0,edits:[]}
  reconsider(s,trial,78)
  assert.equal(s.v,0)
 }
})
test('个人条件程序逐条对照游戏脚本，不能用人的编号当作先验',()=>{
 const s={v:0,edits:[]}
 const options=[{...scene,kind:'田牧'},{...scene,again:false,watched:true},{...scene,watched:true},scene]
 for(const x of options){
  reconsider(s,trip(x,x.kind==='捕捞'),90)
  const code=consentProgram(s.press||[])
  for(const q of [...options,{...scene,again:false}])for(const tried of [true,false]){
   const v={...q,tried}
   assert.equal(run(code,v),chooseTalk(s,v,100,'own'))
  }
 }
})

test('同伴关系只能作为可信度，听者不能获知对方地点或债务',()=>{
 const s={personal:[]},q={by:2,life:1,x:{trusted:true,ally:true}}
 const note={kind:'田牧',p:30193,t:37,debt:83}
 const neutral=publicFacts(s,q,note,100,false)
 assert.deepEqual(neutral,{kind:'田牧',again:false,watched:false,tried:false,close:false})
 const first=publicFacts(s,q,note,100,true)
 assert.deepEqual(first,{...neutral,close:true})
 assert.equal(chooseTalk(s,first,100,'own'),true)
 s.personal.push(record(90,{kind:'田牧'}))
 assert.equal(chooseTalk(s,publicFacts(s,q,note,100,true),100,'own'),false)
 assert.equal(chooseTalk(s,publicFacts(s,q,note,180,true),180,'own'),true)
})
test('听完陌生办法实收后才能认可新的熟人，发话人姓名不是条件',()=>{
 const s={v:0,edits:[],personal:[]}
 const signal=by=>publicFacts(s,{by,life:1,x:{trusted:true}},{kind:'领粮'},70,true)
 const old=signal(1)
 s.personal.push(record(69,{kind:'领粮'}))
 assert.equal(chooseTalk(s,signal(2),71,'own'),false)
 reconsider(s,trip(old,true),71)
 assert.equal(chooseTalk(s,signal(2),72,'own'),true)
 assert.equal(run(s.edits[0].after,signal(2)),true)
 const foreign={...signal(2),close:false,again:true}
 assert.equal(chooseTalk(s,foreign,72,'own'),false)
})

test('只看自身前一小时的实际损伤，不读未来地形和饥饿参数',()=>{
 const wc={life:1,hp:32,t:75},s={hazard:wc},a={life:1,food:0,bag:0,water:80,hp:28,sight:4}
 assert.deepEqual(runway(a,s,76),{loss:4,remaining:7,horizon:9,unsafe:true})
 assert.equal(runway({...a,hp:30},s,76).unsafe,false)
 assert.equal(runway({...a,food:1},s,76),undefined)
 assert.equal(runway({...a,life:2},s,76),undefined)
 assert.equal(runway(a,s,77),undefined)
})
test('一种熟人消息没能兑现，也可听取有额外亲见证据的新同伴',()=>{
 const s={v:0,edits:[]},first={...scene,again:false,close:true}
 reconsider(s,trip(first,false),81)
 for(const watched of [true,false]){
  const x={...first,watched}
  assert.equal(chooseTalk(s,x,82,'own'),watched)
  assert.equal(run(consentProgram(s.press),x),watched)
 }
})
