import {applied,resultOf} from './field-notes.mjs'
// Copper is a finite inclusion in rock. A vein is not a renewable item. A
// furnace here is a stylised one-hour experiment, paid for even when it fails.
import {dist,hash,tile,near,season,item,valid} from './web/land.js'
import {terrain,ground} from './atlas.mjs'
import {usedTechnology} from './ages.mjs'
import {relation} from './social.mjs'
import {ring} from './expedition.mjs'
import {log,run} from './rules.mjs'
import {register} from './inquiry.mjs'

export function deposit(w,p){
 if(!(w.river?.schema>=12)||!valid(p))return 0
 const land=terrain(w,p)
 if(land<4||land===7||land>=14)return 0
 const f=hash(w.seed+9019,p)
 // A few scattered surface nodules can be carried by the river. True seams
 // are concentrated in the eastern ridges in the two-bank start.
 const stock=land===13?4+Math.floor(f*4):land===6&&f<.52?3:land===8&&f<.18?2:f<.067?1:0
 return Math.max(0,stock-(w.river.copper?.mined[p]||0))
}
export function oreSite(w,p){
 if(!(w.river?.schema>=12))return
 const mined=w.river.copper?.mined[p]||0
 const present=item(w,p)==='rock'
 if(!present&&!mined)return
 const ore=deposit(w,p)
 return {ore,mined,present,next:present?null:w.used[p]}
}
const book=w=>w.river.copper??={mined:{},events:[],found:0,trials:0,made:0,uses:0,observed:0,learned:0,timber:0}
const personal=a=>a.smith&&a.smith.life===a.life?a.smith:(a.smith={life:a.life,ore:0,made:0,uses:0,lost:0,v:0,lessons:[],attempts:[],charges:0})
const event=(w,a,kind,row)=>{
 const f=book(w)
 const v={t:w.t,p:a.p,id:a.id,life:a.life,name:a.name,g:a.tribe||0,kind,...row}
 ring(f.events,v,56)
 return v
}
function words(w,a,text){
 a.stories.unshift([w.t,text]);a.stories.length=Math.min(18,a.stories.length)
 log(w,a.name+text+'。',a.id,'copper',a.p)
}
export function sampleOre(w,a,p){
 if(a.dead||a.kind!=='human'||a.p!==p||item(w,p)!=='rock'||a.smith?.ore>=2)return
 const q=deposit(w,p)
 if(!q)return
 const f=book(w),s=personal(a)
 f.mined[p]=(f.mined[p]||0)+1;f.found++;s.ore++
 s.recent={p,t:w.t,land:ground(w,p).name,left:q-1}
 if(!s.first){
  s.first={p,t:w.t}
  event(w,a,'发现',{land:s.recent.land,left:q-1})
  if(f.found===1||f.found<20)words(w,a,'在'+s.recent.land+'敲下的石头里发现了带绿色斑纹的矿石')
 }
}
const flags=['wet','hills','rich','burnt','taught']
const states=Array.from({length:32},(_,i)=>Object.fromEntries(flags.map((k,n)=>[k,!!(i&(1<<n))])))
const index=x=>flags.reduce((n,k,i)=>n|(x[k]?1<<i:0),0)
const costs={浅炉:1,风炉:2,厚炭:3}
const names=Object.keys(costs)
const formula=x=>x.burnt?'风炉':'浅炉'
export const kindling={id:0,name:'少烧一捆柴试试',code:formula.toString(),table:states.map(formula)}
export function furnaceTable(code){
 if(typeof code!=='string'||!code.trim()||code.length>2200)throw Error('炉法须是单个同步函数')
 const rows=run('xs=>xs.map(x=>('+code+'\n)(x))',states)
 if(!Array.isArray(rows)||rows.length!==states.length||rows.some(k=>!names.includes(k)))throw Error('只能选浅炉、风炉或厚炭')
 return rows
}
function situation(w,a){
 const land=terrain(w,a.p)
 const wet=land===9||season(w.t)==='春'&&(land===8||near(a.p).some(q=>tile(w,q)<3))
 const hills=land===13||land===6||land===10
 const s=a.smith
 const tries=s.attempts.filter(x=>x.wet===wet&&x.hills===hills)
 const lesson=s.lessons.findLast(x=>x.wet===wet&&x.hills===hills&&w.t-x.t<360)
 const burnt=tries.some(x=>!x.ok)
 const i=index({wet,hills,rich:a.wood>=3,burnt,taught:!!lesson})
 return {i,tries,lesson,wet,hills}
}
function choose(w,a,x){
 const s=a.smith,program=w.river.versions[s.v]
 const tried=k=>x.tries.findLast(v=>v.stove===k)
 const order=[]
 if(program?.kind==='炉法')order.push(program.table[x.i])
 const demonstrated=x.lesson
 if(demonstrated)order.push(demonstrated.stove)
 const first=!x.tries.length&&a.trait==='探索'&&a.wood>=2?'风炉':kindling.table[x.i]
 const all=[...order,first,...names]
 // A witness can suggest a recipe. Their demonstration never makes the
 // listener a smith, and a personal failure overrides any recommendation.
 const possible=[...new Set(all)].filter(k=>tried(k)?.ok!==false)
 const candidates=possible.filter(k=>costs[k]<=a.wood)
 const best=candidates.find(k=>tried(k)?.ok)||candidates[0]
 if(!best)return
 if(!tried(best)?.ok&&possible[0]!==best&&(program||demonstrated)&&a.wood<costs[possible[0]]&&a.memory.some(m=>m.k==='tree'))return
 // Do not give a mentor credit if this person already knows the technique
 // or would have made the same choice without observing the demonstration.
 const control=x.i&15
 const unaided=[program?.table[control],first,...names].find(k=>k&&costs[k]<=a.wood&&tried(k)?.ok!==false)
 const learned=best===demonstrated?.stove&&!tried(best)?.ok&&unaided!==best
 return {stove:best,teacher:learned?demonstrated.id:0,unaided:unaided||'备柴',
  witness:demonstrated?.t,rule:program?.table[x.i]===best?program.id:0}
}
// Prospectors choose a seam only after seeing or using ore. The choice is
// limited to stones they can see this hour. Food, enemies and duties preempt it.
export function prospect(w,a,z,others){
 const s=a.smith
 if(!s||s.life!==a.life||a.dead||a.kind!=='human'||a.project||a.duty||a.guide||a.load||
    z.policyChoice||z.emergency||z.guided||z.foe||z.crafting||z.farmJob||z.research||z.e?.action)return z
 if(s.ore)return forgePlan(w,a,z,others)
 if(a.stone>=6||a.age<40||a.hp<60||a.food<62||a.water<45||s.charges>2)return z
 if(z.action!=='采石'&&!(z.action==='探索'&&s.uses&&s.charges===0))return z
 let chosen,score=-Infinity
 for(const m of a.memory){
  if(m.k!=='rock'||m.t!==w.t||m.source||dist(a.p,m.p)>(a.sight||4))continue
  const units=deposit(w,m.p)
  if(!units)continue
  const value=(s.uses?4:1)+Math.min(3,units)-dist(a.p,m.p)-ground(w,m.p).march*.5
  if(value>score&&value>=-1){score=value;chosen=m.p}
 }
 if(chosen==null||z.target===chosen)return z
 return {...z,action:'采石',target:chosen,reason:s.uses?'上回铜箍多带回了材料，试试眼前的矿石':'认出了见过的绿斑，敲一块试试'}
}
export function forgePlan(w,a,z,others){
 if(!a.smith?.ore||a.smith.life!==a.life||a.smith.charges||a.age<40||a.dead||a.food<61||a.hp<58||a.water<40||
  a.guide||a.project||a.duty||a.hand?.job||!a.hand?.made||a.load||a.smith.pause>w.t||
  z.policyChoice||z.emergency||z.guided||z.foe||z.crafting||z.farmJob||z.research||z.e?.action||
  !['采木','采石','探索','建造','觅食'].includes(z.action))return z
 const x=situation(w,a),choice=choose(w,a,x)
 if(!choice){
  if(a.wood<3){
   let tree
   for(const m of a.memory)if(m.k==='tree'&&(!tree||dist(m.p,a.p)<dist(tree.p,a.p)))tree=m
   if(tree)return {...z,target:tree.p,action:'采木',reason:'矿石还在，得再备一点柴'}
  }
  return z
 }
 const reason=choice.rule?'按修订的炉法试一次':choice.teacher?'照着亲眼看过的炉子再做一遍':x.tries.some(r=>r.stove===choice.stove&&r.ok)?'上次这样炼出了铜':x.tries.length?'上次没有出铜，换一座炉试试':'试试石头里的绿色斑纹能不能烧出东西'
 return {...z,target:a.p,action:'试炼山铜',reason,forge:{...choice,i:x.i},nearby:others}
}

