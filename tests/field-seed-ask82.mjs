// Private per-life ledger and a short verbal answer, solely for offline
// counterfactuals. Only the speaker reads its own meal locations.
import {terrain,walkCost} from '../core/atlas.mjs'
import {dist,X,Y,valid} from '../core/web/land.js'
import {relation} from '../core/social.mjs'
import {eligible} from './field-seed-frontier82.mjs'
import {repeatedClaim,watchedPeer,noteWitness,publicFacts,chooseTalk,reconsider,runway} from './field-seed-standing82.mjs'
import {replyFacts,adoption,closeAdvice,adviceProgram} from './field-seed-counsel82.mjs'
const term=t=>Math.floor(t/168)
const clipped=(xs,row,n=12)=>{xs.push(row);if(xs.length>n)xs.shift()}
const kinds={'采食':'bean','田牧':'farm','捕捞':'water','领粮':'house'}
const occupied=a=>a.dead||a.kind!=='human'||a.hp<=0||a.policy||a.guide||a.duty||a.supplyTrip||a.project||a.exchange||a.load||a.boatJob||a.construction
const engaged=a=>a.relief?.trip||a.footmarks?.trip||a.wayfinding?.trip||
 (a.refuge?.life===a.life&&a.refuge.attempts?.length&&a.refuge.attempts.at(-1).end==null)
