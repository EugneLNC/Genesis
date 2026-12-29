// A village may learn that sending its material carrier on a profitable
// errand still leaves a public works shift empty. Orders, stock and receipts
// stay with their original owners. No worker or cargo is teleported.
import {dist} from './web/land.js'
import {log} from './rules.mjs'

const controls=new WeakSet(),withoutProof=new WeakMap()
// Matched tests disable only execution. The same evidence is still collected.
export function freezeWorkBallots(w,hold=true){if(hold)controls.add(w);else controls.delete(w)}
export function freezeWorkProof(w,fields){if(fields)withoutProof.set(w,fields);else withoutProof.delete(w)}
const enabled=w=>w.river?.schema>=84&&w.river.play!=='sandbox'&&!w.fixedRoutines
const storeJobs=new Set(['取粮','入仓','运粮入仓','取种','取饲料','领取建材','领取船材'])
// Only the final, visible step is under consideration. Movement still
// pays terrain, congestion, rest and service costs at the actual tile.
export function counterReturn(w,a,z,p){
 if(!enabled(w)||!z||w.build[p]?.kind!=='store'||!storeJobs.has(z.action))return false
 const test=withoutProof.get(w)
 if(test?.inspect)test.inspect(a,z,p)
 if(test?.counter==='old')return false
 if(test?.counter==='permit')return z.action==='领取建材'&&z.site?.signer?.id===a.id
 return true
}
const keep=(a,x,n)=>{a.push(x);if(a.length>n)a.shift();return x}
const store=(w,g,p,serial)=>{
 const b=w.build[p]
 if(!g.extinct&&p===g.p&&b?.kind==='store'&&b.clan===g.id&&
    (serial==null||serial===b.counterSerial)&&!w.river.control?.[p]?.captured)return b
}
const ready=(b,j)=>j.paid||b.wood>=j.wood&&(b.stone||0)>=j.stone&&b.stock>=1
const spare=(g,b,j)=>ready(b,j)&&b.stock>Math.max(g.need||0,g.statute?.reserve||0)&&!(g.low>=2)
const route=o=>[o.t.id,o.p,o.payment,o.want].join('/')
const vote=b=>({by:b.a.id,yes:b.yes.map(a=>a.id),no:b.no.map(a=>a.id)})
const clause=(when,act)=>({when,act})
// A returned witness, same life, same community and the same store.
// The ordinary 120-hour mandate lifetime also bounds stale demands.
function priorDuty(w,g,a){
 return g.workDuty?.absences?.findLast(x=>x.id===a.id&&x.life===a.life&&a.tribe===g.id&&
  x.home===g.p&&x.serial===w.build[g.p]?.counterSerial&&w.t-(x.again?.heard??x.heard)<=120)
}
// Only finite field equality tests are executable. The readable form is
// derived from the same tests. Nobody executes strings supplied by a save.
export function shiftAction(rules,f){
 return rules?.find(r=>Object.entries(r.when).every(([k,v])=>f[k]===v))?.act||'照原议'
}
export function shiftCode(rules=[]){
 return 'x => '+rules.map(r=>Object.entries(r.when).map(([k,v])=>'x.'+k+' === '+JSON.stringify(v)).join(' && ')+
  ' ? '+JSON.stringify(r.act)+' : ').join('')+'"照原议"'
}
function revise(w,g,x,message){
 const s=g.workDuty??={v:0,rules:[],changes:[],except:[],absences:[]}
 const rules=[
  clause({motion:'备料',again:true},'另请工人'),
  clause({motion:'备料',near:true},'联名押料'),
  clause({urgent:true},'先救急'),clause({scoutCover:true,deputy:true},'改推'),clause({pledge:true},'保原单'),
  ...s.except.map(path=>clause({path},'保原单')),
  clause({overlap:true,deputy:true},'改推'),clause({finish:true,held:false},'先交料'),
  clause({overlap:true,held:false},'缓一议')
 ]
 const before=shiftCode(s.rules),after=shiftCode(rules)
 if(before===after)return
 s.rules=rules
 const v=++s.v
 keep(s.changes,{v,t:w.t,j:x.j,m:x.m,carrier:x.id,home:x.home,checks:x.checks,before,after,why:message},8)
 log(w,g.name+'复核商差 #'+x.m+' 和工程 #'+x.j+'。'+message,x.id,'works',g.p)
  .detail={work:x.j,g:g.id,kind:'押料复议',mission:x.m,shift:v,checks:x.checks}
}
// An approval to collect is not a transfer. Before the first issue the
// materials still belong to the village. The original signer retains the
// right to queue, even if they opposed a second signature.
export function proposeSecondSigner(w,g,j,voters,ask){
 const s=g.workDuty
 if(!s?.v||!enabled(w)||controls.has(w)||g.project!==j.id||j.paid||
    j.crew.length<2||j.home!==g.p||j.signer)return
 const b=store(w,g,j.home),first=w.people[j.crew[0]-1]
 if(!b||!spare(g,b,j)||!first||dist(first.p,g.p)<=1)return
 const candidates=j.crew.slice(1).map(id=>w.people[id-1]).filter(a=>a&&!a.dead&&a.tribe===g.id&&
  a.id!==g.statute?.officer&&a.food>=50&&a.hp>=55&&a.water>=40&&dist(a.p,g.p)<=1&&j.yes.includes(a.id))
 if(!candidates.length||shiftAction(s.rules,{motion:'备料',near:true})!=='联名押料')return
 const prior=[]
 const willing=candidates.filter(a=>{
  const x=!withoutProof.get(w)?.nominees&&priorDuty(w,g,a)
  if(!x?.again||shiftAction(s.rules,{motion:'备料',near:true,again:true})!=='另请工人')return true
  prior.push({id:a.id,m:x.m,missed:x.checks,again:x.again.m,heard:x.again.heard})
  return false
 })
 if(!willing.length){
  j.signer={t:w.t,v:s.v,first:first.id,prior,why:'上次空班后又受过商差，保留原押料人'}
  const d=prior[0]
  log(w,w.people[d.id-1].name+'上次兼差错过了 '+d.missed+' 次点工，此后又出使过。村里决定让'+first.name+'照常领料。',first.id,'works',j.home)
   .detail={work:j.id,g:g.id,kind:'保留原押料人',mission:d.m,again:d.again}
  return
 }
 const {yes,no,reasons}=ask(w,g,voters,'联名押料')
 const nominee=willing.find(a=>yes.includes(a.id))
 const pass=nominee&&yes.length>=2&&yes.length>no.length
 const x=j.signer={t:w.t,v:s.v,serial:b.counterSerial,until:w.t+12-w.t%12,first:first.id,yes,no,work:0}
 if(reasons?.length)x.reasons=reasons
 if(prior.length)x.prior=prior
 if(!pass){
  x.why=nominee?'未获多数同意':'仓边工人未同意代领'
  log(w,g.name+'商议替'+first.name+'分担押料。'+x.why+'，仍由本人领取。',first.id,'works',j.home)
   .detail={work:j.id,g:g.id,kind:'代领未准',yes:yes.length,no:no.length}
  return
 }
 x.id=nominee.id;x.life=nominee.life
 log(w,g.name+'为'+j.kind+'议定联名押料，'+yes.length+' 人赞成，'+no.length+' 人反对。'+
  nominee.name+'可在下次点工前代领，谁先取料就由谁押送。',nominee.id,'works',j.home)
  .detail={work:j.id,g:g.id,kind:'准予代领',yes:yes.length,no:no.length}
}
export function canCollect(w,j,a){
 if(j.paid||j.end!=null)return false
 if(a.id===j.crew[0])return true
 const x=j.signer
 if(!x||x.id!==a.id||!enabled(w)||w.t>=x.until||a.life!==x.life||a.dead||a.duty||a.guide||
    a.project||a.tribe!==j.g||a.construction!==j.id||dist(a.p,j.home)>1)return false
 const g=w.civic.groups[j.g]
 if(!g||g.statute?.officer===a.id||g.project!==j.id)return false
 const b=store(w,g,j.home,x.serial)
 return !!b&&spare(g,b,j)
}
export function issuedWorkOrder(w,j,a){
 const x=j.signer
 if(!x?.id||x.issued||j.loaded!==w.t||!j.paid||j.carrier!==a.id)return
 x.issued=w.t;x.who=a.id
 if(x.who!==x.id)return
 log(w,a.name+'代领了'+j.kind+'用的 '+j.wood+' 木、'+j.stone+' 石和 1 份工粮。由本人送到工地。',a.id,'works',j.home)
  .detail={work:j.id,g:j.g,kind:'代领出库',by:a.id,workHours:x.work}
}
function facts(w,g,b,j,pick,a,scout){
 const h=pick.terms
 const urgent=!!(h?.flags?.urgent||pick.want==='stock'&&(b.stock<g.need||g.low>=2))
 const promise=h?.promise?'预约':h?.covenant?'承诺':h?.routed?'已有求货单':
  h?.contact?'来询':h?.depot||h?.switched||h?.backup?'另仓':''
 // A prospective two-price arbitrage has no customer order before
 // forwardLoad(). A scout does not even load a cart.
 const interest=h?.forward?'转口估价':pick.r.ally?'盟友':''
 const prior=j.paid&&!withoutProof.get(w)?.personal&&priorDuty(w,g,a)
 // A carrier near the site can ask to finish first. They know where
 // the work is, but cannot assume a route is safe or teleport their load.
 const leg=dist(a.p,j.p)
 const asks=!!(prior&&!urgent&&a.food>=50&&a.water>=40&&a.hp>=55&&leg<=6)
 const finish=asks&&!promise
 // An existing request may need a scout. Do not defer it, alter its
 // terms, or turn scouting into a shipment. Another volunteer can scout
 // only if they can join from no farther away than the original caller.
 const scoutCover=!!(asks&&scout&&h?.routed&&!h.promise&&!h.covenant&&!h.depot&&!h.switched&&!h.backup)
 // An allied scout carries no goods and cannot fulfil a trade promise.
 // A concrete contract or urgent trip is still protected.
 const pledge=!!promise||!!interest&&!(scout&&finish)
 // The first review after departure, not the current assembly; a cargo
 // still needs a return trip. Use only the posted destination and local log.
 const known=g.merchant?.routes?.findLast(o=>o.home===g.p&&o.p===pick.p&&o.to===pick.t.id&&w.t-o.t<=480)
 const eta=2*Math.max(dist(g.p,pick.p),known?.out||0)
 return {urgent,pledge,commitment:promise||interest,path:route(pick),eta,overlap:eta>=12-w.t%12,held:!!j.heldForWork,
  ...(scoutCover?{scoutCover,leg,prior:prior.m,order:h.routed.m}:finish&&!pledge?{finish:true,leg,prior:prior.m}:{})}
}
// Called after all the ordinary crew orders and refusals have been applied.
// A replacement requires a new majority for the actual new leader. Keep
// existing light loads, escort obligations, scouts and store authority intact.
export function reviewWorkDuty(w,g,ballot,pick,dispatch,elect){
 if(!enabled(w)||!g.project||dispatch?.role!=='商队')return
 const ix=w.river.pendingWorks?.[g.project],j=w.river.works[ix]
 if(!j||j.id!==g.project||j.g!==g.id||j.end!=null||j.delivered!=null)return
 const id=j.paid?j.carrier:j.crew[0]
 const a=dispatch.members.find(v=>v.id===id)
 if(!a||a.dead||a.tribe!==g.id||a.construction!==j.id||dist(a.p,g.p)>8)return
 const b=store(w,g,j.home)
 if(!b)return
 const s=g.workDuty,f=facts(w,g,b,j,pick,a,dispatch.scout)
 const rules=controls.has(w)?null:s?.rules
 const x={j:j.id,t:w.t,home:g.p,serial:b.counterSerial,id,life:a.life,from:g.id,to:pick.t.id,paid:!!j.paid,
  original:vote(ballot),before:dispatch.members.map(v=>v.id),v:s?.v||0,checks:0}
 let alt
 if(ready(b,j)&&shiftAction(rules,{...f,deputy:true})==='改推'&&elect){
  const eligible=v=>!v.construction&&v.id!==g.statute?.officer&&(!f.scoutCover||dist(v.p,g.p)<=dist(a.p,g.p))
  const nominees=new Set([ballot.a,...ballot.yes].filter(eligible).map(v=>v.id))
  if(nominees.size){
   const next=elect(nominees)
   if(next&&nominees.has(next.ballot.a.id)){
    x.revote=vote(next.ballot)
    const d=next.dispatch
    if(x.revote.yes.length>x.revote.no.length&&d?.role==='商队'&&d.leader.id===x.revote.by&&
      d.members.length===dispatch.members.length&&!!d.scout===!!dispatch.scout&&
      d.members.every(v=>eligible(v)&&nominees.has(v.id)))alt=next
   }
  }
 }
 f.deputy=!!alt
 x.facts=f;x.act=ready(b,j)?shiftAction(rules,f):'照原议'
 if(j.heldForWork?.until>w.t&&x.act==='照原议'&&j.heldForWork.facts.path===f.path)return false
 if(x.act==='缓一议'||x.act==='先交料'){
  // Delay this work conflict once. Do not set g.next, reserve stock or
  // silence a new distress call at the next regular six-hour meeting.
  x.why=!x.revote?'无人可改派':x.revote.yes.length<=x.revote.no.length?'另选未过半':'同行与护送条件不齐'
  if(f.finish)x.voice=a.name+'提议先把料押完，离工地还有 '+f.leg+' 格'
  j.heldForWork={...x,until:w.t+6}
  keep(w.river.councils,{t:w.t,g:g.id,proposal:pick.kind,leader:ballot.a.id,yes:x.original.yes,no:x.original.no,
   outcome:x.act,why:'工程 #'+j.id+' 的押料人分身乏术，'+x.why+'，下次再议'},60)
  log(w,g.name+'商议'+(dispatch.scout?'探路':pick.kind)+'。'+(x.voice||x.why)+'，下一轮再议。',id,'works',j.p)
  return false
 }
 if(x.act!=='改推')alt=null
 const actual=alt||{ballot,dispatch}
 return {...actual,duty:{ix,x}}
}