// A result can be seen only nearby. No mineral coordinates or private memories
// are copied. Each observer still needs ore, fuel and a working tool tradition.
function watch(w,student,teacher,row){
 if(student===teacher||student.kind!=='human'||student.age<12||student.dead||dist(student.p,teacher.p)>2)return
 const r=relation(student,teacher)
 if(r.hate>=40||r.trust<30||r.trust+(student.trait==='探索'?12:student.trait==='互助'?8:0)<hash(w.seed+student.id,teacher.id,w.t)*64)return
 const s=personal(student)
 if(s.lessons.some(x=>x.id===teacher.id&&x.stove===row.stove&&w.t-x.t<96))return
 ring(s.lessons,{t:w.t,id:teacher.id,life:teacher.life,stove:row.stove,hills:row.hills,wet:row.wet},5)
 book(w).observed++
}
function result(stove,x){
 // Local material rules, deliberately simple. Nobody sees failed recipes in
 // other villages. An apprentice only receives successful demonstrations.
 if(stove==='浅炉')return x.hills&&!x.wet
 if(stove==='风炉')return !x.wet
 return stove==='厚炭'
}
export function smelt(w,z){
 const {a,forge,nearby}=z,s=a.smith
 if(!(w.river?.schema>=12)||!s||!s.ore||s.life!==a.life||s.charges||a.dead||a.p!==z.target||!a.hand?.made||a.kind!=='human')return
 const x=situation(w,a),cost=costs[forge.stove]
 if(!cost||a.wood<cost||forge.i!==x.i)return
 const f=book(w)
 f.trials++;f.timber+=cost
 a.wood-=cost;s.ore--
 const ok=result(forge.stove,x),lesson=x.lesson
 const instructor=forge.teacher&&lesson&&lesson.id===forge.teacher&&lesson.stove===forge.stove?lesson.id:0
 const trial=event(w,a,ok?'出铜':'未成',{ok,land:ground(w,a.p).name,wet:x.wet,hills:x.hills,cost,
  i:x.i,stove:forge.stove,teacher:instructor,v:forge.rule,wood:a.wood+cost,...(instructor?{seen:forge.witness}:{} )})
 if(forge.rule){
  applied(w,forge.rule,a.p,'用 '+cost+' 份木料点燃'+forge.stove)
  resultOf(w,forge.rule,a.p,ok?'炼成一只铜箍':'开炉失败')
 }
 ring(s.attempts,{...trial,unaided:forge.unaided},8)
 if(!ok){
  s.lost++
  if(s.lost<=2)words(w,a,'用掉一块矿石和'+cost+'份木料，'+forge.stove+'只剩下黑渣')
  return
 }
 f.made++;s.made++;s.charges=6;s.teacher=instructor;s.origin=trial
 if(instructor)f.learned++
 for(const b of nearby||[])watch(w,b,a,trial)
 if(s.made===1||instructor){
  const teacher=instructor?w.people[instructor-1]:null
  words(w,a,(teacher?'学着'+teacher.name+'的动作，':'')+(s.made===1?'第一次':'')+'用'+forge.stove+'炼出山铜，做成了工具上的护箍')
 }
}
// Only an extra unit that actually fits in the carrier's inventory counts.
// The fitting is useful for six loads, not a permanent productivity buff.
export function reinforce(w,a,k,gained){
 const s=a.smith
 if(!(w.river?.schema>=12)||!s?.charges||s.life!==a.life||!a.tool?.left||!gained||w.noToolEffect)return
 const key=k==='tree'?'wood':'stone'
 if(a[key]>=(k==='tree'?9:6))return
 a[key]++;s.charges--;s.uses++
 const f=book(w);f.uses++
 const teacher=s.teacher||0
 const used=event(w,a,'增产',{material:key,teacher,stove:s.origin.stove,from:s.origin.t,v:s.origin.v})
 if(!s.last||s.last.from!==used.from){
  if(s.uses===1)words(w,a,'第一次用铜箍加固的工具，多带回一份'+(k==='tree'?'木料':'石料'))
  used.first=true
 }
 s.last=used
 usedTechnology(w,a.tribe,'铜作',a.id,1,a.role||k,true,teacher,w.river.schema>=13?{site:a.p,delivered:1}:null)
}
export function furnaceJob(w,a){
 const s=a.smith
 if(!(w.river?.schema>=12)||!s||s.life!==a.life||a.dead||a.guide||a.project||s.cooldown>w.t)return
 const last=s.attempts.at(-1)
 if(!last||last.ok||last.reviewed||w.t-last.t>144)return
 return {role:'炉法',t:last.t,id:a.id,tribe:a.tribe||0,life:a.life,v:s.v,impact:25+Math.min(s.lost*3,14)}
}
function check(w,j){
 const a=w.people[j.id-1],now=a&&furnaceJob(w,a)
 if(!now||now.t!==j.t||now.life!==j.life||now.v!==j.v||now.tribe!==j.tribe)throw Error('试炉人或最近一次试验已经改变')
 return a
}
export function forgePrompt(w,j){
 const a=check(w,j),s=a.smith,prior=w.river.versions[s.v]||kindling
 return ['你是虚构世界的制器者。仅据亲自经历改写下次试验的选炉程序，返回 JSON {"name":"中文短名","why":"第一人称，指出上次何处失败","code":"x=>..."}。只允许同步函数。x 只有五个布尔量 wet潮湿、hills山地或旱地、rich有三份木料、burnt在相似环境试炼失败过、taught当面看过相似环境下的成功例子。返回单个字符串 浅炉、风炉、厚炭，分别花 1、2、3 份木料，都消耗一块矿石。在至少一种亲自失败过的环境下改变做法。不可写入世界或自定结果。程序只是下一次试验的偏好，材料不足会延后，亲历的失败会使该办法暂时失去信任。',
  JSON.stringify({name:a.name,wood:a.wood,ore:s.ore,prior:prior.code,history:s.attempts.map(t=>({state:states[t.i],when:t.t,choice:t.stove,ok:t.ok,cost:t.cost})),lessons:s.lessons.map(({wet,hills,stove})=>({wet,hills,stove}))})]
}
const condition=i=>[states[i].wet?'潮湿':'干燥',states[i].hills?'高坡或旱地':'平地',states[i].rich?'柴足':'柴少',states[i].burnt?'曾失败':'初试',states[i].taught?'见过示范':'自学'].join('，')
export function furnaceDiff(v,prior=kindling){
 const examples=[],seen=new Set()
 let changed=0,observed=0
 for(const c of v.cases){
  if(seen.has(c.i)||v.table[c.i]===c.stove||c.ok||v.table[c.i]===prior.table[c.i])continue
  seen.add(c.i);observed++
  examples.push({case:condition(c.i),t:c.t,before:c.stove,after:v.table[c.i]})
 }
 for(let i=0;i<states.length;i++)if(prior.table[i]!==v.table[i]){
  changed++
  if(!seen.has(i))examples.push({case:condition(i),before:prior.table[i],after:v.table[i]})
 }
 return {all:states.length,changed,observed,examples:examples.slice(0,3)}
}
export function acceptFurnace(w,j,reply,entry){
 const a=check(w,j),s=a.smith,table=furnaceTable(reply.code),prior=w.river.versions[s.v]||kindling
 const cases=s.attempts.map(({t,i,stove,ok,wood})=>({t,i,stove,ok,wood}))
 const change=furnaceDiff({cases,table},prior)
 const adopted=!!(change.observed&&change.changed)
 const v=register(w,{kind:'炉法',owner:a.id,life:a.life,tribe:a.tribe||0,parent:prior.id,source:'DeepSeek',name:String(reply.name||'另试一炉').slice(0,24),why:String(reply.why||'调整用柴').slice(0,128),code:reply.code,table,cases,trigger:j.t,adopted})
 entry.codeVersion=v.id;entry.adopted=adopted
 if(adopted)s.v=v.id
 else entry.reason='没有改变亲历失败时的选炉方式'
}
export function finishFurnace(w,j){
 const a=w.people[j.id-1],s=a?.smith
 if(!s||a.life!==j.life||s.life!==j.life)return
 const attempt=s.attempts.find(x=>x.t===j.t)
 if(attempt){attempt.reviewed=w.t;s.cooldown=w.t+72}
}
export function furnaces(w){
 if(!(w.river?.schema>=12))return
 const {mined,events,...rest}=w.river.copper||{mined:{},events:[],found:0,trials:0,made:0,timber:0,learned:0,uses:0,observed:0}
 return {...rest,sites:Object.keys(mined).length,events:events.slice().reverse().filter(e=>e.kind!=='增产'||e.first).slice(0,15)
   .map(({i,v,life,wood,reviewed,...e})=>e)}
}
