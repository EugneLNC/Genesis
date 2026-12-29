import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,step,frame,center} from '../core/sim.mjs'
import {add} from '../core/world.mjs'
import {Game} from '../core/game.mjs'
import {pantry,claim,socialStep,bond,violence} from '../core/social.mjs'
import {item} from '../core/web/land.js'
import {startSociety,meet,propose,settleCouncil,commission,arrive,recognize} from '../core/society.mjs'

const until=(w,t)=>{while(w.t<t)step(w)}
const history=(w,k)=>w.pending.filter(e=>e.type==='civic'&&e.detail.kind===k)
function village(){
 const w=fresh('empty',750)
 startSociety(w)
 w.tribes={};w.t=1
 for(let i=-5;i<23;i++){w.items[center+i]='';w.tiles[center+i]=4}
 for(const id of [1,2]){
  const p=id===1?center:center+10
  w.tribes[id]={id,p,name:'部'+id,founder:w.seq+1}
  w.build[p]={kind:'store',by:w.seq+1,stock:9,wood:5,stone:5}
  for(let j=0;j<5;j++)add(w,'human',p).tribe=id
 }
 meet(w,w.people,()=>[])
 const [g,t]=Object.values(w.civic.groups)
 const [a,b,c,d,e,f,h,i,j,k]=w.people
 const r=w.civic.pairs['1-2']={i:1,j:2,hate:0,border:0,trade:0,trust:55,hits:0,peace:0,raids:0}
 const mission=(kind,extra={})=>propose(w,g,{a,yes:[b,c],no:[d]},{kind,t,p:t.p,r,reason:'测试',...extra})
 function go(){
  w.t++
  for(const v of w.people)if(v.duty){
   const z=commission(w,v,{action:'探索',a:v})
   if(z?.mission)arrive(w,v,z)
  }
  settleCouncil(w)
 }
 return {w,g,t,a,b,c,d,e,f,h,i,j,k,r,mission,go}
}
test('the two real starts differ only in wild fruit supply and yield distinct histories',()=>{
 const w=fresh('frontier',750),v=fresh('plenty',750)
 assert.deepEqual(w.people,v.people);assert.deepEqual(w.build,v.build)
 assert(!w.script&&!v.script&&!w.tribes)
 let n=0
 for(let p=0;p<65536;p++)if(item(w,p)!==item(v,p)){
  assert.equal(item(v,p),'bean');assert.equal(item(w,p),'');n++
 }
 assert(n>200)
 until(w,360);until(v,360)
 for(const kind of ['立族','分工','越界','开战','交锋','议和','贸易','掠夺','安置'])assert(history(w,kind).length,kind)
 for(const kind of ['结盟','赔偿','援军'])assert(history(v,kind).length,kind)
 assert.equal(history(w,'贸易')[0].t,64)
 assert.equal(history(w,'开战')[0].t,207)
 assert(history(w,'提议').every(x=>x.detail.voters.length))
 assert(history(w,'失信').some(x=>x.detail.changes.some(c=>c.score<0)))
 assert(w.people.some(a=>a.arrived?.skills.length))
 assert(frame(w).society.groups.some(g=>g.history.length===8&&g.wood>0))
})
test('a trader carries the actual outgoing and returning lots, nothing enters the source before arrival',()=>{
 const {w,g,t,a,mission,go}=village()
 const m=mission('换粮',{payment:'wood'})
 go();assert.equal(w.build[g.p].wood,3)
 assert.equal(m.cargo.wood,2)
 for(let n=0;n<10;n++)go()
 assert.equal(a.p,t.p);assert.equal(m.stage,'回程')
 assert.equal(w.build[g.p].stock,9);assert.equal(w.build[t.p].stock,6)
 assert.equal(w.build[t.p].wood,7);assert.equal(m.cargo.stock,3)
 for(let n=0;n<10;n++)go()
 assert.equal(w.build[g.p].stock,12)
 assert.equal(a.accord,1);assert(!a.duty)
 assert.deepEqual(w.pending.filter(e=>e.detail?.mission===m.id).map(e=>e.detail.kind),['提议','出发','送达','贸易','接受','归营','履约'])
})
test('relief and theft have distinct records, hearsay cannot locate a distant suspect or mint independent witnesses',()=>{
 const {w,g,a,b,c,f}=village(),store=w.build[g.p]
 f.food=22;f.p=g.p
 assert(pantry(w,f,store,g.p)&&!store.entries[0].stolen)
 store.stock=1
 assert(pantry(w,f,store,g.p)&&store.entries[0].stolen)
 f.p=center+10
 const report=claim(w,a,f,'传言',90)
 assert.equal(report.spot,null)
 w.t++
 const direct=claim(w,a,b,'失粮',100,null,'目击')
 direct.incident='abc'
 w.t++
 socialStep(w,a,[c])
 const received=c.cases.find(x=>x.incident==='abc')
 assert.equal(received.witness,a.id)
 assert.equal(received.received,w.t)
 w.t++;socialStep(w,a,[c])
 assert.equal(c.cases.filter(x=>x.incident==='abc').length,1)
 assert(!g.known[2])
})
test('an individual fight is not a war, withdrawing the mandate prevents dispatch',()=>{
 const {w,g,t,a,b,c,f,r,mission,go}=village()
 f.p=a.p
 violence(w,a,f,[])
 assert(!r.war&&!history(w,'开战').length)
 assert(!propose(w,g,{a,yes:[],no:[]},{kind:'出征',t,p:t.p,r}))
 mission('出征')
 bond(w,b,a,0,-35,0,'撤回');bond(w,c,a,0,-35,0,'拒绝')
 go()
 assert(!a.duty&&!history(w,'出发').length)
 assert.equal(w.build[g.p].wood,5)
})
test('unsuccessful promises cost future support, food compensation can close a dispute',()=>{
 const {w,g,t,a,b,c,r,mission,go}=village()
 w.build[t.p].stock=1
 mission('换粮',{payment:'stone'})
 for(let i=0;i<21;i++)go()
 assert.equal(a.accord,-1)
 assert(b.votes[a.id]<0&&c.votes[a.id]<0)
 mission('换粮',{payment:'stone'});go()
 assert(!a.duty&&history(w,'撤回').length)
 bond(w,b,a,30,50,0,'和好')
 r.debtor=1;r.debt=3;r.hate=47
 mission('赔偿')
 for(let i=0;i<21;i++)go()
 assert.equal(w.build[g.p].stock,6);assert.equal(w.build[t.p].stock,4)
 assert.equal(r.debt,0);assert(r.peace>w.t)
})
test('a surrender requires delivery and a second message before a distant war party stands down',()=>{
 const {w,g,t,a,f,h,i,r,mission,go}=village()
 r.war={since:0,loss:{1:2,2:0}}
 const army=propose(w,t,{a:f,yes:[h,i],no:[]},{kind:'出征',t:g,p:g.p,r,reason:'结怨'})
 mission('投降')
 go()
 assert.equal(f.weapon.name,'石矛')
 // Block the opposing party at a pass. The envoy reaches the opposing granary first.
 f.p=h.p=i.p=center+3
 for(let n=0;n<10;n++){
  w.t++
  const z=commission(w,a,{a,action:'探索'})
  arrive(w,a,z);settleCouncil(w)
 }
 assert(!r.war&&r.peace>w.t)
 assert.equal(army.stage,'去程')
 assert.equal(history(w,'送信').length,1)
 assert.equal(history(w,'停战信').length,0)
 const courier=w.civic.parties.find(x=>x.relay===army.id)
 const runner=w.people[courier.lead-1]
 for(let n=0;n<9&&runner.duty;n++){
  w.t++;arrive(w,runner,commission(w,runner,{a:runner,action:'探索'}));settleCouncil(w)
 }
 assert.equal(army.stage,'回程')
 assert(history(w,'停战信')[0].t>history(w,'投降')[0].t)
})
test('migrant craft transfer is logged only when a resident actually reproduces the design',()=>{
 const {w,a,b}=village()
 a.arrived={from:2,t:1,skills:[7]};b.tool={teacher:a.id,id:7,serial:11,source:'现场观摩'}
 b.hand={made:0}
 recognize(w,{a:b,action:'探索'},[0,0,0,0])
 assert(!history(w,'授徒').length)
 b.hand.made++
 recognize(w,{a:b,action:'再制'},[0,0,0,0])
 assert.equal(history(w,'授徒')[0].detail.serial,11)
})
test('old worlds fork without losing inventory, civic entries can be replayed from SQLite',async t=>{
 const g=new Game(':memory:',()=>{})
 t.after(()=>g.worker.terminate())
 await g.init();g.cfg.key=''
 await g.command({op:'new',mode:'craft',seed:755})
 const id=g.id
 await g.tick()
 const original=structuredClone(g.w.people)
 await g.command({op:'communityBranch'})
 assert(g.w.civic&&g.paused&&g.id!==id)
 assert.deepEqual(g.w.people,original)
 await g.command({op:'open',id})
 assert(!g.w.civic&&g.w.craftDemo)
 await g.command({op:'new',mode:'frontier',seed:750,livingHistory:false})
 for(let i=0;i<74;i++)await g.tick()
 const entries=await g.db('civic',{major:true})
 const trade=entries.find(e=>e.detail.kind==='贸易')
 const events=await g.db('civic',{mission:trade.detail.mission})
 assert.equal(events.at(-1).detail.kind,'提议')
 const then=await g.db('replay',{fid:trade.fid})
 assert.equal(then.t,64)
 assert(then.society.parties.some(p=>p.cargo.stock===3))
})
