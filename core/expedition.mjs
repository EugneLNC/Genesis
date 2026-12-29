import {applied,resultOf} from './field-notes.mjs'
import {dist,hash} from './web/land.js'
import {register,advice,method} from './inquiry.mjs'
import {log,run} from './rules.mjs'
import {incident} from './review.mjs'
import {fieldLearning,fieldRules,formation,prepareField,fieldWitness,fieldReport} from './campaign-field.mjs'
import {terrainLearning,terrainRules,returnedRoute,routeSigns,tactical} from './campaign-tactics.mjs'
import {schoolLearning,schoolRules,trialFor,checkScout,openTrial,expireTrial,holdCouncil,schoolProgram} from './campaign-school.mjs'
const army=k=>['袭仓','出征','驰援'].includes(k)
const vocation=m=>army(m.kind)?'军队':m.payment?'商队':null
const fresh=x=>x.food>=44&&x.hp>=48
const local=(a,g)=>!a.dead&&a.tribe===g.id&&dist(a.p,g.p)<=8
export function ring(arr,x,n=36){arr.push(x);if(arr.length>n)arr.splice(0,arr.length-n);return x}
export const versionFor=(w,g,k)=>w.river.versions[g?.school?.[k]]
export const organized=w=>w.river?.schema>=8&&w.river.play!=='sandbox'
const features=['stale','far','weak','opposed','hostile','short','office']
const rows=Array.from({length:128},(_,i)=>Object.fromEntries(features.map((k,n)=>[k,!!(i&(1<<n))])))
const legacy=rows.slice(0,64).map(({office,...x})=>x)
const terrainRows=[0,1,2,3].flatMap(i=>rows.map(x=>({...x,rough:!!(i&1),exposed:!!(i&2)})))
const index=x=>features.reduce((n,k,i)=>n+(x[k]?1<<i:0),0)+(x.rough?128:0)+(x.exposed?256:0)
const rules={
 斥候:['stale','先遣一人核实，主力暂缓'],
 结伴:['hostile','多带一位伙伴或让走得快的人在安全处等落后的同伴'],
 留守:['office','把负责批粮的人留在本地，从其他志愿者中另选队员'],
 轻装:['far','带上往返干粮'],
 改选:['weak','改派体健且同意的人'],
 和议:['opposed','反对者多时暂缓集结'],
 退路:['short','后方粮少时不掏空种粮'],
 会签:[null,'批粮人缺席先等两时，再由未随军的乡亲表决改派，原有额度照旧'],
 候粮:[null,'没有余粮先候粮，等至多四时，仍然不吃种粮'],
 ...fieldRules,...terrainRules,...schoolRules
}
const explanation=(kind,expanded)=>kind==='结伴'&&!expanded?'有危险时带同行者':rules[kind][1]
const officeOrder=k=>k==='会签'||k==='候粮'
const fieldOrder=k=>Object.hasOwn(fieldRules,k)||tactical(k)
const standing=k=>officeOrder(k)||Object.hasOwn(fieldRules,k)
// Save a single bitset per combination, only for orders which actually
// use the new terrain flags. The bit positions are part of the save format.
const bits=['斥候','结伴','留守','轻装','改选','和议','退路','会签','候粮','分哨','分粮','整队','收兵','借道','依险','小队']
const mask=xs=>xs.reduce((i,x)=>i|(1<<bits.indexOf(x)),0)
export function teamAt(v,i){
 if(!v?.table?.length)return []
 const cell=v.table[i%v.table.length]
 return typeof cell==='number'?bits.filter((k,j)=>cell&(1<<j)):cell||[]
}
function compact(table){
 if(table.length!==512)return table
 const encoded=table.map(mask)
 if(encoded.every((v,i)=>v===encoded[i%128]))return table.slice(0,128)
 return encoded
}
export function compileTeam(code,extended=false,supply=extended,field=supply,terrain=false,school=false){
 const full=extended&&field&&supply&&terrain
 const inputs=full?terrainRows:extended?rows:legacy
 if(typeof code!=='string'||code.length>2900)throw Error('请精简队伍程序')
 const evaluate=xs=>run('xs=>xs.map(x=>('+code+'\n)(Object.assign(Object.values(x),x)))',xs)
 const results=full?[0,128,256,384].flatMap(i=>evaluate(inputs.slice(i,i+128))):evaluate(inputs)
 const limit=supply?(field?full?school?bits.length:15:13:9):extended?features.length:6
 if(!Array.isArray(results)||results.length!==inputs.length||results.some(row=>!Array.isArray(row)||row.length>limit||row.some(k=>typeof k!=='string'||!Object.hasOwn(rules,k)||!extended&&k==='留守'||!supply&&standing(k)||!field&&fieldOrder(k)||!full&&tactical(k)||!(school&&full)&&Object.hasOwn(schoolRules,k))))throw Error('队伍决策必须返回可执行的分工列表')
 return compact(results.map(row=>[...new Set(row)]))
}
const synthesize=steps=>({
 code:'x => [\n'+steps.map(k=>standing(k)?'  "'+k+'"':'  ...(x.'+rules[k][0]+' ? ["'+k+'"] : [])').join(',\n')+'\n]',
 table:compact((steps.some(tactical)?terrainRows:steps.includes('留守')||steps.some(fieldOrder)?rows:legacy).map(flags=>steps.filter(k=>standing(k)||flags[rules[k][0]])))
})
function testimony(w,g,m){
 if(m.campaign&&fieldLearning(w))return fieldWitness(w,g,m)
 const witness=m.ids.map(id=>w.people[id-1]).find(a=>local(a,g))
 if(witness)return {id:witness.id,how:'亲自回营'}
 const seen=g.members.map(id=>w.people[id-1]).find(a=>local(a,g)&&m.ids.some(id=>dist(w.people[id-1].p,a.p)<=4))
 return seen?{id:seen.id,how:'在营地目击'}:{id:g.speaker||0,how:'委托到期未收到回报'}
}
function update(w,g,k,row,steps,title,why,ai){
 const prior=versionFor(w,g,k)
 const v=register(w,{kind:k,owner:g.id,tribe:g.id,name:title,why,parent:prior?.id||0,source:ai?'DeepSeek':'队伍复盘',
  evidence:[row.id],steps,...(ai||synthesize(steps))})
 if(k==='军队'&&fieldLearning(w)&&steps.some(fieldOrder)){
  v.origins=Object.fromEntries(steps.filter(fieldOrder).map(k=>[k,prior?.origins?.[k]||{k,id:row.id,t:row.t}]))
  if(terrainLearning(w)&&row.campaign?.recheck&&v.table.length===512)
   v.recheck={t:row.t,flags:{...row.campaign.recheck}}
 }
 ;(g.school??={})[k]=v.id
 row.revision=v.id
 log(w,g.name+'的'+k+'修订了出行办法。'+title,0,'doctrine',g.p).detail={clan:g.id,v:v.id,mission:row.id}
 return v
}
function amend(w,g,row,prior,edit){
 const p=schoolProgram(w,prior,edit,teamAt)
 if(!p)return
 const account=edit.samples.map(x=>'#'+x.id).join('、')
 const why=account+' 的回报相符。'+(edit.cut?'停用 #'+edit.cut+' 的这条分工。':'改用'+edit.add.join('、')+'。')
 const v=update(w,g,'军队',row,uniqSteps(p.table),edit.when+'，'+edit.name,why,{code:p.code,table:compact(p.table)})
 v.source='军议复核'
 v.foundation=p.foundation;v.amendments=[...p.amendments,v.id]
 v.amendment={...edit,changed:p.n}
 v.evidence=edit.samples.map(x=>x.id)
 row.campaign.lesson=why
 return v
}
const uniqSteps=table=>[...new Set(table.flat())]
export function teamPrompt(w,g,k){
 const extra=organized(w)
 const supply=extra&&w.river.schema>=15&&k==='军队'
 const field=supply&&fieldLearning(w)
 const terrain=field&&terrainLearning(w)
 const actions=Object.entries(rules).filter(([k])=>(extra||k!=='留守')&&(supply||!standing(k))&&(field||!fieldOrder(k))&&(terrain||!tactical(k))&&(terrain&&schoolLearning(w)||!Object.hasOwn(schoolRules,k)))
 const rows=w.river.teams.filter(v=>v.from===g.id&&v.role===k&&!v.unconfirmed).slice(-6)
 const reports=rows.map(r=>{
  const c=field&&r.campaign
  return {id:r.id,...(terrain?{kind:r.kind}:{}),flags:r.flags,what:r.report,ok:r.ok,orders:r.orders,...(supply&&r.supply?{food:r.supply}:{}),
   ...(c?{march:{estimate:c.route.hours,elapsed:c.arrival?c.arrival-c.left:undefined,packed:c.packed,ate:c.meals,post:c.posted,
    returned:c.refund,rear:c.watch?.state,action:c.action,lesson:c.lesson,...(terrain?{delay:c.rest,hurt:c.hurt,
     ground:c.blow?.terrain,recheck:c.recheck,turns:c.turns,covered:c.sheltered}:{})}}:{})}
 })
 const signs=terrain?'、rough 同路上次确有跋涉、exposed 同仓上次亲见交锋受伤。用 march.recheck 代替旧 flags 复测最后一次失利（若无则用 flags）。借道需有该路草图，依险只在出征或袭仓时有效。不要抹掉其他情形中已验证的分工':''
 return ['为虚构聚落的'+k+'改写决策程序。只根据本地可用回报和先前方法，给出简短中文说明与纯同步 JS 箭头函数 x=>[...]。x 只有布尔值 stale目标消息陈旧、far路远、weak带队人虚弱、opposed反对者占优、hostile敌情、short家里缺粮'+(extra?'、office守仓人也自愿出发（可能无人批粮）':'')+signs+'。'+(w.river.schema>=47?'运行时只有上述布尔量组成的一个扁平对象，x.stale 等已经是引擎取出的复测值。不能写 x.flags、x.march 或 x.recheck。返回一层数组，推荐 x=>{const a=[];if(x.far)a.push("结伴");return a} 这种写法。不要返回嵌套数组。':'')+'每种情况返回字符串数组，按需组合以下分工，也可返回空数组。prior 是当前办法。必须让最后一次失败时的 '+(terrain?'复测条件':'flags')+' 触发与 prior 不同的分工；若已派斥候仍然失败，请考虑调整结伴、选人、携粮或是否出发。不得返回其他分工。'+JSON.stringify(Object.fromEntries(actions.map(([k])=>[k,explanation(k,extra)])))+'。只输出JSON {name,why,code}。',JSON.stringify({local:g.name,prior:versionFor(w,g,k)?.code||'x => []',reports})]
}
export function acceptTeam(w,g,k,reply){
 const last=w.river.teams.findLast(row=>row.from===g.id&&row.role===k&&!row.ok&&!row.unconfirmed)
 if(!last||!g.members.length)throw Error('本地没有可复核的任务失利')
 const field=fieldLearning(w)&&k==='军队',terrain=field&&terrainLearning(w)
 const compile=code=>compileTeam(code,organized(w),organized(w)&&w.river.schema>=15&&k==='军队',field,terrain,terrain&&schoolLearning(w))
 const before=versionFor(w,g,k)
 let table,code=reply.code,repair
 try{table=compile(code)}
 catch(e){
  if(!(w.river.schema>=47)||!e.message.includes('可执行的分工列表'))throw e
  // Arrays returned by conditional list expressions are a common slip.
  // Only unwrap a single layer. All results must still pass the original
  // whitelist, size limit and identical 64/128/512-state re-examination.
  code='x=>{const a=('+reply.code+'\n)(x);return Array.isArray(a)?a.flat(1):a}'
  try{table=compile(code)}catch{throw e}
  repair={submitted:reply.code,repair:'展开一层嵌套分工，重新核过每种处境'}
 }
 const flags=(terrain&&last.campaign?.recheck)||last.flags
 const state=index(flags),changed=teamAt({table},state)
 const previous=teamAt(before,state)
 const active=k=>!terrain||(k!=='借道'||flags.rough)&&(k!=='依险'||['出征','袭仓'].includes(last.kind))
 if(mask(changed.filter(active))===mask(previous.filter(active)))throw Error('没有改变这次失利时的分工')
 if(terrain)for(const r of w.river.teams.slice(-20)){
  if(r.from!==g.id||r.role!==k||!r.ok||!r.returned||r.version!==before?.id||index(r.flags)===state)continue
  const keep=teamAt(before,index(r.flags))
  if(keep.some(k=>!teamAt({table},index(r.flags)).includes(k)))throw Error('会抹去此前成功归队时的分工')
 }
 const steps=table.length===512?bits.filter((_,i)=>table.some(x=>x&(1<<i))):[...new Set(table.flat())]
 return update(w,g,k,last,steps,String(reply.name).slice(0,30),String(reply.why).slice(0,140),{code,table,...repair})
}
export function shouldRefuse(w,a){
 const r=a.martial
 if(!r||r.until<w.t||fieldLearning(w)&&r.life!=null&&a.life!==r.life)return false
 const child=r.family&&w.people[r.family-1]
 if(fieldLearning(w)&&child&&dist(child.p,a.p)>(a.sight||4))return true
 return (child&&!child.dead&&child.age<190&&child.food<48)||a.hp<r.minHp||a.food<r.minFood
}
function soldierReview(w,m,a){
 if(!a||a.dead||!army(m.kind)||a.tribe!==m.from||w.fixedRoutines)return
 if(m.campaign&&(a.life!==m.consent?.[a.id]||a.duty!==m.id||dist(a.p,w.people[m.lead-1].p)>(a.sight||4)))return
 const child=a.promised&&w.people[a.promised-1]
 const hurt=(m.before?.[a.id]?.hp||0)-a.hp
 const deserted=child&&dist(child.p,a.p)<=(m.campaign?a.sight||4:5)&&(child.dead||child.food<=32)
 if(hurt<20&&a.food>=30&&!deserted&&m.success)return
 a.martial={t:w.t,until:w.t+144,minHp:hurt>=20?86:62,minFood:a.food<30?80:58,family:deserted?child.id:0,
  mission:m.id,why:deserted?'先照看孩子':hurt>=20?'伤势稍好再参战':'带足回程干粮'}
 if(m.campaign)a.martial.life=a.life
 ring(a.serviceRecord??=[],{...a.martial,atk:m.kind},6)
 incident(w,a,'远征代价',{keep:true,penalty:Math.min(48,12+Math.max(0,hurt)),detail:m.kind+'后反思，'+a.martial.why})
}
export function recruit(w,g,ballot,pick,relief=false){
 const k=vocation(pick)
 if(!k)return
 if(relief&&(k!=='商队'||!(w.river?.schema>=84)))relief=false
 let leader=ballot.a
 const seen=g.known[pick.t.id]||{}
 const flags={stale:seen.stock==null||w.t-seen.t>18,far:dist(g.p,pick.p)>=12,
  weak:leader.food<65||leader.hp<79,opposed:ballot.no.length>ballot.yes.length,
  hostile:!!(pick.r.war||pick.r.hate>=28||pick.r.raids),short:(w.build[g.p]?.stock||0)<=g.need}
 const officer=organized(w)&&g.statute?.officer
 const field=k==='军队'&&fieldLearning(w)
 const enlisting=a=>!a.duty&&!a.guide&&fresh(a)&&(!army(pick.kind)||!shouldRefuse(w,a))&&
  (!field||!a.dead&&a.tribe===g.id&&!a.project&&!a.construction&&a.age>=40&&dist(a.p,g.p)<=8)
 if(organized(w))flags.office=!!(officer&&[leader,...ballot.yes].some(a=>a.id===officer&&enlisting(a)))
 if(field&&terrainLearning(w))Object.assign(flags,routeSigns(returnedRoute(w,g,pick.p)))
 const v=versionFor(w,g,k),orders=w.fixedRoutines?[]:[...teamAt(v,index(flags))]
 const verified=advice(method(w,leader),{old:flags.stale,direct:false,relay:true,urgent:g.low>=2,doubt:!!pick.r.refused})
 const asked=flags.stale&&verified.how&&leader.study?.active
 if(asked&&!orders.includes('斥候'))orders.push('斥候')
 const refused=ballot.no.map(b=>b.id)
 const stayed=flags.office&&orders.includes('留守')?officer:0
 const volunteers=[leader,...ballot.yes].filter(a=>{
  if(!enlisting(a)){refused.push(a.id);return false}
  if(a.id===stayed)return false
  if(relief&&(a.construction||a.id===officer||!relief.has(a.id)))return false
  return true
 })
 if(orders.includes('改选'))volunteers.sort((a,b)=>b.food+b.hp-a.food-a.hp)
 const reserve=g.statute?.reserve||0
 if((orders.includes('和议')||orders.includes('退路')||reserve&&army(pick.kind)&&w.build[g.p]?.stock<=reserve)||volunteers.length<(k==='军队'?2:1)){
  if(relief)return false // A failed supplementary ballot cannot cancel the original one.
  g.next=w.t+12
  ring(w.river.councils,{t:w.t,g:g.id,proposal:pick.kind,leader:leader.id,yes:volunteers.map(a=>a.id),no:refused,
   outcome:'暂缓',why:stayed&&volunteers.length<(k==='军队'?2:1)?'守仓人留在粮仓，愿意同行的人不足':reserve?'按现行仓法保留种粮':'重新核对兵力、口粮和家人的托付'},60)
  return false
 }
 leader=volunteers[0]
 const desk=field&&schoolLearning(w)&&v?.amendments&&orders.includes('斥候')&&checkScout(w,g,pick)
 if(desk==='pending'){
  g.next=w.t+12
  ring(w.river.councils,{t:w.t,g:g.id,proposal:pick.kind,leader:leader.id,yes:volunteers.map(a=>a.id),no:refused,
   outcome:'暂缓',why:'同一仓址的探路人还没有报信，先不重复派遣'},60)
  return false
 }
 const scout=orders.includes('斥候')&&(desk?desk==='new':!g.checked?.[pick.t.id]||w.t-g.checked[pick.t.id]>42)
 if(field){
  const {members,plan}=formation(w,g,volunteers,pick,orders,scout,v)
  const trial=trialFor(w,g,v,index(flags),pick,scout,asked,teamAt)
  if(trial)plan.trial=trial
  return {leader:members[0],members,flags,orders,refused,scout,version:v?.id||0,role:k,plan,...(stayed?{stayed}:{})}
 }
 const members=volunteers.slice(0,scout?1:k==='军队'?3:orders.includes('结伴')||pick.convoy&&g.members.length>9?2:1)
 return {leader,members,flags,orders,refused,scout,version:v?.id||0,role:k,...(stayed?{stayed}:{})}
}
// Only the marcher can see a straggler. No rendezvous at a checkpoint,
// no waiting through danger and never wait more than twice in five hours.
export function companion(w,m,a,goal){
 if(!organized(w)||!m.team?.orders.includes('结伴')||m.ids.length<2||
   (m.stage!=='去程'&&m.stage!=='回程')||a.food<51||a.hp<46||a.water<42||
   w.traffic?.points?.[a.p]||w.traffic?.bridges?.[a.p]||w.build[a.p]||a.p===goal)return
 const watch=m.muster?.[a.id]
 if(watch&&w.t-watch.since<5&&watch.n>=2)return
 const ahead=dist(a.p,goal)
 for(const id of m.ids){
  if(id===a.id)continue
  const b=w.people[id-1]
  if(b&&!b.dead&&b.tribe===m.from&&b.duty===m.id&&dist(b.p,a.p)<=(a.sight||4)&&dist(b.p,goal)>ahead+1)return b
 }
}
export function witnessWait(w,m,a,id){
 const log=m.muster??={}
 let clock=log[a.id]
 if(!clock||w.t-clock.since>=5)clock=log[a.id]={since:w.t,n:0}
 clock.n++
 const d=m.team
 d.waits=(d.waits||0)+1
 ring(d.reunions??=[],{t:w.t,p:a.p,who:a.id,for:id},5)
}
export function enlist(w,m,d){
 if(!d)return
 m.team={flags:d.flags,orders:d.orders,refused:d.refused,version:d.version,role:d.role}
 if(d.plan&&fieldLearning(w))prepareField(w,m,d.plan)
 if(d.version){
  const numbered=m.campaign&&terrainLearning(w)
  applied(w,d.version,w.civic.groups[m.from]?.p,(numbered?'#'+m.id+' ':'')+'为'+(numbered&&d.scout?'探路':m.kind)+'安排人手')
 }
 if(d.stayed)m.team.stayed=d.stayed
 m.before={}
 for(const id of m.ids){
  const a=w.people[id-1]
  m.before[id]={p:a.p,hp:a.hp,food:a.food,at:w.t,order:m.kind,accepted:true}
  a.promised=a.youngest
 }
 if(d.scout){m.instead=m.kind;m.kind='探路';delete m.payment;m.reason=m.campaign?.trial?.mode==='probe'?'几次扑空或停发，先让一人核对仓情。':'上次扑空，先核对对岸的情况。'}
 if(m.campaign)openTrial(w,m)
}
export function conclude(w,g,m){
 if(!m.team||m.examined||!g)return
 m.examined=true
 const {role:k,flags,orders}=m.team
 const message=testimony(w,g,m)
 const heard=message.how!=='委托到期未收到回报'
 const field=m.campaign&&fieldLearning(w)
 if(field&&!heard){
  // The return deadline is printed on the original mandate. Neither the
  // hour of an unseen casualty nor an absent party's field diary is public.
  const pending=w.river.lateArmies??=[]
  pending.push({id:m.id,from:m.from,to:m.to,at:m.since,t:m.since+121,kind:m.kind,lead:m.lead,role:k,flags,orders,
   members:[...m.ids],version:m.team.version,refused:m.team.refused,unconfirmed:true,ok:false,returned:false,
   received:{id:0,how:message.how},report:'尚无人回报，伤亡与去向不明',loss:0})
  return
 }
 const ok=!!(m.arrivedHome&&m.success)
 const row=ring(w.river.teams,{id:m.id,from:m.from,to:m.to,at:m.since,t:w.t,kind:m.kind,lead:m.lead,...m.team,
  ...(w.river.schema>=5?{members:[...m.ids]}:{}),before:m.before,received:message,...(heard&&m.shipwreck?{shipwreck:m.shipwreck}:{}),ok,report:heard?(m.shipwreck?'渡口货损，空车返回':m.lastReport||(ok?'安全归营':'未能履约')):message.how,returned:!!m.arrivedHome,
  support:m.support,delivered:m.arrivedHome?{...m.cargo}:{},loss:m.ids.filter(id=>w.people[id-1].dead).length},80)
 const learned=field?fieldReport(w,g,m,row):[]
 if(field)row.loss=m.campaign.seenLoss?.length||0
 if(m.team.version)resultOf(w,m.team.version,g.p,field&&terrainLearning(w)?'#'+m.id+' '+row.report+'，目击折损 '+row.loss+' 人':row.report+'，阵亡 '+row.loss+' 人')
 for(const id of m.ids)soldierReview(w,m,w.people[id-1])
 const prior=versionFor(w,g,k),steps=prior?.steps||[]
 const edit=field&&holdCouncil(w,g,m,row,prior,index(flags),teamAt)
 const revised=edit&&amend(w,g,row,prior,edit)
 if(ok&&!learned.length||w.fixedRoutines)return
 if(!ok)g.broken=(g.broken||0)+1
 const cause=m.team.supply?.cause
 const candidates=[...learned,flags.office&&m.team.failedOffice?'留守':null,
  cause==='缺席'||cause==='随军'?'会签':cause==='缺粮'||cause==='保种'?'候粮':null,flags.stale?'斥候':null,flags.weak?'改选':null,flags.far?'轻装':null,flags.hostile?'结伴':null,
  flags.opposed?'和议':null,flags.short?'退路':null,'斥候','轻装','改选','结伴']
 const options=ok?learned:prior?.amendments&&field&&schoolLearning(w)?candidates.slice(0,learned.length+2):candidates
 const change=!revised&&options.find(c=>c&&!steps.includes(c))
 const reason=fieldOrder(change)?row.campaign.lesson:row.report
 if(change&&prior?.amendments&&field&&schoolLearning(w)){
  const bit=standing(change)?0:1<<[...features,'rough','exposed'].indexOf(rules[change][0])
  const supplement={mask:bit,value:bit,add:[change]}
  const p=schoolProgram(w,prior,supplement,teamAt)
  if(p){
   const v=update(w,g,k,row,uniqSteps(p.table),explanation(change,true),reason,{code:p.code,table:compact(p.table)})
   v.source='队伍复盘';v.foundation=p.foundation;v.amendments=[...p.amendments,v.id];v.amendment=supplement
  }
 }else if((change==='留守'||standing(change)||tactical(change))&&(prior?.source==='DeepSeek'||prior?.modelParent)){
  // Preserve the previous learned branches, even when several flags interact.
  const always=standing(change)
  const condition=rules[change][0]
  const code='x=>{const plan=('+prior.code+'\n)(x);return '+(always?'true':'x.'+condition)+'?[...plan,"'+change+'"]:plan}'
  if(code.length<=2900){
   const cases=prior.table.length===512||tactical(change)?terrainRows:rows
   const table=compact(cases.map((x,i)=>[...teamAt(prior,i),...(always||x[condition]?[change]:[])]))
   const revised=update(w,g,k,row,[...steps,change],rules[change][1],reason,{code,table})
   revised.source='队伍复盘';revised.modelParent=prior.modelParent||prior.id
  }
 }
 if(change&&prior?.source!=='DeepSeek'&&!prior?.modelParent&&!prior?.amendments){
  const title=explanation(change,organized(w))
  update(w,g,k,row,[...steps,change],title,reason+(fieldOrder(change)&&terrainLearning(w)?'':'。')+title)
 }
 if(ok)return
 // An exhausted list of local heuristics or an earlier model rewrite must
 // never hide a new failure. Offer the actual running version to the next author.
 const failed=ring(w.river.failures,{t:w.t,role:k,tribe:g.id,mid:m.id,v:row.revision||prior?.id||0},48)
 failed.impact=(heard?row.loss*30:0)+12+(flags.short?8:0)+Math.min(20,(g.broken-1)*3)
}
export function missingOrders(w){
 const r=w.river
 if(!r?.lateArmies?.length||!fieldLearning(w))return
 r.lateArmies=r.lateArmies.filter(row=>{
  if(row.t>w.t)return true
  const g=w.civic.groups[row.from]
  if(g&&!g.extinct){
   g.broken=(g.broken||0)+1
   expireTrial(w,g,row)
   ring(r.teams,row,80)
  }
  return false
 })
}
export function scoutReport(w,m,g,b){
 const v=m.team
 if(v&&m.lead)w.people[m.lead-1].lastScout={t:w.t,p:m.p,saw:b.stock}
 return '探明当前有 '+b.stock+' 粮，返回时再决定是否派出主队'
}
