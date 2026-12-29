// A capital can authorise a move. It cannot cast a vote on behalf of the
// residents of a distant granary. A petition, a trip and a return are separate.
import {dist,tile,item,near} from './web/land.js'
import {ask,petition} from './works.mjs'
import {register} from './inquiry.mjs'
import {log} from './rules.mjs'
import {changeStock} from './stockbook.mjs'

export const districtLaw=w=>w.river?.schema>=51&&w.river.play!=='sandbox'&&!w.fixedRoutines
const keep=(xs,x,n=16)=>{xs.push(x);if(xs.length>n)xs.shift();return x}
const free=(a,g)=>a&&!a.dead&&a.tribe===g.id&&a.age>=48&&!a.duty&&!a.guide&&!a.construction&&!a.project&&!a.boatJob
const members=(w,g,p,r)=>g.members.map(id=>w.people[id-1]).filter(a=>free(a,g)&&dist(a.p,p)<=r)
const owns=(w,g,p)=>w.build[p]?.kind==='store'&&w.build[p].clan===g.id&&!w.river.control?.[p]?.captured
const supported=v=>v.yes.length>=2&&v.yes.length>v.no.length
const current=(w,d)=>w.river.versions[d.version]
function finishHearing(w,d,outcome,child){
 const v=w.river.versions[d.pending.v]
 if(v)v.outcome={t:w.t,result:outcome,child}
 const q=w.river.councils.find(x=>x.v===d.pending.v)
 if(q)q.followup={t:w.t,result:outcome,child}
 if(child){delete d.address;delete d.last}
 delete d.pending
}
const axes=['known','onsite','fed','hands','setback']
const state=x=>axes.reduce((n,k,j)=>n+(x[k]?1<<j:0),0)
const cases=Array.from({length:32},(_,i)=>Object.fromEntries(axes.map((k,j)=>[k,!!(i&(1<<j))])))
const fault=x=>!x.known?'没有分仓地址':!x.onsite?'无人到仓前核实':!x.fed?'仓里没有口粮':!x.hands?'仓前人手不足':'尚未办成'
const adopted=(w,g,d,spec)=>{
 const v=register(w,{kind:'属地议程',tribe:g.id,owner:g.id,source:'属地复盘',adopted:true,parent:d.version||0,...spec})
 d.version=v.id
 return v
}
// Each settlement adds predicates only for observed failures. The same tests
// generate the displayed JS and the finite table actually used by the game.
function program(keys){
 const pre=keys.includes('setback')
 const lacks=keys.filter(k=>k!=='setback')
 const code=['x => {']
 if(pre)code.push('  if (x.setback) return "等候新信"')
 if(lacks.length)code.push('  if ('+lacks.map(k=>'!x.'+k).join(' || ')+') return '+(lacks.length===1&&lacks[0]==='known'?'"报址"':'x.known ? "走访" : "报址"'))
 code.push('  return "原地核办"','}')
 const table=cases.map(x=>pre&&x.setback?'等候新信':lacks.some(k=>!x[k])?x.known?'走访':'报址':'原地核办')
 return {keys,code:code.join('\n'),table}
}
function record(w,g,d,at,action,result,failed,extra={}){
 const row=keep(d.history,{t:w.t,v:d.version,mandate:d.pending.v,i:at,action,result,failed,...extra},24)
 if(!failed||!['原地核办','走访'].includes(action))return row
 const prior=current(w,d)
 const recent=d.history.filter(z=>z.v===prior.id&&z.action===action&&z.failed).slice(-2)
 if(recent.length<2||recent[0].t>=w.t)return row
 const keys=new Set(prior.keys)
 for(const r of recent){
  const x=cases[r.i]
  const why=action==='走访'?'setback':axes.slice(0,4).find(k=>!x[k])
  if(why)keys.add(why)
 }
 if(keys.size===prior.keys.length)return row
 const spec=program([...keys])
 // The retry penalty is only used after a report actually reached the capital.
 const replay=recent.map(r=>({t:r.t,case:r.result,before:prior.table[r.i],after:spec.table[r.i],i:r.i})).filter(r=>r.before!==r.after)
 if(!replay.length)return row
 for(const h of d.history)if(h.completed&&prior.table[h.sent??h.i]!==spec.table[h.sent??h.i])return row
 const why=recent.map(y=>'第 '+y.t+' 时'+y.result).join('，')+'。'+(action==='走访'?'等本地人带回新消息再派人。':'先补齐缺的条件，再请分仓居民自己决定。')
 const recheckRows={all:cases.length,examples:replay,observed:new Set(replay.map(z=>z.i)).size,changed:spec.table.filter((x,i)=>x!==prior.table[i]).length}
 const v=adopted(w,g,d,{...spec,name:action==='走访'?'旧信不再重用':'先核实分仓',why,evidence:recent.map(z=>z.t),recheckRows})
 log(w,g.name+'改了迁居的议程。'+why,0,'constitution',g.p).detail={g:g.id,fromVersion:prior.id,toVersion:v.id,mandate:row.mandate}
 return row
}

