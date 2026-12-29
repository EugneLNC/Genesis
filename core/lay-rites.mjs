// A shrine belongs to a god. A local observance belongs to its practitioners.
// Only meetings and shifts the village can witness are written to its book.
import {dist,hash} from './web/land.js'
import {log} from './rules.mjs'

const names={粮:'谢仓',渡:'守渡',灯:'传灯'}
const queue=(rows,item,n)=>{rows.push(item);if(rows.length>n)rows.shift();return item}
const enabled=w=>w.river?.schema>=74&&w.river.play!=='sandbox'&&w.river.age&&w.civic
const personal=(row,a)=>row.id===a.id&&row.life===a.life&&row.result==='完成'&&!row.mission
const grain=row=>row.action==='取粮'?row.delta<0:
 (row.action==='入仓'||row.action==='运粮入仓')&&row.delta>0
function experience(w,a,g){
 const r=a.lastTransit,point=r&&w.traffic?.points[r.p]
 if(point&&r.result==='完成'&&r.t<w.t&&w.t-r.t<=36&&
    point.receipts.some(x=>personal(x,a)&&x.t===r.t&&x.action===r.action&&x.p===r.p&&
     x.kind===r.kind&&x.delta===r.delta&&x.wait===r.wait)){
  const fact={t:r.t,who:a.id,life:a.life,p:r.p,what:r.action,wait:r.wait}
  if(r.kind==='bridge')return {...fact,k:'渡',what:'走上桥面'}
  if(r.kind==='store'&&w.build[r.p]?.clan===g.id&&grain(r)){
   const prior=point.receipts.find(x=>personal(x,a)&&x.t<r.t&&x.t>=w.t-96&&grain(x))
   if(r.wait>0||prior)return {...fact,k:'粮',prior:prior?.t,delta:r.delta}
  }
 }
 // A local repeat can inspire a different observance. The festival itself
 // earns no faith credit, and a foreign pupil's cultural proof is excluded.
 const f=a.festival
 if(f?.origin===g.id&&f.since>=a.start&&f.count>=2&&f.last-f.since>=48&&w.t-f.last>=6&&w.t-f.last<=96){
  const receipt=g.fairs?.receipts.find(q=>q.t===f.last&&q.by===a.id&&q.origin===g.id&&q.k==='重温')
  if(receipt&&!receipt.recognised)
   return {k:'灯',t:f.last,who:a.id,p:receipt.p,life:a.life,what:'重温家乡的河灯节',prior:f.since}
 }
}
function consider(w,a,g){
 if(a.caution?.life===a.life&&a.caution.until>w.t)return
 const s=experience(w,a,g)
 if(!s)return
 const affinity=a.trait==='储备'&&s.k==='粮'||a.trait==='探索'&&s.k==='渡'||a.trait==='互助'&&s.k==='灯'
 if(hash(w.seed+s.t,a.id,s.k.charCodeAt(0))>(affinity?.52:.25)){
  a.caution={life:a.life,until:w.t+48}
  return
 }
 a.lay={first:w.t,home:g.id,life:a.life,source:s}
}
function parish(g){
 return g.layRites??={hours:0,rites:0,accepted:0,declined:0,returned:0,seq:0,halls:[],receipts:[],versions:[]}
}
const current=(a,g,t)=>a.lay&&a.lay.life===a.life&&a.lay.home===g.id&&
 !a.dead&&!a.religion&&t-(a.lay.last??a.lay.first)<=144
const matches=(b,v)=>b?.kind==='store'&&b.clan===v.home&&b.counterSerial===v.serial
const findHall=(s,v)=>s?.halls.find(h=>h.site===v.site&&h.serial===v.serial&&h.k===v.source.k)
const created=(s,v)=>findHall(s,v)||queue(s.halls,{site:v.site,serial:v.serial,k:v.source.k,
 witnesses:[],misses:[],shifts:0,voices:0},12)
