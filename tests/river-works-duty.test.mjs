import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorld,riverRevision} from '../core/rivers.mjs'
import {meet,propose,settleCouncil} from '../core/society.mjs'
import {beginTraffic,endTraffic} from '../core/traffic.mjs'
import {recruit} from '../core/expedition.mjs'
import {buildAction,buildPlan} from '../core/works.mjs'
import {shiftAction,shiftCode,reviewWorkDuty,returnWorkDuty,checkWorkDuty,
 proposeSecondSigner,canCollect,counterReturn,freezeWorkBallots,freezeWorkProof} from '../core/works-duty.mjs'

// Controlled fixtures place the party at each counter. The ordinary game
// functions do the voting checks, lock the order, debit, barter and return.
// This suite does not use a saved world or claim to measure travel time.
const same=assert.deepEqual
const snapshot=x=>JSON.parse(JSON.stringify(x))
function town(schema=84){
 const w=openWorld({landscape:'ridge',seed:916,play:'guardian',offline:true},Math.min(schema,riverRevision))
 const r=w.river,g=w.civic.groups[1],h=w.civic.groups[2]
 w.t=1;r.schema=schema
 const own=g.members.map(id=>w.people[id-1])
 const [a,b,c,d,e,f]=own
 for(const o of [g,h])for(const id of o.members)Object.assign(w.people[id-1],{age:150,p:o.p,food:95,hp:100,water:99})
 const bin=w.build[g.p],other=w.build[h.p]
 Object.assign(bin,{stock:35,wood:22,stone:7});Object.assign(other,{stock:18,wood:12,stone:17})
 const pair=w.civic.pairs['1-2']={i:1,j:2,trust:45,hate:0,border:0,raids:0,trade:0,hits:0,peace:0}
 const start=(kind='铺路')=>{
  if(g.project)delete r.pendingWorks[g.project]
  const j={id:++r.seq,home:g.p,g:g.id,p:g.p+3,kind,t:w.t,crew:[a.id,b.id,c.id],teacher:a.id,
   yes:[a.id,b.id,c.id,e.id],no:[d.id,f.id],status:'备料',wood:2,stone:0,paid:false,labor:0,required:5,contributions:{}}
  ;(r.pendingWorks??={})[j.id]=r.works.length
  r.works.push(j);g.project=j.id
  for(const id of j.crew)w.people[id-1].construction=j.id
  return j
 }
 const j=start()
 const offer={kind:'易物',t:h,r:pair,p:h.p,payment:'wood',want:'stone',reason:'用木换石'}
 const ballot={a,yes:[b,c,d,e],no:[f]}
 const elect=set=>{
  same([...set],[d.id,e.id])
  return {a:d,yes:[e,a,b],no:[f,c]}
 }
 function send(t=6,extra={},pick=elect){
  w.t=t
  g.known[h.id]={t,p:h.p,stock:other.stock}
  return propose(w,g,ballot,{...offer,...extra},pick)
 }
 function market(m,t,p){
  w.t=t
  for(const id of m.ids)w.people[id-1].p=p
  beginTraffic(w,[]);settleCouncil(w);endTraffic(w)
 }
 function collect(...crew){
  const plans=crew.map(a=>buildPlan(w,a,{}))
  assert.ok(plans.every(z=>z?.action==='领取建材'))
  beginTraffic(w,plans)
  for(const z of plans)buildAction(w,z.a,z,()=>{})
  endTraffic(w)
 }
 function run(m,expected=true){
  const t=m.since
  market(m,t,g.p)
  same(m.stage,'去程')
  w.t=t+12-t%12;checkWorkDuty(w,g,j);checkWorkDuty(w,g,j)
  market(m,t+18,h.p)
  same([m.stage,m.success],['回程',expected])
  market(m,t+36,g.p)
  same([m.done,m.arrivedHome],[true,w.t])
  return m
 }
 function learn(){
  collect(a)
  run(send())
  same(g.workDuty?.v,1)
 }
 return {w,r,g,h,pair,bin,other,a,b,c,d,e,f,j,own,offer,ballot,elect,send,market,run,collect,learn,start}
}
const sum=x=>['stock','wood','stone'].map(k=>x.bin[k]+x.other[k])

