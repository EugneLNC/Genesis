import {bite} from './bread-trail.mjs'
import {applied,resultOf} from './field-notes.mjs'
// Public distribution at ONE granary. A change in the queue can never create
// food, reserve a second visit, or take a slot from a non-ration transaction.
import {run,log} from './rules.mjs'
import {register} from './inquiry.mjs'
import {hash,dist} from './web/land.js'
import {relation,bond,pantry} from './social.mjs'
import {markMeal} from './relief.mjs'
import {changeStock} from './stockbook.mjs'
const keys=['empty','hungry','hurt','wait','late','crowd','plenty']
const names=['已经断粮','饱食不足 18','明显虚弱','已等 8 小时','已等 20 小时','排队超过 12 人','有余粮']
const rows=Array.from({length:128},(_,i)=>Object.fromEntries(keys.map((k,j)=>[k,!!(i&(1<<j))])))
const idx=(food,hp,wait,crowd,stock)=>Number(food<=0)+2*Number(food<18)+4*Number(hp<50)+8*Number(wait>=8)+16*Number(wait>=20)+32*Number(crowd>12)+64*Number(stock>=12)
const fallback={id:0,code:'x => [0, false]',name:'按到场顺序',table:rows.map(()=>[0,false])}
const election={code:'x => [x.empty ? 2 : x.hungry ? 1 : 0, false]',name:'先让断粮的人领',table:rows.map(x=>[x.empty?2:x.hungry?1:0,false])}
const relay={code:'x => [x.empty ? 2 : x.hungry ? 1 : 0, x.plenty && !x.hurt]',name:'帮身边的人捎一份',table:rows.map(x=>[x.empty?2:x.hungry?1:0,x.plenty&&!x.hurt])}
const resident=(w,id)=>w.people[id-1]
const eligible=e=>e.action==='取粮'&&!e.mission
const enrolled=(w,s)=>w.river.versions[s.distribution?.v]||fallback
const stat=()=>({hours:0,queue:0,hungry:0,empty:0,served:0,shared:0,refused:0,reordered:0,longest:0})
export function compileLine(code){
 if(typeof code!=='string'||code.length>2400)throw Error('请简化配粮程序')
 const out=run('xs=>xs.map(x=>('+code+'\n)(x))',rows)
 if(!Array.isArray(out)||out.length!==rows.length||out.some(x=>!Array.isArray(x)||x.length!==2||!Number.isFinite(x[0])||Math.abs(x[0])>100||typeof x[1]!=='boolean'))
  throw Error('每种情况都要给出 [顺序分, 是否愿代领]，分数必须在 -100 到 100 之间')
 return out
}
// A fresh rule cannot indefinitely send the same person to the back.
const before=(a,b)=>a.wait>=30||b.wait>=30?b.wait-a.wait||a.i-b.i:b.rank-a.rank||b.wait-a.wait||a.i-b.i
const explain=([rank,share])=>'顺序分 '+rank+'，'+(share?'询问能否代领':'只拿自己的')
export function lineDiff(old,v){
 const changes=[]
 const seen=new Set(v.seen||[])
 for(const [i,x] of rows.entries()){
  if(x.empty&&!x.hungry||x.late&&!x.wait)continue
  const n=v.table[i],o=(old||fallback).table[i]
  if(n[0]===o[0]&&n[1]===o[1])continue
  changes.push({case:keys.map((k,j)=>x[k]?names[j]:'').filter(Boolean).join('，')||'普通队伍',before:explain(o),after:explain(n),t:seen.has(i)?v.trigger:undefined})
 }
 return {all:72,changed:changes.length,observed:changes.filter(z=>z.t).length,examples:changes.sort((a,b)=>Number(!!b.t)-Number(!!a.t)).slice(0,3)}
}
function willing(a,b,q){
 const us=relation(a,b),them=relation(b,a)
 if(us.hate>=30||them.hate>=30||them.trust<28||us.trust<32)return false
 return us.family||us.friend>=35||a.trait==='互助'||us.trust>=52||q<.45
}
function start(w,s,source,at,trial,job,reply,ai=false){
 const d=s.distribution,prior=enrolled(w,s)
 const ok=!trial||trial.safe
 const seen=[...new Set(d.sample.people.map(a=>idx(a.food,a.hp,a.wait,d.sample.people.length,d.sample.stock)))]
 const v=register(w,{kind:'配粮',owner:s.p,p:s.p,tribe:d.tribe,name:String(reply.name||'门前分粮').slice(0,30),
  why:String(reply.why||'曾有人长时间空腹排队。').slice(0,152),parent:prior.id,source:ai?'DeepSeek':'仓前协商',
  trigger:at,seen,code:source.code,table:source.table,adopted:ok,trial,prior:prior.name,evidence:{n:d.sample.people.length,stock:d.sample.stock,danger:d.sample.danger},results:stat()})
 if(ok)d.v=v.id
 if(job){job.adopted=ok;job.codeVersion=v.id;if(!ok)job.reason=trial.reason}
 log(w,(ok?'粮仓改用「':'粮仓没有采纳「')+v.name+'」',0,'distribution',s.p).detail={clan:d.tribe,v:v.id}
 return v
}
function takeSample(w,s,queue,stock){
 const people=queue.map((e,i)=>{
  const a=resident(w,e.id)
  return {i,food:a.food,hp:a.hp,wait:w.t-e.since,ready:!a.bag&&!a.load&&!a.duty,will:[]}
 })
 for(const x of people){
  const a=resident(w,queue[x.i].id)
  for(const y of people)if(y!==x&&willing(a,resident(w,queue[y.i].id),hash(w.seed,a.id,queue[y.i].id)))x.will.push(y.i)
 }
 return {t:w.t,stock,capacity:s.capacity,danger:people.filter(a=>a.food<18).length,people}
}

