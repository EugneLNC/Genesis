import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../core/sim.mjs'
import {openWorld} from '../core/rivers.mjs'
import {prepareRoster} from '../core/roster.mjs'
import {startAgency} from '../core/agency-circles.mjs'
import {aimsView} from '../core/pursuit.mjs'
import {chooseAgain,readDecision} from '../core/choice-study.mjs'
import {personSnapshot} from '../core/letter-study.mjs'
import {beginStudy,stopStudy} from '../core/branch-study.mjs'

function firstChange(){
 const w=openWorld({offline:true,play:'sandbox',seed:913,landscape:'delta'})
 const probe={title:'一次见闻',idea:'验证一小时的差异',learn:'u=>null',
  code:'x=>x.work?{pick:0}:{pick:x.trials?.length&&x.choices.length>1?1:0,next:1,plan:{goal:1,hours:1,idea:"走一步",check:"walk"}}'}
 startAgency(w,probe,{protocol:4})
 for(let t=1;t<10;t++){
  const old=structuredClone(w)
  w.pending=[];step(w)
  const sample=aimsView(w)?.audits?.examples[0]
  if(sample)return {old,w,e:readDecision(w,sample.id)}
 }
 throw Error('找不到样本')
}

test('take exactly one receipt list off the table, then restore access to both sides',()=>{
 const {old,w,e}=firstChange(),pre=structuredClone(old)
 const result=chooseAgain(old,e),{who,goals,origin,track,films,decisions}=result
 assert.deepEqual(old,pre)
 assert.deepEqual(decisions.map(x=>x.action),[e.before,e.after])
 assert.equal(origin.t+1,e.t)
 assert.equal(origin.seen,e.previous.length)
 assert.equal(track.length,25)
 assert.equal(films.length,2)
 assert.deepEqual(films[0].edits[0],films[1].edits[0])
 assert.deepEqual(who.tracks[0][0],who.tracks[1][0])
 assert.deepEqual(track[0].stored[0],track[0].stored[1])
 assert.equal(track[0].total,0)
 assert.deepEqual(goals.map(x=>x?.t),[1,1])
 assert.equal(goals[1].after,e.result.after)
 assert.deepEqual(result,chooseAgain(pre,e))
 for(let i=1;i<=24;i++){
  assert.deepEqual(who.tracks[1][i],personSnapshot(w,who))
  if(i===24)break
  w.pending=[];step(w)
 }
 assert.ok(who.tracks[0].slice(2).some(x=>x[1]==='等待'))
})
test('the choice must be real, still reproducible and in a visible life',()=>{
 const {old,w,e}=firstChange()
 assert.throws(()=>readDecision(w,'1'))
 assert.throws(()=>readDecision(w,99999))
 assert.throws(()=>chooseAgain(w,e))
 assert.throws(()=>chooseAgain(old,{...e,life:e.life+1}))
 assert.throws(()=>chooseAgain(old,{...e,before:'虚构'}))
 assert.throws(()=>chooseAgain(old,{...e,previous:[]}))
 old.river.play=w.river.play='league'
 assert.throws(()=>readDecision(w,e.id))
 assert.throws(()=>chooseAgain(old,e))
})
test('server loads the receipt and previous hour by world; clients never select a new action',async()=>{
 const {old,w,e}=firstChange()
 const rows=[],finish=Promise.withResolvers()
 const g={w,id:17,fid:501,db:async(op,c)=>{
  if(op==='frameAt')return {fid:500+c.t-e.t}
  assert.equal(op,'at')
  return c.fid===500?w:old
 },send(packet){
  const a=packet.choiceStudy
  rows.push(a)
  if(a.error||a.result||a.stopped)finish.resolve(a)
 }}
 await beginStudy(g,{op:'choiceStudy',request:39,sample:e.id,t:e.t,hours:24,before:'错误'})
 assert.equal(rows[0].running,true)
 assert.equal(g.comparing,true)
 stopStudy(g,{request:39,target:'letterStudy'})
 const msg=await finish.promise
 assert.equal(msg.error,undefined)
 assert.ok(msg.result)
 assert.equal(msg.result.decisions[0].action,e.before)
 assert.equal(g.comparing,false)
 assert.equal(g.studyRunner,null)
 assert.equal(g.prediction,undefined)
 assert.equal(g.fid,501)
})
