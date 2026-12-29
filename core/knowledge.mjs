// Optional personal diary of a *replayed* decision. It lives only in
// this simulator process and is never attached to a save or social memory.
const witnesses=new WeakMap()
export function recallChoices(w,id,life,record){witnesses.set(w,{id,life,...record})}
import {considerTurn} from './scouting.mjs'
import {offerTurn} from './opportunity.mjs'
import {exploreView} from './exploring.mjs'
import {clearSlot} from './roster.mjs'
import {log,run,policyAction} from './rules.mjs'
import {incident} from './review.mjs'
import {dist,valid,season,near} from './web/land.js'
import {ground,walkCost} from './atlas.mjs'
import {bond,relation} from './social.mjs'

const space=a=>Math.max(0,3+(a.gear?.uses?a.gear.extra:0)-a.bag)
export const publicStore=(a,m)=>m.k==='house'&&(m.building==='store'||!m.building&&m.stock!=null)&&(!m.clan||m.clan===a.tribe)
function actions(w,a,m){
 const k=m.k,c=w.custom[k],out=[]
 if(k==='bean'||c?.food)out.push('觅食')
 if(k==='water'||c?.water)out.push('饮水')
 if(k==='fire'||k==='house'||c?.warm)out.push('避寒')
 if(k==='tree')out.push('采木')
 if(k==='rock')out.push('采石')
 if(publicStore(a,m)){
  out.push('入仓')
  if(m.stock>0&&(!w.river||!m.how))out.push('取粮')
 }
 return out
}

// Age and inventory are properties of a sighting. A report never refreshes them.
export function seen(w,a,others){
 const sites=a.memory.map(m=>({p:m.p,k:m.building||m.k,d:dist(a.p,m.p),stock:m.stock,
  age:w.t-m.t,source:m.source||0,origin:m.origin||m.source||0,actions:actions(w,a,m)}))
 const peers=others.filter(b=>b.kind==='human'&&!b.dead&&b!==a&&dist(a.p,b.p)<=5)
  .map(b=>({id:b.id,d:dist(a.p,b.p),p:b.p,food:Math.round(b.food),bag:b.bag,space:space(b),trust:relation(a,b).trust}))
  .sort((a,b)=>a.d-b.d).slice(0,8)
 const view={sites,peers,p:a.p,space:space(a),exchange:a.exchange||null}
 if(w.river||w.terrainTrial){
  const glimpse=p=>{
   const k=ground(w,p)
   return {p,land:k.name,march:w.river?walkCost(w,p):k.march,guard:k.guard,grain:k.grain,road:!!w.river?.roads[p],queue:w.traffic?.points[p]?.queue.length||0}
  }
  view.here=glimpse(a.p)
  view.nearby=near(a.p).map(glimpse).filter(m=>m.march>0)
  for(const site of sites)if(site.d<=(a.sight||4))Object.assign(site,glimpse(site.p))
  if(w.river?.schema>=37||w.terrainTrial>=37)exploreView(w,a,view,others)
  view.crossings=(a.fordReports||[]).filter(m=>w.t-m.t<=144).map(m=>({
   p:m.p,age:w.t-m.t,heard:!!m.by,own:a.id===m.id&&m.life===a.life,lost:m.lost+m.cargo,hurt:m.hurt
  }))
 }
 return view
}

