import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installed,scene} from './dawn-samples.mjs'
import {windSources,windDesk} from '../core/wind-mail.mjs'
import {reportWind} from '../core/wind-trail.mjs'
import {apply,step,frame} from '../core/sim.mjs'
import {previewOmen} from '../core/omens.mjs'
import {future,followOmen,witnessOmen} from '../core/omen-study.mjs'
import {trialWish,commitWish} from '../core/wishes.mjs'
import {touchAlmanac} from '../core/almanac.mjs'
import {offer} from '../core/agency-circles.mjs'
import {prepareRoster} from '../core/roster.mjs'
import {initialBudget} from '../core/ai.mjs'
import {collectiveView} from '../core/agency-view.mjs'
import {Game} from '../core/game.mjs'
const opts={skip:!installed}
const cmd={op:'omen',kind:'wind',edition:78,p:34938,radius:5}
let image
function morning(){
 image??=scene('bankroad',184)
 return prepareRoster(structuredClone(image))
}
function advance(w,n){
 for(let i=0;i<n;i++){w.pending=[];step(w)}
}
test('寄信不替别人改主意。只送已实践的手稿，不携带作者记忆与判断',opts,()=>{
 const w=morning(),f=JSON.stringify(w)
 const desk=windDesk(w,cmd)
 assert.equal(desk.book.reader,'陶山光')
 assert.equal(desk.book.lineage,56)
 assert.equal(desk.book.v,78)
 assert.ok(!JSON.stringify(desk).includes('"code"'))
 const d=previewOmen(w,cmd)
 assert.equal(d.n,6)
 assert.equal(windSources(w).find(x=>x.v===1),undefined)
 assert.deepEqual(d.recipients.map(x=>x.id),[13,16,35,31,9,10])
 assert.equal(JSON.stringify(w),f)
 for(const edition of [0,1,78.1,'78','constructor',9876543]){
  assert.throws(()=>apply(w,{...cmd,edition}))
  assert.equal(JSON.stringify(w),f)
 }
 const before=w.people.map(a=>JSON.stringify([a.agency?.v,a.agency?.memory,a.act]))
 apply(w,cmd);touchAlmanac(w)
 assert.equal(w.river.wind.pages.length,1)
 assert.equal(reportWind(w).readers,0)
 assert.equal(frame(w).river.wind.n,6)
 assert.match(frame(w).bulletin.body,/纸鸢|手|随风/)
 assert.deepEqual(before,w.people.map(a=>JSON.stringify([a.agency?.v,a.agency?.memory,a.act])))
 for(const r of d.recipients){
  const q=w.people[r.id-1].agency.offers.at(-1)
  assert.equal(q.id,78)
  assert.deepEqual(Object.keys(q),['id','source','t','wind'])
 }
 assert.ok(!previewOmen(w,cmd).recipients?.some(x=>d.recipients.some(y=>x.id===y.id)))
})
test('同一份办法，寄到芦苇有人拒绝也有人再写。完整时刻与独立实况逐人核对',opts,async()=>{
 const w=morning(),json=JSON.stringify(w)
 const result=future(w,{...cmd,hours:24})
 assert.equal(JSON.stringify(w),json)
 assert.deepEqual([result.wind.accepted,result.wind.declined,result.wind.learned,result.wind.rewrites],[3,3,2,1])
 assert.equal(result.wind.changed[0].v,89)
 assert.equal(result.wind.changed[0].name,'阿木')
 const bamboo=result.cases.find(a=>a.name==='阿竹')
 const reply=result.wind.rows.find(u=>u.name==='阿竹')
 assert.equal(reply.decision.t,196)
 assert.equal(reply.craft.quality,94)
 assert.equal(bamboo.without.journey[12][1],'采石')
 assert.equal(bamboo.with.journey[12][1],'收割')
 assert.deepEqual([result.without.stock,result.with.stock],[33,32])
 for(const cast of [true,false]){
  const packets=[],g={w:morning(),paused:true,id:1,fid:41,prediction:{world:1,fid:41,request:5,result},
   status:()=>({}),send:x=>packets.push(x),command:c=>{apply(g.w,c);touchAlmanac(g.w)}}
  await followOmen(g,{request:5,id:9,cast})
  for(let i=1;i<=24;i++){
   if(i===3){
    g.w=prepareRoster(structuredClone(g.w))
    g.followingOmen.care.rebind(g.w)
   }
   advance(g.w,1)
   witnessOmen(g)
  }
  const real=packets.at(-1).omenOutcome
  assert.deepEqual(real.wind,cast?result.wind:undefined)
  assert.equal(real.observed.length,6)
  assert.equal(real.observed[0].id,9)
  for(const x of real.observed){
   const sample=result.cases.find(c=>c.id===x.id)
   assert.deepEqual(x.view.journey,cast?sample.with.journey:sample.without.journey)
  }
  assert.equal(real.summary.stock,cast?32:33)
 }
})
test('已有同一稿的人主动传信不算神迹转传。苍松的两封另一手信均可追到发件者',opts,()=>{
 const w=morning()
 apply(w,{...cmd,p:31350})
 const author=w.people[35]
 const idle=w.people.find(a=>a.kind==='human'&&!a.dead&&a.id!==36&&!a.agency?.offers?.some(q=>q.id===78)&&(a.agency?.offers?.length||0)<3)
 const copy=structuredClone(w)
 assert.ok(offer(copy,copy.people[idle.id-1],78,'传信',author))
 assert.equal(reportWind(copy).passed,0)
 advance(w,24)
 const r=reportWind(w)
 assert.deepEqual([r.learned,r.readers,r.passed],[3,4,2])
 for(const x of r.rows.filter(q=>q.parent!=null)){
  assert.ok(r.rows[x.parent].tried<=x.t)
  assert.ok(['传信','家传'].includes(x.source))
 }
})
test('对抗只准从守护地取书，神力一次计费，回音不列姓名，换了收信人要重新确认',opts,()=>{
 const w=morning()
 w.river.play='league'
 w.river.guard=1
 assert.ok(windSources(w).every(x=>x.clan===1&&!x.reader&&!x.idea))
 const mark=previewOmen(w,cmd)
 assert.equal(mark.recipients,undefined)
 const power=w.river.gods[1].power
 const {quote,identity}=trialWish(w,cmd,apply)
 assert.ok(quote.amount>0&&!quote.upkeep)
 assert.ok(!w.river.wind)
 const alt=structuredClone(w)
 alt.people[12].life++
 assert.throws(()=>commitWish(alt,cmd,apply,identity),/重新预览/)
 const now=commitWish(w,cmd,apply,identity)
 assert.equal(now.river.gods[1].power,Math.round((power-quote.amount)*100)/100)
 assert.equal(reportWind(now).rows,undefined)
 assert.ok(!windDesk(now,cmd).pages[0].from)
 assert.throws(()=>future(now,{...cmd,hours:24}),/沙盒/)
})
test('游戏工作线程能演算送信，等待明确选择，不自动扣费或修改存档',opts,async()=>{
 const packets=[]
 const g=Object.assign(Object.create(Game.prototype),{w:morning(),paused:true,busy:false,id:91,fid:1,methods:[],speed:1,budget:initialBudget(),
  db:()=>assert.fail('no storage'),cfg:{},send:x=>packets.push(x)})
 await g.command({...cmd,op:'windDesk',request:5,chooseTown:true,world:91})
 const m=packets.at(-1).windDesk
 assert.equal(m.p,34938)
 assert.equal(m.book.v,78)
 await g.command({...cmd,op:'omenFuture',request:6,hours:4,world:91,fid:1})
 if(g.studyRunner)await new Promise(resolve=>g.studyRunner.worker.once('exit',resolve))
 const r=packets.at(-1).omenFuture
 assert.ok(r.result,r.error)
 assert.equal(r.result.wind.learned,2)
 const bamboo=r.result.wind.rows.find(v=>v.name==='阿竹')
 assert.equal(bamboo.tried,187)
 assert.equal(bamboo.craft.what,'摇下果')
 assert.equal(bamboo.decision,undefined)
 assert.equal(g.fid,1)
 assert.equal(g.w.river.wind,undefined)
})

