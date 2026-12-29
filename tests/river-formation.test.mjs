import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {compileTeam,recruit,acceptTeam,versionFor,teamPrompt} from '../core/expedition.mjs'
import {propose,settleCouncil,commission,arrive} from '../core/society.mjs'
import {beginTraffic,endTraffic} from '../core/traffic.mjs'
import {hearQuartermaster,authorized} from '../core/commons.mjs'
import {versionChanges} from '../core/differences.mjs'
function meeting(){
 const w=openWorld({play:'guardian',offline:true}),g=w.civic.groups[1],t=w.civic.groups[2]
 w.t=18
 g.statute={id:0,officer:1,cap:3,reserve:3,clause:'保种粮'}
 const people=w.people.slice(0,5)
 for(const a of people){
  a.p=g.p
  a.votes={1:4,2:4,3:4,4:4}
  a.weapon={name:'木矛',damage:7,uses:3}
 }
 const ballot={a:people[0],yes:people.slice(1),no:[]}
 const plan={kind:'出征',r:{hate:40},t,p:t.p,reason:'盟友告急'}
 const execute=()=>{
  const task=propose(w,g,ballot,plan)
  assert.ok(task)
  beginTraffic(w,[])
  settleCouncil(w);endTraffic(w)
  return task
 }
 return {w,g,t,people,ballot,plan,execute}
}
test('守仓人第一次带队停发军粮，复盘后改派志愿者，守仓人仍能表态并真正签批',()=>{
 const {w,g,t,execute}=meeting(),b=w.build[g.p],before=b.stock
 const first=execute()
 assert.equal(first.team.failedOffice,1)
 assert.equal(first.done,true)
 assert.equal(b.stock,before)
 const revision=versionFor(w,g,'军队')
 assert.deepEqual(revision.steps,['留守'])
 assert.deepEqual(compileTeam(revision.code,true),revision.table)
 assert.equal(versionChanges(w,revision).observed,1)
 assert.equal(versionFor(w,t,'军队'),undefined)
 w.t+=18
 const second=execute(),voucher=w.river.dispatch.at(-1)
 assert.equal(second.team.stayed,1)
 assert.ok(!second.ids.includes(1)&&second.support.includes(1))
 assert.equal(second.stage,'去程')
 assert.ok(voucher.qty>0&&b.stock===before-voucher.qty)
 assert.equal(voucher.officer,1)
 assert.equal(voucher.mission,second.id)
 assert.equal(w.people[0].duty,undefined)
})
test('无人可替代就暂缓，后续可按同一组当时信息重写派遣办法',()=>{
 const {w,g,ballot,plan,execute}=meeting()
 execute()
 const former=versionFor(w,g,'军队')
 assert.match(teamPrompt(w,g,'军队')[0],/office/)
 assert.equal(recruit(w,g,{...ballot,yes:ballot.yes.slice(0,1)},plan),false)
 assert.match(w.river.councils.at(-1).why,/留在粮仓/)
 assert.throws(()=>acceptTeam(w,g,'军队',{code:former.code}),/没有改变/)
 const v=acceptTeam(w,g,'军队',{name:'保粮同行',why:'等同行人',code:'x=>x.office?["留守","结伴"]:["结伴"]'})
 assert.equal(versionChanges(w,v,former).all,128)
 assert.equal(versionChanges(w,v,former).observed,1)
 assert.deepEqual(recruit(w,g,ballot,plan).orders,['留守','结伴'])
})
test('学会结伴后只等看得见的同伴，避开窄桥、急难、缺水与无限等待，等候随存档保留',()=>{
 const {w,g,people}=meeting(),[a,b]=people
 const m={id:11,kind:'出征',from:1,lead:a.id,ids:[a.id,b.id],team:{orders:['结伴']},stage:'去程',p:g.p+12}
 w.civic.parties.push(m)
 a.p=g.p+6;b.p=a.p-2;a.sight=3
 a.duty=b.duty=m.id
 const run=(z={})=>commission(w,a,z)?.waitFor
 assert.equal(run(),b.id)
 assert.equal(run({emergency:true}),undefined)
 a.water=37
 assert.equal(run(),undefined)
 a.water=78
 w.traffic.bridges[a.p]=1
 assert.equal(run(),undefined)
 delete w.traffic.bridges[a.p]
 b.p=a.p-4
 assert.equal(run(),undefined)
 b.p=a.p-2
 for(let n=0;n<2;n++){
  const z=commission(w,a,{})
  assert.equal(z.waitFor,b.id)
  arrive(w,a,z);w.t++
 }
 assert.equal(run(),undefined)
 assert.equal(m.team.waits,2)
 const restored=JSON.parse(JSON.stringify(w))
 assert.equal(commission(restored,restored.people[0],{}).waitFor,undefined)
 w.t+=3
 assert.equal(run(),b.id)
 w.river.schema=7
 assert.equal(run(),undefined)
 w.river.schema=8;m.stage='回程'
 assert.equal(run(),undefined)
})
test('旧规则运行旧表，带第七个输入时也能继续用六位程序',()=>{
 const {w,g,ballot,plan}=meeting()
 const old=compileTeam('x=>x.hostile?["结伴"]:[]')
 assert.equal(old.length,64)
 w.river.versions[2]={id:2,table:old}
 g.school={军队:2}
 assert.deepEqual(recruit(w,g,ballot,plan).orders,['结伴'])
 assert.throws(()=>compileTeam('x=>[["结伴"]]',true))
 w.river.schema=7
 assert.ok(!('office' in recruit(w,g,ballot,plan).flags))
})

