import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {Game} from '../core/game.mjs'
import {fresh,step,center} from '../core/sim.mjs'
import {compareBoth} from '../core/compare.mjs'
import {death,revive} from '../core/world.mjs'
import {log} from '../core/rules.mjs'
import {reviewRisk,visibleShortcut} from '../core/learning.mjs'
import {chronicle} from '../core/history.mjs'
import {archive} from '../core/archive.mjs'
import {acceptPolicy} from '../core/ai.mjs'

async function game(t,path=':memory:'){
 const messages=[]
 const g=new Game(path,m=>messages.push(m))
 t.after(()=>g.worker.terminate())
 await g.init()
 g.cfg.key=''
 g.messages=messages
 return g
}
const tick=async(g,n)=>{for(let i=0;i<n;i++)await g.tick()}
const database=()=>join(mkdtempSync(join(tmpdir(),'growth-')),'valley.sqlite')

test('off-script residents learn from detours, staying inside their own field of view',()=>{
 const w=fresh('tribe',753,20)
 for(let i=0;i<120;i++)step(w)
 const actor=w.people.find(a=>a.routine?.route?.used)
 assert(actor)
 assert(actor.routine.route.at<actor.routine.route.used)
 assert(!w.script)
 assert.equal(visibleShortcut({p:center},center+6,()=>assert.fail('saw beyond horizon')),undefined)
 assert.equal(visibleShortcut({p:center},center+3,p=>p!==center+1),center-256)
})

test('individual experience changes a real action; a 48h counterfactual leaves the original untouched',async t=>{
 const g=await game(t)
 await g.command({op:'new',mode:'journey'})
 await tick(g,16)
 assert(g.paused)
 const a=g.w.people[0]
 assert.equal(a.lastResult.applied,5)
 assert.equal(a.lastResult.before.low,3)
 assert.equal(a.lastResult.after.low,0)
 assert.equal(a.lastResult.after.hours,12)
 const list=await g.db('growth',{person:1})
 assert(list.some(e=>e.type==='outcome'))
 const e=list.find(e=>e.detail?.version==='food'&&e.type==='adapt')
 const snap=await g.db('at',{fid:e.fid})
 assert.equal(snap.t,4)
 const copy=structuredClone(snap)
 const result=compareBoth(snap,1,{localRoutine:'food',name:e.detail.name},'local')
 assert.deepEqual(snap,copy)
 assert.equal(result.before.timeline[1],'采木')
 assert.equal(result.after.timeline[1],'觅食')
 assert.equal(result.after.hours,48)
 assert.match(chronicle(list,'person',a.name).text,/第 5 小时/)
 assert.equal(g.budget.entries.length,0)
})

test('multi-checkpoint restoration preserves memory, projects, relationships and exact same-hour branches',async t=>{
 const file=database(),g=await game(t,file)
 const original=g.id
 await tick(g,29)
 const a=g.w.people[0]
 g.w.designs=[{id:1,name:'木器',wood:2,stone:1,material:'tree',hours:4,uses:2,law:'()=>1',code:'()=>({})'}]
 a.project={id:1,work:2}
 await g.command({op:'save'})
 const id=g.fid,expected=structuredClone(g.w)
 assert(a.memory.length&&Object.keys(a.links).length)
 delete g.w.people[0].project
 await g.command({op:'place',p:center,kind:'grass'})
 assert.equal(g.w.t,expected.t)
 assert.notDeepEqual(await g.db('at',{fid:g.fid}),expected)
 await tick(g,24)
 const end=structuredClone(g.w)
 await g.worker.terminate()
 const next=await game(t,file)
 assert.deepEqual(await next.db('at',{fid:id}),expected)
 await next.command({op:'fork',fid:id})
 assert.notEqual(next.id,original)
 assert.deepEqual(next.w.people,expected.people)
 assert.equal(next.w.parent.fid,id)
 await assert.rejects(next.db('at',{fid:id}),/旧历史/)
 await next.command({op:'open',id:original})
 assert.deepEqual(next.w,end)
})

test('missing or damaged historical state cannot silently fall back to live data',async t=>{
 const file=database(),g=await game(t,file)
 await tick(g,3)
 const {fid,id}=g
 await g.worker.terminate()
 const db=new DatabaseSync(file)
 try{
  const h=archive(db)
  db.prepare('update history1 set checksum=-1 where f=?').run(fid)
  assert.throws(()=>h.read(id,fid),/校验失败/)
  db.prepare('delete from history1 where f=?').run(fid)
  assert.throws(()=>h.read(id,fid),/旧历史/)
 }finally{db.close()}
 const reopened=await game(t,file)
 assert.equal((await reopened.db('replay',{fid})).complete,false)
 assert.equal(reopened.w.t,3)
})