export function decidePlan(w,a,others,e,options,opponent=null){
 const offer=w.river?.schema>=54?offerTurn(w,a):null
 if(w.river?.schema>=60&&offer){
  offer.need=Number(a.food<22)+2*Number(a.water<22)
  offer.opponent=!!opponent
 }
 const plan=readDecision(w,a,others,e,options,opponent,offer)
 if(offer)offer.available=!!(plan||opponent)
 return plan
}
function readDecision(w,a,others,e,options,opponent,offer){
 const ctx=seen(w,a,others)
 if(w.river?.schema>=47||w.terrainTrial>=47){
  ctx.challenge=!!opponent
  const foes=others.filter(b=>{
   if(b.dead||dist(a.p,b.p)>(a.sight||4))return false
   if(b===opponent)return true
   const r=a.links?.[b.id]
   return r?.enemyLife===b.life&&r.hurt>0&&w.t>=r.hurt&&w.t-r.hurt<=24
  })
  ctx.inSight=foes.length>0
  if(ctx.inSight)for(const view of [ctx.here,...ctx.nearby])view.separation=Math.min(...foes.map(b=>dist(view.p,b.p)))
  if(w.river?.schema>=48||w.terrainTrial>=48)ctx.separation=ctx.here.separation??null
 }
 const input={...ctx,food:a.food,water:a.water,hp:a.hp,age:a.age,season:season(w.t),cold:e.cold||0,
  bag:a.bag,wood:a.wood,stone:a.stone,choices:{探索:1,...Object.fromEntries(Object.entries(options)
   .filter(([,p])=>valid(p)).map(([k,p])=>[k,dist(a.p,p)]))},
  trait:a.trait,goal:a.mind?.goal||'',mood:a.mind?.mood||'',last:a.act,state:a.policy.state||{}}
 let output=run(a.policy.code,input)
 const witness=witnesses.get(w)
 if(witness?.id===a.id&&witness.life===a.life&&witness.version===a.method){
  witness.rows?.push({input,output,at:w.t})
  if(witness.omit?.has(w.t))output={action:'默认'}
  // A private rehearsal may change just one fork in the road. The
  // alternative has to be in this traveller's own visible choices.
  const fork=witness.fork
  if(fork?.at===w.t&&output?.action==='探路'&&output.target===fork.before&&
    input.nearby?.some(q=>q.p===fork.next&&q.fresh!=null))
   output={...output,target:fork.next}
 }
 const action=policyAction(output),target=output?.target
 if(offer&&action==='默认')offer.delegated=true
 if(action==='避战'&&ctx.inSight&&ctx.nearby.some(q=>q.p===target&&q.separation>0))
  return {action,target,decision:output}
 if(opponent||action==='避战')return
 if(action==='默认'){
  // A deliberate handoff can end a private plan. It neither earns a
  // practice credit nor converts the next instinctive action into a lesson.
  if((w.river?.schema>=39||w.terrainTrial>=39)&&output?.state)a.policy.state=output.state
  const trial=w.trialStats
  if(trial?.id===a.id&&trial.life===a.life&&trial.auditChoice){
   trial.delegated++
   if(trial.focus&&trial.focus.version===a.method)trial.focus.delegated++
  }
  return
 }
 if(action==='探路'){
  if(!ctx.nearby?.some(m=>m.p===target&&m.fresh!=null))return
  return considerTurn(w,a,ctx,target)??{action,target,decision:output}
 }
 if(action==='前往'){
  if(!ctx.sites.some(m=>m.p===target)&&!ctx.peers.some(b=>b.p===target)&&!ctx.nearby?.some(m=>m.p===target))return
  return {action,target,decision:output,cooperate:true}
 }
 if(['等待','邀请','交接','取消'].includes(action)){
  if(a.kind!=='human')return
  const id=output.peer??a.exchange?.peer
  const partner=others.find(b=>b.id===id&&b.kind==='human'&&b!==a&&!b.dead&&dist(a.p,b.p)<=2)
  if(action==='邀请'&&(!partner||a.exchange||!a.bag))return
  if(action==='交接'&&(a.exchange?.stage!=='送出'||a.exchange.peer!==id||!partner))return
  if(action==='取消'&&!a.exchange)return
  return {action,target:a.p,decision:output,partner,cooperate:true}
 }
 if(target!=null&&action!=='探索'){
  if(!ctx.sites.some(m=>m.p===target&&m.actions.includes(action))&&!(action==='进食'&&target===a.p&&a.bag))return
  return {action,target,decision:output}
 }
 if(action==='探索'||valid(options[action]))return {action,target:options[action],decision:output}
}

function report(w,a,type,text,detail){
 a.stories.unshift([w.t,text])
 if(a.stories.length>18)a.stories.pop()
 const event=log(w,a.name+' · '+text,a.id,type,a.p)
 event.detail={life:a.life,...detail}
}

export function checkPromise(w,a){
 const x=a.exchange
 if(x&&(w.t>x.until||x.stage==='运送'&&!a.bag)){
  clearSlot(a,'exchange')
  if(x.stage!=='运送'){
   report(w,a,'outcome','未能按时交接，解除约定',x)
   if(w.epoch)incident(w,a,'交接失约',{peer:x.peer,detail:x.stage+' · 与 #'+x.peer+' 约定交接 '+x.quantity+' 份粮，超时未交接',keep:true,penalty:30,seq:w.eventNo})
  }
 }
}

