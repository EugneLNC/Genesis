// The clerk sees mandates at the counter and signed accounts at home. Never
// inspect an absent party, the target depot, or the globally scored war here.
export const schoolLearning=w=>w.river?.schema>=29&&!w.fixedRoutines&&w.river.play!=='sandbox'
const axes=['stale','far','weak','opposed','hostile','short','office','rough','exposed']
const words=['消息旧','路远','领队虚弱','反对者多','有敌情','家里缺粮','掌仓者也想随军','上次跋涉','上次交锋受伤']
const negative=['消息仍新','路近','领队体健','反对者不占多数','未报敌情','家里有余粮','掌仓者未请行','未报跋涉','未报交锋受伤']
const matches=(c,i)=>(i&c.mask)===c.value
const bits=m=>axes.flatMap((_,j)=>m&(1<<j)?[j]:[])
const tests=Array.from({length:511},(_,i)=>i+1).filter(m=>bits(m).length<=3)
const describe=(m,v,js)=>bits(m).map(j=>js?((v&(1<<j))?'':'!')+'x.'+axes[j]:(v&(1<<j)?words:negative)[j]).join(js?' && ':'且')
const keep=(xs,x,n=12)=>{xs.push(x);if(xs.length>n)xs.shift();return x}
const operates=(v,i)=>matches(v,i)&&!v.except?.some(c=>matches(c,i))
const uniq=xs=>[...new Set(xs)]
const changed=(a,b)=>a.length!==b.length||b.some(k=>!a.includes(k))
export const schoolRules={小队:['short','只派两位志愿者，第三人留在本地，可另行同意守粮道']}

