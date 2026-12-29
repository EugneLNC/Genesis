// A small, deliberately staged market district. The supply and demand
// conditions are inputs. The simulator handles every vote, path, refusal,
// meal, price and receipt, including the slower fork's subsequent learning.
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {xy} from '../core/web/land.js'

const seed=751,home=xy(112,122),east=home+6,west=home-8
const fork=44,ticks=[30,38,44,48,52,66,81,90,106]
function openMarket(stone){
 const w=openWorld({play:'league',seed,offline:true},22);w.t=24
 w.build={};w.traffic.points={};w.events=[];w.pending=[]
 for(let x=-15;x<=15;x++)for(let y=-5;y<=5;y++){
  const p=home+x+y*256
  w.tiles[p]=4;w.items[p]='';w.river.soil[p]=4
 }
 for(const g of Object.values(w.civic.groups)){
  const j=g.id-1,p=g.p=[home,east,west][j]
  g.stores=[p];w.tribes[g.id].p=p;g.known={};g.claims={[p]:w.t}
  g.next=g.id===1?30:200
  w.build[p]={kind:'store',stock:[18,25,25][j],wood:[12,0,18][j],stone:[0,1,stone][j],by:g.members[0],clan:g.id}
  for(const [i,id] of g.members.entries()){
   const a=w.people[id-1]
   a.p=a.from=p+[-1,1,256,-256,257,-257,255,-255][i];a.home=p
   a.food=98;a.hp=100;a.water=100
  }
 }
 for(const id of [2,3]){
  w.civic.pairs['1-'+id]={i:1,j:id,hate:0,border:0,trade:0,trust:48,hits:0,peace:0,raids:0}
  w.civic.groups[1].known[id]={p:w.civic.groups[id].p,t:0,stock:25,wood:id===2?0:18,stone:3}
 }
 return w
}
function sample(w){
 const s=w.civic.groups[1],markets=w.river.markets
 const m=w.civic.parties.find(v=>v.from===1)
 const last=markets?.rows.findLast(v=>v.from===1)
 const leader=m?.lead||last?.lead,a=w.people[leader-1]
 const invoice=s.tradeBook?.invoices.find(i=>i.k==='stone')
 const task=m?.terms
 return {t:w.t,stock:w.build[home].stock,wood:w.build[home].wood,stone:w.build[home].stone,
  west:w.build[west].stone,east:w.build[east].stone,id:m?.id||last?.m||0,to:m?.to||last?.to||0,
  lead:leader||0,name:a?.name||'',at:a?.p??home,kind:m?.kind||'',stage:m?.stage||last?.status||'',
  cargo:{...m?.cargo},path:[...(task?.path||(!m&&last?.path)||[])],paid:task?.unloaded||0,
  received:invoice?.n||0,paidWith:invoice?.paid||'',cost:invoice?.cost||0,
  arrived:invoice?.t||0,decision:s.tradeBook?.lastDecision?.after||'',
  revision:s.tradeBook?.edition||0,rule:s.tradeBook?.rules?.[0]?.act||''}
}
function advance(w,t){
 while(w.t<t){step(w);if(w.t!==t)w.pending=[]}
}
export async function caravans({g,guide,check,add}){
 const d=guide.caravans={seed,home,east,west,fork,ticks,worlds:{},views:{}}
 for(const [supply,stone] of [['rich',9],['thin',1]]){
  const before=openMarket(stone),prefix={}
  for(const t of ticks)if(t<fork){advance(before,t);prefix[t]=structuredClone(before);before.pending=[]}
  advance(before,fork)
  assert.equal(before.river.markets.rows[0].status,'退货')
  assert.equal(before.river.markets.rows[0].returned,1)
  assert.equal(before.civic.groups[1].tradeBook.rules[0].act,'探价')
  for(const side of ['learn','old']){
   const key=supply+'_'+side
   const w=structuredClone(before)
   if(side==='old'){
    w.civic.groups[1].tradeBook.rules=[]
    const restored=structuredClone(w)
    restored.civic.groups[1].tradeBook.rules=before.civic.groups[1].tradeBook.rules
    assert.deepEqual(restored,before)
   }
   const rows=d.views[key]={}
   for(const t of ticks){
    const frame=t<fork?structuredClone(prefix[t]):w
    advance(frame,t)
    frame.title='阿栗换石 · '+(stone===9?'余石':'缺石')+' · '+(side==='learn'?'保留新约':'撤回一次')
    rows[t]=sample(frame)
    await g.commit(frame,null,'',t===ticks[0])
    d.worlds[key]=g.id
   }
   await g.checkpoint()
   for(const t of ticks){
    const {fid}=await g.db('time',{t})
    assert.deepEqual(sample(await g.db('at',{fid})),rows[t])
   }
   check.push({world:g.id,title:'阿栗换石',key,seed,stone,fork,frames:ticks.length,
    second:rows[48].to,received:[rows[81].received,rows[90].received,rows[106].received],paid:rows[106].cost})
   if(key!=='rich_learn')(guide.elsewhere??=[]).push(g.id)
  }
  const learn=d.views[supply+'_learn'],old=d.views[supply+'_old']
  assert.deepEqual(learn[38],old[38])
  assert.deepEqual([learn[44].rule,old[44].rule],['探价',''])
  assert.equal(learn[48].lead,old[48].lead)
  assert.equal(learn[48].name,'阿栗')
  assert.deepEqual([learn[48].to,old[48].to],[3,2])
  assert.deepEqual([learn[52].kind,old[52].kind],['探路','易物'])
  assert(learn[52].at<home&&old[52].at>home)
  assert.equal(learn[81].received,0)
  assert.equal(old[90].received,0)
  if(stone===9){
   assert.deepEqual([learn[81].paid,learn[81].cargo.stone,learn[81].stone],[3,2,0])
   assert.deepEqual([learn[90].received,learn[90].cost,learn[90].paidWith],[2,3,'wood'])
   assert.deepEqual([old[106].received,old[106].cost,old[106].paidWith],[3,3,'stock'])
   assert.deepEqual([learn[106].arrived,old[106].arrived],[90,106])
  }else{
   assert.equal(learn[81].paid,0)
   assert.deepEqual([learn[90].received,learn[106].received,old[106].received],[0,0,0])
  }
 }
 add('阿栗换石','芦苇把原货退回。阿栗下次还去吗？在同一时刻换一次议案，再看看暮石也缺石时，两队各带回了什么。',
  d.worlds.rich_learn,{page:'行商',t:52,p:home,zoom:2.65})
}