// Only in-person memories brought within hearing distance enter the docket.
// Never query the live contents of g.stores, even to pick the best destination.
function readDistrict(w,g,d,local){
 const files=new Map()
 for(const a of local)for(const m of a.memory||[]){
  if(m.k!=='house'||m.source||m.building!=='store'||m.clan!==g.id||m.p===g.p||m.t>w.t||m.t<w.t-168)continue
  if(!files.has(m.p)||files.get(m.p).t<m.t)files.set(m.p,{p:m.p,t:m.t,stock:m.stock||0,witness:a.id})
 }
 if(d.address&&d.address.p!==g.p&&d.address.t>=w.t-240&&(files.get(d.address.p)?.t??-1)<d.address.t)files.set(d.address.p,d.address)
 const options=[]
 for(const m of files.values()){
  const people=local.filter(a=>dist(a.p,m.p)<=5)
  const witness=people.find(a=>dist(a.p,m.p)<=1)
  const onsite=!!witness
  if(onsite&&!owns(w,g,m.p))continue
  const note=onsite?{p:m.p,witness:witness.id,t:w.t,stock:w.build[m.p].stock}:m
  const hands=people.filter(a=>a.food>=42).length>=2,fed=note.stock>0
  const changed=d.last&&note.t>d.last.t&&fed&&(!d.last.stock||onsite&&hands)
  const setback=!!(d.last&&d.last.p===m.p&&d.last.t>=w.t-120&&!changed)
  const flags={known:true,onsite,fed,hands,setback}
  const priority=(setback?-20:0)+(onsite?4:0)+(flags.hands?2:0)+(flags.fed?1:0)
  options.push({flags,people,note,priority})
 }
 const best=options.sort((a,b)=>b.priority-a.priority||b.note.t-a.note.t||a.note.p-b.note.p)[0]
 if(best){d.address=best.note;return best}
 delete d.address
 return {flags:cases[0],people:[]}
}

function hearing(w,g,p,locals,divide){
 if(!owns(w,g,p))return {result:'原来的分仓已不可用'}
 const stock=w.build[p].stock
 if(stock<1)return {result:'仓里没有口粮',stock}
 const voters=ask(w,{id:g.id,p},locals,'迁居')
 const votes={yes:voters.yes,no:voters.no,reasons:voters.reasons}
 if(!supported(votes)){
  const veto=voters.yes.length+voters.no.length>=2
  return {result:veto?'分仓居民没有同意':'仓前人手不足',veto,stock,...votes}
 }
 const staying=g.members.filter(id=>{
  const a=w.people[id-1]
  return a&&!a.dead&&a.tribe===g.id&&a.age>=48&&!votes.yes.includes(id)
 })
 if(staying.length<2)return {result:'主仓或分仓留不够人手',stock,...votes}
 const ng=divide(w,g,p,votes.yes,'主仓同意迁居，分仓居民在仓前自愿立乡。')
 return {result:ng?ng.name+'独立':'主仓或分仓留不够人手',stock,...votes,child:ng?.id}
}

