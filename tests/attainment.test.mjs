// Controlled experiments. The field runner starts from an untouched hour zero.
import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {progress,record,usedTechnology,settleVictory,closeTerm,delivered,scoreboard} from '../core/ages.mjs'
import {storeLabor,closeSupply} from '../core/attainment.mjs'
import {marketOffer,arrivals,fulfil} from '../core/commerce.mjs'
import {reviewOffers} from '../core/markets.mjs'
import {beginTraffic,endTraffic} from '../core/traffic.mjs'
import {commission,arrive,propose,settleCouncil} from '../core/society.mjs'
import {xy} from '../core/web/land.js'
const world=(version=57)=>{
 const w=openWorld({seed:751,play:'league',offline:true},version)
 return w
}
const reset=x=>JSON.parse(JSON.stringify(x))
const book=(w,g=1)=>w.river.age.civs[g]?.book||{}
const result=(w,k,g=1)=>scoreboard(w).worlds.find(c=>c.id===g).progress.find(v=>v.name===k)
function next(w,change='农耕'){
 for(let j=0;j<3;j++){
  w.t+=48
  closeTerm(w,{[change]:[1,2].map(g=>({g,units:5,practitioners:2,canTeach:true,changed:true}))})
 }
}
function stone(w,id,teacher=0,patch={}){
 const a=w.people[id-1];a.generation=teacher?2:1
 a.tool={maker:id,id:1,life:a.life,wear:1,left:4,serial:++w.crafts.serial+30,teacher,from:teacher?2:0,source:teacher?'现场观摩':'独立试验',...patch}
 usedTechnology(w,a.tribe,'石作',id,1,'伐木者',true,teacher)
}
function copper(w,id,teacher){
 const a=w.people[id-1]
 a.smith={life:a.life,uses:1,origin:{ok:true,t:w.t-1,id,life:a.life,teacher,seen:w.t-2,stove:'炉'},
  last:{t:w.t,from:w.t-1}}
 usedTechnology(w,a.tribe,'铜作',id,1,'石工',true,teacher,{site:a.p,delivered:1})
}
test('前版同徒同艺每期达标，新版保留生产普及，不重复认定为后继',()=>{
 for(const version of [55,56,57]){
  const w=world(version);w.t=8
  for(let i=0;i<2;i++){
   stone(w,1);stone(w,2);stone(w,3,1);stone(w,4,2)
   settleVictory(w)
   assert.equal(w.river.age.winner?.via,!i||version===55?'科技':undefined)
   assert.equal(Object.keys(book(w).手艺).length,4)
   assert.equal(w.river.age.progress.石作[1].amount,4)
   if(!i)next(w)
  }
  const d=scoreboard(w).worlds[0]
  assert.equal(!!d.attainment,version>=56)
  if(version>=56){
   assert(!book(w).后继)
   assert(d.attainment.learn.find(v=>v.id===3).first===8)
   assert.equal(w.river.history[0].winner.proof.find(v=>v.k==='后继').first,8)
  }
 }
})
test('改换导师、换工具、迁居、复活不洗掉初次生产，另一工艺可以新传，但一人一票',()=>{
 const w=world();w.t=8
 stone(w,1);stone(w,2);stone(w,3,1);copper(w,3,1)
 assert.deepEqual(book(w).后继,{3:1})
 assert.equal(w.river.age.civs[1].apprentices.reports.at(-1).accepted,false)
 next(w)
 let z=reset(w)
 stone(z,3,2);assert(!book(z).后继)
 const a=z.people[2];a.tribe=2;a.life++
 stone(z,3,2);copper(z,3,2)
 assert(!book(z,2).后继)
 a.tribe=1
 stone(z,4,1);next(z,'道路')
 copper(z,4,2);assert.deepEqual(book(z).后继,{4:1})
 assert.equal(result(z,'科技').checks[1][1],1)
})
test('继承物件、研究遗物或同龄模仿不冒充师徒，跨代自学以后再拜师不追补',()=>{
 const w=world(56);w.t=5
 stone(w,1);stone(w,2,1,{maker:1});stone(w,3,1,{source:'研究遗物'})
 stone(w,4);stone(w,4,1)
 stone(w,5,3)
 assert(!book(w).后继)
 assert(!book(w).手艺[2])
 assert.equal(w.river.age.progress.石作[1].amount,6)
})
function cargo(w,id,g=1,other=2,covenant=false){
 const m={id,from:g,to:other,home:w.civic.groups[g].p,p:w.civic.groups[other].p,
  since:w.t-8,lead:1,payment:'wood',want:'stock',success:true,kind:'换粮',cargo:{stock:2},arrivedHome:w.t,
  terms:{barter:{paid:1,n:2},unloaded:1,...(covenant?{covenant:{source:1}}:{})}}
 arrivals(w,w.civic.groups[g],w.civic.groups[other],m,'stock',2,{id:1})
 return m
}
function term(w,n,{different=true,fed=true,exchange=true,privateDeal=false}={}){
 w.t=n*48-20
 const g=w.civic.groups[1]
 storeLabor(w,g,w.people[0],'stock',2)
 storeLabor(w,g,w.people[different?1:0],'wood',2)
 let m
 if(exchange)m=cargo(w,n+4,1,2,privateDeal)
 w.t=n*48
 if(fed)record(w,1,'安居',w.t,1,{stock:14})
 closeSupply(w,g,14,fed,record)
 settleVictory(w)
 return m
}
test('三期持续交割、不同居民实际分工且守住口粮，货少也能自给互补',()=>{
 const w=world()
 term(w,1);term(w,2)
 assert.equal(result(w,'经济').ratio,2/3)
 assert(!w.river.age.winner)
 const z=reset(w);term(z,3)
 assert.equal(z.river.age.winner.via,'经济')
 assert.equal(z.river.age.winner.proof.filter(v=>v.k==='互市').length,3)
 assert.equal(scoreboard(z).worlds[0].attainment.volume,6)
 assert.equal(scoreboard(z).worlds[0].attainment.supplied,3)
 next(z)
 assert.equal(scoreboard(z).worlds[0].attainment.reviews.length,0)
 assert.equal(result(z,'经济').ratio,0)
})
test('同一居民兼工、只有职称、断粮、立约外交与前期旧货不能补足互市，原 19 实收仍可凭三期护粮达标',()=>{
 for(const attrs of [{different:false},{fed:false},{exchange:false},{privateDeal:true}]){
  const w=world()
  term(w,1);term(w,2);term(w,3,attrs)
  assert.equal(scoreboard(w).worlds[0].attainment.supplied,2)
  assert(!w.river.age.winner)
 }
 const w=world()
 for(let t=1;t<=3;t++)term(w,t,{exchange:false})
 record(w,1,'到货',3,18);settleVictory(w);assert(!w.river.age.winner)
 record(w,1,'到货',4,1);settleVictory(w);assert.equal(w.river.age.winner.via,'经济')
})
function call(w,id,partner,t){
 w.t=t
 const m={id,from:1,to:partner,success:true,arrivedHome:t,kind:'驰援',guard:t-24}
 delivered(w,w.civic.groups[1],m)
 return m
}
test('外交需两个独立伙伴、三笔守约、首末相隔至少48时，归来丢失和重复续报不记',()=>{
 const w=world(),g=w.civic.groups[1]
 let m=call(w,1,2,60)
 call(w,2,3,62);call(w,3,2,75)
 assert.equal(result(w,'外交').ratio,15/48)
 w.t=111;delivered(w,g,m)
 settleVictory(w);assert(!w.river.age.winner)
 w.civic.groups[1].nation=4;w.civic.groups[2].nation=4
 call(w,4,2,111)
 assert(!book(w).守约[4])
 m=call(w,5,3,112);settleVictory(w)
 assert.equal(w.river.age.winner.via,'外交')
 assert.equal(w.river.age.winner.checks[2][1],52)
 next(w);delivered(w,g,m)
 assert(!book(w).守约)
})

