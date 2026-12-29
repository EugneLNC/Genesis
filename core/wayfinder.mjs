// Two levels of learning. A learner writes a conditional rule *after* a
// witnessed failure. Decisions then use the accumulated rules. No map, actor
// id, or old destination is available to either program. Both round-trip as
// ordinary data in a save. The tick never evaluates text.
import {dist} from './web/land.js'
import {run} from './rules.mjs'
import {register} from './inquiry.mjs'
import {applied,resultOf} from './field-notes.mjs'

const keys=['turn','oldDepot','depot','barrier','oldNews','weak','otherDepot','fresh']
const words=['打算换路','原路去粮仓','眼下首选粮仓','曾在近处看见路不通','消息超过一天','已很饿','另知一座仓','另有新线索']
const choices=['照旧','沿路','找仓','求新']
const inputs=Array.from({length:256},(_,i)=>Object.fromEntries(keys.map((k,j)=>[k,!!(i&1<<j)])))
const describe=i=>words.filter((_,j)=>i&1<<j).join('、')||'途中，没有新消息'
const formula=({mask,value,how})=>keys.flatMap((k,j)=>mask&1<<j?[((value&1<<j)?'':'!')+'x.'+k]:[]).join(' && ')+' ? "'+how+'" : '
const source=rules=>'x => '+rules.map(formula).join('\n     ')+'"照旧"'
const preference=(rules,i)=>rules.find(c=>(c.mask&i)===c.value)?.how||'照旧'
const learn=x=>x.turn?['沿路','turn','depot','oldDepot']:x.otherDepot?['找仓','otherDepot','depot','oldNews']:x.fresh?['求新','fresh','weak']:['照旧']
const evidence=x=>x.otherDepot&&(x.barrier||x.oldNews||!x.depot)?['找仓','otherDepot','barrier','depot']:x.fresh?['求新','fresh','oldNews']:x.turn?['沿路','turn','barrier']:['照旧']
const caution=x=>x.fresh&&(x.oldNews||x.barrier)?['求新','fresh','oldNews','barrier']:x.turn&&x.oldDepot?['沿路','turn','oldDepot']:x.otherDepot?['找仓','otherDepot','weak']:['照旧']
const local=[learn,evidence,caution]
export const firstWay={id:0,kind:'辨路',name:'先往估计最近处',code:source([]),learnCode:learn.toString(),rules:[],method:0}
const current=(w,s)=>w.river.versions[s.v]||firstWay
// An offline branch can freeze one resident's current code without erasing
// any memories, provisions or other residents' new learning.
const held=(w,a)=>{
 const x=w.river?.holdWay
 return x&&w.offline&&(x.all||x.id===a.id&&x.life===a.life)
}
const usable=(w,a)=>w.river?.schema>=23&&!w.fixedRoutines&&a?.kind==='human'&&!a.dead&&a.wayfinding?.life===a.life

function encode(row){
 if(!Array.isArray(row)||row.length>6||!choices.includes(row[0]))throw Error('辨路学法需要返回 [选法,条件名…]')
 if(row[0]!=='照旧'&&row.length<2)throw Error('要写明今后在什么条件下才换路')
 let mask=0
 for(let k=1;k<row.length;k++){
  const j=keys.indexOf(row[k])
  if(j<0)throw Error('学法用了自己没有的线索')
  mask|=1<<j
 }
 return mask*4+choices.indexOf(row[0])
}
// Exhaust the boolean domain once. Neither a syntax error nor an unhandled
// combination in the model reply can crash the next journey.
// A model sometimes writes a direct selector instead of a list of clues.
// Derive its local sufficient conditions by dropping a feature only if *every*
// completion of the remaining features still gives the same answer. This is
// checked on all 256 rows, not inferred from names or a single example.
function inferClues(table,i){
 let mask=255
 for(let bit=7;bit>=0;bit--){
  const smaller=mask&~(1<<bit)
  if(table.every((choice,j)=>((i^j)&smaller)!==0||choice===table[i]))mask=smaller
 }
 // Never spread a constant answer to all future problems.
 return (mask||255)*4+table[i]
}
export function compileWay(code,details={}){
 if(typeof code!=='string'||!code.trim()||code.length>3000)throw Error('请用简短的同步函数写学法')
 const props=keys.map((k,j)=>k+':!!(i&'+(1<<j)+')').join(',')
 const rows=run('xs=>xs.map(i=>('+code+'\n)({'+props+'}))',inputs.map((_,i)=>i))
 if(!Array.isArray(rows)||rows.length!==inputs.length)throw Error('缺少学法')
 if(rows.some(r=>typeof r==='string')){
  const selectors=rows.map(r=>typeof r==='string'?choices.indexOf(r):encode(r)%4)
  if(selectors.includes(-1))throw Error('辨路只接受照旧、沿路、找仓或求新')
  details.derived=rows.filter(r=>typeof r==='string').length
  details.direct=rows.map(r=>typeof r==='string'?'1':'0').join('')
  return rows.map((r,i)=>typeof r==='string'?inferClues(selectors,i):encode(r))
 }
 return rows.map(encode)
}

