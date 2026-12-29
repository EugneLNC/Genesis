import {test} from 'node:test'
import assert from 'node:assert/strict'
import {considerMeal} from '../core/junction.mjs'
import {considerTurn,noteScout} from '../core/scouting.mjs'
import {seen,decidePlan} from '../core/knowledge.mjs'
import {openWorld} from '../core/rivers.mjs'
import {dist} from '../core/web/land.js'

const w=()=>({river:{schema:48},t:130})
function setup(){
 const a={p:100,food:31,policy:{},kind:'human',life:1,bag:0,
  memory:[{k:'house',p:104,t:100,stock:21},{k:'bean',p:106,t:128}],
  resupply:{dest:104,path:[101,102,103,104],stuck:0}}
 const urgent={a,e:{},target:104,action:'取粮',emergency:true}
 const plan={action:'觅食',target:106}
 return {a,urgent,plan}
}
test('阿月的粮仓已经在路上。远处的新传言不足以让她回头，眼前真有食物可以',()=>{
 const {a,urgent,plan}=setup()
 const t=w()
 t.river.schema=47
 assert.equal(considerMeal(t,a,urgent,plan).target,106)
 t.river.schema=48
 const answer=considerMeal(t,a,urgent,plan)
 assert.equal(answer.target,104)
 assert.match(answer.reason,/路上/)
 a.memory[1].p=101;plan.target=101;a.memory[1].t=130
 assert.equal(considerMeal(t,a,urgent,plan).target,101)
})
test('脚印只记下已经走过的地方，失败的移动、上辈子和过时的观察都不算',()=>{
 const {a}=setup()
 const t=w()
 const ctx={sites:[],nearby:[99,101].map(p=>({p,exits:3,unseen:6,march:1}))}
 assert.equal(considerTurn(t,a,ctx,101),undefined)
 noteScout(t,a,a.p)
 assert.equal(a.policy.bearing.probes,0)
 noteScout(t,a,99)
 assert.equal(a.policy.bearing.probes,1)
 assert.match(considerTurn(t,a,ctx,99).declined,/先前/)
 a.life=2
 assert.equal(considerTurn(t,a,ctx,99),undefined)
 a.life=1;t.t+=25
 assert.equal(considerTurn(t,a,ctx,99),undefined)
 ctx.nearby[0].unseen=1
 assert.match(considerTurn(t,a,ctx,99).declined,/绕过/)
 ctx.nearby[1].exits=0
 assert.equal(considerTurn(t,a,ctx,99),undefined)
})
test('预测新视野只用脚印，改变看不见的地图并不会改变它或泄漏粮食位置',()=>{
 const g=openWorld({seed:791,play:'league',landscape:'banks',offline:true},48)
 const a=g.people[0]
 a.food=30;a.bag=0;a.memory=[]
 const q=seen(g,a,[]).nearby
 const p=q[0].p
 a.policy={code:'x=>({action:"探路",target:'+p+'})',bearing:{probes:0,doubts:0,steps:[{p,t:g.t,life:a.life}]}}
 const old=seen(g,a,[])
 assert.equal(old.nearby[0].unseen,0)
 const pick=()=>decidePlan(g,a,[],{},{})
 assert.ok(pick().declined)
 for(let i=0;i<65536;i++)if(dist(i,a.p)>(a.sight||4))g.items[i]='bean'
 assert.deepEqual(seen(g,a,[]),old)
 assert.ok(pick().declined)
 a.food=60
 assert.equal(pick().target,p)
})
