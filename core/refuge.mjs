import {bite} from './bread-trail.mjs'
import {applied,resultOf} from './field-notes.mjs'
// A traveller discovers that the supply they actually set out for has gone.
// Neither an old receipt nor a friend's visible bag guarantees a meal.
import {dist,valid} from './web/land.js'
import {log,run} from './rules.mjs'
import {relation,bond} from './social.mjs'
import {register} from './inquiry.mjs'
import {ring} from './expedition.mjs'

const actions=['求助','回仓','回营','沿水','搜寻']
const flags=['carrier','depot','home','bank','hurt','starved','foreign']
const labels=['看见带粮者','记得本村粮仓','记得住处','知道水边小路','已受伤','饥饿难耐','曾投靠异地粮仓']
const states=Array.from({length:128},(_,i)=>Object.fromEntries(flags.map((k,b)=>[k,!!(i&1<<b)])))
const index=x=>flags.reduce((v,k,b)=>v+(x[k]?1<<b:0),0)
const available=(s,k)=>k==='搜寻'||s[flags[actions.indexOf(k)]]
const decide=(s,list)=>list.find(k=>available(s,k))||'搜寻'
const init=x=>x.hurt?['回营','回仓','求助']:['求助','回仓','回营','沿水']
export const firstRefuge={name:'扑空后再找补给',code:init.toString(),id:0,table:states.map(s=>decide(s,init(s)))}
const current=(w,a)=>w.river.versions[a.refuge?.v]||firstRefuge
export function compileRefuge(code,receipt=null){
 if(typeof code!=='string'||!code.trim()||code.length>3000)throw Error('请把断粮后的行动写成简短同步函数')
 const out=run('xs=>xs.map(x=>('+code+'\n)(x))',states)
 if(!Array.isArray(out)||out.length!==states.length)throw Error('退路程序缺少决策')
 return out.map((answer,i)=>{
  const choices=typeof answer==='string'?[answer]:answer
  if(!Array.isArray(choices)||!choices.length||choices.length>(receipt?16:5)||choices.some(k=>!actions.includes(k)))throw Error('退路只能是求助、回仓、回营、沿水或搜寻')
  const order=[...new Set(choices)]
  // Repeated preferences are idempotent. Keep the original order and
  // still reject every unknown action, including those after a repeat.
  if(receipt&&order.length!==choices.length)receipt.repeated=(receipt.repeated||0)+1
  return decide(states[i],order)
 })
}
function sample(w,a,p,m){
 const r=a.refuge?.life===a.life?a.refuge:(a.refuge={life:a.life,v:0,attempts:[],count:0,meals:0})
 const row={p,t:w.t,at:a.p,seen:m.t,known:m.stock,source:m.source||0,foreign:!!(m.clan&&m.clan!==a.tribe),
  food:Math.floor(a.food),hp:a.hp,v:r.v,choices:[]}
 ring(r.attempts,row,5)
 r.count++
 return row
}
export function findEmpty(w,a,p,m){
 if(w.fixedRoutines||a.dead||a.kind!=='human'||a.food>=36||a.bag||a.guide||a.goal!==p||
  !m?.stock||m.building!=='store'||w.t-m.t<4||a.act!=='取粮'&&a.resupply?.dest!==p)return
 const old=a.refuge?.attempts.at(-1)
 if(old&&a.refuge.life===a.life&&w.t-old.t<6)return
 if(old&&a.refuge.life===a.life&&old.end==null)finish(w,a,a.refuge,old,'再度扑空')
 sample(w,a,p,m)
}
function finish(w,a,s,r,outcome){
 r.end=w.t;r.outcome=outcome;r.left=Math.floor(a.food);r.where=a.p;r.last=a.act
 if(outcome==='得到食物')s.meals++
 const route=r.choices.at(-1)
 if(route?.goal!=null)resultOf(w,route.v,a.p,outcome)
}
function episode(w,a){
 const s=a.refuge,r=s?.attempts.at(-1)
 if(!r||r.end!=null||s.life!==a.life||w.fixedRoutines)return
 if(a.dead)return finish(w,a,s,r,'途中死亡')
 if(a.food>=36||a.bag>0)return finish(w,a,s,r,'得到食物')
 if(w.t-r.t>=42)return finish(w,a,s,r,'仍未得到食物')
 return r
}
export function reviewJourney(w,a){episode(w,a)}
function options(w,a,r,others){
 const destinations={},rejected=r.choices.filter(c=>c.closed&&c.closed!=='办法改变').map(c=>c.goal)
 const allow=p=>valid(p)&&p!==r.p&&!rejected.includes(p)&&dist(a.p,p)>1&&dist(a.p,p)<=32
 if(allow(a.home))destinations.回营={p:a.home}
 let score=-Infinity
 for(const b of others){
  if(b.kind!=='human'||b.dead||b===a||!b.bag||dist(a.p,b.p)>(a.sight||4)||r.choices.some(c=>c.id===b.id&&c.closed))continue
  const x=relation(a,b)
  if(x.trust<30||x.hate>=35)continue
  const n=x.trust+x.friend*.4-3*dist(a.p,b.p)
  if(n>score){score=n;destinations.求助={p:b.p,id:b.id,life:b.life}}
 }
 let bank=Infinity,store=Infinity
 for(const m of a.memory){
  if(m.source||w.t-m.t>240||!allow(m.p))continue
  const d=dist(m.p,a.p)
  if(m.k==='water'&&d<bank){bank=d;destinations.沿水={p:m.p}}
  if(m.k==='house'&&m.building==='store'&&a.tribe&&m.clan===a.tribe&&w.t-m.t>18&&d<store){
   store=d;destinations.回仓={p:m.p}
  }
 }
 // Dated receipts are personal. Do not consult present stocks, ownership or
 // map edits outside the traveller's vision.
 for(const m of a.receipts||[]){
  if(w.t-m.t>288||!allow(m.p)||dist(a.p,m.p)>=store||
    a.memory.some(z=>z.k==='house'&&z.p===m.p&&(!z.stock&&w.t-z.t<=18||z.clan&&z.clan!==a.tribe)))continue
  store=dist(a.p,m.p);destinations.回仓={p:m.p}
 }
 return destinations
}
const reasons={回营:'在外面扑空了，回熟悉的住处找人',求助:'看见有人背着口粮，上前求助',沿水:'到记得的水边再找找',回仓:'旧消息靠不住，回曾经领粮的地方看看'}
export function refugePlan(w,a,e,others){
 const r=episode(w,a)
 if(!r||a.guide||a.duty||e.action||a.food>=36||a.bag)return
 const v=current(w,a)
 let last=r.choices.at(-1)
 if(last&&!last.closed){
  const d=last.goal==null?0:dist(a.p,last.goal)
  if(last.v!==v.id)last.closed='办法改变'
  else if(last.how==='搜寻'){if(w.t-last.t<4)return;last.closed='再作打算'}
  else if(last.id){
   const b=others.find(b=>b.id===last.id&&b.life===last.life&&!b.dead&&b.bag&&dist(a.p,b.p)<=(a.sight||4))
   if(b&&w.t-last.t<=6)last.goal=b.p
   else last.closed='没能追上'
  }else if(d<=1)last.closed='到达'
  else if(d<last.best){last.best=d;last.nearer=w.t}
  else if(w.t-last.nearer>5)last.closed='受阻'
 }
 if(!last||last.closed){
  if(r.choices.length>=8)return
  const dest=options(w,a,r,others)
  const facts={carrier:!!dest.求助,depot:!!dest.回仓,home:!!dest.回营,bank:!!dest.沿水,
   hurt:a.hp<62,starved:a.food<18,foreign:r.foreign}
  const i=index(facts),how=v.table[i],q=dest[how]
  last={t:w.t,at:a.p,i,v:v.id,how}
  r.choices.push(last)
  if(!q)return
  if(v.id)applied(w,v.id,a.p,'重新选路，'+how)
  Object.assign(last,{goal:q.p,id:q.id,life:q.life,best:dist(a.p,q.p),nearer:w.t})
 }
 return {a,e,action:last.how==='求助'?'求助':'寻路 · '+last.how,target:last.goal,returning:last,emergency:true,reason:reasons[last.how]}
}
export function askMeal(w,a,x){
 if(!x.id||x.closed||a.food>=36||a.bag)return
 const b=w.people[x.id-1]
 if(!b||b.dead||b.life!==x.life||dist(a.p,b.p)>1)return
 const opinion=relation(b,a)
 // The traveller sees the bag. Only the owner can decide to give it away.
 const willing=opinion.hate<32&&(opinion.family||opinion.trust>=54||b.trait==='互助'&&opinion.trust>=30)
 const give=b.bag>0&&!b.duty&&!b.guide&&!b.exchange&&!b.load&&b.food>=54&&willing
 if(give){
  b.bag--;a.food=Math.min(100,a.food+44);bite(w,a,'分粮',a.p,b)
  bond(w,a,b,10,15,-4,'断粮时施以援手')
  x.closed='分到口粮'
 }else x.closed='对方没有给粮'
 x.closedAt=w.t
 log(w,a.name+'向'+b.name+'求助，'+x.closed,a.id,'supply',a.p)
}

