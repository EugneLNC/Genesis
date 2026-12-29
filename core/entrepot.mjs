// Public market letters travel with people. A camp learns about a distant
// counter only from a dated letter brought to its store by a living witness.
import {dist,hash,valid} from './web/land.js'
import {log} from './rules.mjs'
import {routeBySight} from './path.mjs'
import {relation} from './social.mjs'
import {askAgain,renewalView} from './renewal.mjs'
export const exchanges=w=>w.river?.schema>=41&&w.river.play!=='sandbox'&&!w.fixedRoutines
const goods={stock:'粮',wood:'木',stone:'石'}
const keys=Object.keys(goods),round=n=>Math.round(n*100)/100
const held=(arr,x,n=12)=>{arr.push(x);if(arr.length>n)arr.shift();return x}
const read=g=>g?.tradeBook?.exchange
const name=(w,id)=>w.civic.groups[id]?.name||'迁走的集市'
const pair=(w,i,j)=>w.civic.pairs[Math.min(i,j)+'-'+Math.max(i,j)]
function journal(w,g,msg,activity,a){
 const x=log(w,g.name+' · '+msg,a?.id||0,'commerce',g.p)
 x.detail={g:g.id,market:activity}
}
function book(g){
 const desk=g.tradeBook??={open:[],samples:[],invoices:[],rules:[],edition:0}
 return desk.exchange??={quotes:{},trips:[],shifts:[],legs:[],edits:[],standing:{},v:0,next:0}
}
function tally(w){
 return w.river.exchanges??={sought:0,letters:0,heard:0,shifts:0,revised:0,applied:0,proposed:0,
  started:0,ready:0,handed:0,returned:0,unpaid:0,lost:0,margin:0}
}
const three=values=>Object.fromEntries(keys.map(k=>[k,Math.max(0,Math.min(3,Math.floor(values[k]||0)))]))
// Only local surplus, unmet demand and approximate relative prices are public.
// This never provides ownership of goods or a live feed into another depot.
export function sheet(w,g,q,free){
 const spare=three(free),needs=three(q.gap)
 return {id:g.id,p:g.p,t:w.t,spare,needs,price:Object.fromEntries(keys.map(k=>[k,round(q.price[k])]))}
}
function credible(w,i,j){
 const r=pair(w,i,j)
 return i!==j&&!r?.war&&!(r?.hate>=35)
}
function readLetter(w,g,stamp,by,channel,proof=0){
 const x=stamp
 if(!x||w.t-x.t>144||x.t>w.t||!credible(w,g.id,x.id))return
 const book0=book(g),before=book0.quotes[x.id],seen=g.known[x.id]
 if(before?.t>=x.t||seen&&seen.p!==x.p&&seen.t>=x.t)return
 const quote={...x,by,proof,channel,heard:w.t}
 book0.quotes[x.id]=quote
 // Knowing an address does not supply inventory values. Keep current
 // first-hand information if the letter confirms the previous address.
 if(!seen||seen.p!==x.p||w.t-seen.t>240&&seen.t<x.t)g.known[x.id]={t:x.t,p:x.p}
 if(!before||w.t-before.t>=48){
  if(!before)journal(w,g,'带回'+name(w,x.id)+'的价单。消息写于第 '+x.t+' 时。','新市')
  tally(w).heard++
 }
 if(channel==='相遇'||channel==='看榜'||channel==='路牌')tally(w).letters++
 return quote
}
export function deliveredSheet(w,g,x,m,where){
 if(!exchanges(w))return
 return readLetter(w,g,x,m.lead,where,m.id)
}

const points=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
const directions=['东','东南','南','西南','西','西北','北','东北']
const sign=(x,y)=>(Math.round(Math.atan2(y,x)*4/Math.PI)+8)%8
const towards=(p,q)=>sign((q&255)-(p&255),(q>>8)-(p>>8))
const legal=(w,g,a,z)=>a.tribe===g.id&&a.kind==='human'&&!a.dead&&a.age>=54&&!a.guide&&!a.duty&&!a.project&&!a.load&&
 !a.suggestion&&!a.construction&&!a.seedTrip&&!a.boatJob&&!a.exchange&&!a.yardPlan&&!a.wayfinding&&!a.refuge&&
 !(a.scared>=w.t)&&!z.policyChoice&&!z.foe&&!z.guided&&!z.emergency&&!z.research&&!z.e?.action&&
 !z.sleeping&&!z.breather&&!z.cooperate&&!z.commitment&&!z.e?.cold&&!z.e?.hot&&
 ['采木','采石','探索','觅食'].includes(z.action)
