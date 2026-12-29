import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {frame,step} from '../core/sim.mjs'
import {riverPage} from '../core/river-view.mjs'
import {log} from '../core/rules.mjs'
import {cast} from '../core/powers.mjs'
import {castOmen} from '../core/omens.mjs'
import {almanacView,almanacHeadline,advanceAlmanac,beginAlmanac,touchAlmanac} from '../core/almanac.mjs'

// Pure, short, in-memory runs. These tests do not construct a Game, touch a
// database, issue a remote request, or use the player's active world.
const create=(options={},version=89)=>openWorld({offline:true,seed:750,agency:false,...options},version)
const tick=(w,n,observe=()=>{})=>{
 for(let i=0;i<n;i++){
  w.pending=[]
  step(w)
  observe(w)
 }
}
const chapters=w=>almanacView(w).chapters
const restored=w=>JSON.parse(JSON.stringify(w))

test('only new worlds journal their opening, older worlds and repeated reads are untouched',()=>{
 const old=create({},88),before=JSON.stringify(old)
 beginAlmanac(old);advanceAlmanac(old);touchAlmanac(old)
 assert.equal(almanacHeadline(old),null)
 assert.equal(almanacView(old).legacy,true)
 assert.equal(JSON.stringify(old),before)
 for(const [map,landscape,hook] of [
  ['origin','banks','豆芽'],['empty','banks','没有人'],['valley','banks','块田'],['tribe','banks','没有粮仓'],
  ['strait','banks','木桥'],['strait','ridge','铜矿'],['strait','delta','河汊'],['strait','steppe','泉水']
 ]){
  const w=create({map,landscape})
  const start=JSON.stringify(w)
  beginAlmanac(w)
  const first=almanacHeadline(w),page=almanacView(w)
  assert.equal(first.t,0)
  assert.match(first.body,new RegExp(hook))
  assert.equal(page.legacy,false)
  assert.equal(page.chapters.length,1)
  assert.deepEqual(page.chapters[0],first)
  page.chapters[0].body='not an event'
  first.p=-1
  assert.equal(JSON.stringify(w),start)
 }
})

test('wood leaving a store short of food, a refusal, a return and a village are distinct observations',()=>{
 const w=create({play:'league'})
 const facts=[]
 tick(w,86,w=>facts.push(...w.pending.filter(e=>e.type==='civic')))
 const refused=facts.find(e=>e.detail.kind==='拒绝'&&e.detail.kindOf==='换粮')
 assert.ok(refused)
 const proposal=facts.find(e=>e.detail.mission===refused.detail.mission&&e.detail.kind==='提议')
 assert.ok(proposal)
 assert.equal(chapters(w).some(c=>c.title==='没能换到粮'),false)
 const copy=restored(w)
 tick(w,22);tick(copy,22)
 assert.deepEqual(almanacView(copy),almanacView(w))
 const page=almanacView(w)
 const back=page.chapters.find(c=>c.title==='没能换到粮')
 assert.equal(back.origin,proposal.p)
 assert.equal(back.from,proposal.t)
 assert.match(back.body,/缺 9 份粮/)
 assert.match(back.body,/芦苇.*只够自用.*2 份木料/)
 assert.doesNotMatch(back.body,/换回.*份粮/)
 assert.ok(page.chapters.some(c=>/成村/.test(c.title)&&/砍树.*采野果.*入了.*受托管仓/.test(c.body)))
 assert.ok(page.chapters.some(c=>/阿云.*开.*豆子田.*阿宁.*收了/.test(c.body)&&c.from<c.t))
 assert.ok(page.chapters.some(c=>/新路/.test(c.title)&&/交了/.test(c.body)&&c.from<c.t))
 assert.match(page.summary,/苍松.*阿枫.*没能换到粮/)
 assert.doesNotMatch(page.summary,/第 5 天.*第 5 天/)
 assert.doesNotMatch(page.summary+page.chapters.map(c=>c.title+c.body).join(''),/[;；:：]|undefined|NaN|精度|策略|参数|判定|触发/)
 for(const [i,c] of page.chapters.entries()){
  assert.ok(c.p>=0&&c.p<65536)
  if(i)assert.ok(c.id<page.chapters[i-1].id)
  if('from' in c)assert.ok(c.from>=0&&c.from<c.t&&c.origin>=0&&c.origin<65536)
 }
})

