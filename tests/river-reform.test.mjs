// Run explicitly with node --test tests/river-reform.test.mjs.
// The cases here exercise standards of evidence, not measured campaign outcomes.
import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {readAgenda,reviewAgenda,registerResolution,reportResolution,hearResidents,viewReform} from '../core/reform.mjs'
const keys=['clerk','busy','repeat','lean','warn','dissent','stale','far','armed','treaty']
const bits=i=>Object.fromEntries(keys.map((x,j)=>[x,!!(i&1<<j)]))
function checkRules(s){
 for(const x of s.edits){
  const js=runInNewContext(x.code,Object.create(null),{timeout:150})
  for(let i=0;i<1024;i++)assert.deepEqual(Array.from(js(bits(i))),readAgenda(x,i))
 }
}
function village(){
 const g={id:1,p:404,name:'甲',members:[1,2,3],statute:{officer:1,reserve:3},need:8,known:{2:{p:411,t:1}}}
 const people=g.members.map(id=>({name:'甲'+id,p:404,id,life:1,food:81,tribe:1,hp:76}))
 const w={t:1,events:[],people,river:{schema:35,play:'guardian'},build:{404:{kind:'store',stock:111,clan:1}},civic:{groups:{1:g}}}
 let seq=0
 const ballot=(id=1)=>({a:people[id-1],yes:people.filter(a=>a.id!==id),no:[]})
 const invoice=(kind='赈济')=>({kind,t:{id:2},p:411})
 const offer=(kind,id=1,alternative,renew=()=>ballot(2))=>reviewAgenda(w,g,ballot(id),[invoice(kind),...(alternative?[invoice(alternative)]:[])],renew)
 const sign=pick=>{
  const m={from:g.id,home:g.p,lead:pick.delegate?.a.id||pick.review.facts.lead,life:1,since:w.t,id:++seq,
   kind:pick.kind,to:2,stage:'集结'}
  registerResolution(w,g,pick,m)
  return m
 }
 const tick=n=>{for(let i=0;i<n;i++){w.t++;hearResidents(w,g)}}
 const result=(what='denied',kind='赈济',id=1)=>{
  const m=sign(offer(kind,id))
  tick(1)
  if(what==='denied')reportResolution(w,g,m,'管仓人拒绝授权',true)
  else{
   m.success=what==='ok'
   m.stage='回程'
   m.arrivedHome=w.t
   reportResolution(w,g,m)
  }
  tick(11)
  return m
 }
 return {w,g,ballot,invoice,offer,sign,tick,result}
}

test('one local failure is insufficient, a second changes the next vote, then an ordinary success narrows the rule',()=>{
 const {w,g,result,offer}=village()
 result()
 assert.equal(g.assembly.v,0)
 result()
 const s=g.assembly
 assert.deepEqual(s.edits[0].rules.map(r=>[r.mode,r.when]),[['分印','每次']])
 assert.equal(s.edits[0].changed,1024)
 assert.equal(offer().delegate.a.id,2)
 assert.equal(g.statute.officer,1)
 assert.equal(w.build[g.p].stock,111)
 assert.equal(w.people[1].duty,undefined)
 result('ok','赈济',2)
 assert.equal(s.edits[1].changed,512)
 assert.deepEqual(s.edits[1].rules.map(r=>[r.mode,r.when]),[['分印','守仓人兼任使者']])
 assert.equal(s.edits[1].before,s.edits[0].code)
 assert.equal(offer('赈济',2).delegate,undefined)
 g.statute.officer=2
 assert.equal(offer('赈济',2,null,()=>({a:w.people[0],yes:[w.people[1]],no:[]})).delegate.a.id,1)
 assert.equal(viewReform(w)[0].v,2)
 checkRules(s)
})
test('if another elected delegate is also refused at the counter in an identical situation, abstain',()=>{
 const {g,result,offer}=village()
 result()
 result()
 result()
 assert.equal(g.assembly.v,2)
 assert.equal(g.assembly.cases[2].separated,true)
 assert.deepEqual(g.assembly.edits[1].rules,[])
 assert.ok(!offer().delegate)
 checkRules(g.assembly)
})
test('frozen and matched controls do not stop observation or produce unauthorized transfers',()=>{
 const {w,g,result,offer}=village()
 result();result()
 w.river.agendaControl={mode:'none',g:1,until:w.t+3}
 assert.equal(offer().delegate,undefined)
 w.river.agendaControl={mode:'freeze',g:1}
 result('ok','赈济',2)
 assert.equal(g.assembly.v,1)
 assert.equal(g.assembly.cases.length,3)
 assert.equal(offer().delegate.a.id,2)
 assert.equal(w.build[g.p].stock,111)
})
test('absence of reports cannot be counted as defeat, even if someone knows of a remote delivery',()=>{
 const {w,g,sign,offer,tick}=village()
 for(let i=0;i<2;i++){
  const m=sign(offer())
  m.acknowledged={to:2,t:w.t,qty:1}
  m.success=true
  tick(1)
  reportResolution(w,g,m)
  assert.equal(g.assembly.open[0].heard,undefined)
  tick(120)
 }
 assert.deepEqual(g.assembly.cases.map(x=>x.result),['未报','未报'])
 assert.equal(g.assembly.v,0)
})
test('two failed pact visits wait for fresh testimony; peace and visiting an ally in an emergency still proceed',()=>{
 const {g,w,result,offer,tick}=village()
 result('empty','结盟');result('empty','结盟')
 assert.equal(offer('结盟'),undefined)
 assert.equal(g.next,w.t+12)
 assert.equal(offer('议和').kind,'议和')
 assert.equal(offer('驰援').kind,'驰援')
 tick(12)
 assert.equal(offer('结盟').kind,'结盟') // bounded delay
 tick(12)
 g.known[2].t=w.t
 assert.equal(offer('结盟').kind,'结盟')
 g.known[2].t=1
 assert.equal(offer('结盟',1,'换粮').kind,'换粮')
 checkRules(g.assembly)
})
test('local mouths must actually be hungry to interrupt a war proposal',()=>{
 const {w,g,result,offer}=village()
 w.people[2].food=12
 result('ok','出征');result('ok','出征')
 assert.equal(offer('出征',1,'换粮').kind,'换粮')
 w.people[2].food=75
 assert.equal(offer('出征',1,'换粮').kind,'出征')
 w.people[2].food=12
 w.people[2].p=444
 assert.equal(offer('出征',1,'换粮').kind,'出征')
 checkRules(g.assembly)
})
test('legacy, sandbox and fixed-routine worlds do not create, consult or render a new assembly',()=>{
 for(const change of [w=>w.river.schema=34,w=>w.river.play='sandbox',w=>w.fixedRoutines=true]){
  const {w,g,offer}=village()
  change(w)
  const original=structuredClone(w)
  assert.equal(offer().review,undefined)
  hearResidents(w,g)
  assert.equal(viewReform(w),undefined)
  assert.deepEqual(w,original)
 }
})