// Sign only after the vote has survived all of propose()'s ordinary checks.
export function signWorkDuty(w,m,{ix,x}){
 const j=w.river.works[ix]
 if(!enabled(w)||j.id!==x.j||m.from!==x.from||m.home!==x.home||m.since!==x.t||m.to!==x.to)return
 x.m=m.id;x.kind=m.kind;x.sent=[...m.ids];x.lead=m.lead;x.lifeLead=m.life
 if(m.payment){x.payment=m.payment;x.want=m.want}
 keep(j.dutyBook??=[],x,6)
 m.team.workDuty={ix,j:j.id,act:x.act,id:x.id,v:x.v}
 if(x.act==='改推'){
  const a=w.people[x.id-1],b=w.people[m.lead-1]
  log(w,a.name+'继续押料，商差 #'+m.id+' 改由'+b.name+'带队。'+x.revote.yes.length+' 人支持，'+x.revote.no.length+' 人反对。',x.id,'works',j.p)
 }
}

// Reuse the normal twelve-hour site inspection. An outstanding signed
// roster and a ready local counter establish a missed appointment, not a
// claim that an absent worker could have saved the entire project.
export function checkWorkDuty(w,g,j){
 const x=j.dutyBook?.at(-1)
 if(!x||!enabled(w)||w.t%12||w.t<=x.t||x.closed||x.last===w.t||j.delivered!=null||
    x.j!==j.id||g.id!==x.from||!x.sent.includes(x.id)||x.id!==(j.paid?j.carrier:j.crew[0]))return
 const b=store(w,g,x.home,x.serial)
 if(!b||!ready(b,j))return
 x.last=w.t;x.checks++;(x.slots??=[]).push(w.t)
}
export function returnWorkDuty(w,g,m){
 const q=m.team?.workDuty
 if(!enabled(w)||m.team?.role!=='商队')return
 const arrived=m.stage==='回程'&&m.arrivedHome===w.t&&Number.isInteger(m.left)&&
  m.left>=m.since&&m.left<=w.t&&m.from===g.id&&store(w,g,m.home)
 if(arrived&&g.workDuty?.absences?.length)for(const id of m.ids){
  const a=w.people[id-1]
  if(!a||a.dead||a.duty!==m.id||dist(a.p,m.home)>1)continue
  const x=priorDuty(w,g,a)
  if(x&&x.m!==m.id&&m.since>x.heard)x.again={m:m.id,heard:w.t}
 }
 if(!q)return
 const j=w.river.works[q.ix],x=j?.dutyBook?.find(v=>v.m===m.id&&v.t===m.since)
 if(!x||x.closed||q.j!==j.id||x.from!==g.id||x.home!==m.home||x.to!==m.to)return
 x.closed=true
 const a=w.people[m.lead-1]
 if(!arrived||!store(w,g,x.home,x.serial)||x.lead!==a?.id||
    a.dead||a.p!==x.home||a.tribe!==g.id||a.life!==x.lifeLead||a.duty!==m.id)return
 x.heard=w.t;x.ok=!!m.success;x.goods={...m.cargo};x.report=m.lastReport
 const s=g.workDuty,path=x.facts.path
 if(x.checks&&x.sent.includes(x.id)){
  const carrier=w.people[x.id-1]
  if(!carrier||carrier.dead||carrier.tribe!==g.id||carrier.life!==x.life||carrier.duty!==m.id||
    dist(carrier.p,x.home)>1)return
  if(!s?.v)revise(w,g,x,carrier.name+'出使期间，'+x.checks+' 次点工无人'+(x.paid?'交料':'领料')+'。往后可表决请人代领，撞期时也可另推商队。')
  keep(g.workDuty.absences??=[],{id:x.id,life:x.life,home:x.home,serial:x.serial,j:x.j,m:x.m,heard:w.t,checks:x.checks},8)
 }
 // A shipwreck, an unvisited warehouse or a scout's report is not a
 // rejected consignment. Leave these to their own route/market reviews.
 if(!s||!m.payment||m.shipwreck||!Number.isInteger(m.delivered)||m.delivered<m.left||m.delivered>w.t||
   x.facts.urgent||x.facts.pledge)return
 if(!m.success&&m.cargo?.[m.payment]>0&&x.act==='改推'&&!s.except.includes(path)){
  keep(s.except,path,4)
  revise(w,g,x,'改推的商队没换到货，原物退回。下次同仓同货先照原议。')
 }else if(m.success&&m.cargo?.[m.want]>0&&x.act==='保原单'&&s.except.includes(path)){
  s.except=s.except.filter(p=>p!==path)
  revise(w,g,x,'原议重获回执，这条商路可再试另推人手。')
 }
}
