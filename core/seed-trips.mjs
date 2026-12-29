// A packet is ordinary edible grain in the bag. Only a settled withdrawal
// can create a packet. It buys neither priority at a depot nor a reserved
// destination on the next turn, and is available for self-rescue.
import {clearSlot} from './roster.mjs'
import {changeStock} from './stockbook.mjs'
import {dist,season,valid} from './web/land.js'

const current=(w,a)=>w.river?.schema>=32&&a.seedTrip?.life===a.life?a.seedTrip:undefined
const visible=(a,p)=>dist(a.p,p)<=(a.sight||4)
const ours=(a,b)=>b&&(!b.clan||b.clan===a.tribe)
const journal=a=>{
 if(!a.seedLedger||a.seedLedger.life!==a.life)a.seedLedger={
  life:a.life,issued:0,returned:0,used:0,spent:0,other:0,lost:0,wait:0,steps:0,
  version:0,rules:{},proof:[],hits:0,detours:0,rescued:0,misses:0,checks:0,
  saved:0,late:0,unclear:0,changes:[],trials:[],outcomes:[]}
 return a.seedLedger
}
export function viewSeedTrips(a){
 const s=a.seedLedger?.life===a.life?a.seedLedger:null
 if(!s)return
 const active=a.seedTrip?.life===a.life?a.seedTrip:null
 const {proof,rules,judge,...data}=s
 if(judge){
  const {memory,witnessAt,rules:filter,...report}=judge
  data.judge={...report,code:receiptRecipe(filter)}
  if(report.changes?.length)data.judge.exercise=observerExercise(report.changes.at(-1))
 }
 return structuredClone({...data,code:seedRecipe(rules),active})
}

