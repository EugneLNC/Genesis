// A-yu tries to feed herself at two different inlets. In each control remove
// only her most recent failed attempt; even the wear on the fork is retained.
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {shoal} from '../core/fishery.mjs'
import {step} from '../core/sim.mjs'
const subject=w=>w.people[12],starts=[56,84]
function advance(w){step(w);w.pending=[]}
function publicRow(w,p){
 const a=subject(w),e=w.river.fishing?.history.find(e=>e.t===w.t&&e.id===a.id)
 return {t:w.t,where:a.p,act:a.act,wood:a.wood,food:Math.round(a.food*10)/10,fish:shoal(w,p).n,
  text:e?.what||'离开了岸边',method:e?.method??null,gear:a.fishing?.gear?.slice()||[0,0,0]}
}
function forget(w,prior){
 const fork=structuredClone(w),a=subject(fork),s=a.fishing
 assert.equal(s.last.t,w.t);assert.equal(s.last.ok,false)
 const {kind,method}=s.last
 if(prior){
  s.last=prior.last
  s.results[kind][method]=prior.results[kind][method]
  s.missed=prior.missed
  assert.deepEqual({...s,gear:prior.gear},prior)
 }else{
  assert.deepEqual([s.missed,s.landed,s.watched],[1,0,0])
  delete a.fishing
 }
 const copy=structuredClone(fork)
 subject(copy).fishing=subject(w).fishing
 assert.deepEqual(copy,w)
 return fork
}
export async function angler({g,guide,check,add}){
 const seed=750
 const w=openWorld({play:'guardian',landscape:'delta',seed,offline:true},19)
 const d=guide.angler={seed,person:subject(w).name,id:13,starts,scenes:{}}
 const branches=[]
 w.title='阿鱼学捕鱼 · 记得失手'
 const save=async (v,info,key,fresh)=>{
  const t=v.t
  info.views[key][t]=publicRow(v,info.p)
  await g.commit(v,null,'',fresh)
  info.worlds[key]=g.id
 }
 for(let t=1;t<=87;t++){
  const start=t<84?56:84
  const before=t===start?structuredClone(subject(w).fishing):null
  advance(w)
  if(t<56)continue
  if(t===start){
   d.scenes[start]={p:subject(w).fishing.last.p,worlds:{},views:{kept:{},lost:{}}}
   branches.push(forget(w,before))
  }
  if(t<=start+3)await save(w,d.scenes[start],'kept',t===56)
  else await g.commit(w)
 }
 const verify=async (info,key)=>{
  await g.checkpoint()
  for(const [t,row] of Object.entries(info.views[key])){
   const {fid}=await g.db('time',{t:+t})
   assert.deepEqual(publicRow(await g.db('at',{fid}),info.p),row)
  }
 }
 for(const info of Object.values(d.scenes))await verify(info,'kept')
 for(const [j,c] of branches.entries()){
  const start=starts[j],info=d.scenes[start]
  c.title='阿鱼学捕鱼 · 忘了第 '+start+' 时的失手'
  for(let i=0;i<4;i++){
   if(i)advance(c)
   await save(c,info,'lost',!i)
  }
  await verify(info,'lost')
  const {kept:a,lost:b}=info.views
  assert.deepEqual(a[start],b[start])
  assert.deepEqual([a[start+1].act,b[start+1].act],[j?'做鱼篓':'做木叉','空手而归'])
  assert.equal(a[start+1].wood,b[start+1].wood-(j?2:1))
  assert.deepEqual([a[start+2].act,b[start+2].act,b[start+3].act],['捕到鱼',j?'做鱼篓':'做木叉','捕到鱼'])
  assert.equal(Math.round(a[start+2].food-b[start+2].food),38)
  assert.equal(a[start+3].fish,b[start+3].fish)
  ;(guide.elsewhere??=[]).push(info.worlds.lost)
  check.push({start,who:d.person,gear:a[start+1].act,until:start+3,fish:a[start+3].fish})
 }
 add('阿鱼学捕鱼','徒手捉不到，木叉也会失手。两次从同一刻出发，看阿鱼怎么用自己的经历换一种办法。',d.scenes[56].worlds.kept,{p:d.scenes[56].p,t:56,page:'渔火',zoom:4})
}