const nameOf=(store)=>store?'粮仓':'野食'
const pick=(row,how)=>how==='沿路'?row.old:how==='找仓'?row.store:how==='求新'?row.fresh:row.base
const resolve=(row,how)=>pick(row,how)??row.base
// Collected in the normal perception loop. No additional lookups into the
// map beyond the resident's vision. Closed approaches are forgotten in a day.
export function optionsFor(w,a){
 const s=a.wayfinding
 return {last:s?.last&&s.last.t>=w.t-6?s.last.to:null,stores:[],news:[],blocked:[]}
}
export function addWay(b,m,candidate,d,seen){
 if(!candidate){
  if(b.blocked.length<4)b.blocked.push(m.p)
  return
 }
 if(candidate.p===b.last)b.old=candidate
 if(candidate.crop)return
 if(candidate.store)rank(b.stores,candidate,d)
 if(seen)rank(b.news,candidate,d)
}
function rank(list,candidate,d){
 if(!list.length||d<list[0].d)list.unshift({c:candidate,d})
 else if(list.length===1||d<list[1].d)list[1]={c:candidate,d}
 if(list.length>2)list.length=2
}
const alternative=(list,p)=>list[0]?.c.p!==p?list[0]?.c:list[1]?.c

export function considerWay(w,a,b,supply){
 if(!supply||supply.crop||a.duty||a.guide||a.project||supply.fromMark!=null)return supply
 const p=supply.p,old=b.old?.p!==p?b.old:undefined
 const store=alternative(b.stores,p),fresh=alternative(b.news,p)
 const s=a.wayfinding,prior=s?current(w,s):firstWay
 const close=dist(a.p,p)<=2
 let i=0
 if(old)i|=1
 if(old?.store)i|=2
 if(supply.store)i|=4
 if(s?.closed?.some(c=>c.p===p&&c.t>w.t-24))i|=8
 if(w.t-b.time>24)i|=16
 if(a.food<14)i|=32
 if(store)i|=64
 if(fresh)i|=128
 const how=close?'照旧':preference(prior.rules,i)
 const next=(how==='沿路'?old:how==='找仓'?store:how==='求新'?fresh:null)||supply
 const row={i,t:w.t,p:a.p,base:p,old:old?.p,store:store?.p,fresh:fresh?.p,
  to:next.p,how:next===supply?'照旧':how,v:prior.id,food:Math.floor(a.food),locked:close,kind:nameOf(next.store)}
 if(b.blocked.length)row.blocked=b.blocked
 const inherited=w.river.versions[prior.parent]
 if(!close&&inherited){
  const would=resolve(row,preference(inherited.rules,row.i))
  if(would!==row.to)row.previous=would
 }
 const why=row.how==='照旧'&&row.previous!=null?'上次改换目的地又折返，这回按路程估计走':next===supply?supply.why:'记住了上回折返，'+({沿路:'继续往原处走',找仓:'另找一座粮仓',求新:'先试刚看见的食物'})[how]
 return {...next,why,routeNote:row}
}

function record(list,item,n=6){
 list.push(item)
 if(list.length>n)list.shift()
 return item
}
const proof=x=>({t:x.t,p:x.p,i:x.i,base:x.base,old:x.old,store:x.store,fresh:x.fresh,to:x.to,how:x.how,food:x.food,kind:x.kind})
function lesson(program,row){
 const id=program.table?.[row.i]??encode(local[program.method](inputs[row.i]))
 // A bare abstention retires this case only. It must not erase unrelated wins.
 const mask=(id>>2)||255
 return {mask,value:row.i&mask,how:choices[id%4]}
}