export function local(w,z){
 const a=z.a
 return w.river.schema===79&&!w.fixedRoutines&&!w.script&&!occupied(a)&&!engaged(a)&&eligible(w,z)&&
  !a.idea&&!a.reviewing&&!a.suggestion&&!z.commitment&&!z.cooperate&&!z.routeNote&&!z.sawMark&&!z.returning&&z.angling==null
}
const blank=a=>({id:a.id,life:a.life,personal:[],dry:[],missed:[],rules:[],edits:[],asked:[],actions:[],v:0,helpful:[],rejected:[],audit:{}})
const track=(s,k)=>{s.audit[k]=(s.audit[k]||0)+1}
function mark(s,row,t){
 clipped(s.personal,{...row,ate:t})
}
// Source category is tied to actual collection. Carrying a ration from one
// place does not make the next campsite another source.
function credit(w,z,s,food,bag){
 const a=z.a,u=s.pack
 if(u&&u.t===w.t-1&&u.count===bag&&z.action==='进食'&&a.food>food&&a.bag===bag-1)mark(s,u,w.t)
 delete s.pack
 let kind,p,left
 if(z.storeAt!=null){
  kind='领粮';p=z.storeAt
  left=!!a.receipts?.some(m=>m.p===p&&m.t===w.t&&m.n>0)
 }else if(z.forageAt!=null){kind='采食';p=z.forageAt}
 else if(z.angling!=null&&a.act==='捕到鱼'){
  kind='捕捞';p=z.target
  const note=a.fishing?.life===a.life&&a.fishing.places?.find(m=>m.p===p&&m.t===w.t&&!m.teacher)
  if(note)left=note.left>0
 }
 else if(z.farmJob&&['挤奶','收割','拾蛋','拾穗'].includes(z.action)&&a.p===z.target){
  kind='田牧';p=z.target
  left=!!w.build[p]?.stock
 }
 if(!kind||!valid(p))return
 const at=a.p,t=w.t
 const row={at,p,kind,t,left,land:terrain(w,at)}
 if(a.food>food)mark(s,row,t)
 else if(!bag&&a.bag>0)s.pack={...row,count:a.bag}
}
export function bearing(p,q){
 const dx=X(q)-X(p),dy=Y(q)-Y(p)
 if(Math.abs(dx)===Math.abs(dy))return 0
 return Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*256
}
// The speaker only vouches for a meal earned at this very source. A
// disappearing berry is not a promise that there are still berries there.
function placement(b,a,s,t,offer,point,spoken=false,course=false){
 if(!s?.personal.length||occupied(b)||b.life!==s.life||b.id!==s.id||a.dead||a===b||dist(b.p,a.p)>2)return
 for(let j=s.personal.length-1;j>=0;j--){
  const r=s.personal[j]
  if(term(r.t)!==term(t))break
  if(t<=r.ate||r.left===false&&(r.kind!=='捕捞'||offer))continue
  if(offer&&r.left!==true)continue
  if(r.kind==='领粮'&&b.memory.some(m=>m.p===r.p&&!m.source&&m.k==='house'&&m.t>r.t&&!m.stock))continue
  if(offer&&s.personal.some(m=>m.t>r.t&&m.left===false&&m.p===r.p))continue
  if(offer&&r.kind==='捕捞'&&b.fishing?.dry?.p===r.p&&b.fishing.dry.t>r.t)continue
  // In the strict version even the presence of a call must not reveal the
  // direction or distance. Never pick a different receipt to suit the walker.
  if(course&&(!bearing(b.p,r.at)||dist(b.p,r.at)<=(b.sight||4)))continue
  if(spoken)return {r}
  const toward=point?bearing(a.p,r.p):bearing(b.p,r.at)
  if(!toward||(!point&&dist(b.p,r.at)<=dist(b.p,a.p)))continue
  if(point&&dist(a.p,r.p)<=(b.sight||4))continue
  return {r,toward}
 }
}
export function callOut(b,a,s,t,options={}){
 if(relation(b,a).hate>=40)return
 const place=placement(b,a,s,t,true,options.point,options.spoken,options.course)
 // "I got some myself." No location, direction, age or quantity.
 if(options.latest&&place&&s.personal.at(-1)!==place.r)return
 if(place)return {kind:place.r.kind,...(options.press&&repeatedClaim(s,place.r,t)?{again:true}:null)}
}
export function answer(b,a,s,t,options={}){
 const place=placement(b,a,s,t,options.offer,options.point,options.spoken,options.course)
 if(!place)return
 const view=relation(b,a)
 if(view.hate>=40||view.trust<30||!view.family&&b.trait==='储备'&&b.food<36)return
 const {r}=place
 const toward=options.spoken?bearing(a.p,r.p):place.toward
 if(!toward)return
 if(options.point)return {by:b.id,life:b.life,t,when:r.t,kind:r.kind,land:r.land,toward,
  ...(options.spoken?{local:dist(a.p,r.p)<=(b.sight||4)}:null),
  ...(options.course?{visits:s.personal.filter(u=>u.p===r.p&&u.kind===r.kind&&u.ate<t&&term(u.t)===term(t)).length}:null),
  distant:dist(a.p,r.p)>2*(b.sight||4)}
 // Identify a short, contiguous part of the speaker's own recent return
 // walk. A missing bend is never inferred from a hidden tile.
 const route=[]
 if(options.trail){
  let last=b.p
  for(const p of b.trail||[]){
   if(route.length===2||dist(last,p)!==1||dist(p,r.at)>=dist(last,r.at))break
   route.push(p-last);last=p
  }
 }
 // No coordinates, fish stocks, remaining food, or exact distance.
 return {by:b.id,life:b.life,t,when:r.t,kind:r.kind,land:r.land,toward,...(route.length?{route}:null)}
}
export function audience(a,b,s){
 if(occupied(b)||a===b||dist(a.p,b.p)>2)return
 const q=relation(a,b)
 if(q.hate>=40||q.trust<(a.trait==='谨慎'?44:30)||a.study?.bad?.includes(b.id))return
 const prior=a.assistance?.life===a.life&&a.assistance.events?.some(r=>r.other===b.id&&r.otherLife===b.life&&r.result==='获赠')
 const heard=s.helpful.some(r=>r.by===b.id&&r.life===b.life)
 const kin=q.family||a.partner===b.id
 const x={familiar:!!(prior||heard),kin:!!kin,trusted:q.trust>=54,neighbor:dist(a.p,b.p)===1,
  ally:!!(a.tribe&&b.tribe===a.tribe),stranger:!q.last}
 return {by:b.id,life:b.life,x,priority:[Number(x.familiar),Number(x.kin),q.trust,q.friend,Number(x.neighbor)],trust:q.trust}
}
function order(a,b){
 for(let j=0;j<a.priority.length;j++)if(a.priority[j]!==b.priority[j])return b.priority[j]-a.priority[j]
 return 0
}
const choices=['familiar','kin','trusted','ally','neighbor']
const test=(r,x)=>r.every(key=>x[key])
export function invitation(rules){
 return 'x => '+(rules.map(r=>'('+r.map(k=>'!!x.'+k).join(' && ')+')').join(' || ')||'false')
}
function rewrite(s,t,next,why,x){
 const before=invitation(s.rules),after=invitation(next)
 if(before===after)return
 s.rules=next
 s.edits.push({t,v:++s.v,before,after,x,why})
}
function learn(s,t,q,immediate=false){
 const x=q.x
 clipped(s.missed,{t,x})
 if(s.rules.some(c=>test(c,x)))return
 const values=choices.filter(k=>x[k])
 for(const c of [...values.map(k=>[k]),...values.flatMap((k,i)=>values.slice(i+1).map(j=>[k,j]))]){
  if(s.rejected.some(r=>test(c,r.x)))continue
  rewrite(s,t,[c,...s.rules].slice(0,4),immediate?
   '刚才自己没找到，现在有人说曾经吃到过，试着问一问':
   '刚才有人能问，却只顾自己找，还是没找到',x)
  return
 }
}
function close(s,h,t,why,options){
 h.why=why;h.end=t
 if(why==='顺路亲自取得')clipped(s.helpful,h,6)
 if(options.press==='own')reconsider(s,h,t)
 if(options.afterReply)closeAdvice(s,h,t,options.review)
 else if(options.review&&h.done&&why==='仍未吃到'){
  clipped(s.rejected,h,6)
  rewrite(s,t,s.rules.filter(c=>!test(c,h.x)),'照着线索走，仍没吃到东西',h.x)
 }
 delete s.heard
}

