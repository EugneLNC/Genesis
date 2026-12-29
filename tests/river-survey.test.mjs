import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {chooseHeir} from '../core/commons.mjs'
import {compileSurvey,surveyRequest,acceptSurvey,ordinary} from '../core/surveyors.mjs'
import {compileRefuge,refugeJob,refugePlan,askMeal,firstRefuge,findEmpty,reviewJourney} from '../core/refuge.mjs'
import {prepareRoster} from '../core/roster.mjs'
import {studyTask,prepareStudy,settleStudy} from '../core/reflection.mjs'
import {riverPage} from '../core/river-view.mjs'
import {discern} from '../core/divinity.mjs'
import {parseCompletion} from '../core/ai.mjs'
import {bond} from '../core/social.mjs'

test('only serialization repairs are allowed on completed program records',()=>{
 const logs=[]
 const parse=(content,finish_reason='stop')=>parseCompletion({choices:[{finish_reason,message:{content}}]},x=>logs.push(x))
 const code="x=>x.home?'回营':'搜寻'"
 const program={name:'求生',why:'上次没有找到',code}
 const broken=JSON.stringify(program).slice(0,-2)+'}'
 assert.deepEqual(parse(broken),program)
 assert.match(logs[0],/引号/)
 const lines=JSON.stringify(program).replace('没有','没\n有')
 assert.equal(parse(lines).why,'上次没\n有找到')
 assert.match(logs[1],/换行/)
 for(const s of [broken.slice(0,-1),broken.replace('name','move'),broken.replace('why','action'),broken.replace('=>','='),'{"code":"x=>1}', '[]'])assert.throws(()=>parse(s))
 for(const finish of [null,'tool_calls','length','content_filter'])assert.throws(()=>parse(broken,finish))
 assert.equal(logs.length,2)
 const stray=JSON.stringify(program)+"'}"
 assert.deepEqual(parse(stray),program)
 assert.match(logs[2],/移除/)
 for(const s of [stray+"{}",stray+"false",stray.replace('why','actions'),stray.slice(0,-1),stray.slice(0,-2)+JSON.stringify(program)])assert.throws(()=>parse(s))
 assert.throws(()=>parse(stray,'length'))
})
test('site ranking and escape plans are evaluated before adoption, including infeasible states',()=>{
 assert.deepEqual(compileRefuge(firstRefuge.code),firstRefuge.table)
 assert.deepEqual(compileSurvey(ordinary.code),ordinary.table)
 assert.equal(compileSurvey('x=>x.ready?17.5:-1').length,448)
 assert.equal(compileSurvey('x=>x.ready?17.5:-1')[1],17.5)
 for(const code of ["x=>0","x=>x.ready?NaN:1","x=>true","x=>({job:'桥'})","x=>undefined"])assert.throws(()=>compileSurvey(code))
 for(const code of ["x=>'睡觉'","x=>[]","x=>x.hurt?'求助':true","x=>null","x=>['搜寻','变出粮食']"])assert.throws(()=>compileRefuge(code))
 assert.deepEqual(compileRefuge("x=>['求助','回营']"),Array.from({length:128},(_,i)=>i&1?'求助':i&4?'回营':'搜寻'))
})
const advance=(w,t)=>{
 while(w.t<t){
  if(w.river.choice)chooseHeir(w,w.river.choice.options[0])
  step(w);w.pending=[]
 }
 return w
}
const copy=w=>prepareRoster(structuredClone(w))
const revise={name:'择地',why:'凑不够料',code:"x=>{if(!x.ready)return 0;if(x.failed)return 0;if(x.urgent)return x.costly?9:8;if(x.local&&x.kind==='铺路')return 2;if(x.local)return 4;return x.aligned?3:1;}"}
test('a failed ferry changes the actual ballot, then a traveller sees a depleted store and changes course',()=>{
 const w=openWorld({seed:771,play:'guardian',offline:true},9)
 advance(w,278)
 const g=w.civic.groups[2],j=surveyRequest(w,g)
 assert.equal(j.at,168)
 assert.ok(g.survey.attempts.some(e=>e.t===j.at&&e.kind==='渡船'&&e.status==='停工'))
 const cases=JSON.parse(prepareStudy(w,j)[1])
 assert.equal(cases.community,g.name)
 assert.ok(!JSON.stringify(cases).includes('memory'))
 advance(w,284)
 const old=copy(w),rejected=copy(w)
 const no={}
 acceptSurvey(rejected,rejected.civic.groups[2],j,revise,no,()=>({yes:[10,11],no:[12,13]}))
 assert.equal(no.adopted,false)
 assert.equal(rejected.civic.groups[2].survey.v,j.v)
 const reply=settleStudy(w,j,revise,{model:'local-test'})
 assert.equal(reply.adopted,true)
 const v=w.river.versions[reply.codeVersion]
 assert.equal(v.parent,j.v)
 assert.equal(v.votes.yes.length,4)
 assert.equal(v.votes.no.length,2)
 assert.equal(prepareRoster(w).civic.groups[2].survey.v,v.id)
 assert.equal(settleStudy(w,j,revise).adopted,false)
 const c=state=>advance(state,312).civic.groups[2].survey.attempts.at(-1)
 const x=c(old),y=c(w)
 assert.equal(x.t,y.t)
 assert.equal(x.kind,'铺路')
 assert.equal(y.kind,'迁居')
 assert.deepEqual(x.options.map(x=>x.p),y.options.map(x=>x.p))
 advance(w,426)
 assert.equal(w.people[13].goal,31350)
 const legacy=copy(w)
 w.river.schema=10
 advance(w,427)
 const job=studyTask(w),personal=prepareStudy(w,job)
 assert.equal(job.role,'退路')
 assert.equal(job.id,14)
 const witness=JSON.parse(personal[1]).history.at(-1)
 assert.equal(witness.age,49)
 assert.equal(witness.found,0)
 assert.equal(witness.choices[0].closed,undefined)
 assert.ok(!personal[1].includes('31350'))
 const unchanged=copy(w)
 assert.equal(settleStudy(unchanged,job,{code:firstRefuge.code}).adopted,false)
 assert.equal(unchanged.people[13].refuge.v,0)
 const stale=copy(w);stale.people[13].life++
 assert.equal(settleStudy(stale,job,{code:"x=>'回营'"}).adopted,false)
 advance(w,430)
 const local=copy(w),a=w.people[13]
 assert.equal(a.refuge.attempts[0].choices[0].closedAt,429)
 const result=settleStudy(w,job,{name:'回去',code:"x=>x.foreign?['回营','回仓','求助','沿水']:['求助','回仓','回营','沿水']"})
 assert.ok(result.adopted)
 const q={page:'学法',id:14,version:result.codeVersion}
 const hidden=riverPage(w,q)
 assert.ok(hidden.hidden&&!hidden.refuge&&!hidden.chosen)
 assert.ok(!hidden.intelligence.some(x=>x.role==='退路'))
 const visible=copy(w)
 discern(visible,a.id)
 const page=riverPage(visible,q)
 assert.equal(page.refuge.v,result.codeVersion)
 assert.equal(page.chosen.changes.observed,2)
 assert.equal(page.previous.code,firstRefuge.code)
 assert.ok(!riverPage(visible,{...q,id:11}).chosen)
 visible.t+=49
 assert.ok(!riverPage(visible,q).chosen)
 advance(legacy,458);advance(local,458);advance(w,458)
 assert.equal(legacy.people[13].cause,'饥饿')
 assert.ok(!a.dead&&!local.people[13].dead)
 assert.equal(a.refuge.attempts[0].end,438)
 assert.equal(local.people[13].refuge.attempts[0].end,440)
 assert.equal(a.refuge.meals,1)
 assert.equal(refugeJob(w,a),undefined)
})
test('asking is physical and voluntary, respects duty, consent, life and one portion',()=>{
 const w=openWorld({play:'guardian',offline:true})
 const [a,b]=w.people
 const p=33000
 Object.assign(a,{act:'取粮',goal:p,food:10,bag:0,p:p+1,guide:null,home:p+10,duty:null})
 Object.assign(b,{p:p+2,bag:1,food:86,guide:null,duty:{}})
 w.t=38
 bond(w,b,a,0,50,0,'友善')
 const m={stock:3,building:'store',t:12}
 findEmpty(w,a,p,m)
 const plan=refugePlan(w,a,{},[b])
 assert.equal(plan.action,'求助')
 const x=plan.returning
 askMeal(w,a,x)
 assert.equal(x.closed,'对方没有给粮')
 assert.equal(b.bag,1)
 delete b.duty
 askMeal(w,a,{...x,closed:null,life:b.life+1})
 assert.equal(b.bag,1)
 askMeal(w,a,{...x,closed:null})
 assert.equal(b.bag,0)
 assert.equal(a.food,54)
 reviewJourney(w,a)
 assert.equal(a.refuge.meals,1)
 reviewJourney(w,a)
 assert.equal(a.refuge.meals,1)
})
