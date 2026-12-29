import test from 'node:test'
import assert from 'node:assert/strict'
import {compileLearner,localRevision,noteRevision} from '../core/autodidact.mjs'
import {corroborate,specialize,retrace} from '../core/later-fork.mjs'
import {nextReview} from '../core/automation.mjs'
import {publicAudit} from '../core/experimenter.mjs'
import {checkField,recoverHints} from '../core/field-check.mjs'
import {hungryReport,followMeal} from '../core/aftercare.mjs'
import {run} from '../core/rules.mjs'

const facts={hungry:true,ate:false},v='V2'
const entry=()=>{
 const a={id:1,life:1,method:v,food:10,water:95,hp:96,p:15,act:'探路',policy:{off:true}}
 const history=[{begin:10,end:22,real:true,used:7,low:12,facts}]
 const j={version:v,person:1,life:1,history,writer:compileLearner('f=>f.hurt?x=>({action:"避战",target:7}):f.hungry&&!f.ate?x=>({action:"探路",target:5}):null')}
 const r={id:a.id,life:1,method:v,failedVersion:v,key:5,t:22,until:22,cause:'策略失效',keep:true,impact:25}
 const w={t:22,river:{schema:80},people:[a],epoch:2,requests:[r],reviewRuns:{[v]:{person:1,life:1,evaluator:j}}}
 hungryReport(w,a,j,history[0])
 const advance=t=>{while(w.t<t){w.t++;if(w.t===45)a.food=86;followMeal(w,a)}}
 advance(25)
 const local=localRevision(w).change
 const prior={low:12,danger:12,hp:96,damage:0,dry:0,uses:9}
 const t={actual:{...prior},order:['march','fresh'],first:{moved:true},task:'探路'}
 const row={local,t:25,at:25,failure:{key:r.key},life:1,person:1,comparison:{lesson:{at:10,length:12,reproduced:true}},evaluated:true,writerTrial:{origin:10,trials:[t],prior}}
 return {j,r,w,a,row,t,advance}
}
test('迟来的观察只会重新核对本人尚未解决的一次空跑，不另建请求也不重复付费',()=>{
 const {a,j,r,w,row,advance}=entry()
 noteRevision(w,row,'V3','十二小时没有改善')
 assert.ok(j.writer.attempt.waitForMeal)
 advance(46)
 assert.equal(nextReview(w),undefined)
 assert.equal(localRevision(w),undefined)
 w.requests.push({id:1,life:1,method:v,key:7,t:44,until:44,cause:'生命垂危',impact:70})
 a.hp=54
 assert.equal(nextReview(w).incidentKey,7)
 w.requests.pop()
 advance(58)
 assert.equal(localRevision(w),undefined)
 advance(59)
 const c=localRevision(w)
 assert.equal(c.change.revisit.version,'V3')
 assert.equal(c.change.revisit.meal,45)
 assert.equal(w.requests.length,1)
 assert.equal(publicAudit(j).follow.seen,undefined)
 assert.equal(publicAudit(j).follow.meal.at,45)
 assert.equal(j.follow.seen.length,36)
 noteRevision(w,{...row,local:c.change},'V4','僵局')
 advance(81)
 assert.equal(localRevision(w),undefined)
 assert.equal(nextReview(w).incidentKey,5)
 assert.equal(j.writer.attempt.revisited,'V3')
})
test('换人、改法、旧版本、资料不全或已有显著损失都不重新试',()=>{
 for(const op of ['life','method','schema','missing','harm','success','guide','wrong']){
  const {j,w,a,row,t,advance}=entry()
  if(op==='schema')w.river.schema=79
  if(op==='harm')t.actual.low++
  noteRevision(w,row,'V3',op==='success'?'':'持平')
  advance(59)
  if(op==='life')a.life++
  if(op==='method')a.method='V5'
  if(op==='missing')j.follow.seen.pop()
  if(op==='guide')a.guide={id:4}
  if(op==='wrong')j.follow.begin++
  assert.equal(localRevision(w),undefined,op)
 }
})
test('后续必须逐时和真实位置、行动与身体记录相同；少一笔也拒绝',()=>{
 const live={score:[],timeline:[],route:[],hours:48},log=[]
 for(let i=0;i<=48;i++){
  live.score.push([90,i,100]);live.timeline.push('前往');live.route.push([i,1])
  if(i>12)log.push([i+256,'前往',90,i,100])
 }
 const pass=(s=log)=>corroborate(live,130,{through:178},s)
 assert.equal(pass(),true)
 assert.equal(pass(log.slice(1)),false)
 assert.equal(pass(null),false)
 for(let k=0;k<5;k++){
  const alt=structuredClone(log)
  alt[12][k]=k===1?'歇息':0
  assert.equal(pass(alt),false)
 }
})

test('晨间岔路的反例收紧改道次数，学法只替换同组经历，遇到原本的伤势仍沿用原分支',()=>{
 const {row,t}=entry(),change={...row.local,revisit:{version:'V3',paths:['march/fresh']}}
 const from={p:10,fresh:7,march:2,exits:2},to={p:11,fresh:3,march:1,exits:3}
 const input={hour:2,water:50,food:14,state:{},nearby:[from,to],choices:{}}
 const proposals=[{proposal:{},proof:t},{proposal:{},proof:{...t,order:['recent']}}]
 assert.equal(retrace(change,proposals).length,1)
 assert.deepEqual(retrace(row.local,proposals),[])
 const rewrite=specialize(change,t,{from,to,picked:{input}},{supported:true,uncertain:true},80)
 assert.ok(rewrite.proof.once)
 assert.equal(rewrite.proof.changed,32)
 const {code,learn}=rewrite.proposal
 const a=run(code,input)
 assert.equal(a.target,11)
 assert.equal(run(code,{...input,hour:49,state:a.state}).target,10)
 assert.equal(run(code,{...input,hour:50,state:a.state}).target,11)
 assert.equal(run(code,{...input,food:49}).action,'默认')
 assert.equal(run(code,{...input,bag:1}).action,'默认')
 assert.equal(run(code,{...input,choices:{取粮:2}}).action,'默认')
 assert.equal(run(code,{...input,nearby:[{...from,p:632},{...to,p:376}]}).target,376)
 const next=compileLearner(learn,80),prev=compileLearner(change.learn,80)
 for(let k=0;k<256;k++){
  const output=m=>m.branches[m.plan[k]]
  assert.equal(output(next)!==output(prev),!!(k&1)&&!(k&32)&&!(k&4))
 }
})
test('行动能区分刚进食和当前缺粮，不捏造其他未知线索',()=>{
 const submitted='x=>x.hungry&&!x.ate?{action:"探索"}:{action:"默认"}'
 assert.throws(()=>checkField(submitted,false,80),/hungry/)
 const repair=recoverHints(submitted,'行动未提供线索 hungry',80)
 assert.ok(repair)
 assert.equal(run(repair.code,{food:9,ate:true}).action,'默认')
 assert.equal(run(repair.code,{food:7,ate:false}).action,'探索')
 assert.equal(recoverHints(submitted,'行动未提供线索 hungry',79),undefined)
 assert.throws(()=>checkField('x=>x.future?{action:"探索"}:{action:"默认"}',false,80),/future/)
})