// The resident learns only from what they actually carried and checked.
// Each node of the induced tree is executable data; its rendered predicate
// has the same feature names but cannot reach the world or execute user code.
const keys=['feed','field','near','ready','hungry','waiting','recent','toward','paused','leaving']
const firstSignals=7,ordinary=(1<<firstSignals)-1
const labels=[['田里缺种','圈里缺料'],['不是给空田补种','给现有田补种'],['要走几步','只差一步'],['还要去粮仓','已经到仓'],['自己吃得饱','自己也快饿了'],['仓前没排队','仓前有人排队'],['近期没有退料','最近退过料']]
labels.push(['没人朝那儿走近','有人正往那儿走'],['附近没人停留','附近有人停着'],['没人离开','有人刚从附近走开'])
const encode=x=>keys.reduce((i,k,n)=>x[k]?i|1<<n:i,0)
const verdict=(tree,i)=>tree&&typeof tree==='object'?verdict(i&1<<tree.k?tree.y:tree.n,i):!!tree
const say=tree=>tree&&typeof tree==='object'?'(x.'+keys[tree.k]+' ? '+say(tree.y)+' : '+say(tree.n)+')':String(!!tree)
export const seedRecipe=rules=>'x => x.divert ? '+say(rules?.divert)+' : '+say(rules?.defer)
export const seedChoice=(rules,x)=>verdict(x.divert?rules?.divert:rules?.defer,encode(x))
const note=(rows,x,n)=>{rows.push(x);if(rows.length>n)rows.shift()}
const tag=(divert,yes)=>divert?(yes?'转送别处':'退回粮仓'):(yes?'再看一眼':'直接领粮')
function context(w,a,p,action,source,last){
 const feed=action==='添饲料'
 const waiting=visible(a,source)&&w.traffic?.points?.[source]?.queue?.length
 return encode({feed,field:action==='播种',near:dist(a.p,p)<=1,ready:a.p===source,
  waiting,hungry:a.food<70,recent:last!=null&&w.t-last<=24})
}
// Split on the most informative personal observations. Depth and retained
// examples are bounded independently of world size.
function synthesize(rows,available){
 if(!rows.some(e=>e.want))return false
 function build(cases,depth,available){
  const yes=cases.filter(e=>e.want).length
  if(!yes)return false
  if(!depth||yes===cases.length)return yes*2>cases.length
  let selected,score=-1
  for(let k=0;k<keys.length;k++){
   if(!(available&1<<k))continue
   const a=cases.filter(e=>e.i&1<<k),b=cases.filter(e=>!(e.i&1<<k))
   if(!a.length||!b.length)continue
   const sep=a.filter(e=>e.want).length**2/a.length+b.filter(e=>e.want).length**2/b.length
   if(sep>score){selected={k,a,b};score=sep}
  }
  if(!selected)return yes*2>cases.length
  const {k,a,b}=selected,next=available&~(1<<k)
  return {k,y:build(a,depth-1,next),n:build(b,depth-1,next)}
 }
 // With no counter-example yet, restrict this tentative adjustment to one
 // kind of work. Later evidence can narrow or reverse it.
 const first=rows.find(e=>e.want)
 const positive=rows.filter(e=>e.want)
 const previous=rows.filter(e=>!e.want)
 if(!previous.length){
  const common=keys.findIndex((k,n)=>(available&1<<n)&&positive.every(e=>(e.i&1<<n)===(first.i&1<<n)))
  if(common===-1)return false
  return {k:common,y:!!(first.i&1<<common),n:!(first.i&1<<common)}
 }
 return build(rows,3,available)
}
function phrasing(tree,i){
 const text=[]
 while(tree&&typeof tree==='object'){
  const bit=i>>tree.k&1
  text.push(labels[tree.k][bit]);tree=bit?tree.y:tree.n
 }
 return text.join('，')||'下次遇到同样的差事'
}
// Keep glimpses separate from the inputs the current program may use.
// The previous location is eligible only inside the smallest human field
// of view (4 tiles) at that time. No work orders, motives or targets.
export function glimpseSteps(a,p,others){
 if(!valid(a.from)||!visible(a,p))return 0
 let toward=false,paused=false,leaving=false
 for(const b of others){
  if(b===a||b.kind!=='human'||b.dead||!valid(b.p)||!visible(a,b.p)||!valid(b.from)||
     dist(a.from,b.from)>4||dist(b.p,b.from)>1)continue
  const now=dist(b.p,p),prior=dist(b.from,p)
  if(now<prior&&now<=1)toward=true
  if(now===prior&&now<=1)paused=true
  if(prior<now&&prior<=1)leaving=true
 }
 return encode({toward,paused,leaving})
}
// During offline comparisons vary one rule at a time, keeping the rest
// of the world on its original schema. No fixture flags in live worlds.
const selective=w=>w.river.schema>=36||!!(w.offline&&w.river.seedDemand)
const contextual=w=>w.river.schema>=36||!!(w.offline&&w.river.seedMask)
function watchSteps(w){
 return selective(w)||w.offline&&w.river.seedAttention
}
// Two real attempts can share the same cues but end differently. Admit
// one new observation only if it separates the conflict without breaking
// any previously correct decision in the resident's own record.
// Two situations look the same to a program whenever it follows the same
// path through both, even if it ignored a difference in the wider world.
function pathSignals(tree,i){
 let used=0
 while(tree&&typeof tree==='object'){
  const bit=1<<tree.k
  used|=bit
  tree=i&bit?tree.y:tree.n
 }
 return used
}
function extend(rows,old,i,want,known,comparePath){
 const used=comparePath?pathSignals(old,i):known
 const matching=rows.filter(e=>e.yes&&e.seen&&e.want!==want&&(e.i&used)===(i&used))
 if(!matching.length)return
 const insert=(tree,k)=>{
  if(!tree||typeof tree!=='object')return {k,y:i&1<<k?want:!want,n:i&1<<k?!want:want}
  return i&1<<tree.k?{...tree,y:insert(tree.y,k)}:{...tree,n:insert(tree.n,k)}
 }
 let best
 for(let k=firstSignals;k<keys.length;k++){
  const bit=1<<k
  if(known&bit)continue
  const earlier=matching.findLast(e=>(e.i^i)&bit)
  if(!earlier)continue
  const rule=insert(old,k)
  let gain=0,loss=0
  for(const e of rows){
   const was=verdict(old,e.i)===e.want,now=verdict(rule,e.i)===e.want
   if(was&&!now)loss++
   if(!was&&now)gain++
  }
  if(!loss&&gain>(best?.gain||0))best={rule,bit,gain,k,name:keys[k],priorAt:earlier.t,
   before:labels[k][earlier.i>>k&1],after:labels[k][i>>k&1]}
 }
 return best
}
function revise(w,a,s,row,want,why){
 const {i,divert,t,at,yes}=row,part=divert?'divert':'defer'
 const cautious=!divert&&selective(w)
 const nearbyMask=1<<7|1<<8
 // Merely getting there late does not show that waiting an extra hour
 // would have helped. Require a sign of others approaching or present.
 if(cautious&&want&&!(i&nearbyMask))return
 const known=ordinary|(divert?s.attention||0:cautious?nearbyMask:0)
 const key=String(i&known)+'/'+part
 // A fresh, actually attempted change supersedes an untried alternative.
 // With conflicting results for the same act, retain both as uncertainty.
 s.proof=s.proof.filter(e=>e.key!==key||e.yes===yes||e.want===want)
 if(contextual(w)){
  let n=0
  for(let j=s.proof.length-1;j>=0;j--)if(s.proof[j].divert===divert&&++n>=12)s.proof.splice(j,1)
 }
 note(s.proof,{key,i,divert,want,yes,...(row.seen?{t,seen:true}:{})},contextual(w)?24:16)
 if(w.fixedRoutines||held(w,a)||verdict(s.rules[part],i)===want)return
 const cases=s.proof.filter(e=>e.divert===divert)
 const old=s.rules[part]
 const expansion=divert&&yes&&row.seen&&!(w.offline&&w.river.holdSeedAttention)&&extend(cases,old,i,want,known,contextual(w))
 let next=expansion?expansion.rule:synthesize(cases,known)
 if(cautious&&next)next={k:7,y:next,n:{k:8,y:next,n:false}}
 let fixed=0
 if(verdict(next,i)!==want)return
 for(const e of cases){
  const previously=verdict(old,e.i)===e.want
  const now=verdict(next,e.i)===e.want
  if(previously&&!now)return
  if(!previously&&now)fixed++
 }
 if(!fixed)return
 const prior=seedRecipe(s.rules)
 s.rules[part]=next
 const change={v:++s.version,t:w.t,cause:t,at,why,divert,when:phrasing(next,i),
  from:tag(divert,!want),to:tag(divert,want),checked:cases.length,fixed,prior,code:seedRecipe(s.rules)}
 if(expansion){
  s.attention=(s.attention||0)|expansion.bit
  const {name,priorAt,before,after}=expansion
  change.evidence={name,priorAt,before,after}
 }
 note(s.changes,change,4)
 if(a.stories){
  a.stories.unshift([w.t,why+'。以后'+change.when+'，我会'+change.to+'。'])
  if(a.stories.length>18)a.stories.pop()
 }
}
function held(w,a){
 if(w.fixedRoutines)return true
 const h=w.river?.holdSeedTrips
 return w.offline&&h&&(h.all||h.id===a.id&&h.life===a.life&&(h.t==null||h.t===w.t))
}
function decision(w,a,s,divert,p,action,source,others){
 const seen=(divert?watchSteps(w):selective(w))&&!!others
 const i=context(w,a,p,action,source,s.lastReturn)|(seen?glimpseSteps(a,p,others):0)
 const yes=!held(w,a)&&verdict(divert?s.rules.divert:s.rules.defer,i)
 const row={t:w.t,at:a.p,i,divert,yes,v:s.version}
 if(seen)row.seen=true
 if(divert){
  const looked=held(w,a)?0:pathSignals(s.rules.divert,i)&~ordinary
  if(!yes&&looked)row.recheck={p,action}
  // Attribute a choice to a newly noticed clue only when reversing that
  // observation alone really changes this edition's result. Never count a
  // rehearsed rule transplanted from a later life as personal experience.
  if(seen&&(looked&s.attention)){
   for(let k=firstSignals;k<keys.length;k++){
    const bit=1<<k
    if(!(looked&s.attention&bit)||verdict(s.rules.divert,i^bit)===yes)continue
    const value=+(!!(i&bit))
    s.informed=(s.informed||0)+1
    s.insight={t:w.t,v:s.version,p,at:a.p,clue:keys[k],saw:labels[k][value],otherwise:labels[k][1-value],
     choice:tag(true,yes),alternative:tag(true,!yes)}
    break
   }
  }
 }
 if(yes){
  s.hits++
  note(s.trials,{...row,p,action,from:tag(divert,false),to:tag(divert,true)},6)
 }
 return row
}

