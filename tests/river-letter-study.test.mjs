import test from 'node:test'
import assert from 'node:assert/strict'
import {scene,installed} from './dawn-samples.mjs'
import {openWorld} from '../core/rivers.mjs'
import {postage,letterForks} from '../core/letter-study.mjs'
import {step} from '../core/sim.mjs'
import {record,change} from '../core/learning-study.mjs'

test('letters require an actual delivery, a sandbox and a bounded preview',()=>{
 const w=openWorld({agency:true,offline:true,play:'sandbox'})
 assert.throws(()=>postage(w,1,24),/刚送达/)
 assert.throws(()=>postage(w,'1',24))
 assert.throws(()=>postage(w,1,-1))
 w.river.play='guardian'
 assert.throws(()=>letterForks(w,1,72),/沙盒/)
})

test('three walks branch only on delivery and on future editing, never on the choice of a specific resident',{skip:!installed},()=>{
 const w=scene('air',134)
 const before=structuredClone(w)
 const calls=[]
 const x=letterForks(w,31,72,t=>calls.push(t))
 assert.deepEqual(structuredClone(w),before)
 assert.equal(x.origin.size,2)
 assert.deepEqual(calls,[12,24,36,48,60,72])
 assert.deepEqual(x.rows.map(r=>r.stock),[99,102,102])
 assert.equal(x.track.length,73)
 for(const [i,row]of x.rows.entries()){
  for(const key of Object.keys(x.track[72][i]))assert.equal(row[key],x.track[72][i][key])
 }
 assert.deepEqual(x.track[0][0],x.track[0][2])
 assert.equal(x.featured[0].first,5)
 assert.deepEqual(x.featured[0].tracks.map(t=>t[5][1]),['传信','运粮入仓','运粮入仓'])
 assert.equal(x.changed,15)
 assert.ok(x.changed<=x.count)
 assert.ok(JSON.stringify(x).length<1e6)
 step(w)
 assert.throws(()=>postage(w,31,72))
})

test('a second letter really produces descendants and the unrestricted control matches an ordinary world',{skip:!installed},()=>{
 const w=scene('red',168)
 const before=record(w)
 const r=letterForks(w,38,72)
 assert.deepEqual(r.rows.map(d=>d.readers),[0,5,7])
 assert.deepEqual(r.rows.map(d=>d.generated),[0,0,2])
 assert.ok(r.rows[1].stayed>0)
 assert.deepEqual(r.rows.map(d=>d.stock),[39,44,39])
 for(let i=0;i<72;i++){w.pending=[];step(w)}
 const actual=change(w,before)
 for(const k of ['stock','people','quality','n','signals','gifts','writes','born','died','meet','hungry','thirst','houses','farms','cargo'])
  assert.deepEqual(r.rows[2][k],actual[k],k)
})
