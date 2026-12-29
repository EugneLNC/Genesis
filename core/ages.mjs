// A victory freezes only its verdict. The harvest, the war and the clock carry on.
// Each epoch has a new evidence book. Insertions use stable event / person identifiers.
import {log} from './rules.mjs'
import {dist,hash} from './web/land.js'
import {ring} from './expedition.mjs'
import {scoreWatch} from './watch.mjs'
import {roadEvidence} from './road-use.mjs'
import {reconsider,festivalView} from './horizon.mjs'
import {localFaith,layView,settleLay,activeLay} from './lay-rites.mjs'
import {arrivals,fulfil} from './commerce.mjs'
import {freshTeaching,attestPractice,attainmentView,closeSupply,preferLocal,acceptUses} from './attainment.mjs'
export const routes=['军事','经济','科技','外交','文化','信仰']
export const divineRoutes=['广泛信仰','神格成就','跨文明影响']
export const inventions=['农耕','石作','道路','航运','水利','畜牧']
const initial=(number,title,start,rules,guard)=>({number,title,start,guard,rules,civs:{},gods:{},milestones:{},progress:{},periods:0,used:{},sources:{}})
export function startContest(w){
 const r=w.river
 const dual=w.tribeSeq===2
 const rules={version:r.play==='sandbox'?3:4,posts:2,hours:24,loads:2,wealth:19,care:3,minds:4,heirs:2,
  partners:dual?1:2,treaties:dual?4:3,customs:4,devout:6,faith:dual?10:14,flocks:2,deeds:4,abroad:dual?1:2,
  spread:2,terms:3,output:3,term:48}
 if(r.schema>=62&&r.play!=='sandbox')rules.practised=true
 if(r.schema>=61&&r.play!=='sandbox')rules.physical=true
 r.age=initial(1,'河谷初兴',w.t,rules,r.guard)
 r.history=[];r.advanced=[];r.standards=rules
 r.shrines={};r.control={};r.gates={}
}
const rows=(w,who,key)=>{
 const t=w.river.age[who]
 return t[key]??={book:{},records:[]}
}
const qty=(x,k)=>Object.keys(x.book[k]||{}).length
const sum=(x,k)=>Object.values(x.book[k]||{}).reduce((a,b)=>a+b,0)
export function record(w,g,k,id,n=1,detail={},god=false){
 const r=w.river
 if(!r||r.play==='sandbox'||!g||!r.age||!Number.isFinite(n)||n<=0||id==null)return false
 const v=rows(w,god?'gods':'civs',g)
 if(!god&&r.schema>=61)v.physical=true
 const table=v.book[k]??={}
 const key=String(id)
 if(Object.hasOwn(table,key))return false
 table[key]=n
 const fact={t:w.t,k,id,n,...detail}
 ring(v.records,fact,32)
 // A fast stream of unrelated events must not erase the evidence for
 // a rarer victory. Keep a bounded proof per criterion. Old worlds keep
 // their original format and do not acquire any new evidence retroactively.
 if(r.age.rules.version>=4){
  const logbook=v.examples??={}
  ring(logbook[k]??=[],{...fact,keyId:id},20)
 }
 return true
}
export function progress(book,rules,divine=false){
 const x=book||{book:{}},q=k=>qty(x,k),n=k=>sum(x,k),t=rules
 const bars=divine?[
  [['自愿信奉',q('追随'),t.faith],...(t.flocks?[['持续信奉的社群',q('教区'),t.flocks]]:[])],
  [['独立事迹',q('事迹'),t.deeds]],
  [['异地后代实践',q('传人'),t.abroad]]
 ]:[
  [['受控据点',q('据点'),t.posts],['军粮送达',q('补给'),t.loads]],
  [x.physical||t.physical?['实际用货',n('实用'),t.wealth]:['实收货物',n('到货'),t.wealth],['供养期数',q('安居'),t.care]],
  [['独立使用',q('手艺'),t.minds],['后代复现',q('后继'),t.heirs]],
  [['独立伙伴',q('伙伴'),t.partners],['履行约定',q('守约'),t.treaties]],
  [[t.practised?'异乡新传人':'外乡转教',q('习俗'),t.customs]],
  [['本土信俗的信奉者',x.book.民礼?localFaith(x):q('传统'),t.devout]]
 ]
 if(!divine&&preferLocal(x,t))bars[1][0]=['互补供养期',q('互市'),t.care]
 if(!divine&&x.commitment)bars[3].push(['履约相隔时数',x.commitment.end-x.commitment.first.t,t.term])
 return bars.map((checks,i)=>({name:(divine?divineRoutes:routes)[i],checks,ratio:Math.min(1,...checks.map(([,value,goal])=>value/goal))}))
}
const requirements={
 军事:['据点','补给'],经济:['到货','安居'],科技:['手艺','后继'],外交:['伙伴','守约'],文化:['习俗'],信仰:['传统','民礼'],
 广泛信仰:['追随','教区'],神格成就:['事迹'],跨文明影响:['传人']
}
function proofs(w,v,route){
 if(w.river.age.rules.version<4)return v.records.slice(-12)
 const collected=[]
 const fields=route==='经济'&&preferLocal(v,w.river.age.rules)?['互市','安居']:
  route==='经济'&&v.physical?['实用','安居']:requirements[route]
 for(const kind of fields){
  if(kind==='民礼'&&w.river.schema>=74){
   collected.push(...activeLay(w,v).slice(-6))
   continue
  }
  const ok=v.book[kind]||{}
  if(kind==='教区'){
   for(const [id,count] of Object.entries(ok))collected.push({k:kind,id:+id,n:count,t:w.t})
   continue
  }
  const seen=new Set()
  for(const x of (v.examples?.[kind]||[]).slice().reverse()){
   if(!Object.hasOwn(ok,x.keyId)||seen.has(String(x.keyId)))continue
   seen.add(String(x.keyId))
   collected.push(x)
   if(seen.size===6)break
  }
  if(kind==='守约'&&v.commitment&&!seen.has(String(v.commitment.first.keyId)))collected.push(v.commitment.first)
 }
 return collected.sort((a,b)=>a.t-b.t)
}
function verdict(w,divine){
 const r=w.river,v=r.age,k=divine?'immortal':'winner',books=divine?v.gods:v.civs
 const ongoing=r.schema>=24
 if((v[k]&&!ongoing)||r.play==='sandbox'||divine&&r.play!=='guardian')return
 const list=divine?'godCrossings':'crossings'
 const seen=v[list]
 const entries=Object.entries(books).filter(([id])=>divine||w.civic.groups[id]&&!w.civic.groups[id].extinct)
 // Simultaneous crossings are resolved by the saved map seed and hour.
 const reached=[]
 for(const [id,book]of entries){
  for(const row of progress(book,v.rules,divine)){
   if(row.ratio<1||seen?.some(m=>m.id===+id&&m.via===row.name))continue
   reached.push({id:+id,name:divine?r.gods[id].name:w.civic.groups[id].name,via:row.name,checks:row.checks,
    proof:proofs(w,book,row.name),tie:hash(w.seed,w.t,+id+31*(divine?divineRoutes:routes).indexOf(row.name))})
  }
 }
 if(!reached.length)return
 const best=reached.sort((a,b)=>b.tie-a.tie)[0]
 if(ongoing){
  // Each route is recognised once per actor and age. The very first
  // judgement stays frozen, including its contemporary allegiance.
  const crossings=v[list]??=[]
  for(const x of reached)crossings.push({...x,t:w.t,guard:r.guard,first:!v[k]&&x===best})
  if(v[k])return
 }
 v[k]={...best,t:w.t,guard:r.guard,player:divine?best.id===1:r.play==='league'?best.id===r.guard:null,
  simultaneous:reached.slice(1).map(x=>[x.id,x.via])}
 const msg='第 '+v.number+' 时代，'+best.name+'以'+best.via+'取胜。世界将继续演化。'
 log(w,msg,0,'victory',divine?w.focus:w.civic.groups[best.id].p).detail={age:v.number,via:best.via,winner:best.id,divine,guard:r.guard}
}
export function settleVictory(w){
 if(!w.river?.age)return
 verdict(w,false);verdict(w,true)
}
export function occupation(w,m,a){
 const r=w.river
 if(!r||r.play==='sandbox'||!m.rations||!a||a.dead||!['袭仓','出征'].includes(m.kind))return
 const p=m.p
 if(!w.civic.pairs[[m.from,m.to].sort((x,y)=>x-y).join('-')]?.war||w.build[p]?.clan!==m.to||!a.weapon||dist(p,a.p)>2)return
 const old=r.control[p]
 if(!old||old.id!==m.from)r.control[p]={id:m.from,other:m.to,p,since:w.t,supply:0,meals:[],lead:a.id}
 const post=r.control[p]
 if(post.meals.at(-1)?.[1]===w.t)return
 m.rations--;post.supply++;post.last=w.t
 post.meals.push([m.id,w.t])
 log(w,w.civic.groups[m.from].name+(post.supply===1?'在对岸立下岗哨':'继续驻守渡口')+'，拨了一份随军口粮。',a.id,'post',p)
 return true
}
function patrol(w){
 const r=w.river,v=r.age
 for(const [p,x]of Object.entries(r.control)){
  const g=w.civic.groups[x.id],t=w.civic.groups[x.other]
  const have=(g)=>g?.members.some(id=>{const a=w.people[id-1];return !a.dead&&a.hp>40&&dist(a.p,+p)<=2&&a.weapon})
  const atWar=w.civic.pairs[[x.id,x.other].sort((a,b)=>a-b).join('-')]?.war
  const kept=!!atWar&&have(g)&&w.build[p]?.kind==='store'&&w.build[p].clan===x.other&&w.t-x.last<=36
  if(!kept||have(t)){
   const book=v.civs[x.id]?.book
   if(book?.据点)delete book.据点[p]
   if(x.captured){
    if(t?.exile?.p===+p){
     if(!t.extinct&&w.build[p]?.kind==='store'&&w.build[p].clan===t.id){
      t.p=+p
      log(w,t.name+'重返旧都。先前失去的粮食和伤亡无法挽回。',0,'return',+p)
      ring(r.bonds,{kind:'收复',t:w.t,from:x.id,to:t.id,p:+p},128)
     }
     delete t.exile
    }
    delete x.captured
   }
   if(!kept)delete r.control[p]
   else x.since=w.t
   continue
  }
  if(w.t-x.since>=v.rules.hours&&!x.captured){
   x.captured=w.t
   if(t?.p===+p&&!t.exile){
    const next=t.stores.find(q=>q!==+p&&!r.control[q]?.captured&&w.build[q]?.clan===t.id)
    t.exile={t:w.t,p:+p,by:g.id,next}
    if(next!=null)t.p=next
    ring(r.bonds,{kind:'失守',t:w.t,from:t.id,to:g.id,p:+p,next},128)
    log(w,t.name+'的主仓失守，'+(next!=null?'议事者转到分仓':'议事者暂时无处征粮')+'。',0,'occupation',+p)
   }
  }
  if(w.t-Math.max(x.since,v.start)>=v.rules.hours&&x.last>=v.start){
   record(w,g.id,'据点',p,1,{by:x.lead,held:w.t-x.since,other:x.other})
   for(const [m,t]of x.meals)if(t>=v.start)record(w,g.id,'补给',m,1,{p})
  }
 }
}
export function delivered(w,g,m){
 if(!w.river?.age||!m.success||!m.arrivedHome||m.kind==='探路')return
 const other=w.civic.groups[m.to]
 if(!other||g.id===other.id)return
 if(m.payment){
  for(const [material,qty]of Object.entries(m.cargo))arrivals(w,g,other,m,material,qty,{id:m.lead})
 }
 const pact=w.civic.pairs[[m.from,m.to].sort((a,b)=>a-b).join('-')]
 if(['议约','驰援','赈济','赔偿','请粮'].includes(m.kind)||m.payment&&(pact?.ally&&m.promisedTrade||m.terms?.covenant))
  fulfil(w,g,other,m,m.payment?'如约返程':m.kind)
}
export function usedTechnology(w,g,kind,id,units,role,independent=false,teacher=0,receipt=null){
 const r=w.river
 if(!r?.age||!g||!id||!units||r.play==='sandbox')return
 const s=(r.age.progress[kind]??={})[g]??={amount:0,people:{},roles:{},taught:0}
 s.amount+=units;s.people[id]=(s.people[id]||0)+units
 if(role)s.roles[role]=1
 if(receipt){
  s.delivered=(s.delivered||0)+receipt.delivered
  ;(s.life??={})[id]=w.people[id-1]?.life
  ;(s.days??={})[Math.floor(w.t/24)]=1
  if(receipt.tutor)(s.mentors??={})[receipt.tutor]=w.people[receipt.tutor-1].life
  s.last={t:w.t,p:receipt.site,project:receipt.project}
 }
 if(independent){
  s.taught++
  if(freshTeaching(w))return attestPractice(w,g,kind,id,teacher,record)
  const a=w.people[id-1],elder=w.people[teacher-1]
  record(w,g,'手艺',id,1,{kind,teacher})
  if(teacher&&elder&&a&&a.generation>elder.generation&&a.id!==teacher)
   record(w,g,'后继',id,1,{kind,teacher})
 }
}
// Harvest, passage and reinforced tools have longer production cycles than
// carrying a handful of food. Keep their receipts in three disjoint 48h
// intervals before assessing use. A single harvest day cannot prove continuity.
const longCycle=(r,k)=>r.schema>=13&&(k==='水利'||k==='航运'||k==='铜作')
function streak(terms,spread){
 let owners=terms.at(-1).groups.map(c=>c.g),n=0
 for(let i=terms.length-1;i>=0;i--){
  const ids=new Set(terms[i].groups.map(c=>c.g))
  owners=owners.filter(g=>ids.has(g))
  if(owners.length<spread)break
  n++
 }
 return n
}
export function closeTerm(w,actual){
 const r=w.river,v=r.age,t=v.rules
 v.periods++
 let change
 for(const kind of (r.schema>=12?[...inventions,'铜作']:inventions)){
  if(r.advanced.includes(kind))continue
  const m=v.milestones[kind]??={streak:0,terms:[]}
  if(longCycle(r,kind))m.period=t.term*3
  if(actual[kind]===null)continue
  const qualified=(actual[kind]||[]).filter(x=>x.practitioners>=2&&x.canTeach&&x.units>=t.output&&x.changed)
  const n=new Set(qualified.map(x=>x.g)).size
  m.streak=n>=t.spread?m.streak+1:0
  const result={t:w.t,n,groups:qualified}
  if(r.schema>=13){
   result.attempts=(actual[kind]||[]).filter(x=>!qualified.includes(x)).sort((x,y)=>y.units-x.units).slice(0,3)
  }
  ring(m.terms,result,t.terms)
  if(longCycle(r,kind)||r.schema>=81)m.streak=streak(m.terms,t.spread)
  if(m.streak>=t.terms&&!change)change=kind
 }
 for(const k of Object.keys(v.progress))if(actual[k]!==null)delete v.progress[k]
 if(!change)return
 settleVictory(w)
 const evidence=v.milestones[change].terms
 const summary={number:v.number,title:v.title,start:v.start,end:w.t,guard:v.guard,guardEnd:r.guard,rules:{...t},
  winner:v.winner||null,immortal:v.immortal||null,result:v.winner?.name||'无霸主',change,evidence,
  scores:Object.keys(v.civs).map(id=>({id:+id,name:w.civic.groups[id]?.name,progress:progress(v.civs[id],t)})),
  gods:Object.keys(v.gods).map(id=>({id:+id,progress:progress(v.gods[id],t,true)}))}
 if(r.schema>=24){
  summary.crossings=v.crossings||[]
  if(r.play==='guardian')summary.godCrossings=v.godCrossings||[]
 }
 r.history.push(summary)
 r.advanced.push(change)
 r.age=initial(v.number+1,change+'时代',w.t,{...r.standards},r.guard)
 const msg='第 '+v.number+' 时代结束。'+(v.winner?summary.result+'夺得时代胜利':'这一时代无霸主')+'。'+change+'已经普及，改变了两地的生产或往来。'
 log(w,msg,0,'age',w.focus).detail={from:v.number,to:r.age.number,result:summary.result,change}
 return summary
}
function objective(w,g){
 const r=w.river,books=r.age.civs[g.id]
 const paths=progress(books,r.age.rules)
 const candidates=g.members.map(id=>w.people[id-1]).filter(a=>!a.dead&&a.age>=40&&dist(a.p,g.p)<=8)
 if(candidates.length<2)return
 const cur=g.goal?.name
 const speaker=candidates.find(a=>a.id===g.speaker)||candidates[0]
 const reasons=['边界积怨，守军缺粮','家家要有口粮，先把货送到','培养能独立造工具的下一代','找守信的伙伴分担风险','把河灯节教给往来的人','守护本地信俗']
 const values=[g.danger?.until>w.t?.87:.08,g.low||g.scarcity>4?.78:.21,
  candidates.some(a=>a.hand?.known.length)?.32:.1,Object.keys(g.known).length?.33:.05,
  candidates.some(a=>a.festival)?.35:.1,candidates.some(a=>a.religion||r.schema>=74&&a.lay?.last)?.4:0]
 const reviews=r.schema>=62
 const ranked=paths.map((v,i)=>({...v,i,score:values[i]+.55*v.ratio+hash(w.seed,g.id,i)*.28-(!reviews&&cur===v.name&&g.broken>=2?.5:0)}))
 ranked.sort((a,b)=>b.score-a.score)
 const meeting=reviews?reconsider(w,g,ranked,candidates):null
 const top=meeting?.top||ranked[0]
 if(cur===top.name)return
 const yes=[],no=[]
 for(const a of candidates){
  const protects=a.trait==='互助'&&top.name!=='军事'
  ;(a===speaker||protects||hash(w.seed,w.t,a.id)<.61?yes:no).push(a.id)
 }
 if(no.length>yes.length){
  if(meeting)meeting.entry.veto=true
  return
 }
 if(meeting)meeting.entry.chosen=top.name
 g.goal={name:top.name,leader:speaker.id,why:meeting?.entry.why||reasons[top.i],t:w.t,yes,no}
 ring(g.goals??=[],g.goal,8)
 log(w,g.name+'议定以'+top.name+'为先。'+g.goal.why,speaker.id,'goal',g.p)
}
export function goalBonus(g,kind){
 if(!g.goal)return 0
 const opts={军事:['出征','驰援','袭仓'],外交:['结盟','议和','赔偿','议约','求援','赈济'],经济:['换粮','易物','请粮'],科技:['易物','迁居'],文化:['迁居','结盟','易物'],信仰:['赈济','求援','议约']}
 return opts[g.goal.name]?.includes(kind)?18:0
}
export function runContest(w){
 const r=w.river
 if(!r?.age||r.play==='sandbox'||!w.civic)return
 if(r.schema>=74)settleLay(w,record)
 const v=r.age
 if(r.schema>=62&&!v.rules.practised){v.rules.practised=true;if(r.standards)r.standards.practised=true}
 patrol(w)
 scoreWatch(w)
 if(r.schema>=61)acceptUses(w,record)
 const term=(w.t-v.start)%v.rules.term===0
 if(term){
  const actual={}
  if(r.schema>=13&&(v.periods+1)%3!==0)for(const k of ['航运','水利','铜作'])if(!r.advanced.includes(k))actual[k]=null
  for(const g of Object.values(w.civic.groups)){
   if(g.extinct)continue
   const stock=g.stores.reduce((n,p)=>n+(w.build[p]?.stock||0),0)
   const fed=g.members.length>=3&&stock>=g.need&&g.low===0&&g.history.length>=2&&g.history.slice(-2).every(v=>v.stock>0)
   if(fed)record(w,g.id,'安居',w.t,1,{stock})
   closeSupply(w,g,stock,fed,record)
   for(const [k,map]of Object.entries(v.progress)){
    if(actual[k]===null)continue
    const s=map[g.id];if(!s)continue
    const ids=Object.keys(s.people).map(Number).filter(id=>{const a=w.people[id-1];return !a.dead&&a.tribe===g.id&&(!s.life||s.life[id]===a.life)})
    const roles=Object.keys(s.roles)
    if(k==='道路'&&r.schema>=81){
     ;(actual[k]??=[]).push({g:g.id,units:s.amount,practitioners:ids.length,roles,...roadEvidence(s,ids)})
     continue
    }
    const uses=s.amount,merchants=(g.ledger.imported||0)+(g.ledger.food||0)+(g.ledger.market||0)
    const flow=merchants-(g.previousFlow||0)
    const supplied=flow>0
    const linked=longCycle(r,k)
    const days=linked?Object.keys(s.days||{}).length:0
    const changed=roles.length>=2&&(linked?s.delivered>0&&days>=2:supplied)
    const teachers=linked&&k==='航运'&&Object.keys(s.mentors||{}).some(id=>{
     const a=w.people[id-1]
     return a&&!a.dead&&a.life===s.mentors[id]&&a.tribe===g.id
    })
    ;(actual[k]??=[]).push({g:g.id,units:uses,practitioners:ids.length,canTeach:linked&&k==='航运'?teachers:ids.some(id=>{
     const a=w.people[id-1]
     if(k==='铜作')return a.smith?.life===a.life&&a.smith?.made&&a.smith.uses>=2
     if(k==='石作')return a.hand?.known.some(n=>w.crafts.patterns[n-1]?.stone&&a.hand.practice[n])
     if(k==='农耕'||k==='水利')return s.people[id]>=2&&(a.role==='农夫'||a.labour?.filter(k=>k==='农夫').length>=2)
     if(k==='畜牧')return s.people[id]>=2&&(a.role==='牧人'||a.labour?.filter(k=>k==='牧人').length>=2)
     return s.people[id]>=2&&(a.hand?.used>=2||a.service>=2)
    }),changed,roles,flow,...(linked?{delivered:s.delivered||0,last:s.last,days}:{})})
   }
   g.previousFlow=(g.ledger.imported||0)+(g.ledger.food||0)+(g.ledger.market||0)
   objective(w,g)
  }
  closeTerm(w,actual)
 }
 settleVictory(w)
}
function reportIndustry(r,v){
 const out={}
 for(const kind of [...inventions,'铜作']){
  if(r.advanced.includes(kind))continue
  const length=v.rules.term*(longCycle(r,kind)?3:1)
  const end=v.start+(Math.floor((v.periods*v.rules.term)/length)+1)*length
  const active=Object.entries(v.progress[kind]||{}).map(([g,s])=>({g:+g,units:s.amount,people:Object.keys(s.people).length,last:s.last}))
  if(kind==='道路'&&r.schema>=81)for(const x of active){
   const s=v.progress[kind][x.g]
   x.steps=s.steps||0;x.trips=s.count||0
  }
  out[kind]={length,end,active:active.sort((x,y)=>y.units-x.units).slice(0,3),...(kind==='道路'&&r.schema>=81?{carriage:true}:{})}
 }
 return out
}
export function scoreboard(w){
 const r=w.river,v=r.age
 return {number:v.number,start:v.start,title:v.title,winner:v.winner||null,immortal:v.immortal||null,
  rules:v.rules,worlds:Object.values(w.civic?.groups||{}).filter(g=>!g.extinct).map(g=>({
   id:g.id,p:g.p,name:g.name,goal:g.goal,goals:g.goals||[],progress:progress(v.civs[g.id],v.rules),proof:v.civs[g.id]?.records||[],
   ...attainmentView(w,g,v.civs[g.id]),...festivalView(w,g),...layView(w,g,v.civs[g.id])})),
  pantheon:Object.values(r.gods||{}).map(g=>({id:g.id,name:g.name,progress:progress(v.gods[g.id],v.rules,true)})),
  ...(r.schema>=24?{crossings:v.crossings||[],godCrossings:v.godCrossings||[]}:{}),
   ...(r.schema>=13?{checkpoints:reportIndustry(r,v)}:{}),milestones:v.milestones,history:r.history}
}