// Actual assembly, dispatch, market, proof carried out and journey home.
const P=xy(108,106)
function village(){
 const w=world();w.t=24
 w.build={};w.traffic.points={}
 for(let dx=-12;dx<=12;dx++)for(let dy=-4;dy<=4;dy++){
  const p=P+dx+dy*256
  w.tiles[p]=4;w.items[p]='';w.river.soil[p]=4
 }
 for(const g of Object.values(w.civic.groups)){
  const p=g.p=P+[0,4,-5][g.id-1]
  g.stores=[p];w.tribes[g.id].p=p;g.known={};g.next=1e5
  w.build[p]={kind:'store',stock:g.id===1?1:21,wood:g.id===1?9:0,stone:1,by:g.members[0],clan:g.id}
  for(const id of g.members){
   const a=w.people[id-1];a.p=a.home=a.from=p;a.food=95;a.hp=100;a.water=95
  }
 }
 w.civic.pairs['1-2']={i:1,j:2,hate:0,border:0,trade:0,trust:48,hits:0,peace:0,raids:0,ally:true}
 w.civic.groups[1].known[2]={p:P+4,t:w.t,stock:19,wood:0,stone:1}
 return w
}
function send(w){
 const g=w.civic.groups[1],t=w.civic.groups[2],r=w.civic.pairs['1-2'],v=[]
 marketOffer(w,g,w.build[P],t,g.known[2],r,(kind,score,reason,extra)=>v.push({kind,score,reason,t,p:P+4,r,...extra}))
 reviewOffers(w,g,v)
 const [a,b,c,d]=w.people.slice(g.tradeBook?.outcomes?.length?4:0)
 const m=propose(w,g,{a,yes:[b,c],no:[d]},v.sort((a,b)=>b.score-a.score)[0])
 assert.ok(m?.terms)
 return m
}
function walk(w,until=()=>!w.civic.parties.length){
 for(let i=0;i<50&&!until();i++){
  w.t++
  const plans=w.people.filter(a=>a.duty&&!a.dead).map(a=>commission(w,a,{a,action:'探索'})).filter(Boolean)
  beginTraffic(w,plans)
  for(const z of plans)arrive(w,z.a,z)
  settleCouncil(w);endTraffic(w)
 }
 assert(until())
}
test('现场签下的双份换货凭据只在再来时生效，主客各等自己实际收货，跨期不再记',()=>{
 const w=village(),first=send(w)
 walk(w,()=>first.stage==='回程')
 assert(!w.civic.groups[1].tradeBook.quotes)
 assert(!book(w,2).守约)
 walk(w)
 assert(!book(w).守约)
 assert(first.terms.nextQuote.host)
 const z=reset(w),second=send(z)
 walk(z,()=>second.stage==='回程')
 assert.equal(second.terms.covenant.source,first.id)
 assert.equal(book(z,2).守约[second.id],1)
 assert(!book(z).守约)
 const home=z.civic.groups[1],other=z.civic.groups[2]
 walk(z)
 assert.equal(book(z).守约[second.id],1)
 assert.equal(home.tradeBook.quotes?.some(x=>x.m===first.id),false)
 assert.equal(other.tradeBook.issued?.some(x=>x.m===first.id),false)
 next(z)
 delivered(z,home,second)
 fulfil(z,other,home,second,'如约交货')
 assert(!book(z).守约&&!book(z,2).守约)
})
test('过期、仓法变动、对方底联缺失或使者未持本地联，都不产生外交履约',()=>{
 const w=village(),first=send(w);walk(w)
 for(const mode of ['过期','仓法','底联','使者']){
  const z=reset(w),g=z.civic.groups[1],other=z.civic.groups[2]
  if(mode==='过期')z.t=first.terms.nextQuote.expires-2
  if(mode==='仓法')other.statute={officer:other.members[2],reserve:z.build[P+4].stock,cap:2}
  if(mode==='底联')other.tradeBook.issued=[]
  if(mode==='使者')g.tradeBook.quotes=[]
  const m=send(z);walk(z)
  assert(!m.terms.covenant,mode)
  assert(!book(z).守约&&!book(z,2).守约,mode)
 }
})
test('军饷途中、单方赔付、未收到回报的仓约不等于外交承诺，真实赈济从收到回报起计算',()=>{
 const w=world(),g=w.civic.groups[1]
 w.t=81
 const bill={from:1,to:2,arrivedHome:w.t,success:true}
 delivered(w,g,{...bill,id:50,kind:'赔偿',repaid:{n:1}})
 delivered(w,g,{...bill,id:51,kind:'议约'})
 delivered(w,g,{...bill,id:52,kind:'驰援',guard:66})
 delivered(w,g,{...bill,id:53,kind:'赈济',arrivedHome:null,acknowledged:{to:2,t:52,qty:3}})
 assert(!book(w).守约)
 delivered(w,g,{...bill,id:54,kind:'赈济',acknowledged:{to:2,t:52,qty:3}})
 assert.deepEqual(book(w).守约,{54:1})
})
test('老伙伴多次来往仍仅算一处，过了六条的守约证明仍保留最早的履约时刻',()=>{
 const w=world()
 for(let n=0;n<10;n++)call(w,n+1,2,n===0?80:129+n)
 settleVictory(w);assert(!w.river.age.winner)
 call(w,11,3,140)
 settleVictory(w)
 const win=w.river.age.winner
 assert.equal(win.via,'外交')
 assert.equal(win.checks[2][1],60)
 assert.equal(win.proof.find(x=>x.k==='守约').t,80)
})
test('商队带回约券前不能预支信用，回程中断仅保留对岸自己的交割，重载后不会再贷记一次',()=>{
 const w=village(),a=send(w)
 walk(w)
 const b=send(w)
 walk(w,()=>b.stage==='回程')
 const z=reset(w),y=z.civic.parties.find(x=>x.id===b.id)
 const x=reset(z),m=x.civic.parties.find(u=>u.id===b.id)
 assert.equal(b.terms.covenant.source,a.id)
 assert.deepEqual(book(z,2).守约,{[b.id]:1})
 assert(!book(z).守约)
 // Buyer never receives the last leg in this branch.
 y.success=false;y.cargo={};y.arrivedHome=null
 delivered(z,z.civic.groups[1],y)
 assert(!book(z).守约)
 assert.deepEqual(book(z,2).守约,{[b.id]:1})
 walk(x)
 const g=x.civic.groups[1],t=x.civic.groups[2]
 fulfil(x,t,g,m,'重复上报')
 delivered(x,g,m)
 assert.deepEqual(book(x).守约,{[b.id]:1})
 assert.deepEqual(book(x,2).守约,{[b.id]:1})
})
test('双文明开局仍按一伙伴四次守约，并保留时长要求',()=>{
 const w=openWorld({seed:751,play:'league',dual:true,offline:true},57)
 call(w,1,2,40);call(w,2,2,55);call(w,3,2,92)
 settleVictory(w);assert(!w.river.age.winner)
 call(w,4,2,110)
 settleVictory(w)
 assert.deepEqual(w.river.age.winner.checks,[['独立伙伴',1,1],['履行约定',4,4],['履约相隔时数',70,48]])
})
