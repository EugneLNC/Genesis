import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {reviewRisk} from '../core/learning.mjs'
import {evidence} from '../core/rehearsal.mjs'
import {compare,compareBoth} from '../core/compare.mjs'
import {revisionRisk} from '../core/autodidact.mjs'

test('照常生活独立核对。旧个体与新方案可以在同一处境继续学习，不能污染在玩的世界',()=>{
 const w=openWorld({seed:813,rainMode:'lean',landscape:'banks',play:'league',offline:true},52)
 const a=w.people.find(x=>x.kind==='human')
 const out={name:'先听听',method:'观察与旧习是否相同',summary:'先照旧',code:'x=>({action:"默认",state:{n:(x.state.n||0)+1}})'}
 const old=JSON.stringify(w)
 const c=compareBoth(w,a.id,out,'candidate')
 assert.equal(JSON.stringify(w),old)
 assert.equal(c.living.before.score.length,c.living.before.hours+Number(!c.living.before.cause))
 assert.equal(c.living.after.uses,0)
 assert.ok(c.living.after.delegated>0)
 assert.equal(c.living.at,w.t)
 assert.equal(c.living.after.name,'先听听')
 const d=compare({...w,fixedRoutines:true},a.id,out,'candidate',48,null,true)
 assert.deepEqual(d.before,c.living.before)
 assert.deepEqual(d.after,c.living.after)
 w.river.schema=51
 assert.equal(compareBoth(w,a.id,out,'candidate').living,undefined)
})
test('短试跑看似安全，正常生活里仍会吃亏。不得从同一条危险记录挑选获胜时刻',()=>{
 const row={hours:48,score:[[80,60,70],[74,51,75]],timeline:['出门','歇息'],route:[[9,8],[9,8]],danger:2,low:2,dry:0,work:0,delivered:0,relayDelivered:0,uses:1}
 const pair={before:row,after:row}
 const s={...row,low:12,danger:12,timeline:['出门','探路']}
 const risky={...pair,living:{...pair,at:50,after:s}}
 assert.match(reviewRisk(risky),/照常生活/)
 assert.ok(evidence(risky).rows.some(r=>r.label==='照常生活'))
 const alone={...risky,lesson:{...pair,before:{...row,danger:4},first:{}}}
 assert.ok(revisionRisk(alone))
 assert.equal(reviewRisk(pair),'')
 for(const loss of [{cause:'饥饿'},{withdrawn:{at:6}},{dry:8},{score:[[80,60,70],[9,40,80]]}]){
  const c={...pair,living:{...pair,after:{...row,...loss}}}
  assert.match(reviewRisk(c),/照常生活/)
 }
})