test('a second clerk cannot log the same answer twice, or hear it from a dead, replaced or absent courier',()=>{
 const {w,g,offer,sign,tick}=village()
 const item=offer()
 const m=sign(item)
 registerResolution(w,g,item,m)
 assert.equal(g.assembly.seq,1)
 tick(1)
 hearResidents(w,g)
 const x=g.assembly.open[0]
 assert.equal(x.watch,1)
 const a=w.people[0]
 for(const change of [{dead:true},{p:g.p+111},{life:2},{tribe:5}]){
  const old=structuredClone(a)
  Object.assign(a,change)
  reportResolution(w,g,m,'管仓人拒绝授权',true)
  assert.equal(x.heard,undefined)
  w.people[0]=Object.assign(a,old,{dead:false})
 }
 reportResolution(w,g,m,'管仓人拒绝授权',true)
 assert.equal(x.heard,w.t)
 assert.equal(x.result,'停发')
 reportResolution(w,g,m,'其他原因',false)
 assert.equal(x.denied,true)
})

test('an amended procedure is itself audited: failed handovers make evidence come before a new nomination',()=>{
 const {w,g,result,offer}=village()
 result('denied','议约')
 result('denied','议约')
 assert.deepEqual(readAgenda(g.assembly.edits[0],513),['分印'])
 result('empty','议约')
 result('empty','议约')
 const s=g.assembly,rule=s.edits.at(-1)
 assert.deepEqual(rule.lifted[0].units,[3,4])
 assert.deepEqual(readAgenda(rule,513),['复信','分印'])
 assert.equal(offer('议约'),undefined)
 g.known[2].t=w.t
 assert.equal(offer('议约').delegate.a.id,2)
 checkRules(s)
})
test('if timed retries failed twice, stop reopening the same question until there is new evidence or the file expires',()=>{
 const {w,g,tick,result,offer}=village()
 result('empty','结盟')
 result('empty','结盟')
 for(let i=0;i<2;i++){
  assert.equal(offer('结盟'),undefined)
  const held=w.t
  tick(12)
  result('empty','结盟')
  assert.equal(g.assembly.cases.at(-1).reopened,held)
 }
 const version=g.assembly.edits.at(-1)
 assert.equal(version.rules[0].mode,'待访')
 assert.deepEqual(version.rules[0].basis.map(x=>x.unit),[3,4])
 assert.equal(offer('结盟'),undefined)
 tick(12)
 assert.equal(offer('结盟'),undefined)
 g.known[2].t=w.t
 assert.equal(offer('结盟').kind,'结盟')
 g.known[2].t=1
 tick(85)
 assert.equal(offer('结盟').kind,'结盟')
 checkRules(g.assembly)
})
test('a cancelled peaceful errand cannot be changed directly into an attack',()=>{
 const {result,offer}=village()
 result('empty','结盟')
 result('empty','结盟')
 assert.equal(offer('结盟',1,'出征'),undefined)
})

test('public comparison asks both editions about a subsequent proposal; no speculative receipt is fabricated',()=>{
 const {w,g,result}=village()
 result();result()
 result('ok','赈济',2)
 assert.equal(viewReform(w)[0].edits.at(-1).next,undefined)
 result('ok','赈济',2)
 const s=structuredClone(g.assembly)
 const row=viewReform(w)[0].edits.at(-1).next
 assert.equal(row.unit,4)
 assert.deepEqual(row.before,['分印'])
 assert.deepEqual(row.after,[])
 assert.equal(row.result,'履约')
 assert.equal(row.qty,undefined)
 assert.deepEqual(g.assembly,s)
})
test('recover the same bearer by identity even if the roster was reordered',()=>{
 const {w,g,offer,sign,tick}=village()
 const m=sign(offer())
 tick(1)
 w.people.reverse()
 reportResolution(w,g,m,'管仓人拒绝授权',true)
 assert.equal(g.assembly.open[0].heard,w.t)
})
test('a delegated attempt is not evidence for changing the method until a matching result exists',()=>{
 const {w,g,result,offer,tick}=village()
 result('denied','议约');result('denied','议约')
 result('empty','议约')
 assert.equal(g.assembly.v,1)
 result('empty','议约')
 assert.equal(g.assembly.v,2)
 assert.equal(offer('议约'),undefined)
 const h=w.t
 tick(12)
 const attempt=offer('议约')
 assert.equal(attempt.review.facts.reopened,h)
 assert.equal(attempt.delegate.a.id,2)
})
