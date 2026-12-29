import test from 'node:test'
import assert from 'node:assert/strict'
import {pairedHours,safetyHours,survivalLoss} from '../core/exposure.mjs'
import {compare} from '../core/compare.mjs'
import {reviewRisk} from '../core/learning.mjs'
import {revisionRisk} from '../core/autodidact.mjs'
import {fresh,center} from '../core/sim.mjs'
import {add} from '../core/world.mjs'

// One element per hour concluded alive. The initial frame is a reference;
// the terminal death, if any, consumes an hour but has no score or flag.
function row(exposure,cause=''){
 const score=[[90,90,90]]
 for(const f of exposure)score.push([f&4?39:90,f&1?21:90,f&2?21:90])
 return {hours:exposure.length+Number(!!cause),cause,score,exposure,
  danger:[...exposure].filter(x=>x!=='0').length,
  low:[...exposure].filter(x=>x&1).length,dry:[...exposure].filter(x=>x&2).length,
  uses:1,delivered:0,relayDelivered:0,work:0,turns:0,wait:0}
}

// Observe real settlement without proposing, installing or training a policy.
function observe(revision,initial,hours){
 const w=fresh('empty',11)
 w.terrainTrial=revision
 for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){
  const p=center+256*dy+dx
  w.tiles[p]=4;w.items[p]=''
 }
 const a=Object.assign(add(w,'human',center),initial)
 const result=compare(w,a.id,{},'',hours,null,true,null,null,{version:a.method,rows:[]})
 assert.equal(w.t,0)
 assert.equal(a.dead,undefined)
 return result
}

test('v88 records all three unrounded flags before projecting integer score; older output remains unchanged',()=>{
 const initial={food:22.9,hp:38.95,water:20.95}
 const {exposure,...current}=observe(88,initial,2)
 assert.deepEqual(current.score[1],[40,22,22])
 assert.equal(exposure,'71')
 assert.deepEqual([current.danger,current.low,current.dry],[2,2,1])
 assert.deepEqual(observe(87,initial,2),current)
})

test('compare stops at the first loss of life; initial and death frames never count as safe hours',()=>{
 const first=observe(88,{food:0,hp:4},4),second=observe(88,{food:0,hp:8},4)
 assert.deepEqual([first.hours,first.cause,first.score.length,first.exposure],[1,'饥饿',1,''])
 assert.deepEqual([second.hours,second.cause,second.score.length,second.exposure],[2,'饥饿',2,'5'])
 assert.equal(safetyHours(first),0)
 assert.equal(safetyHours(second),0)
 const survived=observe(88,{food:85,hp:92},4)
 assert.equal(safetyHours(survived),4)
 assert.deepEqual(pairedHours(first,survived).score,[survived.score[0]])
 assert.deepEqual(pairedHours(second,survived).score,survived.score.slice(0,2))
})

test('all bit combinations count risk once per shared hour; neither original branch is overwritten',()=>{
 const before=row('01234567','终止'),after=row('012345677777')
 const original=structuredClone({before,after})
 const paired=pairedHours(before,after)
 assert.deepEqual([paired.danger,paired.low,paired.dry],[7,4,4])
 assert.deepEqual(paired.score,after.score.slice(0,9))
 assert.equal(survivalLoss(before,after),false)
 assert.deepEqual({before,after},original)
 assert.deepEqual([after.danger,after.low,after.dry],[11,8,8])
})

test('a rescue is not penalized for hours after death, including an avoided death at the last tick',()=>{
 const before=row('00','终止')
 for(const flags of ['007','00777777777']){
  const after=row(flags)
  assert.equal(survivalLoss(before,after),false)
  assert.equal(survivalLoss(after,before),true)
  assert.equal(safetyHours(after),2)
  assert.equal(pairedHours(before,after).danger,0)
 }
 for(const flags of ['100','020','040','070']){
  assert.equal(survivalLoss(before,row(flags)),true)
 }
 // Comparable total danger can hide worse hunger or worse thirst.
 assert.equal(survivalLoss(row('4','终止'),row('10')),true)
 assert.equal(survivalLoss(row('4','终止'),row('20')),true)
 assert.equal(survivalLoss(row('007'),row('00')),true)
})

test('incomplete, legacy or malformed observations do not manufacture a clean common window',()=>{
 const before=row('00','终止'),after=row('007')
 for(const invalid of [undefined,null,'','07','0070','008','00 ',[0,0,7],{length:3}]){
  const old={...after,exposure:invalid}
  assert.equal(pairedHours(before,old),old)
  assert.equal(survivalLoss(before,old),true)
 }
 for(const bad of [{...before,hours:0},{...before,hours:1.5},{...before,score:[]},row('000')]){
  assert.equal(pairedHours(bad,after),after)
 }
 for(const bad of [{...after,hours:3.5},{...after,score:[]},row('00')]){
  assert.equal(pairedHours(before,bad),bad)
 }
})

test('ordinary reviews and independent retests distinguish shared injury from extra time at risk',()=>{
 const base={before:row('00'),after:row('00')}
 const lesson={before:row('10'),after:row('00'),first:{},reproduced:true}
 const before=row('000000','终止')
 for(const key of ['scarcity','unfamiliar','probe','rival','living']){
  const pair={...base,lesson,[key]:{before,after:row('000000777777')}}
  assert.equal(reviewRisk(pair),'',key)
  assert.equal(revisionRisk(pair),'',key)
  pair[key].after=row('777777000000')
  assert.match(reviewRisk(pair),/危险/,key)
  assert.match(revisionRisk(pair),/其他处境/,key)
 }
 assert.match(reviewRisk({before:row('000'),after:row('00','终止')}),/更早离世/)
})

test('rounded readouts do not conceal additional risk, including outside daily-life checks',()=>{
 const after=row('111111')
 after.score=after.score.map(()=>[90,22,90])
 assert.match(reviewRisk({before:row('000000'),after}),/危险/)
 const legacy={...after}
 delete legacy.exposure
 assert.equal(reviewRisk({before:row('000000'),after:legacy}),'')
})
test('repeating the original predicament also uses shared lifetime',()=>{
 const control={before:row('000'),after:row('000')}
 const lesson={before:row('0','终止'),after:row('077'),first:{},reproduced:true}
 assert.equal(revisionRisk({...control,lesson}),'')
 lesson.after=row('107')
 assert.match(revisionRisk({...control,lesson}),/生存受损/)
})