function proposeDepot(w,g,d,local,b){
 if(g.project||g.lastBuild>w.t-36||d.requested===d.pending.v)return '等候工程消息'
 if(b.wood<5||b.stone<1||b.stock<=Math.max(g.need,g.statute?.reserve||0)||g.low>=2)return '保留工粮，材料未齐'
 const crew=local.filter(a=>a.food>42)
 const observers=crew.filter(a=>dist(a.p,g.p)>=4)
 for(const a of observers)for(const p of [a.p,...near(a.p)]){
  if(dist(p,g.p)<5||tile(w,p)<4||tile(w,p)>=7||w.build[p]||item(w,p)||w.river.roads[p])continue
  const job=petition(w,g,'分仓',p,crew,a.name+'见到一处空地，提请众人决定是否先建分仓')
  if(!job)return '暂未开工'
  d.requested=d.pending.v
  d.pending.work={id:job.id,t:w.t,p,by:a.id}
  return job.status==='搁置'?'新仓未能开工':'另交居民表决，分仓开始备料'
 }
 return '等人带回可用的仓址'
}

function commission(w,g,d,local,x,i){
 const p=x.note.p
 if(w.civic.parties.some(m=>!m.done&&m.from===g.id&&m.kind!=='传令'))return '已有同乡在外'
 if(g.danger?.until>=w.t||g.low>=2)return '暂不离村'
 const voters=ask(w,g,local,'走访')
 const volunteers=local.filter(a=>voters.yes.includes(a.id)&&a.id!==g.statute?.officer&&a.food>=65&&a.water>=50&&a.hp>=62)
 const a=!x.flags.fed&&volunteers.find(a=>a.trait==='互助'&&a.bag>=2&&!a.load&&a.seedTrip?.picked==null)||volunteers[0]
 if(!a||!supported(voters))return '未凑齐同意走访的人手'
 if(dist(a.p,g.p)+2*dist(g.p,p)>Math.min(96,d.pending.until-w.t))return '来不及在授权到期前返回'
 const m={id:++w.civic.seq,kind:'访仓',stage:'集结',p,home:g.p,since:w.t,from:g.id,to:g.id,life:a.life,
  lead:a.id,ids:[a.id],cargo:{},reason:'把迁居议案带到分仓，等当地人自己表决。',
  districtVisit:{v:d.pending.v,i,at:x.note.t,by:x.note.witness,deadline:Math.min(w.t+96,d.pending.until)}}
 a.duty=m.id
 w.civic.parties.push(m)
 d.await={id:m.id,deadline:m.districtVisit.deadline}
 log(w,g.name+'请'+a.name+'去分仓听听当地人的意见。',a.id,'constitution',g.p).detail={g:g.id,unit:m.id,p,heard:x.note.t,by:x.note.witness,yes:voters.yes,no:voters.no,reasons:voters.reasons}
 return '使者准备出发'
}

function apply(w,g,d,local,divide,origin=false){
 const b=w.build[g.p]
 const x=readDistrict(w,g,d,local)
 const {flags,note}=x,i=state(flags),action=current(w,d).table[i]
 let result,child,vote
 d.next=w.t+48
 if(action==='原地核办'){
  if(flags.onsite&&flags.fed&&flags.hands){
   vote=hearing(w,g,note.p,x.people,divide)
   result=vote.result;child=vote.child
  }else result=fault(flags)
 }else if(action==='走访'){
  result=commission(w,g,d,local,x,i)
  if(!d.await)d.next=w.t+24
 }else if(action==='报址'){
  result=proposeDepot(w,g,d,local,b)
  d.next=w.t+24
 }else result='暂缓重访，等人带回新消息'
 const failed=action==='原地核办'&&!child&&!vote?.veto
 const previous=d.history.at(-1)
 const row=record(w,g,d,i,action,result,failed,{p:note?.p,seen:note?.t,by:note?.witness,unit:d.await?.id,
  work:d.pending.work?.id,completed:!!child,...vote})
 if(!origin&&!d.await&&(!previous||previous.result!==result||failed))
  log(w,g.name+'复核迁居的条件，'+result+'。',0,'constitution',g.p).detail={g:g.id,agenda:row.v,mandate:row.mandate,action,result}
 if(child||vote?.veto)finishHearing(w,d,result,child)
 return row
}