const take=action=>action==='添饲料'?'取饲料':'取种'
const minimum=action=>action==='添饲料'?4:3
const duration=(from,to)=>8+2*dist(from,to)
// 'unknown' is not evidence of failure. This function deliberately short
// circuits before touching the building table when a site is out of sight.
function need(w,a,p,action,open){
 if(!visible(a,p))return 'unknown'
 if(action==='垦田')return a.wood&&open?.(w,p)?'need':'invalid'
 const b=w.build[p]
 if(!ours(a,b))return 'invalid'
 if(action==='播种'&&b.kind==='field')return b.seeded?'full':'need'
 if(action==='添饲料'&&b.kind==='pen'&&b.flock.length)return b.feed<2&&b.grass<26?'need':'full'
 return 'invalid'
}
function alternative(w,a,r,jobs){
 let best,distance=Infinity
 for(const m of a.memory){
  if(m.k!=='farm'||m.p===r.target||!visible(a,m.p)||jobs?.has(m.p))continue
  const p=m.p,b=w.build[p],d=dist(a.p,p)
  if(d>=distance)continue
  const action=b?.kind==='pen'?'添饲料':'播种'
  if(action==='播种'&&season(w.t)==='冬'||need(w,a,p,action)!=='need')continue
  best={p,action};distance=d
 }
 return best
}
// A forecast of an empty trip is not the same as a return from waiting.
// The first policy chooses what to do. This second, much smaller procedure
// chooses which *untried* lessons to accept. Actual trials always count.
// Keep only this worker's last eight closed jobs of each kind. No other
// worker's inventory, intentions or not-yet-collected crops are consulted.
const accounts=w=>w.river?.schema>=42||!!(w.offline&&w.river?.seedCosts)
const MEAL=1,DETOUR=2,CROP=4,IDLE=8,BENEFIT=16,WITNESS=32
const AGAIN=1,FED=2,FREE=4
const role=r=>r.task==='添饲料'?'feed':'grain'
const reviews=s=>s.judge??={version:0,denied:0,released:0,occupied:0,additional:0,
 sacrificed:0,survival:0,weak:0,adopted:0,changed:0,rules:{},witnessAt:{},memory:{feed:[],grain:[]},changes:[]}
