import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {step} from '../core/sim.mjs'
import {openWorld} from '../core/rivers.mjs'
import {chooseHeir} from '../core/commons.mjs'
import {dist,near} from '../core/web/land.js'
import {versionChanges} from '../core/differences.mjs'
import {conclude,compileTeam,acceptTeam,missingOrders,shouldRefuse,teamPrompt} from '../core/expedition.mjs'
import {fieldLearning,fieldRoute,fieldRetreat,rearPost,feedMarch,fieldPack,formation,fieldReport,relieveLeader} from '../core/campaign-field.mjs'
import {scoreWatch,standWatch} from '../core/watch.mjs'

const open=(seed=759,schema=21)=>{
 const w=openWorld({seed,play:'guardian',offline:true},schema)
 return w
}
function advance(w,t){
 while(w.t<t){
  if(w.river.choice)chooseHeir(w,w.river.choice.options.includes(w.river.guard)?w.river.guard:w.river.choice.options[0])
  step(w);w.pending=[]
 }
}
const digest=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex')

test('旧版完整状态保持一致，冻结组、沙盒和商队不能借用新军令',()=>{
 const w=open(759,19)
 advance(w,350)
 assert.equal(digest(w),'3002b1e952f3eb95dd32aa3cc9dd38ed1a30f086f8efd1b906ddb9153c566ca5')
 const g=w.civic.groups[1]
 for(const schema of [8,15,19,20]){
  w.river.schema=schema
  assert.equal(fieldLearning(w),false)
  assert.doesNotMatch(teamPrompt(w,g,'军队')[0],/分哨/)
 }
 w.river.schema=21
 assert.match(teamPrompt(w,g,'军队')[0],/分哨/)
 assert.doesNotMatch(teamPrompt(w,g,'商队')[0],/分哨/)
 assert.throws(()=>compileTeam('x=>["分哨"]',true,false))
 assert.throws(()=>compileTeam('x=>["分哨"]',true,true,false))
 w.fixedRoutines=true
 assert.equal(fieldLearning(w),false)
 delete w.fixedRoutines
 w.river.play='sandbox'
 assert.equal(fieldLearning(w),false)
})

test('自然失利产生可重编译的军令，读档后同一队带回同一份账',()=>{
 const w=open()
 advance(w,240)
 const active=w.civic.parties.find(m=>m.campaign&&m.kind==='出征')
 assert.ok(active)
 const copy=JSON.parse(JSON.stringify(w))
 for(const x of [w,copy])advance(x,350)
 assert.deepEqual(JSON.parse(JSON.stringify(w)),JSON.parse(JSON.stringify(copy)))
 const report=w.river.teams.find(r=>r.id===active.id)
 assert.ok(report.returned&&report.campaign.lesson)
 const v=w.river.versions[report.revision]
 assert.deepEqual(v.table,compileTeam(v.code,true))
 assert.equal(versionChanges(w,v,w.river.versions[v.parent]).observed,1)
 const next=w.river.teams.find(r=>r.version===v.id&&r.campaign?.origins?.some(q=>q.id===active.id))
 assert.ok(next&&next.from===report.from)
 assert.equal(next.campaign.route.source,report.id)
 assert.equal(next.campaign.route.hours,report.campaign.arrival-report.campaign.left)
 for(const r of [report,next]){
  const c=r.campaign
  assert.equal(c.packed,(c.meals||0)+(c.posted||0)+c.refund)
 }
})

test('带队人失代后不会传递旧生命的去向、阵亡或地形，过期只登记未知',()=>{
 const w=open(),g=w.civic.groups[1],a=w.people[0]
 const m={id:42,lead:a.id,ids:[a.id],from:g.id,to:2,kind:'出征',since:10,left:12,life:a.life-1,
  team:{role:'军队',orders:[],refused:[],flags:{stale:true}},campaign:{arrival:25,bank:30010,orders:[],out:20},
  lastReport:'不可转述',consent:{[a.id]:a.life-1}}
 w.t=26
 conclude(w,g,m)
 assert.equal(w.river.teams.length,0)
 assert.equal(g.broken,undefined)
 assert.equal(g.marches,undefined)
 assert.doesNotMatch(JSON.stringify(w.river.lateArmies),/不可转述|30010|arrival/)
 w.t=130;missingOrders(w)
 assert.equal(w.river.teams.length,0)
 w.t=131;missingOrders(w);missingOrders(w)
 assert.equal(w.river.teams.length,1)
 assert.equal(w.river.teams[0].unconfirmed,true)
 assert.equal(g.school,undefined)
 assert.throws(()=>acceptTeam(w,g,'军队',{code:'x=>["分哨"]'}),/没有可复核/)
 assert.equal(a.martial,undefined)
})

test('超出视野的河桥不会进入军议，旧脚程只适用于亲历的仓址且会过期',()=>{
 const w=open(),g=w.civic.groups[1],a=w.people[0],p=w.civic.groups[3].p
 const m={p,home:g.p,lead:a.id,campaign:{route:fieldRoute(w,g,p,a),orders:['分哨']}}
 const pre=rearPost(w,m,a)
 const bridge=w.focus
 assert.ok(dist(bridge,a.p)>5)
 delete w.traffic.bridges[bridge]
 assert.deepEqual(fieldRoute(w,g,p,a),m.campaign.route)
 assert.deepEqual(rearPost(w,m,a),pre)
 const bank=bridge-1
 g.marches=[{t:15,id:6,home:g.p,p,hours:41,bank}]
 w.t=100
 m.campaign.route=fieldRoute(w,g,p,a)
 assert.equal(m.campaign.route.source,6)
 assert.equal(rearPost(w,m,a).p,bank)
 assert.equal(fieldRoute(w,g,p+1,a).source,undefined)
 w.t=496
 assert.equal(fieldRoute(w,g,p,a).source,undefined)
})

