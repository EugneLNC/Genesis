import test from 'node:test'
import assert from 'node:assert/strict'
import {trial,code} from './field-seed-frontier-brain82.mjs'
import {eligible} from './field-seed-frontier82.mjs'
import {run} from '../core/rules.mjs'

// Separate encounters on open ground. East leads into trees. Only the
// adjacent cells may be queried, never the land or food over the horizon.
function setup(options={}){
 const a={id:12,life:1,kind:'human',p:30075,hp:100,food:25,water:90,bag:0,sight:5,memory:[]}
 const w={t:1,river:{schema:79,roads:{},soil:{}},build:{},tiles:{}}
 const s=trial({review:true,...options})
 s.start()
 const actor=()=>s.data().get(a.id)
 function step({equal=false,success=false,help=false,stuck=false,lead=0}={}){
  a.memory=[];a.p+=13
  const p=a.p,east=p+1,north=p-256
  const ground={[east]:5,[north]:4,[p-1]:equal?4:5,[p+256]:5}
  w.river.soil=ground
  w.tiles=new Proxy({},{get(o,k){assert.ok(Object.hasOwn(ground,k),'sight prediction probed an unknown tile');return 4}})
  const pre={a,action:'探索',target:east,e:{}}
  s.slot(w,[pre])
  const chosen=s.foot(w,pre,east)
  if(!stuck)a.p=chosen??east
  s.observed(w,pre,a.food,0)
  w.t++
  if(help)a.food+=44
  const z={a,action:'探索',target:a.p+1,e:{}}
  if(success||lead){
   z.action='觅食';z.target=a.p-lead*256
   a.memory=[{t:w.t,p:z.target,k:'bean',source:0}]
  }
  s.slot(w,[z])
  if(success){
   const before=a.food
   a.food+=50;z.forageAt=a.p
   s.observed(w,z,before,0)
  }
  w.t+=23;a.food=25
  return {chosen,north,east}
 }
 return {step,a,w,s,actor}
}
test('两处空跑后才提出转向，另一路也落空便撤回',()=>{
 const {step,actor}=setup()
 assert.equal(step().chosen,undefined)
 assert.equal(step().chosen,undefined)
 const s=actor()
 assert.equal(s.v,1)
 const p=step()
 assert.equal(p.chosen,p.north)
 assert.equal(s.v,2)
 assert.equal(code(s.clauses),'x => false')
 const ex=[{blind:true},{blind:false}]
 assert.deepEqual(run('xs=>xs.map('+s.edits[0].next+')',ex),[true,false])
 assert.equal(step().chosen,undefined)
 assert.equal(step().chosen,undefined)
})
test('同一线索曾有相反结果时保留原选择，左右同分不替人猜',()=>{
 const {step,actor}=setup()
 step();step()
 assert.equal(step({equal:true,success:true}).chosen,undefined)
 assert.equal(actor().v,2)
 assert.equal(step().chosen,undefined)
 assert.equal(step().chosen,undefined)
})
test('下一步亲眼看到且自己结算才算吃到，外援不能记作本次发现',()=>{
 for(const help of [false,true]){
  const {step,actor}=setup()
  step();step()
  const p=step(help?{help}:{success:true})
  assert.equal(p.chosen,p.north)
  const action=actor().actions[0]
  if(help){assert.equal(action.ate,undefined);assert.equal(action.saw,undefined)}
  else {assert.equal(action.ate,action.t+1);assert.equal(action.gain,50)}
 }
})
test('失败移动、强制休息、已有线索与当前策略都不能冒认',()=>{
 const {step,a,w,s,actor}=setup()
 step({stuck:true});step()
 assert.equal(actor().v,0)
 const z={a,action:'探索',target:a.p+1,e:{}}
 a.restUntil=w.t
 assert.equal(s.foot(w,z,z.target),undefined)
 a.restUntil=0
 for(const key of ['guide','duty','policy','project','load']){
  a[key]={}
  assert.equal(eligible(w,z),false)
  delete a[key]
 }
 a.memory=[{k:'bean',p:a.p-1,t:w.t,source:0}]
 assert.equal(eligible(w,z),false)
 a.life++
 assert.equal(step().chosen,undefined)
 assert.equal(actor().wrong.length,1)
})
test('换向后按时复盘，同一顿饭要有视野和领取目标两重凭据',()=>{
 for(const sight of ['new','old','gift','late','empty']){
  const {step,w,a,s,actor}=setup({clock:true})
  step();step()
  const ptr=step({lead:sight==='new'||sight==='gift'?5:sight==='old'?4:0})
  assert.equal(ptr.chosen,ptr.north)
  const r=actor().actions[0]
  assert.equal(r.ate,undefined)
  assert.equal(r.why,undefined)
  // The next walk starts one tile north of the bank where the turn
  // was made. A target five tiles further north was not in the old view.
  const dest=ptr.north-256*(sight==='old'?4:5)
  for(w.t=r.t+2;w.t<=r.until+1;w.t++){
   if(sight==='empty'){
    s.slot(w,[{a,action:'探索',target:a.p-256,e:{}}])
    continue
   }
   const plan={a,action:'觅食',target:dest,e:{}}
   a.memory=[{t:w.t,p:dest,k:'bean'}]
   s.slot(w,[plan])
   const food=a.food
   a.p-=256
   if(a.p===dest){
    if(sight!=='gift')plan.forageAt=dest
    a.food+=sight==='gift'?44:50
   }
   s.observed(w,plan,food,0)
   if(a.p===dest)break
  }
  if(sight==='empty'){
   assert.equal(r.end,r.until+1)
   assert.equal(actor().v,2)
  }else if(sight==='new'){
   assert.equal(r.ate,r.t+6)
   assert.equal(r.gain,50)
   assert.equal(r.goal,dest)
  }else{
   assert.equal(r.ate,undefined,'old targets, gifts and later discoveries are not credited')
  }
 }
})
