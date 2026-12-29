// Experimental decision clauses. Fixed, unreviewed and reflexive modes use
// the same move, sight, queues, hunger, prey, active and passive food rules.
// No branch knows unseen terrain, food or anyone else's plans.
import {eligible,look} from './field-seed-frontier82.mjs'
import {dist,valid} from '../core/web/land.js'
const features=['blind','known','narrow','lower','rough']
const forms=features.slice(0,3).map(x=>[x]).concat(features.slice(0,3).flatMap((x,i)=>features.slice(i+1).map(y=>[x,y])))
const hold=(q,x,n=12)=>{q.push(x);if(q.length>n)q.shift()}
const matches=(c,x)=>c.every(k=>x[k])
const same=(a,b)=>features.every(k=>a[k]===b[k])
export const code=rows=>'x => '+(rows.map(r=>'('+r.map(k=>'!!x.'+k).join(' && ')+')').join(' || ')||'false')
const fresh=life=>({life,v:0,clauses:[],edits:[],wrong:[],right:[],veto:[],actions:[],path:[]})
const initial=a=>!a.policy&&!a.guide&&!a.duty&&!a.project&&!a.supplyTrip&&!a.load&&!a.exchange&&!a.construction&&!a.boatJob
const ready=(w,z)=>w.river?.schema>=79&&!w.fixedRoutines&&!w.script&&initial(z.a)&&!z.e?.action&&!z.policyChoice&&!z.guided&&!z.sleeping&&!z.foe
const failedMove=(s,x)=>s.veto.some(v=>same(v.x,x))
function change(s,t,why,x,clauses,by=[]){
 const old=code(s.clauses),next=code(clauses)
 if(next===old)return
 s.clauses=clauses
 const r={t,v:++s.v,why,x,old,next,by}
 hold(s.edits,r,8)
}
function lesson(s,t,x,positive,at,options){
 const q={x,t,at}
 hold(positive?s.right:s.wrong,q)
 if(positive){
  if(options.review)change(s,t,'刚才的路上其实看得到吃的',x,s.clauses.filter(c=>!matches(c,x)))
  return
 }
 if(s.clauses.some(c=>matches(c,x)))return
 const bound=options.bound||2
 for(const c of forms){
  if(!matches(c,x)||options.blind&&c[0]!=='blind')continue
  const conflict=[...s.right,...s.veto].some(k=>matches(c,k.x))
  if(conflict)continue
  const support=s.wrong.filter(r=>matches(c,r.x))
  const distinct=new Set(support.map(r=>r.at))
  if(support.length<bound||distinct.size<bound)continue
  const next=[c,...s.clauses.filter(row=>!c.every(k=>row.includes(k)))].slice(0,4)
  change(s,t,'照原路探了几次，都没看见吃的',x,next,support.map(u=>u.t))
  return
 }
}
function revise(s,t,r,why,options){
 if(options.review&&r.swapped){
  hold(s.veto,{t,x:r.old.x})
  change(s,t,why,r.old.x,s.clauses.filter(c=>!matches(c,r.old.x)))
 }
}
function close(s,t,r,why,options){
 r.why=why;r.end=t
 if(why==='没看见食物')revise(s,t,r,'新方向也没找到吃的',options)
 delete s.pending
}
const foods=['觅食','取粮','收割','拾蛋','拾穗','挤奶']
function lead(w,z){
 const {a,target:p}=z
 if(!valid(p)||dist(a.p,p)>(a.sight||4))return false
 if(!foods.includes(z.action)&&z.angling==null)return false
 return a.memory.some(m=>!m.source&&m.t===w.t&&p===m.p&&(m.k==='bean'||m.k==='water'&&z.angling!=null||
  m.k==='house'&&m.stock>0||m.k==='farm'&&w.build[p]?.stock>0))
}
export function trial(options){
 let states
 const state=a=>{const s=states.get(a.id);return s?.life===a.life?s:null}
 function start(){states=new Map()}
 function check(w,z){
  const a=z.a,s=state(a),r=s?.pending
  if(!r)return
  if(a.life!==s.life||w.t!==r.t+1||a.p!==r.to||!ready(w,z)||a.food>r.food||a.bag){
   close(s,w.t,r,'中断',options)
   return
  }
  const heard=lead(w,z)
  if(!heard&&!eligible(w,z)){close(s,w.t,r,'另有安排',options);return}
  if(heard){
   r.saw=w.t;r.goal=z.target
   s.trip={r,until:w.t+2*(a.sight||4),goal:z.target}
  }
  if(heard)s.path.length=0
  else hold(s.path,{at:r.at,to:r.to,t:r.t},18)
  if(!r.swapped)lesson(s,w.t,r.old.x,heard,r.at,options)
  close(s,w.t,r,heard?'看见补给':'没看见食物',options)
 }
 function stopTest(s,t,why){
  const r=s.wait
  r.end=t;r.why=why
  delete s.wait
 }
 function follow(w,s,z){
  const r=s.wait
  if(!r)return
  const a=z.a,t=w.t
  if(!ready(w,z)||a.life!==s.life||a.food>r.food||t>r.until+1)
   return stopTest(s,t,'中断')
  if(a.bag&&!(r.packAt===t-1&&r.packSize===a.bag&&z.action==='进食'))
   return stopTest(s,t,'得到别的口粮')
  if(t>r.until){
   revise(s,t,r,'绕路后仍没吃上饭',options)
   return stopTest(s,t,'期限内没有实得')
  }
  // Record a link only when the meal target was first observed outside
  // the previous view and inside the new one. Never credit a later gift.
  if(t===r.t+1&&lead(w,z)&&dist(z.target,r.at)>r.beforeSight&&dist(z.target,r.to)<=a.sight){
   r.goal=z.target;r.saw=t
  }
 }
 function slot(w,plans){
  for(const z of plans){
   const a=z.a,s=state(a)
   if(!s)continue
   follow(w,s,z)
   check(w,z)
   if(s.path.length&&!eligible(w,z))s.path.length=0
   const trip=s.trip
   if(!trip)continue
   if(!ready(w,z)||a.bag||a.food>trip.r.food){delete s.trip;continue}
   if(w.t>trip.until||z.target!==trip.goal){
    if(options.verify&&eligible(w,z)){
     trip.r.why='看见补给却仍未吃到'
     revise(s,w.t,trip.r,'看见补给却仍未吃到',options)
    }
    delete s.trip
   }
  }
 }
 function foot(w,z,first){
  const {a}=z
  if(a.restUntil>=w.t||!eligible(w,z)||!ready(w,z))return
  const s=state(a)||fresh(a.life)
  states.set(a.id,s)
  const q=look(w,{a,target:first},s)
  if(!q.old||s.wait)return
  const t=w.t
  const now=options.fixed?true:s.clauses.some(c=>matches(c,q.x))&&!failedMove(s,q.x)
  const sameRoad=s.path.some(k=>k.at===q.p&&k.to===first&&w.t-k.t<=18)
  const seenHere=s.path.some(k=>k.at===first&&w.t-k.t<=18)
  const pass=q.better&&now&&(!options.justFlat||q.x.blind)&&(!options.late||a.food<22)&&
   (!options.returned||seenHere)&&(!options.road||sameRoad)&&
   (!options.onlyGain||q.top.fresh>=(q.top.r*2+1)/2)&&(!options.full||q.top.fresh>=q.top.r*2+1)
  const to=pass?q.top.p:first
  const r={at:q.p,to,t,v:s.v,food:a.food,old:{p:first,x:q.x,gain:q.old.fresh},newGain:q.top?.fresh,swapped:!!pass}
  s.attempt=r
  if(pass){
   r.rule=options.fixed?'x => true':code(s.clauses)
   r.beforeSight=a.sight
   r.seenHere=seenHere;r.sameRoad=sameRoad
   s.first??=r
   s.actions.push(r)
   return to
  }
 }
 function observed(w,z,food,bag){
  const {a}=z,s=state(a)
  if(!s)return
  if(s.wait){
   const u=s.wait
   if(food>u.food)return stopTest(s,w.t,'途中因他事补给')
   if(a.food>food){
    if(u.goal!=null&&(z.forageAt===u.goal||z.storeAt===u.goal||
        z.target===u.goal&&z.angling!=null&&a.act==='捕到鱼'||
        u.packAt===w.t-1&&u.packSize===bag&&a.bag===bag-1&&z.action==='进食')){
     u.ate=w.t;u.gain=a.food-food
     return stopTest(s,w.t,'新视野亲自取得')
    }
    return stopTest(s,w.t,'别处进食')
   }
   if(a.bag>bag&&z.target===u.goal&&u.goal!=null&&foods.includes(z.action)&&bag===0){
    u.packed=u.packAt=w.t;u.packSize=a.bag
   }
   return
  }
  const r=s.attempt
  if(r&&r.t===w.t){
   delete s.attempt
   if(food!==r.food||a.food>food||a.bag||a.p!==r.to){r.why='未执行';r.end=w.t;return}
   r.done=true
   if(r.swapped&&options.clock){
    s.wait=r
    // A nearby target can be as far as one whole field of view away.
    // On difficult land a step can require a second hour to recover.
    r.until=w.t+2*a.sight
   }else s.pending=r
  }
  const trip=s.trip
  if(!trip)return
  if(food>trip.r.food||bag){delete s.trip;return}
  if(a.food>food){
   if(z.storeAt===trip.goal||z.forageAt===trip.goal||z.angling!=null&&a.act==='捕到鱼'){
    trip.r.ate=w.t
    trip.r.gain=a.food-food
   }
   delete s.trip
  }else if(a.bag>bag){trip.r.packed=w.t;delete s.trip}
 }
 function settled(w,z){
  const s=state(z.a),r=s?.pending
  if(r&&r.t===w.t&&(r.food!==z.a.food||z.a.bag))close(s,w.t,r,'另有补给或消耗',options)
 }
 const data=()=>states
 return {start,slot,foot,observed,settled,data}
}
