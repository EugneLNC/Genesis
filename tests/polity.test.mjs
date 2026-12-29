import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,center,step} from '../core/sim.mjs'
import {add} from '../core/world.mjs'
import {bond} from '../core/social.mjs'
import {meet,settleCouncil,societyView,startSociety,commission,arrive} from '../core/society.mjs'

// A quiet village fixture isolates the effects of production, service, and
// actual political consent. No gesture, event, or vote is pre-seeded.
function village(){
 const w=fresh('empty',751)
 startSociety(w)
 w.tribes={1:{id:1,p:center,name:'青丘',founder:1}}
 w.tiles[center]=4
 w.build[center]={kind:'store',by:1,stock:50}
 for(let i=0;i<16;i++){
  const a=add(w,'human',center)
  a.tribe=1
  a.role=['农夫','运粮人','伐木者'][i%3]
  for(const b of w.people)if(a!==b){
   bond(w,a,b,12,8,0,'邻居')
   bond(w,b,a,12,8,0,'邻居')
  }
 }
 meet(w,w.people,()=>[])
 return w
}
const records=(w,k)=>w.pending.filter(e=>e.type==='civic'&&e.detail.kind===k)
function aDay(w,produce=0){
 w.t+=24
 if(produce){
  w.build[center].stock+=produce
  const ledger=w.civic.groups[1].ledger
  ledger.food=(ledger.food||0)+produce
 }
 meet(w,w.people.filter(a=>!a.dead),()=>[])
 settleCouncil(w)
 return societyView(w).groups[0]
}
test('population and inherited stores alone cannot build a city; production, custody and labour matter',()=>{
 const w=village()
 for(let i=0;i<4;i++)assert.equal(aDay(w).tier,'营地')
 const simple=structuredClone(w)
 for(const a of simple.people)a.role='采集者'
 for(let i=0;i<4;i++)assert.equal(aDay(simple,6).tier,'营地')
 assert.equal(aDay(w,6).tier,'营地')
 assert.equal(aDay(w,6).tier,'村落')
 const city=aDay(w,6)
 assert.equal(city.tier,'城市')
 assert.equal(city.prosper,100)
 assert.ok(city.steward)
 assert.equal(records(w,'建国').length,0)
 const manager=w.civic.groups[1].speaker
 w.people[manager-1].dead=true
 const successor=aDay(w,6)
 assert.equal(successor.tier,'城市')
 assert.notEqual(city.steward,successor.steward)
 assert.equal(records(w,'交接').at(-1).detail.previous,manager)
 delete w.build[center]
 assert.equal(aDay(w).tier,'营地')
 assert.equal(records(w,'衰退').length,1)
})

test('a living world can ratify a charter only after transport, local assent and a returning mandate; trust can break it',()=>{
 const w=fresh('plenty',751)
 w.livingHistory=true
 assert.deepEqual(societyView(w).nations,[])
 const events=[]
 while(w.t<1000&&!Object.keys(w.civic.nations||{}).length){
  w.pending=[]
  step(w)
  for(const e of w.pending)if(e.type==='civic')events.push(e)
 }
 const snapshot=societyView(w)
 const realm=snapshot.nations[0]
 assert.ok(realm&&realm.members.length>=2,'at least two self-organising settlements')
 assert.equal(snapshot.groups.find(g=>g.id===realm.capital).tier,'城市')
 assert.ok(snapshot.pairs.some(r=>r.pact&&r.ally&&r.trade>=2))
 assert.ok(realm.chief&&realm.delivered>=1)
 const treaty=events.find(e=>e.detail.kind==='立约')
 const path=events.filter(e=>e.detail.mission===treaty.detail.mission)
 const find=kind=>path.find(e=>e.detail.kind===kind)
 assert.ok(find('提议').detail.voters.length)
 assert.ok(find('赈济').detail.yes.length)
 assert.equal(find('出发').detail.cargo.stock,find('赈济').detail.sent)
 assert.ok(find('出发').t<find('赈济').t&&find('赈济').t<find('归营').t)
 assert.ok(find('归营').t<=treaty.t&&treaty.t<=realm.since)
 const branch=structuredClone(w)
 for(const r of Object.values(branch.civic.pairs))if(r.pact)r.trust=0
 const now=w.t
 while(w.t<now+24){step(w);step(branch)}
 assert.equal(societyView(w).nations[0]?.id,realm.id)
 assert.equal(societyView(branch).nations.length,0)
 assert.ok(records(branch,'退出盟约').length)
 assert.ok(records(branch,'解体').length)
})

test('a starving member petitions for aid; the other village votes, loads grain and accounts for the return',()=>{
 const w=village(),p=center+7
 w.t=1
 for(let i=0;i<=7;i++){w.tiles[center+i]=4;w.items[center+i]=''}
 w.tribes[2]={id:2,p,name:'清溪',founder:17}
 w.build[center].stock=0
 w.build[p]={kind:'store',stock:23,wood:2,stone:0,by:17}
 for(let j=0;j<6;j++){
  const a=add(w,'human',p)
  a.tribe=2
  for(const b of w.people)if(b.tribe===2&&b!==a){
   bond(w,a,b,12,8,0,'邻居')
   bond(w,b,a,12,8,0,'邻居')
  }
 }
 meet(w,w.people,()=>[])
 const [g,t]=Object.values(w.civic.groups)
 g.speaker=1;t.speaker=17
 g.tier='城市';t.tier='村落'
 g.nation=t.nation=1
 g.scarcity=8
 w.people[0].food=34
 g.known[t.id]={p,t:w.t,stock:10}
 w.civic.pairs['1-2']={i:1,j:2,trade:3,trust:76,pact:true,ally:true,hate:0,border:0}
 w.t=6
 meet(w,w.people,()=>[])
 const m=w.civic.parties[0]
 assert.equal(m.kind,'请粮')
 const travel=()=>{
  for(const a of w.people)if(a.duty){
   const plan=commission(w,a,{a,action:'探索'})
   if(plan?.mission)arrive(w,a,plan)
  }
  settleCouncil(w)
  w.t++
 }
 while(m.stage!=='回程'&&w.t<16)travel()
 assert.equal(m.cargo.stock,3)
 assert.equal(w.build[p].stock,20)
 assert.equal(w.build[center].stock,0)
 assert.ok(records(w,'调粮')[0].detail.yes.length>=1)
 while(!m.done&&w.t<24)travel()
 assert.equal(w.build[center].stock,3)
 assert.equal(g.ledger.aid,3)
 assert.equal(t.ledger.sent,3)
 assert.equal(g.ledger.imported,undefined)
 assert.equal(records(w,'赈济').length,1)
})
