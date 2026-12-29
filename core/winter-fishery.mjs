// Winter fishing. Water remains locked until a physical
// cut is complete. A planner gets a visible bank and the resident's own
// dated memories, never a query into a hidden school of fish.
import {dist,hash,season,tile} from './web/land.js'
import {visibleBanks,approachBank} from './estuary-bank.mjs'
import {force} from './craft.mjs'
import {clearSlot} from './roster.mjs'
import {relation} from './social.mjs'
import {recordCut,spareTool,reviewCut,recordSupper,renewJudgment,viewJudgment} from './winter-judgment.mjs'

const option=w=>w.offline&&w.river?.winterTrial
const available=w=>w.river?.schema>=76&&!w.fixedRoutines&&season(w.t)==='冬'&&option(w)!=='held'
// Parallel controls exist only in offline observation worlds.
const adaptive=w=>w.river?.schema>=79&&option(w)!=='straight'&&!(w.offline&&w.river.winterPause==='off')
const fields=['edge','stone','long','deep']
const styles=['平击','刻槽','垫木撬']
const ring=(xs,row,n=6)=>{xs.push(row);if(xs.length>n)xs.shift()}
const mind=a=>a.hand?.iceHunt?.life===a.life?a.hand.iceHunt:null
const notes=a=>mind(a)||(a.hand.iceHunt={life:a.life,first:null,strokes:0,opened:0,tried:0,supper:0,v:0,
 plans:[],outcomes:{},edits:[],done:[],fail:[],shared:0})
const counters=w=>w.river.winterFood??={cuts:{},examples:[],touched:0,hours:0,walk:0,withdrawn:0,
 opened:0,damage:0,strikes:0,worn:0,broken:0,braces:0,attempts:0,got:0,barren:0,learned:0,
 switched:0,inspired:0,different:0,demonstrations:0,heard:0,repeated:0,taught:0,masters:0}
const stamp=(w,a,what,extra={})=>({t:w.t,id:a.id,name:a.name,life:a.life,p:a.p,what,...extra})
const book=(w,a,row)=>{
 const s=notes(a)
 ring(s.done,row,8)
 ring(counters(w).examples,row,24)
 if(row.serial){
  if(adaptive(w))recordCut(a,row)
  s.wounds=(s.wounds||0)+row.hit
  if(row.left===1)s.broken=(s.broken||0)+1
  if(row.style===2)s.wood=(s.wood||0)+1
  if(!s.firstStrike)s.firstStrike=row
  const old=s.firstEdit
  if(row.v&&old&&row.t>old.t&&!row.borrowed){
   if(!s.reuse&&row.style!==old.tried)s.reuse=row
   if(!s.transfer&&row.style!==0&&row.target!==old.target)s.transfer=row
  }
 }
 if(row.won&&row.ownCut){
  if(adaptive(w))recordSupper(a,row)
  if(!s.firstFish)s.firstFish=row
  if(s.transfer&&row.target===s.transfer.target&&row.t>s.transfer.t&&!s.transferMeal)s.transferMeal=row
 }
}
function surface(w,p){
 const h=w.river.winterFood?.cuts?.[p]
 return h&&h.until>=w.t?h:null
}
const face=(w,p)=>tile(w,p)<3&&w.river.ice[p]==null
const nearWater=(w,a,p)=>a.memory.some(m=>m.k==='water'&&m.t===w.t&&!m.source&&m.p===p&&dist(a.p,p)<=(a.sight||4))
const equipped=(w,a)=>{
 const u=a.tool
 return u&&u.left>0&&u.maker===a.id&&u.life===a.life&&w.crafts?.patterns?.[u.id-1]
}
const color=x=>fields.reduce((n,f,i)=>n|(x[f]?1<<i:0),0)
function profile(w,a,p,d){
 return {edge:!!d.wedge,stone:!!d.stone,long:!!d.long,deep:tile(w,p)<2,brace:a.wood>0}
}
export const pickIce=(plans,x)=>{
 const i=color(x),rule=plans.find(r=>(i&r.mask)===r.when)
 return !rule?0:x.brace?rule.full:rule.light
}
const codeCase=r=>{
 const test=fields.flatMap((f,i)=>r.mask&1<<i?[(r.when&1<<i?'':'!')+'x.'+f]:[]).join(' && ')||'true'
 return '('+test+') ? '+(r.full===r.light?r.full:'(x.brace ? '+r.full+' : '+r.light+')')+' : '
}
export const iceProgram=plans=>'x => '+plans.map(codeCase).join('')+'0'
function improvise(w,a,s,row){
 if(option(w)==='straight')return
 const {input:x,style:i,hit,chips}=row,k=color(x)
 const group=s.outcomes[k]??={}
 const action=group[i]??={n:0,gain:0,injury:0}
 action.n++;action.gain+=chips;action.injury+=hit
 // Compare actual chips removed, one spent log and an injured hand on
 // the same scale as a missed hour. Untried actions get a neutral prior.
 const value=i=>{
  const m=group[i]
  return (1.35+(m?.gain||0)-(m?.injury||0)/3)/(1+(m?.n||0))-(i===2?.28:0)
 }
 const order=[0,1,2].sort((a,b)=>value(b)-value(a)||a-b)
 const desired={full:order[0],light:order.find(i=>i!==2)}
 const leaf={when:k,...desired}
 group.best=leaf
 const matches=q=>q.light===leaf.light&&q.full===leaf.full
 const old=s.plans
 if([false,true].every(brace=>pickIce(old,{...x,brace})===(brace?desired.full:desired.light)))return
 // Find the shortest additional condition preserving previous, conflicting
 // evidence. The stamp of the water cell never enters this program.
 for(const mask of [1,2,4,8,3,5,9,6,10,12,7,11,13,14,15]){
  const when=k&mask
  if(Object.values(s.outcomes).some(q=>q.best&&(q.best.when&mask)===when&&!matches(q.best)))continue
  s.plans=[{mask,when,...desired},...old.filter(r=>r.when!==when||r.mask!==mask)].slice(0,16)
  const change=stamp(w,a,'改法',{v:++s.v,old:iceProgram(old),code:iceProgram(s.plans),before:old,after:s.plans,
   input:x,tried:i,hit,chips,target:row.target,tool:row.tool,serial:row.serial,score:[0,1,2].map(i=>+value(i).toFixed(2))})
  counters(w).learned++
  ring(s.edits,change,4)
  if(!s.firstEdit)s.firstEdit=change
  break
 }
}
const danger=(w,a,z)=>a.hand?.job||a.footmarks?.trip||a.seedTrip||a.suggestion||a.study?.check||z.commitment||z.emergency||
 a.wayfinding?.trip||z.routeNote&&(z.routeNote.how!=='照旧'||z.routeNote.locked)||z.sawMark!=null||
 a.refuge?.life===a.life&&a.refuge.attempts?.at(-1)&&a.refuge.attempts.at(-1).end==null
