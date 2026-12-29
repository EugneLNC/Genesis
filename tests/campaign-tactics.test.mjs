// Unit fixtures only. Population and resources are never changed in the
// matched worlds in campaign-study or in the four historical journeys.
import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorld} from '../core/rivers.mjs'
import {dist,near,xy} from '../core/web/land.js'
import {routeBySight} from '../core/path.mjs'
import {violence} from '../core/social.mjs'
import {prepareStudy,settleStudy} from '../core/reflection.mjs'
import {versionChanges} from '../core/differences.mjs'
import {compileTeam,teamAt,teamPrompt,versionFor,conclude,acceptTeam} from '../core/expedition.mjs'
import {formation,coverTarget,relieveLeader,fieldWitness} from '../core/campaign-field.mjs'
import {terrainLearning,returnedRoute,routeSigns,surveyMarch,trailStep,confirmStep,seeBlow} from '../core/campaign-tactics.mjs'

function fresh(){
 const w=openWorld({play:'guardian',seed:754,offline:true},26)
 return w
}
const compile=code=>compileTeam(code,true,true,true,true)
test('军队只在地形影响决策时保存九位表，完整复核每个布尔组合',()=>{
 const w=fresh(),g=w.civic.groups[1]
 const code='x=>[...(x.rough?["借道"]:[]),...(x.exposed?["依险"]:[]),...(x.office?["留守"]:[])]'
 assert.throws(()=>compileTeam('x=>["依险"]',true,true,true,false))
 const table=compile(code),v={name:'两路',kind:'军队',table}
 assert.equal(table.length,512)
 assert.ok(JSON.stringify(table).length<3200)
 for(let i=0;i<512;i++){
  const orders=teamAt(v,i)
  assert.equal(orders.includes('借道'),!!(i&128))
  assert.equal(orders.includes('依险'),!!(i&256))
  assert.equal(orders.includes('留守'),!!(i&64))
 }
 assert.equal(versionChanges(w,v).changed,448)
 assert.throws(()=>compile('x=>x.exposed&&x.rough&&x.office?["直达终点"]:[]'))
 assert.equal(compile('x=>x.office?["留守"]:[]').length,128)
 assert.match(teamPrompt(w,g,'军队')[0],/exposed/)
 assert.doesNotMatch(teamPrompt(w,g,'商队')[0],/exposed|借道/)
 for(const schema of [19,21,23,25]){
  w.river.schema=schema
  assert.equal(terrainLearning(w),false)
  assert.doesNotMatch(teamPrompt(w,g,'军队')[0],/rough|依险/)
 }
 w.river.schema=26;w.fixedRoutines=true
 assert.equal(terrainLearning(w),false)
})

// Hand-authored replies go through the same compiler and acceptance path as
// a remote author. They are not samples from a model and make no network call.
function returns(){
 const w=fresh(),a=w.people[0],g=w.civic.groups[1],p=w.civic.groups[2].p
 g.p=a.p
 function report(id,extra={}){
  w.t+=40
  const v=versionFor(w,g,'军队')
  const flags={...routeSigns(returnedRoute(w,g,p)),hostile:true}
  const orders=teamAt(v,16+128*Number(flags.rough)+256*Number(flags.exposed))
  const m={id,lead:a.id,life:a.life,from:1,to:2,ids:[a.id],support:[],p,home:g.p,kind:'出征',since:w.t-38,left:w.t-36,
   arrivedHome:w.t,consent:{1:a.life},team:{role:'军队',version:v?.id||0,orders,flags},
   lastReport:'粮仓已空，撤离',campaign:{route:{distance:14,hours:15},arrival:w.t-16,left:w.t-36,packed:1,meals:1,
    rest:2,sketch:{[a.p]:16},orders,...extra}}
  assert.equal(fieldWitness(w,g,m).how,'亲自回营')
  conclude(w,g,m)
  const row=w.river.teams.at(-1)
  return {row,v:versionFor(w,g,'军队'),job:w.river.failures.at(-1)}
 }
 return {w,g,p,report}
}
test('归队者改变下次已知条件，保留提议时原始记录，调整军令后仍能继续改写',()=>{
 const {w,g,p,report}=returns()
 const {row,v,job}=report(7)
 assert.deepEqual(v.steps,['借道'])
 assert.equal(row.flags.rough,false)
 assert.equal(row.campaign.recheck.rough,true)
 assert.equal(row.campaign.sketch,undefined)
 assert.equal(g.marches[0].id,row.id)
 assert.deepEqual(compile(v.code),v.table)
 assert.ok(versionChanges(w,v).examples[0].case.startsWith('回营复测'))
 assert.equal(versionChanges(w,v).observed,1)
 const [,state]=prepareStudy(w,job)
 assert.equal(JSON.parse(state).reports[0].march.recheck.rough,true)
 assert.throws(()=>acceptTeam(w,g,'军队',{code:'x=>x.exposed?["依险"]:x.rough?["借道"]:[]'}),/没有改变/)
 const reply={name:'遇险结伴',why:'同一条慢路结伴等候',code:'x=>x.rough?["结伴","借道"]:[]'}
 const decision=settleStudy(w,job,reply,{model:'离线手写校验'})
 assert.ok(decision.adopted,decision.reason)
 const authored=versionFor(w,g,'军队')
 assert.equal(authored.parent,v.id)
 assert.equal(authored.id,decision.codeVersion)
 const {v:next}=report(8,{hurt:27})
 assert.equal(next.modelParent,authored.id)
 assert.deepEqual(compile(next.code),next.table)
 assert.equal(next.origins.借道.id,7);assert.equal(next.origins.依险.id,8)
 for(let i=0;i<512;i++){
  const old=teamAt(authored,i),orders=teamAt(next,i)
  assert.deepEqual(orders.filter(k=>k!=='依险'),old)
  assert.equal(orders.includes('依险'),!!(i&256))
 }
 const group=w.civic.groups[2]
 assert.equal(versionFor(w,group,'军队'),undefined)
 assert.equal(returnedRoute(w,group,p),undefined)
 const copied=JSON.parse(JSON.stringify(w))
 assert.deepEqual(versionFor(copied,copied.civic.groups[1],'军队').table,next.table)
 const plan=()=>formation(w,g,[w.people[0],w.people[1]],{kind:'出征',p},teamAt(next,384),false,next).plan
 assert.ok(plan().trail)
 w.t+=481
 assert.equal(plan().trail,undefined)
 assert.deepEqual(routeSigns(returnedRoute(w,g,p)),{rough:false,exposed:false})
})

