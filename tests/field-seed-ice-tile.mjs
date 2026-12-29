// Controlled component exercises, intentionally separate from unmodified
// populations. Two pre-existing tools and summer catches are prepared by
// the ordinary engine before testing a frozen bank.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {readFileSync} from 'node:fs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const tag=import.meta.main?(process.argv[2]||'live'):'live'
assert.match(tag,/^[a-z0-9]+$/)
const root='test-results/rivers/field-seed-'+tag+'/'
const engine=tag==='live'?{tag}:JSON.parse(readFileSync(root+'engine.json'))
const load=f=>import('../'+(tag==='live'?'':root)+'core/'+f)
const {openWorld}=await load('rivers.mjs')
const {tryBank,shoal,castLine,learnByWater}=await load('fishery.mjs')
const {hash}=await load('web/land.js')
const {run}=await load('rules.mjs')
const {make,produce}=await load('craft.mjs')
const {pickIce,iceProgram}=await load('winter-fishery.mjs')
function scene(){
 const w=openWorld({seed:5100,play:'guardian',offline:true},72)
 w.river.schema=76;w.river[tag==='live'?'winterTrial':'iceTrial']='taught'
 const [a,b]=w.people
 w.t=338
 const bank=from=>{
  for(let p=from;p<from+900;p++){
   w.tiles[p]=2;w.tiles[p+1]=4
   if(shoal(w,p)&&p%256<235)return p
  }
  assert.fail('no bank')
 }
 const p=bank(27783),q=bank(40202)
 const design={name:'双石斧',wood:2,stone:2,long:true,wedge:true,time:5,life:14,id:1}
 w.crafts.patterns.push(design)
 for(const [i,x] of [a,b].entries()){
  const site=i?q:p
  Object.assign(x,{p:site+1,from:site+1,age:300,hp:100,water:80,food:15,bag:0,wood:5,stone:2,parents:[],sight:4,trait:'探索',memory:[],
   hand:{jobs:0,blunt:0,fail:0,used:0,made:0,known:[1],practice:{},job:{id:1,hours:0,source:'补做'}}})
  x.links={[i?a.id:b.id]:{trust:90,hate:0,friend:80}}
  for(let j=0;j<design.time;j++){w.t++;make(w,x,{})}
  assert.equal(x.tool.left,14);assert.equal(x.wood,3);assert.equal(x.stone,0)
  produce(w,x,'tree',2)
  assert.ok(x.hand.practice[1]&&x.hand.used===1)
  while(hash(w.seed+3409,site,w.t)>.09)w.t++
  assert.ok(w.t<504)
  castLine(w,{a:x,angling:0,target:site})
  assert.equal(x.fishing.landed,1)
  assert.equal(x.fishing.places[0].p,site)
  x.food=15
 }
 w.t=504
 a.memory=[{k:'water',p,t:504}]
 b.memory=[{k:'water',p:q,t:504}]
 return {w,p,q}
}
const {w:reference,p,q}=scene()
const plan=(w,x,more={})=>tryBank(w,x,{a:x,e:{},action:'探索',...more})
const act=(w,x,observer)=>{
 x.memory[0].t=w.t
 x.from=x.p
 const z=plan(w,x)
 assert.ok(z.iceFishing)
 x.act=z.action
 castLine(w,z)
 const audience=observer?[z,{a:observer,action:'探索'}]:[z]
 learnByWater(w,audience)
 w.t++
 return z
}
const drill=(w,withB=true)=>{
 const [a,b]=w.people
 if(withB)b.p=a.p
 const step1=act(w,a,withB?b:null)
 assert.equal(step1.iceFishing.kind,'touch')
 const start=w.river.fishing.caught
 for(let i=0;i<10&&!w.river.winterFood.opened;i++){
  const before=a.tool.left
  const strike=act(w,a,withB?b:null)
  assert.equal(strike.iceFishing.kind,'strike')
  assert.equal(a.tool.left,before-1)
  assert.equal(w.river.fishing.caught,start)
 }
 assert.equal(w.river.winterFood.opened,1)
}
for(const [member,key,v] of [
 ['river','schema',75],['river',tag==='live'?'winterTrial':'iceTrial','held'],['a','age',89],['a','hp',18],['a','food',36],['a','bag',1],
 ['a','tool',null],['a','supplyTrip',{}],['a','guide',{}],['a','duty',{}],['a','boatJob',{}],['a','project',{}],
 ['hand','job',{hours:1}],['hand','made',0],['hand','practice',{}],['fish','landed',0],['seen','source',8],
 ['seen','t',503],['ice',p,2],['old','teacher',2],['old','left',0],
]){
 const w=structuredClone(reference),a=w.people[0]
 const field={river:w.river,a,hand:a.hand,fish:a.fishing,seen:a.memory[0],old:a.fishing.places[0],ice:w.river.ice}
 field[member][key]=v
 assert.equal(plan(w,a).iceFishing,undefined,member+'.'+key)
}
for(const more of [{action:'取粮'},{emergency:true},{cooperate:true},{action:'觅食'},{foe:true},{policyChoice:true}]){
 const w=structuredClone(reference)
 assert.equal(plan(w,w.people[0],more).iceFishing,undefined)
}
const empty=structuredClone(reference),full=structuredClone(reference)
const oldCatch=reference.river.fishing.caught
empty.river.fishing.spots[p].left=0
empty.river.fishing.spots[p].at=504
const oldMemory=structuredClone(full.people[1].memory),places=structuredClone(full.people[1].fishing.places)
drill(empty);drill(full)
assert.deepEqual(empty.people[0].hand.iceHunt,full.people[0].hand.iceHunt)
assert.deepEqual(empty.river.winterFood.cuts,full.river.winterFood.cuts)
assert.equal(shoal(full,p).locked,true)
const [teacher,pupil]=full.people
assert.equal(pupil.hand.iceHunt.clue.by,teacher.id)
assert.deepEqual(pupil.memory,oldMemory)
assert.deepEqual(pupil.fishing.places,places)
assert.ok(!('p' in pupil.hand.iceHunt.clue))
const dry=act(empty,empty.people[0])
assert.equal(dry.iceFishing.kind,'cast')
assert.equal(empty.river.winterFood.got,0)
assert.equal(empty.river.fishing.caught,oldCatch)
assert.equal(empty.river.winterFood.barren,1)
const hidden=structuredClone(full)
hidden.t=full.river.winterFood.cuts[p].until+1
hidden.people[0].memory[0].t=hidden.t
assert.notEqual(plan(hidden,hidden.people[0]).iceFishing?.kind,'cast')
pupil.p=q+1
pupil.memory[0].t=full.t
const later=structuredClone(full)
const borrowed=act(full,pupil)
assert.equal(borrowed.iceFishing.borrowed,teacher.id)
assert.equal(borrowed.target,q)
assert.equal(pupil.fishing.places[0].p,q)
assert.equal(pupil.hand.iceHunt.strokes,1)
if(tag==='live'){
 // A borrowed gesture is not automatically a meal or proof of skill.
 assert.equal(full.river.winterFood.inspired,1)
 assert.equal(full.river.winterFood.taught,0)
 assert.equal(pupil.hand.iceHunt.supper,0)
 assert.equal(pupil.fishing.landed,1)
 assert.ok(!pupil.hand.iceHunt.confirmed)
 assert.equal(full.river.winterFood.cuts[q].open,false)
 const after=structuredClone(full),student=after.people[1]
 for(let tick=0;tick<7&&!student.hand.iceHunt.supper;tick++)act(after,student)
 assert.equal(student.hand.iceHunt.done[1].chips,0)
 assert.equal(student.hand.iceHunt.done[2].style,1)
 assert.equal(student.hand.iceHunt.done[2].opened,true)
 assert.equal(student.hand.iceHunt.supper,1)
 assert.equal(after.river.winterFood.taught,0,'changed methods before the opening')
 assert.equal(after.river.winterFood.masters,1)
 later.t+=2
 const twin=later.people[1]
 for(let tick=0;tick<7&&!twin.hand.iceHunt.supper;tick++)act(later,twin)
 assert.equal(twin.hand.iceHunt.done[1].style,0)
 assert.equal(twin.hand.iceHunt.done[1].opened,true)
 assert.equal(twin.hand.iceHunt.supper,1)
 assert.equal(twin.hand.iceHunt.taught,teacher.id)
 assert.equal(later.river.winterFood.taught,1,'same demonstrated gesture over two blows, then a meal')
 assert.equal(twin.fishing.places[0].p,q)
 assert.ok(!twin.fishing.places.some(h=>h.p===p))

}
const checks=Array.from({length:32},(_,i)=>({edge:!!(i&1),stone:!!(i&2),long:!!(i&4),deep:!!(i&8),brace:!!(i&16)}))
for(const actor of [teacher,pupil])for(const row of actor.hand.iceHunt.edits){
 assert.equal(row.code,iceProgram(row.after))
 assert.deepEqual(run('xs=>xs.map('+row.code+')',checks),checks.map(x=>pickIce(row.after,x)))
}
if(tag==='live'){
 const {viewWinterSkill,reviveWinter,winterSummary}=await load('winter-fishery.mjs')
 const {riverPage}=await load('river-view.mjs')
 const ask={page:'学法',id:teacher.id}
 assert.equal(riverPage(full,ask).winterSkill,undefined)
 full.river.gods[1].insights[teacher.id]={at:full.t,until:full.t+12,life:teacher.life}
 const view=riverPage(full,ask).winterSkill
 assert.equal(view.strokes,teacher.hand.iceHunt.strokes)
 assert.equal(view.opened,1)
 view.first.p=0
 assert.notEqual(viewWinterSkill(teacher).first.p,0)
 const pool=shoal(full,p)
 const active=winterSummary(full,[pool])
 assert.ok(active.opened>0)
 assert.equal(pool.ventUntil,full.river.winterFood.cuts[p].until)
 for(const key of ['examples','cuts','edits','clue','code','first'])assert.ok(!(key in active))
 const elder=structuredClone(teacher)
 elder.life++
 reviveWinter(elder,'skills')
 assert.equal(viewWinterSkill(elder).learnt,true)
 for(const key of ['first','firstStrike','firstFish','clue','confirmed','firstEdit','recent'])assert.ok(!viewWinterSkill(elder)[key])
 reviveWinter(elder,'none')
 assert.equal(viewWinterSkill(elder),undefined)
 const extinct=structuredClone(full)
 extinct.river.winterFood.masters=1
 extinct.people[0].dead=true;extinct.people[1].dead=true
 assert.equal(winterSummary(extinct,[]).lost,true)
 const cold=structuredClone(reference)
 const worker=cold.people[0]
 act(cold,worker)
 worker.hand.iceHunt.plans=[{when:0,mask:0,full:2,light:0}]
 worker.tool.left=1
 const trial=structuredClone(cold)
 const then=worker.wood
 const actual=act(cold,worker)
 assert.equal(actual.iceFishing.style,2)
 assert.equal(worker.wood,then-1)
 assert.ok(!worker.tool)
 assert.equal(cold.river.winterFood.braces,1)
 assert.equal(cold.river.winterFood.broken,1)
 assert.equal(cold.river.winterFood.got,0)
 // A brace is a real input, not a recipe unlocked forever.
 trial.people[0].wood=0
 assert.equal(act(trial,trial.people[0]).iceFishing.style,0)
 assert.equal(trial.river.winterFood.braces,0)
 // Seeing a demonstrator does not override distrust or distance.
 for(const kind of ['distance','hate']){
  const other=structuredClone(reference)
  const witness=other.people[1]
  if(kind==='hate')witness.links[other.people[0].id].hate=80
  if(kind==='distance')witness.p=q+1
  if(kind==='distance'){
   drill(other,false)
   const same={by:other.people[0].id,life:1,t:other.t,style:0,edge:true,stone:true}
   learnByWater(other,[{a:other.people[0],demonstrated:same,iceFishing:{p}},{a:witness}])
  }else drill(other,true)
  assert.ok(!witness.hand.iceHunt?.clue)
 }
 const frozen=structuredClone(reference)
 frozen.offline=false;frozen.river.winterTrial='held'
 assert.equal(plan(frozen,frozen.people[0]).iceFishing.kind,'touch')
}
console.log('OK',engine.tag,'physical work hours',full.river.winterFood.hours,'stock unchanged until cast','pupil keeps own site',q)
