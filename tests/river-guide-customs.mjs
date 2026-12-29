// In the river town we fix *only* the initial resources, geography, hearsay
// and council dates. On the steppe we use an unmodified world from hour 0.
// Each fork differs by exactly one archived item. No scripted decisions.
import assert from 'node:assert/strict'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
import {xy} from '../core/web/land.js'
export const mid=xy(116,122),west=mid-6,east=mid+9
export function scene({seed=751,wood=17,limit=22,at=42,style='banks',stone=12,own=1,source=10}={}){
 const w=openWorld({play:'league',seed,offline:true,landscape:style},34);w.t=24
 w.build={};w.traffic.points={};w.events=[];w.pending=[]
 for(let x=-17;x<=15;x++)for(let y=-7;y<=7;y++){
  const p=mid+x+y*256
  w.tiles[p]=4;w.items[p]='';w.river.soil[p]=4
 }
 const depots=[[limit,wood,0],[25,0,own],[source,10,stone]]
 for(const g of Object.values(w.civic.groups)){
  const j=g.id-1,p=g.p=[west,mid,east][j]
  g.stores=[p];w.tribes[g.id].p=p;g.known={};g.claims={[p]:w.t}
  g.next=[30,at,200][j]
  const [stock,wood,stone]=depots[j]
  w.build[p]={kind:'store',stock,wood,stone,by:g.members[0],clan:g.id}
  for(const [i,id] of g.members.entries()){
   const a=w.people[id-1]
   a.p=a.from=p+[-1,1,256,-256,257,-257,255,-255][i];a.home=p
   a.food=98;a.hp=100;a.water=100
  }
 }
 for(const id of [1,2]){
  w.civic.pairs[id+'-'+(id+1)]={i:id,j:id+1,hate:0,border:0,trade:0,trust:48,hits:0,peace:0,raids:0}
  w.civic.groups[id].known[id+1]={p:w.civic.groups[id+1].p,t:id===1?0:24,stock:id===1?25:source,wood:id===1?0:10,stone:id===1?4:12}
 }
 return w
}
export function advance(w,to){
 while(w.t<to){step(w);if(w.t!==to)w.pending=[]}
 return w
}
const study={trade:[38,42,51,60,66,68,74,80],lesson:[410,418,419,435,458,463,483,503,548,568,588]}
export function inspect(w,field){
 const id=field?1:2,no=field?9:1,a=w.civic.groups[id]
 const b=a.tradeBook.customs
 const o=[...b.orders,...b.runs].find(o=>o.m===no)
 const m=w.civic.parties.find(z=>z.from===id&&(!field&&!o||z.terms?.routed?.m===no))
 const leg=o?.sell||o?.buy
 const actor=w.people[(m?.lead||o?.by||o?.starter||leg?.person||0)-1]
 const place=n=>{
  const g=w.civic.groups[n],v=w.build[g.p]
  return {p:g.p,wood:v?.wood||0,stock:v?.stock||0,stone:v?.stone||0}
 }
 const work=o?.hands?.find(v=>v.n<0)
 const last=o?.sell?.path?.length?o.sell.path:o?.buy?.path
 const here=m?.lead?actor.p:o?.by?actor.p:a.p
 return {t:w.t,home:a.p,here,buyer:place(field?2:1),middle:place(id),source:place(3),
  version:b.v,rule:b.rule?.act||'',code:b.changes?.at(-1)?.code||'',
  stage:o?.phase||'未留单',marks:o?.saved||0,skipped:o?.skipped||0,
  work:work?.t||0,who:work?.id||0,tasks:o?.tasks||0,
  started:o?.first||0,starter:o?.starter||0,startedBy:w.people[(o?.starter||0)-1]?.name||'',
  at:o?.sell?.at||0,arrived:o?.closed||0,value:o?.profit??null,done:o?.done||0,hours:o?.hours||0,
  name:actor?.name||'',supplier:o?.buy?.id||0,got:o?.buy?.n||0,paid:m?.terms?.unloaded||0,
  want:m?.want||'',ship:m?.id||0,to:m?.to||0,cargo:{...m?.cargo},
  path:[...(m?.terms?.path||last||[])],first:[...(o?.buy?.path||[])]}
}
async function record(ctx,before,key,field,diff){
 const {g,check,guide}=ctx
 const d=guide.customs,w=structuredClone(before),rows=d.views[key]={}
 const s=w.civic.groups[field?1:2].tradeBook.customs
 const copy=structuredClone(w)
 if(diff==='remove'){
  s.orders=[]
  copy.civic.groups[2].tradeBook.customs.orders=[]
 }else if(diff==='revert'){
  delete s.rule
  delete copy.civic.groups[1].tradeBook.customs.rule
 }
 assert.deepEqual(w,copy)
 const label={full:'暮石有余',none:'暮石有余 · 未留单',thin:'暮石缺石',bypass:'暮石缺石 · 未留单',learn:'草原 · 试用择匠',old:'草原 · 撤回一条'}
 const times=field?study.lesson:study.trade
 w.title='一张求货单 · '+label[key]
 for(const t of times){
  advance(w,t)
  rows[t]=inspect(w,field)
  await g.commit(w,null,'',t===times[0])
  d.worlds[key]=g.id
 }
 await g.checkpoint()
 for(const t of times){
  const {fid}=await g.db('time',{t})
  assert.deepEqual(inspect(await g.db('at',{fid}),field),rows[t])
 }
 const last=rows[times.at(-1)]
 check.push({world:g.id,title:'一张求货单',key,seed:field?923:751,fork:times[0],frames:times.length,
  done:last.done,receipts:last.arrived,profit:last.value,hours:last.hours,revisions:last.version})
 if(key!=='full')(guide.elsewhere??=[]).push(g.id)
}
export async function customs(ctx){
 const d=ctx.guide.customs={mid,east,west,...study,views:{},worlds:{}}
 for(const [stone,bid,cancel] of [[12,'full','none'],[1,'thin','bypass']]){
  const w=advance(scene({stone}),38)
  const s=w.civic.groups[2].tradeBook.customs.orders
  assert.deepEqual(s.map(o=>[o.m,o.want,o.pay,o.offered]),[[1,'stone','wood',1]])
  await record(ctx,w,bid,false)
  await record(ctx,w,cancel,false,'remove')
  for(const k of ['middle','source','buyer'])assert.deepEqual(d.views[bid][38][k],d.views[cancel][38][k])
 }
 const {full,none,thin,bypass}=d.views
 assert.deepEqual([full[42].name,full[42].want,none[42].name,none[42].want],['阿棠','stone','阿棠','wood'])
 assert.deepEqual([full[42].cargo,thin[42].cargo],[{stock:1},{stock:1}])
 assert.deepEqual([full[51].paid,thin[51].paid,full[51].middle.stone,full[60].middle.stone],[1,0,1,2])
 assert.deepEqual([full[74].buyer.stone,full[74].middle.wood,full[74].cargo.wood,full[74].done],[1,0,2,0])
 assert.deepEqual([full[80].middle.wood,full[80].done,full[80].hours],[2,2,34])
 assert.deepEqual([none,thin,bypass].map(x=>x[80].buyer.stone),[0,0,0])
 assert.deepEqual([thin[60].rule,thin[60].hours,thin[60].value],['缓接',19,-.24])
 const w=openWorld({play:'league',seed:923,offline:true,landscape:'steppe'},34)
 advance(w,410)
 const b=w.civic.groups[1].tradeBook.customs
 assert.deepEqual([b.rule.act,b.rule.evidence,b.runs[0].tasks,b.runs[0].profit],['择匠',[5],14,-.77])
 await record(ctx,w,'learn',true)
 await record(ctx,w,'old',true,'revert')
 const {learn,old}=d.views
 assert.deepEqual([learn[418].skipped,old[418].started,learn[419].startedBy,old[419].startedBy],[418,418,'阿枫','阿栗'])
 assert.deepEqual([learn[458].work,old[458].work,learn[463].at,old[548].at],[458,435,463,548])
 assert.deepEqual([learn[503].done,old[503].done,old[588].done],[2,0,2])
 assert.deepEqual([learn[503].rule,learn[503].version,learn[503].value,old[588].value],['缓接',2,-1,.05])
 ctx.add('一张求货单','本仓缺石，阿棠能从另一家换到吗？换一份库存，再去草原看工匠们从亏本的买卖学到了什么。',
  d.worlds.full,{page:'转口',t:38,p:mid,zoom:2.35})
}