test('草图只写实走和相邻可见险阻；新路况优先；遇阻未挪步不算换路',()=>{
 const w=fresh(),p=xy(115,126),dest=p+12
 const a={p,id:1,life:1,duty:12,sight:2}
 const m={id:12,lead:1,life:1,p:dest,stage:'去程',campaign:{route:{source:4}}}
 // North and east are open. At this range the only returner's information
 // is a paved detour and a distant barrier. The rest stays unknown.
 for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
  const q=p+256*y+x
  w.tiles[q]=4;w.river.soil[q]=4
 }
 w.tiles[p-255]=7;w.tiles[p+257]=7;w.tiles[p+1]=6
 surveyMarch(w,m,a)
 assert.deepEqual(Object.keys(m.campaign.sketch).map(Number).sort(),[p,p+1])
 w.tiles[p+1]=4
 const path={},usual=routeBySight(w,a,path,dest)
 assert.equal(usual,p+1)
 m.campaign.trail={[p+1]:0,[p+3]:0,[p-255]:8}
 for(let x=0;x<=12;x++)m.campaign.trail[p-512+x]=8
 const next=trailStep(w,m,a,usual,path)
 assert.equal(dist(a.p,next),1)
 assert.equal(next,p-256)
 assert.equal(path.ground[p+1],10)
 assert.equal(path.ground[p-255],0)
 assert.equal(path.ground[p+3],undefined)
 confirmStep(w,m,a,p,usual,next)
 assert.equal(m.campaign.turns,undefined)
 confirmStep(w,m,{...a,p:next},p,usual,next)
 assert.equal(m.campaign.firstTurn.source,4)
 assert.equal(m.campaign.firstTurn.next,next)
 assert.equal(trailStep(w,m,{...a,life:2},usual,path),usual)
 w.fixedRoutines=true
 assert.equal(trailStep(w,m,a,usual,path),usual)
})

test('只有已知支路能抵达同一节点且折算脚程更短，才会绕开旧停步处',()=>{
 const w=fresh(),p=xy(112,122)
 const a={p,id:1,life:1,duty:3,sight:3}
 const m={id:3,lead:1,life:1,p:p+4,stage:'去程',campaign:{halts:[p+2,p+3],trail:{[p+2]:17,[p+3]:17}}}
 const ground={[p]:10,[p+1]:11,[p+2]:17,[p+3]:17,[p+4]:11}
 for(let x=0;x<=4;x++)ground[p+x-256]=10
 const path={ground,path:[p+2,p+3,p+4]}
 const turn=()=>trailStep(w,m,a,p+1,path)
 assert.equal(turn(),p-256)
 // The map process cannot know that an unseen, unrecorded segment is open.
 delete ground[p+2-256]
 assert.equal(turn(),p+1)
 ground[p+2-256]=10
 ground[p+2]=ground[p+3]=8
 assert.equal(turn(),p+1)
})

test('掩护走现行伤害结算，交手仍耗体力，未在身边的伤势无人可以代报',()=>{
 const w=fresh(),p=xy(115,126)
 const side=near(p)[1]
 for(const q of [p,...near(p)]){w.tiles[q]=4;w.river.soil[q]=4}
 w.tiles[side]=6
 const a={...w.people[0],duty:5,p,hp:90},b={...w.people[1],duty:5,p:side,hp:95,food:90,water:95,weapon:{damage:7}}
 const enemy={...w.people[8],p}
 const m={id:5,kind:'出征',stage:'交锋',p,to:2,ids:[a.id,b.id],lead:a.id,life:a.life,consent:{[b.id]:b.life},
  campaign:{orders:['依险']}}
 assert.equal(coverTarget(w,m,b),side)
 const guard=relieveLeader(w,m,a,[a,b],enemy)
 assert.equal(guard,b)
 const hp=guard.hp,food=enemy.food
 violence(w,enemy,guard,[])
 assert.ok(enemy.food<food&&hp-guard.hp<15&&hp>guard.hp)
 seeBlow(w,m,{...a,p:p-3},guard,hp)
 assert.equal(m.campaign.hurt,undefined)
 seeBlow(w,m,a,guard,hp)
 assert.equal(m.campaign.hurt,hp-guard.hp)
 assert.equal(m.campaign.sheltered,1)
 assert.equal(m.campaign.screen.p,b.p)
 assert.ok(m.campaign.screen.guard>=35)
})
