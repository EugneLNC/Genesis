import {populationView} from './demography.mjs'
import {rivalTurn} from './rival.mjs'
import {publicEvents,riverFrame} from './river-view.mjs'
import {trafficView} from './traffic.mjs'
import {acceptPolicy} from './ai.mjs'
import {concern} from './automation.mjs'
import {startWatch,trace} from './learning.mjs'
import {MAX_LIVE,requireSpace} from './capacity.mjs'
import {create,tick,install,death,add,revive,walk} from './world.mjs'
import {compile,setup,execute} from './director.mjs'
import {log} from './rules.mjs'
import {decide,experiment,impact,checkLaw,magnetic} from './lab.mjs'
import {prepareGuide,deliver,dismiss,inspire} from './guidance.mjs'
import {dist,hash,xy,valid,tile,item,land,X,Y,season} from './web/land.js'
import {bond} from './social.mjs'
import {startCraft} from './craft.mjs'
import {startSociety,frontier,societyView} from './society.mjs'
import {advancePowers,cast,parsePower} from './powers.mjs'
import {advanceAlmanac,almanacHeadline} from './almanac.mjs'
import {settlementMap} from './settlement-map.mjs'
import {valleyFarm,farmView,tidyYards} from './farm.mjs'
export const center=xy(128,128)
export function fresh(mode='valley',seed=753,n=20,text=''){
 if(!Number.isSafeInteger(n)||n<1||n>MAX_LIVE)throw Error('请检查开局数量，最多 '+MAX_LIVE+' 个活体')
 if(mode==='frontier'||mode==='plenty'){
  const w=fresh('tribe',seed,27)
  frontier(w,mode==='plenty')
  return w
 }
 if(mode==='craft'){
  const w=fresh('tribe',seed,15)
  delete w.civic
  w.title='石刃河谷'
  w.offline=true;w.craftDemo=true
  for(let y=-12;y<=12;y++)for(let x=-12;x<=12;x++){
   const p=center+x+256*y
   if(Math.abs(x)+Math.abs(y)>16)continue
   w.tiles[p]=4
   const r=hash(seed,p,37)
   w.items[p]=r<.22?'tree':r<.32?'rock':r<.46?'bean':''
  }
  for(const [i,a] of w.people.entries()){
   a.from=a.p=center+i%4-2+(Math.floor(i/4)-1)*256
   w.items[a.p]=''
   for(const b of w.people.slice(0,i))if(dist(a.p,b.p)<=2){
    bond(w,a,b,22,16,0,'同行');bond(w,b,a,22,16,0,'同行')
   }
  }
  log(w,'十二位同行者空手来到河谷。林中有野果，坡下有碎石。',0,'opening',center)
  return w
 }
 if(mode==='journey'){
  // Only the starting terrain and supplies are authored. No scripted decisions.
  const w=fresh('empty',seed)
  w.title='山路行粮'
  w.offline=true
  const a=add(w,'human',center)
  a.food=19
  for(let x=-8;x<=10;x++)for(let y=-6;y<=6;y++){
   const p=center+x+256*y
   w.tiles[p]=4;w.items[p]=''
  }
  for(const d of [4,5,261,262])w.items[center+d]='bean'
  for(const d of [1,-257,256])w.items[center+d]='tree'
  w.items[center+512]='rock'
  log(w,'山路上只剩一位旅人。他没带干粮，东边有一丛豆子。',0,'opening',center)
  return w
 }
 const story=mode==='story'?compile(text):null
 const w=story?setup(story).w:create(seed,mode==='valley'?'tribe':mode,n)
 Object.assign(w,{title:story?.title||({origin:'豆芽初生',tribe:'原始河谷',empty:'造物原野',valley:'初晴河谷'})[mode],sites:[],labSeq:0,field:true,chapters:[],pending:[],gen:0})
 w.pending=w.events.slice()
 if(['tribe','valley'].includes(mode)){startCraft(w);startSociety(w)}
 if(mode==='valley'){
  for(const [d,k] of [[0,'store'],[-258,'home'],[-3,'home'],[258,'home'],[773,'home'],[-766,'home']]){
   w.build[center+d]={kind:k,stock:k==='store'?12:0,by:1}
   w.items[center+d]=''
  }
  for(let i=0;i<4;i++){
   const a=w.people[i];a.p=a.from=center+[-1,1,-256,256][i];a.wood=2
   for(let j=0;j<i;j++)bond(w,a,w.people[j],40,30,0,'同乡')
  }
  log(w,'河谷的第一座粮仓备好了十二份口粮。人们在河西安下了家。',0,'opening',center)
  valleyFarm(w)
 }
 if(story){
  w.script={events:story.events,end:story.end,ids:Object.fromEntries([...story.cast.keys()].map((k,i)=>[k,i+1]))}
  direct(w)
 }
 return w
}
function direct(w){
 const d=w.script
 if(!d||w.t>d.end)return
 const actors=new Map(Object.entries(d.ids).map(([name,id])=>[name,w.people.find(a=>a.id===id)]))
 for(const ev of d.events){
  if(ev.done)continue
  if(ev.t!=null){if(ev.t!==w.t)continue}
  else{
   const a=actors.get(ev.who),b=actors.get(ev.other)
   if(a.dead||b?.dead||dist(a.p,b?.p??ev.p)>1)continue
  }
  ev.done=true
  if(d.changed&&ev.t!=null&&!ev.rewrite)continue
  try{
   const msg=execute(w,actors,ev)
   if(ev.op==='旁白'){
    d.caption=msg;d.captionAt=w.t
    log(w,msg,0,'story',actors.get(ev.who)?.p??center)
   }
   if(['驻守','前往','会合','避开','同行'].includes(ev.op)){
    const a=actors.get(ev.v[0])
    if(a?.guide)a.guide.scripted=true
   }
   if(ev.op==='烟花')log(w,'夜空中绽开了烟花。',0,'firework',msg.firework)
  }catch{log(w,'原定的安排已无法实行。',0,'story',center)}
 }
}
import {validThought} from './review.mjs'
import {clearSlot,indexed} from './roster.mjs'
import {settleFlights} from './sky-grain.mjs'
export function step(w,waitForLab=false){
 for(const a of indexed(w)?.ideas||w.people){
  const idea=a.idea
  if(!idea)continue
  if(a.dead||idea.id!=null&&a.id!==idea.id||a.life!==idea.life||a.method!==idea.method||!validThought(w,idea)){clearSlot(a,'idea');continue}
  if(a.guide||a.project||!concern(a,idea.reason))continue
  clearSlot(a,'idea')
  try{
   const from=a.policy?.name||'基础生存本能'
   if(a.policy&&!a.policy.off)a.fallback={method:a.method,policy:a.policy}
   acceptPolicy(w,a,idea.proposal,idea.version)
   startWatch(w,a,a.policy.name,from,'再次遇到'+idea.reason+'，重新评估当前见闻。'+a.policy.summary,'AI',idea.version)
  }catch(e){trace(w,a,'reflection','旧想法未通过复核 · '+e.message,{version:idea.version})}
 }
 tick(w,decide,advancePowers);direct(w)
 if(w.river?.play==='guardian')rivalTurn(w,apply)
 if(w.script&&w.t===w.script.end){
  for(const a of w.people)if(a.guide?.scripted)dismiss(w,a,'故事落幕，自由行动')
 }
 experiment(w,waitForLab)
 if(!waitForLab&&!w.law&&w.magnet!==false&&w.sites.some(s=>s.stage===1)){
  w.law=checkLaw(w.candidate||magnetic);w.law.since=w.t
  log(w,'陨石与铁针的相互作用开始生效。居民尚需实地验证。',0,'law')
 }
 if(w.river?.flights)settleFlights(w)
 if(w.river?.schema>=89)advanceAlmanac(w)
}
export function apply(w,c){
 const outcome=dispatch(w,c)
 if(w.river?.flights?.active.length)settleFlights(w)
 return outcome
}
function dispatch(w,c){
 if(!w.epoch||w.intervention)return applyCommand(w,c)
 w.intervention=['guide','dismiss'].includes(c.op)?'guide':'power'
 try{return applyCommand(w,c)}finally{delete w.intervention}
}
function applyCommand(w,c){
 const {op,p,id}=c
 if(!valid(p))throw Error('请选择地图内的位置')
 const a=w.people.find(a=>a.id===id)
 switch(op){
  case 'omen':case 'meteor':case 'climate':case 'species':case 'cancelPower':cast(w,c);break
  case 'divine':{
   if(!Array.isArray(c.miracles)||!c.miracles.length||c.miracles.length>8)throw Error('请检查神迹列表')
   for(const v of c.miracles){
    if(!['climate','meteor','species','omen'].includes(v?.op))throw Error('未知的神迹类型')
    cast(w,{...v,p,protect:c.protect,all:c.all,radius:v.radius??c.radius})
   }
   if(c.rule)return apply(w,{...c,op:'rule'})
   break
  }
  case 'magnet':
   w.magnet=c.enabled;if(!w.magnet){
    delete w.law;delete w.candidate
    for(const b of w.people)clearSlot(b,'instrument')
    for(const s of w.sites)if(s.stage<4)s.stage=5
   }
   log(w,c.enabled?'陨石可以具有磁性。':'此后陨石不再具有磁性。',0,'law');break
  case 'field':w.field=!!c.enabled;if(!w.field)for(const b of w.people)clearSlot(b,'instrument')
   log(w,w.field?'方向场恢复。':'方向场消失。',0,'law');break
  case 'guide':if(!a)throw Error('先选中居民')
   if(c.interpretation)inspire(w,a,c,c.interpretation)
   else deliver(w,prepareGuide(w,{id,life:c.life??a.life,text:c.text,p,hours:c.hours??120,confidence:82}))
   break
  case 'dismiss':
   if(!a?.guide)throw Error('暂时没有生效的指引')
   dismiss(w,a,'取消指引');break
  case 'revive':
   if(a?.dead)requireSpace(w)
   if(!a||!revive(w,a,{p:'here',times:1000,cost:0,hp:100,memory:'all'},'manual'))throw Error('仅可复活陆地上已离世的居民')
   break
  case 'spawn':
   requireSpace(w)
   add(w,c.kind,p);break
  case 'place':
   if(!['home','store','tree','bean','fire','rock','clear','lake','grass'].includes(c.kind))throw Error('未知造物')
   if(c.kind==='lake'&&w.people.some(b=>!b.dead&&b.p===p))throw Error('请避开水面上的生物')
   delete w.build[p];delete w.used[p];w.items[p]=''
   w.tiles[p]=c.kind==='lake'?2:4
   if(['home','store'].includes(c.kind))w.build[p]={kind:c.kind,stock:0,by:0}
   else if(!['lake','grass','clear'].includes(c.kind))w.items[p]=c.kind
   log(w,'河谷的一处地貌被重新塑造。',0,'terrain',p)
   break
  case 'rule':{
   const v=c.rule
   if(!v?.code||!v.name||!Number.isInteger(v.duration)||v.duration<0)throw Error('缺少规则代码、名称或持续时间')
   const wasShard=item(w,p)==='shard',priorSites=w.labSeq
   const r=install(w,{name:String(v.name).slice(0,40),code:v.code,duration:v.duration,scope:c.scope,replace:c.replace,protect:c.protect})
   if(!r.touched&&!Object.keys(r.effects).length&&r.duration===1)throw Error('本次没有产生实际变化')
   for(const b of w.people)if(!b.dead&&b.hp<=0)death(w,b,r.name)
   if(!wasShard&&w.labSeq===priorSites&&item(w,p)==='shard')impact(w,p)
   break
  }
  case 'off':{
   const r=w.rules.find(v=>v.id===c.ruleId)
   if(!r)throw Error('未找到规则')
   r.off=true;log(w,'停止施展「'+r.name+'」。',0,'law');break
  }
  default:throw Error('未知指令')
 }
 tidyYards(w)
 if(w.script&&!w.script.changed&&w.t<w.script.end){
  w.script.changed=true
  log(w,'命运改道。原定时刻的安排已取消，仍可在相遇或抵达时触发故事。',0,'story',p)
 }
 w.gen++
}
export function local(w,c){
 const s=c.text.trim()
 if(!s)throw Error('输入愿望或使用快捷神迹')
 const power=parsePower(c)
 if(power)return power
 if(/麦田|豆田|鸡舍|羊圈|牧场/.test(s))throw Error('居民会自己耕种和圈养。你可以赐予水源或改变气候。')
 if(/^(陨石无磁性|禁止磁性|陨石没有磁性)$/.test(s))return {...c,op:'magnet',enabled:false}
 if(/^(允许磁性|恢复磁性)$/.test(s))return {...c,op:'magnet',enabled:true}
 if(/湖|口渴/.test(s))return {...c,op:'rule',scope:{kind:'all'},rule:{name:'湖泊与口渴',duration:0,code:'x=>({thirst:2,place:x.init?Array.from({length:25},(_,i)=>'+c.p+'+i%5-2+(Math.floor(i/5)-2)*256).filter(p=>p>=0&&p<65536&&Math.abs(p%256-'+X(c.p)+')<=2&&!x.people.some(a=>a.p===p)&&!x.buildings.some(b=>b.p===p)).map(p=>({p,kind:"lake"})):[]})'}}
 if(/冬|寒/.test(s))return {...c,op:'rule',scope:{kind:'all'},rule:{name:'冬季冻伤',duration:0,code:'x=>({cold:x.season==="冬"?3:0})'}}
 throw Error('本地支持陨石、极寒、极热、命名物种、湖泊口渴和冬寒。其他愿望请使用 AI 编写。')
}
const codes={tree:1,bean:2,rock:3,fire:4,shard:5,store:6,home:7,work:8}
export function cell(w,p){
 const k=w.build[p]?.kind||item(w,p)
 return tile(w,p)+8*(codes[k]||(+k?.slice?.(1)&&w.custom[k]?8+Number(k.slice(1)):0))
}
export function mapBytes(w){
 land(w.seed,w.mode)
 const buf=Buffer.alloc(65536*2)
 for(let p=0;p<65536;p++)buf.writeUInt16LE(cell(w,p),p*2)
 return buf.toString('base64')
}
function evolution(w,live){
 const view=indexed(w)
 let alive=0,born=view?.births||0,generation=view?.generation||0,deaths=view?.deaths||0,skills=0,learners=0,changed=0,acted=0,policies=0,uses=0
 for(const a of view?.living||w.people){
  if(!a.dead)live.push(a)
  if(a.kind!=='human')continue
  if(!view){
   if(a.parents.some(id=>id>0))born++
   generation=Math.max(generation,a.generation)
  }
  if(a.dead)continue
  alive++;skills+=a.skills.length
  if(a.habits.length||a.priorities.food||a.priorities.water)learners++
  if(a.routine){changed++;for(const k in a.routine)if(a.routine[k].used){acted++;break}}
  if(a.policy&&!a.policy.off)policies++
  uses+=a.policy?.uses||0
 }
 if(!view)for(const e of w.lost){
  const a=w.people[e.id-1]
  if((a?.id===e.id?a:w.people.find(p=>p.id===e.id))?.kind==='human')deaths++
 }
 return {alive,born,generation,deaths,skills,learners,changed,acted,policies,uses}
}
export function frame(w){
 const changes={},keys=Object.keys(w.build),stores=[],live=[]
 const farm=farmView(w,keys,stores),growth=evolution(w,live),society=societyView(w)
 for(const p of keys)changes[p]=cell(w,+p)
 for(const table of [w.tiles,w.items,w.used])for(const p in table)if(changes[p]===undefined)changes[p]=cell(w,+p)
 return {t:w.t,population:populationView(w,{live,stock:farm.stock,stores:stores.length}),society,evolution:growth,title:w.title,seed:w.seed,mode:w.mode,season:season(w.t),changes,scars:w.scars||'',species:w.species||{},powers:w.powers||[],custom:w.custom,farm,
  ...(w.epoch?{epoch:w.epoch,origin:w.origin,traffic:trafficView(w)}:{}),
  ...(w.river?{river:riverFrame(w)}:{}),
  ...(w.river?.schema>=89?{bulletin:almanacHeadline(w),settlements:society?settlementMap(w,society,live):{}}:{}),
  ...(w.flocks?{flocks:w.flocks,flames:live.filter(a=>a.act==='吐焰'&&a.nextFire===w.t+8).map(a=>[a.p,a.breathAt])}:{}),
  craft:!!w.crafts,people:live.map(a=>[a.id,a.p,a.kind,a.name,a.tribe||0,a.act,a.life,a.tool?(w.crafts.patterns[a.tool.id-1].stone?2:1):0]),
  sites:w.sites.slice(-8).map(s=>[s.p,s.stage,s.owner||0]),stores,
  magnet:w.magnet!==false,field:w.field,story:!w.script?'':w.t>=w.script.end?'终章':w.script.changed?'改写':'演绎',
  scene:w.script?{end:w.script.end,caption:w.script.caption||'',at:w.script.captionAt??0,cast:w.script.ids}:null,law:w.law?.name||'',events:w.river?publicEvents(w,w.pending):w.pending}
}