const stamp=(a,t)=>a?.counter&&a.counter.life===a.life&&a.counter.tag.id===a.tribe&&t-a.counter.tag.t<=96?a.counter.tag:null
function contact(w,a,b){
 if(!b||b===a||b.kind!=='human'||b.dead||b.age<40||!b.tribe||!credible(w,a.tribe,b.tribe)||dist(a.p,b.p)>2)return
 const v=relation(a,b),u=relation(b,a)
 if(v.trust<35||u.trust<35||v.hate>25||u.hate>25)return
 const old=stamp(b,w.t),own=stamp(a,w.t)
 if(old&&(!a.mail||a.mail.tag.t<old.t))a.mail={tag:old,life:a.life,id:a.tribe,from:b.id,t:w.t,p:a.p}
 if(own&&(!b.mail||b.mail.tag.t<own.t))b.mail={tag:own,life:b.life,id:b.tribe,from:a.id,t:w.t,p:b.p}
}
function deliver(w,g,a){
 const m=a.mail
 if(!m)return
 delete a.mail
 if(m.life!==a.life||m.id!==g.id||w.t-m.t>72)return
 const news=readLetter(w,g,m.tag,a.id,m.sign?'路牌':m.board?'看榜':'相遇',m.from||0)
 if(news&&m.sign)news.site=m.p
 a.lastBoard={id:m.tag.id,t:m.tag.t,life:a.life}
 return news
}

// A volunteer can spend an hour displaying their stamped price list where
// they actually pass. People who miss one another may still meet through a
// notice. Only read the 13 locations within two steps of the person here.
const around=[0,1,-1,2,-2,256,-256,512,-512,257,255,-255,-257]
function pickUp(w,g,a){
 const posts=w.river.marketPosts
 if(!posts)return
 for(const d of around){
  const p=a.p+d
  if(!valid(p)||dist(a.p,p)>2)continue
  const note=posts[p],tag=note?.tag
  if(!tag||tag.id===g.id||w.t-tag.t>96||!credible(w,g.id,tag.id))continue
  if(a.mail?.tag.t>=tag.t||a.lastBoard?.life===a.life&&a.lastBoard?.id===tag.id&&a.lastBoard.t>=tag.t)continue
  a.mail={life:a.life,id:g.id,tag,p,t:w.t,from:note.who,sign:true}
 }
}
function displayHere(w,g,a,x){
 const tag=stamp(a,w.t)
 if(!tag||x.back||x.steps<5||x.posted&&dist(x.posted,a.p)<6||w.river.marketPosts?.[a.p]?.t>w.t-48)return
 const notes=w.river.marketPosts??={},order=w.river.postOrder??=[]
 const p=a.p
 const note={who:a.id,tag,t:w.t}
 notes[p]=note
 order.push([p,w.t])
 while(order.length>64||order[0][1]<w.t-144){
  const [q,t]=order.shift()
  if(notes[q]?.t===t)delete notes[q]
 }
 x.posted=p;x.steps++
 return true
}

// Suppress a direction for the same material after a fruitless journey.
// Only two different shortages justify applying it to all needs. A later
// contact in that direction supplies an immediate counterexample.
export function surveyRules(rows){
 const clauses=[]
 for(let i=0;i<8;i++){
  const local=rows.filter(e=>e.i===i)
  if(!local.length)continue
  const last=local.findLastIndex(e=>e.met)
  const failures=local.slice(last+1)
  const needs=[...new Set(failures.map(e=>e.need))]
  if(!needs.length)continue
  const proof=failures.map(x=>x.t)
  if(needs.length>=2&&last<0)clauses.push({i,proof})
  else for(const need of needs)clauses.push({i,need,proof:failures.filter(e=>e.need===need).map(e=>e.t)})
 }
 return clauses
}
export const readDirection=(rules,x)=>rules.some(r=>r.i===x.i&&(!r.need||r.need===x.need))?'改向':'前往'
export function directionCode(rules=[]){
 if(!rules.length)return 'x => "前往"'
 const parts=rules.map(r=>'(x.i === '+r.i+(r.need?' && x.need === '+JSON.stringify(r.need):'')+')')
 return 'x => '+parts.join(' || ')+' ? "改向" : "前往"'
}