export function winterPlan(w,a,z,probe,method){
 if(!available(w)||probe||z.action!=='探索'||a.food>=36||a.water<36||a.hp<=20||danger(w,a,z))return z
 const f=a.fishing?.life===a.life?a.fishing:null,h=a.hand
 if(!f?.landed||!h?.made||!h.used||!Object.keys(h.practice||{}).length)return z
 const memory=f.places?.filter(m=>m.wins&&!m.teacher&&m.left>0&&w.t-m.t<=288)
 if(!memory?.length)return z
 const s=mind(a),tool=equipped(w,a)
 let best,score=Infinity,find
 for(const m of a.memory){
  if(m.k!=='water'||m.source||m.t!==w.t||dist(a.p,m.p)>(a.sight||4)||!face(w,m.p))continue
  const old=memory.find(q=>q.p===m.p)
  if(!old)continue
  if(s?.fail.some(q=>q.p===m.p&&w.t<q.until))continue
  const cut=surface(w,m.p)
  if(!cut?.open&&!tool)continue
  find??=visibleBanks(w,a)
  const bank=find(m.p)
  if(!bank||bank.cost+2>=a.food/1.1+a.hp/4)continue
  const cost=bank.cost-(cut?.open?3:cut?1:0)
  if(cost<score){best={p:m.p,bank,old,cut};score=cost}
 }
 if(!best)return z
 const {p,bank,old,cut}=best
 const ice={at:a.p,p,seen:old.t,left:old.left,from:old.p}
 const move=(kind,action,reason,i=0)=>({a,e:z.e,angling:i,target:p,shore:bank.first,action,reason,emergency:true,iceFishing:{...ice,kind}})
 if(adaptive(w)&&spareTool(a,w.t,p,cut?.open))return z
 if(bank.first!=null)return move('walk','走向冰湾','我在这里捕过鱼。河面冻了，去岸上看看。')
 if(cut?.open){
  // A hole is visible. A hidden shoal's presence and stock are checked
  // only by the ordinary cast. No extra cast is awarded for making a hole.
  const depth=f.last?.p===p?f.last.kind:Number(tile(w,p)<2)
  return move('cast','冰上试捕','冰面开了一个口，不知道下面还有没有鱼。',method(w,a,depth,true))
 }
 if(!s?.first&&!s?.clue)return move('touch','试探冰面','水面封住了，能不能像打石头一样凿个口？')
 const x=profile(w,a,p,tool),own=pickIce(s?.plans||[],x)
 const imitate=s?.clue&&!s.strokes&&s.clue.edge===x.edge&&s.clue.stone===x.stone&&(!s.clue.style||s.clue.style!==2||x.brace)
 const style=imitate?s.clue.style:own
 Object.assign(ice,{style,input:x,borrowed:imitate?s.clue.by:0,v:s?.v||0})
 return move('strike',styles[style]+'凿冰',imitate?'想起身边人用过的手法，自己拿工具试一试。':s?.v?'按自己试过的效果，换个发力的办法。':'试试用平常打料的工具凿开冰面。')
}

