import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {deposit,oreSite,sampleOre,prospect,smelt,reinforce,furnaceJob,furnaceTable} from '../core/copper.mjs'
import {settleStudy,prepareStudy} from '../core/reflection.mjs'
import {riverPage} from '../core/river-view.mjs'
import {discern} from '../core/divinity.mjs'

function sample(){
 const w=openWorld({seed:756,play:'guardian',offline:true})
 w.t=667
 const p=35964
 Object.assign(w.tiles,{[p]:4})
 w.river.soil[p]=8
 w.items[p]='rock'
 const [a,b,c]=w.people
 for(const v of [a,b,c]){
  Object.assign(v,{kind:'human',age:140,p,trait:'储备',hand:{made:1},tool:{left:12},wood:4,stone:1,food:85,water:80,hp:100,memory:[],generation:v.id})
  sampleOre(w,v,p)
 }
 return {w,p,a,b,c}
}
const tryIt=(w,a,others=[])=>prospect(w,a,{a,action:'探索',target:a.p},others)
test('固定地形的矿脉会耗尽，重新出现的石堆不补铜，旧世界维持石器材料',()=>{
 const {w,p,a}=sample()
 assert.equal(w.river.copper.found,2)
 assert.equal(oreSite(w,p).mined,2)
 assert.equal(deposit(w,p),0)
 w.used[p]=w.t+12
 assert.equal(oreSite(w,p).present,false)
 delete w.used[p];a.smith.ore=0
 sampleOre(w,a,p);assert.equal(a.smith.ore,0)
 w.river.schema=11
 assert.equal(oreSite(w,p),undefined)
 assert.equal(riverPage(w,{page:'学法',id:a.id}).copper,undefined)
})
test('潮湿、平地和岩坡改变真实试炉结果，失败也消耗矿料与柴，紧急行为优先',()=>{
 for(const [land,ok] of [[9,false],[4,false],[10,true]]){
  const {w,p,a}=sample()
  w.river.soil[p]=land
  const intent={a,emergency:true,action:'觅食'}
  assert.equal(prospect(w,a,intent,[]),intent)
  const z=tryIt(w,a)
  assert.equal(z.forge.stove,'浅炉')
  smelt(w,z)
  assert.deepEqual([a.smith.ore,a.wood,a.smith.charges,a.smith.attempts[0].ok],[0,3,ok?6:0,ok])
  smelt(w,z);assert.equal(w.river.copper.trials,1)
 }
})
test('亲历失败促使换炉。改写本人炉法不能提高凭空产量，未经洞察不给看代码',()=>{
 const {w,a}=sample()
 smelt(w,tryIt(w,a))
 const job=furnaceJob(w,a),msg=prepareStudy(w,job)
 assert.equal(job.role,'炉法');assert.ok(msg[1].includes('浅炉'))
 assert.throws(()=>furnaceTable("x=>'十倍产铜'"))
 const v=settleStudy(w,job,{name:'留柴复烧',why:'上次只剩下黑渣',code:"x=>x.wet?'厚炭':'风炉'"},{model:'离线测试'})
 assert.ok(v.adopted);assert.equal(a.smith.ore,0);assert.equal(a.smith.charges,0)
 const query={page:'学法',id:a.id,version:v.codeVersion}
 const hidden=riverPage(w,query)
 assert.ok(hidden.hidden&&!hidden.chosen&&!hidden.smith&&!hidden.intelligence.length)
 discern(w,a.id)
 const open=riverPage(w,query)
 assert.equal(open.chosen.changes.observed,1)
 assert.equal(open.smith.v,v.codeVersion)
 w.t++;a.smith.ore=1
 const next=tryIt(w,a)
 assert.equal(next.forge.rule,v.codeVersion)
 assert.equal(next.forge.stove,'风炉')
 smelt(w,next);assert.equal(a.smith.made,1)
 assert.equal(w.river.copper.uses,0)
})
test('亲眼观摩只形成线索，不能隔空复制经验；实际使用才算增产',()=>{
 const {w,a,b,c,p}=sample()
 a.trait='探索';c.p+=5
 b.links={[a.id]:{trust:90,hate:0}}
 smelt(w,tryIt(w,a,[b,c]))
 assert.equal(b.smith.lessons.length,1);assert.equal(b.smith.uses,0);assert.ok(!c.smith)
 w.t++
 const base=structuredClone(b);base.smith.lessons=[]
 assert.equal(tryIt(w,base).forge.stove,'浅炉')
 const z=tryIt(w,b)
 assert.equal(z.forge.teacher,a.id)
 smelt(w,z)
 assert.equal(w.river.copper.learned,1)
 assert.equal(w.river.age.progress.铜作,undefined)
 b.wood=9;reinforce(w,b,'tree',2)
 assert.equal(b.smith.uses,0)
 b.wood=1;reinforce(w,b,'tree',2)
 assert.deepEqual([b.wood,b.smith.uses,b.smith.charges,w.river.copper.uses,w.river.age.progress.铜作[1].amount],[2,1,5,1,1])
 assert.equal(w.river.history.length,0)
 assert.equal(w.river.copper.mined[p],2)
})
test('会用同一种炉法的匠人再看到示范，不算向旁人新学了一次',()=>{
 const {w,a,b}=sample()
 a.trait='探索';b.trait='探索';b.links={[a.id]:{trust:90,hate:0}}
 smelt(w,tryIt(w,a,[b]));w.t++
 smelt(w,tryIt(w,b))
 assert.equal(w.river.copper.observed,1)
 assert.equal(w.river.copper.learned,0)
})