test('跟看第三天。新稿和手中那一版当场比，计入没差别的做法，期限过后不再累加',opts,async()=>{
 const w=morning(),packets=[]
 apply(w,cmd)
 advance(w,24)
 const g=Object.assign(Object.create(Game.prototype),{w,paused:true,id:51,fid:46,methods:[],speed:2,budget:initialBudget(),cfg:{},send:x=>packets.push(x)})
 const go={op:'watchLetter',world:51,no:1,fid:46}
 await assert.rejects(g.command({...go,fid:45}),/信件/)
 await assert.rejects(g.command({...go,no:2}),/信件/)
 w.river.play='league'
 await assert.rejects(g.command(go),/信件/)
 w.river.play='sandbox'
 await g.command(go)
 assert.equal(packets.at(-1).letterStart.end,256)
 assert.equal(g.speed,3)
 assert.equal(g.status().rainEnd,undefined)
 assert.equal(g.status().letterEnd,256)
 g.endRainWatch()
 assert.equal(g.speed,2)
 assert.equal(g.stopAt,0)
 advance(w,48)
 const p=reportWind(w),v=p.changed[0]
 assert.equal(p.closed,true)
 assert.equal(v.v,89)
 assert.equal(v.note.what,'连秆打')
 assert.deepEqual([v.work.n,v.work.diff,v.work.up,v.work.down,v.plan.n,v.plan.diff],[7,1,1,0,22,0])
 const f=v.work.first
 assert.deepEqual([f.name,f.t,f.compare,f.before,f.initial,f.oldQty,f.after,f.actual,f.qty],
  ['阿棠',229,78,'齐腰割',76,2,'连秆打',86,2])
 assert.ok(!JSON.stringify(p).includes('code'))
  const manuscript=collectiveView(w,89).selected
 assert.equal(manuscript.parent,78)
 assert.equal(manuscript.first.from,86)
 assert.equal(manuscript.reading.inherited,true)
 assert.match(manuscript.reading.example.text,/阿棠.*齐腰割.*76%.*连秆打.*86%.*都是 2 份/)
 assert.match(manuscript.reading.changes.join(''),/7 次.*1 次.*22 次.*一样/)
 assert.equal(manuscript.canSend,windSources(w).some(b=>b.v===89))
 assert.doesNotMatch(JSON.stringify(manuscript.reading.notes),/wood|food|water|stone|hp|bag|peer|target|home/)
 w.river.play='league'
 const publicCopy=collectiveView(w,89).selected
 assert.equal(publicCopy.reading.example,undefined)
 assert.equal(publicCopy.canSend,false)
 w.river.play='sandbox'
 const snapshot=structuredClone(v)
 advance(w,14)
 assert.deepEqual(reportWind(w).changed[0],snapshot)
 g.paused=true
 await assert.rejects(g.command(go),/信件/)
})