// A second failure can contradict the induction rule itself. Fit the smallest
// discriminating conjunction consistent with this person's observed meals and
// failed alternatives. The failed destination is evidence, never a constant in
// either function. A newer direct sighting can invalidate an old failure.
const availability={沿路:1,找仓:64,求新:128,照旧:0}
const bits=i=>i.toString(2).split('1').length-1
const masks=Array.from({length:255},(_,i)=>i+1).filter(m=>bits(m)<=5).sort((a,b)=>bits(a)-bits(b)||a-b)

function fromEvidence(prior,s,row){
 const past=s.losses.filter(x=>x!==row&&x.end>=row.end-72)
 if(!past.length&&!s.meals.length)return
 const chose=resolve(row,preference(prior.rules,row.i))
 const preferred=lesson(prior,row).how
 const possible=[]
 for(const how of choices){
  const to=pick(row,how)
  if(to==null||to===row.to||to===chose)continue
  const good=s.meals.filter(x=>pick(x,how)===x.to)
  const avoid=past.filter(x=>pick(x,how)===x.to&&!good.some(g=>g.t>x.end&&g.i===x.i))
  const again=avoid.filter(x=>x.to===to&&x.end>=row.end-24)
  // Retiring an unsuccessful override is allowed. Do not keep reinstalling
  // the very same detour while both granaries are still being rechecked.
  if(again.length&&how!=='照旧'&&to!==row.fresh)continue
  const conflicts=s.meals.filter(x=>resolve(x,how)!==x.to&&resolve(x,preference(prior.rules,x.i))===x.to)
  const need=(how==='照旧'?availability[row.how]:availability[how])|4
  let best
  for(const mask of masks){
   if((mask&need)!==need)continue
   const match=x=>!((row.i^x.i)&mask)
   if(conflicts.some(match))continue
   const mistakes=avoid.filter(match).length
   const backed=good.filter(match).length
   // Never infer a preference for the same failed action in an identical
   // context. When a detour has repeatedly failed, withdraw that exception.
   if(how!=='照旧'&&mistakes&&avoid.some(x=>x.i===row.i))continue
   const clause={mask,value:row.i&mask,how}
   const rank=[mistakes,-backed,bits(mask),how===preferred?0:1,how==='求新'?0:1,mask]
   if(!best||earlier(rank,best.rank))best={clause,rank,backed,mistakes}
  }
  if(best)possible.push(best)
 }
 if(!possible.length)return
 const best=possible.reduce((a,b)=>earlier(a.rank,b.rank)?a:b)
 const {clause,backed,mistakes}=best
 const clues=keys.filter((_,j)=>clause.mask&1<<j)
 const pred=formula(clause).split(' ? ')[0]
 const branch='x => '+pred+' ? '+JSON.stringify([clause.how,...clues])+' :\n  ('
 const fallback=branch.length+prior.learnCode.length<2960&&(!prior.derived||prior.direct||prior.derived===256)?prior:firstWay
 const learnCode=branch+fallback.learnCode+'\n)(x)'
 if(learnCode===prior.learnCode)return
 const out=encode([clause.how,...clues])
 const hit=i=>(i&clause.mask)===clause.value
 const table=inputs.map((input,i)=>hit(i)?out:fallback.table?.[i]??encode(local[fallback.method](input)))
 // Recompute sufficient conditions for any surviving direct selectors.
 const direct=fallback.derived?table.map((_,i)=>!hit(i)&&(fallback.direct?.[i]==='1'||fallback.derived===256)?'1':'0').join(''):''
 if(direct){
  const selectors=table.map(x=>x%4)
  for(let i=0;i<table.length;i++)if(direct[i]==='1')table[i]=inferClues(selectors,i)
 }
 const derived=direct.split('1').length-1
 const count=table.filter((q,i)=>q!==(prior.table?.[i]??encode(local[prior.method](inputs[i])))).length
 if(!count)return {repeat:true}
 const inference={examined:past.length+1,wins:s.meals.length,backed,mistakes,count,
  signs:words.flatMap((k,j)=>clause.mask&1<<j?[(clause.value&1<<j?'':'并非')+k]:[]),
  chosen:clause.how,kept:fallback===prior}
 return {learnCode,table,inference,...(derived?{derived,direct}:{})}
}
function earlier(a,b){
 for(let j=0;j<a.length;j++)if(a[j]!==b[j])return a[j]<b[j]
 return false
}