export function respond(w,a,others,store){
 const x=a.exchange
 if(!x)return
 if(x.stage==='接应'){
  const b=others.find(b=>b.id===x.peer&&b.life===x.life&&!b.dead)
  if(!b)return
  return {action:dist(b.p,a.p)>1?'前往':'等待',target:b.p,cooperate:true,reason:'答应接应 '+b.name}
 }
 if(x.stage==='运送'&&a.bag&&valid(store))return {action:'入仓',target:store,reason:'把同伴交来的粮食送到记得的粮仓'}
}

// A plan can request help, never mutate another actor. Both parties' current
// lives, agreement and actual carrying capacity are checked again on handoff.
export function exchange(w,z,advance){
 const {a,partner:b,action}=z,x=a.exchange
 if(action==='前往'){advance(w,a,z.target,0);return}
 if(action==='等待')return
 const matched=b&&!b.dead&&x?.peer===b.id&&x.life===b.life&&b.exchange?.peer===a.id&&b.exchange.life===a.life
 if(action==='取消'){
  if(matched)clearSlot(b,'exchange')
  clearSlot(a,'exchange')
  return
 }
 if(!b||b.dead||dist(a.p,b.p)>2)return
 if(action==='邀请'){
  const r=relation(b,a)
  const quantity=Math.min(a.bag,z.decision.quantity||a.bag,space(b))
  const willing=!a.exchange&&!b.exchange&&quantity&&b.age>=40&&b.hp>=55&&b.food>=50&&b.water>=30&&
   !b.guide&&!b.project&&!b.load&&r.hate<30&&r.trust>=(b.trait==='互助'?30:50)
  if(!willing){
   report(w,a,'trade',b.name+' 目前不愿或无法接应',{peer:b.id,accepted:false})
   return
  }
  const until=w.t+4
  a.exchange={peer:b.id,life:b.life,stage:'送出',until,quantity}
  b.exchange={peer:a.id,life:a.life,stage:'接应',until,quantity}
  report(w,a,'trade',b.name+' 同意接应，约好交接 '+quantity+' 份粮',a.exchange)
  return
 }
 if(!matched||x.stage!=='送出'||b.exchange.stage!=='接应'||w.t>x.until||dist(a.p,b.p)>1||
   b.hp<40||b.food<35||b.water<20||b.load||b.project||b.guide)return
 const qty=Math.min(a.bag,x.quantity,z.decision.quantity??x.quantity,space(b))
 if(!qty)return
 a.bag-=qty;b.bag+=qty
 if(a.load){b.load=a.load;if(!a.bag)clearSlot(a,'load')}
 clearSlot(a,'exchange')
 b.exchange={...b.exchange,stage:'运送',at:w.t,until:w.t+16,quantity:qty}
 z.handoff=qty
 b.receipt={t:w.t,quantity:qty}
 bond(w,b,a,3,4,0,'接力运粮')
 report(w,a,'trade','当面交给 '+b.name+' '+qty+' 份粮',{peer:b.id,quantity:qty})
 report(w,b,'trade','接过 '+a.name+' 的 '+qty+' 份粮',{peer:a.id,quantity:qty})
}

const confidence=(a,b)=>Math.min(95,Math.max(0,relation(a,b).trust+(a.trait==='探索'?16:a.trait==='互助'?12:-8)
 -(a.policy?.practiced?12:0)+(a.shortages?.food||a.shortages?.water?10:0)))