// A deliberately small counterfactual. Only the parties at the gate, no
// future arrivals or deliveries. The online world continues independently.
export function dryRun(sample,v=fallback){
 let queue=sample.people.map(a=>({...a})),stock=sample.stock
 const result={served:0,died:0,hungry:0,wait:0,shared:0,empty:0,left:0,grain:0}
 for(let t=0;t<48&&queue.length;t++){
  for(const a of queue){
   const [rank,pair]=v.table[idx(a.food,a.hp,a.wait,queue.length,stock)]
   a.rank=rank;a.pair=pair
  }
  queue.sort(before)
  const slots=Math.min(sample.capacity,queue.length,stock)
  const front=queue.splice(0,slots)
  stock-=slots;result.served+=slots
  for(const a of front)if(a.pair&&a.hp>=42&&stock>=12){
   const k=queue.findIndex(b=>b.ready&&b.food<18&&a.will.includes(b.i))
   if(k<0)continue
   queue.splice(k,1);stock--;result.served++;result.shared++
  }
  for(const a of queue){
   a.food=Math.max(0,a.food-1.1)
   a.wait++;result.wait++
   if(a.food<18)result.hungry++
   if(a.food===0){a.hp-=4;result.empty++}
   if(a.hp<=0)result.died++
  }
  queue=queue.filter(a=>a.hp>0)
 }
 result.left=queue.length;result.grain=sample.stock-stock
 return result
}

export function reviewLine(w,s){
 if(w.fixedRoutines||!(w.river?.schema>=5)||s.kind!=='store'||!s.queue.length)return
 const b=w.build[s.p]
 if(!b||b.kind!=='store')return
 if(s.distribution&&s.distribution.tribe!==(b.clan||0)){
  delete s.distribution
  for(const e of s.queue)delete e.offer
 }
 if(s.queue.length<4&&!s.distribution)return
 const q=s.queue.filter(eligible)
 if(!q.length)return
 let danger=0,empty=0,max=0
 for(const e of q){
  const a=resident(w,e.id)
  if(a.food<18)danger++
  if(!a.food)empty++
  max=Math.max(max,w.t-e.since)
 }
 if(q.length>=6&&danger>=2&&max>=3&&b.stock>=q.length){
  const d=s.distribution??={tribe:b.clan||0,v:0,born:w.t,posts:[],stat:stat()}
  const need=empty*4+danger+max
  if(!d.sample||w.t-d.sample.t>=144||!d.offered&&w.t-d.born<=1&&need>d.severity){
   d.sample=takeSample(w,s,q.slice(0,96),b.stock);d.severity=need
   if(!d.v)start(w,s,election,w.t,null,null,{...election,why:'有人饿着肚子排队，先让断粮的人领。粮仓的窗口数没有改变。'})
  }
 }
 const d=s.distribution
 if(!d)return
 // Local residents can devise relief even if no model is connected.
 if(!d.revisited&&w.t-d.born>=24&&(w.river.schema>=7||enrolled(w,s).source==='仓前协商')&&danger>=2&&q.length>=6&&b.stock>=12){
  const used=enrolled(w,s),a=dryRun(d.sample,used),z=dryRun(d.sample,relay)
  d.revisited=w.t
  if(improves(a,z)){
   const challenged=used.source==='DeepSeek'
   const local=start(w,s,relay,d.sample.t,{before:a,after:z,safe:true},null,{...relay,why:challenged?'用了新次序后，仓前仍有 '+danger+' 人缺粮。居民拿旧队伍重新比较，决定让身体尚好的人都能搭手。':'改了次序后还有人挨饿，领到粮又有力气的人愿意帮邻居捎一份。'})
   if(challenged){
    // Freeze a second, previously unseen queue. A rebuttal must stand up
    // both to the original example and to this next day's crowd.
    d.challenge={local:local.id,model:used.id,t:w.t,second:takeSample(w,s,q.slice(0,96),b.stock)}
   }
  }
 }
 const v=enrolled(w,s)
 const candidates=q.map((e,i)=>{
  const a=resident(w,e.id),wait=w.t-e.since
  const [rank,pair]=v.table[idx(a.food,a.hp,wait,q.length,b.stock)]
  return {i,rank,wait,e,pair}
 }).sort(before)
 const n=candidates.filter(({e},i)=>e!==q[i]).length
 if(d.v)applied(w,d.v,s.p,n?'调整了 '+n+' 人的顺序':'依到场次序发粮')
 for(const counters of [v.results,d.stat]){
  counters.hours++;counters.queue+=q.length;counters.hungry+=danger;counters.empty+=empty
  counters.longest=Math.max(max,counters.longest);counters.reordered+=n
 }
 let j=0
 for(let i=0;i<s.queue.length;i++)if(eligible(s.queue[i])){
  const x=candidates[j++]
  s.queue[i]=x.e
  x.e.offer=x.pair
 }
}

