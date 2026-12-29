import {announce} from './apprentices.mjs'
import {publicRites} from './festival.mjs'
import {clearSlot} from './roster.mjs'
import {dist,tile,hash,valid} from './web/land.js'
import {log} from './rules.mjs'
import {ring} from './expedition.mjs'
import {record} from './ages.mjs'
export const contest=w=>!!w.river&&w.river.play!=='sandbox'
const fields=['守护','丰收','智慧','战争','灾厄']
const person=(w,id)=>w.people[id-1]
const zero=()=>Object.fromEntries(fields.map(name=>[name,0]))
const coin=n=>Math.round(n*100)/100
function god(id,name){
 return {id,name,power:150,income:0,spent:0,actions:zero(),legend:zero(),rites:{},followers:{},trophies:{},ledger:[],oracles:[],miracles:[],insights:{},known:[]}
}
export function createGods(w){
 const r=w.river
 r.gods={1:god(1,'晨星')}
 if(r.play==='guardian')r.gods[2]=god(2,'弦月')
 r.divineSeq=0;r.iceVersion=0
}
export function aspects(g){
 return fields.map(name=>({name,acts:g.actions[name],tales:g.legend[name],rank:Math.min(5,Math.floor(Math.sqrt(g.actions[name]+g.legend[name]*.6)))}))
}
export function revealed(w,id,life){
 if(!contest(w))return true
 const a=person(w,id),x=w.river.gods[1].insights[id]
 return !!a&&a.id===id&&!!x&&x.life===a.life&&(!life||life===a.life)&&w.t<=x.until&&w.t>=x.at
}
export function debit(w,g,n,label,source,soft=false){
 if(!contest(w))return true
 n=coin(n)
 if(!Number.isFinite(n)||n<0)throw Error('神力结算无效')
 if(!n)return true
 if(g.power<n){
  if(soft)return false
  throw Error('神力不足，需要 '+n+'，还剩 '+g.power)
 }
 g.power=coin(g.power-n);g.spent=coin(g.spent+n)
 const prior=g.ledger.at(-1)
 if(prior?.source===source&&prior.label===label&&label.startsWith('维持')){
  prior.end=w.t;prior.n=coin(prior.n+n);prior.after=g.power
 }else ring(g.ledger,{t:w.t,n,label,after:g.power,source},60)
 return true
}
function earn(w,g,n,label){
 g.power=coin(g.power+n);g.income=coin(g.income+n)
 if(label)ring(g.ledger,{t:w.t,n:-n,label,after:g.power},60)
}
function station(w,a,g){
 return !a.dead&&a.kind==='human'&&a.age>=40&&a.id===g.apostle&&a.life===g.apostleLife
}
export function appoint(w,id,by=1){
 const a=person(w,id),g=w.river.gods[by]
 if(!a||a.dead||a.kind!=='human'||a.age<40)throw Error('请选一位能传话的在世居民')
 if(g.apostle===id&&g.apostleLife===a.life)return
 debit(w,g,2,'选择使徒',id)
 g.apostle=id;g.apostleLife=a.life
 log(w,g.name+'选中了'+a.name+'作为使徒。',id,'apostle',a.p)
}
export function discern(w,id){
 const a=person(w,id),g=w.river.gods[1]
 if(!a)throw Error('没有找到这位居民')
 if(revealed(w,id))return
 debit(w,g,5,'洞察 '+a.name,id)
 g.insights[id]={at:w.t,until:w.t+48,life:a.life}
 log(w,'晨星洞察了'+a.name+'的经历，持续 48 小时。',id,'insight',a.p)
}
export function perception(w,a,by){
 const f=a.opinion?.[by]
 return {trust:f?.trust??(a.trait==='互助'?63:a.trait==='储备'?41:53),resent:f?.resent||0}
}
function change(w,a,by,amount){
 const opinion=(a.opinion??={})[by]??=perception(w,a,by)
 opinion.trust=Math.min(100,Math.max(0,opinion.trust+amount))
 opinion.resent=Math.max(0,opinion.resent-amount)
}
export function interpretOracle(w,a,g,text){
 const f=perception(w,a,g.id)
 const v=hash(w.seed+a.id,g.oracles.length,w.t)
 if(f.resent>30||f.trust<25)return v<.6?'欺瞒':'拒绝'
 if(a.hp<32||a.food<23||a.duty||f.trust<50&&v<.4)return '拒绝'
 if(v<.12&&f.trust<60)return '欺瞒'
 if(v>.85&&!a.hand?.taught||text.length>100&&v<.3)return '误传'
 return '转达'
}
function message(text){
 if(/传艺|工艺|手艺|工具|教徒|学徒|制斧/.test(text))return '让工匠传授手艺'
 if(/粮车|运粮|粮食先|粮先|粮队/.test(text))return '让粮车先过桥'
 if(/撤|停战|议和|和平|勿战/.test(text))return '尽快停战'
 if(/远方|出发|迁|去|山那边/.test(text))return '前往标记处探路'
 if(/守|军队|士兵/.test(text))return '守住渡口'
 if(/节|传|故事/.test(text))return '传讲河灯故事'
 return '留意标记处的消息'
}
export function oracle(w,text,p,by=1,idea){
 const r=w.river,g=r.gods[by],a=person(w,g.apostle)
 if(!a||!station(w,a,g))throw Error('请先在地图上选择一位在世的使徒')
 if(!valid(p)||typeof text!=='string'||!text.trim()||text.length>1000)throw Error('请填写神谕并选择落点')
 const intent=message(idea?.intent||text)
 const heard=idea?.choice&&['转达','拒绝','误传','欺瞒'].includes(idea.choice)?idea.choice:interpretOracle(w,a,g,text)
 const twist=intent==='让粮车先过桥'?'守住渡口':'让粮车先过桥'
 const said=heard==='拒绝'?'':heard==='转达'?(idea?.speech||text):heard==='误传'?twist:('神明要我们'+twist+'。')
 const response=heard==='拒绝'?'我现在无法传话。':heard==='欺瞒'?'我已原样传达。':'我会把消息告诉身边的人。'
 debit(w,g,3,'托付神谕',a.id)
 const id=++r.divineSeq
 const entry=ring(g.oracles,{id,t:w.t,by,p,who:a.id,life:a.life,text,intent,heard,said,order:heard==='转达'?intent:twist,response,
  reason:String(idea?.why||'当时的处境和对神明的信任影响了选择').slice(0,140),witnesses:[],until:w.t+48},20)
 if(heard!=='拒绝')a.message={id,by}
 else clearSlot(a,'message')
 log(w,a.name+'回报「'+response+'」',a.id,'apostle',a.p)
 return entry
}
export function publicOracle(w,x){
 const open=revealed(w,x.who,x.life)
 return {t:x.t,id:x.id,p:x.p,who:x.who,life:x.life,text:x.by===1?x.text:'',response:x.by===1?x.response:'',
  spoken:x.witnesses.length?x.said:'',witnesses:x.witnesses.map(v=>({id:v.id,t:v.t,reaction:v.reaction})),
  ...(open?{choice:x.heard,why:x.reason,truth:x.said}:{}),open}
}
export function listener(w,a,b){
 if(!a.message||b.kind!=='human'||a===b||b.dead||dist(a.p,b.p)>2)return
 const g=w.river.gods[a.message.by],x=g.oracles.find(x=>x.id===a.message.id)
 if(!x||x.until<w.t||x.life!==a.life){clearSlot(a,'message');return}
 if(x.witnesses.some(v=>v.id===b.id))return
 const trust=b.links?.[a.id]?.trust??40
 const need=x.order==='让工匠传授手艺'?b.hand?.used>0:x.order==='让粮车先过桥'?b.bag||b.load:b.trait==='探索'
 const judge=(trust+perception(w,b,g.id).trust)/2+(need?18:0)-(b.food<44||b.guide?24:0)
 const decision=judge>=55?'愿意尝试':judge>=40?'先去核实':'不采纳'
 x.witnesses.push({id:b.id,t:w.t,reaction:decision})
 if(decision!=='不采纳')b.suggestion={t:w.t,order:x.order,by:g.id,id:x.id,p:x.p,who:a.id,decision,until:w.t+36}
 if(decision==='愿意尝试'&&x.order==='尽快停战'&&b.tribe){
  const group=w.civic.groups[b.tribe]
  if(group&&dist(group.p,b.p)<=6)group.peaceVoice=w.t+48
 }
 log(w,b.name+'听到'+a.name+'说「'+x.said.slice(0,55)+'」，'+decision,b.id,'testimony',b.p)
}
export function listenPlan(w,a,z){
 const s=a.suggestion
 if(!s||a.duty||a.guide||a.project||z.emergency||z.policyChoice||z.foe||z.e?.action||z.guided||a.food<50||a.hp<48)return
 if(w.t>s.until){clearSlot(a,'suggestion');return}
 if(s.decision==='先去核实'){
  if(dist(a.p,s.p)<=a.sight){
   const ok=s.order==='让粮车先过桥'?!!w.traffic.bridges[s.p]:tile(w,s.p)>=3
   change(w,a,s.by,ok?4:-8)
   s.decision=ok?'愿意尝试':'不采纳'
   log(w,a.name+'核实了传话，'+s.decision,a.id,'testimony',a.p)
  }else return {a,e:z.e,action:'核实神谕',target:s.p,reason:'我得亲自看看那里的情况'}
 }
 if(s.decision!=='愿意尝试')return
 if(s.order==='传讲河灯故事'&&a.tribe&&a.bag&&a.food>=60){
  if(publicRites(w)){
   // An oracle may prompt a visit. It cannot create an unearned teacher.
   a.ritualWish=w.t+72
   clearSlot(a,'suggestion')
   return
  }
  a.festival??={origin:a.tribe,since:w.t,count:0}
  clearSlot(a,'suggestion')
  return {a,e:z.e,target:a.p,action:'讲河灯故事',reason:'把我见过的习俗讲给同伴'}
 }
 if(s.order==='让工匠传授手艺'&&a.tribe&&a.hand?.used){
  if(!a.tutoring||a.tutoring.source!==s.id){
   a.tutoring={by:s.by,source:s.id,until:w.t+96,from:a.tribe,at:w.t}
   rememberTale(w,a,s.by,'智慧',s.id,a.tribe)
   if(w.river.schema>=14)announce(w,a)
   else log(w,a.name+'应约示范自己用过的工具。旁人还要亲手做出和用过。',a.id,'testimony',a.p)
  }
  if(a.tool?.wear>0&&dist(a.p,s.p)<=1)return {a,e:z.e,action:'示范手艺',target:a.p,reason:'把用过的工具展示给附近的人'}
  if(a.tool?.wear>0&&tile(w,s.p)>=3&&tile(w,s.p)<7)return {a,e:z.e,action:'前往授艺',target:s.p,reason:'我愿意把手艺带给外地人'}
 }
 if(s.order==='让粮车先过桥'&&!a.bag&&!a.load&&w.traffic.bridges[z.target]&&w.traffic.points[z.target]?.queue.length)
  return {a,e:z.e,target:a.p,action:'给粮车让路',reason:'我愿意让运粮人先过'}
 if(['前往标记处探路','守住渡口','留意标记处的消息'].includes(s.order)&&tile(w,s.p)>=3)
  return {a,e:z.e,target:s.p,action:s.order,reason:'听过传话，愿意亲自去看看'}
}
export function rememberTale(w,a,by,aspect,source,origin){
 if(!a||a.dead||a.kind!=='human')return
 const key=by+'-'+origin+'-'+aspect
 if(a.legend?.key===key)return
 a.legend={key,by,aspect,source,origin,at:w.t}
 if(!w.river.shrines[key])w.river.shrines[key]={key,by,origin,aspect,t:w.t,who:a.id,source}
}
export function testify(w,a,b){
 if(!w.river||b.kind!=='human'||b.dead||a.dead||dist(a.p,b.p)>2)return
 if(a.legend&&(!b.legend||b.legend.at<w.t-120)&&a.legend.at<w.t&&perception(w,b,a.legend.by).trust>=45)
  rememberTale(w,b,a.legend.by,a.legend.aspect,a.legend.source,a.legend.origin)
 if(publicRites(w))return
 const tale=a.festival
 if(!tale||tale.since>=w.t||b.food<42||!a.tribe||!b.tribe||b.festival?.origin===tale.origin)return
 // A traveller can introduce a different version of an existing festival.
 // Hosts remember their home custom, and choose whether to keep the guest's.
 if(b.customs?.[tale.origin]||b.festival&&b.festival.since>w.t-48)return
 const tie=b.links?.[a.id],taste=(b.trait==='探索'?.20:b.trait==='互助'?.1:0)
 if((tie?.hate||0)>20||hash(w.seed+Math.floor(w.t/96),a.id,b.id)>Math.min(.94,(b.festival?.24:.59)+taste+(tie?.trust||0)/420))return
 if(b.festival)(b.customs??={})[b.festival.origin]=b.festival
 b.festival={origin:tale.origin,since:w.t,taughtBy:a.id,count:0}
 if(tale.taughtBy&&tale.taughtBy!==b.id&&a.tribe!==tale.origin&&tale.count&&tale.last>=w.river.age.start&&b.tribe!==tale.origin){
  if(record(w,tale.origin,'习俗',a.id,1,{to:a.tribe,pupil:b.id,learned:tale.since,practiced:tale.last}))
   log(w,a.name+'过过河灯节，又把家乡以外学来的做法教给了'+b.name+'。',a.id,'ritual',a.p)
 }
}
function rite(w,a){
 const r=w.river
 if(!a.tribe||a.dead||a.kind!=='human'||a.age<36)return
 if(!publicRites(w)&&!a.festival&&a.food>=60&&a.bag&&a.memory.some(m=>m.k==='water'&&!m.source))
  a.festival={origin:a.tribe,since:w.t,count:0}
 if(!publicRites(w)&&a.festival&&a.food>=48&&hash(w.seed+a.id,w.t,2)<.73){
  a.festival.count++
  a.festival.last=w.t
  if(a.festival.count===1)log(w,a.name+'在水边传起了河灯节的故事。',a.id,'ritual',a.p)
 }
 const l=a.legend
 if(!l)return
 const g=r.gods[l.by],f=perception(w,a,l.by)
 const old=a.religion
 if(old&&(f.trust<30||old.key!==l.key)){
  delete r.gods[old.by].followers[a.id]
  delete r.age.gods[old.by]?.book.追随?.[a.id]
  delete r.age.civs[old.origin]?.book.传统?.[a.id]
  clearSlot(a,'religion')
 }
 if(f.trust<43||a.food<40||a.hp<35||hash(w.seed,w.t,a.id)>Math.min(.94,f.trust/80))return
 const p=a.religion??={key:l.key,by:l.by,origin:l.origin,aspect:l.aspect,first:w.t,times:0}
 if(p.last===w.t)return
 p.last=w.t;p.times++
 if(!g.rites[p.key+':'+a.id]){
  g.rites[p.key+':'+a.id]=true;g.legend[p.aspect]++
  log(w,a.name+'自愿参加'+g.name+'的'+p.aspect+'祭礼。',a.id,'ritual',a.p)
 }
 if(p.era!==r.age.number){p.era=r.age.number;p.inEra=0;p.renewed=w.t}
 p.inEra++
 if(p.times>=3&&p.last-p.first>=72){
  g.followers[a.id]=w.t
  if(p.inEra>=3&&p.last-p.renewed>=72){
   record(w,p.origin,'传统',a.id,1,{by:l.by,key:p.key})
   record(w,g.id,'追随',a.id,1,{origin:p.origin},true)
  }
 }
}
export function reward(w,g,aspect,key,benefit,by){
 if(!benefit||g.trophies[key])return false
 g.trophies[key]={t:w.t,aspect,benefit,by}
 g.actions[aspect]++;earn(w,g,4,'事迹 · '+aspect)
 record(w,g.id,'事迹',key,1,{aspect,benefit},true)
 return true
}
export function devotion(w,actors,nearby){
 const r=w.river
 if(!r?.gods||r.play==='sandbox')return
 for(const g of Object.values(r.gods)){
  if(w.t%12===0)earn(w,g,1+Math.min(3,Math.floor(Object.keys(g.followers).length/8)))
  for(const [id,t]of Object.entries(g.followers)){
   const a=person(w,id)
   if(w.t-t>144||!a||a.dead||a.religion?.by!==g.id){
    delete g.followers[id];delete r.age.gods[g.id]?.book.追随?.[id]
    if(a?.religion?.by===g.id)delete r.age.civs[a.religion.origin]?.book.传统?.[id]
   }
  }
 }
 for(const a of actors){
  if(a.kind!=='human'||a.dead)continue
  if(a.message)for(const b of nearby(a))listener(w,a,b)
  if(w.t%48===0)rite(w,a)
 }
 if(w.t%48===0)for(const g of Object.values(r.gods)){
  const stats=r.age.gods[g.id]
  if(!stats?.book.追随||!r.age.rules.flocks)continue
  const regions={}
  for(const id of Object.keys(stats.book.追随)){
   const a=person(w,+id)
   if(a?.tribe&&!a.dead&&a.religion?.by===g.id&&a.religion?.last>=w.t-96)
    regions[a.tribe]=(regions[a.tribe]||0)+1
  }
  // A single convert travelling through a settlement cannot create a congregation.
  stats.book.教区=Object.fromEntries(Object.entries(regions).filter(([,n])=>n>=3))
 }
}
export function divineView(w){
 const r=w.river
 if(!r?.gods)return
 const g=r.gods[1]
 return {power:g.power,spent:g.spent,income:g.income,apostle:g.apostle,aspects:aspects(g),ledger:g.ledger.slice(-10),
  miracles:g.miracles.slice(-8).map(x=>({id:x.id,t:x.t,name:x.name,p:x.p,amount:x.amount,paid:x.paid,ended:x.ended,...(x.credit?{credit:x.credit}:{})})),
  oracles:g.oracles.slice(-5).map(x=>publicOracle(w,x)),faith:Object.keys(g.followers).length,
  insights:Object.keys(g.insights).map(Number).filter(id=>revealed(w,id))}
}