test('several divine actions in one hour survive duplicate collection, snapshots and the next step',()=>{
 const w=create({map:'valley'}),p=124*256+124
 const prior=Object.values(w.build).reduce((n,b)=>n+(b.stock||0),0)
 const e=castOmen(w,{op:'omen',kind:'rain',p,radius:5})
 assert.equal(e.detail.fields.length,8)
 touchAlmanac(w)
 const rain=almanacHeadline(w)
 assert.match(rain.body,/8 块田浇上了水/)
 assert.equal(Object.values(w.build).reduce((n,b)=>n+(b.stock||0),0),prior)
 assert.doesNotMatch(rain.body,/入仓|收了/)
 cast(w,{op:'meteor',p:p+18,radius:1})
 castOmen(w,{op:'omen',kind:'rain',p:p+18,radius:2})
 touchAlmanac(w)
 assert.deepEqual(chapters(w).slice(0,3).map(c=>[c.id,c.t,c.kind]),[[4,0,'神迹'],[3,0,'神迹'],[2,0,'神迹']])
 assert.match(chapters(w)[0].title,/返青/)
 const restoredWorld=restored(w),page=almanacView(w)
 touchAlmanac(restoredWorld);advanceAlmanac(restoredWorld);touchAlmanac(restoredWorld)
 assert.deepEqual(almanacView(restoredWorld),page)
 tick(restoredWorld,3)
 const crop=chapters(restoredWorld).find(c=>c.title==='雨后的收成')
 assert.equal(crop.origin,p)
 assert.equal(crop.from,0)
 assert.ok(e.detail.fields.includes(crop.p))
 assert.match(crop.body,/收了 \d+ 份/)
})

test('a return from trade requires a matching party and inbound cargo',()=>{
 const w=create({play:'league'})
 const emit=(t,kind,mission,fields={})=>{
  w.t=t;w.pending=[]
  const e=log(w,'',1,'civic',w.people[0].p)
  e.tribe=1
  e.detail={kind,mission,kindOf:'换粮',other:2,...fields}
  advanceAlmanac(w)
 }
 emit(12,'提议',7);emit(20,'出发',7,{cargo:{wood:2}})
 emit(40,'贸易',7,{n:3,qty:2,give:'wood',want:'stock'})
 emit(45,'归营',8,{cargo:{stock:3}})
 assert.equal(chapters(w).length,1)
 emit(64,'归营',7,{cargo:{stock:2}})
 const arrival=almanacHeadline(w)
 assert.match(arrival.body,/实收 2 份粮/)
 assert.equal(arrival.from,12)
 assert.equal(arrival.t,64)
})

test('stories reflect actual workshop comparisons and never unlock private thoughts',()=>{
 const w=create({play:'league',agency:true})
 const facts=[]
 // The live method can change between experiments. Check its observations
 // without prescribing a particular worker, successful move or failure hour.
 tick(w,72,w=>facts.push(...(w.river.agency.craft?.recent||[]).filter(x=>x.t===w.t)))
 const reports=chapters(w).filter(x=>x.kind==='学问'&&x.body.includes('这回保住了'))
 assert.ok(reports.length>0)
 for(const c of reports){
  const x=facts.find(r=>c.t===r.t&&c.p===r.p&&c.who===r.id&&c.body.includes(r.what))
  assert.ok(x)
  assert.ok(c.body.includes('这回保住了 '+x.quality+'%'))
  const old=x.v>1&&x.what!==x.formerHand?x.alone:x.prior
  assert.ok(c.title.includes(old>x.quality?'损耗多了':'损耗少了'))
  assert.ok(c.body.includes(w.people[x.id-1].name))
 }
 w.t++
 log(w,'私密的推断和动机',1,'reflection',w.focus)
 const method=w.river.agency.books[1]
 method.first={p:w.focus,t:w.t,before:'个人想法',after:'隐藏企图'}
 method.evidence={p:w.focus,t:5,size:3,notes:['未公开的记录']}
 w.river.agency.counts.distinct++
 advanceAlmanac(w)
 assert.doesNotMatch(JSON.stringify(almanacView(w)),/私密|个人想法|隐藏企图|未公开/)
})