test('仓门只对到柜服务取消回头惩罚，不能凭避让规则领粮，保留旧版与沙盒',()=>{
 const {w,a,g,r,bin}=town()
 const ask=(action,p=g.p)=>counterReturn(w,a,{action},p)
 const prior=snapshot(bin)
 for(const action of ['取粮','入仓','运粮入仓','取种','取饲料','领取建材','领取船材'])assert.ok(ask(action))
 for(const action of ['播种','路过','交存材料','袭击','探索','收割'])same(ask(action),false)
 same(ask('取种',-1),false)
 same(counterReturn(w,a,null,g.p),false)
 same(snapshot(bin),prior)
 freezeWorkProof(w,{counter:'old'})
 same(ask('取种'),false)
 freezeWorkProof(w)
 r.schema=83
 same(ask('领取建材'),false)
 r.schema=84;r.play='sandbox'
 same(ask('领取船材'),false)
 r.play='guardian';w.fixedRoutines=true
 same(ask('入仓'),false)
})

test('首次兼差真领料、真换货，村里听到归仓回执才改议，两边货量守恒',()=>{
 const x=town(),{w,j,g,h,a,bin,other}=x
 x.collect(a)
 const total=sum(x)
 same([j.carrier,j.loaded,bin.wood,bin.stock],[a.id,1,20,34])
 const m=x.send()
 x.market(m,6,g.p)
 const sent=m.cargo.wood
 assert.ok(sent>0)
 w.t=12;checkWorkDuty(w,g,j);checkWorkDuty(w,g,j)
 same(j.dutyBook[0].slots,[12])
 x.market(m,24,h.p)
 same(g.workDuty,undefined)
 same(other.wood,12+sent)
 const n=m.cargo.stone
 assert.ok(n>0)
 x.market(m,42,g.p)
 same([g.workDuty.v,j.dutyBook[0].heard,j.dutyBook[0].goods.stone,bin.stone],[1,42,n,7+n])
 same(h.workDuty,undefined);same(sum(x),total)
 same(g.workDuty.changes[0].before,shiftCode())
 same(g.workDuty.changes[0].after,shiftCode(g.workDuty.rules))
 same(shiftAction(g.workDuty.rules,{overlap:true,deputy:true}),'改推')
 returnWorkDuty(w,g,m)
 same(g.workDuty.changes.length,1)
})

test('迟迟未开工也可能缺料。领料前缺两份木，出使不背锅',()=>{
 const x=town(),{bin,g,j}=x
 bin.wood=0
 const m=x.send(6,{payment:'stone',want:'wood'})
 x.run(m)
 assert.ok(bin.wood>=2)
 same([j.dutyBook[0].checks,g.workDuty],[0,undefined])
})

test('无回执、未亲返、重生、换仓、仓址易主都不能凭远端报告学习',()=>{
 const x=town(),{w,g,j,h,a,bin}=x
 x.collect(a)
 const m=x.send();x.market(m,6,g.p)
 w.t=12;checkWorkDuty(w,g,j);x.market(m,24,h.p)
 const row=j.dutyBook[0]
 w.t=42;m.arrivedHome=42
 for(const obj of [{p:h.p},{p:g.p,life:2},{p:g.p,duty:0},{p:g.p,tribe:h.id}]){
  Object.assign(a,{life:1,tribe:g.id,duty:m.id},obj)
  row.closed=false;returnWorkDuty(w,g,m)
  same([row.heard,g.workDuty],[undefined,undefined])
 }
 Object.assign(a,{p:g.p,tribe:g.id})
 bin.counterSerial++;row.closed=false;returnWorkDuty(w,g,m)
 bin.counterSerial--;bin.clan=h.id;row.closed=false;returnWorkDuty(w,g,m)
 bin.clan=g.id;delete m.arrivedHome;row.closed=false;returnWorkDuty(w,g,m)
 same([row.heard,g.workDuty],[undefined,undefined])
})

