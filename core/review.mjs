import {auditContext,publicAudit} from './experimenter.mjs'
import {clearSlot} from './roster.mjs'
// Observed incidents live in a world, not in the cross-world method library.
// Only observations made by the resident are sent back to the model.
const indexes=new WeakMap()
const key=(id,life,cause)=>id+'|'+life+'|'+cause
const ticket=(id,life,cause,accident)=>key(id,life,cause)+(accident?'|'+accident:'')
const identity=r=>r.key??key(r.id,r.life,r.cause)+'|'+r.t
const resource=cause=>['饥饿','口渴','寻找补给'].includes(cause)
// Requests are append-only within a tick. Changes to the queue itself replace
// the array. Numeric keys index individual health updates without scanning all
// reports for every sick resident, even during a famine.
function tickets(queue){
 let index=indexes.get(queue)
 if(!index){
  index=new Map()
  for(const r of queue){
   index.set(ticket(r.id,r.life,r.cause,r.accident),r)
   if(Number.isInteger(r.key)&&!index.has(r.key))index.set(r.key,r)
  }
  indexes.set(queue,index)
 }
 return index
}
function perspective(w,a,extra){
 const decision=a.intentAt?.t===w.t&&a.intentAt.life===a.life?a.intentAt:null
 const memory=decision?.known
 const names={store:'粮仓',house:'房舍',water:'水源',bean:'豆子',tree:'树木',rock:'石料',farm:'农田'}
 const place=memory&&(names[memory.building]||names[memory.k]||'目标')
 const known=memory?[memory.source?'听 #'+memory.source+' 转述':'亲眼看见',place+' ('+(memory.p%256)+', '+Math.floor(memory.p/256)+')',
  Number.isInteger(memory.t)&&'第 '+memory.t+' 时的记录',Number.isFinite(memory.stock)&&'当时库存 '+memory.stock].filter(Boolean).join(' · '):undefined
 const beneficiary=extra.peer||decision?.protect||a.exchange?.peer
 return {goal:decision?.goal||a.mind?.goal||decision?.reason||decision?.act||a.act,
  known,protect:beneficiary?'#'+beneficiary:undefined,organization:{tribe:decision?.tribe??a.tribe??0,nation:decision?.nation||0,delivered:0}}
}
export function impact(a,r){
 const deficit=resource(r.cause)?Math.max(0,30-Math.min(a.food,a.water)):0
 return (a.dead?200:0)+Math.min(80,(r.hurt||0)*2)+Math.min(48,(r.low||0)+(r.dry||0))
  +Math.round(deficit)+Math.max(0,65-a.hp)+(r.penalty||0)
}

// One record per uninterrupted personal difficulty. No population-wide FIFO
// cutoff: a later, severe injury must not disappear behind many small delays.
export function personalEpoch(w){return w.river?.schema>=39?w.gen-(w.river.rivalChanges||0):w.gen}
export function validThought(w,idea){
 return idea.playerEpoch!=null?idea.playerEpoch===personalEpoch(w):w.gen===idea.gen
}
export function incident(w,a,cause,extra={}){
 if(w.fixedRoutines||!['human','sprout'].includes(a.kind))return
 const queue=w.requests
 const index=tickets(queue)
 const k=ticket(a.id,a.life,cause,extra.accident)
 let r=index.get(k)
 if(r&&extra.accident)return r
 if(!r||r.method&&r.method!==a.method||r.until!=null&&r.until<w.t-1){
  w.reviewSeq=(w.reviewSeq||0)+1
  r={key:w.reviewSeq,id:a.id,life:a.life,t:w.t,cause,method:a.method,action:a.act,...perspective(w,a,extra),
   hours:0,low:0,dry:0,hurt:0,startedFood:Math.floor(a.food),startedWater:Math.floor(a.water)}
  if(extra.accident)r.accident=extra.accident
  queue.push(r);index.set(k,r);index.set(r.key,r)
 }
 if(r.until!==w.t){
  r.hours=(r.hours||0)+1
  r.low=(r.low||0)+Number(a.food<22)
  r.dry=(r.dry||0)+Number(a.water<22)
  r.hurt=(r.hurt||0)+(extra.hurt||0)
  if(r.organization?.tribe&&r.organization.tribe===a.intentAt?.tribe&&a.intentAt.t===w.t&&
   w.build[a.intentAt.target]?.clan===r.organization.tribe)r.organization.delivered+=a.recent?.at(-1)?.[6]||0
 }
 r.until=w.t
 if(extra.detail)r.detail=extra.detail
 if(extra.penalty)r.penalty=extra.penalty
 if(extra.seq)r.seq=extra.seq
 if(extra.version)r.failedVersion=extra.version
 if(extra.localOnly&&w.river?.schema>=55)r.localOnly=true
 if(extra.keep||a.dead)r.keep=true
 r.impact=impact(a,r)
 if(w.river?.schema>=38&&!a.dead)a.lastSetback={life:a.life,t:w.t,cause,action:a.act,hours:r.hours}
 return r
}