// Exercise the compact public protocol directly as well as the simulated
// work above. A better cut need not put another whole unit in a bag.
test('revised work compares with retained experience, addresses the meeting, and respects rounding',()=>{
 const w=create({agency:true})
 const s=w.river.agency
 const p=w.people[0].p,meeting=w.focus
 const sample={t:60,p,id:1,v:2,clan:1,kind:'采石',sign:'有层理的板岩',style:'cargo',
  quality:77,prior:99,alone:42,qty:1,expected:3,priorQty:1,what:'沿缝剥',formerly:'挥锤凿',formerHand:'楔石撬'}
 s.books[2]={id:2,evidence:{size:3,p:meeting,t:18,notes:[{report:'私人见闻'}]}}
 s.craft={n:1,recent:[sample]}
 w.t=60
 advanceAlmanac(w)
 const c=almanacHeadline(w)
 assert.equal(c.kind,'学问')
 assert.equal(c.p,p)
 assert.equal(c.from,18)
 assert.equal(c.origin,meeting)
 assert.match(c.body,/3 人.*沿缝剥.*楔石撬.*42%.*77%.*数量没变/)
 assert.doesNotMatch(c.body,/99%|挥锤凿|私人见闻|多收/)
 assert.match(c.title,/损耗少了/)
 w.t+=30
 s.craft.n++
 s.craft.recent.unshift({...sample,t:w.t,alone:76,quality:32,qty:1,priorQty:2})
 advanceAlmanac(w)
 const failed=almanacHeadline(w)
 assert.match(failed.title,/损耗多了/)
 assert.match(failed.body,/76%.*32%.*实际收下 1 份.*预计能得 2 份/)
})

test('a walk on a sandbar is not a completed crossing, and an unvisited spring is not a drink',()=>{
 const w=create()
 const ford=castOmen(w,{op:'omen',kind:'ford',p:w.focus+5*256,radius:5})
 const spring=castOmen(w,{op:'omen',kind:'spring',p:w.tribes[1].p,radius:5})
 touchAlmanac(w)
 const before=almanacHeadline(w).id
 w.t=1;advanceAlmanac(w)
 assert.equal(almanacHeadline(w).id,before)
 const person=w.people[0]
 w.t=2
 person.from=ford.detail.ends[0];person.p=ford.detail.places[0]
 advanceAlmanac(w)
 const stepped=almanacHeadline(w)
 assert.equal(stepped.origin,ford.p)
 assert.equal(stepped.from,0)
 assert.match(stepped.body,/踏上/)
 assert.doesNotMatch(stepped.body,/过河|到了对岸/)
 w.t=3
 person.goal=spring.detail.places[0];person.act='饮水';person.water=99;person.p=person.goal-1
 advanceAlmanac(w)
 const drank=almanacHeadline(w)
 assert.equal(drank.origin,spring.p)
 assert.equal(drank.from,0)
 assert.equal(drank.p,person.p)
 assert.match(drank.body,/饮水/)
})

test('lost crops, repeated omens and unrelated records cannot create a mythical harvest',()=>{
 const w=create({map:'valley'}),p=124*256+124
 castOmen(w,{op:'omen',kind:'rain',p,radius:5})
 touchAlmanac(w)
 w.t=1
 log(w,'阿木在沙地收下3份粮。预估。',1,'harvest',p)
 advanceAlmanac(w)
 w.t=2
 log(w,'新辟了小麦田。',1,'farm',p)
 advanceAlmanac(w)
 w.t=9
 log(w,'阿木收了 3 份小麦。',1,'harvest',p)
 advanceAlmanac(w)
 assert.equal(chapters(w).filter(c=>c.kind==='神迹').length,1)
})

test('an approach to a foreign store does not prove combat, raiding, or a delivery',()=>{
 const w=create({play:'guardian'})
 const add=(t,kind,extra={})=>{
  w.t=t
  const event=log(w,'不可公开的消息',1,'civic',w.tribes[2].p)
  event.tribe=1
  event.detail={kind,mission:5,other:2,kindOf:'出征',...extra}
  advanceAlmanac(w)
 }
 add(21,'提议');add(34,'出发');add(40,'送达')
 assert.equal(chapters(w).length,1)
 add(44,'开战')
 const war=almanacHeadline(w)
 assert.equal(war.kind,'战事')
 assert.equal(war.from,21)
 assert.doesNotMatch(war.body,/夺走|入仓|不可公开/)
 add(59,'掠夺',{n:6})
 assert.match(almanacHeadline(w).body,/夺走了 6 份粮.*还没到/)
 add(86,'归营',{cargo:{stock:4}})
 assert.match(almanacHeadline(w).body,/实收入仓 4 份/)
})