export function lineRequest(w,s){
 const d=s.distribution,x=d?.sample
 if(!x||w.t-x.t>120||w.t-x.t<2||!w.build[s.p]||d.tribe!==(w.build[s.p].clan||0))return
 const debate=d.challenge
 if(debate&&!debate.answered&&debate.local===d.v&&w.t-debate.t>=4&&w.t-debate.t<=60)
  return {role:'配粮',t:x.t,tribe:d.tribe,p:s.p,v:d.v,since:d.born,impact:Math.min(91,44+2*debate.second.danger),challenge:debate.model}
 const retry=secondReading(d)
 if(retry?w.t-d.lastReview<4:x.t<=d.offered||w.t-d.lastReview<72)return
 if(!retry&&x.danger<4&&x.people.length<18&&!x.people.some(a=>a.food===0))return
 return {role:'配粮',t:x.t,tribe:d.tribe,p:s.p,v:d.v,since:d.born,impact:Math.min(92,32+x.danger*2),...(retry?{retry}:{})}
}

// After a failed counterfactual residents can request a revision. If that
// repeats the harmful ranking they can show the author the order it produced.
// Neither path may run indefinitely or replace a later reform.
function secondReading(d){
 return d.offered===d.sample.t&&d.rejected?.retry&&d.rejected.v===d.v?d.rejected.id:0
}
function original(w,j){
 const s=w.traffic.points[j.p],d=s?.distribution
 if(!d||d.born!==j.since||d.v!==j.v||j.t!==d.sample.t||w.t-j.t>144||
   (j.challenge?d.challenge?.model!==j.challenge||d.challenge.answered:j.retry?j.retry!==secondReading(d):j.t<=d.offered)||d.tribe!==j.tribe||
   !w.build[j.p]||w.build[j.p].kind!=='store'||(w.build[j.p].clan||0)!==j.tribe)throw Error('这处粮仓或排队情况已有变化，原提议未执行')
 return s
}

