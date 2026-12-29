import {test} from 'node:test'
import assert from 'node:assert/strict'
import {run} from '../core/rules.mjs'
import {learnJunction,resolveJunction,recordJunction,considerMeal} from '../core/junction.mjs'
import {redress} from '../core/season-school.mjs'
import {openWorld} from '../core/rivers.mjs'
import {plan} from '../core/world.mjs'

function scene(){
 const w={t:45}
 const a={p:100,food:23,policy:{},memory:[{p:103,t:45,k:'house',building:'store',stock:3},{p:110,t:24,k:'bean',how:'据说',source:8}]}
 const offer={action:'觅食',target:110,decision:{action:'觅食'}}
 const old={action:'取粮',target:103,emergency:true,a,e:{}}
 return {w,a,old,offer}
}
test('明明看到了近处的粮仓，听说的远方果子还需要核实',()=>{
 const {w,a,old,offer}=scene()
 const z=considerMeal(w,a,old,offer)
 assert.equal(z.target,103)
 assert.equal(z.policyChoice,undefined)
 assert.equal(a.policy.junction.last.took,false)
 const y=considerMeal(w,a,old,{...offer,action:'取粮',target:103})
 assert.ok(y.emergency&&y.policyChoice)
 assert.equal(y.target,103)
})
test('同意去果丛不会让计划忘记绕障，改去近处仓库需要本人确有线索',()=>{
 const w=openWorld({play:'league',landscape:'banks',seed:791,offline:true},46)
 const a=w.people[0]
 a.food=24;a.bag=0;a.memory=[{k:'bean',p:a.p,t:w.t}]
 a.policy={code:"x=>({action:'觅食'})",since:w.t}
 let z=plan(w,a,[])
 assert.equal(z.action,'觅食')
 assert.ok(z.policyChoice&&z.emergency)
 assert.equal(z.target,a.p)
 const {w:u,a:b,old,offer}=scene()
 b.memory[1]={p:101,k:'bean',t:u.t}
 offer.target=101
 const newPath=considerMeal(u,b,old,offer)
 assert.ok(newPath.policyChoice)
 assert.equal(newPath.target,101)
})
test('当事人第一次没拿到粮会归纳例外，后一次改道也落空便撤销；不教给别人整套经历',()=>{
 const {w,a,old,offer}=scene()
 const z=considerMeal(w,a,old,offer)
 w.t+=7;recordJunction(w,z,23)
 const j=a.policy.junction
 assert.equal(j.v,1)
 a.memory[0].t=w.t
 const second=considerMeal(w,a,old,offer)
 assert.equal(second.action,'觅食')
 w.t+=13;recordJunction(w,second,23)
 assert.equal(j.trials.length,2)
 assert.equal(j.v,2)
 a.memory[0].t=w.t
 assert.equal(j.method.rules.length,0)
 assert.equal(considerMeal(w,a,old,offer).action,'取粮')
})
for(const [k,label]of [['queued','排队'],['reassigned','中途改派']])test(label+'不算干了一趟白工',()=>{
 const {w,a,old,offer}=scene()
 const z=considerMeal(w,a,old,offer)
 if(k==='queued')a.lastTransit={t:w.t,result:'排队'}
 else z.target=99
 recordJunction(w,z,23)
 assert.equal(a.policy.junction[k],1)
 assert.equal(a.policy.junction.trials.length,0)
 assert.equal(a.policy.junction.pending,undefined)
})

test('自写改道程序和模拟表在 128 种线索上逐项相同',()=>{
 const m=learnJunction([{flags:7,took:true,ate:true,t:20},{flags:39,took:true,t:55},{flags:13,took:false,t:77}])
 const x=Array.from({length:128},(_,k)=>Object.fromEntries(['near','observed','detour','hungry','hearsay','blocked','worn'].map((s,i)=>[s,!!(k&1<<i)])))
 assert.deepEqual(run('xs=>xs.map('+m.code+')',x),x.map((_,i)=>resolveJunction(m,i)??null))
})
test('农夫对比自己核实的净粮和等候，无力久等时不能照搬改种',()=>{
 const rule={from:'bean',to:'wheat',proof:'水涝',source:24,mask:4,value:4}
 const site={wheat:10,bean:6}
 const book={observations:[{t:24,crop:'bean',loss:'水涝',short:true,flags:4,delta:-2,hours:32}]}
 const decide=(d,f,t)=>redress(rule,book,site,{rain:d},f,t)
 assert.match(decide(false,80,88),/天色/)
 assert.match(decide(true,42,88),/口粮/)
 assert.match(decide(true,80,468),/立冬/)
 assert.equal(decide(true,80,88),undefined)
 book.observations.push({t:96,crop:'wheat',tried:{from:'bean',hours:32,net:5},net:6,hours:53,flags:4})
 assert.match(decide(true,80,122),/没赚/)
})