// Keep the original program, even an externally authored one. Each addition
// has a stable authoring version. A failed trial can acquire an exception
// without deleting orders from a previous author or a different branch.
function script(w,prior,suggestion){
 const ids=prior?.amendments||[],records=w.river.versions
 const base=ids.length?records[prior.foundation]:prior
 const clauses=ids.map(id=>({id,...records[id].amendment}))
 if(suggestion)clauses.push(suggestion)
 const active=clauses.filter(c=>!c.cut).map(c=>({...c,except:clauses.filter(x=>c.id&&x.cut===c.id)}))
 return {base,active,ids}
}
function orders(clauses,base,i,skip){
 const acts=base.slice()
 for(const c of clauses)if((!skip||c.id!==skip)&&operates(c,i))acts.push(...c.add)
 return uniq(acts)
}
export function schoolProgram(w,prior,suggestion,teamAt){
 const {base,active,ids}=script(w,prior,suggestion)
 const body=active.map(c=>{
  const when=(describe(c.mask,c.value,true)||'true')+c.except.map(q=>' && !('+describe(q.mask,q.value,true)+')').join('')
  return '  if ('+when+') a.push('+c.add.map(k=>JSON.stringify(k)).join(',')+')'
 })
 const code='x => {\n  const a = [...('+(base?.code||'x=>[]')+'\n  )(Object.assign(Array.from(x),x))]\n'+body.join('\n')+'\n  return [...new Set(a)]\n}'
 if(code.length>2900)return
 const table=Array.from({length:512},(_,i)=>orders(active,teamAt(base,i),i))
 let n=0
 for(let i=0;i<512;i++)if(changed(table[i],teamAt(prior,i)))n++
 if(!n)return
 return {code,table,n,foundation:base?.id||0,amendments:ids.slice()}
}
// Mark a real change in the issued orders, not just a condition that fired.
// Append a single trial to a mandate. A personal request to scout remains
// personal. A recently dispatched scout can also make a scout order moot.
export function trialFor(w,g,v,i,pick,scout,asked,teamAt){
 if(!schoolLearning(w)||!v?.amendments?.length)return
 const {active,base}=script(w,v),after=teamAt(v,i)
 for(const c of active.slice().reverse()){
  if(!c.mode||!operates(c,i))continue
  const before=orders(active,teamAt(base,i),i,c.id)
  const added=after.filter(k=>!before.includes(k))
  if(!added.length)continue
  if(c.mode==='probe'&&(!scout||asked||!added.includes('斥候')))continue
  if(c.mode!=='probe'&&scout||c.mode==='rear'&&pick.kind!=='出征')continue
  return {source:c.id,mode:c.mode,added,before,transfer:c.samples.every(x=>x.to!==pick.t.id)}
 }
}
function outcome(t,x){
 if(!t)return
 if(t.mode==='probe')return x.found?'带回查验':x.gate?'停发':'未查明'
 if(t.mode==='rear')return x.cover?'后卫到岗':x.rearLost?'未能接防':x.gate?'停发':'待补报'
 if(t.mode==='relief')return x.held?'守住':x.empty?'空返':x.ok?'归营':'受阻'
 return x.packed?'领到粮':x.gate?'停发':x.ok?'归营':'未领粮'
}
const failed=x=>['停发','未查明','未能接防','受阻','未领粮','空返'].includes(x)
const compact=x=>({id:x.id,t:x.t,to:x.to,i:x.i,what:x.result||x.what})
const track=g=>g.armyDesk??={accounts:[],overdue:[]}
function matchTicket(ticket,m){
 return ticket?.id===m.id&&ticket.from===m.from&&ticket.at===m.at&&ticket.to===m.to&&ticket.version===m.version&&
  (!m.kind||!ticket.kind||ticket.kind===m.kind)
}
export function openTrial(w,m){
 const t=m.campaign?.trial
 if(!schoolLearning(w))return
 if(m.kind==='探路'){
  const desk=track(w.civic.groups[m.from])
  keep(desk.scouts??=[],{id:m.id,to:m.to,p:m.p,t:m.since,version:m.team.version})
 }
 if(!t)return
 const v=w.river.versions[m.team.version]
 if(!v||v.tribe!==m.from)return
 const entry={id:m.id,from:m.from,to:m.to,version:v.id,at:m.since,source:t.source,transfer:t.transfer,kind:m.kind}
 keep(v.trials??=[],entry,12)
}
export function checkScout(w,g,pick){
 const desk=g.armyDesk
 const same=x=>x.to===pick.t.id&&x.p===pick.p
 if(desk?.scouts?.some(x=>same(x)&&w.t-x.t<=120))return 'pending'
 const last=desk?.accounts.findLast(x=>same(x)&&x.kind==='探路'&&x.found)
 return last&&w.t-last.t<=42?'recent':'new'
}
function closeScout(g,r){
 if(r.kind!=='探路'||!g.armyDesk?.scouts)return true
 const scouts=g.armyDesk.scouts
 const i=scouts.findIndex(x=>x.id===r.id)
 if(i<0)return true
 const q=scouts[i]
 if(q.to!==r.to||q.t!==r.at||q.version!=null&&q.version!==r.version)return false
 scouts.splice(i,1)
 return true
}
function settle(w,r,x){
 const v=w.river.versions[r.version]
 const ticket=v?.trials?.find(q=>matchTicket(q,r))
 if(!ticket||ticket.t||!r.unconfirmed&&ticket.source!==x?.trial?.source)return false
 ticket.t=w.t
 if(r.unconfirmed){ticket.result='到期未报';return true}
 ticket.result=x.result
 ticket.grain=x.packed
 ticket.used=x.used
 return true
}
// A signature alone doesn't prove a new fallback was needed. Distinguish
// changes in orders from at least one witnessed use of an added provision.
function witnessed(t,row){
 const c=row.campaign,s=row.supply
 if(t.mode==='probe')return row.kind==='探路'
 const evidence={
  小队:c.spared,整队:c.reordered||c.relieved,候粮:s?.wait&&s.pending?.startsWith('等新粮')||s?.wait&&s.pending?.startsWith('等下一次'),
  会签:s?.vote||s?.pending==='等掌仓者回来',留守:row.stayed,
  分粮:c.ask>c.usual||c.deferred,收兵:c.retreat,分哨:c.detached||c.kept||c.wood||c.rear
 }
 return t.added.some(k=>!!evidence[k])
}
export function expireTrial(w,g,r){
 if(!schoolLearning(w)||!r.unconfirmed||r.from!==g.id||w.t<r.at+121)return
 const desk=track(g)
 if(desk.accounts.some(x=>x.id===r.id)||desk.overdue.some(x=>x.id===r.id)||!closeScout(g,r))return
 settle(w,r)
 keep(desk.overdue,{id:r.id,t:w.t,at:r.at,to:r.to,from:g.id,version:r.version},6)
}
// Each row describes only the returning leader's account, including a
// cancellation in person at the original depot. Anonymous timeouts cannot
// count as empty depots, bad roads, deaths, or failed experiments.
function account(w,g,m,row,i){
 const c=row.campaign
 if(!c||row.unconfirmed||row.received?.id!==m.lead||m.home!==g.p||m.from!==g.id||
  !matchTicket(row,{...m,at:m.since,version:m.team.version})||m.left&&!row.returned)return
 const book=track(g)
 if(book.accounts.some(x=>x.id===m.id)||book.overdue.some(x=>x.id===m.id)||!closeScout(g,row))return
 const cause=row.supply?.cause,gate=!m.left&&!row.ok&&!!(cause||row.failedOffice||/口粮|军粮|种粮|余粮|掌仓/.test(row.report))
 const empty=!!(row.returned&&(c.missing||m.visit?.stock===0&&!row.ok))
 const watch=c.watch
 const x={id:m.id,from:m.from,to:m.to,at:m.since,t:w.t,home:m.home,p:m.p,version:row.version,i,
  kind:m.kind,what:row.report,ok:row.ok,gate,empty,found:!!(row.returned&&(m.visit||c.missing)),
  ration:gate&&(cause==='缺粮'||cause==='保种'||/往返路程的口粮/.test(row.report)),
  spent:!!c.out&&!c.posted,packed:c.packed||0,posted:c.posted||0,held:!!c.held,
  cover:!!watch?.held,rearLost:!!watch?.failed,watch:watch?.id,trial:c.trial}
 // A missing signatory can prevent departure without revealing anything
 // about enemy stores or even our own available rations.
 if(w.river.schema>=67&&gate&&(row.failedOffice||cause==='随军'||cause==='缺席'))x.clerk=true
 if(c.trial){
  x.result=outcome(c.trial,x);x.used=witnessed(c.trial,row)
  if(!settle(w,row,x)){delete x.trial;delete x.result;delete x.used}
 }
 return keep(book.accounts,x)
}
// Only the returning guard can complete a delayed receipt. Never attach a
// guard to a newer expedition simply because the destination is the same.
export function guardReport(w,m,note){
 if(!schoolLearning(w))return
 const g=w.civic.groups[m.from]
 if(!g||g.p!==m.home)return
 const row=w.river.teams.find(q=>q.from===m.from&&q.id===m.field&&q.version===m.armyVersion&&
  q.at===m.fieldAt&&q.to===m.to&&q.campaign?.watch?.id===m.id)
 const x=g.armyDesk?.accounts.find(q=>q.watch===m.id&&q.home===m.home&&matchTicket(q,row||{}))
 if(!x||!row||x.guardAt>=w.t)return
 Object.assign(row.campaign.watch,note)
 x.guardAt=w.t;x.cover=!!note.held;x.rearLost=!!note.failed
 if(x.trial?.mode!=='rear')return
 x.result=outcome(x.trial,x)
 const ticket=w.river.versions[x.version]?.trials?.find(q=>matchTicket(q,x))
 if(ticket){ticket.result=x.result;ticket.guardAt=w.t}
}
export function missingGuards(w){
 if(!schoolLearning(w)||!w.river.guardDeadlines?.length)return
 w.river.guardDeadlines=w.river.guardDeadlines.filter(r=>{
  if(r.due>w.t)return true
  const g=w.civic.groups[r.from]
  const row=w.river.teams.find(q=>matchTicket(q,r)&&q.campaign?.watch?.id===r.watch)
  const x=g?.armyDesk?.accounts.find(q=>q.watch===r.watch&&matchTicket(q,r))
  if(!x||x.cover||x.rearLost)return false
  if(row)row.campaign.watch.state='后卫轮值到期，哨位消息未报'
  x.guardDue=w.t
  const ticket=w.river.versions[x.version]?.trials?.find(q=>matchTicket(q,x))
  if(x.result==='待补报'){
   x.result='后卫逾期'
   if(ticket)ticket.result=x.result
  }
  return false
 })
}