export function hearPolicy(w,a,b){
 if(w.fixedRoutines)return
 // Corrections also travel only at a meeting. Personal counterevidence wins.
 if(a.beliefs)for(const fact of a.beliefs){
  if(fact.from!==b.id||fact.stage==='已更正'||fact.retracted||
    !(b.retracted===fact.version||b.beliefs?.some(x=>x.stage==='已更正'&&x.version===fact.version)))continue
  fact.retracted=w.t
  fact.confidence=Math.max(0,fact.confidence-30)
  fact.why='听到 '+b.name+' 更正原说法'
  if(fact.stage!=='已验证'){
   fact.stage='已更正'
   if(a.consider?.version===fact.version)clearSlot(a,'consider')
   if(a.method===fact.version)a.withdraw=fact.version
  }
  report(w,a,'reflection',fact.why+' · '+fact.name,fact)
 }
 const p=b.policy
 if(!p||p.off||!p.practiced||!p.uses||b.method===a.method||p.from===a.id||!p.code||p.since===w.t)return
 const list=a.beliefs??=[]
 const previous=list.find(x=>x.version===b.method)
 // A neighbour can bring back a much older idea through any number of
 // intermediaries. Recognition uses only the cited author and life. A
 // genuinely revised program has its own author and version.
 const echo=w.river?.schema>=66&&p.origin===a.id&&p.originLife===a.life
 const trust=confidence(a,b),willing=!echo&&trust>=50&&!a.consider&&!a.evidence&&!a.guide&&!a.project&&(!a.fallback||a.policy?.practiced)
 if(previous&&(previous.stage!=='存疑'||!willing&&!echo))return
 const fact=previous||{}
 Object.assign(fact,{version:b.method,name:p.name,from:b.id,teacher:b.name,teacherLife:b.life,source:p.origin||b.id,
  originLife:p.originLife??b.life,confidence:trust,t:w.t,stage:willing?'想试':'存疑',
  why:'与 '+b.name+' 交谈，信任 '+relation(a,b).trust+'，自己偏向'+a.trait,uses:0})
 if(echo){
  fact.stage='旧法回流'
  fact.why='听到 '+b.name+' 又讲起自己写过的办法。转述没有带来新的改法，先保留现在的选择。'
  // Trust in the speaker isn't fresh evidence for adopting my old program.
  fact.confidence=0
  const owner=w.reviewRuns?.[b.method]
  if(owner?.person===a.id&&owner.life===a.life){
   owner.returned??={t:w.t,from:b.id,teacher:b.name,current:a.method}
  }
 }
 if(!previous)list.unshift(fact)
 if(list.length>8)list.splice(list.findLastIndex(x=>x.version!==a.method&&x.version!==a.consider?.version),1)
 report(w,a,'share','听 '+b.name+' 说起「'+p.name+'」 · '+fact.stage,fact)
 // Only the program is transmissible. No state, recipe, private summary or coordinates.
 if(willing)a.consider={version:b.method,code:p.code}
}

export function tryLesson(w,a,startWatch){
 const c=a.consider
 if(!c||w.fixedRoutines||a.evidence||a.hp<=0||a.guide||a.project||a.fallback&&!a.policy?.practiced)return
 clearSlot(a,'consider')
 const fact=a.beliefs?.find(x=>x.version===c.version&&x.stage==='想试')
 if(!fact||a.method===c.version)return
 fact.stage='试用'
 const previous=a.policy?.name||'本地本能'
 if(a.policy&&!a.policy.off)a.fallback={policy:a.policy,method:a.method}
 a.policy={code:c.code,name:fact.name,origin:fact.source,originLife:fact.originLife,from:fact.from,since:w.t,state:{},uses:0,
  summary:'试用 '+fact.teacher+' 分享的办法'}
 a.method=c.version
 startWatch(w,a,fact.name,previous,a.policy.summary,'同伴',c.version)
}

export function withdrawPolicy(a){
 a.retracted=a.method
 a.policy.off=true
 if(a.fallback){a.policy=a.fallback.policy;a.method=a.fallback.method;clearSlot(a,'fallback')}
}
export function assessLesson(w,a,run,failed=false){
 const p=a.policy
 if(!p||w.fixedRoutines||a.method!==run.version||!['同伴','AI'].includes(run.source))return
 const fact=a.beliefs?.find(x=>x.version===run.version)
 if(!failed&&(!run.applied||p.off||fact?.stage==='已更正'))return
 const bad=failed||a.hp<=0||run.after.low>run.before.low+4||run.after.dry>run.before.dry+4
 if(!bad&&!run.successes){
  if(fact)fact.why='已尝试，尚未看到实际补给、交接或生产成果'
  return
 }
 if(fact){
  fact.stage=bad?'已更正':'已验证'
  fact.uses=p.uses||0
  fact.why=bad?'亲自试用时失败或陷入危险':'亲自完成补给、交接或生产 '+run.successes+' 次'
  fact.confidence=bad?10:Math.min(100,fact.confidence+20)
  report(w,a,'reflection','「'+p.name+'」'+fact.stage+' · '+fact.why,fact)
 }
 if(bad){
  withdrawPolicy(a)
 }else{
  p.practiced=true
 }
}
