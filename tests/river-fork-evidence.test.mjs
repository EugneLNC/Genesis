import test from 'node:test'
import assert from 'node:assert/strict'
import {dist,valid,xy} from '../core/web/land.js'
import {nearPassage} from '../core/exploring.mjs'
import {distinguish,matchProgram,testOrder} from '../core/fork-evidence.mjs'
import {run} from '../core/rules.mjs'

test('只读可见半径内的去路，地图边缘、隔山、纵向都没有穿透',()=>{
 const sight=(p,q,d,wall)=>nearPassage(p,q,d,v=>{
  assert.ok(valid(v)&&dist(p,v)<=Math.min(d,6))
  if(wall!=null)assert.ok(dist(p,v)<=dist(p,wall))
  return v!==wall
 })
 const a=xy(80,50)
 for(const m of [1,-1,256,-256]){
  assert.deepEqual(sight(a,a+m,4,a+3*m),{ahead:2,sideExits:4})
  assert.deepEqual(sight(a,a+m,15),{ahead:6,sideExits:10})
  assert.deepEqual(sight(a,a+m,1),{ahead:1,sideExits:0})
  assert.deepEqual(sight(a,a+m,0),{ahead:0,sideExits:0})
 }
 assert.deepEqual(sight(0,1,6),{ahead:6,sideExits:5})
 assert.deepEqual(sight(255,256,5),{ahead:0,sideExits:0})
 assert.deepEqual(sight(65535,65534,3),{ahead:3,sideExits:2})
 assert.deepEqual(sight(254,255,3),{ahead:1,sideExits:1})
})
function lesson(){
 const from={p:123,fresh:6,march:2,ahead:2,sideExits:3}
 const to={p:456,fresh:4,march:1,ahead:4,sideExits:7}
 const alt={...to,p:654,sideExits:6}
 const fourth={...from,p:321,fresh:1}
 const input={state:{},hour:67,nearby:[from,to,alt,fourth]}
 return {from,to,alternatives:[alt],picked:{input}}
}
const act=(basis,span=3)=>'x=>{const opts=x.nearby,first=opts.slice().sort((a,b)=>b.fresh-a.fresh)[0];'+matchProgram(basis,'march','<',span)
test('能区分每条确实有害的路，打乱顺序不改答案。隐藏线索或再次打平就放弃',()=>{
 const sample=lesson(),basis=distinguish(sample)
 assert.deepEqual(basis.rank,['ahead','sideExits'])
 const fn=act(basis)
 const code='x=>('+fn+')(x)??{action:"默认"}'
 const check=testOrder(code,sample,basis)
 assert.equal(check.orders,24)
 assert.equal(check.concealed,'交还本能')
 assert.equal(testOrder('x=>({action:"探路",target:x.nearby[1].p})',sample,basis),undefined)
 const {input}=sample.picked
 const r=run(fn,input)
 assert.equal(r.target,456)
 assert.equal(run(fn,{...input,state:r.state,hour:70}).target,123)
 assert.equal(run(fn,{...input,state:r.state,hour:71}),null)
 assert.equal(run(fn,{...input,state:r.state,hour:115}).target,456)
 sample.alternatives[0].sideExits++
 assert.equal(run(fn,input),null)
 assert.equal(distinguish(sample),undefined)
})
test('没有实际反例、两项特征各有胜负、未知特征和位置重复都不能支撑该分辨法',()=>{
 const s=lesson()
 assert.equal(distinguish({...s,alternatives:[]}),undefined)
 s.alternatives[0].ahead++
 s.alternatives.push(Object.assign(s.picked.input.nearby[3],{ahead:3,sideExits:8}))
 assert.equal(distinguish(s),undefined)
 const t=lesson()
 delete t.to.sideExits
 assert.equal(distinguish(t),undefined)
 const u=lesson()
 u.from.p=u.to.p
 assert.equal(distinguish(u),undefined)
 assert.equal(matchProgram({rank:['unknown']},'march','<',0),undefined)
 assert.equal(matchProgram({rank:['ahead']},'march','<',12),undefined)
})
