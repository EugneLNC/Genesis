import {cast} from './powers.mjs'
import {damageRoad} from './works.mjs'
import {chargeRule,grantPulse,rivalPulse} from './wishes.mjs'
import {exposure} from './weather.mjs'
import {MAX_LIVE,requireSpace} from './capacity.mjs'
import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-wasmfile-release-sync'
import {season,valid,dist,tile,X,Y,xy,hash} from './web/land.js'
import {cropsAndPens,footprint,plot,farmName} from './farm.mjs'
const Q=await newQuickJSWASMModuleFromVariant(variant)
// Instantiate the evaluator with a fixed, trusted program. Loading cold WASM
// pages can take most of a Windows time slice. It is not part of a citizen's
// instruction budget. Every subsequent evaluation still gets a fresh realm.
Q.evalCode('JSON.stringify(Array.from({length:32},(_,i)=>({ready:i<32})))')
export function run(code,input){
 if(typeof code!=='string'||code.length>14000||!code.trim())throw Error('程序为空或超过 14000 字符')
 const script=`"use strict";(()=>{const send=JSON.stringify;globalThis.Date=globalThis.performance=undefined;Math.random=undefined;
 const f=(${code}\n);const result=send(f(${JSON.stringify(input)}));if(!result||result.length>16000)throw Error("输出过长");return result})()`
 // A descheduled simulation worker did no work. Charge it for actual
 // thread time when available, with independent interrupt and wall limits.
 // Creating a fresh realm and paying the initial OS scheduling delay
 // must not disable a valid resident for life. When preempted before
 // the first interrupt check, allow one fresh, fully limited evaluation.
 // Never retry code that loops, raises an error or exhausts a resource.
 for(let attempt=0;;attempt++){
 const start=performance.now()
 const cpu=process.threadCpuUsage?.()
 let polls=0,starved=false
 const shouldInterrupt=()=>{
  if(++polls>128)return true
  const elapsed=performance.now()-start
  if(elapsed<48)return false
  if(!cpu)return true
  const c=process.threadCpuUsage(cpu)
  if(c.user+c.system>=48000)return true
  if(elapsed<240)return false
  starved=polls===1
  return true
 }
 try{return JSON.parse(Q.evalCode(script,{memoryLimitBytes:8*1024**2,maxStackSizeBytes:256*1024,shouldInterrupt}))}
 catch(e){
  if(!attempt&&starved&&e.message==='interrupted')continue
  throw Error('隔离执行失败 · '+String(e.message||e).slice(0,130))
 }
 }
}
const actions=['默认','觅食','饮水','避寒','采木','采石','入仓','取粮','进食','探索','前往','邀请','等待','交接','取消','探路','避战']
export function policyAction(out){
 if(out?.state!==undefined&&(!out.state||typeof out.state!=='object'||Array.isArray(out.state)||Buffer.byteLength(JSON.stringify(out.state))>1024))throw Error('策略记忆格式无效或超过 1024 字节')
 const value=typeof out==='string'?out:out?.action
 const action=typeof value==='string'?value.trim():null
 if(!actions.includes(action))throw Error('策略行动无效 · '+String(action??'未返回行动').slice(0,32))
 if(out?.target!=null&&!valid(out.target))throw Error('策略目标须为见闻中的位置编号')
 if(out?.peer!=null&&(!Number.isSafeInteger(out.peer)||out.peer<1))throw Error('请用附近同伴的编号')
 if(out?.quantity!=null&&(!Number.isInteger(out.quantity)||out.quantity<1||out.quantity>12))throw Error('交接数量须为 1 至 12 份')
 return action
}
export function matches(scope,a){
 if(scope.kind==='ids')return scope.ids.includes(a.id)
 if(scope.kind==='species')return scope.species===a.kind
 return within(scope,a.p)
}
export function within(s,p){return valid(p)&&(s.kind==='all'||s.kind==='zone'&&dist(p,s.p)<=s.r)}
export function checkScope(s){
 if(!s||!['all','zone','ids','species'].includes(s.kind))throw Error('请检查范围')
 if(s.kind==='zone'&&(!valid(s.p)||!Number.isInteger(s.r)||s.r<0||s.r>128))throw Error('请检查画笔中心和半径')
 if(s.kind==='ids'&&(!Array.isArray(s.ids)||!s.ids.every(Number.isInteger)||!s.ids.length))throw Error('未选定成员')
 if(s.kind==='species'&&!['human','sprout','deer','wolf'].includes(s.species))throw Error('请选择物种')
}
export function log(w,msg,id=0,type='world',p=null){
 const a=id?(w.people[id-1]?.id===id?w.people[id-1]:w.people.find(v=>v.id===id)):null
 const e={seq:w.eventNo=(w.eventNo||0)+1,t:w.t,msg,id,type,p,life:a?.life,tribe:a?.tribe}
 if(w.epoch){
  if(a)e.nation=w.civic?.groups[a.tribe]?.nation||0
  e.source=w.intervention||(['impact','law','rule','firework'].includes(type)?'power':
   type==='share'?'heard':type==='observation'?'seen':type==='practice'?'tried':'world')
 }
 w.events.push(e);w.pending?.push(e);if(w.events.length>250)w.events.shift()
 return e
}
const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
function keys(o,allowed){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw Error('无法识别的规则字段')
}
export function validate(out){
 keys(out,['meteor','regen','cold','thirst','hunger','ageless','immortal','revive','place','spawn','pulse','custom','state','behavior','destroy','notice'])
 if(out.meteor!==undefined){
  keys(out.meteor,['p','radius'])
  if(!valid(out.meteor.p)||!Number.isInteger(out.meteor.radius)||!range(out.meteor.radius,0,128))throw Error('条件陨石的落点或半径无效')
 }
 if(out.behavior!==undefined){
  if(!Array.isArray(out.behavior)||out.behavior.length>MAX_LIVE)throw Error('个体行动需要按编号返回')
  for(const v of out.behavior){
   keys(v,['id','action'])
   if(!Number.isInteger(v.id)||!['觅食','饮水','避寒','采木','采石','入仓','探索','休息','默认'].includes(v.action))throw Error('个体行为名称或编号有误')
  }
 }
 if(out.destroy!==undefined&&(!Array.isArray(out.destroy)||out.destroy.length>512||!out.destroy.every(valid)))throw Error('破坏范围无效')
 if(out.notice!==undefined&&(typeof out.notice!=='string'||out.notice.length>140))throw Error('事件文字无效')
 if('state' in out&&JSON.stringify(out.state).length>4096)throw Error('单条世界规则的私有记录超过 4096 字符')
 for(const k of ['regen','ageless','immortal'])if(k in out&&typeof out[k]!=='boolean')throw Error(k+' 需要布尔值')
 for(const k of ['cold','thirst','hunger'])if(k in out&&!range(out[k],0,10))throw Error(k+' 超出 0～10')
 if(out.revive!==undefined){
  const v=out.revive;keys(v,['times','p','hp','cost','memory'])
  if(!Number.isInteger(v.times)||!range(v.times,1,1000)||!Number.isInteger(v.cost)||!range(v.cost,0,12)||!range(v.hp,1,100)||!(valid(v.p)||v.p==='here')||!['all','skills','none'].includes(v.memory))throw Error('复活规则缺少次数、体力、记忆、地点或代价')
 }
 for(const k of ['place','spawn','pulse']){
  if(k in out&&(!Array.isArray(out[k])||out[k].length>128))throw Error(k+' 数量超限')
  for(const v of out[k]||[]){
   if(k==='pulse'){
    keys(v,['id','health','food','water'])
    if(!Number.isInteger(v.id)||['health','food','water'].some(n=>!range(v[n]??0,-30,30)))throw Error('个体效果越界')
   }else{
    keys(v,['p','kind'])
    if(!valid(v.p)||!(k==='spawn'&&/^sp_\d+$/.test(v.kind))&&!(k==='spawn'?['human','sprout','wolf','deer']:['lake','grass','bean','rock','tree','fire','custom','shard','pit','store','home','clear',...cropsAndPens]).includes(v.kind))throw Error('请检查实体类型或坐标')
   }
  }
 }
 if(out.custom!==undefined){
  keys(out.custom,['name','color','pixels','food','water','warm'])
  const v=out.custom
  if(typeof v.name!=='string'||!v.name||v.name.length>16||!/^#[a-f0-9]{6}$/i.test(v.color)||!Array.isArray(v.pixels)||v.pixels.length!==8||!v.pixels.every(row=>typeof row==='string'&&/^[.123]{8}$/.test(row))||!['food','water','warm'].every(k=>range(v[k]??0,0,100)))throw Error('自定义实体需要名称、颜色与 8×8 像素图')
 }
 return out
}
function runWorldRule(w,r,init,a){
 const center=r.scope.p??w.focus
 const ctx={species:w.species||{},t:w.t,season:season(w.t),elapsed:w.t-r.start,init,seed:w.seed,state:r.state??{},p:center,x:X(center),y:Y(center),radius:r.scope.r??40,
  people:a.map(({id,p,kind,hp,food,water,age,bag,wood,stone,trait,parents,act})=>({id,p,kind,hp,food,water,age,bag,wood,stone,trait:w.river&&w.river.play!=='sandbox'?undefined:trait,parents,act}))}
 ctx.buildings=Object.entries(w.build).filter(([p])=>within(r.scope,+p)).map(([p,b])=>({p:+p,kind:b.kind,stock:b.stock||0}))
 return run(r.code,ctx)
}
export function evaluate(w,r,init){
 const a=w.people.filter(a=>!a.dead&&matches(r.scope,a))
 const out=validate(rivalPulse(w,r,a)??runWorldRule(w,r,init,a))
 if(out.meteor){
  const {p,radius}=out.meteor
  if(!within(r.scope,p)||r.scope.kind==='zone'&&dist(p,r.scope.p)+Math.floor(Math.SQRT2*radius)>r.scope.r)throw Error('条件陨石超出选区，可切换到整个世界')
 }
 if(out.destroy?.some(p=>!within(r.scope,p)))throw Error('破坏目标越出范围')
 if(r.protect&&out.pulse?.some(v=>v.health<0))throw Error('违反保护生命的指令')
 const reserved=new Set()
 for(const {p,kind} of [...out.place||[],...out.spawn||[]]){
  if(cropsAndPens.includes(kind)){
   for(const q of footprint(w,p,kind==='beans'?'bean':kind)){
    if(!within(r.scope,q)||reserved.has(q)||out.place.some(v=>v.p===q&&v.p!==p)||out.destroy?.includes(q))throw Error('农田或圈舍超出选区，或与其他操作重叠')
    reserved.add(q)
   }
  }
  if(!within(r.scope,p))throw Error('新实体落在选区外，请扩大范围或修正代码')
  if(kind==='lake'&&w.people.some(a=>!a.dead&&a.p===p))throw Error('湖面不能困住活体，请先移开')
  if(w.build[p]&&!out.destroy?.includes(p))throw Error('请在同一次操作里明确拆除原建筑')
  if(kind==='custom'&&!out.custom&&!w.custom[r.id])throw Error('缺少实体像素图')
 }
 if(out.spawn?.length)requireSpace(w,out.spawn.length)
 if(out.spawn?.some(o=>tile(w,o.p)<3||tile(w,o.p)===7||out.place?.some(v=>v.p===o.p&&v.kind==='lake')))throw Error('请把生物放在陆地')
 if(out.pulse?.some(o=>!a.some(x=>x.id===o.id)))throw Error('个体效果越出选定范围')
 if(out.behavior?.some(o=>!a.some(x=>x.id===o.id)))throw Error('个体行为越出选定范围')
 if(out.revive?.p!==undefined&&valid(out.revive.p)&&(tile(w,out.revive.p)<3||tile(w,out.revive.p)===7))throw Error('复活地点不可通行')
 return out
}
export function refresh(w,r,init,add){
 if(r.off||r.end&&w.t>=r.end){r.effects={};return}
 let out=evaluate(w,r,init)
 if(w.river&&!chargeRule(w,r,out,init)){r.effects={};r.orders={};return}
 const {meteor,destroy=[],notice,place=[],spawn=[],custom,pulse=[],state,behavior=[],...effects}=out
 r.orders=Object.fromEntries(behavior.map(v=>[v.id,v.action]))
 if(state!==undefined)r.state=state
 if(custom)w.custom[r.id]=custom
 for(const p of new Set(destroy)){
  if(w.river)damageRoad(w,p,'世界规则改变了地表')
  const b=w.build[p]
  if(b)log(w,(b.kind==='store'?'粮仓和其中的 '+(b.stock||0)+' 份粮食':b.kind==='home'?'木屋':b.kind==='yard'?'围栏':b.kind==='work'?'工地':farmName(b))+'被毁。',0,'ruin',p)
  delete w.build[p];delete w.used[p];w.items[p]=''
 }
 if(notice)log(w,notice,0,'observation',r.scope.p??w.focus)
 for(const {p,kind} of place){
  delete w.used[p]
  if(cropsAndPens.includes(kind))plot(w,p,kind==='beans'?'bean':kind)
  else if(kind==='store'||kind==='home'){w.build[p]={kind,stock:0,by:0};w.items[p]=''}
  else if(['pit','shard','clear'].includes(kind)){w.tiles[p]=kind==='clear'?4:6;w.items[p]=kind==='shard'?'shard':''}
  else if(kind==='lake'||kind==='grass'){w.tiles[p]=kind==='lake'?2:4;w.items[p]=''}
  else w.items[p]=kind==='custom'?r.id:kind
 }
 for(const {kind,p} of spawn){
  const a=add(w,kind,p)
  if(a&&r.divinity){a.divinity=r.divinity;a.origin=r.origin}
 }
 const prior=!init&&r.divinity&&pulse.length?new Map():null
 for(const change of pulse){
  let a=w.people[change.id-1]
  if(a?.id!==change.id)a=w.people.find(v=>v.id===change.id)
  if(prior&&!prior.has(a.id))prior.set(a.id,{food:a.food,water:a.water,hp:a.hp})
  for(const k of ['health','food','water']){
   const key=k==='health'?'hp':k
   if(key==='hp'&&change.health<0)a.cause=r.name
   a[key]=Math.max(0,Math.min(100,a[key]+(change[k]||0)))
  }
 }
 if(prior)grantPulse(w,r,prior)
 if(meteor)cast(w,{op:'meteor',...meteor,protect:r.protect})
 r.effects=effects;r.touched=Number(!!meteor)+destroy.length+place.length+spawn.length+pulse.length+behavior.length
 if(r.touched||Object.keys(effects).length)r.last=w.t
 if(place.length||spawn.length)log(w,r.name+' · '+place.length+' 处地表变化，新增 '+spawn.length+' 个生物',0,'rule',place[0]?.p??spawn[0]?.p)
}
export function effect(w,a){
 if(!w.rules.length&&!w.powers?.length)return {}
 let e={}
 for(const r of w.rules)if(!r.off&&(!r.end||w.t<r.end)&&matches(r.scope,a)){
  Object.assign(e,r.effects)
  if(r.orders?.[a.id])e.action=r.orders[a.id]
  if(r.effects.revive)e.reviveId=r.id
 }
 return exposure(w,a,e)
}