function attempt(prior,program,s,row){
 const clause=lesson(program,row),to=resolve(row,clause.how)
 if(to===row.to||to===resolve(row,preference(prior.rules,row.i)))return {reason:'重看这次折返，目的地没变'}
 const rules=[clause,...prior.rules.filter(x=>x.mask!==clause.mask||x.value!==clause.value)].slice(0,6)
 if(s.meals.some(x=>x.i!==row.i&&resolve(x,preference(rules,x.i))!==x.to&&resolve(x,preference(prior.rules,x.i))===x.to))
  return {reason:'会放弃此前成功取粮的选择'}
 return {rules,to}
}
function adopt(w,a,s,row,program,decision,model){
 const prior=current(w,s),adopted=!!decision.rules
 const rules=decision.rules||prior.rules
 const v=register(w,{owner:a.id,kind:'辨路',life:a.life,tribe:a.tribe||0,source:model?'DeepSeek':'亲历',
  parent:prior.id,adopted,reject:decision.reason,name:model?.name||('再遇折返 · '+rules[0].how),
  why:model?.why||(program.inference?'这回'+row.why+'。重看最近几次经历，改用能分开成败的线索。':('往'+row.kind+'走又绕回了原处。'+(program.learnCode!==prior.learnCode?'旧的归纳又失手，换一组线索再试。':'下次只在相似处境试走另一条路。'))),
  ...program,code:source(rules),rules,trigger:row.end,cause:row,proposal:decision.to,
  revised:program.learnCode!==prior.learnCode,follow:{done:0,fed:0,failed:0,interrupted:0,changed:0,diff:0}})
 if(adopted){
  s.v=v.id;s.rewrites++
  if(v.revised)s.revisions++
 }
 return v
}
function learnFrom(w,a,s,row,why){
 const e=record(s.losses,{...proof(row),end:w.t,at:a.p,why})
 s.missed++
 if(held(w,a))return
 const prior=current(w,s)
 if(w.t-(prior.t??-100)<(s.rewrites>12?24:3)||s.meals.some(x=>x.i===row.i&&x.to===row.to&&x.t>row.t-48))return
 // Execute the current learner first. If its own revision just failed, test
 // alternative *induction programs* against the same failure and saved wins.
 const same={method:prior.method,learnCode:prior.learnCode,table:prior.table,derived:prior.derived,direct:prior.direct}
 const earlierMethod=w.offline&&w.river.firstLessons?.id===a.id&&w.river.firstLessons.life===a.life
 if(w.river.schema>=24&&!earlierMethod&&(s.meals.length||s.losses.some(x=>x!==e&&x.end>=e.end-72))){
  const fit=fromEvidence(prior,s,e)
  if(!fit)return
  const program=fit.repeat?same:fit
  const decision=attempt(prior,program,s,e)
  if(decision.rules)adopt(w,a,s,e,program,decision)
  return
 }
 const programs=local.map((f,method)=>({method,learnCode:f.toString()})).filter(p=>p.learnCode!==same.learnCode)
 if(row.how==='照旧')programs.unshift(same)
 else programs.push(same)
 for(const program of programs){
  const candidate=attempt(prior,program,s,e)
  if(!candidate.rules)continue
  adopt(w,a,s,e,program,candidate)
  break
 }
}
function finish(w,a,s,reason,key){
 const x=s.trip
 if(!x)return
 x.outcome=reason;x.end=w.t;x.at=a.p;x.status=key
 const v=w.river.versions[x.v]
 if(v){
  const f=v.follow
  f.done++;f[key]++
  f.last={t:x.t,end:w.t,what:reason,p:a.p}
  if(key==='fed'&&x.different)f.diff++
  if(x.different)resultOf(w,x.v,a.p,reason+'，过了 '+(w.t-x.t)+' 小时')
 }
 record(s.history,x,5)
 s.trip=undefined
 if(key==='fed')record(s.meals,proof(x),4)
 if(key==='failed'&&a.hp>0&&!reason.startsWith('途中死于'))learnFrom(w,a,s,x,reason)
}