// Preserve attacks on the victim, even if the attacker's turn precedes or
// follows theirs. Do not infer violence from a stale cause or an enemy list.
export function hit(w,a,by,amount,kind){
 if(!(w.epoch>=2)||w.fixedRoutines||!['human','sprout'].includes(a.kind)||a.hp<=0||!(amount>0))return
 const blows=a.blows??=[]
 blows.push({t:w.t,attacker:by.id,life:by.life,name:by.name,kind,damage:Math.min(a.hp,amount)})
 if(blows.length>8)blows.shift()
}

function damageDetail(r){
 const health='生命 '+Math.round(r.hpBefore)+' → '+Math.round(r.hpAfter)+'，累计损失 '+Math.round(r.hurt)
 if(!r.attacks?.length)return health+'。尚无直接遭袭证据'
 return health+'。'+r.attacks.map(e=>'第 '+e.t+' 时遭 '+e.name+' #'+e.attacker+' '+e.kind+'，受伤 '+Math.round(e.damage)).join('，')
}

export function healthIncident(w,a){
 if(w.fixedRoutines||!['human','sprout'].includes(a.kind))return
 const last=a.vital
 const before=last?.life===a.life&&last.t===w.t-1?last.hp:a.intentAt?.hp??a.hp
 const hurt=Math.max(0,before-Math.max(0,a.hp))
 if(hurt&&w.river?.schema>=37&&a.policy&&!a.policy.off)a.exploring={life:a.life,hurtAt:w.t}
 const attacks=a.blows?.filter(e=>e.t===w.t)||[]
 if(a.blows?.at(-1)?.t<w.t-1)clearSlot(a,'blows')
 const current=a.vital={t:w.t,hp:Math.max(0,a.hp),life:a.life}
 if(a.hp>=65||a.hp<=0)return
 const first=!last||last.hp>=65||last.life!==a.life
 // One warning per continuous, recovering injury. Only fresh damage or a
 // witnessed attack can reopen a settled warning while HP stays low.
 if(first&&!attacks.length&&!hurt&&w.requests.some(r=>r.id===a.id&&r.life===a.life&&r.cause==='寻找补给'))return
 const pending=last?.pending&&(Number.isInteger(last.pending)?
  tickets(w.requests).get(last.pending)?.method===a.method&&tickets(w.requests).has(last.pending):
  w.requests.some(r=>r.key===last.pending&&r.method===a.method))
 if(!first&&!attacks.length&&!hurt&&!pending)return
 if(!attacks.length&&(a.food<22||a.water<22))return
 const r=incident(w,a,'生命垂危',{hurt})
 current.pending=r.key
 r.hpBefore??=before
 r.hpAfter=current.hp
 if(attacks.length||!r.attacks&&a.blows?.length)r.attacks=(r.attacks||[]).concat(r.attacks?attacks:a.blows).slice(-8)
 if(attacks.length||hurt)r.changedAt=w.t
 r.detail=damageDetail(r)
}

