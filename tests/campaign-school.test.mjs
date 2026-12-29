// Unit fixtures for the clerk. Natural worlds and real counterfactuals are
// covered separately by campaign-study and campaign-council.
import assert from 'node:assert/strict'
import test from 'node:test'
import {setPriority,constants} from 'node:os'
import {schoolLearning,holdCouncil,openTrial,expireTrial,guardReport,missingGuards,reviewDesk,
 schoolProgram,trialFor,checkScout} from '../core/campaign-school.mjs'
import {teamAt,compileTeam} from '../core/expedition.mjs'
import {versionChanges} from '../core/differences.mjs'
try{setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)}catch{}
const pack=x=>compileTeam(x,true,true,true,true,true)
const create=()=>{
 const g={id:1,p:31350}
 const w={t:1,civic:{groups:{1:g}},river:{schema:29,play:'guardian',versions:{},teams:[]}}
 return {w,g}
}
const flags={stale:1,far:2,weak:4,opposed:8,hostile:16,short:32,office:64,rough:128,exposed:256}
const proposal=(id,to=2,p=32101,version=0,trial)=>{
 const kind=trial?.mode==='probe'?'探路':'袭仓'
 return {id,from:1,to,p,home:31350,lead:1,kind,since:id*10,team:{version},campaign:{trial,orders:[]}}
}
function account(w,g,m,i,{ok=false,gate=false,at=0,watch,unconfirmed=false,source}={}){
 const stamp=at||m.since+5
 w.t=stamp
 if(!gate){m.left=m.since+1;m.visit={p:m.p,stock:ok?3:0}}
 const row={id:m.id,from:1,to:m.to,at:m.since,t:stamp,kind:m.kind,version:m.team.version,
  flags:Object.fromEntries(Object.entries(flags).map(([k,v])=>[k,!!(i&v)])),
  received:{id:m.lead},report:ok?'驻守结束，带队返乡':gate?'公仓没有余粮，取消行动':'粮仓已空，撤离',
  ok,returned:!gate,unconfirmed,campaign:{...m.campaign,watch}}
 if(source)row.campaign.trial={...m.campaign.trial,source}
 w.river.teams.push(row)
 const prior=w.river.versions[g.school?.军队]
 return holdCouncil(w,g,m,row,prior,i,teamAt)
}
function enact(w,g,edit,id){
 const prior=w.river.versions[g.school?.军队],p=schoolProgram(w,prior,edit,teamAt)
 assert.ok(p)
 const table=pack(p.code)
 const v=w.river.versions[id]={id,t:w.t,tribe:1,kind:'军队',parent:prior?.id||0,table,code:p.code,amendment:edit,
  amendments:[...p.amendments,id],foundation:p.foundation}
 g.school={军队:id}
 for(let i=0;i<512;i++)assert.deepEqual(teamAt(v,i).slice().sort(),p.table[i].slice().sort())
 return v
}
test('旧版、固定做法和沙盒不启用军议，新增的小队命令只在新军令生效',()=>{
 const {w}=create()
 assert.equal(schoolLearning(w),true)
 assert.equal(schoolLearning({...w,fixedRoutines:true}),false)
 assert.equal(schoolLearning({river:{play:'sandbox',schema:29}}),false)
 for(const n of [19,21,26,28])assert.equal(schoolLearning({river:{play:'guardian',schema:n}}),false)
 assert.throws(()=>compileTeam('x=>["小队"]',true,true,true,true))
 assert.equal(pack('x=>["小队"]')[0][0],'小队')
})
test('两次签回才能改令，旧成功使条件收窄，换目标沿用，志愿者单独要求探路不记军令的功',()=>{
 const {w,g}=create()
 account(w,g,proposal(1),3,{ok:true})
 assert.equal(account(w,g,proposal(2),35),undefined)
 assert.equal(account(w,g,proposal(2),35),undefined)
 assert.equal(account(w,g,proposal(3),35,{unconfirmed:true}),undefined)
 const edit=account(w,g,proposal(4,3),35)
 assert.equal(edit.mask,33);assert.equal(edit.value,33)
 assert.deepEqual(edit.samples.map(q=>q.id),[2,4])
 assert.deepEqual(edit.protected,[1]);assert.ok(edit.blocked>0)
 const v=enact(w,g,edit,9)
 assert.deepEqual(teamAt(v,3),[])
 assert.deepEqual(teamAt(v,35),['斥候','轻装'])
 const target={kind:'袭仓',t:{id:5},p:32050}
 const t=trialFor(w,g,v,35,target,true,false,teamAt)
 assert.ok(t.transfer);assert.equal(t.source,9)
 assert.equal(trialFor(w,g,v,35,target,true,true,teamAt),undefined)
 assert.equal(trialFor(w,g,v,35,target,false,false,teamAt),undefined)
 w.river.teams=[]
 assert.equal(versionChanges(w,v,null).observed,1)
})
test('相同情形曾经奏效就保留旧令；旧仓和超过记忆期的回报不能凑数',()=>{
 const {w,g}=create()
 account(w,g,proposal(1),35,{ok:true})
 account(w,g,proposal(2),35)
 assert.equal(account(w,g,proposal(3),35),undefined)
 const away=proposal(4);away.home++
 assert.equal(account(w,g,away,35),undefined)
 assert.equal(account(w,g,proposal(5),35,{at:1200}),undefined)
 assert.equal(g.armyDesk.accounts.length,4)
})
test('只对同一仓址等候探路；回村之后才开始计算核实时效，过期不阻碍重新查证',()=>{
 const {w,g}=create(),p={p:32101,t:{id:2}},m=proposal(4)
 m.kind='探路';w.t=m.since
 openTrial(w,m)
 assert.equal(checkScout(w,g,p),'pending')
 assert.equal(checkScout(w,g,{...p,p:32102}),'new')
 assert.equal(checkScout(w,g,{...p,t:{id:3}}),'new')
 account(w,g,m,3,{ok:true,at:111})
 assert.equal(checkScout(w,g,p),'recent')
 w.t+=43;assert.equal(checkScout(w,g,p),'new')
})
test('未归、错版与其他委托不能借记战果，同一军令多次施行可分开核对',()=>{
 const {w,g}=create()
 account(w,g,proposal(1),35)
 const edit=account(w,g,proposal(2),35)
 const v=enact(w,g,edit,8)
 const t=trialFor(w,g,v,35,{kind:'袭仓',p:32101,t:{id:2}},true,false,teamAt)
 for(const id of [3,4,5])openTrial(w,proposal(id,2,32101,8,t))
 account(w,g,proposal(4,2,32101,8,t),35,{ok:true,at:82})
 account(w,g,proposal(5,2,32101,8,t),35,{ok:true,at:83,source:500})
 assert.deepEqual(v.trials.map(q=>q.result),[undefined,'带回查验',undefined])
 assert.equal(g.armyDesk.accounts.at(-1).trial,undefined)
 const missing={id:3,from:1,to:2,kind:'探路',version:8,at:30,unconfirmed:true}
 w.t=150
 expireTrial(w,g,missing)
 assert.equal(v.trials[0].result,undefined)
 w.t=151
 for(const bad of [{version:7},{to:3},{from:3},{at:29},{unconfirmed:false}])expireTrial(w,g,{...missing,...bad})
 assert.equal(v.trials[0].result,undefined)
 assert.equal(g.armyDesk.overdue.length,0)
 assert.deepEqual(g.armyDesk.scouts.map(x=>x.id),[3])
 expireTrial(w,g,missing)
 expireTrial(w,g,missing)
 assert.equal(g.armyDesk.overdue.length,1)
 assert.deepEqual(g.armyDesk.scouts,[])
 assert.equal(v.trials[0].result,'到期未报')
 assert.equal(v.trials[0].grain,undefined)
 assert.equal(v.trials[1].grain,0)
 assert.equal(g.armyDesk.accounts.some(x=>x.id===3),false)
 assert.equal(reviewDesk(w).amendments[0].follow[1].id,4)
})
test('同一聚落同一版军令，第二队先带回另一目的地的消息，不能替第一队销账',()=>{
 const {w,g}=create()
 account(w,g,proposal(1),35)
 const v=enact(w,g,account(w,g,proposal(2),35),8)
 const send=(id,to)=>{
  const trial=trialFor(w,g,v,35,{kind:'袭仓',t:{id:to}},true,false,teamAt)
  const m=proposal(id,to,32100+to,8,trial)
  openTrial(w,m)
  return m
 }
 const first=send(3,2),second=send(4,3)
 account(w,g,second,35,{ok:true,at:60})
 const receipt=w.river.teams.at(-1)
 for(const wrong of [{to:3},{from:2},{at:40},{kind:'袭仓'}]){
  const row={...receipt,id:first.id,at:first.since,to:first.to,...wrong}
  holdCouncil(w,g,first,row,v,35,teamAt)
 }
 assert.deepEqual(g.armyDesk.scouts.map(x=>x.id),[3])
 assert.deepEqual(v.trials.map(x=>x.result),[undefined,'带回查验'])
 w.t=161
 for(const m of [first,second])expireTrial(w,g,{...m,version:8,at:m.since,unconfirmed:true})
 assert.deepEqual(v.trials.map(x=>[x.id,x.to,x.transfer,x.result,x.used]),[
  [3,2,false,'到期未报',undefined],[4,3,true,'带回查验',true]])
 assert.deepEqual(g.armyDesk.overdue.map(x=>x.id),[3])
 assert.deepEqual(g.armyDesk.accounts.map(x=>x.id),[1,2,4])
})
test('两次新失利只撤掉原条款的冲突分支，原版代码和成功过的场景仍保留',()=>{
 const {w,g}=create()
 const code='x=>x.hostile?["结伴"]:[]'
 w.river.versions[1]={id:1,code,kind:'军队',tribe:1,table:pack(code)}
 g.school={军队:1}
 account(w,g,proposal(1),35)
 const v=enact(w,g,account(w,g,proposal(2),35),8)
 const t=trialFor(w,g,v,35,{kind:'袭仓',t:{id:2}},true,false,teamAt)
 function issue(id,i,ok){
  const m=proposal(id,2,32101,8,t)
  openTrial(w,m)
  return account(w,g,m,i,{ok,gate:!ok})
 }
 issue(3,35,true)
 assert.equal(issue(4,51,false),undefined)
 const edit=issue(5,51,false)
 assert.equal(edit.cut,8)
 const next=enact(w,g,edit,9)
 assert.deepEqual(teamAt(next,35),['斥候','轻装'])
 assert.deepEqual(teamAt(next,51),['结伴'])
 assert.deepEqual(teamAt(next,16),['结伴'])
 assert.deepEqual(teamAt(v,51),['结伴','斥候','轻装'])
})
test('后卫晚归只补原主队的账，过期仅记未报，不虚构据守、阵亡或收益',()=>{
 const {w,g}=create()
 const m=proposal(2)
 m.kind='出征'
 account(w,g,m,34,{watch:{id:6,issued:1}})
 const v=proposal(3)
 v.kind='出征'
 account(w,g,v,34,{watch:{id:7,issued:1}})
 const rear={from:1,to:2,field:2,home:g.p,id:6,fieldAt:20,armyVersion:0}
 w.t=70
 const result={state:'后卫已返仓，轮值 12 时',held:48,issued:1,t:w.t,failed:false}
 guardReport(w,{...rear,armyVersion:4},result)
 guardReport(w,{...rear,field:3},result)
 assert.equal(w.river.teams[0].campaign.watch.held,undefined)
 guardReport(w,rear,result)
 assert.equal(w.river.teams[0].campaign.watch.held,48)
 assert.equal(w.river.teams[1].campaign.watch.held,undefined)
 w.river.guardDeadlines=[{id:3,from:1,to:2,at:30,watch:7,version:0,due:160}]
 w.t=159;missingGuards(w);assert.equal(w.river.guardDeadlines.length,1)
 w.t=160;missingGuards(w);assert.equal(w.river.guardDeadlines.length,0)
 assert.match(w.river.teams[1].campaign.watch.state,/未报/)
 assert.equal(g.armyDesk.accounts[1].cover,false)
 assert.equal(g.armyDesk.accounts[1].rearLost,false)
})
