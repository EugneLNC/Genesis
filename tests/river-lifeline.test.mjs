import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {Game} from '../core/game.mjs'
import {step} from '../core/sim.mjs'
import {registerReview,reviewView} from '../core/review.mjs'
import {startWatch} from '../core/learning.mjs'
import {acceptPolicy} from '../core/ai.mjs'
import {chooseAudit} from '../core/experimenter.mjs'
import {paths,statusOf,rehearse,experienced,windowsOf} from '../core/lifeline.mjs'
import {compare} from '../core/compare.mjs'

const version='V3'
const prepare=(play='sandbox',rule="x=>'等待'")=>{
 const w=openWorld({play,map:play==='sandbox'?'valley':'strait',n:20,offline:true,seed:751})
 w.river.schema=83
 const a=w.people[0],v={world:1,v:version,t:0,actor:a.name,person:a.id,life:a.life,name:'留下来等',code:rule,reason:'等待同行人',
   summary:'在这里等候',method:'等到下午',selfWritten:'V2'}
 a.hp=90;a.food=92;a.water=96
 registerReview(w,a,version,chooseAudit(w,a,v,{}))
 acceptPolicy(w,a,v,version);startWatch(w,a,v.name,'本能',v.summary,'AI',version)
 const origin=structuredClone(w)
 for(let i=0;i<12;i++){step(w);w.pending=[]}
 const game={id:1,w,methods:[v]}
 const c={id:a.id,life:a.life,version,begin:0}
 return {a,w,origin,game,c,v}
}

test('普通决策、已经落实和本人撤回不能混计。更换策略后旧记录仍能看',()=>{
 const {a,w,v,game,c}=prepare()
 const row=paths(game,c).items[0],run=w.reviewRuns[version]
 assert.equal(row.first,1);assert(row.last>=row.first);assert.equal(row.last,run.opportunity.lastUse)
 assert.equal(row.used,run.opportunity.used);assert.equal(row.samples[0].used,row.used)
 const before=reviewView(game,v).status
 assert.equal(paths(game,{filter:'local'}).overall.independent,1)
 a.method='root';delete a.policy
 assert.equal(reviewView(game,v).status,before)
 assert.equal(statusOf(v,{opportunity:{used:2,withdrawn:1}},null,null),'已撤回')
 assert.equal(statusOf(v,{opportunity:{used:2,withdrawn:1},rollback:'查到失误'},null,null),'已回退')
 const abstain=prepare('sandbox',"x=>'默认'")
 assert.equal(paths(abstain.game,{filter:'used'}).count,0)
 assert.deepEqual(paths(abstain.game,abstain.c).items[0].samples,[])
})

test('同档同世同刻，拿走一次后仍按本人的程序继续，历程逐时复查',()=>{
 const {origin,w,a,v}=prepare()
 const initial=structuredClone(origin)
 const test={window:windowsOf(w.reviewRuns[version])[0],life:a.life,code:v.code}
 const proof=experienced(origin,a.id,test,version,compare)
 assert.deepEqual(origin,initial)
 assert.equal(proof.usedAt,1);assert.equal(proof.after.timeline[1],'等待')
 assert.notEqual(proof.before.timeline[1],'等待')
 assert.equal(proof.length,12)
 assert.ok(proof.after.uses>proof.before.uses)
 test.window.course[7][3]++
 assert.throws(()=>experienced(origin,a.id,test,version,compare),/停止归因/)
 assert.throws(()=>experienced(origin,a.id,{...test,life:2},version,compare),/当时的本人/)
})

test('神明只能看到已洞察的本世，汇总、排序和回看也不能带出别人的信息',async()=>{
 const {origin,w,game,c,v}=prepare('league')
 const outsider={...v,world:2,v:'V2',actor:'其他世界'}
 const younger={...v,life:2,v:'V4',actor:'尚未出生'}
 game.methods.push(outsider,younger,{...v,person:2,v:'V5',actor:'另一个人'})
 assert.equal(paths(game).count,0)
 assert.throws(()=>paths(game,c),/洞察/)
 const o={life:1,at:1,until:48}
 w.river.gods[1].insights[1]=o
 const p=paths(game)
 assert.equal(p.overall.total,1)
 assert.equal(p.items[0].focus.v,version)
 assert.doesNotMatch(JSON.stringify(p),/其他世界|尚未出生|另一个人/)
 await assert.rejects(rehearse(game,{...c,version:'V2'}),/已公开/)
 const trial={window:windowsOf(w.reviewRuns[version])[0],life:v.life,code:v.code}
 assert.throws(()=>experienced(origin,v.person,trial,v.v,compare),/尚未洞察/)
 assert.throws(()=>paths(game,{fid:17}),/洞察/)
 w.t=49
 assert.equal(paths(game).count,0)
})

test('对照在后台执行，使用真实的历史帧，世界、预算与版本不随试走变化',async()=>{
 const {origin,c,v}=prepare(),messages=[]
 const g=new Game(':memory:',m=>messages.push(m))
 try{
  await g.init(structuredClone(origin))
  await g.commit(origin,null,'')
  g.methods=[{...v,world:g.id}]
  g.cfg={key:'',model:'offline'}
  for(let k=0;k<12;k++)await g.tick(false)
  const before=JSON.stringify([g.w,g.methods,g.budget])
  const older=messages.length
  await rehearse(g,{...c,request:6})
  assert.equal(messages.length,older+1)
  assert.equal(messages.at(-1).practice.comparison.usedAt,1)
  assert.equal(messages.at(-1).practice.request,6)
  assert.equal(JSON.stringify([g.w,g.methods,g.budget]),before)
  await assert.rejects(rehearse(g,{...c,begin:1}),/逐时观测/)
  assert.equal(g.comparing,false)
 }finally{await g.worker.terminate()}
})

test('开过很多分支也只返回当前页，翻页顺序独立于别的世界',()=>{
 const {game,v}=prepare()
 game.methods=Array.from({length:30},(_,i)=>({...v,v:'X'+i,rejected:'试用前放弃',selfWritten:undefined}))
 const p=paths(game,{id:1,skip:6})
 assert.equal(p.count,30);assert.equal(p.items.length,6);assert.equal(p.items[0].v,'X23')
 assert.equal(paths(game,{id:1,filter:'local'}).count,0)
 assert.equal(paths(game,{id:1,skip:-1}).skip,0)
 assert.equal(paths(game,{id:1,filter:'__proto__'}).section,'all')
})
