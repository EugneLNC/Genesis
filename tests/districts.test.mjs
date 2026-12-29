import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {openWorld} from '../core/rivers.mjs'
import {deliberate,localLaw,settleDistrict} from '../core/commons.mjs'
import {versionChanges} from '../core/differences.mjs'
import {ask} from '../core/works.mjs'
import {settleCouncil} from '../core/society.mjs'
import {run} from '../core/rules.mjs'
import {depotView} from '../core/stockbook.mjs'

// Controlled unit fixtures. Natural trips, transit costs and new buildings are
// measured from hour zero separately by district-field.mjs.
const supports=(w,g,people,idea)=>{const v=ask(w,g,people,idea);return v.yes.length>=2&&v.yes.length>v.no.length}
function fixture({schema=51,news=true,store=true,stock=4}={}){
 const w=openWorld({seed:750,play:'guardian',offline:true},schema)
 const g=w.civic.groups[1],home=g.p,p=home+17
 const people=g.members.map(id=>w.people[id-1]),local=people.slice(0,5),district=people.slice(5)
 for(const a of people)Object.assign(a,{p:local.includes(a)?home:p,food:90,hp:98,age:144,water:97,trait:'探索',memory:[]})
 if(store){w.build[p]={kind:'store',clan:1,stock,wood:0,stone:0,by:8};g.stores.push(p)}
 for(let t=48;t<1000;t+=24){
  w.t=t+96
  if(!supports(w,g,local,'走访'))continue
  w.t=t
  if(supports(w,g,local,'迁居'))break
 }
 assert.ok(w.t<1000)
 if(news)local[0].memory=[{k:'house',p,building:'store',t:w.t-22,clan:1,stock,source:0}]
 g.failedBallots=2;g.reformAt=w.t
 return {w,g,p,home,people,local,district}
}
function revise(x){
 const {w,g}=x
 const old=deliberate(w,g),d=g.district
 assert.equal(old.clause,'迁居')
 assert.equal(old.adopted,false)
 assert.equal(g.failedBallots,0)
 assert.equal(d.pending.v,old.id)
 const prior=w.river.versions[d.version]
 assert.equal(prior.keys.length,0)
 w.t+=48;localLaw(w,g)
 const v=w.river.versions[d.version]
 assert.equal(v.parent,prior.id)
 assert.equal(d.history.length,2)
 assert.equal(v.evidence[1]-v.evidence[0],48)
 const diff=versionChanges(w,v,prior)
 assert.ok(diff.changed>0&&diff.observed>=1&&diff.examples.every(x=>x.before!==x.after))
 const states=Array.from({length:32},(_,i)=>Object.fromEntries(['known','onsite','fed','hands','setback'].map((k,j)=>[k,!!(i&(1<<j))])))
 assert.deepEqual(run('xs=>xs.map('+v.code+')',states),v.table)
 return {prior,v,d}
}
function launch(x){
 const {w,g}=x
 const {d}=revise(x)
 w.t+=48;localLaw(w,g)
 const m=w.civic.parties.find(q=>q.districtVisit)
 assert.ok(m)
 const a=w.people[m.lead-1]
 assert.equal(m.home,g.p);assert.equal(m.p,x.p)
 assert.equal(m.stage,'集结');assert.equal(a.duty,m.id)
 assert.equal(g.district.await.id,m.id)
 assert.equal(d.history.at(-1).action,'走访')
 w.t++;settleCouncil(w)
 assert.equal(m.stage,'去程')
 return {d,m,a}
}
function branchVote(x,m,a,positive=true){
 const {w,g,p,district}=x
 w.t+=18
 a.p=p
 if(positive){
  while(!supports(w,{id:g.id,p},district,'迁居')||w.t%24===0)w.t++
 }else for(const u of district)u.food=34
 assert.ok(w.t<m.districtVisit.deadline-20)
 settleCouncil(w)
 assert.equal(m.stage,'回程')
 return m.districtVisit.report
}
function returnToTown(w,g,m,a){
 w.t+=18;a.p=g.p
 settleCouncil(w)
 assert.equal(w.civic.parties.includes(m),false)
 assert.equal(a.duty,undefined)
 assert.equal(g.district.await,undefined)
}
test('schema 50 retains old behavior, rejection is distinct from an approved but blocked move',()=>{
 const x=fixture({schema:50})
 assert.equal(deliberate(x.w,x.g).adopted,false)
 assert.equal(x.g.failedBallots,3);assert.equal(x.g.district,undefined)
 const y=fixture()
 for(const v of y.local)v.food=35
 assert.equal(deliberate(y.w,y.g).adopted,false)
 assert.equal(y.g.failedBallots,3);assert.equal(y.g.district,undefined)
})
test('undelivered rumor does not reveal a remote granary or mint a new one',()=>{
 const x=fixture()
 x.local[0].memory[0].source=x.district[0].id
 const {d,v}=revise(x)
 assert.equal(d.history[0].i,0)
 assert.equal(v.table[0],'报址')
 x.w.build[x.home].stock=0
 x.w.t+=48;localLaw(x.w,x.g)
 assert.equal(x.w.civic.parties.length,0)
 assert.equal(x.w.river.works.length,0)
 assert.equal(x.w.build[x.p].stock,4)
 assert.equal(x.w.build[x.home].stock,0)
})
test('a real address suffices for a trip even if the building is gone, the capital learns this on return',()=>{
 const x=fixture({store:false})
 const {w,g}=x,{d,m,a}=launch(x)
 assert.equal(d.history.some(q=>q.result.includes('不可用')),false)
 const r=branchVote(x,m,a)
 assert.equal(r.result,'原来的分仓已不可用')
 assert.equal(d.last,undefined)
 assert.ok(d.await)
 returnToTown(w,g,m,a)
 assert.equal(d.history.at(-1).at,r.t);assert.equal(d.history.at(-1).heard,w.t)
 assert.ok(w.t>r.t)
 assert.equal(d.last.t,r.t)
})
test('district quorum and individual consent, no move or subsidy for dissenters',()=>{
 const x=fixture(),{w,g,p,home,district}=x
 const {d,m,a}=launch(x)
 const reserve=w.build[home].stock
 district[2].food=35
 const r=branchVote(x,m,a)
 assert.ok(r.child)
 assert.deepEqual(r.yes,district.slice(0,2).map(x=>x.id))
 assert.deepEqual(r.no,[district[2].id])
 assert.equal(district[2].tribe,g.id)
 assert.equal(w.build[home].stock,reserve)
 assert.equal(w.build[p].stock,4);assert.equal(w.build[p].clan,r.child)
 assert.equal(a.tribe,g.id)
 assert.ok(d.pending)
 assert.equal(d.history.some(z=>z.completed),false)
 returnToTown(w,g,m,a)
 assert.equal(d.history.at(-1).completed,true)
 assert.equal(d.pending,undefined)
})
test('a local veto closes the mandate rather than being counted as an execution failure',()=>{
 const x=fixture(),{w,g}=x
 const {d,m,a}=launch(x)
 const r=branchVote(x,m,a,false)
 assert.equal(r.veto,true)
 assert.ok(d.pending);assert.equal(w.tribeSeq,3)
 returnToTown(w,g,m,a)
 assert.equal(d.pending,undefined);assert.equal(g.failedBallots,0)
 assert.equal(d.history.at(-1).failed,false)
 assert.equal(w.tribeSeq,3)
})
test('a courier only gives a spare personal ration, never communal seed or cargo',()=>{
 for(const [bag,load,expected] of [[2,false,1],[1,false,0],[2,true,0]]){
  const x=fixture({stock:0}),{w,home,p}=x,{m,a}=launch(x)
  const before=w.build[home].stock
  Object.assign(a,{bag,load,trait:'互助'})
  const r=branchVote(x,m,a,false)
  assert.equal(r.donated,expected)
  assert.equal(a.bag+w.build[p].stock,bag)
  assert.equal(w.build[home].stock,before)
  if(expected)assert.equal(depotView(w,p).totals['访仓捐粮'],1)
 }
})
test('no report by a dead or replaced messenger, no second mission while awaiting the first',()=>{
 const x=fixture(),{w,g}=x,{d,m,a}=launch(x)
 a.life++
 w.t++;assert.equal(settleDistrict(w,g,m,a),true)
 settleCouncil(w);w.t+=24;localLaw(w,g)
 assert.ok(d.await)
 assert.equal(d.history.filter(z=>z.action==='走访').length,1)
 w.t=m.districtVisit.deadline+1;localLaw(w,g)
 assert.equal(d.await,undefined);assert.equal(d.last,undefined)
 assert.equal(d.history.some(z=>z.heard),false)
})
