import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {chooseHeir} from '../core/commons.mjs'
import {riverPage} from '../core/river-view.mjs'
import {apprentice,betterTool,newPupil} from '../core/apprentices.mjs'
import {force} from '../core/craft.mjs'

function bench(){
 const w=openWorld({play:'guardian',seed:750,offline:true})
 w.t=70
 w.river.classesUntil=125
 const a=w.people[0],b=w.people[1]
 const d={id:1,name:'短柄石斧',long:false,wedge:true,time:3,life:8,stone:1}
 w.crafts.patterns=[d]
 Object.assign(a,{p:30000,food:78,water:79,age:50,hp:100,trait:'探索',sight:4,links:{[b.id]:{trust:40,hate:0}},hand:{practice:{},jobs:1,known:[]}})
 Object.assign(b,{p:30001,act:'示范手艺',tool:{id:1,serial:125,wear:3},tutoring:{until:116},hand:{practice:{1:57}}})
 return {a,b,d,w,look:()=>apprentice(w,a,a.hand,[b],force)}
}
test('陌生老师须连续示范同一件工具，换人、隔时、复活或换工具会从头观察',()=>{
 const {a,b,w,look}=bench()
 assert.equal(look().action,'核实手艺')
 w.t+=2
 assert.equal(look().action,'核实手艺')
 b.tool.serial++
 w.t++
 assert.equal(look().action,'核实手艺')
 b.life++
 w.t++
 assert.equal(look().action,'核实手艺')
 w.t++
 assert.equal(look().times,2)
 a.hand.observing.teacher=3
 assert.equal(look().action,'核实手艺')
 a.links[b.id].trust=55
 w.t++
 assert.equal(look().b,b)
})
test('困饿、仇恨或距离会阻碍学习，学徒可以主动靠近，不接受没有用过的教具',()=>{
 const {a,b,look}=bench()
 b.p=a.p+5
 assert.equal(look(),undefined)
 b.p=a.p+3
 assert.equal(look().action,'去看示范')
 b.p=a.p
 a.links[b.id].hate=40
 assert.equal(look(),undefined)
 a.links[b.id].hate=0
 a.food=42
 assert.equal(look(),undefined)
 a.food=76
 b.tool.wear=0
 assert.equal(look(),undefined)
 b.tool.wear=1
 b.hand.practice={}
 assert.equal(look(),undefined)
})
test('已会石器的人仍会学习更适合另一种工作的形制，不重复学用熟的配方',()=>{
 const {a,d,w}=bench()
 a.hand.known=[d.id]
 const mallet={...d,id:2,wedge:false,long:true,time:5,life:10}
 assert.equal(betterTool(w,a.hand,d,force),false)
 assert.equal(betterTool(w,a.hand,mallet,force),true)
 a.hand.practice[mallet.id]=70
 assert.equal(betterTool(w,a.hand,mallet,force),false)
})
function tick(w,n){
 while(w.t<n){
  const r=w.river
  if(r.choice)chooseHeir(w,r.choice.options.includes(r.guard)?r.guard:r.choice.options[0])
  step(w)
  w.pending=[]
 }
}
test('弦月自己找到两处外乡传人。中断同一条神谕，不能抢走居民独立取得的成果',()=>{
 const w=openWorld({play:'guardian',seed:750,offline:true},14)
 tick(w,792)
 const g=w.river.gods[2],m=g.oracles.at(-1)
 assert.equal(m.t,792)
 assert.equal(g.ledger.at(-1).n,3)
 assert.equal(m.witnesses.length,0)
 const lost=structuredClone(w)
 delete lost.people[m.who-1].message
 assert.equal(lost.river.gods[2].spent,g.spent)
 const credited=()=>w.river.school?.notes.filter(x=>x.oracle===m.id&&x.kind==='异地传承')||[]
 tick(w,832)
 assert.equal(credited().length,0)
 assert.equal(w.people[43].tool.wear,0)
 tick(w,833)
 assert.equal(credited().length,1)
 const a=w.people[43],u=a.tool
 assert.ok(u.sponsor)
 assert.equal(newPupil(w,a,u),false)
 const previous=w.river.age.gods[2].pupils
 assert.equal(previous[44],a.tribe)
 assert.equal(newPupil(w,{...a,tribe:9},{...u,sponsor:{...u.sponsor,home:9}}),false)
 const copy=structuredClone(w)
 delete copy.river.age.gods[2].pupils[a.id]
 assert.equal(newPupil(copy,a,u),true)
 assert.equal(newPupil(copy,{...a,life:a.life+1},u),false)
 assert.equal(newPupil(copy,a,{...u,maker:1}),false)
 assert.equal(newPupil(copy,{...a,tribe:8},u),false)
 tick(w,852)
 assert.equal(credited().length,1)
 tick(w,854)
 tick(lost,854)
 assert.deepEqual(credited().map(x=>[x.id,x.t,x.mentor,x.serial,x.home]),[[44,833,12,141,1],[45,854,13,146,4]])
 assert.equal(w.river.age.immortal.via,'跨文明影响')
 assert.notEqual(lost.river.age.immortal?.via,'跨文明影响')
 assert.ok(lost.people[43].tool?.wear)
 assert.ok(lost.people[44].tool?.wear)
 const page=riverPage(w,{page:'学法',id:44})
 assert.ok(page.hidden)
 assert.ok(page.school.notes.some(e=>e.t===854&&e.kind==='异地传承'))
 assert.ok(page.school.notes.every(x=>!('oracle' in x)&&!('choice' in x)&&!('reason' in x)))
 assert.equal(riverPage(w,{page:'地块',p:w.focus}).school,undefined)
 tick(w,864)
 assert.equal(w.river.history.at(-1).immortal.via,'跨文明影响')
 assert.equal(w.river.age.gods[2]?.pupils?.[44],undefined)
})
