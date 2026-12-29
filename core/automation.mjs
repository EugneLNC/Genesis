// All player-created worlds share one ledger. A study fixture can remain offline.
import {contest,revealed} from './divinity.mjs'
import {balance} from './ai.mjs'
import {impact,reviewView,stillRelevant} from './review.mjs'
// Preserve service and billing feedback. A free-form error supplied by the
// model or the running program may quote the resident's private input.
export function privateNotice(message){
 if(/^DeepSeek 返回 \d{3}，请检查模型或余额$/.test(message)||
    /^可用预算不足 · 预计占用 ¥[\d.]+$/.test(message)||
    ['自动调用已到计划上限','未读取到 DeepSeek 配置，可使用本地规则','连接 DeepSeek 失败，请检查网络。未自动重试。',
     'DeepSeek 连接中断或响应为空，用量待核。没有自动重试。','模型响应超时，输入保留，未自动重试。','策略对照超时'].includes(message))return message
 return '个人思考未完成'
}
export function automaticState(game){
 const b=game.budget,w=game.w,bal=balance(b)
 const entry=b.entries.findLast(e=>e.world===game.id)
 const ready=!w.offline&&game.cfg.key&&bal.calls<b.cap&&bal.auto>0
 const thinking=game.thinking
 const visible=!thinking?.id||(!thinking.world||thinking.world===game.id)&&revealed(w,thinking.id,thinking.life)
 const trigger=entry?.trigger
 const hidden=trigger?.id&&!revealed(w,trigger.id,trigger.life)
 const block=game.lastBlockBy
 const problem=game.lastBlock&&block&&(block.world!==game.id||!revealed(w,block.id,block.life))?privateNotice(game.lastBlock):game.lastBlock
 // A provider error can itself contain the private proposal or an instruction.
 const status=hidden&&entry.result&&entry.result!=='已返回'?privateNotice(entry.result):entry?.result||entry?.status
 const reason=game.busy?(thinking&&visible?'#'+thinking.id+' 正在思考 · '+thinking.reason:'正在生成'):w.offline?'本地观察已开启':!game.cfg.key?'未配置模型':!b.total?'未设置预算':
  bal.calls>=b.cap?'自动次数已用尽':bal.auto<=0?'自动可用额度不足':
  game.paused?'世界暂停':problem||(w.river?.agency?'等待居民发起共研':'等待重大事件')
 return {enabled:!w.offline,ready:!!ready,reason,pending:w.river?.agency?.queue.length??w.requests.length,thinking:visible&&thinking?.id||0,
  last:entry?{name:hidden?'个人思考':entry.label,amount:entry.amount,auto:entry.auto,status,trigger:hidden?{at:trigger.at}:trigger}:null}
}
export function concern(a,cause){
 if(!a)return false
 if(a.dead)return a.cause===cause
 if(cause==='饥饿')return a.food<30
 if(cause==='口渴')return a.water<30
 if(cause==='生命垂危')return a.hp<65
 if(cause==='渡口断供')return !!a.crossingLost?.major
 if(cause==='亲属断粮')return a.food<35&&!a.bag
 if(cause==='搬运困难')return a.bag>=2&&!a.gear
 if(cause==='交接失约'||cause==='取用受阻'||cause==='策略失效'||cause==='试行受挫')return true
 if(cause==='部落冲突')return !!a.duty||a.hp<85
 if(cause==='技术瓶颈')return a.hand?.fail>=2
 return a.hp<65||a.food<30||a.water<30
}
export function nextReview(w,lastTribe=0,filter,local=false){
 // IDs are stable even after death. Only older, non-contiguous records
 // need a search. Keep tie order from the incident ledger.
 const people=w.people
 let best,priority=-Infinity
 const consider=(a,r)=>{
  if(!local&&(r.localOnly||r.observingUntil>w.t))return
  if(!a||filter&&!filter(a,r)||a.guide||a.project||(r.method!=null&&r.method!==a.method)||a.life!==r.life||w.t-r.t<2)return
  if(a.idea&&(!w.epoch||!a.idea.reason||a.idea.reason===r.cause))return
  if(w.epoch){
   // Old age is a demographic event, not a mistake an elder can undo.
   if(w.river&&a.dead&&r.cause==='衰老')return
   if(!stillRelevant(w,a,r)||!a.dead&&(a.reviewAfter>w.t||a.evidence?.source==='AI'&&r.cause!=='策略失效'))return
  }else if(!concern(a,r.cause))return
  const severity=Math.max(r.impact||0,impact(a,r))
  const score=severity*100+Math.min(72,w.t-r.t)+(a.tribe&&a.tribe!==lastTribe?12:0)
  if(score>priority){priority=score;best={op:'improve',id:a.id,life:a.life,reason:r.cause,tribe:a.tribe,queuedAt:r.t,incidentKey:r.key}}
 }
 for(const r of w.requests){const a=people[r.id-1];consider(a?.id===r.id?a:people.find(b=>b.id===r.id),r)}
 if(!w.epoch&&w.t%12===0)for(const a of w.people){
  if(a.kind!=='human'||a.dead||a.guide||w.t-(a.lastStudy??-Infinity)<168)continue
  const cause=a.duty&&a.weapon?'部落冲突':a.hand?.fail>=2?'技术瓶颈':null
  if(cause)consider(a,{cause,t:w.t-8,life:a.life})
 }
 return best
}
export function expenses(game){
 return game.budget.entries.filter(e=>e.world===game.id).slice(-20).reverse()
  .map(({time,trigger,auto,label,amount,result,status,input,output})=>({time,trigger,auto,label,amount,result,status,tokens:(input||0)+(output||0)}))
}
export function reviewList(game,person,life){
 const restricted=contest(game.w)
 return game.methods.filter(v=>v.world===game.id&&(!person||v.person===person)&&(!life||v.life===life)&&
  (!restricted||v.life&&revealed(game.w,v.person,v.life)))
  .slice(person?0:-16).reverse().map(v=>reviewView(game,v))
}
