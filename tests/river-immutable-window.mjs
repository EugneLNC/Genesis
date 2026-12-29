// Research measurements only. The calling test supplies already detached
// images from a fixed offline run. No database or file is opened.
// Recheck with windowCost(t => ({w,f,checksum,raw}), start), providing
// CRC-verified original V8 bytes rather than deserializing each city.
// Offline long1, world 2, Node 24.14.0. Each sample counts 12 checkpoints.
// start    all full    production GRA2    paired prototype    recovered after source loss
// 14016    73349688         58123204             55318971        10/10
// 17184   175870001        137285274            131067899        10/10
// 21312   356608872        235305325            215602047        10/10
// These are image bytes alone. The calculation keeps the last image full,
// tests its future patch as well, and excludes SQLite, WAL and public frames.
// recordDeparted at t=14016 found 1202 deceased people and four shared
// event objects. changesSince found partner changes on 9, 33, 53 people
// at t=14112, 14304, 14592. No person was missing in the three checks.
import assert from 'node:assert/strict'
import {crc32} from 'node:zlib'
import {serialize,deserialize} from 'node:v8'
import {anchorSeries} from '../core/anchor-codec.mjs'
import {compressState,expandState} from '../core/archive-codec.mjs'
import {candidate,reference,restorePacked} from './river-immutable-span.mjs'

// V8 can encode an object first inside a deceased resident and later store
// its reference in a witness or an event. Counting unique objects by identity
// avoids treating two equal strings or equal copies as a shared object.
function ownership(w,actors){
 const seen=new WeakMap(),shared=new Set(),owners={}
 function visit(value,id,key){
  if(!value||typeof value!=='object')return
  const owner=seen.get(value)
  if(owner!==undefined){
   if(owner!==id&&actors.has(owner)){
    shared.add(owner)
    if(actors.has(id))shared.add(id)
    const source=id<0?'world.'+key:actors.has(id)?'otherDead':'living'
    owners[source]=(owners[source]||0)+1
   }
   return
  }
  seen.set(value,id)
  if(ArrayBuffer.isView(value))return
  if(value instanceof Map)for(const [k,v]of value){visit(k,id,key);visit(v,id,key)}
  else if(value instanceof Set||Array.isArray(value))for(const item of value)visit(item,id,key)
  else for(const k in value)if(Object.hasOwn(value,k))visit(value[k],id,key)
 }
 for(const a of w.people)if(a.dead)visit(a,a.id)
 for(const a of w.people)if(!a.dead)visit(a,a.id)
 let index=-1
 for(const key of Object.keys(w))if(key!=='people')visit(w[key],index--,key)
 return {residents:shared.size,owners}
}
export function recordDeparted(w){
 assert.equal(w.offline,true)
 const actors=new Map(),fields={}
 for(const a of w.people)if(a.dead){
  actors.set(a.id,serialize(a))
  for(const [key,value] of Object.entries(a))if(value&&typeof value==='object'){
   fields[key]=(fields[key]||0)+serialize(value).length
  }
 }
 return {actors,fields,shared:ownership(w,actors)}
}
export function changesSince(w,{actors}){
 assert.equal(w.offline,true)
 const fields={}
 let changed=0,missing=actors.size
 for(const a of w.people){
  const prior=actors.get(a.id)
  if(!prior)continue
  missing--
  if(prior.equals(serialize(a)))continue
  const old=deserialize(prior)
  changed++
  for(const k of new Set([...Object.keys(a),...Object.keys(old)])){
   if(!serialize(a[k]).equals(serialize(old[k]))||Object.hasOwn(a,k)!==Object.hasOwn(old,k))
    fields[k]=(fields[k]||0)+1
  }
 }
 return {changed,missing,fields}
}

// Roots are independent full images. Keep the twelfth (current) image
// independent too, as the normal writer waits one checkpoint to compact.
export async function windowCost(read,start){
 const current=anchorSeries(),roots=[],index=[]
 const collect=async()=>{await new Promise(done=>setImmediate(done));global.gc?.()}
 const stats={start,full:0,three:0,twelve:0,verified:0,singleLost:0,scanThree:0,scanTwelve:0}
 for(let i=0;i<12;i++){
  const t=start+96*i
  let {raw,f,w,checksum}=read(t)
  await collect()
  assert.equal(crc32(raw),checksum)
  let row={f,w,t,checksum,data:compressState(raw,true)}
  const n=row.data.length
  stats.full+=n
  const before=performance.now()
  let prior=current(w,f,t,raw,row.data,checksum)
  stats.scanThree+=performance.now()-before
  stats.three+=n-(prior?prior.original-prior.data.length:0)
  prior=null
  raw=null
  await collect()
  const scan=performance.now()
  let patch
  if(i<2){
   roots.push(row)
   index.push(reference(row))
  }else patch=candidate(row,...index)
  stats.scanTwelve+=performance.now()-scan
  stats.twelve+=i===11?n:patch?.data.length??n
  if(patch){
   const get=(id,fid)=>roots.find(r=>r.w===id&&r.f===fid)
   assert.ok(restorePacked(patch,get).equals(row.data))
   stats.verified++
   const copy=restorePacked(patch,(id,fid)=>fid===roots[0].f?null:get(id,fid))
   assert.ok(copy.equals(row.data))
   stats.singleLost++
   if(i===2||i===10)assert.equal(crc32(expandState(copy)),checksum)
  }
  row=patch=null
  await collect()
 }
 return stats
}