function gathering(w,a,g,v){
 if(v.site!=null)return dist(a.p,v.site)<=4&&matches(w.build[v.site],v)
 // Decide where on physically arriving. A distant bridge can inspire a
 // custom at home. No trip or audience is conjured to spread it.
 const p=g.stores?.find(p=>dist(a.p,p)<=4&&w.build[p]?.kind==='store'&&w.build[p].clan===g.id)
 if(p==null)return false
 v.site=p;v.serial=w.build[p].counterSerial
 return true
}
const same=(a,b)=>a.id===b.id&&a.life===b.life
function observed(h,b,t){
 return h.witnesses.find(x=>same(x,b)&&x.t<t&&t-x.t<=96)
}
function mentor(w,v,a){
 return {id:a.id,life:a.life,t:w.t,p:a.p,prior:v.last}
}
function register(s,h,event){
 // Credit the rule that actually led to this meeting. Two invitations
 // on one shift may be settled after the first already changed the rule.
 const v=s.versions.find(z=>z.id===event.rule)
 if(v&&event.t>v.t){
  v.attempts++
  if(event.agreed){v.agreed++;return}
  if(++v.failed>=2&&!v.ended){v.ended=event.t;v.reason='改了问法后又两次被谢绝';delete h.version}
  return
 }
 if(event.agreed)return
 h.misses=h.misses.filter(x=>event.t-x.t<=144&&x.listener!==event.listener)
 queue(h.misses,{by:event.by,t:event.t,p:event.p,listener:event.listener,answer:event.answer},2)
 if(h.misses.length<2)return
 const question=h.misses.some(x=>x.answer==='手上有事')
 const revision=queue(s.versions,{id:++s.seq,site:h.site,k:h.k,t:event.t,by:event.by,failures:h.misses,
  prior:'问身边的乡亲',next:question?'等乡亲有空来问':'只问近期在场的人',question,
  attempts:0,waited:0,agreed:0,failed:0,returned:0},6)
 h.version=revision.id
 h.misses=[]
}
function audience(w,a,h,nearby,by,occupied,willing){
 const g=w.civic.groups[a.tribe],s=g.layRites
 const rule=s.versions.find(z=>z.id===h.version&&!z.ended&&z.t<w.t)
 let passed
 for(const b of nearby(a)){
  const z=by(b.id)
  if(!z||a===b||b.tribe!==a.tribe||b.kind!=='human'||b.dead||b.age<36||dist(a.p,b.p)>2||
     z.sleeping||z.breather||occupied.has(b.id)||b.lay?.last||a.lay.reply?.id===b.id&&a.lay.reply.until>w.t)continue
  const seen=observed(h,b,w.t)
  // After hearing that neighbours are busy, the invitation reverses.
  // A potential listener volunteers when able and pays their own hour.
  // No one sees a neighbour's private trust, mood, or future itinerary.
  if(rule?.question){
   if(b.lay||b.religion||b.caution?.life===b.life&&b.caution.until>w.t||
      dist(b.p,h.site)>4||!willing(w,z,g)){passed??=b.id;continue}
  }else if(rule&&!seen){passed??=b.id;continue}
  return {b,z,seen,rule,passed}
 }
 if(passed){
  rule.waited++
  a.lay.next=w.t+12
  rule.lastWait={t:w.t,p:a.p,by:a.id,who:passed}
  if(rule.waited>=3&&rule.attempts===0&&w.t-rule.t>=96){
   rule.ended=w.t;rule.reason='等了四天，错过至少三次相遇，仍无人能谈';delete h.version
  }
 }
}
function answer(w,a,b,z,g,willing){
 if(b.lay||b.religion)return '另有所信'
 if(b.caution?.life===b.life&&b.caution.until>w.t)return '暂不再谈'
 if(!willing(w,z,g))return '手上有事'
 const link=b.links?.[a.id],trust=link?.trust??38
 if(link?.hate>20||trust<28)return '不信任'
 const curious=b.trait==='探索'?.12:b.trait==='互助'?.06:0
 return hash(w.seed+w.t,b.id,a.id)<.16+trust/180+curious?'愿再想想':'不愿随俗'
}
const pending=new WeakMap()
function replace(w,plans,i,v,action,extra){
 const z=plans[i],a=z.a
 const facts=pending.get(w)||[]
 facts.push({t:w.t,by:a.id,name:a.name,life:a.life,home:a.tribe,p:a.p,k:v.source.k,
  site:v.site,serial:v.serial,action,work:z.action,...extra})
 pending.set(w,facts)
 plans[i]={a,e:z.e,action,target:a.p,breather:true,reason:'搁下'+z.action+'，'+action}
}
export function layShift(w,plans,nearby,willing){
 if(!enabled(w))return
 let index
 const by=id=>plans[(index??=new Map(plans.map((z,j)=>[z.a.id,j]))).get(id)]
 const occupied=new Set()
 for(let i=0;i<plans.length;i++){
  const z=plans[i],a=z.a
  if(a.kind!=='human')continue
  const g=w.civic.groups[a.tribe],v=a.lay
  if(v&&(!g||!current(a,g,w.t)||v.site!=null&&dist(a.p,v.site)<=4&&!matches(w.build[v.site],v))){
   delete a.lay
   continue
  }
  if(!g||a.religion||occupied.has(a.id)||!willing(w,z,g))continue
  if(!v){consider(w,a,g);continue}
  if(w.t-v.first<6||!gathering(w,a,g,v))continue
  const title=names[v.source.k]
  if(!v.last||w.t-v.last>=48){
   // A physically present neighbour sees the act but receives no point.
   const watched=[]
   for(const b of nearby(a)){
    if(a!==b&&!b.dead&&b.kind==='human'&&b.tribe===a.tribe&&b.age>=36&&
       dist(a.p,b.p)<=2&&!by(b.id)?.sleeping){
     watched.push({id:b.id,life:b.life,t:w.t,p:b.p,who:a.id})
     if(watched.length===12)break
    }
   }
   replace(w,plans,i,v,title+'礼',{watched})
   occupied.add(a.id)
   continue
  }
  if(v.next>w.t)continue
  const h=findHall(g.layRites,v)
  if(!h)continue
  const offer=audience(w,a,h,nearby,by,occupied,willing)
  if(!offer)continue
  const {b,seen,rule,passed}=offer,reply=answer(w,a,b,offer.z,g,willing)
  const agreed=reply==='愿再想想'
  const vessel={listener:b.id,listenerLife:b.life,guest:b.p,answer:reply,agreed,
   seen,passed,rule:rule?.id,mentor:mentor(w,v,a)}
  if(rule?.question){
   const ask=offer.z
   vessel.question=ask.action
   vessel.mentor.question=ask.action
   plans[index.get(b.id)]={a:b,e:ask.e,target:b.p,action:'问起'+title+'礼',breather:true,reason:'暂缓'+ask.action+'，请'+a.name+'讲讲这种礼俗'}
  }
  replace(w,plans,i,v,'说起'+title+'礼',vessel)
  occupied.add(b.id);occupied.add(a.id)
 }
}
function report(w,s,h,a,v,e){
 const b=w.people[e.listener-1]
 s[e.agreed?'accepted':'declined']++
 h.voices++
 v.next=w.t+36
 v.reply={id:e.listener,until:w.t+48}
 // A listener's own private decision only reaches the speaker as this answer.
 if(b&&!b.dead&&b.life===e.listenerLife&&b.tribe===a.tribe&&!b.lay&&!b.religion){
  if(e.agreed)b.lay={first:w.t,life:b.life,home:a.tribe,source:v.source,site:v.site,
   serial:v.serial,teacher:e.mentor,rule:e.rule}
  else if(e.answer!=='手上有事')b.caution={life:b.life,until:w.t+48}
 }
 register(s,h,e)
}
function confirm(w,s,h,a,v,e,record){
 h.shifts++;s.rites++
 for(const x of e.watched){
  const i=h.witnesses.findIndex(p=>same(p,x))
  if(i>=0)h.witnesses.splice(i,1)
  queue(h.witnesses,x,20)
 }
 delete e.watched
 if(!v.last&&v.teacher){
  s.returned++
  const rule=s.versions.find(z=>z.id===v.rule)
  s.lastStudent={by:a.id,t:w.t,p:a.p,k:e.k,site:v.site,teacher:v.teacher,work:e.work,rule:v.rule}
  if(rule){rule.returned++;rule.student=s.lastStudent}
 }
 if(v.era!==w.river.age.number){v.practice=[];v.era=w.river.age.number}
 v.last=w.t
 queue(v.practice,{p:a.p,t:w.t,work:e.work},3)
 e.n=v.practice.length;e.source=v.source;e.teacher=v.teacher
 if(e.n<3||w.t-v.practice[0].t<72)return
 const copy={life:a.life,kName:e.k,site:v.site,serial:v.serial,source:v.source,teacher:v.teacher,
  practice:v.practice.slice(),hours:3,p:a.p}
 if(!record(w,v.home,'民礼',a.id,1,copy))return
 e.signed=true
 v.proof={...copy,id:a.id,t:w.t,k:'民礼',n:1,keyId:a.id}
 log(w,a.name+'三次停下手里的活，行'+names[e.k]+'礼。'+w.civic.groups[v.home].name+'添了一位守礼人。',a.id,'ritual',a.p)
}
export function settleLay(w,record){
 if(!enabled(w))return
 const slips=pending.get(w)||[]
 pending.delete(w)
 for(const e of slips){
  const a=w.people[e.by-1],g=w.civic.groups[e.home]
  if(!a||a.act!==e.action||e.t!==w.t||e.life!==a.life||!g)continue
  const s=parish(g),v=a.lay
  const b=e.question&&w.people[e.listener-1]
  if(e.question&&(!b||b.life!==e.listenerLife||b.act!=='问起'+names[e.k]+'礼')){
   s.hours++;s.interrupted=(s.interrupted||0)+1;continue
  }
  s.hours+=e.question?2:1
  if(e.question)s.students=(s.students||0)+1
  if(!current(a,g,w.t)||a.tribe!==g.id){s.interrupted=(s.interrupted||0)+1;continue}
  const h=created(s,v)
  if(e.listener)report(w,s,h,a,v,e)
  else confirm(w,s,h,a,v,e,record)
  queue(s.receipts,e,16)
 }
 for(const [id,x] of Object.entries(w.river.age.civs)){
  const book=x.book.民礼
  if(!book)continue
  const g=w.civic.groups[id]
  for(const who of Object.keys(book)){
   const a=w.people[who-1]
   if(!g||g.extinct||!a||a.tribe!==+id||!current(a,g,w.t)||a.lay.era!==w.river.age.number||
      !a.lay.last||x.book.传统?.[who])delete book[who]
  }
 }
}
export function localFaith(x){
 const divine=Object.keys(x?.book.传统||{})
 if(!x?.book.民礼)return divine.length
 return new Set([...divine,...Object.keys(x.book.民礼)]).size
}
// Other people can have died or left. Their entries can fill the ordinary
// ring buffer without invalidating a long-standing member's active proof.
export function activeLay(w,x){
 return Object.keys(x?.book.民礼||{}).map(id=>w.people[id-1]?.lay?.proof)
  .filter(Boolean).sort((a,b)=>a.t-b.t)
}
export function layView(w,g,x){
 if(!enabled(w))return {}
 const s=g.layRites
 const people=x?.book.民礼||{}
 const proofs=activeLay(w,x)
 const taught=s?.versions.findLast(q=>q.returned>0)
 const latest=s?.versions.at(-1)
 return {lay:{devout:Object.keys(people).length,divine:Object.keys(x?.book.传统||{}).length,
  hours:s?.hours||0,rites:s?.rites||0,declined:s?.declined||0,accepted:s?.accepted||0,returned:s?.returned||0,
  listeners:s?.students||0,receipts:s?.receipts.slice(-3)||[],
  versions:structuredClone([taught!==latest&&taught,latest].filter(Boolean)),student:taught?.student||s?.lastStudent,
  proof:proofs.at(-1)}}
}
