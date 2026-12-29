import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {prepareRoster} from '../core/roster.mjs'
import {step} from '../core/sim.mjs'
import {startAgency,mindOf,note,meetings,publicStudy} from '../core/agency-circles.mjs'
import {collectiveView} from '../core/agency-view.mjs'
import {aimsView,reflection,settleAim,observeJob,observeTask,promise,tellTrials} from '../core/pursuit.mjs'
import {createHash} from 'node:crypto'
const hash=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex')
const program=(extra='')=>({title:'接口探针',idea:'只检查时钟和观察边界。',learn:'u=>null',
 code:'x=>{if(x.work)return {pick:0};'+extra+'return {pick:0}}'})
function village(source=program(),protocol=4){
 const w=openWorld({offline:true,play:'sandbox',seed:913,landscape:'delta'})
 const s=startAgency(w,source,{protocol}),a=w.people.find(a=>a.kind==='human'),h=mindOf(w,a)
 const plan=(check,goal,hours=3)=>promise(w,a,h,s.books[1],{action:'探索'},'探索',{check,goal,hours,idea:'一条自定的打算'})
 return {w,a,h,s,plan}
}

test('the guest owns the clock and objective, cannot inject results and cannot shift a running deadline',()=>{
 const {w,a,h,plan}=village()
 assert.ok(!plan('food',1000))
 assert.ok(!plan('unknown',1))
 assert.ok(!plan('constructor',1))
 assert.ok(!plan('walk',-2))
 assert.ok(!plan('goal',1))
 assert.ok(!plan('bag',1,.25))
 assert.ok(!h.aim)
 const pre={food:a.food,hp:a.hp,bag:a.bag}
 const r=plan('bag',2)
 assert.equal(r.hours,3)
 assert.ok(!plan('quality',1,12))
 assert.deepEqual({food:a.food,hp:a.hp,bag:a.bag},pre)
 for(let i=0;i<2;i++){
  settleAim(w,a,h)
  assert.ok(h.aim)
  assert.equal(reflection(h).trials.length,0)
  w.t++
 }
 a.bag=1
 settleAim(w,a,h)
 assert.equal(h.aim,undefined)
 assert.deepEqual(reflection(h).trials,[{check:'bag',goal:2,hours:3,before:pre.bag,after:1,act:'探索',intent:'探索',ok:false}])
 const red=aimsView(w)
 assert.deepEqual([red.done,red.short,red.unknown,red.met],[1,1,0,0])
 assert.equal(red.list[0].t,0)
 assert.equal(red.list[0].end,2)
})

test('only settled contact, deposit and practice events count, absent work or death remains unknown',()=>{
 const {w,a,h,plan}=village()
 let t=0
 for(const [kind,expected]of [['tell',1],['give',1],['quality',65],['deposit',2],['quality',null],['walk',1],['food',null]]){
  w.t=t++
  plan(kind,1,1)
  if(kind==='tell'||kind==='give'){
   const z={a,action:kind==='tell'?'传信':'分食'}
   observeTask(z,2)
   z.agencyOk=true
   observeTask(z,2)
  }
  if(kind==='quality'&&expected){
   observeJob(a,50);observeJob(a,80)
  }
  if(kind==='deposit'){
   a.bag=1
   observeTask({a,action:'进食'},3)
   observeTask({a,action:'运粮入仓'},3)
  }
  if(kind==='walk')a.p++
  if(kind==='food')a.hp=0
  settleAim(w,a,h)
  assert.equal(h.trials.at(-1).after,expected)
 }
 assert.equal(h.trials.length,4)
 const b=aimsView(w)
 assert.deepEqual([b.started,b.done,b.met,b.short,b.unknown],[7,7,5,0,2])
 assert.equal(b.list[0].ended,true)
})

test('an invitation cannot contain a private goal until explicit opt-in, then only two anonymous receipts may be sent',()=>{
 const {w,a,h,s,plan}=village()
 for(let i=0;i<6;i++){
  w.t++;plan('food',89,1);settleAim(w,a,h)
 }
 const study={question:'试了什么',report:'到期再说',seek:true,acts:true}
 note(w,h,{study},1)
 assert.equal(h.study.trials,undefined)
 note(w,h,{study:{...study,trials:true,retell:false}},1)
 assert.equal(h.study.trials.length,2)
 const other=w.people.find(b=>b!==a&&b.kind==='human')
 const j=mindOf(w,other)
 other.p=a.p
 note(w,j,{study},1)
 meetings(w,[{a},{a:other}],()=>[a,other])
 const report=publicStudy(w,s.queue[0])
 const records=report.notes.flatMap(n=>n.trials||[])
 assert.equal(records.length,2)
 for(const row of records)assert.deepEqual(Object.keys(row).sort(),['act','after','before','check','goal','hours','intent','ok'])
 assert.ok(!s.records.some(r=>r.notes.some(n=>n.trials)))
 assert.equal(tellTrials(w,h),undefined)
 assert.equal(s.aims.shared,2)
 w.river.play='league'
 assert.equal(collectiveView(w).aims,undefined)
})

test('selective shadow decisions from the last four receipts cannot change an actor twice or alter replay',()=>{
 const probe=program('return {pick:x.trials&&x.trials.length&&x.choices.length>1?1:0,next:1,plan:{goal:1,hours:1,idea:"记录",check:"walk"}};')
 const {w,s}=village(probe)
 const twin=prepareRoster(structuredClone(w))
 for(let i=0;i<30;i++)for(const v of [w,twin]){v.pending=[];step(v)}
 assert.equal(hash(w),hash(twin))
 const b=aimsView(w)
 assert.ok(b.done>0)
 assert.ok(b.audits.changed>0)
 assert.ok(b.audits.count<=2*w.t)
 for(const row of b.audits.examples){
  assert.ok(row.previous.length>=1&&row.previous.length<=4)
  assert.equal(row.after,'等待')
  assert.equal(row.before,row.intent)
  assert.equal(row.t,row.result.end)
  assert.equal(row.active,row.result.id)
 }
 assert.equal(s.counts.errors,0)
 assert.ok(b.list.length<=25)
})

test('earlier protocols cannot execute or publish new unsolicited plans',()=>{
 const {w,s}=village(program('return {pick:0,next:1,plan:{goal:1,hours:1,idea:"没有启用",check:"food"}};'),3)
 for(let i=0;i<8;i++){w.pending=[];step(w)}
 assert.equal(s.aims,undefined)
 assert.equal(collectiveView(w).aims,undefined)
})