test('bulk observations are bounded and preserve the opening without mutating events',()=>{
 const w=create({play:'guardian'})
 for(let i=1;i<=128;i++){
  w.pending=[]
  w.t=i*7
  const e=log(w,'不应当复述的原始内容',1,'civic',w.focus)
  e.detail={kind:'提议',kindOf:'换粮',mission:i,other:2};e.tribe=1
  log(w,'',0,'omen',w.focus).detail={kind:'spring',water:30,fields:Array.from({length:80},(_,i)=>3000+i),places:Array.from({length:40},(_,i)=>8000+i)}
  const source=JSON.stringify(w.pending)
  advanceAlmanac(w)
  assert.equal(JSON.stringify(w.pending),source)
 }
 const page=almanacView(w)
 assert.equal(page.chapters.length,24)
 assert.equal(page.chapters.at(-1).id,1)
 assert.equal(page.chapters[0].id,129)
 assert.ok(Buffer.byteLength(JSON.stringify(w.river.almanac))<24*1024)
 assert.doesNotMatch(JSON.stringify(page),/不应当复述/)
})

test('the map bulletin and story page explain an era from observed harvesting in both villages',()=>{
 const w=create({play:'league'})
 tick(w,192)
 const page=riverPage(w,{page:'河谷纪事'})
 assert.equal(page.t,w.t)
 const era=page.story.chapters[0]
 assert.deepEqual(frame(w).bulletin,era)
 assert.equal(era.kind,'时代')
 const book=w.river.history.at(-1)
 const first=book.evidence[0],last=book.evidence.at(-1)
 assert.equal(era.from,first.t)
 assert.equal(era.t,last.t)
 assert.equal(era.origin,w.civic.groups[1].p)
 assert.equal(era.p,w.civic.groups[2].p)
 assert.match(era.body,/苍松和芦苇.*种田.*能教.*32 份.*40 份.*没有霸主/)
})

test('adding the observer changes no resident, economy or simulation event',()=>{
 const observed=create({landscape:'ridge'}),base=create({landscape:'ridge'})
 delete base.river.almanac
 tick(observed,42);tick(base,42)
 const page=almanacView(observed)
 assert.ok(page.chapters.length>1)
 delete observed.river.almanac
 assert.ok(JSON.stringify(observed)===JSON.stringify(base))
})

test('one method at two settlements is observable without inventing a personal mentor',()=>{
 const w=create({play:'league',agency:true})
 const row={id:1,v:2,life:1,clan:1,t:15,p:w.people[0].p,
  kind:'采果',what:'逐颗摘',formerHand:'逐颗摘',formerly:'逐颗摘',
  sign:'薄皮野果',quality:72,prior:72,alone:72,expected:1,qty:1}
 w.t=row.t
 const c=w.river.agency.craft={n:1,recent:[row]}
 advanceAlmanac(w)
 w.t+=32
 c.n++
 c.recent.unshift({...row,t:w.t,id:9,clan:2,p:w.people[8].p})
 advanceAlmanac(w)
 const shared=almanacHeadline(w)
 assert.equal(shared.method,2)
 assert.equal(shared.who,9)
 assert.equal(shared.from,15)
 assert.equal(shared.origin,row.p)
 assert.match(shared.body,/苍松.*芦苇.*逐颗摘/)
 assert.doesNotMatch(shared.body,/传授|教会|师傅|学自/)
})

test('a tool reproduced from relics is never described as personal tuition',()=>{
 const w=create({play:'league'})
 w.t=30
 w.crafts.patterns.push({id:1,name:'短柄石斧'})
 const e=log(w,'用自制的短柄石斧 #1 采木成功',2,'craft',w.people[1].p)
 e.detail={kind:'heir',source:'研究遗物',id:2,design:1,teacher:1,elder:w.people[0].name,serial:1,generation:2,grade:2}
 advanceAlmanac(w)
 const c=almanacHeadline(w)
 assert.match(c.body,/旧工具.*短柄石斧.*砍下了木料/)
 assert.doesNotMatch(c.body,/师傅|跟着|观摩|听.*讲/)
})