// The hole is a local, temporary change to a real water cell. It never
// creates a fish, thaws a magical ice road, or alters a food parcel.
function swing(w,z){
 const {a,iceFishing:k}=z,p=k.p,d=equipped(w,a),u=a.tool
 const s=notes(a),b=counters(w),i=k.style
 if(!d||i===2&&a.wood<1||u.left<=0||surface(w,p)?.open){b.withdrawn++;a.act='收起工具';return}
 if(i===2){a.wood--;b.braces++}
 if(k.borrowed){b.inspired++;s.shared++}
 if(k.v>0&&i!==0)b.different++
 const r=b.cuts[p]=surface(w,p)||{p,crack:0,open:false}
 // Ice thickness, slipping and chipping are resolved only on a real
 // strike. These values and their deterministic rolls never enter inputs.
 const thick=3+Math.floor(hash(w.seed+21131,p,Math.floor(w.t/672))*3)+Number(tile(w,p)<2)
 const slip=hash(w.seed+21137,p,w.t)<[.13,.06,.05][i]
 const hard=hash(w.seed+21149,p,w.t)<(tile(w,p)<2?.6:.35)
 const hit=slip?2+Math.floor(hash(w.seed+21151,p,w.t)*5):0
 const leverage=force(d,i===1?'tree':'rock',w.noToolEffect)+(i===2?1:0)
 const chips=slip?0:Math.min(thick-r.crack,Math.max(0,leverage-Number(hard)))
 const old=s.lastStyle
 if(old!=null&&old!==i)b.switched++
 s.lastStyle=i
 const left=u.left
 u.wear++;u.left--;b.worn++;s.strokes++;b.strikes++
 if(u.left===0){a.hand.blunt++;clearSlot(a,'tool');b.broken++}
 b.damage+=hit
 a.hp-=hit
 a.food=Math.max(0,a.food-.5)
 // Credit a demonstration across several blows only while this same
 // pupil, in this life, continues the same gesture on the same cut.
 const clue=r.demonstration
 if(k.borrowed&&chips)r.demonstration={by:k.borrowed,id:a.id,life:a.life,style:i}
 else if(clue&&(clue.id!==a.id||clue.life!==a.life||clue.style!==i))delete r.demonstration
 r.crack+=chips
 r.until=w.t+4
 const opened=r.open=r.crack>=thick
 if(opened){
  s.opened++;b.opened++
  r.until=w.t+6;r.by=a.id;r.life=a.life;r.teacher=r.demonstration?.by
  z.demonstrated={by:a.id,life:a.life,edge:k.input.edge,stone:k.input.stone,style:i,t:w.t}
  b.demonstrations++
  a.act='凿开冰面'
 }else a.act=hit?'失手伤手':chips?'冰面开裂':'未能凿动'
 const row=stamp(w,a,a.act,{target:p,left,serial:u.serial,tool:d.name,style:i,input:k.input,hit,chips,opened,borrowed:k.borrowed,v:k.v})
 book(w,a,row)
 improvise(w,a,s,row)
}
export function finishWinter(w,z,cast){
 const {a,iceFishing:k}=z,p=k.p
 if(!available(w)||a.dead||a.bag||a.kind!=='human'||a.age<90||!a.hand||!nearWater(w,a,p)||!face(w,p))return
 const s=notes(a),b=counters(w)
 b.hours++
 // Short-lived partial cuts may be continued by a second worker. Keep
 // only currently useful cells in the shared physical layer.
 if(!b.cleaned||w.t-b.cleaned>=12){
  for(const [key,r] of Object.entries(b.cuts))if(r.until<w.t)delete b.cuts[key]
  b.cleaned=w.t
 }
 if(k.kind==='walk'){
  approachBank(w,a,z);b.walk++
  book(w,a,stamp(w,a,'往冰湾走',{target:p,at:k.at,seen:k.seen,left:k.left}))
  return
 }
 if(dist(a.p,p)!==1)return
 if(k.kind==='touch'){
  if(!s.first)s.first={t:w.t,p,seen:k.seen}
  b.touched++
  book(w,a,stamp(w,a,'摸到冰面',{target:p,seen:k.seen,left:k.left}))
  return
 }
 if(k.kind==='strike')return swing(w,z)
 const r=surface(w,p)
 if(k.kind!=='cast'||!r?.open){a.act='冰面封住了';b.withdrawn++;return}
 const before=a.food
 cast()
 const last=a.fishing?.last
 const tied=last?.t===w.t&&last.p===p
 if(!tied){
  if(a.act==='鱼群散了'){
   b.barren++
   ring(s.fail,{p,until:w.t+168})
  }
  book(w,a,stamp(w,a,a.act,{target:p,ownCut:r.by===a.id}))
  return
 }
 b.attempts++;s.tried++
 const won=!!(last.ok&&a.food>before&&a.act==='捕到鱼'&&!a.bag)
 const personal=r.by===a.id&&r.life===a.life
 if(won){
  b.got++;s.supper++
  if(personal&&!s.confirmed){
   b.masters++
   s.confirmed={t:w.t,life:a.life}
  }else if(personal)b.repeated++
  // Only a cut actually opened with the observed technique and a meal
  // from that same opening validate a demonstration.
  if(personal&&r.teacher&&!s.taught){s.taught=r.teacher;b.taught++}
 }
 book(w,a,stamp(w,a,a.act,{target:p,method:last.method,won,ownCut:personal,from:r.by,foodBefore:before,foodAfter:a.food}))
}
// A pupil must be present and willingly observe. Exactly the gesture and
// teacher are retained, not coordinates, catches, inventory or a map.
export function teachWinter(w,plans){
 if(!available(w))return
 if(adaptive(w)){
  const revise=!(w.offline&&w.river.winterPause==='learn')
  for(const {a} of plans)if(a.hand?.iceHunt?.judgment?.pending)reviewCut(a,w.t,revise)
 }
 if(['straight','local'].includes(option(w)))return
 const demos=plans.filter(z=>z.demonstrated)
 if(!demos.length)return
 for(const z of plans){
  const a=z.a
  if(a.dead||a.kind!=='human'||a.age<48||!a.hand||z.foe||z.guided||z.sleeping||a.duty||a.guide||mind(a)?.strokes)continue
  const d=demos.find(x=>x.a!==a&&x.a.hp>0&&dist(a.p,x.a.p)<=1&&dist(a.p,x.iceFishing.p)<=2)
  if(!d)continue
  const r=relation(a,d.a)
  if(r.hate>=32||r.trust<(a.trait==='谨慎'?48:32))continue
  const s=notes(a)
  if(s.clue&&s.clue.by===d.a.id&&w.t-s.clue.t<24)continue
  s.clue={...d.demonstrated}
  counters(w).heard++
 }
}