function criteria(bits){
 const clauses=[]
 if(bits&AGAIN)clauses.push('x.repeat')
 if(bits&FED)clauses.push('!x.hungry')
 if(bits&FREE)clauses.push('!x.interrupted')
 return clauses.join(' && ')||'true'
}
export const receiptRecipe=rules=>'x => x.proven || (x.feed ? '+criteria(rules?.feed)+' : '+criteria(rules?.grain)+')'
export function trustsReceipt(rules,x){
 if(x.proven)return true
 const bits=rules?.[x.feed?'feed':'grain']||0
 return (!(bits&AGAIN)||x.repeat)&&(!(bits&FED)||!x.hungry)&&(!(bits&FREE)||!x.interrupted)
}
// What-if answers are calculated only when the player has access to
// this journal. Match exact locally generated programs; never evaluate
// archived source as JavaScript. Replaying these cases teaches nothing.
let reviewers
function observerExercise(entry){
 const x=entry.observed
 if(!x)return
 if(!reviewers){
  reviewers=new Map()
  for(let feed=0;feed<8;feed++)for(let grain=0;grain<8;grain++){
   const rules={feed,grain}
   reviewers.set(receiptRecipe(rules),rules)
  }
 }
 const first=reviewers.get(entry.prior),last=reviewers.get(entry.code)
 if(!first||!last)return
 const actual=+x.repeat+2*+x.hungry+4*+x.interrupted
 const answers=[]
 for(let i=0;i<8;i++){
  const sample={feed:x.feed,repeat:!!(i&1),hungry:!!(i&2),interrupted:!!(i&4)}
  answers.push(Number(trustsReceipt(first,sample))+2*Number(trustsReceipt(last,sample)))
 }
 return {actual,answers}
}
function timeSpent(w,r,a,z,before){
 if(r.phase==='另用')return
 if(r.phase==='再看'&&r.t===w.t){
  // Payment for an hour of work is counted on collection, not on setting
  // off. Do not credit ordinary donations or the packet from the store.
  if(!Array.isArray(before))return
  const index=z.action==='采木'?1:z.action==='采石'?2:
   ['收割','拾穗','拾蛋','挤奶','觅食'].includes(z.action)?0:-1
  if(index>=0){
   const gained=[a.bag,a.wood,a.stone][index]-before[index]
   if(gained>0)r.earned={task:z.action,n:gained}
  }
  return
 }
 if(z.action===r.action||z.action===take(r.action)||z.action==='入仓'||z.action==='运粮入仓'||z.action==='进食')return
 r.interrupted=(r.interrupted||0)+1
 r.otherWork=z.action
 if(r.via?.yes)r.otherAfter=true
}
function closeReview(w,a,s,r,row){
 const book=reviews(s),kind=role(r)
 const used=!!r.used&&r.used.p===r.target&&r.used.action===r.action
 const ate=row.outcome==='自救'
 const paid=!!r.earned&&used&&!r.via
 const gain=row.outcome==='省领'||paid
 const idle=r.check?.yes&&!gain&&row.outcome!=='未看清'
 if(r.interrupted){
  row.interrupted=r.interrupted;row.duty=r.otherWork
  book.occupied+=r.interrupted
 }
 if(r.earned)row.earned=r.earned
 if(paid)book.additional++
 if(idle)book.sacrificed++
 if(ate)book.survival++
 if(r.phase==='另用')return
 // A hungry detour matters to the carrier. Do not blame the direction of
 // a neighbour's steps for a delay caused by a separate obligation.
 if(ate&&r.via?.yes&&!r.otherAfter&&!(w.offline&&w.river.seedCosts==='costswait')){
  revise(w,a,s,{...r.via,seen:false},false,'改送途中得用这份粮果腹，没能送到')
 }
 if(r.awaitPayoff&&(used||ate||row.outcome==='退料')){
  revise(w,a,s,r.check,paid,paid?'等候时'+r.earned.task+'有了实收，后来也把原来的粮送到了':'等候时虽有收获，原来的那份粮却没能送到')
 }
 if(row.outcome==='未看清'||row.outcome==='未抵达'||row.outcome==='另用')return
 const flags=(ate?MEAL:0)|(r.interrupted&&!used?DETOUR:0)|(used&&!r.via?CROP:0)|(idle?IDLE:0)|(gain?BENEFIT:0)
 note(book.memory[kind],flags|(r.witness?WITNESS:0),8)
}
function learnPause(w,a,s,r,why){
 if(!accounts(w)||held(w,a)||w.offline&&w.river.seedCosts==='costsonly')return revise(w,a,s,r.order,true,why)
 // This is a weak cue: the resident did not wait, but saw somebody had
 // supplied the site within an hour of asking. Check the cost of letting
 // such a cue rewrite a future choice before treating it as a lesson.
 if(!(r.order.i&(1<<7|1<<8)))return
 const b=reviews(s),kind=role(r),records=b.memory[kind]
 const n=k=>records.reduce((count,item)=>count+Number(!!(item&k)),0)
 const meals=n(MEAL),busy=n(DETOUR),used=n(CROP),wasted=n(IDLE),won=n(BENEFIT)
 const bits=(meals>won?FED:0)|(busy>won?FREE:0)|
  (wasted>won||meals+busy>won&&(meals||used)?AGAIN:0)
 const previous=b.rules[kind]||0
 const x={feed:kind==='feed',repeat:!!n(WITNESS),hungry:!!(r.order.i&16)||a.food<70,interrupted:!!r.interrupted}
 const old=receiptRecipe(b.rules),would=trustsReceipt(b.rules,x)
 b.rules[kind]=bits
 const accept=trustsReceipt(b.rules,x)
 b.weak++
 if(previous!==bits){
  const before=kind==='feed'?'饲料':'种粮'
  const required=[]
  if(bits&AGAIN)required.push('有第二趟印证')
  if(bits&FED)required.push('自己不饿')
  if(bits&FREE)required.push('没被别的差事打断')
  if(accept!==would)b.changed=(b.changed||0)+1
  const change={v:++b.version,t:w.t,at:a.p,task:before,used,meals,busy,wasted,won,accept,would,observed:x,
   prior:old,code:receiptRecipe(b.rules),reason:required.length?'今后要'+required.join('、')+'，我才相信这种空跑值得等':'有了新经历，我愿意再试一次等候'}
  note(b.changes,change,3)
 }
 if(!accept){
  // A delayed, ambiguous return must not corroborate the next observation.
  if(!x.interrupted&&!x.hungry){
   r.witness=true
   ;(b.witnessAt??={})[kind]=w.t
  }
  b.denied++
  r.why='这次退料证据还不够，先不学等候'
  return
 }
 if(x.repeat){
  b.released++
  b.lastRelease={t:w.t,priorAt:b.witnessAt?.[kind],task:kind==='feed'?'饲料':'种粮',at:a.p}
 }
 for(let i=0;i<records.length;i++)records[i]&=~WITNESS
 const v=s.version
 revise(w,a,s,r.order,true,why)
 if(v<s.version){
  b.adopted++
  if(x.repeat)b.lastRelease.installed=s.version
 }
}
function receipt(w,a,r,outcome,why){
 const s=journal(a)
 const row={t:r.t,at:r.at,start:r.original,source:r.source,picked:r.picked,end:w.t,p:a.p,target:r.target,
  task:r.task,action:r.action,steps:r.steps,wait:r.wait,v:r.via?.v??r.order?.v??r.v,outcome,why,
  via:r.via?.yes,extra:r.via?.yes?w.t-r.via.t+1:0,held:r.check?.yes}
 if(accounts(w)&&!held(w,a))closeReview(w,a,s,r,row)
 if(r.via&&s.insight?.t===r.via.t)Object.assign(s.insight,{end:w.t,outcome,why})
 note(s.outcomes,row,8)
 clearSlot(a,'seedTrip')
 return row
}
function sundry(w,a,r,why){
 const s=journal(a)
 s.other++
 receipt(w,a,r,'另用',why)
}
// Loss closes an assignment, not a physical account. An inherited bag can
// survive revival; never duplicate grain or turn the old task into a receipt.
export function closeSeedTrip(w,a){
 const r=current(w,a)
 if(!r||r.picked==null){clearSlot(a,'seedTrip');return}
 if(!a.bag){sundry(w,a,r,'离世之前粮已另用');return}
 journal(a).lost++
 receipt(w,a,r,'未抵达','途中离世，调粮中断')
}
function fetch(w,a,r,task,jobs){
 if(visible(a,r.target))jobs?.add(r.target)
 return task(r.source,take(r.action),r.action==='添饲料'?'记下缺料的圈舍，去仓里取一份粮':r.action==='垦田'?'记下空地，去领一份种粮':'记下待播的田，去仓里取种')
}
export function requestSeed(w,a,z,store,target,action,task,jobs,others){
 if(!(w.river?.schema>=32)||current(w,a)||!store||!valid(store.p)||!valid(target)||a.bag||a.load||!visible(a,target)||store.stock<minimum(action)||!Number.isFinite(store.stock))return
 // Do not join the visible counter ahead of somebody waiting for a
 // meal. Once in line use the normal fair counter service.
 if(selective(w)){
  if(visible(a,store.p)&&w.traffic?.points?.[store.p]?.queue?.some(q=>q.action==='取粮'&&q.id!==a.id))return
  if(a.food<65+Math.min(8,dist(a.p,store.p)+dist(store.p,target)))return
 }
 const s=journal(a)
 const order=decision(w,a,s,false,target,action,store.p,others)
 const r=a.seedTrip={life:a.life,t:w.t,v:s.version,at:a.p,target,original:target,action,task:action,source:store.p,
  until:w.t+duration(a.p,store.p),phase:order.yes?'再看':'去领',order,wait:0,steps:0}
 if(order.yes){
  s.checks++
  r.check=order
  // Do the ordinary job for one turn instead of reserving a place in line.
  return {...z,reason:'上回到场时已经不缺粮，先忙手边的事，再看还缺不缺'}
 }
 return fetch(w,a,r,task,jobs)
}
function checkOrder(w,a,r,status){
 const s=journal(a)
 const genuineWait=accounts(w)&&!held(w,a)
 // Checking after a second shift cannot tell us whether one hour would
 // have sufficed. A real harvest, if there was one, remains in the bag.
 if(status==='unknown'||status==='invalid'||w.t-r.t>(genuineWait?1:2)||a.bag&&!(genuineWait&&r.earned&&status==='full')){
  s.unclear++;receipt(w,a,r,'未看清','忙别的事，没能及时看清田圈')
  return
 }
 const done=status==='full'
 const why=done?'再看时已经不缺粮，省了一趟路':'等了一阵，田圈仍缺这一份粮'
 if(done)s.saved++
 else s.late++
 if(!done&&r.earned&&genuineWait)r.awaitPayoff=true
 else revise(w,a,s,r.check,done,why)
 if(done){receipt(w,a,r,'省领',why);return}
 r.phase='去领'
 r.order={t:w.t,at:a.p,i:context(w,a,r.target,r.action,r.source,s.lastReturn),divert:false,yes:false,v:s.version}
 return true
}
function turnBack(w,a,r,why){
 r.phase='退回';r.why=why
 r.until=w.t+duration(a.p,r.source)
}
export function resumeSeed(w,a,z,task,jobs,open,others){
 const r=current(w,a)
 if(!r)return
 if(r.picked!=null&&!a.bag){sundry(w,a,r,'途中这份口粮已另作他用');return}
 if(r.picked==null&&a.bag&&!r.check){clearSlot(a,'seedTrip');return}
 if(r.phase==='另用')return
 const asleep=r.action!=='添饲料'&&season(w.t)==='冬'
 const status=asleep?'invalid':need(w,a,r.target,r.action,open)
 // Learn a one-hour pause only from an observed one-hour change.
 // A later return could not have been prevented by that experiment.
 if(selective(w)&&r.phase==='送去'&&w.t===r.order.t+1&&status==='full')r.early=true
 if(r.phase==='再看'&&!checkOrder(w,a,r,status))return
 if(r.phase==='去领'){
  const b=visible(a,r.source)?w.build[r.source]:null
  if(a.bag||status==='full'||status==='invalid'||w.t>r.until||
    visible(a,r.source)&&(!ours(a,b)||b.kind!=='store'||b.stock<minimum(r.action))){
   clearSlot(a,'seedTrip');return
  }
  return fetch(w,a,r,task,jobs)
 }
 if(r.phase==='送去'){
  if(w.t>r.until)turnBack(w,a,r,'路上耽搁太久')
  else if(status==='invalid')turnBack(w,a,r,asleep?'入冬停播':'这块地已不适用')
  else if(status==='full'){
   if(!r.via){
    r.filled=true
    const next=alternative(w,a,r,jobs)
    if(next){
     const s=journal(a)
     r.via=decision(w,a,s,true,next.p,next.action,r.source,others)
     if(r.via.yes){
      r.target=next.p;r.action=next.action;r.until=w.t+duration(a.p,next.p);s.detours++
     }
    }
   }
   if(r.target===r.original||r.via?.t!==w.t)turnBack(w,a,r,'到场一看，这里已不缺粮了')
  }
  if(r.phase==='送去')return task(r.target,r.action,r.via?.yes?'原处已补，顺路把这份粮转送别处':'带着仓里领的一份粮，去先前记下的地方')
 }
 if(r.phase==='退回'){
  if(w.t>r.until||visible(a,r.source)&&(!ours(a,w.build[r.source])||w.build[r.source].kind!=='store')){
   r.phase='另用';return
  }
  return {...z,action:'入仓',target:r.source,reason:r.why+'，把没用上的一份粮退回去'}
 }
}
// At service time recheck actual stock, ownership and local need. Queue
// balancing can choose another visible depot, so record the actual source.
export function issueSeed(w,a,p,action,open){
 const r=current(w,a),b=w.build[p]
 if(a.p!==p||a.bag||a.load||!r||r.phase!=='去领'||action!==take(r.action)||w.t>r.until||
    r.action!=='添饲料'&&season(w.t)==='冬'||
    !ours(a,b)||b.kind!=='store'||!Number.isFinite(b.stock)||b.stock<minimum(r.action))return
 const status=need(w,a,r.target,r.action,open)
 if(status==='full'||status==='invalid'){clearSlot(a,'seedTrip');return}
 changeStock(w,b,-1,action,a.name);a.bag++
 r.picked=w.t;r.phase='送去';r.source=p;r.until=w.t+duration(p,r.target)
 journal(a).issued++
}
export function usedSeed(w,a,action,p){
 const r=current(w,a)
 if(!r||r.picked==null)return
 r.used={t:w.t,action,p}
}
// A player, policy or duty can explicitly order a deposit. Retire the
// earmarked portion separately, including inside a mixed harvest.
export function returnSeedTrip(w,z,b,count){
 const a=z.a,r=current(w,a)
 if(!r||r.picked==null||r.returned!=null||r.used||!Number.isSafeInteger(count)||!(count>0&&count<=a.bag)||w.build[a.p]!==b||
   b?.kind!=='store'||(b.clan&&b.clan!==a.tribe))return false
 changeStock(w,b,1,'农牧退料',a.name)
 if(count>1)changeStock(w,b,count-1,'普通入仓',a.name)
 a.bag-=count
 r.returned=w.t
 if(z.action==='入仓'&&a.gear?.uses)a.gear.uses--
 return true
}