// Prospectors choose a direction, not a distant partner. Failed directions
// lose priority for the same commodity until an actual visit revises them.
function bearings(w,g,a,b,need){
 const prefer=Object.keys(goods).indexOf(need)
 const first=Math.floor(hash(w.seed+prefer*17,g.id,Math.floor(a.age/48))*8)
 const rules=surveyRules(b.trips.filter(v=>w.t-v.t<360))
 let best,plain
 for(let i=0;i<8;i++){
  const [dx,dy]=points[i],far=dx&&dy?9:16
  const x=(g.p&255)+dx*far,y=(g.p>>8)+dy*far,p=x+(y<<8)
  if(x<0||x>255||!valid(p))continue
  const met=Object.values(b.quotes).some(c=>w.t-c.t<144&&towards(g.p,c.p)===i)
  // A straight exploratory course competes with following an observed
  // settlement. Once this direction is known, try an unexplored neighbour.
  const site=a.memory.find(v=>v.k==='house'&&v.clan&&v.clan!==g.id&&!v.source&&v.t+48>=w.t&&towards(g.p,v.p)===i)
  const base=(site&&!met?5:0)+(i===first?1:.8*hash(w.seed+g.id,i,prefer))-(met?3:0)
  const score=base-(readDirection(rules,{i,need})==='改向'?2:0)
  const pick={i,p:site?.p??p,score,base}
  if(!plain||base>plain.base)plain=pick
  if(!best||score>best.score)best=pick
 }
 if(!best)return
 if(best.i!==plain.i){
  tally(w).shifts++
  const proof=rules.find(r=>r.i===plain.i&&(!r.need||r.need===need))
  held(b.shifts,{t:w.t,who:a.id,need,from:directions[plain.i],to:directions[best.i],
   why:proof?.proof||[],code:directionCode(rules)},4)
 }
 return best
}
function scout(w,g,a,b,tag){
 if(b.walk||b.next>w.t||a.food<74||a.water<63||a.hp<80||g.low>=2)return
 const supplies=keys.filter(k=>tag.spare[k]>0)
 const needs=keys.filter(k=>tag.needs[k]>0)
 if(!supplies.length||!needs.length)return
 const enquiry=w.river.schema>=45?askAgain(w,g):null
 const check=enquiry&&needs.includes(enquiry.get)&&credible(w,g.id,enquiry.id)
 const deficit=check?enquiry.get:needs.sort((x,y)=>tag.price[y]-tag.price[x])[0]
 const signs=Object.values(b.quotes).filter(v=>w.t-v.t<96)
 if(signs.some(v=>v.spare[deficit]&&supplies.some(k=>v.needs[k]))&&signs.length>=2)return
 const next=check?{p:enquiry.p,i:towards(g.p,enquiry.p)}:bearings(w,g,a,b,deficit)
 if(!next)return
 const first={id:a.id,life:a.life,home:g.p,since:w.t,need:deficit,i:next.i,p:next.p}
 if(check){
  enquiry.started=w.t;enquiry.by=a.id
  first.check=enquiry.id
 }
 b.walk=first
 a.errand={...first,g:g.id,steps:0,path:[a.p],chart:{}}
 tally(w).sought++
}
function record(w,g,b,a,probe){
 if(!b.walk||b.walk.since!==probe.since||b.walk.life!==probe.life||b.walk.id!==probe.id)return
 const met=probe.met||0
 const old=directionCode(surveyRules(b.trips.filter(v=>w.t-v.t<360)))
 held(b.trips,{t:w.t,since:probe.since,id:probe.id,need:probe.need,i:probe.i,dir:directions[probe.i],
  ...(probe.check?{check:probe.check}:{}),
  met,site:probe.site||0,why:met?'带回价单':probe.why||'空手而回',steps:probe.steps,path:probe.path.slice(-48)})
 const code=directionCode(surveyRules(b.trips.filter(v=>w.t-v.t<360)))
 if(old!==code){
  b.mapV=(b.mapV||0)+1
  held(b.maps??=[],{t:w.t,who:probe.id,v:b.mapV,dir:directions[probe.i],met,old,code},3)
 }
 b.next=w.t+(met?24:12);delete b.walk
 if(a)delete a.errand
}
function go(w,g,a,b,trip,z,others){
 if(w.t-trip.since>=64)return record(w,g,b,a,trip)
 const home=dist(g.p,a.p)
 if(home<=2&&trip.back)return record(w,g,b,a,trip)
 if(!legal(w,g,a,z)||a.food<55||a.water<39||a.hp<70)return
 if(a.food<67||a.water<49||trip.steps>=20||home>=17||w.t-trip.since>26||trip.p===a.p){
  trip.back=true
  if(!trip.why)trip.why=a.food<67||a.water<49?'先补给':'没有新消息'
 }
 let target=trip.p
 if(!trip.back){
  const sight=a.sight||4
  const who=others.find(x=>x.tribe&&x.tribe!==g.id&&(!trip.check||x.tribe===trip.check)&&stamp(x,w.t)&&dist(a.p,x.p)<=sight)
  const shop=a.memory.find(x=>x.k==='house'&&x.building==='store'&&x.clan&&x.clan!==g.id&&
   (!trip.check||x.clan===trip.check)&&x.t===w.t&&!x.source&&dist(a.p,x.p)<=sight)
  if(who)target=who.p
  if(shop){
   target=shop.p
   if(dist(a.p,target)<=2&&w.build[target]?.clan===shop.clan){
    const tag=read(w.civic.groups[shop.clan])?.posted
    if(tag&&tag.p===target&&w.t-tag.t<=96)a.mail={tag,t:w.t,id:g.id,life:a.life,p:a.p,board:true}
   }
  }
  if(a.mail&&a.mail.t>=trip.since&&(!trip.check||a.mail.tag.id===trip.check)){
   trip.back=true;trip.site=a.p
  }
  if(displayHere(w,g,a,trip))return {a,e:z.e,action:'留下价单',target:a.p,reason:'在经过的路口留下本地余货和需求'}
 }
 if(trip.back)target=g.p
 if(trip.path.at(-1)!==a.p)trip.path.push(a.p)
 const next=routeBySight(w,a,trip.chart,target)
 trip.steps++
 return {a,e:z.e,action:trip.back?'带信回市':'寻访集市',target:next,reason:trip.back?'回营报告亲历':goods[trip.need]+'紧缺，往'+directions[trip.i]+'打听'}
}
export function walkMarkets(w,a,z,others,price){
 if(!exchanges(w)||a.kind!=='human'||!a.tribe||a.dead||a.age<40)return
 const g=w.civic.groups[a.tribe]
 if(!g)return
 const nearby=dist(g.p,a.p)<=2
 if(a.errand&&(a.errand.life!==a.life||a.errand.g!==g.id||a.errand.home!==g.p))delete a.errand
 if(a.mail&&(a.mail.life!==a.life||a.mail.id!==g.id||w.t-a.mail.t>72))delete a.mail
 if(!nearby&&!a.errand&&!a.counter)return
 if(nearby){
  const d=w.build[g.p]
  if(d?.kind!=='store'||d.clan!==g.id||w.river.control?.[g.p]?.captured)return
  const b=book(g)
  if(!b.posted||b.posted.p!==g.p||w.t-b.posted.t>=12)b.posted=price(g,d)
  if(!a.counter||a.counter.tag.t!==b.posted.t||a.counter.tag.id!==g.id||a.counter.life!==a.life)a.counter={life:a.life,tag:b.posted}
  if(b.walk&&w.t-b.walk.since>=72)record(w,g,b,null,{...b.walk,why:'未按时回报',steps:0,path:[]})
 }
 const active=!!a.errand
 if(active||nearby||w.t%3===a.id%3&&stamp(a,w.t)){
  for(const other of others)if(other.tribe!==g.id)contact(w,a,other)
  pickUp(w,g,a)
 }
 if(nearby&&a.mail){
  const news=deliver(w,g,a)
   if(active&&news&&(!a.errand.check||news.id===a.errand.check)){
   a.errand.met=news.id
   a.errand.back=true
  }
 }
 if(!nearby&&!active)return
 const b=read(g)
 if(!b)return
 if(active&&a.errand.since!==b.walk?.since){delete a.errand;return}
 if(!active&&nearby&&legal(w,g,a,z))scout(w,g,a,b,b.posted)
 if(a.errand)return go(w,g,a,b,a.errand,z,others)
}
// A local credit history is based on witnessed statements and bargains.
// A missing carrier is *not* evidence that a counterparty broke their word.
const history=(w,g,id)=>read(g)?.legs.filter(e=>e.id===id&&w.t-e.t<=336)||[]
const standing=(w,g,id)=>history(w,g,id).reduce((n,x)=>n+(x.kept?1:x.broken?-2:0),0)
function knownQuote(w,g,id){
 const post=read(g)?.quotes[id],known=g.known[id]
 if(!post||!known||w.t-post.t>144||known.p!==post.p||!credible(w,g.id,id))return
 return post
}
function freeAt(g,q,k){
 const seen=g.known[q.id]
 return seen.t>q.t&&seen[k]!=null?Math.min(q.spare[k],Math.max(0,seen[k]-1)):q.spare[k]
}
function expected(q,pay,get,qty,spare){
 return Math.min(spare,qty+1,Math.floor(qty*q.price[pay]/q.price[get]+.35))
}
function priceRule(cases){
 const loss=cases.findLast(e=>e.broken)
 if(!loss)return
 const act=loss.empty?'另找货源':'小单试价'
 // Never generalise to another partner without two distinct failures.
 // A paid counterexample blocks a clause, including the narrowest one.
 for(const when of [{get:loss.get,old:loss.old},{id:loss.id,get:loss.get,old:loss.old}]){
  const examples=cases.filter(e=>matches(when,e))
  if(!when.id&&new Set(examples.map(e=>e.id)).size<2)continue
  if(examples.some(e=>!e.broken||e.empty!==loss.empty))continue
  return {when,act,proof:examples.map(e=>e.m),until:loss.t+192}
 }
}
const matches=(when,x)=>Object.entries(when).every(([k,v])=>x[k]===v)
export const marketAction=(r,x)=>r&&matches(r.when,x)?r.act:'照常'
export function marketCode(r){
 if(!r)return 'x => "照常"'
 return 'x => '+Object.entries(r.when).map(([k,v])=>'x.'+k+' === '+JSON.stringify(v)).join(' && ')+' ? "'+r.act+'" : "照常"'
}
function reviseCredit(w,g,row){
 const b=book(g),before=b.rule
 const after=priceRule(b.legs.filter(e=>w.t-e.t<=336&&(e.kept||e.broken)))
 if(after?.until>=w.t)b.rule=after
 else delete b.rule
 if(marketCode(before)===marketCode(b.rule))return
 const x=held(b.edits,{t:w.t,v:++b.v,m:row.m,id:row.id,get:row.get,
  old:marketCode(before),code:marketCode(b.rule),act:b.rule?.act||'恢复原议',proof:b.rule?.proof||[row.m],
  n:row.n,expected:row.expected,why:row.kept?'有履行旧价的反例':row.empty?'见到的余货已卖完':'到场后的报价低于旧价'},8)
 tally(w).revised++
 journal(w,g,'商队 #'+row.m+' 带回回执，'+x.why+'。议价第 '+x.v+' 版，改为'+x.act+'。','改价')
}
// Attach the actually discussed expectation at departure. It cannot change
// after the party has left, even when another witness returns in the meantime.
export function rememberQuote(w,g,m){
 const h=m.terms,post=knownQuote(w,g,m.to)
 if(!post||post.p!==m.p)return
 const promised=expected(post,m.payment,m.want,h.sent,freeAt(g,post,m.want))
 h.expect={t:post.t,asked:w.t,n:promised,by:post.by,price:post.price,posted:post.spare[m.want]}
}
// A reliable repeat customer can ask to honour the previous terms up to
// a single extra unit. Stock, capacity, legal reserve and payment still bind.
export function honour(w,t,m,paid,offer,free,room,ratio){
 const q=m.terms.expect
 if(!q?.n||paid!==m.terms.sent||offer>=q.n||offer>=paid+1||offer>=free||offer>=room||
   w.t-q.t>96||offer+1>paid*ratio+.65)return offer
 const good=(t.tradeBook?.invoices||[]).filter(x=>x.partner===m.from&&w.t-x.t<=288&&x.n>0)
 if(good.length<2||standing(w,t,m.from)<0)return offer
 return offer+1
}
export function settleQuote(w,g,m,h){
 if(!exchanges(w)||!h.sent||m.arrivedHome!==w.t||!h.notice)return
 const post=h.expect,actual=h.barter?.n||0,n=h.received||0
 if(!post&&!actual)return
 const old=!!post&&post.asked-post.t>=48
 // Credit is measured at the counter. Lost cargo and time are part of the
 // intermediary's own P&L, independent of the other party's conduct.
 const heldUp=h.shipwreck||m.shipwreck||h.unloaded&&h.unloaded<h.sent
 const broken=!!post?.n&&!heldUp&&actual<post.n&&(h.notice.left[m.want]===0||h.quote?.quoted<post.n)
 const row={m:m.id,id:m.to,t:w.t,get:m.want,pay:m.payment,qty:h.sent,n,expected:post?.n||0,
  old,broken,kept:actual>0&&actual>=(post?.n||0),empty:!actual&&h.notice.left[m.want]===0,preferred:!!h.preferred}
 const s=book(g)
 held(s.legs,row,24)
 if(row.broken||s.rule)reviseCredit(w,g,row)
 if(row.preferred)tally(w).honoured=(tally(w).honoured||0)+1
}
export function creditOffer(w,g,id,want,h,score){
 const q=knownQuote(w,g,id),s=read(g)
 if(!q||!s)return score
 const trust=standing(w,g,id)
 const x={id,get:want,old:w.t-q.t>=48}
 const r=s.rule
 const act=r&&w.t<=r.until?marketAction(r,x):'照常'
 let next=score+Math.max(-6,Math.min(4,2*trust))
 if(act==='照常'||h.flags.urgent||h.promise)return next
 const before=h.lot
 if(act==='小单试价')h.lot=1
 if(act==='另找货源')next-=18
 if(before!==h.lot||act==='另找货源'){
  h.credit={act,v:s.v,before,after:h.lot}
  const seen=s.applied??=[]
  if(!seen.some(b=>b.v===s.v&&b.id===id&&b.get===want&&w.t-b.t<12)){
   held(seen,{...h.credit,id,get:want,t:w.t})
   tally(w).applied++
  }
 }
 return next
}