test('same-frame pagination and historical profile never show the next life',async t=>{
 const g=await game(t)
 for(let i=0;i<210;i++)log(g.w,'test '+i,1,'reflection',center)
 await g.command({op:'save'})
 const fid=g.fid
 let pages=[],before,seq
 for(let i=0;i<3;i++){
  const page=await g.db('notes',{person:1,before,seq})
  pages.push(...page);before=page.at(-1).fid;seq=page.at(-1).seq
 }
 assert.equal(new Set(pages.filter(e=>e.msg.startsWith('test ')).map(e=>e.seq)).size,210)
 const a=g.w.people[0]
 death(g.w,a,'测试')
 revive(g.w,a,{p:'here',times:1,cost:0,hp:100,memory:'none'},'test')
 await g.command({op:'save'})
 await g.command({op:'profile',id:1,fid,life:1})
 assert.equal(g.messages.at(-1).person.life,1)
 assert.equal(g.w.people[0].life,2)
 assert(!g.w.people[0].routine)
 await assert.rejects(g.command({op:'profile',id:1,fid:g.fid,life:1}),/另一次生命/)
})

const proposal={name:'日常采木',summary:'平时采木',method:'观察生产',code:'x=>({action:x.food>60?"采木":"默认"})'}
async function delayed(t){
 const g=await game(t)
 g.cfg={key:'fake',model:'deepseek-flash'}
 await g.command({op:'budget',total:1,reserve:0,cap:0})
 let release
 const reply=new Promise(r=>{release=r})
 t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(await reply)}}]})}))
 const result=g.generate({op:'improve',id:1})
 return {g,release,result}
}
test('late advice is retained for inspection but cannot overwrite a new task',async t=>{
 const {g,release,result}=await delayed(t)
 await tick(g,3)
 await g.command({op:'guide',id:1,p:center,text:'驻守这里'})
 release(proposal)
 await result
 assert.equal(g.w.t,3)
 assert.equal(g.w.people[0].policy,null)
 assert.match(g.methods.at(-1).rejected,/作废/)
 assert.equal(g.methods.at(-1).code,proposal.code)
 assert.equal(g.budget.entries.length,1)
 await assert.rejects(g.command({op:'method',version:g.methods.at(-1).v}),/没有找到/)
})
test('malformed candidates and harmful outcomes preserve existing policy',async t=>{
 const {g,release,result}=await delayed(t)
 release({...proposal,code:'x=>({action:"bad"})'})
 await result
 assert.equal(g.w.people[0].policy,null)
 assert.match(g.methods.at(-1).rejected,/行动无效/)
 assert.match(reviewRisk({before:{hours:48},after:{hours:2}}),/更早离世/)
})
test('a short dip is not training and the reserve routine does not sidestep emergency meals',()=>{
 const w=fresh('journey'),a=w.people[0]
 a.food=15;a.bag=1
 step(w)
 assert.equal(a.act,'进食')
 assert(!a.routine)
 a.routine={food:{name:'储备'}}
 a.food=5;a.bag=1
 step(w)
 assert.equal(a.act,'进食')
})

test('a personal program remembers its own decisions and resumes the previous policy on runtime failure',()=>{
 const w=fresh('empty')
 const a=fresh('journey').people[0]
 w.people.push(a)
 a.food=99
 acceptPolicy(w,a,proposal,'v0')
 a.fallback={policy:a.policy,method:a.method}
 const code='x=>({action:"探索",state:x.state.visits?[]:{visits:1},reason:"只走没看过的路"})'
 acceptPolicy(w,a,{...proposal,code},'v1')
 step(w)
 assert.deepEqual(a.policy.state,{visits:1})
 assert.equal(a.mind.reason,'只走没看过的路')
 step(w)
 assert.equal(a.method,'v0')
 assert.equal(a.policy.code,proposal.code)
})

test('a paused project survives hunger and resumes with its invested hours intact',()=>{
 const w=fresh('journey'),a=w.people[0]
 w.designs=[{id:1,name:'背具',material:'tree',wood:1,stone:0,hours:4,uses:2,law:'()=>1',code:'()=>({})'}]
 a.project={id:1,work:2}
 a.wood=1;a.food=39;a.bag=1
 step(w)
 assert(a.interrupted)
 assert.equal(a.project.work,2)
 step(w)
 assert.equal(a.project.work,3)
 assert(!a.interrupted)
 assert(w.events.some(e=>e.type==='intention'&&e.msg.includes('回到试验')))
})

test('with an automatic budget, duplicate needs share one async review while time passes',async t=>{
 const g=await game(t)
 await g.command({op:'new',mode:'empty'})
 const a=fresh('journey').people[0]
 a.food=99;a.hp=39
 g.w.people.push(a);g.w.seq=1
 g.cfg={key:'mock',model:'deepseek-flash'}
 await g.command({op:'budget',total:1,reserve:.4,cap:1})
 let resolve,done
 const answer=new Promise(r=>resolve=r)
 t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(await answer)}}]})}))
 const generate=g.generate.bind(g)
 g.generate=(c,auto)=>{done=generate(c,auto);return done}
 await tick(g,5)
 assert(g.busy)
 assert.equal(g.w.requests.length,1)
 assert.equal(g.w.t,5)
 resolve({...proposal,code:'x=>({action:"默认"})'})
 await done
 assert.equal(g.budget.entries.length,1)
 assert.equal(g.budget.entries[0].auto,true)
 assert.equal(g.methods[0].at,3)
 assert.equal(g.methods[0].t,5)
 assert.equal(g.w.people[0].evidence.source,'AI')
 assert(!g.busy)
})
