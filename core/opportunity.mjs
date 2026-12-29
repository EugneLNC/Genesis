// Only settled decisions are saved. Census and proposed actions last for
// one tick and must never enter a snapshot or change a resident's knowledge.
import {activeResidents} from './roster.mjs'
import {investigate} from './restraint.mjs'

const shifts=new WeakMap(), offers=new WeakMap()
export function beginShift(w,count){
 shifts.set(w,{t:w.t,pace:Math.max(1,Math.min(24,Math.ceil(count/100)))})
}

// A scheduled turn stays due through sleep, a journey, urgent meals and
// orders. Check it at the next ordinary decision, never wake or redirect a
// resident for a test. Count turns from real calls, not successful actions.
export function turnDue(w,a){
 const p=a.policy,s=p.opportunity
 if(!s||s.life!==a.life||s.lastOffer==null)return true
 const shift=shifts.get(w)
 const pace=shift?.t===w.t?shift.pace:Math.max(1,Math.min(24,Math.ceil(activeResidents(w).length/100)))
 // Give a new idea two staggered slots in its first twelve hours, even in
 // a city. Use the installation time in both fixed and living comparisons.
 const interval=w.t-p.since<=12?Math.min(6,pace):pace
 return Math.floor((w.t-a.id)/interval)>Math.floor((s.lastOffer-a.id)/interval)
}

export function offerTurn(w,a){
 const offer={t:w.t,policy:a.policy,version:a.method}
 offers.set(a,offer)
 return offer
}

const labels={skipped:'未轮到',missed:'错过机会',delegated:'主动放手',overruled:'先做别的事',
 failed:'执行未成',used:'实际试用',withdrawn:'已撤回'}
function counts(a){
 return {life:a.life,hours:0,skipped:0,missed:0,offered:0,delegated:0,overruled:0,failed:0,used:0,withdrawn:0,status:'待试用'}
}
export function beginObservation(a,run){
 if(run.source==='AI'||run.source==='同伴')run.opportunity=counts(a)
}

function count(s,t,outcome){
 // hours = skipped + missed + offered
 // offered = delegated + overruled + failed + used
 s.hours++
 s[outcome]++
 if(outcome!=='skipped'&&outcome!=='missed'){
  s.offered++
  s.firstOffer??=t
  s.lastOffer=t
  if(outcome==='used')s.firstUse??=t
 }
 s.last=outcome
 s.status=labels[s.used?'used':s.failed?'failed':s.overruled?'overruled':s.delegated?'delegated':s.missed?'missed':'skipped']
}
function withdraw(s){
 s.withdrawn=1
 s.status=labels.withdrawn
}
function publish(w,a,version,s){
 const entry=!w.fixedRoutines&&w.reviewRuns?.[version]
 if(entry&&entry.life===a.life&&entry.person===a.id)entry.opportunity={...s}
}

export function settleTurn(w,a,z,begin){
 const turn=offers.get(a)
 if(turn)offers.delete(a)
 const offer=turn?.t===w.t?turn:null
 // An exception can restore a fallback before settlement. Charge the
 // attempt to the program that actually ran and leave the fallback alone.
 const policy=offer?.policy||a.policy,version=offer?.version??a.method
 if(!offer&&(!policy||policy.off))return
 const total=policy.opportunity?.life===a.life?policy.opportunity:(policy.opportunity=counts(a))
 if(w.river?.schema>=60&&offer&&begin)investigate(w,a,offer,begin,z)
 const run=a.evidence
 const trial=run?.version===version&&run.life===a.life&&run.opportunity
 // z.before is captured at the start of execution. A queue, invalid step
 // or failed hand-off can subsequently clear policyChoice. A feasible plan
 // replaced earlier by a duty or emergency never reached that point.
 const outcome=!offer?(turnDue(w,a)?'missed':'skipped'):offer.delegated?'delegated':
  z.policyChoice&&a.policy===policy?'used':offer.available&&!z.before?'overruled':'failed'
 count(total,w.t,outcome)
 if(trial)count(trial,w.t,outcome)
 if(policy.off){
  withdraw(total)
  if(trial)withdraw(trial)
 }
 if(w.river?.schema>=83&&outcome==='used'){
  total.lastUse=w.t
  if(trial)trial.lastUse=w.t
 }
 publish(w,a,version,total)
}

// The assessment itself can revoke a policy, so finish the receipt after
// the existing twelve-hour verdict and before it enters the review ledger.
export function closeObservation(w,a,policy,result,event){
 const s=result.opportunity
 if(policy?.off||result.why==='同伴撤回说法'){
  withdraw(s)
  if(policy?.opportunity){
   withdraw(policy.opportunity)
   publish(w,a,result.version,policy.opportunity)
  }
  event.detail.opportunity={...s}
 }
 event.msg=event.msg.replace(/，尚未触发$/,'')+' · '+s.status+'，判断 '+s.offered+' 次，落实 '+s.used+' 次'
}
