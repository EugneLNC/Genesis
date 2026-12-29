// An action program picks a destination. It does not erase a traveller's
// knowledge of their own road. Compare only two *known* alternatives and
// never look in the actual store, berry patch or another traveller's mind.
import {dist} from './web/land.js'

const bits=['near','observed','detour','hungry','hearsay','blocked','worn']
const labels=['原来的粮源近','亲眼看到有粮','新路线要绕远','已经饿了','新消息是听来的','新路刚被堵过','原消息过时了']
const masks=Array.from({length:127},(_,i)=>i+1).sort((x,y)=>weight(x)-weight(y)||x-y)
function weight(n){let k=0;while(n){k++;n&=n-1}return k}
function words(rule,names,no,join){
 return names.flatMap((k,i)=>(rule.mask>>i)&1?[((rule.value>>i)&1?'':no)+k]:[]).join(join)
}
export function learnJunction(rows){
 const rules=[],used=new Set()
 for(let i=rows.length-1;i>=0;i--){
  const x=rows[i],v=x.flags
  if(used.has(v))continue
  used.add(v)
  // A single missed meal is a reason to try a different plan, not
  // evidence that the untried one would have succeeded.
  if(x.ate)continue
  const opposing=rows.filter(y=>y.ate?y.took===x.took:y.took!==x.took)
  const focus=(x.took?116:67)&v
  const mask=masks.find(m=>(!focus||m&focus)&&(!opposing.length?(m&31)===31:opposing.every(y=>(y.flags&m)!==(v&m))))
  if(mask==null)continue
  const r={mask,value:v&mask,pick:!x.took,at:x.t}
  r.when=words(r,labels,'并非','、')
  rules.push(r)
  if(rules.length===3)break
 }
 const code='x=>'+rules.map(r=>words(r,bits.map(k=>'x.'+k),'!','&&')+'?'+r.pick+':').join('')+'null'
 return {code,rules}
}
export function resolveJunction(method,flags){
 const rule=method?.rules.find(x=>(flags&x.mask)===x.value)
 return rule?.pick
}
function observation(w,a,p){
 const m=a.memory.find(k=>k.p===p)
 const d=dist(a.p,p)
 const age=m?w.t-m.t:72
 const heard=!!(m?.how||m?.source)
 const seen=!!(m&&!heard&&age===0)
 const blocked=a.failedSupply?.p===p&&a.failedSupply.until>w.t
 const estimate=d+Math.min(10,Math.floor(age/6))+(heard?3:0)+(blocked?24:0)
 return {d,seen,heard,age,blocked:!!blocked,estimate}
}

export function considerMeal(w,a,urgent,candidate){
 const kind=candidate.action
 if(!['取粮','觅食','探索'].includes(kind))return
 const p=candidate.target
 const meal=kind!=='探索'
 const another=meal&&p!==urgent.target
 if(!another&&meal){
  if(urgent.action===kind)return {...urgent,policyChoice:true,decision:candidate.decision}
  return urgent
 }
 const old=observation(w,a,urgent.target)
 const next=meal?observation(w,a,p):{d:8,estimate:14}
 const flags=+(old.d<=4)|+old.seen<<1|+(next.d>old.d+1)<<2|+(a.food<22)<<3|
  +!!next.heard<<4|+!!next.blocked<<5|+(old.age>=18)<<6
 const j=a.policy.junction??={trials:[],v:0,agreed:0,kept:0,applied:0}
 const personal=resolveJunction(j.method,flags)
 const exploring=a.trait==='探索'&&a.food>=22
 const confident=a.policy.from&&a.beliefs?.find(x=>x.version===a.method)?.confidence>=70
 let took=personal??(next.estimate<old.estimate+Number(!!(exploring||confident)))
 // Just reached the food or found the alternative impassable. Movement
 // to a known blocked square does not count as a new experiment.
 const onWay=w.river?.schema>=48&&a.resupply?.dest===urgent.target&&a.resupply.path?.length&&!a.resupply.stuck&&!old.blocked
 const keep=!!(onWay&&meal&&!next.seen&&next.d>=old.d&&personal==null)
 const stop=keep||next.blocked||old.d===0&&old.seen
 if(stop)took=false
 const pick=took?p:urgent.target
 const reason=keep?'已经在路上，新消息也没更近':stop?'眼前有饭可吃或新路刚走不通':personal!=null?'上次没吃到，这回换个走法':
  next.heard&&!took?'新去处只是听说的':next.d>old.d+1&&!took?'改道要多走一截':
  took?'新去处更近或消息更新':'还是去原先知道的粮源'
 const plan=took?kind:urgent.action
 j[took?'agreed':'kept']++
 if(personal!=null&&!stop)j.applied++
 j.last={at:w.t,from:urgent.action,to:kind,plan,d:old.d,alt:meal?next.d:null,took,reason,flags,v:j.v}
 if(!w.fixedRoutines&&!j.pending&&!stop&&meal){
  const d=took?next.d:old.d
  j.pending={p:pick,t:w.t,flags,took,d,until:w.t+Math.min(12,d+3),food:a.food}
 }
 if(!took)return {...urgent,reason}
 if(!meal)return
 return {a,e:urgent.e,target:p,action:kind,emergency:true,reason,policyChoice:true,decision:candidate.decision}
}

export function recordJunction(w,z,food){
 const a=z.a,j=a.policy?.junction,s=j?.pending
 if(!s||a.policy.off||w.fixedRoutines)return
 const ate=a.food>food+8
 if(!ate&&(a.lastTransit?.t===w.t&&a.lastTransit.result==='排队'||a.act==='等待领粮许可')){
  j.queued=(j.queued||0)+1
  delete j.pending
  return
 }
 // Count the observed result only. Don't blame a path when reassigned.
 if(!ate&&s.p!==z.target){j.reassigned=(j.reassigned||0)+1;delete j.pending;return}
 if(!ate&&s.until>w.t&&a.failedSupply?.p!==s.p&&s.p!==a.p)return
 const fact={...s,ate,end:w.t,hours:w.t-s.t+1}
 delete j.pending
 j.trials.push(fact)
 if(j.trials.length>8)j.trials.shift()
 const next=learnJunction(j.trials)
 if(next.code===(j.method?.code||'x=>null'))return
 j.previous=j.method?.code
 j.method={...next,t:w.t}
 j.v++
}