export function summarizeIncident(a,r){
 if(!r)return
 const {t,until=t,cause,hours=1,action=a.act,low=0,dry=0,hurt=0,seq}=r
 return {key:identity(r),...(r.accident?{accident:r.accident}:{}),t,until,cause,hours,action,low,dry,hurt,seq,impact:r.impact??impact(a,r),
  hpBefore:r.hpBefore,hpAfter:r.hpAfter,attacks:r.attacks?.map(e=>({...e})),
  goal:r.goal||action,known:r.known,protect:r.protect,organization:r.organization&&{...r.organization},
  version:r.failedVersion||r.method||a.method,
  detail:r.detail||[action+'时遇到'+cause,low&&'低饱食 '+low+' 小时',dry&&'缺水 '+dry+' 小时',hurt&&'损失 '+hurt+' 生命'].filter(Boolean).join('，')}
}

export function stillRelevant(w,a,r){
 if(!a||a.life!==r.life||r.method!=null&&r.method!==a.method||w.t-(r.until??r.t)>=144)return false
 if(a.dead)return a.cause===r.cause
 if(r.cause==='生命垂危')return a.hp<65
 if(r.keep)return true
 if(r.cause==='搬运困难')return a.bag>=2&&!a.gear
 if(r.cause==='饥饿')return a.food<30
 if(r.cause==='口渴')return a.water<30
 return a.hp<65||a.water<30||a.food<30
}

// Only settle the episode actually dispatched. A different incident that arose
// during inference remains eligible, including on a newly installed version.
export function settleIncident(w,a,record){
 const selected=record.failure?.key
 if(selected==null)return
 w.requests=w.requests.filter(r=>{
  if(a.id!==r.id||a.life!==r.life)return true
  if(identity(r)===selected&&!(r.changedAt>record.at))return false
  if(r.method===record.previousVersion&&r.method!==a.method){
   r.failedVersion??=r.method
   r.method=a.method
  }
  return true
 })
}

export function resetReviewBranch(w){
 delete w.reviewRuns
 for(const a of w.people){
  clearSlot(a,'idea')
  clearSlot(a,'reviewing')
 }
 if(w.epoch>=2)for(const r of w.requests){
  if(r.cause==='寻找补给'&&w.people[r.id-1]?.hp<65)r.cause='生命垂危'
 }
}

export function registerReview(w,a,version,evaluator){
 const runs=w.reviewRuns??={}
 runs[version]={person:a.id,life:a.life}
 if(w.river?.schema>=31&&evaluator&&evaluator.person===a.id&&evaluator.life===a.life)
  runs[version].evaluator={...evaluator,version}
}
export function runOf(w,a,version){
 const run=w.reviewRuns?.[version]
 if(!w.fixedRoutines&&run?.person===a.id&&run.life===a.life)return run
}

export function rollback(w,a,version,why,seq){
 const run=runOf(w,a,version)
 if(!run||run.rollback)return
 run.rollback=why
 run.rolledAt=w.t
 if(a.reviewing?.version===version)clearSlot(a,'reviewing')
 if(!a.dead&&a.hp>0)incident(w,a,'策略失效',{version,detail:why,penalty:65,keep:true,seq})
}