export function refugeJob(w,a){
 const s=a?.refuge,r=s?.attempts.at(-1)
 if(!r||s.life!==a.life||a.dead||a.guide||a.kind!=='human'||w.fixedRoutines||r.model!=null||w.t-r.t>72||
  r.outcome==='得到食物'||!r.choices.some(x=>x.i&15)||s.pause>w.t)return
 return {role:'退路',t:r.t,id:a.id,life:a.life,v:s.v,tribe:a.tribe||0,impact:Math.min(69,23+(r.food<=18?19:0)+Math.floor((100-r.hp)/4)+Math.min(12,r.known))}
}
function check(w,j){
 const a=w.people[j.id-1],s=a?.refuge,r=s?.attempts.at(-1)
 if(!a||a.dead||a.life!==j.life||a.guide||s?.life!==a.life||j.t!==r?.t||j.v!==s.v||r.model!=null||w.t-j.t>72)
  throw Error('求助者或当时的处境已经改变，这次沿用旧办法')
 return a
}
import {previousHelp} from './meal-circle.mjs'
export function refugePrompt(w,j){
 const a=check(w,j),v=current(w,a)
 const history=a.refuge.attempts.map(e=>({at:e.t,age:e.t-e.seen,food:e.food,hp:e.hp,heard:e.known,found:0,
  choices:e.choices.map(x=>({x:states[x.i],how:x.how,closed:x.closed,prior:v.table[x.i]})),outcome:e.outcome||'仍在找食物'}))
 return ['你只扮演虚构世界的一位旅人。你去领粮却发现仓空，身上没有粮食，眼下看不到现成食物。依据自己的经历改写应急决策程序 x=>按先后排列的行动字符串数组。五种行动只有 求助（靠近看得见的带粮者，对方有权拒绝）、回仓（回访以前领过粮的地方，库存未知）、回营（到自己的住处）、沿水（去记得的水边）、搜寻（留在附近探索）。x 的布尔值 carrier、depot、home、bank 代表前四种行动是否有线索，hurt 是受伤，starved 是非常饥饿，foreign 是扑空的粮仓属于别村。无法执行的会跳过，搜寻始终可做。不要创造食物或使用未知情况。当前首选见 prior。必须在至少一次真实扑空的已遭遇情形中改变第一项可行动作。只输出 JSON {"name":"简短中文名","why":"第一人称解释新做法","code":"x=>..."}，函数只能返回一个或多个上述动作。',JSON.stringify({name:a.name,trait:a.trait,prior:v.code,history,...(a.assistance?{路上实际求助:previousHelp(a,w.t-168)}:{})})]
}
export function refugeDiff(v,prior=firstRefuge){
 const all=states.length,rows=[],used=new Set()
 let changed=0
 const example=(i,t)=>{
  if(used.has(i)||prior.table[i]===v.table[i])return
  used.add(i)
  rows.push({case:labels.filter((_,b)=>i&1<<b).join('，')||'没有可靠线索',t,before:prior.table[i],after:v.table[i]})
 }
 for(const c of v.cases)example(c.i,c.t)
 const observed=rows.length
 for(let i=0;i<all;i++)if(prior.table[i]!==v.table[i]){changed++;if(rows.length<3)example(i)}
 return {all,changed,observed,examples:rows.slice(0,3)}
}
export function acceptRefuge(w,j,reply,x){
 const a=check(w,j),s=a.refuge,prior=current(w,a)
 const receipt=w.river.schema>=48?{}:null
 const table=compileRefuge(reply.code,receipt)
 const format=receipt?.repeated?'已合并 '+receipt.repeated+' 种情形中的重复行动，首选顺序不变。':''
 if(format)x.clarified=format
 const cases=s.attempts.slice().reverse().flatMap(e=>e.choices.map(c=>({i:c.i,t:c.t})))
 const change=refugeDiff({cases,table},prior)
 const v=register(w,{kind:'退路',owner:a.id,life:a.life,tribe:a.tribe||0,name:String(reply.name||'应急办法').slice(0,24),
  why:format+String(reply.why||'先保住性命').slice(0,140-format.length),code:reply.code,source:'DeepSeek',parent:prior.id,
  table,cases,adopted:!!change.observed,trigger:j.t})
 x.codeVersion=v.id;x.adopted=v.adopted
 if(!v.adopted)x.reason='在亲自遇到的情形中，第一步仍然相同'
 else s.v=v.id
}
export function finishRefuge(w,j){
 const a=w.people[j.id-1],s=a?.refuge,r=s?.attempts.at(-1)
 if(s&&r?.t===j.t&&a.life===j.life&&s.life===a.life){r.model=w.t;s.pause=w.t+72}
}
export function viewRefuge(a){
 const s=a.refuge
 if(!s||s.life!==a.life)return
 return {count:s.count,v:s.v,meals:s.meals,attempts:s.attempts.map(e=>({...e,choices:e.choices.map(c=>({
  ...c,observed:labels.filter((_,b)=>c.i&1<<b)}))}))}
}