const kindOf=z=>z.angling!=null?'捕捞':z.action==='取粮'?'领粮':z.action==='觅食'?'采食':
 ['收割','挤奶','拾蛋','拾穗'].includes(z.action)?'田牧':null
function freshLead(w,z,h){
 const a=z.a,{target:p}=z
 if(h.saw||!h.message||!valid(p)||dist(a.p,p)>(a.sight||4)||bearing(h.at,p)!==h.message.toward)return
 const kind=kindOf(z)
 if(!kind||kind!==h.message.kind)return
 const visible=a.memory.find(m=>m.p===p&&m.t===w.t&&!m.source&&m.k===kinds[kind])
 if(!visible||kind!=='捕捞'&&terrain(w,p)!==h.message.land)return
 if(kind==='领粮'&&!(visible.stock>0)||kind==='田牧'&&!(w.build[p]?.stock>0))return
 h.saw=w.t;h.found=p
 h.until=Math.max(h.until,w.t+2*dist(p,a.p))
}

// Pay for as much evidence against searching alone as against a direction.
// A terrain rest preserves the walk but cannot count as a fresh step.
function recordSearch(s,f,t){
 let u=s.search
 if(!u||u.t!==f.t-1||u.last!==f.from){
  u=s.search={begin:f.t,last:f.from,reach:f.reach,steps:0,visited:[f.from]}
 }
 u.t=f.t
 if(f.p!==u.last){
  if(u.visited.includes(f.p))u.returned=true
  clipped(u.visited,f.p,u.reach+1)
  u.steps++
  u.last=f.p
 }
 if(u.ready)return true
 if(u.returned||u.steps>=u.reach){
  u.ready=t
  track(s,u.returned?'loop':'span')
  return true
 }
 return false
}
// "Nearby" is a rough estimate, not a map pin. It may be wrong. Read
// only memories acquired directly by this listener in the current view.
function nearbyWitness(a,h,t){
 return a.memory.some(m=>m.t===t&&!m.source&&m.k===kinds[h.message.kind]&&
  dist(h.at,m.p)<=(a.sight||4)&&bearing(h.at,m.p)===h.message.toward&&
  (m.k!=='house'||m.stock>0))
}

