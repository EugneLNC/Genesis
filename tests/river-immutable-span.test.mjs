import {test} from 'node:test'
import assert from 'node:assert/strict'
import {serialize,deserialize} from 'node:v8'
import {crc32} from 'node:zlib'
import {isDeepStrictEqual} from 'node:util'
import {step,frame} from '../core/sim.mjs'
import {revive} from '../core/world.mjs'
import {prepareRoster} from '../core/roster.mjs'
import {compressState,expandState} from '../core/archive-codec.mjs'
import {world} from './river-archive-offline.mjs'
import {candidate,reference,restorePacked} from './river-immutable-span.mjs'
import {recordDeparted,changesSince} from './river-immutable-window.mjs'

const image=(w,f)=>{
 const raw=serialize(w)
 return {w:7,f,t:w.t,data:compressState(raw,true),checksum:crc32(raw)}
}
const next=w=>{step(w,false);w.pending=[]}
const advance=w=>{for(let i=0;i<96;i++)next(w)}
const independent=b=>prepareRoster(deserialize(expandState(b.data)))
function sample(){
 // A stable byte run shared with a person. The lesson is also shared
 // with a living witness. Neither must be materialized as a separate copy.
 const archive=Buffer.alloc(1048576+391)
 let seed=247
 for(let i=0;i<archive.length;i++){
  seed=Math.imul(seed,1664525)+1013904223|0
  archive[i]=seed>>>24
 }
 const w={archive,...world(25,96)}
 const old=w.people.find(a=>a.dead&&a.kind==='human')
 assert.ok(old)
 old.archive=archive
 old.learnt=w.people[0].learnt=w.recoveryTest.left
 old.partner=1
 const a=image(w,100)
 advance(w)
 old.partner=undefined
 const b=image(w,196)
 advance(w)
 return {a,b,w,id:old.id}
}
function decode(row,get){
 const packed=restorePacked(row,get)
 const raw=expandState(packed)
 assert.equal(crc32(raw),row.checksum)
 return prepareRoster(deserialize(raw))
}

test('研究样本在两个来源之间切换。复活前后的记忆、人物引用与逐时演化保持一致',()=>{
 const {a,b,w,id}=sample()
 const left=reference(a),right=reference(b)
 const old=w.people[id-1],life=old.life
 assert.equal(independent(a).people[id-1].partner,1)
 assert.equal(independent(b).people[id-1].partner,undefined)
 const records=recordDeparted(independent(a))
 assert.ok(records.shared.residents&&records.shared.owners.living)
 const diff=changesSince(independent(b),records)
 assert.ok(diff.fields.partner)
 assert.equal(diff.missing,0)
 assert.ok(revive(w,old,{times:2,cost:0,p:w.people[0].p,hp:80,memory:'all'},'probe'))
 assert.ok(changesSince(w,records).fields.life)
 const state=image(w,292)
 const patch=candidate(state,left,right)
 assert.ok(patch&&patch.data.length<state.data.length*.85)
 const get=(world,f)=>world===a.w&&(f===a.f?a:f===b.f?b:null)
 assert.ok(state.data.equals(restorePacked(patch,get)))
 const victim={...a,data:Buffer.from(a.data)}
 victim.data[321]^=1
 const alternate=(world,f)=>f===a.f?victim:get(world,f)
 assert.ok(state.data.equals(restorePacked(patch,alternate)))
 const restored=decode(patch,alternate)
 const full=independent(state)
 assert.ok(isDeepStrictEqual(restored,full))
 assert.equal(restored.people[id-1].life,life+1)
 assert.equal(restored.people[id-1].dead,false)
 assert.equal(restored.people[id-1].learnt,restored.people[0].learnt)
 assert.equal(restored.people[id-1].learnt,restored.recoveryTest.left)
 assert.equal(restored.archive,restored.people[id-1].archive)
 assert.ok(restored.archive.equals(w.archive))
 const branch=decode(patch,get)
 branch.people[id-1].learnt.tag='另一条时间线'
 assert.equal(branch.people[0].learnt.tag,'另一条时间线')
 assert.notEqual(restored.people[0].learnt.tag,branch.people[0].learnt.tag)
 // The live roster expands empty slots on reopening a formerly dead
 // resident. Compare both reloads in full, then the live public view.
 const values=a=>Object.fromEntries(Object.entries(a).filter(([,value])=>value!==undefined))
 for(let i=0;i<12;i++){
  next(w);next(restored);next(full)
  assert.ok(isDeepStrictEqual(restored,full),'完整件和双来源在第 '+i+' 步有差异')
  assert.ok(isDeepStrictEqual(values(restored.people[id-1]),values(w.people[id-1])))
  assert.deepEqual(frame(restored),frame(w))
 }
 assert.ok(independent(a).people[id-1].dead)
 assert.equal(independent(b).people[id-1].life,life)
})

test('不能引用同小时、别的世界或未来的来源。损坏、双份缺失和嵌套差分全部拒绝',()=>{
 const {a,b,w}=sample()
 const x=reference(a),y=reference(b),state=image(w,292)
 const patch=candidate(state,x,y)
 assert.ok(patch)
 for(const bad of [{t:b.t},{t:state.t+96},{w:2},{f:state.f+1}]){
  assert.throws(()=>candidate(state,{...x,...bad},y))
 }
 for(const bad of [{w:2},{f:999},{t:w.t-1},{checksum:0},{data:patch.data.subarray(0,70)}]){
  assert.throws(()=>restorePacked({...patch,...bad},()=>a))
 }
 assert.throws(()=>restorePacked(patch,()=>undefined))
 assert.throws(()=>restorePacked(patch,(world,fid)=>{
  const source=fid===a.f?a:b
  const data=Buffer.from(source.data)
  data[123]^=1
  return {...source,data}
 }))
 assert.throws(()=>restorePacked(patch,()=>({...a,w:9})))
 assert.throws(()=>restorePacked(patch,()=>patch))
 assert.throws(()=>reference(patch))
 const corrupt=Buffer.from(patch.data)
 corrupt[corrupt.length-1]^=1
 assert.throws(()=>restorePacked({...patch,data:corrupt},()=>a))
})
