// Each branch contains a whole natural world. The sole intervention is to
// clear one person's short run of misses. The entire fishing record, last
// failed cast, technique, tool wear, memories and other actors stay intact.
import assert from 'node:assert/strict'
import {openWorld,landscapes} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {shoal} from '../core/fishery.mjs'

const stories=[
 {key:'grain',title:'先去领粮',seed:750,landscape:'delta',id:9,miss:2,ticks:[22,23,28,31]},
 {key:'catch',title:'再试一回',seed:759,landscape:'delta',id:9,miss:2,ticks:[19,20,21,23]},
 {key:'wood',title:'做把木叉',seed:754,landscape:'banks',id:18,miss:3,ticks:[117,119,121,125,126]}
]
const person=(w,s)=>w.people[s.id-1]
function advance(w){step(w);w.pending=[]}
function row(w,s){
 const a=person(w,s),pool=shoal(w,s.p)
 assert(a&&!a.dead&&a.life===s.life&&pool)
 const shift=w.river.fishing.shifts?.find(x=>x.t===w.t&&x.id===a.id)
 const action=w.river.fishing.history.find(x=>x.t===w.t&&x.id===a.id&&x.tag!=='观摩')
 return {t:w.t,p:a.p,act:a.act,wood:a.wood,bag:a.bag,fork:a.fishing.gear[1],
  food:Math.round(a.food*10)/10,fish:pool.n,note:shift?.what||action?.what||''}
}
function branch(w,s){
 const copy=structuredClone(w),run=person(copy,s).fishing.run
 assert.deepEqual([run.t,run.p,run.n],[s.start,s.p,s.miss])
 run.n=0
 const verified=structuredClone(copy)
 person(verified,s).fishing.run.n=s.miss
 assert.deepEqual(verified,w)
 return copy
}
function certify(s){
 const {kept:k,clear:c}=s.views
 assert.deepEqual(k[s.start],c[s.start])
 if(s.key==='grain'){
  assert.deepEqual([k[23].act,c[23].act,c[28].act],['取粮','空手而归','空手而归'])
  assert.equal(k[31].p,s.goal)
  assert.deepEqual([k[31].bag,c[31].bag],[1,0])
  assert.equal(Math.round(k[31].food-c[31].food),45)
 }else if(s.key==='catch'){
  assert.deepEqual([k[20].act,c[20].act,c[21].act],['取粮','捕到鱼','进食'])
  assert.deepEqual([c[20].bag,c[21].bag],[1,0])
  assert.equal(c[20].fish+1,k[20].fish)
  assert.equal(k[23].p,s.goal)
  assert(k[21].food<c[21].food&&k[23].food>90)
 }else{
  assert.deepEqual([k[119].act,k[121].wood,k[125].act,k[125].wood],['采木',2,'做木叉',1])
  assert.deepEqual([k[125].fork,k[126].fork,c[126].fork],[5,4,0])
  assert.deepEqual([k[126].act,c[125].act],['捕到鱼','空手而归'])
  assert.equal(Math.round(k[126].food-c[126].food),38)
 }
}
export async function tides({g,guide,check,add}){
 const d=guide.tides={schema:20,order:stories.map(s=>s.key),scenes:{}}
 for(const story of stories){
  const w=openWorld({play:'guardian',landscape:story.landscape,seed:story.seed,offline:true},d.schema)
  const start=story.ticks[0],end=story.ticks.at(-1)
  while(w.t<start)advance(w)
  const a=person(w,story),p=a.fishing.last.p
  const s=d.scenes[story.key]={...story,start,end,p,life:a.life,name:a.name,
   basin:landscapes[story.landscape][0],pool:shoal(w,p).name,worlds:{},views:{}}
  const clear=branch(w,s)
  for(const [side,state] of [['kept',w],['clear',clear]]){
   state.title='收竿 · '+s.title+' · '+(side==='kept'?'记得连败':'清掉次数')
   const rows=s.views[side]={}
   for(let t=start;t<=end;t++){
    if(t>start)advance(state)
    const who=person(state,s)
    if(side==='kept'&&!s.goal&&who.act===(s.key==='wood'?'采木':'取粮'))s.goal=who.goal
    rows[t]=row(state,s)
    await g.commit(state,null,'',t===start)
    s.worlds[side]=g.id
   }
   await g.checkpoint()
   for(let t=start;t<=end;t++){
    const frame=await g.db('time',{t})
    const saved=await g.db('at',{fid:frame.fid})
    assert.equal(saved.t,t)
    assert.equal(saved.river.schema,20)
    assert.deepEqual(row(saved,s),rows[t])
    if(t===start)assert.equal(person(saved,s).fishing.run.n,side==='kept'?s.miss:0)
   }
   if(story!==stories[0]||side!=='kept')(guide.elsewhere??=[]).push(g.id)
  }
  certify(s)
  check.push({story:'收竿',id:s.id,seed:s.seed,schema:d.schema,start,end,worlds:s.worlds,
   intervention:'fishing.run.n',before:s.miss,after:0,kept:s.views.kept[end],clear:s.views.clear[end]})
 }
 const s=d.scenes.grain
 add('该收竿了吗？','阿木连着两回没捉到鱼。去粮仓会快一点吗？换一条河，再跟阿夏去林子里找根做叉的木头。',s.worlds.kept,
  {page:'收竿',p:s.views.kept[s.start].p,t:s.start,zoom:3.5})
}
