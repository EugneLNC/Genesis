import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseAudit,compileAudit,readAudit,assessField,publicAudit} from '../core/experimenter.mjs'
import {inferJudgments,auditExperience,showJudgments} from '../core/self-audit.mjs'
import {localRevision,noteRevision} from '../core/autodidact.mjs'
import {registerReview,incident} from '../core/review.mjs'
import {nextReview} from '../core/automation.mjs'
const code="x=>x.hungry&&x.turns?['重想','空仓']:['再看','远行']"
const t=(end,bits=1,danger=8)=>({used:2,begin:end-12,end,
 facts:{hungry:true,worked:!!(bits&128),ate:!!(bits&32)},test:'远行',low:danger,dry:0,real:true})
const rec=(low=8)=>({before:{low:0,dry:0},after:{low,dry:0,hours:12,wood:0,stone:0,delivered:0,handoffs:0},version:'V5',why:'观察结束',applied:3,assay:{hurt:0,turns:0,used:3,wait:0,ate:0}})
function setup(schema=55){
 const a={id:1,t:22,name:'阿鹿',p:32768,life:1,kind:'human',hp:98,food:17,water:56,method:'V5',policy:{}}
 const w={epoch:3,t:652,people:[a],river:{schema},requests:[],reviewRuns:{}}
 const d=chooseAudit(w,a,{audit:code},{})
 registerReview(w,a,'V5',d)
 return {w,a,r:w.reviewRuns.V5,j:w.reviewRuns.V5.evaluator}
}

test('第一次误判只更新下一次判断，保留这次判断和原来的代码。现场和机会都要属于本人',()=>{
 const {w,a,r,j}=setup()
 const raw=j.table
 const row=rec()
 r.rollback='已收回'
 assert.equal(assessField(w,a,r,row),undefined)
 assert.equal(j.last.action,'再看')
 assert.equal(readAudit(j,j.last.facts).action,'重想')
 assert.equal(j.notebook.changes,1)
 assert.equal(j.notebook.base.table,raw)
 assert.equal(compileAudit(j.code).table,j.table)
 const visible=publicAudit(j)
 assert(!visible.notebook&&!visible.table)
 assert.equal(visible.judgments.initial,code)
 const candidate=chooseAudit(w,a,{audit:'x=>["保留","空仓"]'},{failedVersion:'V5'})
 assert.equal(readAudit(candidate,j.last.facts).action,'重想')
 assert.equal(compileAudit(candidate.code).table,candidate.table)
 for(const actor of [{...a,life:2},{...a,id:2}]){
  const other=chooseAudit(w,actor,{}, {failedVersion:'V5'})
  assert(!other.notebook&&!other.inheritance)
 }
 for(const s of [54,33]){
  const old=setup(s)
  assessField(old.w,old.a,old.r,rec())
  assert(!old.j.notebook)
  assert.equal(old.j.table,raw)
 }
})

test('相反经历让验法收回推断，不能把没试过的事记作验证',()=>{
 const {j}=setup()
 auditExperience(j,t(52),rec(),{hurt:0})
 const after=j.table
 auditExperience(j,t(52),rec(),{hurt:0})
 assert.equal(j.table,after)
 assert.equal(j.notebook.examples.length,1)
 assert.equal(j.notebook.tests.length,0)
 auditExperience(j,t(76),rec(),{hurt:0})
 assert.equal(j.notebook.tests[0].before,false)
 assert.equal(j.notebook.tests[0].after,true)
 auditExperience(j,t(102),rec(3),{hurt:0})
 assert.equal(j.notebook.changes,0)
 assert.equal(j.code,code)
 const plus=inferJudgments([{bits:1,value:'8'},{bits:193,value:'8'}])
 assert.equal(plus[0].support,2)
 assert.equal(plus[0].mask,63)
 const minus=inferJudgments([{bits:1,value:'8'},{bits:193,value:'8'},{bits:65,value:null}])
 assert(!minus.some(x=>x.mask===63))
 assert(showJudgments(j))
})

test('同一版学法遇到新的真实失利可以再修。没有新经历时不重复，更不转给付费入口',()=>{
 const {a,w,j,r}=setup()
 j.code='x=>["重想","空仓"]'
 j.table=compileAudit(j.code).table
 j.writer={branches:['x=>({action:"默认"})'],plan:'0'.repeat(256),code:'f=>x=>({action:"默认"})'}
 j.review=598
 j.writer.attempt={at:598,arm:0,t:601}
 const ask=assessField(w,a,r,rec())
 assert.equal(ask.localOnly,true)
 const request=incident(w,a,'试行受挫',ask)
 assert(request.localOnly)
 w.t+=3
 assert.equal(nextReview(w),undefined)
 const c=localRevision(w)
 assert.equal(c.change.at,652)
 noteRevision(w,{local:c.change,person:1,life:1},'V6','风险仍在')
 assert.equal(j.writer.earlier[0].at,598)
 assert.equal(localRevision(w),undefined)
 assert.equal(nextReview(w),undefined)
 w.t+=7
 assert.equal(assessField(w,a,r,rec()),undefined)
})