// Commit a trace only after the move was actually executed. A sign, an explicit
// order, a day of rest or a place in a queue cannot count as trying a new way.
export function afterWay(w,z,startFood,startBag){
 const a=z.a
 if(!(w.river?.schema>=23)||w.fixedRoutines)return
 const row=z.routeNote
 if(!row&&!a.wayfinding?.last&&!a.wayfinding?.trip)return
 const direct=row&&row.p===a.from&&row.to===z.target&&z.emergency&&
  (z.action==='取粮'||z.action==='觅食')&&a.assistedAt!==w.t&&!z.policyChoice&&!z.farmJob
 const meal=a.food>startFood||a.bag>startBag
 let s=a.wayfinding
 if(s&&s.life!==a.life)return
 if(s?.trip){
  const x=s.trip
  if(direct&&a.p===x.to&&row.to===x.to&&meal&&(z.forageAt===x.to||z.storeAt===x.to))finish(w,a,s,'在选的地方吃到东西','fed')
  else if(meal||a.food>40||a.bag>0||a.guide||a.duty||a.project)finish(w,a,s,'途中另得补给或改接别的事','interrupted')
  else if(a.failedSupply?.p===x.to&&a.failedSupply.until>w.t)finish(w,a,s,'到达受阻，没拿到粮','failed')
  else if(w.t-x.t>=36)finish(w,a,s,'走了三十六小时仍未取到粮','failed')
 }
 if(meal||a.food>40||a.bag>0){
  if(s&&meal&&(z.forageAt===a.p||z.storeAt===a.p)){
   const x=s.history.at(-1)
   if(x&&!x.later&&x.status!=='fed'&&w.t-x.end<=36)
    x.later={p:a.p,t:w.t,kind:z.storeAt===a.p?'从仓里领到粮':'在别处找到野食'}
  }
  if(s)s.last=undefined
  return
 }
 if(!direct||a.p===a.from)return
 if(!s)s=a.wayfinding={life:a.life,v:0,closed:[],losses:[],meals:[],history:[],missed:0,rewrites:0,revisions:0}
 const last=s.last
 if(row.blocked)for(const p of row.blocked)record(s.closed,{p,t:w.t},5)
 const back=last&&last.t>=w.t-6&&last.p===a.p&&last.endP===a.from&&last.to!==row.to
 if(s.trip&&s.trip.to!==row.to)finish(w,a,s,back?'改道后又走回原格':'中途改道，尚未走到原处',back?'failed':'interrupted')
 else if(back&&!s.trip){
  const missed=[row,last].filter(r=>!r.locked&&(r.i&193)&&r.how==='照旧')
  // Prefer the misleading switch to a wild source over the recovery step.
  const culprit=missed.find(r=>r.i&8||r.i&2)||missed[0]
  if(culprit)learnFrom(w,a,s,culprit,'换了目标，却又走回原格')
 }
 if((row.how!=='照旧'||row.previous!=null)&&!s.trip&&row.v===s.v){
  const v=current(w,s),prior=w.river.versions[v.parent]||firstWay
  const different=resolve(row,preference(prior.rules,row.i))!==row.to
  v.follow.changed++
  const previous=resolve(row,preference(prior.rules,row.i))
  s.trip={...proof(row),v:v.id,previous,different}
  if(different){
   v.follow.newChoices=(v.follow.newChoices||0)+1
   applied(w,v.id,row.p,row.how==='照旧'?'这次留在原路，放弃上一版的绕行':'放弃了眼下首选，'+row.how+'去找'+row.kind)
  }
 }
 s.last={...proof(row),locked:row.locked,endP:a.p}
}
export function wayDeath(w,a,why){
 const s=a.wayfinding
 if(usable(w,a)&&s.trip)finish(w,a,s,'途中死于'+why,why==='饥饿'?'failed':'interrupted')
}