test('同一押运冲突再次出现，原来不愿出发的人不会被指派，工料始终在原押运者手上',()=>{
 const x=town(),{g,j,a,b,c,d,e,f}=x
 x.learn()
 const total=sum(x)
 const m=x.send(48)
 same([m.lead,m.ids,m.team.workDuty.act,d.duty,a.duty],[d.id,[d.id],'改推',m.id,undefined])
 same([m.payment,m.want,m.to],['wood','stone',2]);same(j.carrier,a.id)
 same(m.support,[e.id,a.id,b.id]);same(m.team.refused,[f.id,c.id])
 same(j.dutyBook[1].original.no,[f.id])
 same(j.dutyBook[1].revote.no,[f.id,c.id])
 x.run(m)
 same(sum(x),total);same(g.workDuty.v,1);same(j.dutyBook[1].checks,0)
})

test('真实议事按同一仓情主动报价、重推人选。对方仍能按原价成交，押料人先到工地',t=>{
 const play=hold=>{
  const x=town(),{w,g,h,a,d,j,bin,other}=x
  x.learn()
  // Same public shortage and experience in both arms. Do not supply a
  // ballot or an offer: meet() must select both of them on its own.
  w.t=g.next=48;a.service=400;d.service=200
  bin.stone=0
  g.known[h.id]={t:48,p:h.p,stock:other.stock,wood:other.wood,stone:other.stone}
  freezeWorkBallots(w,hold)
  const total=sum(x)
  meet(w,w.people,()=>[])
  const m=w.civic.parties.find(q=>q.from===g.id)
  assert.ok(m&&m.to===h.id&&m.payment&&m.want==='stone')
  const prior=other[m.payment]
  same(m.lead,hold?a.id:d.id)
  x.market(m,48,g.p)
  same(m.stage,'去程')
  w.t=51
  const z=buildPlan(w,a,{})
  if(z){
   same(z.target,j.p)
   a.p=j.p
   buildAction(w,a,z,()=>{})
  }
  x.market(m,66,h.p)
  same(m.success,true)
  x.market(m,84,g.p)
  same(m.arrivedHome,84)
  same(sum(x),total)
  same(j.delivered,hold?undefined:51)
  t.diagnostic((hold?'沿用原议':'采用新议')+'，'+w.people[m.lead-1].name+'带队，交'+(m.payment==='wood'?'木':'粮')+' '+(other[m.payment]-prior)+'，收石 '+
   bin.stone+'，第 84 时双方主仓的粮木石 '+[bin.stock,bin.wood,bin.stone]+' 与 '+[other.stock,other.wood,other.stone])
  return [m.payment,m.want,bin.wood,bin.stock,bin.stone,other.wood,other.stock,other.stone]
 }
 same(play(true),play(false))
})

test('替补遇到渡口货损或对方仓毁，不把自然灾害误判为寄货遭拒',()=>{
 for(const why of ['渡口货损','仓毁']){
  const x=town(),{g,h,w}=x
  x.learn()
  const m=x.send(48)
  x.market(m,48,g.p)
  if(why==='渡口货损'){
   // A loss on the return leg is independent of the choice of leader.
   x.market(m,66,h.p)
   same(m.success,true)
   m.shipwreck={t:68,goods:m.cargo,stage:'回程'};m.success=false;m.cargo={}
  }else{
   delete w.build[h.p]
   x.market(m,66,h.p)
  }
  x.market(m,84,g.p)
  same([m.done,m.success,g.workDuty.v,g.workDuty.except.length],[true,false,1,0])
 }
})

