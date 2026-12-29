import test from 'node:test'
import assert from 'node:assert/strict'
import {activeResidents,clearSlot,indexed,invalidateRoster,prepareRoster,rosterMember} from '../core/roster.mjs'

const person=id=>({id,kind:'human',name:'村民'+id,life:1,age:54,hp:95,food:61.5,water:90,
 parents:[],generation:1,memory:[],policy:null,links:{},stories:[],skills:[],mind:{goal:'探路'}})
const world=n=>({people:Array.from({length:n},(_,i)=>person(i+1)),lost:[],river:{schema:62}})

test('小聚落与旧版世界保留原始居民对象',()=>{
 const small=world(219),legacy=world(220)
 delete legacy.river
 for(const w of [small,legacy]){
  const a=w.people[0]
  assert.equal(prepareRoster(w),w)
  assert.equal(w.people[0],a)
  assert.equal(rosterMember(w,a),a)
  assert.equal(indexed(w),undefined)
 }
})
test('大城准备后保留首批居民、人物关系、记忆和扩展字段，反复准备不改写活动者',()=>{
 const w=world(240)
 w.people[1].dead=true
 const dead=w.people[1]
 const first=w.people[0]
 first.links[2]={trust:87}
 first.memory.push({p:303,k:'house',stock:26,t:51,source:2})
 first.heardRite={by:2,origin:3}
 first.experiment={round:2,observations:[8,5]}
 first.policy={code:'x=>"默认"',uses:1}
 const expected=JSON.parse(JSON.stringify(w))
 prepareRoster(w)
 assert.equal(dead,w.people[1])
 assert.equal(w.people[0].links,first.links)
 assert.equal(w.people[0].memory,first.memory)
 const saved=JSON.parse(JSON.stringify(w))
 for(const a of saved.people){
  const old=expected.people[a.id-1]
  for(const key in old)assert.deepEqual(a[key],old[key])
 }
 const prepared=w.people.slice()
 prepareRoster(w)
 for(let i=0;i<w.people.length;i++)assert.equal(w.people[i],prepared[i])
 clearSlot(w.people[0],'policy')
 assert.equal(w.people[0].policy,undefined)
 const reloaded=prepareRoster(JSON.parse(JSON.stringify(w)))
 assert.equal(JSON.stringify(reloaded),JSON.stringify(w))
})
test('死亡、再生和新生儿不会串用模板，活人次序与统计仍按身份记录',()=>{
 const w=prepareRoster(world(220))
 const a=w.people[1]
 assert.equal(activeResidents(w).length,220)
 a.dead=true;w.lost.push({id:2,life:1})
 const child=rosterMember(w,{...person(221),parents:[1,2],generation:2})
 w.people.push(child)
 assert.deepEqual(activeResidents(w).map(a=>a.id),w.people.filter(a=>!a.dead).map(a=>a.id))
 a.life++;a.dead=false
 invalidateRoster(w)
 const d=indexed(w)
 assert.equal(d.living[1],a)
 assert.equal(d.living.length,221)
 assert.equal(d.births,1)
 assert.equal(d.deaths,1)
 child.memory.push({p:71,k:'water'})
 child.links[1]={trust:84}
 assert.deepEqual(w.people[0].memory,[])
 assert.deepEqual(w.people[0].links,{})
})
