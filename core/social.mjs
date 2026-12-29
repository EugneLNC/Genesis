import {dist,hash,valid} from './web/land.js'
import {log} from './rules.mjs'
import {activeResidents} from './roster.mjs'
import {hit} from './review.mjs'

const bounded=v=>Math.max(0,Math.min(100,Math.round(v)))
export const kin=(a,b)=>!!(a&&b&&a!==b&&(a.parents.includes(b.id)||b.parents.includes(a.id)||a.parents.some(i=>b.parents.includes(i))))
const personById=(w,id)=>!id?undefined:w.people[id-1]?.id===id?w.people[id-1]:w.people.find(x=>x.id===id)
function tell(w,a,text,type='society'){
 a.stories.unshift([w.t,text]);if(a.stories.length>18)a.stories.pop()
 log(w,a.name+' · '+text,a.id,type,a.p)
 const feed=w.socialLog??=[]
 feed.unshift({id:a.id,msg:a.name+' · '+text,type,t:w.t,p:a.p})
 if(feed.length>90)feed.pop()
}
function initial(a,b){
 const family=kin(a,b)
 return {family,friend:family?42:0,trust:family?76:40,hate:0,last:0,why:family?'亲属':'初识'}
}
export const relation=(a,b)=>a.links?.[b.id]??initial(a,b)
export function bond(w,a,b,friend,trust,hate,why){
 if(!a||!b||a.id===b.id||a.kind!=='human'||b.kind!=='human')return
 const links=a.links??={}
 const r=links[b.id]??=initial(a,b)
 const before=r.friend,anger=r.hate
 r.friend=bounded(r.friend+friend);r.trust=bounded(r.trust+trust);r.hate=bounded(r.hate+hate)
 r.last=w.t;r.why=why
 if(!r.family&&before<36&&r.friend>=36)tell(w,a,'与 '+b.name+' 成为朋友 · '+why)
 if(anger<50&&r.hate>=50)tell(w,a,'开始仇视 '+b.name+' · '+why,'feud')
 return r
}
export function relateFamily(w,child,parents){
 for(const p of parents){
  bond(w,p,child,12,5,0,'照料子女')
  bond(w,child,p,12,5,0,'亲子')
 }
 if(parents.length===2)for(let i=0;i<2;i++)bond(w,parents[i],parents[1-i],28,14,-10,'共同抚育')
}
export function ties(w,a){
 return w.people.filter(b=>a!==b&&(a.links?.[b.id]||kin(a,b))).map(b=>({id:b.id,name:b.name,dead:b.dead,tribe:b.tribe,...relation(a,b)}))
 .sort((x,y)=>Number(y.family)-Number(x.family)||y.hate-x.hate||y.friend-x.friend)
}
export function claim(w,a,b,text,confidence,source=null,proof=null){
 if(!a||a.dead||!b||a===b||a.kind!=='human'||b.kind!=='human')return
 const cases=a.cases??=[]
 const active=cases.find(c=>c.target===b.id&&c.life===b.life&&w.t-c.start<64&&!c.closed)
 if(active&&!proof)return active
 w.storySeq??=0
 const c=active||{key:++w.storySeq,start:w.t,target:b.id,life:b.life,name:b.name,from:source?.id??0,root:source?.id??0,
  text:text.slice(0,150),confidence,stage:'待核实',trail:[a.id],spot:dist(a.p,b.p)<=5?b.p:null,received:w.t,witness:0}
 if(!active){cases.unshift(c);if(cases.length>6)cases.pop()}
 if(proof){
  c.evidence=proof;c.stage='亲眼目击';c.confidence=100;c.spot=b.p;c.witness=a.id;c.root=a.id;c.from=a.id
  c.start=w.t;c.received=w.t;c.trail=[a.id]
 }
 tell(w,a,c.stage+' · '+b.name+' · '+(proof||c.text),'rumor')
 return c
}
function correction(w,a,c,why){
 c.stage='已澄清';c.closed=true;c.corrected=w.t;c.evidence=why
 const b=personById(w,c.target)
 if(b)bond(w,a,b,2,6,-15,'核查后排除嫌疑')
 const source=personById(w,c.from)
 if(source)bond(w,a,source,0,-8,0,'转述的消息有误')
 tell(w,a,'撤回对 '+c.name+' 的怀疑 · '+why,'rumor')
}
function spread(w,a,others){
 const cases=a.cases
 if(!cases?.length)return
 for(const c of cases){
  if(w.t-c.start>60||c.received===w.t||c.stage==='搁置')continue
  // socialStep has already selected nearby humans. Corrections still reach prior witnesses.
  if(c.corrected==null&&(c.trail.length>=5||c.confidence<34||c.sent>=3))continue
  for(const b of others){
   if(b.id===c.target||b.dead||c.corrected==null&&c.trail.includes(b.id))continue
   let known
   if(b.cases)for(let j=0;j<b.cases.length;j++){
    const z=b.cases[j]
    if(z.key===c.key||c.incident&&z.incident===c.incident){known=z;break}
   }
   if(c.corrected!=null){
    if(known&&!known.closed){correction(w,b,known,'听到 '+a.name+' 更正消息');return}
    continue
   }
   if(known)continue
   const r=b.links?.[a.id]
   if(r&&(r.trust<32||r.hate>=40)||a.links?.[b.id]?.hate>=40)continue
   const trust=bounded(c.confidence*(.54+(r?r.trust:kin(b,a)?76:40)/250))
   if(trust<22)continue
   const received={key:c.key,start:c.start,target:c.target,life:c.life,name:c.name,from:a.id,root:c.root,
    text:c.text,confidence:trust,stage:'听说',spot:c.spot,trail:[...c.trail,b.id],received:w.t,witness:c.witness,site:c.site,incident:c.incident}
   const box=b.cases??=[]
   box.unshift(received);if(box.length>6)box.pop()
   c.sent=(c.sent||0)+1
   tell(w,b,'听 '+a.name+' 转述关于 '+c.name+' 的消息 · 可信度 '+trust,'rumor')
   return
  }
 }
}
export function accuse(w,a,b,text,confidence){
 w.storySeq??=0
 return claim(w,a,b,text,confidence)
}
export function pantry(w,a,store,p){
 const owner=personById(w,store.by)
 // Enough stock for a relief ration prevents a theft accusation during a famine.
 const relief=a.food<36&&store.stock>=5
 const foreign=!relief&&(store.clan?store.clan!==a.tribe:owner&&!owner.dead&&owner!==a&&a.tribe&&owner.tribe&&a.tribe!==owner.tribe&&!kin(a,owner)&&relation(owner,a).trust<58)
 if(foreign&&a.food>=30)return false
 const record={actor:a.id,life:a.life,t:w.t,owner:store.by,stolen:!!foreign}
 const entries=store.entries??=[]
 entries.unshift(record);if(entries.length>18)entries.pop()
 if(!foreign){
  if(owner&&owner!==a)bond(w,a,owner,7,4,-3,'粮仓相助')
  return true
 }
 w.storySeq??=0
 tell(w,a,'饥饿时擅取 '+(w.tribes?.[store.clan]?.name||owner?.name||'外族')+' 的粮食','theft')
 for(const b of w.river?activeResidents(w):w.people){
  if(store.clan&&b.tribe===store.clan&&a.tribe)continue
  if(b===a||b.dead||b.kind!=='human'||dist(b.p,p)>3)continue
  const c=claim(w,b,a,'擅取他族口粮',100,null,'亲眼看到从外族粮仓拿走粮食')
  if(c){c.site=p;c.incident=p+'-'+w.t+'-'+a.id}
 }
 return true
}
function evidence(w,a,c,close){
 for(const witness of close){
  if(witness.id===c.target)continue
  const record=witness.cases?.find(x=>x.target===c.target&&x.life===c.life&&x.stage==='亲眼目击'&&w.t-x.start<48)
  if(record&&relation(a,witness).trust>=42)return {proof:witness.name+' 的目击证言',positive:true}
 }
 for(let m of a.memory){
  if(m.k!=='house'||dist(m.p,a.p)>1)continue
  const e=w.build[m.p]?.entries?.find(x=>x.actor===c.target&&x.life===c.life&&(c.incident?x.t===c.start:Math.abs(x.t-c.start)<36))
  if(e)return {proof:e.stolen?'粮仓出入记录与指控相符':'粮仓记录显示领粮获准',positive:e.stolen}
 }
 return null
}
function investigate(w,a,others,close){
 const c=a.cases?.find(x=>!x.closed&&w.t>x.start&&x.received!==w.t)
 if(!c)return
 if(w.t-c.start>48){c.stage='搁置';c.closed=true;return}
 const target=others.find(b=>b.id===c.target)
 if(target&&target.life!==c.life){correction(w,a,c,'已不是原来那次生命');return}
 const known=a.links?.[c.target],loyalty=known?.trust??40
 const ev=!c.evidence&&evidence(w,a,c,close)
 if(ev&&!ev.positive&&!c.evidence){correction(w,a,c,ev.proof);return}
 const proof=c.evidence||ev?.proof
 if(proof){
  c.evidence=proof;c.closed=true
  if(c.stage!=='亲眼目击')c.stage='查有依据'
  const b=personById(w,c.target)
  if(b&&b.life===c.life){
   const r=bond(w,a,b,-28,-40,loyalty>70?32:58,proof)
   r.enemyLife=c.life
   tell(w,a,'查证 '+c.name+' · '+proof+(r.hate>=50?'，决定追究':'，仍愿意听解释'),'rumor')
  }
  return
 }
 if(c.confidence+30<loyalty||w.t-c.start>=18){
  c.closed=true;c.stage='搁置';tell(w,a,'没有足够证据，暂不追究 '+c.name,'rumor');return
 }
 if(c.stage!=='调查中'){
  c.stage='调查中'
  tell(w,a,'开始查证 '+c.name+' 的传闻，寻找粮仓记录和目击者','rumor')
 }
 if(target)c.spot=target.p
 if(target&&dist(a.p,target.p)<=1&&!c.asked){
  c.asked=true;tell(w,a,'询问了 '+target.name+'，仍需核实','rumor')
 }
 const site=a.memory.find(m=>m.k==='house'&&w.build[m.p]?.kind==='store'&&dist(m.p,a.p)<=16)
 return site?.p??c.spot
}
import {ground} from './atlas.mjs'
export function violence(w,a,b,others){
 if(!b||b.dead||a.dead||a.hp<=0||b.hp<=0||dist(a.p,b.p)>1)return
 const hurt=w.river?Math.round(15*(1-ground(w,b.p).guard/100)):15
 hit(w,b,a,hurt,'攻击')
 if(w.river?.schema>=3&&!w.fixedRoutines&&b.kind==='human'){
  const s=b.shelterLesson??={uses:0,attacks:0}
  s.attacks++;s.hurt={t:w.t,p:b.p,loss:hurt,ground:ground(w,b.p).name}
 }
 b.hp=Math.max(0,b.hp-hurt);b.cause='遭 '+a.name+' 攻击'
 a.food=Math.max(0,a.food-3);a.fightAt=w.t
 const r=bond(w,b,a,-35,-38,55,'受到攻击')
 if(r){r.hurt=w.t;r.enemyLife=a.life}
 tell(w,a,'与 '+b.name+' 发生冲突','feud')
 for(const witness of others||[]){
  if(witness===b||witness===a||witness.dead||witness.kind!=='human'||dist(witness.p,b.p)>3)continue
  const tie=relation(witness,b)
  if(tie.family||tie.friend>=36||witness.tribe&&witness.tribe===b.tribe){
   bond(w,witness,a,-12,-18,tie.family?55:28,'目睹同伴遇袭').enemyLife=a.life
  }
 }
 if(a.tribe&&b.tribe&&a.tribe!==b.tribe){
  const wars=w.feuds??={}
  const key=[a.tribe,b.tribe].sort((x,y)=>x-y).join('-')
  const feud=wars[key]??={a:a.tribe,b:b.tribe,count:0}
  if(!feud.count||w.t-feud.last>96)tell(w,b,'两个部落因成员冲突结怨','feud')
  feud.last=w.t;feud.count++
 }
 if(w.river){
  b.avoidUntil=w.t+(b.hp<62?16:5)
  b.avoidId=a.id
 }
}
// Read current relations only after rumours, reconciliation and forgetting.
function mayPursue(links){
 // Keep the usual scan for any incomplete legacy relation.
 for(const id in links)if(!(links[id]?.hate<50))return true
 return false
}
export function socialStep(w,a,others,close){
 if(a.kind!=='human')return
 w.storySeq??=0
 close??=others.filter(b=>b.kind==='human'&&dist(a.p,b.p)<=2)
 if(close.length){
  const b=close[(a.id+w.t)%close.length]
  if(w.t%2===a.id%2&&(a.links?.[b.id]?.hate??0)<30)bond(w,a,b,4,2,0,'结伴相处')
  if(a.cases)spread(w,a,close)
 }
 if(a.links&&w.t%48===a.id%48){
  for(const id in a.links){
   const r=a.links[id]
   if(w.t-r.last>48){r.hate=Math.max(0,r.hate-8);if(!r.family)r.friend=Math.max(0,r.friend-3)}
   if(w.t-r.last>240&&!r.family&&!r.hate&&!r.friend)delete a.links[id]
  }
 }
 const p=investigate(w,a,others,close)
 if(w.river&&a.avoidUntil>=w.t&&!a.duty&&!a.guide&&a.hp<65){
  const threat=others.find(b=>b.id===a.avoidId)
  if(threat)return {action:'负伤撤离',flee:threat,reason:'我受伤了，先脱离冲突再说'}
 }
 if(a.hp<28||a.food<26||a.water<20||a.guide&&a.guide.intent!=='blame')return
 let enemy
 const cautious=w.river&&!a.duty
 if(a.links&&(!a.fightAt||w.t-a.fightAt>=4)&&(!cautious||a.hp>=56&&a.food>=42)&&(others.length<96||mayPursue(a.links)))for(let i=0;i<others.length;i++){
  const b=others[i],r=a.links[b.id]
  // A wounded opponent can retreat. Deep feuds and explicit hostile guidance are still dangerous.
  if(!r||r.hate<50||b.kind!=='human'||r.trust>=55||r.enemyLife&&r.enemyLife!==b.life)continue
  if(cautious){
   if(b.hp<42||a.fightAt>w.t-12&&!r.hurt)continue
   if(r.hurt==null&&(!r.family&&r.hate<72||a.trait==='互助'))continue
   if(a.tribe&&b.tribe&&w.civic?.pairs[Math.min(a.tribe,b.tribe)+'-'+Math.max(a.tribe,b.tribe)]?.peace>w.t)continue
  }
  if(b.hp>=42||r.hate>=90){enemy=b;break}
 }
 if(enemy){
  if(a.hp<48)return {action:'避开仇敌',flee:enemy}
  return {action:'追究 '+enemy.name,target:enemy.p,foe:enemy,others}
 }
 if(valid(p))return {action:'调查传闻',target:p}
}
const roots=['芦苇','苍松','暮石','金穗','山雀','蓝湾','晨雾','赤陶','白桦','流萤','榆林','海风']
import {clearSlot} from './roster.mjs'
// In a crowd only relations and immediate family can affect membership.
// Build the reverse parent index once per assembly, not once per person.
function familyIndex(actors){
 const children=new Map()
 for(const b of actors)if(b.kind==='human')for(const id of b.parents){
  let list=children.get(id)
  if(!list)children.set(id,list=[])
  list.push(b.id)
 }
 const known=[]
 return a=>{
  for(const id in a.links)known[id]=a
  for(const id of children.get(a.id)||[])known[id]=a
  for(const id of a.parents){
   known[id]=a
   for(const sibling of children.get(id)||[])known[sibling]=a
  }
  return known
 }
}
// New communities need three connected neighbours. Membership spreads by direct contact.
export function communities(w,actors,nearby){
 if(w.t%6)return
 const tribes=w.tribes??={}
 let family
 const count={}
 for(const a of actors)if(a.tribe)count[a.tribe]=(count[a.tribe]||0)+1
 for(const a of actors){
  if(a.kind!=='human')continue
  // Fold the three membership checks into one scan. Preserve contact order,
  // since the first acceptable partner can determine the next village.
  const local=nearby(a),allies=[]
  const contacts=local.length>=96?(family??=familyIndex(actors))(a):null
  let hostile,own=false
  for(let i=0;i<local.length;i++){
   const b=local[i]
   if((contacts&&contacts[b.id]!==a)||b.kind!=='human'||dist(a.p,b.p)>4)continue
   const r=a.links?.[b.id]
   if(r){
    if(r.hate>=50&&b.tribe)(hostile??=new Set()).add(b.tribe)
    if(r.hate>=30||r.trust<47||!r.family&&r.friend<16)continue
   }else if(!kin(a,b))continue
   allies.push(b)
   if(b.tribe===a.tribe)own=true
  }
  if(a.tribe){
   if(own||a.duty)a.lastAlly=w.t
   if(!hostile?.has(a.tribe)&&count[a.tribe]>=2&&w.t-(a.lastAlly??w.t)<96)continue
   tell(w,a,'离开 '+tribes[a.tribe].name+' 部落','tribe');clearSlot(a,'tribe')
  }
  const partner=allies.find(b=>b.tribe&&!hostile?.has(b.tribe))
  if(partner){
   a.tribe=partner.tribe;a.lastAlly=w.t
   tell(w,a,'跟随 '+partner.name+' 加入 '+tribes[a.tribe].name+' 部落','tribe')
  }else{
   const free=allies.filter(b=>!b.tribe)
   if(free.length<2)continue
   const id=(w.tribeSeq||0)+1;w.tribeSeq=id
   const name=roots[(id-1)%roots.length]+(id>roots.length?id:'')
   tribes[id]={id,name,t:w.t,founder:a.id,p:a.p}
   for(const b of [a,...free]){b.tribe=id;b.lastAlly=w.t}
   count[id]=1+free.length
   tell(w,a,'与 '+free.map(b=>b.name).join('、')+' 建立 '+name+' 部落','tribe')
  }
 }
}