export function wayfinderDiff(v,prior=firstWay){
 let changed=0,revised=0
 const examples=[]
 for(let i=0;i<inputs.length;i++){
  const before=preference(prior.rules,i),after=preference(v.rules,i)
  if(before!==after)changed++
  if(lesson(v,{i}).how!==lesson(prior,{i}).how||lesson(v,{i}).mask!==lesson(prior,{i}).mask)revised++
  if(i===v.cause.i)examples.push({t:v.cause.t,case:describe(i),before,after})
 }
 return {all:inputs.length,changed,revised,examples}
}
export function wayfinderJob(w,a){
 if(!usable(w,a)||held(w,a)||a.guide||a.duty||a.project)return
 const s=a.wayfinding,last=s.losses.at(-1)
 if(!last||s.trip||last.end<=s.checked||w.t-last.end>144||w.t<s.pause)return
 const v=current(w,s)
 if(!s.losses.some(x=>x.end>=w.t-144&&example(x,v).other.length))return
 return {role:'辨路',id:a.id,life:a.life,tribe:a.tribe||0,t:last.end,p:last.p,v:v.id,
  impact:Math.min(85,22+(a.food<15?20:0)+s.missed*4)}
}
function student(w,job){
 const a=w.people[job.id-1],now=wayfinderJob(w,a)
 if(!now||now.life!==job.life||now.t!==job.t||now.v!==job.v)throw Error('已换了寻粮路线或本人处境有变，保留当下判断')
 return a
}
function example(row,v){
 const choicesAt=choices.filter(c=>pick(row,c)!=null&&pick(row,c)!==row.to&&resolve(row,preference(v.rules,row.i))!==pick(row,c))
 return {t:row.t,signs:inputs[row.i],actual:row.how,current:preference(v.rules,row.i),other:choicesAt,reason:row.why}
}
export function wayfinderPrompt(w,job){
 const a=student(w,job),s=a.wayfinding,v=current(w,s)
 return ['你是寻找食物的居民。重写一段归纳程序，每次自己走错后都会运行它，并把结果写成以后遇到类似情况时选路的规则。只回复 JSON {"name":"学法短名","why":"依据和风险","code":"x=>..."}。x 均为布尔值。'+keys.map((k,j)=>k+' '+words[j]).join('，')+'。必须返回数组，例如 x=>x.turn&&x.oldDepot?["沿路","turn","oldDepot"]:["照旧"]。第一项是沿路(继续上一目标，需turn)、找仓(另投粮仓，需otherDepot)、求新(另试新见食物，需fresh)或照旧。之后选1到5个布尔字段名，未来遇到这些字段值相同的处境才采用第一项建议，照旧允许不选字段。最近的折返在losses末尾，有other时应从中选一个，不要把当前条件误当成过去失败时的条件。把失败那一行代入你的 code 复核，避免重走失败目的地、保护成功经验。不得编造新地点、指定坐标、跳过路程，无法保证远处有粮。',JSON.stringify({trait:a.trait,learn:v.learnCode,rules:v.code,losses:s.losses.map(row=>example(row,v)),meals:s.meals.map(row=>example(row,v)),follow:v.follow,feedback:s.feedback})]
}

export function acceptWayfinder(w,job,reply,x){
 const a=student(w,job),s=a.wayfinding,prior=current(w,s)
 const details={}
 const program={learnCode:reply.code,table:compileWay(reply.code,details),...details}
 const events=s.losses.slice().reverse()
 let e=events[0],decision=attempt(prior,program,s,e)
 for(const other of events.slice(1)){
  if(decision.rules)break
  if(other.end<w.t-144)continue
  const trial=attempt(prior,program,s,other)
  if(trial.rules){decision=trial;e=other;break}
 }
 if(!wayfinderDiff({...prior,...program,cause:e},prior).revised)decision={reason:'归纳方法没有改变'}
 const v=adopt(w,a,s,e,program,decision,{name:String(reply.name||'重新辨路').slice(0,30),why:String(reply.why||'重看一次折返').slice(0,320)})
 x.codeVersion=v.id;x.adopted=v.adopted
 if(!v.adopted){
  x.reason=v.reject
  s.feedback={t:w.t,v:v.id,why:v.reject}
 }
}
export function finishWayfinder(w,job){
 const a=w.people[job.id-1],s=a?.wayfinding
 if(!usable(w,a)||a.life!==job.life||s.checked>=job.t)return
 s.checked=job.t;s.pause=w.t+24
}
export function viewWayfinder(a){
 const s=a.wayfinding
 if(!s||s.life!==a.life||!s.missed)return
 return {v:s.v,missed:s.missed,rewrites:s.rewrites,revisions:s.revisions,
  losses:s.losses.slice(-3).map(x=>({...x,signs:describe(x.i)})),trip:s.trip,history:s.history}
}