test('替补实际空返后，只给同一目的仓与货种加例外。原单兑现后再开放试行',()=>{
 const x=town(),{w,g,j,h,a,d,other}=x
 x.learn()
 other.stone=0
 const total=sum(x)
 const m=x.send(48)
 same(m.lead,d.id)
 x.run(m,false)
 same([g.workDuty.v,g.workDuty.except.length],[2,1]);same(sum(x),total)
 const f=j.dutyBook[1].facts
 same(shiftAction(g.workDuty.rules,f),'保原单')
 same(shiftAction(g.workDuty.rules,{...f,path:'3/200/wood/stone'}),'改推')
 same(h.workDuty,undefined)
 other.stone=7
 const next=x.send(90)
 same([next.lead,next.team.workDuty.act],[a.id,'保原单'])
 x.run(next)
 same([g.workDuty.v,g.workDuty.except.length,w.t],[3,0,126])
 same(shiftAction(g.workDuty.rules,f),'改推')
})

test('无人可替时仅缓一议，不扣公粮，不占装车位，不能无限拖延',()=>{
 const x=town(),{w,g,j,r,bin,pair,a}=x
 x.learn()
 a.p=g.p-4 // Seven steps from the worksite, outside a single meeting interval.
 const old=[w.civic.seq,g.next,bin.wood,bin.stock,pair.busy]
 same(x.send(48,{},()=>null),undefined)
 same([w.civic.seq,g.next,bin.wood,bin.stock,pair.busy],old)
 same([j.heldForWork.until,r.councils.at(-1).outcome],[54,'缓一议'])
 same(x.send(48,{},()=>null),undefined)
 const m=x.send(54,{},()=>null)
 same([m.lead,m.team.workDuty.act],[a.id,'照原议'])
})
test('押料人曾兼差误工，离工地只有三格时本人提议先送到；新鲜救急请求仍可传达',()=>{
 const x=town()
 x.learn()
 same(x.send(48,{},()=>null),undefined)
 const h=x.j.heldForWork
 same([h.act,h.facts.leg,h.facts.prior,h.until],['先交料',3,1,54])
 assert.ok(h.voice.includes(x.a.name))
 x.g.low=2
 const m=x.send(48,{want:'stock'})
 same([m.lead,m.team.workDuty.act],[x.a.id,'先救急'])
})
test('联名押料不轮给刚兼差又被派过的人。忙碌从实际复命认定，过一份委托期后失效',()=>{
 const x=town(),{w,g,j,a,b,c,e,own}=x
 x.learn()
 w.t=45;a.p=j.p
 buildAction(w,a,buildPlan(w,a,{}),()=>{})
 a.p=g.p
 const m=x.send(48)
 same([m.team.workDuty,g.workDuty.absences[0].again],[undefined,undefined])
 x.run(m)
 same(g.workDuty.absences[0].again,{m:m.id,heard:84})
 const ask=()=>({yes:[a.id,c.id,e.id],no:[b.id]})
 function proposeAgain(t){
  w.t=t
  const j=x.start()
  j.crew=[b.id,a.id,c.id];j.teacher=b.id
  b.p=g.p+4;a.p=g.p;c.p=g.p+5
  proposeSecondSigner(w,g,j,own,ask)
  return j.signer
 }
 const veto=proposeAgain(96)
 same([veto.id,veto.prior[0].m,veto.prior[0].again,veto.yes],[undefined,1,m.id,undefined])
 freezeWorkProof(w,{nominees:true});same(proposeAgain(96).id,a.id);freezeWorkProof(w)
 same(proposeAgain(205).id,a.id)
})