// Called after settlement and before the work/learning ledgers. A return
// consumes a genuine counter slot but grants no occupation or supply credit.
export function afterSeedTrip(w,z,before){
 const a=z.a,r=current(w,a)
 if(!r){
  if(w.river?.schema>=32)clearSlot(a,'seedTrip')
  return
 }
 const s=journal(a),bag=Array.isArray(before)?before[0]:before
 if(accounts(w)&&!held(w,a))timeSpent(w,r,a,z,before)
 if(a.from!=null&&a.p!==a.from){r.steps++;s.steps++}
 if(a.lastTransit?.t===w.t&&a.lastTransit.result==='排队'&&['入仓','取种','取饲料'].includes(z.action)){
  r.wait++;s.wait++
 }
 if(r.picked==null){
  if(r.phase!=='再看'&&(a.bag||w.t>r.until))clearSlot(a,'seedTrip')
  return
 }
 if(r.returned===w.t){
  if(z.stockBefore!=null)z.stockBefore++
  if(Array.isArray(before)&&before[0])before[0]--
  if(bag-a.bag===1||!bag){
   z.action=a.act='农牧退料';z.reason='退还没用上的粮，不计入收成'
   // Keep the ticket as 入仓 while waiting for service. Label only
   // the settled counter receipt, where the exact amount is known.
   const visit=a.lastTransit
   if(visit?.t===w.t&&visit.p===a.p&&visit.result==='完成'&&visit.delta===1){
    visit.action=z.action
    const last=w.traffic?.points?.[a.p]?.receipts?.[0]
    if(last?.t===w.t&&last.id===a.id&&last.life===a.life)last.action=z.action
   }
  }
  s.returned++;s.lastReturn=w.t
  if(r.filled){
   const why=r.via?.yes?'改送没能用上，这份粮还是退了回来':
    r.via?'原处已补，还有别处缺料，却把这份粮退了回来':'到时已经不缺，只好把刚领的粮退回'
   if(r.via){
    if(r.via.recheck){
     // Once the resident deliberately lets another worker go first, coming
     // back with the grain can be the correct decision. Check the site
     // only if it is still visible. An unseen outcome teaches nothing.
     const {p,action}=r.via.recheck
     const status=need(w,a,p,action)
     if(status==='full'){
      s.confirmed=(s.confirmed||0)+1
      r.why='退回时亲眼看见，备用的地方也已补足'
      revise(w,a,s,r.via,false,r.why)
     }else if(status==='need')revise(w,a,s,r.via,true,'退回时，备用的地方仍缺这一份粮')
    }else{
     if(r.via.yes)s.misses++
     revise(w,a,s,r.via,!r.via.yes,why)
    }
   }else if(!selective(w)||!contextual(w)||r.early)learnPause(w,a,s,r,why)
  }
  receipt(w,a,r,'退料',r.why||'没用上，原数退还')
  return
 }
 if(r.used?.t===w.t){
  s.used++
  const exact=r.used.p===r.target&&r.used.action===r.action
  if(r.via?.yes&&exact){s.rescued++;revise(w,a,s,r.via,true,'改送后，粮食用在了另一处')}
  else if(!r.via&&exact)revise(w,a,s,r.order,false,'这趟送到了，粮食用在原处')
  receipt(w,a,r,r.used.action,exact?r.via?.yes?'原处不缺，改送后用上了':'用在原先记下的地方':'改作其他农事')
  return
 }
 if(r.picked!==w.t&&(bag===0||!a.bag)){
  if(z.action==='进食'&&bag===1&&!a.bag){
   s.spent++;receipt(w,a,r,'自救','路上饿了，先用随身的粮食果腹')
  }else sundry(w,a,r,'路上失去或另用这份粮，未算送达')
 }
}
