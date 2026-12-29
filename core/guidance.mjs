import {X,Y,xy,valid,near,dist,tile,item} from './web/land.js'
import {bite} from './bread-trail.mjs'
import {season} from './web/land.js'
import {log,run} from './rules.mjs'
import {accuse,relation,bond} from './social.mjs'
import {hit} from './review.mjs'

const intents=['seek','move','blame','meet','avoid','stay','gather','distrust','peace']
const groups=['alone','family','friends','both']
const inBounds=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h
const walk=(w,p)=>valid(p)&&tile(w,p)>=3&&tile(w,p)!==7
const living=(w,id)=>w.people.find(b=>b.id===id&&!b.dead)
const relative=(a,b)=>a.parents.includes(b.id)||b.parents.includes(a.id)||a.parents.some(i=>b.parents.includes(i))
function note(w,a,text){
 a.stories.unshift([w.t,text]);a.stories.length=Math.min(a.stories.length,18)
 log(w,a.name+' · '+text,a.id,'guide',a.p)
}
export function guidePrompt(w,a,message,p,hours){
 const known=w.people.filter(b=>!b.dead&&b!==a&&(a.links?.[b.id]||dist(a.p,b.p)<=5||message.includes(b.name))).slice(0,50)
 return [`你是居民的内心编剧。玩家传递一句话，不能更改世界或伪造事实。按性格、经历、亲友信任和环境推理，只输出 JSON。
迁徙、指控等明确任务可返回 {"intent":"seek","group":"both","target":null,"confidence":82}。seek 去选点核实食物，move 迁徙，blame 对指名者发起调查传播，meet 会合，avoid 避开指定人，stay 驻守，gather 采食。group=alone/family/friends/both，target 仅填消息明确的人物编号。
其他一切复杂观念、约定、动机、敌我变化请原创持续的行动策略，返回 {"intent":"script","summary":"第一人称的一句话理解","code":"x=>({...})"}。纯同步 JS，无外部变量、时间或随机，每小时执行一次，可有多阶段计划。输入 x={elapsed,hp,food,water,bag,p,dest,trait,season,state,nearby:[{id,name,kind,distance,trust,hate,friend,family,food,hp,sameTribe}]}，仅可见距离5格内，p 为位置，dest 为玩家选点，state 初始 {}。
每步返回 {action:"默认",reason:"当下判断",target:可见人类id,state:{}}。action 可选 默认（继续生活）、前往（沿已知路线向dest）、驻守、觅食、饮水、避寒、探索、休息，或指定当前可见人类 target 的 接近、避开、攻击、结交、分粮。找不到人时返回默认。可依据 state 记住相遇、改变主意。禁止赋予全知视野，警告并非证据。语气简短。`,
 JSON.stringify({message,recipient:a.name,id:a.id,trait:a.trait,mind:a.mind,stories:a.stories.slice(0,6),hours,p,known:known.map(b=>[b.name,b.id,relation(a,b)])})]
}
const interaction=['接近','避开','攻击','结交','分粮']
function thought(w,a,g,others){
 const nearby=others.filter(b=>!b.dead).map(b=>{
  const {trust,hate,friend,family}=relation(a,b)
  return {id:b.id,name:b.name,kind:b.kind,distance:dist(a.p,b.p),trust,hate,friend,family,food:b.food,hp:b.hp,sameTribe:!!a.tribe&&a.tribe===b.tribe}
 })
 const out=run(g.code,{elapsed:w.t-g.start,hp:a.hp,water:a.water,food:a.food,bag:a.bag,p:a.p,dest:g.p,trait:a.trait,season:season(w.t),state:g.state||{},nearby})
 if(!out||![...interaction,'前往','驻守','觅食','饮水','避寒','探索','休息','默认'].includes(out.action))throw Error('个人策略未返回可执行的行动')
 if(out.state!==undefined&&JSON.stringify(out.state).length>2048)throw Error('个人策略记忆过长')
 if(interaction.includes(out.action)&&!nearby.some(b=>b.kind==='human'&&b.id===out.target))throw Error('行动对象不在视野内')
 return out
}
export function inspire(w,a,cmd,out){
 if(!a||a.dead||a.life!==cmd.life)throw Error('这次生命已结束')
 const hours=cmd.hours??120
 if(!inBounds(hours,1,2400)||!cmd.text?.trim()||cmd.text.length>2000)throw Error('请检查传话内容和时长')
 if(out.intent!=='script'){
  if(!intents.includes(out.intent))throw Error('AI 没有给出可执行的个人策略')
  const m=prepareGuide(w,{id:a.id,life:a.life,p:cmd.p,hours,text:cmd.text,confidence:out.confidence??82,group:out.group,intent:out.intent})
  if(out.target&&out.target!==m.target)throw Error('未在原话里找到 AI 所指的人物')
  return deliver(w,m)
 }
 if(a.kind!=='human')throw Error('请先选择一位人类居民')
 if(typeof out.summary!=='string'||!out.summary.trim())throw Error('缺少角色对话语的理解')
 const g={intent:'script',text:cmd.text,p:cmd.p,start:w.t,until:w.t+hours,code:out.code,summary:out.summary.slice(0,140),life:a.life,blocked:[]}
 thought(w,a,g,w.people.filter(b=>b!==a&&dist(b.p,a.p)<=5))
 dismiss(w,a,'取消指引')
 a.guide=g
 note(w,a,'听见「'+cmd.text.slice(0,80)+'」 · '+g.summary)
}
export function reflection(w,a,others,e){
 const g=a.guide
 if(!g)return
 if(w.t>g.until||a.life!==g.life){dismiss(w,a,'指引到期');return}
 if(!['script','distrust','peace'].includes(g.intent))return
 if(a.hp<20||a.food<24||e.thirst&&a.water<25){g.reason='先保住性命';return}
 let out
 if(g.intent==='script'){
  try{out=thought(w,a,g,others)}
  catch(err){dismiss(w,a,'停止这条引导 · '+err.message);return}
  if(out.state!==undefined)g.state=out.state
 }else{
  const targets=others.filter(b=>b.kind==='human'&&!b.dead).sort((b,c)=>dist(a.p,b.p)-dist(a.p,c.p))
  if(g.intent==='distrust'){
   for(const b of targets)if(!g.met?.includes(b.id)){
    const r=relation(a,b)
    const familiar=r.family||r.trust>=70
    bond(w,a,b,-12,familiar?-18:-36,familiar?22:58,'听信万众皆敌的警告')
    g.met??=[]
    g.met.push(b.id)
   }
  }
  const b=targets[0]
  if(!b){g.reason='暂时没看见其他人，继续生活';return}
  const r=relation(a,b)
  const wary=r.family||r.trust>=42||a.hp<55||a.trait==='互助'&&r.hate<65
  out=g.intent==='peace'?{action:'结交',target:b.id,reason:'我愿意先释放善意'}:
   {action:wary?'避开':'攻击',target:b.id,reason:wary?'我仍有顾虑，先和'+b.name+'拉开距离':'我相信警告，把'+b.name+'当作敌人'}
 }
 const action=out.action,b=others.find(v=>v.id===out.target)
 g.reason=String(out.reason||action).slice(0,90)
 if(g.lastAction!==action){
  note(w,a,action+' · '+g.reason)
  g.lastAction=action
 }
 const plan={a,e,action,target:a.p,reason:g.reason,inspired:true}
 if(action==='默认')return
 if(action==='前往')return {...plan,guided:true,target:route(w,a,g,g.p)}
 if(action==='驻守')return {...plan,guided:true}
 if(!interaction.includes(action)){e.action=action;return}
 if(!b||b.dead)return
 if(action==='避开')return {...plan,guided:true,target:near(a.p).filter(q=>walk(w,q)).sort((x,y)=>dist(y,b.p)-dist(x,b.p))[0]??a.p}
 if(action==='攻击'){
  if(a.fightAt!=null&&w.t-a.fightAt<4)return {...plan,action:'戒备',guided:true}
  return {...plan,foe:b,target:b.p,others}
 }
 if(dist(a.p,b.p)>1)return {...plan,guided:true,target:route(w,a,g,b.p)}
 if(action==='分粮'&&(!a.bag||b.food>85))return
 return {...plan,guided:true,recipient:b}
}
export function outreach(w,a,b,action){
 // The pair was adjacent at the start of this hour. Settlement order may move the recipient first.
 if(!b||b.dead||b.hp<=0||a.hp<=0)return
 if(action==='分粮'&&a.bag&&b.food<=85){
  a.bag--;b.food=Math.min(100,b.food+44);bite(w,b,'分粮',b.p,a)
  bond(w,b,a,20,16,-15,'分享口粮');note(w,a,'给了'+b.name+'一份口粮')
 }
 if(action==='结交'&&(!a.lastGreeting||w.t-a.lastGreeting>=8)){
  a.lastGreeting=w.t
  bond(w,a,b,10,8,-10,'主动示好');bond(w,b,a,5,4,-5,'收到善意')
  note(w,a,'主动向'+b.name+'示好')
 }
}
function parse(w,a,input){
 const text=input.text
 const crowd=/(所有人|每个人|任何人|其他人|所有的人|世人|全世界|大家|他人|人人|所有.*人)/.test(text)
 const inferred=/不要.*(攻击|敌)|友善|和平相处|交朋友|与人友好/.test(text)?'peace':crowd&&/敌|仇|坏人|不.*信任|攻击|杀|危险/.test(text)?'distrust':/偷|盗|坏人|攻击|揍|报仇|追击|打架/.test(text)?'blame':/避开|远离|躲开/.test(text)?'avoid':/驻守|守住|留守|待在/.test(text)?'stay':/跟随|见面|会合|跟着/.test(text)?'meet':/山那边|食物|吃的|粮食|豆子|丰饶/.test(text)?'seek':/搬|迁|去|离开|远方|前往/.test(text)?'move':/收集|采集|采食/.test(text)?'gather':''
 const intent=input.intent&&input.intent!=='auto'?input.intent:inferred
 const family=/家|亲人|孩子|父母/.test(text),friends=/伙|朋友|同伴|大家|族人/.test(text)
 const group=input.group&&input.group!=='auto'?input.group:family&&friends?'both':family?'family':friends?'friends':'alone'
 if(!intents.includes(intent)||!groups.includes(group))throw Error('这段话需要进一步理解。点击下方「AI 理解并引导」可让他形成个人策略。')
 const match=text.match(/[#＃]\s*(\d+)|(\d+)\s*号/)
 let target=input.target||Number(match?.[1]??match?.[2])||null
 if(!target){
  const named=w.people.filter(b=>!b.dead&&a.id!==b.id&&text.includes(b.name))
  if(named.length===1)target=named[0].id
 }
 let p=input.p
 const coords=text.match(/(\d{1,3})\s*[,，]\s*(\d{1,3})/)
 if(coords&&+coords[1]<256&&+coords[2]<256)p=xy(+coords[1],+coords[2])
 return {intent,group,p,target}
}
export function prepareGuide(w,d){
 const a=living(w,d.id)
 if(!a||a.life!==d.life)throw Error('这次生命已经结束，请重新选择。')
 if(typeof d.text!=='string'||!d.text.trim()||d.text.length>2000)throw Error('请输入给这个小人的话，最多 2000 字。')
 const {intent,group,p,target}=parse(w,a,d)
 if(!inBounds(d.hours,1,2400)||!inBounds(d.confidence,0,100))throw Error('请核对可信度和时长')
 const track=['blame','meet','avoid'].includes(intent)
 let other
 if(track){
  other=living(w,target)
  if(!other||other===a)throw Error('请从名单中指定另一名在世个体，或在消息中写 #编号。')
  if(d.targetLife!=null&&other.life!==d.targetLife)throw Error('对方已换了一次生命，请重新确认目标。')
 }else if(['move','stay','seek'].includes(intent)&&!walk(w,p))throw Error('请点选地图上的陆地作为目的地。')
 if(['distrust','peace','script'].includes(intent)&&a.kind!=='human')throw Error('社会信念需要选择一位人类居民')
 const strength=d.confidence+(a.trait==='探索'?8:a.trait==='互助'&&group!=='alone'?12:0)
 const accepted=intent==='blame'?strength>=25:strength>=35
 if(intent==='blame'&&(a.kind!=='human'||other.kind!=='human'))throw Error('请在人类之间传递指控。')
 return {id:a.id,life:a.life,text:d.text.trim(),intent,group,p:track?other.p:p,target:track?other.id:null,
  targetLife:other?.life,targetName:other?.name,hours:d.hours,confidence:d.confidence,accepted}
}
export function deliver(w,d){
 const m=prepareGuide(w,d),a=living(w,m.id)
 if(!m.accepted){note(w,a,'怀疑这条消息，未改变行动 · '+m.text.slice(0,80));return false}
 dismiss(w,a,'取消指引')
 if(m.intent==='blame'){
  accuse(w,a,living(w,m.target),m.text,m.confidence)
  return true
 }
 const summary=({distrust:'我会提防遇见的每个人，根据交情和体力决定避开或反击。',peace:'我愿意和遇到的人修好。',seek:'我要去查证食物的消息。',move:'我准备动身迁徙。',stay:'我要守在指定地点。',avoid:'我会避开这个人。',meet:'我要去找同伴。',gather:'我会优先寻找食物。'})[m.intent]
 a.guide={...m,summary,start:w.t,until:w.t+m.hours,groupIds:[],blocked:[],previous:[],lastSeen:w.t}
 note(w,a,'收到指引 · '+m.text.slice(0,120))
 return true
}
export function dismiss(w,a,reason){
 if(!a?.guide)return
 const g=a.guide
 delete a.guide
 note(w,a,reason)
 for(const id of g.groupIds||[]){
  const b=living(w,id)
  if(b?.guide?.leader===a.id&&['取消指引','失去领队'].includes(reason))dismiss(w,b,reason)
 }
}
function invite(w,a,g,others){
 if(g.leader||g.group==='alone'||!['move','seek','stay'].includes(g.intent))return
 for(const b of others){
  if(b.kind!==a.kind||b.guide||dist(a.p,b.p)>4||g.groupIds.includes(b.id)||b.hp<30||b.food<25||relation(b,a).hate>=35||relation(b,a).trust<28)continue
  const family=relative(a,b)||w.people.some(k=>k.parents.includes(a.id)&&k.parents.includes(b.id))
  if(g.group==='family'&&!family||g.group==='friends'&&family)continue
  b.guide={...g,id:b.id,life:b.life,leader:a.id,group:'alone',groupIds:[],blocked:[],previous:[],path:[],text:'跟随 '+a.name+' · '+g.text.slice(0,80)}
  g.groupIds.push(b.id)
  note(w,b,'听到 '+a.name+' 的邀请，决定同行 · '+(family?'亲属':'同伴'))
  note(w,a,'邀请 '+b.name+' 同行')
 }
}
import {routeBySight} from './path.mjs'
// Plan through known obstacles only. Unseen land is an estimate until observed.
export function route(w,a,g,dest){
 if(w.river?.schema>=2)return routeBySight(w,a,g,dest)
 const p=a.p
 if(p===dest)return p
 const blocked=new Set(g.blocked)
 let changed=false
 const reach=w.river?a.sight||5:5
 for(let dx=-reach;dx<=reach;dx++)for(let dy=Math.abs(dx)-reach;dy<=reach-Math.abs(dx);dy++){
  const q=p+dx+256*dy
  if(!valid(q)||dist(p,q)>reach)continue
  if(!walk(w,q)&&!blocked.has(q)){blocked.add(q);changed=true}
  else if(walk(w,q)&&blocked.delete(q))changed=true
 }
 if(changed)g.blocked=[...blocked].slice(-2048)
 if(changed&&g.path?.some(q=>blocked.has(q)))g.path=[]
 if(g.dest===dest&&g.path?.length&&dist(p,g.path[0])===1&&!blocked.has(g.path[0]))return g.path.shift()
 const prev=new Map([[p,null]]),queue=[p]
 let best=p
 for(let i=0;i<queue.length&&i<1800;i++){
  const node=queue[i]
  if(dist(node,dest)<dist(best,dest))best=node
  if(node===dest)break
  for(const q of near(node).sort((l,r)=>dist(l,dest)-dist(r,dest))){
   if(!blocked.has(q)&&!prev.has(q)){prev.set(q,node);queue.push(q)}
  }
 }
 const path=[]
 while(best!==p){path.push(best);best=prev.get(best)}
 g.dest=dest;g.path=path.reverse()
 return g.path.shift()??p
}
export function directive(w,a,others,e){
 const g=a.guide
 if(!g)return
 if(g.intent==='blame'){
  const target=living(w,g.target)
  if(target&&target.life===g.targetLife)accuse(w,a,target,g.text,g.confidence)
  delete a.guide
  return
 }
 if(w.t>g.until||a.life!==g.life){dismiss(w,a,'指引到期');return}
 if(['script','distrust','peace'].includes(g.intent))return
 if(g.leader&&!living(w,g.leader)){dismiss(w,a,'失去领队');return}
 if(a.hp<20||a.food<24||(e.thirst&&a.water<25))return
 invite(w,a,g,others)
 if(g.intent==='gather')return {gather:true}
 let dest=g.p,act=g.leader?'结伴远行':g.intent==='seek'?'寻找食物':'向远方迁徙'
 if(g.target){
  const b=others.find(b=>b.id===g.target)
  if(b&&b.life!==g.targetLife){dismiss(w,a,'遇到的已不是原来的生命，停止追踪');return}
  if(b){dest=g.p=b.p;g.lastSeen=w.t}
  if(g.intent==='avoid'){
   if(!b)return
   return {step:near(a.p).filter(q=>walk(w,q)).sort((x,y)=>dist(y,b.p)-dist(x,b.p))[0]??a.p,act:'避开 '+b.name}
  }
  if(b&&dist(a.p,b.p)<=1){
   if(g.intent==='meet'){dismiss(w,a,'已与 '+b.name+' 会合');return}
   return {step:a.p,act:'攻击 '+b.name,enemy:b}
  }
  act=g.intent==='blame'?'追查指控':'寻找同伴'
  if(!b&&dist(a.p,dest)<=1){
   if(!g.searchStart)g.searchStart=w.t
   if(w.t-g.searchStart>12){dismiss(w,a,'在最后已知地点没有找到对方');return}
   dest=g.p=near(a.p).find(p=>walk(w,p)&&!a.trail?.includes(p))??a.p
  }
 }else if(g.intent==='stay'&&dist(a.p,dest)<=1)return {act:'驻守',step:a.p}
 else if(dist(a.p,dest)<=1){
  if(g.intent==='seek'){
   const found=a.memory.find(m=>m.k==='bean'&&!m.source&&dist(m.p,a.p)<=5&&item(w,m.p)==='bean')
   dismiss(w,a,found?'在目的地发现了食物':'到达目的地，未发现传闻中的食物')
   if(found)return {gather:true}
  }else dismiss(w,a,'抵达迁徙目的地')
  return
 }
 if(!g.leader&&g.groupIds.length&&w.t%3===0&&others.some(b=>b.guide?.leader===a.id&&dist(b.p,a.p)>2))return {act:'等候同伴',step:a.p}
 const step=route(w,a,g,dest)
 if(step===a.p){if((g.stuck=(g.stuck||0)+1)>8)dismiss(w,a,'路线被阻，暂时放弃');return}
 g.stuck=0
 return {act,step}
}
export function strike(w,a,b){
 if(!b||b.dead||b.hp<=0||a.hp<=0||dist(a.p,b.p)>1||b.id!==a.guide?.target||b.life!==a.guide.targetLife)return
 hit(w,b,a,18,'攻击')
 b.hp=Math.max(0,b.hp-18);a.food=Math.max(0,a.food-3)
 b.cause='遭 '+a.name+' 攻击'
 if(!a.guide.attacked){
  a.guide.attacked=true
  note(w,a,'因指控主动攻击 '+b.name+'，消息未经证实')
  note(w,b,'遭到 '+a.name+' 攻击')
 }
 if(b.hp<=0)dismiss(w,a,'对方倒下，停止攻击')
}
