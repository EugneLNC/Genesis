import test from 'node:test'
import assert from 'node:assert/strict'
import {deliverSignal,readSignals} from '../core/signals.mjs'

const p=30040
const target=a=>({id:a.id,life:a.life})
const packet=()=>({key:'青石',value:0,at:p})
function fixture(n=2){
 const people=Array.from({length:n},(_,i)=>({
  id:i+1,life:2+i,p:p+(i%3),kind:'human',hp:75,sight:4,memory:[],food:50,bag:1
 }))
 return {w:{t:17,people},a:people[0],b:people[1]}
}
function reject(w,a,to,data){
 const was=JSON.stringify(w)
 const out=deliverSignal(w,a,to,data)
 assert.equal(out.ok,false)
 assert.match(out.reason,/\p{Script=Han}/u)
 assert.equal(JSON.stringify(w),was)
}
test('交付只是短信息，下一小时才出现在当事人自己的输入中',()=>{
 const {w,a,b}=fixture(3)
 const old=structuredClone(w),data=packet()
 assert.deepEqual(readSignals(w,b),[])
 assert.deepEqual(w,old)
 assert.deepEqual(deliverSignal(w,a,target(b),data),{ok:true})
 assert.deepEqual(readSignals(w,b),[])
 data.at=p+80;data.value=77
 w.t++
 assert.deepEqual(readSignals(w,a),[])
 assert.deepEqual(readSignals(w,w.people[2]),[])
 const was=JSON.stringify(w)
 const rows=readSignals(w,b)
 assert.deepEqual(rows,[{key:'青石',value:0,at:p,age:1,from:a.id,life:a.life}])
 assert.ok(Object.isFrozen(rows)&&Object.isFrozen(rows[0]))
 assert.throws(()=>{rows[0].key='改写'})
 assert.throws(()=>{rows.length=0})
 assert.notEqual(readSignals(w,b)[0],rows[0])
 const vm=JSON.parse(JSON.stringify(rows))
 vm[0].value=42
 assert.equal(readSignals(w,b)[0].value,0)
 assert.equal(JSON.stringify(w),was)
 const without=w.people.map(({signals,...attrs})=>attrs)
 assert.deepEqual(without,old.people)
})
test('广播不存在。发给甲的信号不会写到同处的乙。回复也是另一次明确发送',()=>{
 const {w,a,b}=fixture(3),c=w.people[2]
 c.p=b.p
 assert.equal(deliverSignal(w,a,target(b),{key:'甲'}).ok,true)
 w.t++
 assert.deepEqual(readSignals(w,c),[])
 assert.deepEqual(readSignals(w,a),[])
 assert.equal(deliverSignal(w,b,target(a),{key:'乙',value:false}).ok,true)
 assert.deepEqual(readSignals(w,a),[])
 w.t++
 assert.deepEqual(readSignals(w,a),[{key:'乙',value:false,age:1,from:b.id,life:b.life}])
 assert.deepEqual(readSignals(w,b),[{key:'甲',age:2,from:a.id,life:a.life}])
})
test('以结算时的位置、生次和存活状态为准，行末不能跨边界假装相邻',()=>{
 for(const change of [
  (a,b)=>{b.dead=true},(a,b)=>{a.dead=true},(a,b)=>{a.hp=0},(a,b)=>{b.hp=0},
  (a,b)=>{a.kind='sprout'},(a,b)=>{b.kind='wolf'},(a,b)=>{b.life++},
  (a,b)=>{b.p=a.p+513},(a,b)=>{a.p=255;b.p=256},(a,b)=>{a.p=-1;b.p=0}
 ]){
  const {w,a,b}=fixture()
  const ref=target(b)
  change(a,b)
  reject(w,a,ref,packet())
 }
 const {w,a,b}=fixture()
 reject(w,{...a},target(b),packet())
 reject(w,a,target(a),packet())
 for(const to of [null,{id:0,life:b.life},{id:3,life:b.life},{id:2},{id:'2',life:b.life}])reject(w,a,to,packet())
 b.p=a.p+257
 assert.equal(deliverSignal(w,a,target(b),packet()).ok,true)
})
test('只能指向自己的视野或自己的记忆，消息本身不变成地点事实',()=>{
 const {w,a,b}=fixture()
 const far=p+51
 b.memory.push({p:far})
 reject(w,a,target(b),{key:'方位',at:far})
 reject(w,a,target(b),{key:'方位',at:p+5})
 assert.equal(deliverSignal(w,a,target(b),{key:'方位',at:p+4}).ok,true)
 w.t+=2
 a.memory.push({p:far,t:w.t-4,source:7,stock:999,private:true})
 assert.equal(deliverSignal(w,a,target(b),{key:'方位',at:far}).ok,true)
 w.t+=2
 const result=readSignals(w,b)
 assert.deepEqual(result,[{key:'方位',at:far,from:a.id,life:a.life,age:2},
  {key:'方位',at:p+4,from:a.id,life:a.life,age:4}])
 assert.deepEqual(b.memory,[{p:far}])
 assert.equal(deliverSignal(w,b,target(a),{key:'方位',at:p+4}).ok,true)
 w.t+=2
 a.memory[0].until=w.t-1
 reject(w,a,target(b),{key:'方位',at:far})
 a.memory[0]={p:far,t:w.t+1}
 reject(w,a,target(b),{key:'方位',at:far})
})
test('消息不泄露地图、发信人的近况或未经证实的地点信息',()=>{
 const {w,a,b}=fixture()
 const far=p+40
 a.memory=[{p:far,t:10,stock:74,source:7}]
 const stop=()=>{throw Error('不应检索远方世界或个人经历')}
 Object.defineProperty(w,'build',{get:stop})
 Object.defineProperty(w,'tiles',{get:stop})
 assert.equal(deliverSignal(w,a,target(b),{key:'印记',value:'圆',at:far}).ok,true)
 w.t++
 for(const prop of ['p','memory','hp','food','bag','signals','policy'])Object.defineProperty(a,prop,{get:stop})
 assert.deepEqual(readSignals(w,b),[{key:'印记',value:'圆',at:far,from:1,life:2,age:1}])
})
test('新生次不转移收件记录，也不把旧发送者误认成当前对象',()=>{
 for(const swap of ['from','to']){
  const {w,a,b}=fixture()
  assert.equal(deliverSignal(w,a,target(b),packet()).ok,true)
  w.t++
  assert.equal(readSignals(w,b).length,1)
  if(swap==='from')a.life++
  else b.life++
  const old=JSON.stringify(w)
  assert.deepEqual(readSignals(w,b),[])
  assert.equal(JSON.stringify(w),old)
  w.t++
  assert.equal(deliverSignal(w,a,target(b),{key:'新'}).ok,true)
  w.t++
  assert.deepEqual(readSignals(w,b),[{key:'新',age:1,from:a.id,life:a.life}])
 }
})
test('信息仅在 1 至 24 小时有效，存取、快照和重复读取不会修改期限',()=>{
 const {w,a,b}=fixture()
 w.t=0
 assert.equal(deliverSignal(w,a,target(b),packet()).ok,true)
 const fork=JSON.parse(JSON.stringify(w))
 for(const age of [0,1,23,24,25,140]){
  fork.t=age
  const was=JSON.stringify(fork)
  const out=readSignals(fork,fork.people[1])
  assert.deepEqual(out,age>=1&&age<=24?[{key:'青石',value:0,at:p,from:1,life:2,age}]:[])
  assert.equal(JSON.stringify(fork),was)
 }
 assert.deepEqual(readSignals(w,b),[])
})
test('发出后两小时可再发，换人、换字和保存读取均不能缩短间隔',()=>{
 const {w,a,b}=fixture(3)
 w.t=0
 assert.equal(deliverSignal(w,a,target(b),packet()).ok,true)
 reject(w,a,target(b),{key:'别的'})
 const saved=JSON.parse(JSON.stringify(w))
 saved.t++
 reject(saved,saved.people[0],target(saved.people[2]),{key:'换人'})
 saved.t++
 assert.equal(deliverSignal(saved,saved.people[0],target(saved.people[2]),{key:'换人'}).ok,true)
})
test('至多保留八条，同轮拥挤时不能挤掉尚未可读的消息',()=>{
 const {w,a}=fixture(10)
 for(const b of w.people.slice(1,9))assert.equal(deliverSignal(w,b,target(a),{key:'轮',value:b.id}).ok,true)
 reject(w,w.people[9],target(a),{key:'轮',value:10})
 assert.deepEqual(readSignals(w,a),[])
 w.t++
 assert.deepEqual(readSignals(w,a).map(x=>x.from),[9,8,7,6,5,4,3,2])
 assert.equal(deliverSignal(w,w.people[9],target(a),{key:'轮',value:10}).ok,true)
 w.t++
 assert.deepEqual(readSignals(w,a).map(x=>x.from),[10,9,8,7,6,5,4,3])
 assert.equal(a.signals.inbox.length,8)
})
test('长度按字符计，保留布尔值、0、负数和汉字原文',()=>{
 const {w,a,b}=fixture()
 const key='𠮷'.repeat(16)
 for(const value of [false,true,0,-7.25,'春'.repeat(48),'𠮷'.repeat(48),'many words']){
  assert.equal(deliverSignal(w,a,target(b),{key,value}).ok,true)
  w.t+=2
  assert.deepEqual(readSignals(w,b)[0],{key,value,from:a.id,life:a.life,age:2})
 }
})
test('拒绝不可见字符、非有限数、嵌套载荷、越界地点与伪造的来源证明',()=>{
 const {w,a,b}=fixture()
 const malformed=[null,[],false,{},Object.create({key:'伪造'}),{key:1},{key:'超'.repeat(17)},
  {key:'在',at:-1},{key:'在',at:65536},{key:'在',at:1.5},{key:'在',at:'30040'},
  {key:'在',age:1},{key:'在',life:1},{key:'在',from:1},{key:'在',action:'等待'},
  {key:'在',code:'()=>1'},JSON.parse('{"key":"在","__proto__":{}}')]
 for(const key of ['', ' ', ' a','a ', 'a\u00a0b','\u202E混排','断\n行','\t','\u200b','\u2060',
  '\uFEFF','\u200D','\u2029','\u0000','\u0007','\u0301','\u2800','\u2800\uFE0F','\uD800']){
  malformed.push({key},{key:'值',value:key})
 }
 for(const value of ['超'.repeat(49),undefined,1n,NaN,Infinity,-Infinity,[],null,{},()=>true])malformed.push({key:'值',value})
 for(const data of malformed)reject(w,a,target(b),data)
})
test('文字仅作为数据，主机对象的访问器也不应在复制时执行',()=>{
 const {w,a,b}=fixture()
 let invoked=false
 const getter={key:'字',get value(){invoked=true;return 4}}
 reject(w,a,target(b),getter)
 assert.equal(invoked,false)
 const literal='() => { throw "untrusted text" }'
 assert.equal(deliverSignal(w,a,target(b),{key:'字',value:literal}).ok,true)
 w.t++
 assert.equal(readSignals(w,b)[0].value,literal)
})
test('旧记录或损坏载荷不可迫使读取时修改世界，也不会夹带额外字段',()=>{
 const {w,a,b}=fixture()
 assert.equal(deliverSignal(w,a,target(b),{key:'好'}).ok,true)
 w.t++
 const row=b.signals.inbox[0]
 b.signals.inbox.unshift(null,{...row,t:w.t+1},{...row,body:{key:'坏',value:{}}},{...row,body:{key:'坏',id:45}})
 const before=JSON.stringify(w)
 assert.deepEqual(readSignals(w,b),[{key:'好',from:1,life:2,age:1}])
 assert.equal(JSON.stringify(w),before)
})