test('重新获知的新仓址不被早到的斥候回报抹去',()=>{
 const w=open(),g=w.civic.groups[1],p=w.civic.groups[2].p
 const row=()=>({received:{how:'亲自回营'}})
 const mission=()=>({id:8,from:1,to:2,p,home:g.p,kind:'探路',left:1,arrivedHome:41,campaign:{orders:[],arrival:20,missing:20}})
 for(const [site,t,keep]of [[p+1,19,true],[p,25,true],[p,14,false]]){
  g.known[2]={p:site,t}
  fieldReport(w,g,mission(),row())
  assert.equal(!!g.known[2],keep)
 }
})

// Isolated decision inputs only. These checks never enter a saved match.
test('分粮按实测路程申请，紧急时先救人，远离队长就拿不到他携带的粮',()=>{
 const w=open(),g=w.civic.groups[1],a={food:44,p:g.p},b=w.build[g.p]
 const m={kind:'出征',stage:'去程',rations:1,campaign:{orders:['分粮'],route:{hours:1}}}
 const short=fieldPack(w,m,b,g,[a],1)
 m.campaign.route.hours=41
 const far=fieldPack(w,m,b,g,[a],1)
 assert.ok(far>short&&far<=b.stock-g.need)
 feedMarch(w,m,[a],a)
 assert.equal(m.rations,1)
 const urgent={food:30,p:g.p+3}
 feedMarch(w,m,[urgent],a)
 assert.equal(urgent.food,30)
 feedMarch(w,m,[urgent],{p:g.p+1})
 assert.equal(m.rations,0)
 assert.equal(urgent.food,74)
 assert.equal(m.campaign.meals,1)
})

test('分哨保留主力，尊重拒绝和守仓责任，换代不沿用旧拒绝',()=>{
 const w=open(),g=w.civic.groups[1],p=w.civic.groups[2].p
 const supporters=w.people.slice(0,3).map(a=>({...a,trait:'互助',weapon:{damage:7}}))
 const order=()=>formation(w,g,supporters,{kind:'出征',p},['分哨'],false)
 const original=order()
 assert.equal(original.members.length,2)
 g.statute={officer:original.plan.rear,reserve:2}
 assert.notEqual(order().plan.rear,g.statute.officer)
 supporters[0].hp=60
 assert.equal(order().members.length,3)
 const a=supporters[1]
 a.martial={life:a.life,until:120,minFood:99}
 assert.ok(shouldRefuse(w,a))
 assert.equal(shouldRefuse(w,{...a,life:a.life+1}),false)
})

test('前排替换必须在视野内相邻、同代、有体力并持械，伤员不能隔岸出手',()=>{
 const w=open(),p=w.civic.groups[1].p
 const a={id:1,p,hp:60},b={id:2,p:near(p)[0],life:1,food:72,water:90,hp:95,weapon:{damage:7}}
 const m={kind:'出征',campaign:{orders:['整队']},consent:{2:1}}
 assert.equal(relieveLeader(w,m,a,[a,b],{p}),b)
 for(const cut of [{life:2},{weapon:null},{guide:{}},{food:20},{p:p+3}]){
  assert.equal(relieveLeader(w,m,a,[a,{...b,...cut}],{p}),a)
 }
 assert.equal(m.campaign.relieved,1)
})

test('守粮道须关联仍在据守的主队，同一哨位不能追认、冒领或跨时代补记',()=>{
 const w=open(),r=w.river,p=w.civic.groups[2].p,a={...w.people[0],weapon:{},duty:4}
 w.people[0]=a
 const front={id:3,stage:'据守',p},rear={id:4,lead:1,from:1,to:2,field:3,p:a.p,life:a.life,kind:'守粮道',stage:'驻防',held:20,reliefAt:96}
 w.civic.parties=[front,rear]
 const seat=r.control[p]={id:1,other:2,p,captured:31,meals:[[88,8]]}
 const book={据点:{[p]:1},补给:{3:1}}
 r.age.civs[1]={book,records:[]}
 const count=()=>{scoreWatch(w);return Object.keys(book.据点).length}
 w.t=45;assert.equal(count(),1)
 seat.meals=[[3,8]]
 w.t=43;assert.equal(count(),1)
 w.t=44;assert.equal(count(),2)
 assert.equal(count(),2)
 assert.equal(Object.keys(book.补给).length,2)
 front.stage='回程'
 assert.equal(count(),1)
 front.stage='据守';r.age.start=21
 assert.equal(count(),1)
})

test('后卫不能遥感撤军，主队连续目击八时的封锁才会主动收兵',()=>{
 const w=open(),g=w.civic.groups[1],p=w.civic.groups[2].p
 const a={...w.people[0],weapon:{}}
 const rear={id:4,from:1,to:2,home:g.p,p:a.p,field:3,stage:'驻防',held:3,reliefAt:80}
 const front={id:3,lead:9,life:w.people[8].life,stage:'回程'}
 w.civic.parties=[front,rear];w.t=7
 standWatch(w,rear,a)
 assert.equal(rear.stage,'驻防')
 w.t=80;standWatch(w,rear,a)
 assert.equal(rear.stage,'回程')
 w.people[8]={...w.people[8],weapon:{}}
 const m={kind:'出征',p,to:2,post:80,since:50,home:g.p,campaign:{orders:['收兵']}}
 for(w.t=81;w.t<=87;w.t++)assert.equal(fieldRetreat(w,m,{p}),undefined)
 assert.match(fieldRetreat(w,m,{p}),/八时/)
})