// The vocabulary is fixed. Which observations belong together, where a
// clause applies and when to stop using it are inferred from local receipts.
const recipes=[
 {mode:'probe',name:'先遣查粮',required:1,
  plan:xs=>['斥候',...(xs.some(x=>x.i&2)?['轻装']:[]),...(xs.every(x=>x.i&4)?['改选']:[])],
  accepts:x=>x.kind!=='探路'&&!x.ok&&(x.empty||x.gate||x.spent)},
 {mode:'rear',name:'留人守粮道',required:0,
  plan:xs=>['分哨','小队',...(xs.some(x=>x.spent||x.i&32)?['分粮']:[])],
  accepts:x=>x.kind==='出征'&&x.rearLost&&!x.held},
 {mode:'issue',name:'重议领粮',required:0,
  plan:xs=>[...(xs.some(x=>x.ration||x.spent)?['小队','整队']:[]),...(xs.some(x=>x.ration)?['候粮']:[]),
   ...(xs.some(x=>x.gate)?['会签','留守']:[]),...(xs.some(x=>x.spent||x.ration&&x.i&2)?['分粮']:[])],
  accepts:x=>x.kind!=='探路'&&(x.gate||x.spent&&!x.held)},
 {mode:'relief',name:'护粮早归',plan:xs=>[...(xs.some(x=>x.spent)?['分粮']:[]),'收兵','整队'],required:0,
  accepts:x=>x.kind==='出征'&&!x.held&&!x.ok&&!x.gate}
]
function fit(history,last,prior,w,teamAt){
 const proposals=[]
 const {base,active}=script(w,prior)
 const choices=recipes.slice()
 const source=last.trial?.source
 if(source&&failed(last.result)&&active.some(q=>q.id===source)){
  choices.unshift({mode:'retire',name:'停用失效条款',cut:source,required:0,plan:()=>[],
   accepts:x=>x.trial?.source===source&&failed(x.result)})
 }
 let tried=0,blocked=0
 for(const a of choices){
  // Keep the testimony and actual failed trials. Only the local clerk
  // remedies (留守 / 会签) can be inferred from an unissued mandate.
  const supports=x=>(!x.clerk||a.cut)&&a.accepts(x)
  if(!supports(last))continue
  const alters=(x,add)=>{
   const before=teamAt(prior,x.i)
   if(a.cut)return changed(before,orders(active,teamAt(base,x.i),x.i,a.cut))
   if(a.mode==='probe'&&before.includes('斥候'))return false
   return add.some(k=>!before.includes(k))
  }
  const previous=w.river.versions[prior?.amendments?.findLast(id=>{
   const v=w.river.versions[id].amendment
   return v.mode===a.mode||v.cut&&w.river.versions[v.cut]?.amendment?.mode===a.mode
  })]
  const eligible=history.filter(x=>supports(x)&&(!previous||x.at>previous.t))
  if(eligible.length<2||!eligible.includes(last))continue
  const successes=history.filter(x=>(x.held||x.ok||x.cover||x.result&&!failed(x.result)&&!['待补报','后卫逾期'].includes(x.result))&&!a.accepts(x))
  for(const mask of tests){
   if((mask&a.required)!==a.required)continue
   const value=last.i&mask
   if((value&a.required)!==a.required)continue
   const subset=x=>(x.i&mask)===value
   const support=eligible.filter(subset).slice(-6)
   if(support.length<2)continue
   const add=a.plan(support)
   if(!support.every(x=>alters(x,add)))continue
   tried++
   const protectedRows=successes.filter(x=>alters(x,add))
   if(protectedRows.some(subset)){blocked++;continue}
   const specificity=bits(mask).length
   const diversity=new Set(support.map(x=>x.to)).size
   const meaningful=bits(value).length
   const score=(a.cut?1000:0)+support.length*20+diversity*3-specificity*2+meaningful
   proposals.push({decision:{mode:a.mode,mask,value,name:a.name,when:describe(mask,value,false),add,
    ...(a.cut?{cut:a.cut}:{}),samples:support.map(compact),protected:protectedRows.map(q=>q.id)},score})
  }
 }
 const suggestion=proposals.sort((a,b)=>b.score-a.score)[0]?.decision
 if(suggestion){suggestion.tried=tried;suggestion.blocked=blocked}
 return suggestion
}
export function holdCouncil(w,g,m,row,prior,i,teamAt){
 if(!schoolLearning(w))return
 const last=account(w,g,m,row,i)
 if(!last)return
 const history=g.armyDesk.accounts.filter(q=>q.home===g.p&&w.t-q.t<=960)
 if(history.length<2)return
 return fit(history,last,prior,w,teamAt)
}
export function reviewDesk(w){
 const versions=Object.values(w.river.versions)
 const trials=versions.filter(q=>q.trials).flatMap(q=>q.trials)
 const amendments=versions.filter(q=>q.amendment?.mode).slice(-5).reverse().map(v=>({
  id:v.id,from:v.tribe,t:v.t,edit:v.amendment,
  follow:trials.filter(q=>q.source===v.id&&q.from===v.tribe).slice(-4).reverse()
 }))
 const overdue=Object.values(w.civic.groups).flatMap(g=>g.armyDesk?.overdue||[]).sort((a,b)=>b.t-a.t).slice(0,4)
 return {amendments,overdue}
}
