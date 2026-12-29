// Engine-owned pricing and provenance. A spell can propose world changes but
// cannot write to divinity, consent, politics, or the competition scorebook.
import {dist,tile,item,valid} from './web/land.js'
import {contest,aspects,debit,reward,rememberTale} from './divinity.mjs'
import {log} from './rules.mjs'
import {ice} from './ice.mjs'
const money=n=>Math.ceil(n*100-1e-6)/100
const strike=n=>4+Math.ceil(.42*(1+n)**2)
const area=v=>v.all?80:1+v.radius*v.radius*.035
const tribute=(w,s,aspect,n)=>money(n*(1-.045*(s.growth?.[aspect]||0)))
const active=(w,x)=>w.river.gods[x.divinity]?.miracles.find(y=>y.id===x.origin)
function logCharge(w,x,amount,how){
 const entry=active(w,x)
 if(!entry)return false
 if(!debit(w,w.river.gods[x.divinity],amount,'维持 · '+how,x.origin,true)){
  entry.reason='神力不足';x.off=true
  log(w,how+'的维持费用不足，停止后续干预。',0,'grace',x.p??w.focus)
  return false
 }
 entry.paid=money(entry.paid+amount)
 return true
}
function collect(w,aspect,n,what,recurring=0){
 const s=w.ritual
 if(!s)return
 n=tribute(w,s,aspect,n)
 s.items.push({what,aspect,n,recurring})
 s.total=money(s.total+n);s.upkeep=money(s.upkeep+recurring)
 s.aspect=aspect
}
export function chargePower(w,v){
 const s=w.ritual
 if(!s)return
 v.origin=s.id;v.divinity=s.by
 if(v.op==='climate'){
  const n=area(v)*(1+Math.abs(v.temp-16)/48)
  const aspect=v.temp>=0&&v.temp<=30?'丰收':v.temp<0?'守护':'灾厄'
  v.fee=tribute(w,s,aspect,.06*n)
  collect(w,aspect,2+n,v.name,v.fee)
 }else{
  v.fee=tribute(w,s,'战争',strike(v.radius))
  collect(w,'战争',strike(v.radius),v.name,v.every&&v.remaining!==1?v.fee/v.every:0)
 }
}
export function chargeOmen(w,name,r,d,text){
 const s=w.ritual
 if(!s)return
 // One payment for the observed intervention. A subsequent harvest, a drink
 // from the new pool or a journey over the ford carries no further charge.
 const n=2+r*r*.045+d.fields.length*.5+d.pasture.length*.5+d.beans*.4+
  d.deadLand*.06+d.refreshed*.24+(d.water||0)*.9+(d.kind==='ford'?d.places.length*1.2:0)
 if(d.kind==='flock'){
  s.targets.push(d.source.store)
  collect(w,'丰收',n+d.bundles*(.6+d.distance*.006),name)
 }else if(d.kind==='wind'){
  s.targets.push(d.start)
  collect(w,'智慧',n+1.5+d.seals.length*1.2,name)
 }else collect(w,d.kind==='rain'?'丰收':d.kind==='glass'?'智慧':'守护',d.kind==='glass'?n+2+d.places.length*.1:n,name)
 s.targets.push(...d.places,...d.fields,...d.pasture)
 // A growing crop can advance one hour while the player reads the sheet.
 // Its sample percentages are explanatory, not part of the quoted work.
 const {sample,...affected}=d
 s.omens??=[]
 s.omens.push({name,text,d:affected})
}
const talents=sp=>(sp?.flight?1.5:0)+(sp?.breath?4:0)
export function chargeSpecies(w,sp,count,kind){
 const s=w.ritual
 if(!s)return
 sp.origin=s.id;sp.divinity=s.by
 s.species.push(kind)
 collect(w,'智慧',count*(2+talents(sp)+(sp.attack||0)*.055+(sp.cold+sp.heat)*.012+(sp.diet==='predator'?2:0)),sp.name+' × '+count)
}
function ruleCost(w,r,out){
 const scope=r.scope,a=scope.kind==='all'?48:scope.kind==='zone'?Math.max(1,scope.r**2*.06):scope.kind==='ids'?Math.max(1,scope.ids.length*.12):12
 const physical=(out.meteor?strike(out.meteor.radius):0)+(out.place?.length||0)*.8+(out.destroy?.length||0)*1.5+
  (out.spawn||[]).reduce((v,a)=>v+(a.kind==='wolf'?5:w.species?.[a.kind]?6+talents(w.species[a.kind])+(w.species[a.kind].attack||0)*.055:3),0)
 const pulse=(out.pulse||[]).reduce((v,x)=>v+Math.abs(x.health||0)*.035+Math.abs(x.water||0)*.015+Math.abs(x.food||0)*.02,0)
 const force=(Number(!!out.immortal)*14+Number(!!out.ageless)*4+Number(!!out.revive)*10+
  Number(out.regen===false)*2+(out.cold||0)+(out.thirst||0)+(out.hunger!=null?1+out.hunger:0))*.08*a
 return {n:money(physical+pulse+force),force:money(force+pulse),aspect:out.meteor||out.destroy?.length||out.cold?'灾厄':out.revive||out.immortal?'守护':out.spawn?.length?'智慧':'丰收'}
}
export function chargeRule(w,r,out,init){
 if(!contest(w)||!w.ritual&&!r.divinity)return true
 if(out.behavior?.length)throw Error('居民的选择由他们自己做，请将这类请求交给使徒')
 const s=w.ritual,price=ruleCost(w,r,out)
 if(init&&s){
  r.divinity=s.by;r.origin=s.id;r.discount=s.growth
  collect(w,price.aspect,1+price.n,r.name,r.duration===1?0:tribute(w,s,price.aspect,price.force))
  s.dynamic=r.duration!==1
  s.targets.push(...(out.destroy||[]),...(out.place||[]).map(x=>x.p))
  return true
 }
 if(!price.n)return true
 const n=tribute(w,{growth:r.discount},price.aspect,price.n)
 return logCharge(w,r,n,r.name)
}
export function sustain(w,v){
 if(!v.divinity||!contest(w)||v.end&&w.t>v.end)return true
 if(v.op==='meteor'&&(!v.fired||v.next!==w.t))return true
 return logCharge(w,v,v.fee,v.name)
}
export function traceMiracles(w){
 if(!contest(w))return
 for(const g of Object.values(w.river.gods)){
  for(const v of g.miracles){
   if(v.ended!=null)continue
   if(!w.powers?.some(p=>p.origin===v.id)&&!w.rules.some(r=>r.origin===v.id&&!r.off&&(!r.end||r.end>w.t)))v.ended=w.t
  }
 }
}
function scopeInput(c){
 if(!valid(c.p))throw Error('请选择地图上的落点')
 if(!['rule','divine','species','meteor','climate','omen','place','spawn','revive','off','cancelPower'].includes(c.op))throw Error('这类请求请通过使徒转达')
 if(c.rule&&c.scope?.kind==='zone'&&c.p!==c.scope.p)throw Error('请重选规则中心')
}
function fingerprint(w,c,s){
 const pts=[...new Set([c.p,...s.targets])]
 for(const m of c.miracles||[c])if(m.op==='meteor'&&!m.random){
  for(const p in w.build)if(dist(+p,c.p)<=2*(m.radius??c.radius??2))pts.push(+p)
 }
 return pts.map(p=>[p,tile(w,p),w.build[p]?.kind||item(w,p),w.build[p]?.by||0])
}
function direct(w,c){
 if(c.op==='off'||c.op==='cancelPower')return
 if(c.op==='place')collect(w,'丰收',w.build[c.p]?4:2,'改变地块')
 if(c.op==='spawn')collect(w,'智慧',4+talents(w.species?.[c.kind])+(w.species?.[c.kind]?.attack||0)*.06,'降生')
 if(c.op==='revive')collect(w,'守护',18,'复活')
}
export function stopCheck(w,c,by){
 if(c.op==='off'&&w.rules.find(r=>r.id===c.ruleId&&!r.off)?.divinity!==by||
   c.op==='cancelPower'&&w.powers?.find(p=>p.id===c.powerId)?.divinity!==by||
   c.replace&&w.rules.find(r=>r.id===c.replace&&!r.off)?.divinity!==by)
  throw Error('只能收回或改写自己仍在维持的神迹')
}
// Group actual consequences by people and place rather than a clock bucket.
// A family crossing a map or time-cell boundary is still in one emergency.
const useful=(a,b)=>b&&(b.dead||b.food<42&&a.food-b.food>=3||b.water<30&&a.water-b.water>=3||b.hp<60&&a.hp-b.hp>=3)
function achievement(w,g,v,people,ruins){
 if(!people.length&&!ruins.length)return
 const data=g.emergencies=(g.emergencies||[]).filter(o=>w.t-o.latest<48)
 const affected=people.map(a=>a.id),places=people.length?people.map(a=>a.p):ruins
 const first=places[0]
 const previous=data.find(x=>x.source===v.id||affected.some(id=>x.people[id])||places.some(p=>dist(p,x.center)<=6))
 const emergency=previous||{source:v.id,center:first,people:{}}
 if(!previous)data.push(emergency)
 emergency.latest=w.t
 for(const id of affected)emergency.people[id]=true
 // An avatar who died repeatedly still counts once as a saved life.
 const old=(g.restored??={})
 const eligible=people.filter(a=>!a.revived||!old[a.id])
 for(const a of people)if(a.revived)old[a.id]=v.id
 if(v.credit||previous||people.length&&!eligible.length)return
 const aspect=people.length?'守护':'灾厄'
 if(reward(w,g,aspect,'神迹-'+v.id,eligible.length||ruins.length,v.id)){
  v.credit={t:w.t,p:first,aspect,n:eligible.length||ruins.length}
  if(eligible.length)v.witness=eligible.slice(0,128)
  log(w,g.name+(people.length?'救助了 '+eligible.length+' 人':'摧毁了 '+ruins.length+' 处建筑')+'，获得 4 神力。',0,'grace',first)
 }
}
const mark=(a,b)=>({id:a.id,life:a.life,p:a.p,revived:!!b.dead,reason:b.dead?'复生':a.hp>b.hp&&b.hp<60?'负伤':a.water>b.water&&b.water<30?'缺水':'断粮'})
export function grantPulse(w,r,prior){
 if(!r.divinity||!prior?.size)return
 const g=w.river.gods[r.divinity],v=active(w,r)
 if(!g||!v)return
 const saved=[]
 for(const [id,b]of prior){
  const a=w.people[id-1]
  if(!a||a.dead||a.kind!=='human'||!useful(a,b))continue
  rememberTale(w,a,g.id,'守护',v.id,a.tribe||0)
  saved.push(mark(a,b))
 }
 if(saved.length)achievement(w,g,v,saved,[])
}
export function trialWish(world,c,apply,by=1,source='造物'){
 scopeInput(c)
 if(!contest(world))throw Error('自由沙盒可直接施放')
 if(world.river.choice)throw Error('请先决定新的守护对象')
 stopCheck(world,c,by)
 const w=structuredClone(world),r=w.river,g=r.gods[by]
 if(!g)throw Error('神明已离开')
 const s=w.ritual={id:++r.divineSeq,by,growth:Object.fromEntries(aspects(g).map(x=>[x.name,x.rank])),
  total:0,upkeep:0,items:[],species:[],targets:[]}
 direct(w,c)
 apply(w,c)
 delete w.ritual
 ice(w)
 const spawned=[]
 for(const a of w.people.slice(world.people.length)){
  a.divinity=by;a.origin=s.id;spawned.push(a.id)
 }
 const name=String(c.rule?.name||c.name||s.items[0]?.what||'停止神迹').slice(0,32)
 const effect={births:spawned.length,losses:w.lost.length-world.lost.length,
  ruins:Object.keys(world.build).filter(p=>!w.build[p]).length,ice:Object.keys(r.ice).length-Object.keys(world.river.ice).length}
 const touched=[]
 for(const a of w.people){
  const before=world.people[a.id-1]
  if(!before||before.dead!==a.dead||before.life!==a.life||before.hp!==a.hp||before.food!==a.food||before.water!==a.water)
   touched.push([a.id,a.life,a.p,a.dead,a.hp-before?.hp,a.food-before?.food,a.water-before?.water])
 }
 const identity=JSON.stringify([by,c,s.items,s.total,s.upkeep,fingerprint(world,c,s),touched,effect,w.gen,world.revision,...(s.omens||[])])
 const quote={id:s.id,source,t:w.t,by,name,p:c.p,amount:s.total,upkeep:s.upkeep,items:s.items,available:g.power,dynamic:!!s.dynamic,
  effect,targets:s.targets.slice(0,100),radius:c.radius??c.miracles?.[0]?.radius??c.scope?.r??0}
 if(s.omens){
  quote.omenText=s.omens.map(x=>x.text).join('')
  if(c.op==='omen')quote.p=s.omens[0].d.head??c.p
 }
 if(s.total>g.power)return {quote,identity,insufficient:true}
 debit(w,g,s.total,name,s.id)
 const entry={...quote,paid:0,spawned,setting:terrainMemory(w,quote.p),aspect:s.aspect||'守护',details:c.rule?.code||''}
 // Preserve active obligations even with many instant spells.
 if(g.miracles.length>=100){
  const i=g.miracles.findIndex(x=>x.ended!=null)
  if(i>=0)g.miracles.splice(i,1)
 }
 g.miracles.push(entry)
 const helped=[]
 for(const actor of w.people){
  if(actor.dead||actor.kind!=='human')continue
  const old=world.people[actor.id-1]
  const aid=useful(actor,old)
  if(aid||dist(quote.p,actor.p)<=5&&(s.total||spawned.length)){
   const facet=aid?'守护':actor.hp<(old?.hp||0)||effect.ruins?'灾厄':entry.aspect
   rememberTale(w,actor,by,facet,s.id,actor.tribe||0)
   if(aid)helped.push(mark(actor,old))
  }
 }
 achievement(w,g,entry,helped,effect.ruins?Object.keys(world.build).filter(p=>!w.build[p]&&world.build[p].kind!=='yard').map(Number):[])
 if(s.total&&!helped.length&&!effect.ruins&&(spawned.length||effect.ice||effect.losses||touched.length||s.targets.length||c.op==='place'||c.op==='climate'))g.actions[entry.aspect]++
 log(w,g.name+'施展「'+name+'」，使用 '+s.total+' 神力。',0,'grace',quote.p).detail={id:s.id,by,cost:s.total,effect}
 traceMiracles(w)
 return {w,quote,identity}
}
export function commitWish(w,c,apply,confirmed,by=1,source){
 const result=trialWish(w,c,apply,by,source)
 if(result.insufficient)throw Error('神力不足。需 '+result.quote.amount+'，剩余 '+result.quote.available)
 if(confirmed!==result.identity)throw Error('地形、建筑或影响范围发生变化，请重新预览')
 return result.w
}
function terrainMemory(w,p){
 const canal=Object.keys(w.build).find(q=>w.build[q].ditch&&dist(+q,p)<=6)
 const bridge=Object.keys(w.traffic.bridges).find(q=>dist(+q,p)<=5)
 return canal?'渠田':bridge?'渡口':''
}
const account=g=>g.miracles.slice().reverse().find(v=>v.setting&&(v.credit?.aspect==='守护'||v.effect.ice>0))
// The opponent has exactly two fixed programmes. Keep their original
// source in saves, but never let scheduler contention decide whom it aids.
const healing='x=>({pulse:x.people.filter(a=>a.hp<65).slice(0,128).map(a=>({id:a.id,health:6}))})'
const rations='x=>({pulse:x.people.filter(a=>a.food<42).slice(0,128).map(a=>({id:a.id,food:6}))})'
const aid=new Map([
 [healing,['hp',65,'health']],
 [rations,['food',42,'food']]
])
export function rivalPulse(w,r,people){
 if(w.river?.play!=='guardian'||(w.ritual?.by??r.divinity)!==2||
    r.duration!==24||r.scope.kind!=='zone'||r.scope.r!==4)return
 const spec=aid.get(r.code)
 if(!spec)return
 const [field,limit,key]=spec,pulse=[]
 for(const a of people){
  if(!Number.isSafeInteger(a.id)||!Number.isFinite(a[field]))return
  if(a[field]<limit)pulse.push({id:a.id,[key]:6})
  if(pulse.length===128)break
 }
 return {pulse}
}
export function personalWish(w,p,radius,by=1){
 const g=w.river.gods[by]
 const facet=aspects(g).sort((a,b)=>b.rank-a.rank||b.tales-a.tales)[0].name
 const near=Object.values(w.traffic.bridges).length
 const visible=w.people.filter(a=>!a.dead&&a.kind==='human'&&dist(p,a.p)<=radius)
 const wounded=visible.some(a=>a.hp<60)
 const hungry=visible.some(a=>a.act==='取粮'||a.act==='觅食')
 const life=account(g)
 const relief=life?life.setting==='渡口':wounded||!hungry&&['守护','战争','灾厄'].includes(facet)
 const prior=life?'第 '+life.t+' 时的「'+life.name+'」在'+life.setting+(life.credit?'产生了实际救助。':'冻出冰路。'):''
 const need=relief?'为伤者疗伤':'为缺粮者补给'

 return {op:'rule',p,radius,scope:{kind:'zone',p,r:radius},rule:{
  name:relief?'渡口的庇护':life?'渠畔丰年':'谷风送粮',duration:24,
  code:relief?healing:rations},
  basis:prior+facet+'神格，现有 '+near+' 处过河通道。'+(wounded?'此处有人负伤。':hungry?'附近有人正在找吃的。':'')+need+'，持续一天。可在生效中提前收回。'}
}
export function divineContext(w){
 const g=w.river.gods[1]
 return {spirit:g.name,aspects:aspects(g),witnessed:g.miracles.slice(-6).map(({id,t,name,effect,aspect,setting,credit})=>({id,t,name,effect,aspect,setting,credit})),
  stories:Object.values(w.river.shrines).filter(x=>x.by===1).slice(-6),routes:Object.keys(w.traffic.bridges).slice(0,8)}
}