// Keep the failed program separate from the baseline that is running again
// after rollback. Only this person's own version in the same world/life qualifies.
import {selectLesson,evidence} from './rehearsal.mjs'
export function reviewOrigin(game,a,c,reason){
 const w=game.w
 const own=m=>m.world===game.id&&m.person===a.id&&m.life===a.life
 const parent=game.methods.findLast(own)
 const event=w.requests.find(r=>r.id===a.id&&r.life===a.life&&
  (c.incidentKey!=null?identity(r)===c.incidentKey:r.cause===reason&&(c.queuedAt==null||r.t===c.queuedAt)))
 const failure=summarizeIncident(a,event)
 const rollbackRun=parent&&runOf(w,a,parent.v)
 const failedVersion=event?.failedVersion||(rollbackRun?.rollback?parent.v:failure?.version)
 const failed=failedVersion&&game.methods.findLast(m=>m.v===failedVersion&&own(m))
 const failedRun=failed&&runOf(w,a,failedVersion)
 const reflective=w.river?.schema>=31
 const audit=reflective&&(failedRun?.evaluator||runOf(w,a,a.method)?.evaluator)
 const rejected=reflective&&parent?.rejected&&parent.reason===reason&&parent.code?parent:undefined
 const programError=w.river?.schema>=47&&parent?.rejected&&parent?.code&&!parent?.comparison&&parent!==rejected?
  {v:parent.v,reason:parent.rejected,draft:parent.code.slice(0,2400)}:undefined
 const previousVersion=a.policy?.off?'root':a.method
 const lesson=selectLesson(w,a,{failedVersion,previousVersion,ending:c.change?.at,pupil:c.change?.pupil,cause:event?.cause})
 const tested=w.river?.schema>=33&&(rejected||failed||game.methods.findLast(m=>own(m)&&m.v===previousVersion))
 const priorTests=tested&&evidence(tested.comparison)
 return {previousVersion,...(programError?{programError}:{}),...(lesson?{lesson}:{}),...(priorTests?{priorTests:{v:tested.v,...priorTests}}:{}),parentVersion:parent?.v,failure,failedVersion,
  ...(audit?{lastAudit:auditContext(audit)}:{}),
  ...(rejected?{rejectedDraft:{v:rejected.v,code:rejected.code,reason:rejected.rejected,trial:rejected.comparison?.assessment?.summary}}:{}),
  failedCode:failed?.code,failedResult:failedRun?.outcome,failedReason:failedRun?.rollback,
  previousResult:rollbackRun?.outcome,previousChange:rollbackRun?.firstChange}
}

// The complete programs are preserved separately. Produce a bounded line
// change for inspection without evaluating or rewriting the source.
export function sourceDiff(from,to){
 const old=String(from||'').split(/\r?\n/),next=String(to||'').split(/\r?\n/)
 let lo=0,end=0
 while(lo<old.length&&old[lo]===next[lo])lo++
 while(end<Math.min(old.length,next.length)-lo&&old.at(-end-1)===next.at(-end-1))end++
 return [...old.slice(lo,old.length-end).map(s=>'− '+s),...next.slice(lo,next.length-end).map(s=>'+ '+s)].join('\n')
}

import {statusOf} from './lifeline.mjs'
export function reviewView(game,v,full=false){
 const a=game.w.people[v.person-1]
 const same=a?.id===v.person&&a.life===v.life&&game.id===v.world
 const policy=same&&a.method===v.v?a.policy:null
 const run=game.id===v.world?game.w.reviewRuns?.[v.v]:null
 const next=game.methods.find(m=>m.world===v.world&&m.person===v.person&&m.life===v.life&&m.parentVersion===v.v)
 const status=statusOf(v,run,policy,same&&a.idea)
 const {world,t,actor,person,life,reason,name,auto,rejected,comparison,previousVersion,failedVersion,parentVersion,failure}=v
 const row={v:v.v,world,t,actor,person,life,reason,name,auto,...(v.local||v.selfWritten?{selfWritten:v.selfWritten||v.local?.from}:{}),status,assessment:comparison?.assessment?.status,
  previousVersion,failedVersion,parentVersion,nextVersion:next?.v,failure,rollback:run?.rollback,rolledAt:run?.rolledAt,
  change:v.change||v.summary,firstChange:run?.firstChange,outcome:run?.outcome,activated:run?.activated}
 if(rejected)row.rejected=rejected
 if(run?.evaluator)row.evaluator=publicAudit(run.evaluator)
 if(run?.opportunity)row.opportunity=run.opportunity
 if(run?.returned)row.returned=run.returned
 return full?{...v,...row,diff:sourceDiff(v.previous,v.code)}:row
}