function inspectOrder(sample,program){
 const n=sample.people.length
 const ordered=sample.people.map(({food,hp,wait,i})=>{
  const k=idx(food,hp,wait,n,sample.stock)
  return {i,rank:program.table[k][0],wait,food:Math.floor(food),hp:Math.floor(hp),flags:rows[k]}
 }).sort(before)
 const examples=ordered.map((a,i)=>({...a,position:i+1}))
 const urgent=examples.filter(a=>a.flags.empty||a.flags.hurt&&a.flags.hungry).sort((a,b)=>a.food-b.food||a.hp-b.hp)[0]
 return {n,first:examples[0],urgent,last:examples.at(-1)}
}
export function linePrompt(w,j){
 const s=original(w,j),d=s.distribution,x=d.sample
 const v=enrolled(w,s)
 if(j.challenge){
  const own=w.river.versions[j.challenge],b=d.challenge.second
  return ['你替河谷粮仓写过的配粮算法在实际运行后被居民用更好的办法取代。请综合失败记录和居民的建议重写。先减少断粮和死亡，再减少等候。按分数从高到低，100 第一，-100 最后。七个输入都是布尔值 '+keys.map((k,j)=>k+names[j]).join('，')+'。要求有余粮且获准领用才有机会代领，体力低于42的领粮者不能代领。窗口数量不变，等候满30小时优先。每小时掉1.1饱食，空腹每小时掉4体力，0死亡。仅输出 JSON {name,why,code}。中文解释被替换原因和如何改正。给出完整 JS 源码字符串，x=>[分数(-100到100),是否代领(布尔)]。两批队伍都要经受检验。',
   JSON.stringify({old:own.code,actual:{hours:own.results.hours,served:own.results.served,shared:own.results.shared,hoursOnEmpty:own.results.empty},residents:v.code,oldTrial:v.trial.before,localTrial:v.trial.after,
    queues:[x,b].map(z=>({t:z.t,capacity:z.capacity,stock:z.stock,rows:z.people.map(a=>[a.wait,Math.floor(a.food),Math.floor(a.hp),a.will.length])})),columns:['已等小时','饱食','体力','愿同行的人数']})]
 }
 if(j.retry){
  const last=d.rejected
  if(last.order){
   return ['在虚构粮仓重写排队算法。这是第二次被试排否决，现在逐一查验实际顺序。比较器按分数从大到小排序：100 排第一，0 排中间，-100 排最后。不要沿用符号错误。检验你写的程序让已经断粮又虚弱的人排在哪里，避免更早饿死。返回 JSON {name,why,code}。简短中文名，why 解释实际试排中的失误。code 为 x=>[数值分,布尔代领] 的完整 JS 源码，取值 -100 到 100。x 只含布尔值 '+keys.map((k,j)=>k+names[j]).join('，')+'。有余粮可自愿帮一位挨饿者代领。排满30小时者有保底优先。只能改变优先级和是否代领。先减少死亡和空腹人时，再减少等待。',
    JSON.stringify({old:v.code,rejectedCode:last.code,kept:last.before,rejected:last.after,queueInActualOrder:last.order,capacity:x.capacity,stock:x.stock})]
  }
  return ['你是河谷仓门前的协商者。试排淘汰了你上次的方案，请阅读被淘汰的代码和原队伍重排结果，重写一个纯 JS 函数。先减少死亡 died 和断粮人时 empty，再减少总等待 wait。不得假设新库存或增加窗口。只返回 JSON {name,why,code}，中文简短说明教训，code 是 x=>[优先分,是否愿意捎粮] 的完整源码。优先分为 -100 到 100 的数，100 最先领，-100 最后领。不可把危险的人排到最后。第二项严格布尔，获准后有余粮可给一位现场自愿的饥饿者捎粮。输入只含布尔值 '+keys.map((k,j)=>k+names[j]).join('，')+'。同分时按原队伍的等候时长，满30小时一定优先。饱食每小时减1.1，归零每小时损失4体力。',
   JSON.stringify({sample:x.t,n:x.people.length,capacity:x.capacity,stock:x.stock,people:x.people.map(a=>[a.wait,Math.floor(a.food),Math.floor(a.hp),a.will.length]),columns:['已等小时','饱食','体力','愿同行人数'],prior:v.code,kept:last.before,rejected:last.code,observed:last.after})]
 }
 return ['为虚构河谷里的粮仓写一个纯 JS 箭头函数 x=>[顺序分, 是否愿代领]。顺序分是 -100 到100 的数，大者先，第二项严格为布尔值。七个输入都是布尔值 '+keys.map((k,j)=>k+names[j]).join('，')+'。同分时按等候时间和原顺序，等了30小时者有保底优先。饱食每小时减1.1，归零后每小时损失4体力。本人获准领粮后，若还有余粮且双方愿意，可以当面帮一位挨饿的邻居带一份，免去其排队。不增加窗口或粮食。根据本地记录改进 prior，先减伤亡、再减空腹和等待，避免长期搁置老票。对上次失败给出解释。只输出 JSON {name,why,code}，code 为函数源码字符串。',JSON.stringify({prior:v.code,at:x.t,capacity:x.capacity,stock:x.stock,people:x.people.map(a=>[a.wait,Math.floor(a.food),Math.floor(a.hp),a.will.length]),columns:['已等小时','饱食','体力','同意同行的人数'],predicted:dryRun(x,v),outcomes:v.results,last:d.rejected})]
}
const tolerable=(a,b)=>b.died<=a.died&&b.empty<=a.empty&&b.left<=a.left
const improves=(a,b)=>tolerable(a,b)&&(b.died<a.died||b.empty<a.empty||b.wait<a.wait)
export function acceptLine(w,j,reply,x){
 const s=original(w,j),d=s.distribution
 d.offered=j.t;d.lastReview=w.t
 if(j.retry)d.rejected.retry=false
 if(j.challenge)d.challenge.answered=true
 const prior=enrolled(w,s)
 const draft={code:reply.code,table:compileLine(reply.code)}
 const a=dryRun(d.sample,prior),b=dryRun(d.sample,draft)
 let safe=improves(a,b),check
 if(j.challenge){
  const s2=d.challenge.second
  const first=dryRun(s2,prior),next=dryRun(s2,draft)
  check={t:s2.t,n:s2.people.length,before:first,after:next}
  safe=tolerable(a,b)&&tolerable(first,next)&&(safe||improves(first,next))&&
   (b.died+next.died<a.died+first.died||b.empty+next.empty<a.empty+first.empty||b.wait+next.wait<a.wait+first.wait)
 }
 const reason=safe?'同一批排队的人试行，至少一项改善，未增加空腹和伤亡。':j.challenge?'两批队伍复验，没有稳妥胜过居民的现行办法。':b.died>a.died?'试排后死亡从 '+a.died+' 人升至 '+b.died+' 人。':b.empty>a.empty?'试排后空腹从 '+a.empty+' 人时升至 '+b.empty+' 人时。':'原队伍试排后，伤亡、空腹或等待未改善。'
 const v=start(w,s,draft,j.t,{before:a,after:b,safe,reason},x,reply,true)
 if(j.retry)v.revises=j.retry
 if(check){v.check=check;v.challenged=j.challenge}
 const diagnose=j.retry&&!d.rejected.order&&(b.died>a.died||b.empty>a.empty)
 const order=diagnose?inspectOrder(d.sample,draft):null
 if(order?.urgent)v.rankCheck={position:order.urgent.position,n:order.n,score:order.urgent.rank,first:order.first.rank}
 d.rejected=safe?null:{code:reply.code,before:a,after:b,reason,id:v.id,v:d.v,order,retry:!j.challenge&&(!!diagnose||!j.retry&&(b.died>a.died||b.empty>a.empty||a.died>0||a.empty>=10))}
 return v
}