// Compare two real, separately priced legs. The source can be wrong about
// what is available and the buyer can spend their payment before delivery.
function search(w,g,b,q,C,A){
 const source=C.id,to=A.id,soldTo=standing(w,g,to),boughtFrom=standing(w,g,source)
 const first=dist(g.p,C.p),second=dist(g.p,A.p),time=2*(first+second)
 if(time>156||w.t-A.t+time>240||w.t-C.t+first>150||!first||!second)return
 let best
 for(const item of keys){
  const onOffer=freeAt(g,C,item)
  if(!onOffer||!A.needs[item]||g.tradeBook.customs?.orders.some(o=>o.from===to&&o.want===item))continue
  for(const pay of keys){
   if(pay===item||!q.free[pay])continue
   for(const earn of keys){
    if(earn===item||!freeAt(g,A,earn))continue
    for(let n=1;n<=Math.min(3,q.free[pay]);n++){
     const inbound=expected(C,pay,item,n,onOffer)
     const pass=Math.min(A.needs[item],inbound,Math.max(0,b[item]+inbound-q.floor[item]))
     const out=expected(A,item,earn,pass,freeAt(g,A,earn))
     if(!inbound||!pass||!out)continue
     const risk=Math.max(0,-boughtFrom-soldTo)*.15+(w.t-C.t+w.t-A.t)*.0015
     const transport=(time+2)*.0125
     const earnings=out*q.price[earn]
     const margin=round(earnings-n*q.price[pay]-transport-risk)
     if(margin<=0)continue
     const option={source,from:to,p:A.p,home:g.p,pay,item,earn,n,inbound,pass,out,margin,transport:round(transport),
      sourceAt:C.t,buyerAt:A.t,fromProof:A.by,sourceProof:C.by,offered:freeAt(g,A,earn),first,second,boughtFrom,soldTo}
     if(!best||option.margin>best.margin||option.margin===best.margin&&option.n<best.n)best=option
    }
   }
  }
 }
 return best
}
export function exchangeOffers(w,g,b,q,id,seen,r,offer){
 if(!exchanges(w)||g.low>=2||b.stock<q.floor.stock||g.tradeBook?.customs?.orders.length>=8)return
 const C=knownQuote(w,g,id)
 if(!C||C.p!==seen.p)return
 let x
 for(const post of Object.values(read(g).quotes)){
  if(post.id===id||post.id===g.id)continue
  const A=knownQuote(w,g,post.id)
  if(!A)continue
  const plan=search(w,g,b,q,C,A)
  if(plan&&(!x||plan.margin>x.margin))x=plan
 }
 if(!x)return
 const {n,item,pay}=x
 const flags={stale:w.t-C.t>30,far:x.first>=16,urgent:false,thin:C.spare[item]===1,alone:false,
  last:n===q.free[pay],plenty:q.units[pay]>=3,rich:false}
 const h={lot:n,need:q.gap[item],age:w.t-C.t,flags,reported:C.spare[item],pledged:q.floor[pay],
  free:q.free[pay],yield:q.units[pay],land:q.land[pay]||'',work:q.work,initial:{stock:b.stock,wood:b.wood||0,stone:b.stone||0},
  value:q.price[item],cost:q.price[pay],forward:x}
 const base=48+Math.min(10,4*x.margin)+Math.min(7,3*q.gap[x.earn])+(r.ally?3:0)
 const score=creditOffer(w,g,id,item,h,base)
 if(h.lot!==n)return
 const why=name(w,id)+'肯出'+goods[item]+'，'+name(w,x.from)+'缺'+goods[item]+'。两程预计扣除成本余 '+x.margin
 const leads=read(g).leads??=[]
 if(!leads.some(y=>y.source===id&&y.from===x.from&&y.item===item&&w.t-y.t<36)){
  held(leads,{...x,t:w.t},8)
  tally(w).proposed++
 }
 offer(item==='stock'?'换粮':'易物',score,why,{payment:pay,want:item,convoy:true,terms:h})
}
export function stillWorthIt(w,g,m,n){
 const x=m.terms.forward
 if(!x||!exchanges(w)||n!==x.n||m.to!==x.source||m.p!==g.known[x.source]?.p||g.p!==m.home||g.low>=2)return false
 const C=knownQuote(w,g,x.source),A=knownQuote(w,g,x.from)
 return !!(C&&A&&A.p===x.p&&freeAt(g,C,x.item)>=x.inbound&&A.needs[x.item]&&freeAt(g,A,x.earn)>=x.out)
}
export function trackOrder(w,g,o){
 const x=o.forward
 if(!x||!exchanges(w))return
 const totals=tally(w)
 if(!o.closed){
  if(o.phase==='进货途中')totals.started++
  if(o.phase==='待发')totals.ready++
  if(o.phase==='送货途中'){
   totals.handed++
   if(w.river.schema>=45&&o.sell?.parallel?.together)totals.concurrent=(totals.concurrent||0)+1
   if(w.river.schema>=45&&o.change)totals.redirected=(totals.redirected||0)+1
  }
  return
 }
 if(o.done)totals.returned++
 else if(o.sell)totals.unpaid++
 else totals.lost++
 totals.margin=round(totals.margin+o.profit)
 const s=book(g)
 held(s.results??=[],{m:o.m,source:x.source,from:o.change?.from??x.from,want:o.want,pay:o.pay,gave:o.buy?.cost||0,got:o.buy?.n||0,
  sent:o.out,back:o.done,estimated:x.margin,profit:o.profit,t:w.t,hours:o.hours,reason:o.reason})
}

export function entrepotView(w){
 if(!exchanges(w))return
 const groups=[]
 for(const g of Object.values(w.civic.groups)){
  const s=read(g)
  if(!s)continue
  const signs=Object.values(s.quotes).filter(x=>w.t-x.t<=144).map(x=>({...x,trust:standing(w,g,x.id)}))
  const live=g.tradeBook.customs?.orders.filter(o=>o.forward)||[]
  const recent=g.tradeBook.customs?.runs.filter(o=>o.forward).slice(-3).reverse()||[]
  groups.push({id:g.id,name:g.name,p:g.p,post:s.posted,signs,
   trips:s.trips.slice(-3).reverse(),shifts:s.shifts.slice(-2).reverse(),search:s.maps?.at(-1)||null,
   offers:s.leads?.slice(-2).reverse()||[],sales:live.concat(recent),
   ...(w.river.schema>=45&&g.tradeBook.renewal?{renewal:renewalView(w,g)}:{}),
   edits:s.edits.slice(-2).reverse(),actions:s.applied?.slice(-3).reverse()||[],
   legs:s.legs.slice(-4).reverse(),v:s.v,mapV:s.mapV||0})
 }
 return {groups,totals:w.river.exchanges||null}
}