export function signedDistrict(w,g,row,divide){
 const d=g.district??={history:[]}
 if(!d.version)adopted(w,g,d,{...program([]),name:'原地核办',why:'先由同在主仓和分仓附近的居民核实。',evidence:[]})
 d.pending={t:w.t,v:row.v,home:g.p,until:w.t+288}
 const receipt=apply(w,g,d,members(w,g,g.p,8),divide,true)
 row.outcome=receipt.child?receipt.result:'居民同意迁居，'+receipt.result
 row.authorized=true
 row.agenda=receipt.v
 if(receipt.child)row.newGroup=receipt.child
 return !!receipt.child
}

export function reviewDistrict(w,g,divide){
 const d=g.district
 if(!districtLaw(w)||!d?.pending||g.extinct)return
 if(d.await){
  if(w.t<=d.await.deadline)return
  const {id}=d.await
  delete d.await
  log(w,g.name+'等到约定的期限仍未收到回信，无法确认分仓的情况。',0,'constitution',g.p).detail={g:g.id,unit:id,mandate:d.pending.v}
  // Silence is not testimony, in particular not a no vote.
  d.next=w.t+48
 }
 if(w.t>=d.pending.until||g.p!==d.pending.home){
  const reason=w.t>=d.pending.until?'迁居授权已到期':'主仓已经迁移'
  log(w,g.name+'的'+reason+'，须重新征求意见。',0,'constitution',g.p).detail={g:g.id,mandate:d.pending.v}
  finishHearing(w,d,reason)
  return
 }
 if(w.t<d.next||!owns(w,g,g.p))return
 const local=members(w,g,g.p,8)
 if(local.length>=2)apply(w,g,d,local,divide)
}

// A mandate travels with one consenting messenger using the ordinary movement,
// hunger and crossing rules. A loss en route cannot update the capital early.
export function visit(w,g,m,a,divide){
 const z=m.districtVisit,d=g?.district
 if(!districtLaw(w)||!d?.pending||d.pending.v!==z.v||d.await?.id!==m.id||w.t>z.deadline||
    !a||a.dead||a.hp<=20||a.food<19||a.guide||a.life!==m.life||a.tribe!==m.from||a.duty!==m.id)return true
 if(m.stage==='集结'){
  if(a.p!==m.home)return false
  if(g.p!==m.home||!owns(w,g,m.home))return true
  m.stage='去程';m.left=w.t
  return false
 }
 if(m.stage==='去程'){
  if(a.p!==m.p)return false
  const locals=members(w,g,m.p,5)
  let donated=0
  // Some witnesses can choose to give one of their own spare rations,
  // never a unit from the communal stores or another person's cargo.
  if(owns(w,g,m.p)&&w.build[m.p].stock===0&&a.trait==='互助'&&a.bag>=2&&!a.load&&a.seedTrip?.picked==null&&a.food>=64&&locals.length>=2){
   a.bag--;donated=1;changeStock(w,w.build[m.p],1,'访仓捐粮',a.name)
  }
  z.report={t:w.t,...hearing(w,g,m.p,locals,divide),donated}
  m.stage='回程';m.reason='把分仓居民的答复带回主仓。'
  log(w,a.name+'到达分仓，'+z.report.result+'。',a.id,'constitution',m.p).detail={g:g.id,unit:m.id,atBranch:true,...z.report}
  return false
 }
 if(m.stage!=='回程'||a.p!==m.home)return false
 if(g.p!==m.home||!owns(w,g,m.home)||!z.report)return true
 const report=z.report,ok=!!report.child
 delete d.await
 if(!ok&&!report.veto)d.last={t:report.t,p:m.p,stock:report.stock||0}
 const reply=state({known:true,onsite:false,fed:report.stock>0,hands:report.yes?.length>=2,setback:!ok&&!report.veto})
 record(w,g,d,reply,'走访',report.result,!ok&&!report.veto,{sent:z.i,unit:m.id,p:m.p,at:report.t,heard:w.t,spent:w.t-m.since,report,completed:ok})
 log(w,a.name+'回到'+g.name+'，带回 '+(w.t-report.t)+' 小时前的答复。'+report.result+'。',a.id,'constitution',m.home).detail={g:g.id,unit:m.id,heard:w.t,report}
 if(ok||report.veto)finishHearing(w,d,report.result,report.child)
 else d.next=w.t+48
 return true
}