// The estimate limits searching for a place. Once the listener chooses an
// actual site, let the site's own work order decide how long it takes.
// Never label a still-active cast as a failure at the start of the hour.
function followThrough(w,z,s,h,options){
 const a=z.a,t=w.t
 h.before=a.food;h.bag=a.bag
 if(a.bag&&!s.pack)return close(s,h,t,'带了别的口粮',options)
 if(h.saw){
  const home=s.pack?.p===h.found&&s.pack.t===t-1&&z.action==='进食'
  const working=z.target===h.found&&kindOf(z)===h.message.kind
  const rest=(z.sleeping||z.breather)&&!z.cooperate&&!z.guided
  if(working||home||rest)return
  if(options.continueSite&&local(w,z)&&t<=h.until&&valid(h.found)&&dist(a.p,h.found)<=(h.reach||a.sight||4)){
   h.verifyStep={at:a.p,t}
   return
  }
  return close(s,h,t,'看见后另作打算',options)
 }
 if(h.hold||h.unverified)return close(s,h,t,h.hold?'听完暂不采纳':'近处未亲见',options)
 if(t>h.until){
  if(options.cost||!h.walk)return close(s,h,t,'未照此改道',options)
  if(h.stopped)return close(s,h,t,'中途受阻',options)
  if(options.spoken&&h.steps<h.reach)return close(s,h,t,'未走完一段',options)
  if(options.spoken&&kindOf(z))return close(s,h,t,'已转向别的机会',options)
  return close(s,h,t,'仍未吃到',options)
 }
 if(!options.cost)freshLead(w,z,h)
}
export function askLesson(options){
 let minds,nearby,answers
 const current=a=>{
  const s=minds.get(a.id)
  if(!s||s.life===a.life)return s
  const next=blank(a)
  minds.set(a.id,next)
  return next
 }
 const journal=a=>{
  let s=current(a)
  if(!s)minds.set(a.id,s=blank(a))
  return s
 }
 function start(){minds=new Map();nearby=new Map();answers=new WeakMap()}
 function considered(w,a,c,others){
  if(!others.length||a.bag||a.food>=36||occupied(a))return
  // Reuse the nearby list from this hour. Examine it only if exploration
  // survives the other needs, duties, work orders and personal policies.
  nearby.set(a.id,{t:w.t,life:a.life,list:others})
 }
 function check(w,z,s){
  const t=w.t,a=z.a,f=s.empty
  delete s.empty
  if(f?.t===t-1&&f.p===a.p&&f.food>=a.food&&local(w,z)&&
     (!options.patient||recordSearch(s,f,t))){
   clipped(s.dry,t)
   if(f.skipped&&!options.template)learn(s,t,f.skipped)
  }
  const h=s.heard
  if(!h)return
  if(occupied(a)||z.foe||z.e?.action||z.policyChoice||z.guided||a.food>h.food||term(t)!==term(h.t))
   return close(s,h,t,'中止',options)
  if(!h.message)return close(s,h,t,'没有答复',options)
  if(options.finish)return followThrough(w,z,s,h,options)
  if(t>h.until){
   if(options.cost||!h.walk)return close(s,h,t,'未照此改道',options)
   return close(s,h,t,'仍未吃到',options)
  }
  if(a.bag&&!s.pack)return close(s,h,t,'带了别的口粮',options)
  if(!options.cost)freshLead(w,z,h)
 }
 function slot(w,plans){
  for(const z of plans){
   const a=z.a
   if(a.kind!=='human')continue
   const known=current(a),t=w.t
   if(!known?.heard&&!known?.empty&&(a.bag||a.food>=36||z.action!=='探索'))continue
   if(known?.heard||known?.empty)check(w,z,known)
   if(known?.heard||!local(w,z))continue
   if(a.restUntil>=t){
    if(options.patient&&known?.search?.t===t-1)
     known.scouting={t,at:a.p,food:a.food,rest:true,reach:a.sight||4}
    continue
   }
   const s=known||journal(a)
   const n=nearby.get(a.id)
   let best,speaker,tie
   if(n&&n.t===t&&n.life===a.life)for(const b of n.list){
    if(b===a||b.kind!=='human'||b.dead||dist(a.p,b.p)>2)continue
    if(s.asked.some(x=>term(x.t)===term(t)&&x.by===b.id&&x.life===b.life))continue
    const q=audience(a,b,s)
    if(!q)continue
    track(s,'trustedContact')
    if(options.offer){
     const offer=callOut(b,a,current(b),t,options)
     if(!offer)continue
     q.offer=offer.kind
     track(s,'offer')
     if(options.press){
      const x=q.offered=publicFacts(s,q,offer,t,options.social)
      if(x.again)track(s,'again')
      if(x.watched)track(s,'watched')
      if(x.close)track(s,'close')
      if(!chooseTalk(s,x,t,options.press)){
       if(options.press==='own'&&chooseTalk(s,x,t,'first'))track(s,'suspended')
       continue
      }
      if(options.caution){
       const estimate=runway(a,s,t)
       if(estimate?.unsafe){
        track(s,'couldNotWait')
        clipped(s.cautions??=[],{t,...estimate,kind:x.kind,by:b.id},6)
        continue
       }
      }
      track(s,'admitted')
      if(x.tried&&options.press==='own')track(s,'reused')
     }
    }
    const rank=best?order(q,best):-1
    if(rank<0){best=q;speaker=b;tie=false}
    else if(!rank)tie=true
   }
   const q=best
   if(q&&!tie){
    const dry=s.dry.at(-1)===t
    if(options.personal&&dry&&!s.rules.length&&!options.template)learn(s,t,q,true)
    const ask=options.template?options.template==='always'||dry&&choices.some(k=>q.x[k]):
     options.fixed||s.rules.some(c=>test(c,q.x))
    if(ask){
     const b=speaker
     const message=answer(b,a,current(b),t,options)
     const rule=options.fixed||options.template==='always'?'x => true':options.template==='dry'?
      'x => !!x.dry && ('+choices.map(k=>'!!x.'+k).join(' || ')+')':invitation(s.rules)
     const h=s.heard={...q,t,at:a.p,food:a.food,before:a.food,bag:a.bag,until:t+2*(a.sight||4),rule,
      old:{p:z.target},to:a.p,dry,version:s.v}
     if(options.patient&&dry){
      const u=s.search
      h.whyAsk={from:u.begin,steps:u.steps,reach:u.reach,returned:!!u.returned}
     }
     if(options.spoken)answers.set(h,message)
     else h.message=message
     s.actions.push(h);s.first??=h
     if(options.point)h.reach=a.sight||4
     if(!options.spoken)clipped(s.asked,{t,by:b.id,life:b.life})
     // Speaking replaces a full action. No extra movement or discounted
     // metabolism is granted on a refusal or a fruitless conversation.
     z.target=a.p;z.breather=true;z.action='打听来路';z.reason='先停下来，问问身边的人上次在哪里吃到了饭'
     continue
    }
    s.missedChance={t,q}
   }
   s.scouting={t,at:a.p,food:a.food,reach:a.sight||4}
  }
  nearby.clear()
 }
 function foot(w,z,first){
  if(options.cost)return
  const a=z.a,h=current(a)?.heard
  if(!h?.message||h.hold||h.unverified||h.saw||a.restUntil>=w.t||w.t<=h.t||w.t>h.until||!local(w,z))return
  const guide=h.message.route||[h.message.toward],i=h.steps||0
  if(i>=(h.reach||guide.length)||h.stopped||!options.trail&&h.walk)return
  if(!options.follow&&!options.trail&&w.t!==h.t+1)return
  if(options.trail&&a.p!==(h.last??h.at)){h.stopped=true;return}
  const q=a.p+(h.reach?h.message.toward:guide[i])
  if(!valid(q)||dist(a.p,q)!==1||walkCost(w,q)<=0){h.stopped=true;return}
  if(options.trail){h.intended=q;h.scheduled=w.t}
  if(q===first){h.same=w.t;return}
  if(options.onlyLand&&terrain(w,q)!==h.message.land)return
  h.oldStep=first;h.to=q;h.depart=w.t
  return q
 }
 function observed(w,z,food,bag){
  const a=z.a,t=w.t
  if(a.kind!=='human')return
  const known=current(a),h=known?.heard,f=known?.scouting
  const outcome=a.food>food||a.bag>bag
  if(!h&&!f&&!known?.pack&&!outcome)return
  const s=known||journal(a)
  if(f)delete s.scouting
  if(s.pack||outcome)credit(w,z,s,food,bag)
  if(f?.t===t&&a.food===food&&food===f.food&&!a.bag&&
   (a.p!==f.at&&(!options.finish||a.act==='探索')||f.rest&&a.act==='跋涉'&&a.p===f.at))
   s.empty={t,p:a.p,from:f.at,reach:f.reach,food,skipped:s.missedChance?.t===t?s.missedChance.q:null}
  if(!h)return
  if(t===h.t){
   if(z.action!=='打听来路'||a.p!==h.at||a.act!=='打听来路'){
    if(options.spoken)delete h.message
    return close(s,h,t,'未执行',options)
   }
   h.done=true
   if(options.spoken){
    h.message=answers.get(h);answers.delete(h)
    clipped(s.asked,{t,by:h.by,life:h.life})
   }
   // Only here, after a whole action has been spent, may the listener
   // evaluate the specifics. Nothing here can affect the earlier choice.
   if(options.afterReply&&h.message&&!options.cost){
    h.facts=replyFacts(a,s,h,t,options.course)
    h.afterRule=adviceProgram(s.directionRules||[])
    h.hold=!h.facts||!adoption(s.directionRules||[],h.facts)
   }
   if(options.checkLocal&&h.message?.local&&!h.hold&&!options.cost&&!nearbyWitness(a,h,t))h.unverified=true
  }
  if(h.verifyStep?.t===t){
   const step=h.verifyStep
   delete h.verifyStep
   if(a.act==='跋涉'&&a.p===step.at)return
   if(a.act!=='探索'||dist(a.p,h.found)>=dist(step.at,h.found))
    return close(s,h,t,'看见后另作打算',options)
   clipped(h.progress??=[],{t,from:step.at,to:a.p},6)
  }
  if(h.scheduled===t&&a.p===h.intended){h.last=a.p;h.steps=(h.steps||0)+1}
  if(h.depart===t&&a.p===h.to){h.walk??=t;h.turns=(h.turns||0)+1}
  if((options.finish&&bag>h.bag)||food>(options.finish?h.before:h.food))return close(s,h,t,'另获补给',options)
  if(options.finish){
   h.after=a.food;h.afterBag=a.bag
   if(h.saw&&z.angling!=null&&z.target===h.found){
    if(a.act==='空手而归')h.misses=(h.misses||0)+1
    if(a.act?.startsWith('做'))h.tool={t,action:a.act}
   }
  }
  const last=s.personal.at(-1)
  if(a.food>food){
   if(h.walk&&h.saw&&last?.ate===t&&last.p===h.found&&last.kind===h.message.kind){
    h.ate=t;h.up=a.food-food
    return close(s,h,t,'顺路亲自取得',options)
   }
   return close(s,h,t,'别处进食',options)
  }
  if(a.bag>bag&&s.pack?.t===t)h.packed=t
 }
 function settled(w,z){
  const a=z.a
  if(a.kind!=='human')return
  if(options.press){
   const row=watchedPeer(w,a)
   if(row)noteWitness(journal(a),row)
  }
  const s=current(a),h=s?.heard
  if(options.caution&&s){
   if(!a.food&&!a.bag&&a.water>=33&&!z.foe&&a.hp>0)
    s.hazard={life:a.life,hp:a.hp,t:w.t}
   else delete s.hazard
  }
  if(options.finish&&s?.pack&&a.bag!==s.pack.count)delete s.pack
  if(h&&(options.finish?a.food>h.after||a.bag>h.afterBag:a.food>h.food))close(s,h,w.t,'外来补给',options)
 }
 return {start,considered,slot,foot,observed,settled,data:()=>minds}
}