test('缺席时不白造武器，改法后乡亲表决换人，有权签字的人不能在队里',()=>{
 const {w,g,people,execute}=meeting(),b=w.build[g.p]
 const stock=b.stock,wood=b.wood
 g.statute.officer=6;w.people[5].p=g.p+9
 delete people[1].weapon
 const first=execute()
 assert.equal(first.team.supply.cause,'缺席')
 assert.equal(b.stock,stock)
 assert.equal(b.wood,wood)
 const prior=versionFor(w,g,'军队')
 assert.deepEqual(prior.steps,['会签'])
 assert.deepEqual(compileTeam(prior.code,true).slice(0,64),prior.table)
 assert.match(teamPrompt(w,g,'军队')[0],/会签/)
 assert.doesNotMatch(teamPrompt(w,g,'商队')[0],/会签/)
 assert.throws(()=>compileTeam(prior.code,true,false))
 g.statute.officer=2
 w.t+=18
 for(const id of g.members)w.people[id-1].trait='互助'
 const second=execute(),s=second.team.supply
 assert.ok(s.vote.yes.length>=2&&s.vote.yes.length>s.vote.no.length)
 assert.ok(![...s.vote.yes,...s.vote.no].some(id=>second.ids.includes(id)))
 assert.equal(s.signed,s.vote.next)
 assert.equal(s.vote.old,2)
 assert.equal(g.statute.officer,s.signed)
 assert.ok(s.qty>0&&b.stock>=s.leftForSeed&&s.qty<=s.limit)
 assert.equal(b.stock,stock-s.qty)
 assert.equal(w.river.dispatch.at(-1).officer,s.signed)
 assert.equal(second.stage,'去程')
})
function hearing(orders){
 const {w,g,people}=meeting(),b=w.build[g.p]
 g.statute.officer=6;w.people[5].p=g.p+9
 const m={kind:'出征',id:40,home:g.p,since:w.t,lead:1,team:{orders}}
 const crew=people.slice(0,3)
 for(const a of crew)a.duty=m.id
 const visit=()=>hearQuartermaster(w,g,m,b,crew)
 return {w,g,b,m,crew,visit}
}
test('可以等掌仓者两小时，也能被乡亲否决，不能反复投票',()=>{
 const {w,g,b,m,visit}=hearing(['会签'])
 for(const a of w.people.slice(3,8))a.food=35
 for(let n=0;n<2;n++,w.t++)assert.ok(visit().wait)
 assert.match(visit().reason,/没有足够/)
 assert.deepEqual(m.team.supply.vote.yes,[])
 assert.equal(m.team.supply.vote.no.length,4)
 assert.equal(g.statute.officer,6)
 const count=w.river.councils.length
 for(const a of w.people.slice(3,8))a.food=94
 assert.match(visit().reason,/没有足够/)
 assert.equal(w.river.councils.length,count)
 assert.equal(authorized(w,g,b.stock,3),0)
})
test('等粮有时限，遇伤即停，有粮先留种，原掌仓人已到无需表决',()=>{
 for(const reason of ['受伤','超时','入仓','失守']){
  const {w,g,b,m,crew,visit}=hearing(['候粮','会签'])
  b.stock=g.statute.reserve
  assert.ok(visit().wait)
  w.t++
  if(reason==='受伤')crew[0].hp=47
  if(reason==='超时')for(let j=1;j<4;j++,w.t++)assert.ok(visit().wait)
  if(reason==='入仓'){
   b.stock++
   w.people[5].p=g.p
   assert.equal(visit(),undefined)
   assert.equal(m.team.supply.signed,6)
   assert.equal(m.team.supply.vote,undefined)
   assert.equal(authorized(w,g,b.stock,5),1)
   continue
  }
  if(reason==='失守')w.river.control[g.p]={captured:true}
  assert.match(visit().reason,reason==='失守'?/不能发粮/:/种粮/)
  assert.equal(authorized(w,g,b.stock,5),0)
 }
})
test('旧档与冻结对照不会凭空多一次会签',()=>{
 const {w,m,visit}=hearing(['会签'])
 w.river.schema=14
 assert.equal(visit(),undefined)
 w.river.schema=15;w.fixedRoutines=true
 assert.equal(visit(),undefined)
 assert.equal(m.team.supply,undefined)
})
test('新学的会签能接在模型的出行程序之后，已学条件在全部输入下保留',()=>{
 const {w,g,execute}=meeting()
 execute()
 const prior=acceptTeam(w,g,'军队',{name:'结伴',why:'结伴行路',code:'x=>x.hostile?["结伴"]:[]'})
 g.statute.officer=6;w.people[5].p=g.p+9
 w.t+=18
 const task=execute()
 assert.equal(task.team.supply.cause,'缺席')
 const next=versionFor(w,g,'军队')
 assert.equal(next.modelParent,prior.id)
 assert.ok(g.armyDesk.accounts.length===2&&g.armyDesk.accounts.every(x=>x.clerk&&!x.found))
 assert.doesNotMatch(next.code,/斥候/)
 assert.deepEqual(next.table,compileTeam(next.code,true))
 assert.deepEqual(next.table,prior.table.map(row=>row.concat('会签')))
})