// Called only after a real withdrawal. Reserve the other service windows
// and never borrow a mission's manpower, cargo or place in line.
export function pairRation(w,s,a,e,bagBefore){
 const d=s.distribution,b=w.build[s.p]
 if(!d||w.fixedRoutines||!(w.river?.schema>=5)||!eligible(e)||d.tribe!==(b.clan||0))return
 const counters=[d.stat,enrolled(w,s).results]
 for(const z of counters)z.served++
 if(!e.offer||a.duty||a.hp<42||a.food<36||a.load||b.stock<12||b.entries?.[0]?.stolen)return
 for(let i=Math.max(0,s.capacity-s.served);i<s.queue.length;i++){
  const candidate=s.queue[i],v=resident(w,candidate.id)
  if(!eligible(candidate)||!v||v===a||v.kind!=='human'||v.dead||v.hp<=0||v.life!==candidate.life||
    v.food>=18||v.load||v.bag||v.duty||dist(a.p,v.p)>1||v.assistedAt===w.t)continue
  if(!willing(a,v,hash(w.seed,a.id,v.id))){
   for(const z of counters)z.refused++
   continue
  }
  const spare=a.bag>bagBefore
  if(spare){
   a.bag--
   a.familyNote='在仓前把刚领的干粮递给了 '+v.name
  }else{
   if(!pantry(w,v,b,s.p))continue
   changeStock(w,b,-1,'代领',a.name+' → '+v.name)
  }
  s.queue.splice(i,1)
  v.food=Math.min(100,v.food+45);bite(w,v,spare?'分粮':'代领',s.p,a)
  v.assistedAt=w.t
  v.act='同行捎粮'
  v.lastTransit={t:w.t,p:s.p,kind:'store',action:'取粮',result:'同行捎粮',wait:w.t-candidate.since,delta:0,by:a.id}
  markMeal(w,v,s.p,b.stock)
  bond(w,v,a,9,12,-5,'在粮仓前帮我捎来一份粮')
  for(const z of counters){z.shared++;z.served++}
  resultOf(w,d.v,s.p,'同行者带走一份粮，交给'+v.name)
  d.posts.unshift({t:w.t,from:a.id,to:v.id,who:a.name,name:v.name,wait:w.t-candidate.since,spare,v:d.v})
  if(d.posts.length>8)d.posts.pop()
  return
 }
}