test('探路可以改推同样近的志愿者，寄卖单不能停发、改作运货或挪走一份库存',()=>{
 for(const variant of ['合格','较远','紧急','预约','落选']){
  const x=town(),{g,r,a,b,d,e,pair,bin}=x
  x.learn()
  r.versions[1]={id:1,table:[['斥候']],steps:['斥候']}
  g.school={商队:1};pair.ally=true
  const terms={routed:{m:7,sell:true}}
  if(variant==='较远'){d.p++;e.p++}
  if(variant==='紧急')terms.flags={urgent:true}
  if(variant==='预约')terms.promise={expires:54}
  const elect=variant==='落选'?()=>({a:d,yes:[a],no:[b,e]}):x.elect
  const stock=snapshot(bin)
  const m=x.send(48,{terms},elect)
  same([m.kind,m.since,m.to,m.payment,m.ids.length,m.lead],['探路',48,2,undefined,1,variant==='合格'?d.id:a.id])
  same(x.j.heldForWork,undefined);same(snapshot(bin),stock)
  if(variant==='合格'){
   const record=x.j.dutyBook.at(-1)
   same([record.act,record.facts.scoutCover,record.facts.order],['改推',true,7])
  }
 }
})

test('另推未过半，不挪用守仓人，不削减护送人数',()=>{
 const x=town(),{g,a,b,c,d,e,f,j}=x
 x.learn()
 g.statute={officer:e.id,reserve:1}
 same(x.send(48,{},ids=>{
  same([...ids],[d.id])
  return {a:d,yes:[e,b],no:[f,c]}
 }),undefined)
 same(j.heldForWork.why,'另选未过半')
 same([a.duty,d.duty,e.duty],[undefined,undefined,undefined])
 const y=town()
 y.learn()
 y.r.versions[1]={id:1,table:[['结伴']],steps:['结伴']}
 y.g.school={商队:1}
 const m=y.send(48,{convoy:true},()=>({a:y.d,yes:[y.a,y.b,y.c],no:[y.f]}))
 same([m,y.j.heldForWork.why],[undefined,'同行与护送条件不齐'])
})

test('救急、已有预约、客户寄卖与盟约都优先按原单，保留入仓资格',()=>{
 for(const mode of ['饥荒','交期','客户','盟约']){
  const x=town()
  x.learn()
  const extra={}
  if(mode==='饥荒'){x.g.low=2;extra.want='stock'}
  if(mode==='交期')extra.terms={promise:{expires:50}}
  if(mode==='客户')extra.terms={routed:{sell:true}}
  if(mode==='盟约')x.pair.ally=true
  const m=x.send(48,extra,()=>assert.fail('不应重投'))
  same([m.team.workDuty.act,m.lead,m.to],[mode==='饥荒'?'先救急':'保原单',x.a.id,x.h.id])
 }
})

test('旧版、固定程式、试验对照与军队均不受商队改议影响',()=>{
 const old=town(83)
 old.collect(old.a);old.run(old.send())
 same([old.g.workDuty,old.j.dutyBook],[undefined,undefined])
 const x=town()
 x.learn()
 const {w,g,offer,ballot,a}=x
 const d=recruit(w,g,ballot,{...offer,kind:'出征'})
 assert.ok(d&&d.role==='军队'&&d.members.every(v=>!v.construction))
 same(reviewWorkDuty(w,g,ballot,offer,d),undefined)
 w.fixedRoutines=true
 same(reviewWorkDuty(w,g,ballot,offer,recruit(w,g,ballot,offer)),undefined)
 w.fixedRoutines=false;freezeWorkBallots(w)
 same(x.send(48).lead,a.id)
})