export function reviveWinter(a,memory){
 const s=a.hand?.iceHunt
 if(!s)return
 if(memory==='all'){
  s.life=a.life
  if(s.judgment)renewJudgment(s.judgment,s,memory)
  return
 }
 delete a.hand.iceHunt
 if(memory!=='skills'||!s.strokes&&!s.learnt)return
 const k=notes(a)
 k.v=s.v
 k.learnt=true
 if(s.judgment)renewJudgment(s.judgment,k,memory)
 k.plans=s.plans.map(({mask,when,full,light})=>({mask,when,full,light}))
}
export function viewWinterSkill(a){
 const s=mind(a)
 if(!s)return
 const {v,learnt,first,firstStrike,firstEdit,reuse,transfer,transferMeal,firstFish,confirmed,clue,taught,
  strokes,opened,tried,supper,broken=0,wounds=0,wood=0}=s
 return structuredClone({v,learnt,first,firstStrike,firstEdit,reuse,transfer,transferMeal,firstFish,confirmed,clue,taught,
  strokes,opened,tried,supper,broken,wounds,wood,code:iceProgram(s.plans),recent:s.done.at(-1),
  ...(s.judgment?.v?{judgment:viewJudgment(a)}:{})})
}
// Counts are public, private intentions and demonstrations are not. A
// forgotten method is never reconstituted from these historical counters.
export function winterSummary(w,places){
 if(!(w.river?.schema>=76)||w.fixedRoutines)return
 const b=w.river.winterFood
 if(!b)return {tried:false}
 const {touched,hours,walk,opened,damage,strikes,worn,broken,braces,attempts,got,barren,
  learned,switched,inspired,different,demonstrations,heard,repeated,taught,masters}=b
 let living=0,watchers=0,experimenting=0
 for(const a of w.people){
  const s=!a.dead&&mind(a)
  if(!s)continue
  if(s.confirmed)living++
  else if(s.strokes||s.learnt)experimenting++
  else if(s.clue)watchers++
 }
 if(season(w.t)==='冬')for(const pool of places){
  const r=surface(w,pool.p)
  if(r?.open&&face(w,pool.p))pool.ventUntil=r.until
 }
 return {tried:true,touched,hours,walk,opened,damage,strikes,worn,broken,braces,attempts,got,barren,
  learned,switched,inspired,different,demonstrations,heard,repeated,taught,masters,
  living,watchers,experimenting,lost:!!masters&&!living&&!watchers&&!experimenting}
}
