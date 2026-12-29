import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {scene,advance,mid,west,east} from './river-guide-customs.mjs'
import {seekMarket,marketView,bargain} from '../core/markets.mjs'
import {deliveredSheet,settleQuote,marketCode,marketAction,creditOffer,honour,readDirection,
 surveyRules,directionCode,exchanges} from '../core/entrepot.mjs'
function fixture(){
 const w=scene({limit:18,source:12,stone:12})
 w.river.schema=41
 const [a,b,c]=Object.values(w.civic.groups)
 for(const g of [a,b,c]){
  g.next=g===b?30:200;g.need=6
  const actor=w.people[g.members[0]-1]
  seekMarket(w,actor,{policyChoice:true,action:'等候'},[])
 }
 return w
}
function offers(w){
 const s=w.civic.groups[2],rows=[]
 bargain(w,s,w.build[mid],3,s.known[3],w.civic.pairs['2-3'],(k,score,reason,x)=>{
  if(x.terms.forward)rows.push(x.terms.forward)
 })
 return rows
}
function known(){
 const w=fixture(),[a,b,c]=Object.values(w.civic.groups)
 for(const g of [a,c])deliveredSheet(w,b,g.tradeBook.exchange.posted,{lead:g.members[0],id:20+g.id},'来客')
 return w
}
test('两张旧价单要来自不同地方，现场领货、两次议价及两个回程分别结算',()=>{
 const w=known(),b=w.civic.groups[2]
 const stamp=offers(w)[0]
 assert.deepEqual([stamp.from,stamp.source,stamp.item,stamp.pay,stamp.earn],[1,3,'stone','stock','wood'])
 assert(stamp.margin>0)
 advance(w,32)
 const order=b.tradeBook.customs.orders[0]
 assert.deepEqual([order.forward.source,order.forward.from,order.buy.send],[3,1,3])
 assert.equal(w.river.exchanges.started,1)
 advance(w,41)
 assert(!order.saved)
 assert.equal(order.phase,'进货途中')
 advance(w,50)
 assert.deepEqual([order.buy.n,order.saved,order.phase],[3,3,'待发'])
 advance(w,60)
 assert.equal(order.done,0)
 assert.equal(order.sell.send,2)
 assert.equal(w.build[west].stone,2)
 assert.equal(w.river.exchanges.returned,0)
 advance(w,66)
 assert.deepEqual([order.out,order.done,w.river.exchanges.returned],[2,3,1])
 assert.equal(w.river.customs.posts,1)
 assert.equal(w.river.customs.received,0)
 const before=structuredClone(w)
 marketView(w).exchange.groups[1].sales[0].done=12345
 assert.deepEqual(w,before)
})
test('不读取两座远仓的实时库存。价单过期、货源中断、同一聚落、自用不足或战事都会阻止转卖建议',()=>{
 const w=known(),b=w.civic.groups[2],s=b.tradeBook.exchange
 const first=offers(w)
 assert(first.length)
 for(const p of [east,west])Object.defineProperty(w.build,p,{get(){throw Error('remote stock')}})
 for(const i of [1,3])Object.defineProperty(w.civic.groups[i],'tradeBook',{get(){throw Error('remote knowledge')}})
 assert.deepEqual(first,offers(w))
 s.quotes[1].t=-199
 assert(!offers(w).length)
 s.quotes[1].t=w.t
 s.quotes[3].spare.stone=0
 assert(!offers(w).length)
 s.quotes[3].spare.stone=3
 b.low=2
 assert(!offers(w).length)
 b.low=0
 w.civic.pairs['1-2'].war={t:w.t}
 assert(!offers(w).length)
 delete w.civic.pairs['1-2'].war
 delete s.quotes[1]
 assert(!offers(w).length)
})
test('当面传价只传手持的旧纸。途中还没有集体消息，途中死亡或转籍不会凭空送到柜前',()=>{
 const w=fixture(),[a,b]=Object.values(w.civic.groups)
 const other=w.people[a.members[0]-1],courier=w.people[b.members[0]-1]
 const check=()=>seekMarket(w,courier,{action:'觅食',policyChoice:true},[other])
 courier.p=mid-4;other.p=courier.p-1
 delete b.known[1]
 w.t=30+(courier.id%3)
 check()
 assert(courier.mail)
 assert(!b.known[1])
 assert(!b.tradeBook.exchange.quotes[1])
 w.build[west].wood=0
 const lost=structuredClone(w)
 const actor=lost.people[courier.id-1];actor.life++;actor.p=mid
 seekMarket(lost,actor,{action:'探索',policyChoice:true},[])
 assert(!lost.civic.groups[2].known[1])
 other.p=west;courier.p=mid;w.t++
 check()
 assert.equal(b.tradeBook.exchange.quotes[1].spare.wood,3)
 assert.equal(b.tradeBook.exchange.quotes[1].t,24)
 assert.equal(b.tradeBook.exchange.quotes[1].heard,w.t)
 assert(!('stock' in b.known[1]))
})
test('路口的价单必须亲自走到两格内才能拾得，记录原始日期并允许买卖双方改变主意',()=>{
 const w=fixture(),[a,b]=Object.values(w.civic.groups)
 const k=mid-3
 const x=w.people[b.members[0]-1]
 delete b.known[1]
 w.river.marketPosts={[k]:{who:1,tag:a.tradeBook.exchange.posted,t:27}}
 x.p=mid;w.t=28
 const check=()=>seekMarket(w,x,{action:'等候',policyChoice:true},[])
 check();assert(!b.known[1])
 x.p=mid-1;w.t++
 check()
 const letter=b.tradeBook.exchange.quotes[1]
 assert.equal(letter.channel,'路牌')
 assert.equal(letter.site,k)
 assert.equal(letter.t,24)
 assert.equal(letter.heard,29)
})
test('真正的失约才触发改价。没有空口信用，也不能从海难推断卖主毁约',()=>{
 const w=known(),g=w.civic.groups[2],s=g.tradeBook.exchange
 const q={t:24,n:2,asked:77}
 const send=(id,loss,actual)=>{
  w.t=90+id
  const h={sent:2,expect:q,notice:{left:{stone:0}},received:actual,barter:{n:actual},quote:{quoted:actual}}
  settleQuote(w,g,{id,arrivedHome:w.t,from:g.id,to:3,lead:14,p:east,want:'stone',payment:'stock',shipwreck:loss},h)
 }
 send(1,true,0)
 assert(!s.rule)
 send(2,false,0)
 assert.equal(s.rule.act,'另找货源')
 const js=runInNewContext(marketCode(s.rule),Object.create(null),{timeout:100})
 for(const id of [1,2,3])for(const get of ['stock','wood','stone'])for(const old of [true,false]){
  const x={id,get,old}
  assert.equal(js(x),marketAction(s.rule,x))
 }
 const h={lot:2,flags:{}}
 assert(creditOffer(w,g,3,'stone',h,55)<40)
 assert.equal(h.credit.act,'另找货源')
 send(3,false,2)
 assert(!s.rule)
 assert.equal(s.edits.length,2)
})
test('两次实付才可能获旧价优待，不能超过柜前余货、运力、议定量或折让范围',()=>{
 const w=known(),target=w.civic.groups[3],m={from:2,terms:{expect:{n:2,t:22},sent:1}}
 const check=(free=3,cap=3,ratio=1.4)=>honour(w,target,m,1,1,free,cap,ratio)
 assert.equal(check(),1)
 for(let i=0;i<2;i++)target.tradeBook.invoices.push({partner:2,t:21+i,n:1})
 assert.equal(check(),2)
 assert.equal(check(1),1)
 assert.equal(check(3,1),1)
 assert.equal(check(3,3,1.1),1)
 w.t+=110
 assert.equal(check(),1)
})
test('换探访方向的程序仅凭近期真实空返归纳，成行反例可以推翻，解释与展示源码同义',()=>{
 const rows=[{t:1,i:0,need:'stone',met:0},{t:3,i:0,need:'stock',met:0}]
 let rules=surveyRules(rows)
 assert.equal(readDirection(rules,{i:0,need:'wood'}),'改向')
 const js=runInNewContext(directionCode(rules),Object.create(null),{timeout:100})
 for(let i=0;i<8;i++)for(const need of ['stock','wood','stone'])assert.equal(js({i,need}),readDirection(rules,{i,need}))
 rules=surveyRules([...rows,{i:0,need:'wood',t:5,met:1}])
 assert.equal(rules.length,0)
})
test('不改变 v40 及更早的世界，也不让探访抢占玩家指引、当前职责或求生行为',()=>{
 for(const state of [34,40,'freeze','sandbox']){
  const w=scene()
  w.river.schema=typeof state==='number'?state:41
  if(state==='freeze')w.fixedRoutines=true
  if(state==='sandbox')w.river.play='sandbox'
  assert(!exchanges(w))
  const actor=w.people[0]
  const before=structuredClone(w)
  assert(!seekMarket(w,actor,{action:'探索'},[]))
  assert.deepEqual(w,before)
  assert(!marketView(w)?.exchange)
 }
 const w=fixture(),a=w.people[0]
 for(const prop of ['guide','duty','suggestion','construction','seedTrip','yardPlan','project']){
  a[prop]=true
  assert(!seekMarket(w,a,{action:'探索'},[]))
  delete a[prop]
 }
 a.food=5
 assert(!seekMarket(w,a,{action:'觅食'},[]))
})