function grant(x,fn=()=>({yes:[x.b.id,x.c.id,x.e.id],no:[x.a.id,x.f.id]}),kind){
 const {w,g,a,b,c}=x
 w.t=48
 a.p=g.p+3;b.p=g.p;c.p=g.p+4
 const j=x.start(kind)
 proposeSecondSigner(w,g,j,x.own,fn)
 return j
}
test('代领须本人赞成、在仓边，未收任何料前可联签，原押运者仍保留权利',()=>{
 const x=town(),{w,a,b,c,g,bin}=x
 x.learn()
 const j=grant(x)
 same([j.signer.id,j.signer.first,j.signer.until],[b.id,a.id,60])
 same([canCollect(w,j,a),canCollect(w,j,b),canCollect(w,j,c)],[true,true,false])
 const old=bin.stock
 bin.stock=g.need;same(canCollect(w,j,b),false);bin.stock=old
 g.low=3;same(canCollect(w,j,b),false);g.low=0
 g.statute={officer:b.id};same(canCollect(w,j,b),false);delete g.statute
 bin.counterSerial++;same(canCollect(w,j,b),false);bin.counterSerial--
 b.life++;same(canCollect(w,j,b),false);b.life--
 b.p=g.p+4;same(canCollect(w,j,b),false);b.p=g.p
 w.t=60;same(canCollect(w,j,b),false)
})
test('签收次序不同只发生一次扣料。领料人未到工地以前，他人不能动工',()=>{
 for(const second of [true,false]){
  const x=town(),{w,a,b,c,g,bin}=x
  x.learn()
  const j=grant(x),old=[bin.stock,bin.wood]
  a.p=g.p
  const [first,later]=second?[b,a]:[a,b]
  x.collect(first,later)
  same([bin.stock,bin.wood],[old[0]-1,old[1]-j.wood])
  same([j.carrier,j.loaded,j.labor,j.teacher,j.signer.work],[first.id,48,0,a.id,1])
  same([j.signer.issued,j.signer.who,canCollect(w,j,later)],[48,first.id,false])
  same(w.traffic.points[g.p].receipts.filter(q=>q.t===48&&q.wood===-2).length,1)
  w.t++;c.p=j.p
  buildAction(w,c,buildPlan(w,c,{}),()=>{})
  same([j.delivered,j.labor],[undefined,0])
  w.t++;first.p=j.p
  buildAction(w,first,buildPlan(w,first,{}),()=>{})
  same([j.delivered,j.labor,j.contributions[first.id]],[50,1,1])
 }
})
test('代领只改变运输资格，不能代替熟练工的技术要求',()=>{
 const x=town(),{w,g,a,b}=x
 x.learn()
 const j=grant(x,undefined,'分仓')
 j.required=1
 b.hand={known:[]}
 x.collect(b)
 same(j.carrier,b.id)
 w.t=51;b.p=j.p
 buildAction(w,b,buildPlan(w,b,{}),()=>{})
 same([j.labor,j.specialist,j.teacher,j.end,g.project],[1,undefined,a.id,undefined,j.id])
})
test('非本人同意、票数未过半和公粮不足都不产生代领资格',()=>{
 const x=town()
 x.learn()
 const j=grant(x,()=>({yes:[x.a.id,x.c.id,x.d.id],no:[x.b.id]}))
 same(j.signer.why,'仓边工人未同意代领')
 const k=grant(x,()=>({yes:[x.b.id,x.c.id],no:[x.a.id,x.e.id]}))
 same(k.signer.why,'未获多数同意')
 x.bin.stock=x.g.need
 same(grant(x).signer,undefined)
})
test('单据与工程分开序列化，仍按任务编号找到原始凭据，重复报告不复算',()=>{
 const x=town(),{w,r,g,a,j}=x
 x.collect(a)
 const m=x.send()
 x.market(m,6,g.p)
 w.t=12;checkWorkDuty(w,g,j)
 const ticket=snapshot(m)
 const job=r.works[r.pendingWorks[j.id]]=snapshot(j)
 w.t=42
 Object.assign(ticket,{arrivedHome:42,stage:'回程',success:true,cargo:{stone:2}})
 returnWorkDuty(w,g,ticket);returnWorkDuty(w,g,ticket)
 same([g.workDuty.v,job.dutyBook[0].heard,j.dutyBook[0].heard],[1,42,undefined])
})
