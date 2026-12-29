// The resident can change *when to stop*, never the physical response of a
// shoal. Compile once in the existing sandbox. The clock only reads the table.
import {run,log} from './rules.mjs'
import {register} from './inquiry.mjs'
import {applied,resultOf} from './field-notes.mjs'
import {priceWalks} from './estuary-steps.mjs'

const keys=['deep','thin','dry','failed','proven','meal','costly','hungry']
const labels=['深湾','只余一尾','见过捕空','连番扑空','这招捕到过','另有食源','试捕费时','急需进食']
const inputs=Array.from({length:1<<keys.length},(_,i)=>Object.fromEntries(keys.map((k,j)=>[k,!!(i&1<<j)])))
const index=x=>keys.reduce((n,k,j)=>x[k]?n|1<<j:n,0)
const root=x=>x.thin&&(x.dry||x.failed&&!x.proven)&&(!x.hungry||x.meal)?'留鱼':
 x.meal&&(x.failed||x.costly&&!x.proven)?'转食':'试捕'
export const firstFisher={id:0,kind:'渔计',name:'掂量岸边的工夫',code:root.toString(),table:inputs.map(root)}
// A run of misses is evidence, but the fisher should compare the walk and
// the next cast before giving up a fishing spot for a distant meal.
const weigh=x=>x.thin&&(x.dry||x.failed&&!x.proven)&&(!x.hungry||x.meal)?'留鱼':
 x.meal&&x.costly&&(x.failed||!x.proven)?'转食':'试捕'
const measured={id:0,kind:'渔计',name:'估过脚程再收竿',code:weigh.toString(),table:inputs.map(weigh)}
export const fisherOrigin=(w,a)=>priceWalks(w,a)?measured:firstFisher
const current=(w,a)=>w.river.versions[a.fishing?.v]||fisherOrigin(w,a)
const enabled=(w,a)=>w.river?.schema>=20&&!w.fixedRoutines&&a?.kind==='human'&&!a.dead&&a.life===a.fishing?.life
const words=i=>labels.filter((_,j)=>i&1<<j).join('、')||'普通沙汊'

export function compileFisher(code,origin=firstFisher){
 if(typeof code!=='string'||!code.trim()||code.length>2700)throw Error('渔计需要一段简短的同步函数')
 const props=keys.map((k,j)=>k+':!!(i&'+(1<<j)+')').join(',')
 const out=run('xs=>xs.map(i=>('+code+'\n)({'+props+'}))',inputs.map((_,i)=>i))
 if(!Array.isArray(out)||out.length!==inputs.length)throw Error('渔计缺少决策')
 return out.map((way,i)=>{
  if(!['试捕','转食','留鱼'].includes(way))throw Error('渔计只能选择试捕、转食或留鱼')
  const x=inputs[i]
  // No imaginary alternative to eat. A hungry resident with no other food
  // also retains the option to catch the last fish, even under a bad rule.
  if(way==='转食'&&!x.meal||way==='留鱼'&&(!x.thin||x.hungry&&!x.meal))return origin.table[i]
  return way
 })
}
export function fishingChoice(w,a,x){
 const v=enabled(w,a)?current(w,a):fisherOrigin(w,a),i=index(x)
 const prior=w.river.versions[v.parent]||fisherOrigin(w,a)
 return {i,v:v.id,way:v.table[i],different:!!v.id&&prior.table[i]!==v.table[i]}
}
// A turn towards a known meal is a trial, not a meal. Leave the outcome
// open until the resident has actually eaten or lost the opportunity.
export function beginFishingChoice(w,a,row){
 if(!enabled(w,a)||!row)return
 if(row.v&&row.different)applied(w,row.v,a.p,row.way+' · '+words(row.i))
}
export function endFishingChoice(w,a,row,won,outcome){
 if(!enabled(w,a)||!row)return
 const s=a.fishing,all=s.decisions??=[]
 all.push({...row,end:w.t,won,outcome})
 if(all.length>12)all.shift()
 if(!row.v||!row.different)return
 const v=w.river.versions[row.v]
 if(!v||v.owner!==a.id||v.life!==a.life)return
 resultOf(w,v.id,a.p,outcome)
 // Interrupted trips and spared fish without a known alternative are
 // descriptive observations. They have no measured meal outcome.
 if(typeof won!=='boolean')return
 const n=v.follow
 n.done++
 if(won){n.fed++;n.losses=0}
 else n.losses++
 if(n.losses<2||s.v!==v.id)return
 n.withdrew=w.t
 s.v=v.parent||0
 s.pause=w.t+72
 const text='渔计「'+v.name+'」改过的判断连续两次没吃上饭，换回「'+current(w,a).name+'」'
 s.feedback={v:v.id,t:w.t,why:text}
 log(w,a.name+' · '+text,a.id,'supply',a.p)
 a.stories.unshift([w.t,text]);if(a.stories.length>18)a.stories.pop()
}
export function fisherDiff(v,prior=firstFisher){
 const changed=inputs.map((_,i)=>i).filter(i=>prior.table[i]!==v.table[i])
 const observed=new Map()
 for(const c of v.cases||[])if(prior.table[c.i]!==v.table[c.i])observed.set(c.i,c.t)
 const examples=[...new Set([...observed.keys(),...changed])].slice(0,3).map(i=>({
  case:words(i),before:prior.table[i],after:v.table[i],t:observed.get(i)}))
 return {all:inputs.length,changed:changed.length,observed:observed.size,examples}
}
// A different label for the same act (leaving a thin pool for food) is
// not a different meal decision. Require an actual failed fork in the road.
const changedMeal=(way,other)=>(way==='试捕')!==(other==='试捕')
const relevant=(w,a)=>a.fishing.decisions?.filter(c=>c.v===(a.fishing.v||0)&&w.t-c.end<=168&&
 inputs[c.i].meal&&typeof c.won==='boolean')||[]
const alternatives=c=>c.way==='试捕'?(inputs[c.i].thin?['转食','留鱼']:['转食']):['试捕']
function examples(cases){
 const groups=new Map()
 for(const c of cases){
  let row=groups.get(c.i)
  if(!row)groups.set(c.i,row={x:inputs[c.i],before:c.way,changeTo:alternatives(c),failures:[],successes:[]})
  row[c.won?'successes':'failures'].push(c.t)
 }
 return [...groups.values()].filter(x=>x.failures.length>x.successes.length)
}
export function fisherJob(w,a){
 if(!enabled(w,a)||a.guide||a.duty||a.project||a.fishing.pause>w.t||!a.fishing.decisions?.length)return
 const cases=relevant(w,a),bad=cases.filter(c=>!c.won),last=bad.at(-1)
 if(!last||last.end<=a.fishing.checked||w.t-last.end>72)return
 if(!examples(cases).length)return
 return {role:'渔计',id:a.id,life:a.life,t:last.end,p:last.p,tribe:a.tribe||0,v:a.fishing.v||0,
  impact:Math.min(60,18+6*bad.length+(a.food<18?12:0))}
}
function actor(w,job){
 const a=w.people[job.id-1],now=fisherJob(w,a)
 if(!now||['life','t','p','tribe','v'].some(k=>now[k]!==job[k]))throw Error('这次渔事的当事人、亲历或渔计已经变化')
 return a
}
export function fisherPrompt(w,job){
 const a=actor(w,job),s=a.fishing,v=current(w,a)
 const history=s.decisions.map(({i,t,way,won,outcome,end,method,left,food,estimate})=>({
  t,x:inputs[i],way,won,outcome,hours:end-t+1,method,left,food,estimate,prior:v.table[i]}))
 // "failed" belongs to the instant *before* a decision. The miss that
 // caused this review may have changed its value in the meantime.
 const misses=s.run?.life===a.life&&s.run.until>=w.t?s.run.n:0
 const now={failed:misses>=2,hungry:a.food<18||a.hp<42,dry:!!s.dry}
 const tests=examples(relevant(w,a)).map(e=>({...e,differsNow:Object.keys(now)
  .filter(k=>e.x[k]!==now[k]).map(k=>k+' 当时为 '+e.x[k]+'，现在为 '+now[k])}))
 const rejected=w.river.versions[s.feedback?.v]
 const feedback=rejected?.owner===a.id&&rejected?.life===a.life?{
  t:s.feedback.t,reason:s.feedback.why,attempt:rejected.code,
  answers:tests.map(e=>({at:e.failures,returned:rejected.table[index(e.x)],need:e.changeTo}))}:undefined
 return ['你是河谷居民，依据亲身经历改写渔计，判断何时收竿。回复 JSON {"name":"短标题","why":"引用一次亲历的时刻、原选择和改法","code":"x=>返回动作字符串"}。只写同步纯 JS 函数。'
  +'请逐条把 tests 里的完整 x 代入新代码。至少一组必须从 before 改为 changeTo 中的一个动作，并且总共改到的失败次数要多于改到的成功次数。failures 和 successes 列出作出选择的小时。尽量保留其他判断。'
  +'x 是出手以前的布尔条件。failed 表示在此之前已有至少两次接连失手，不含这一回！differsNow 对照的是事后状态，不要拿现在的 failed 代替当时的值。若有 feedback，先检查旧提交的实际返回值和拒绝理由，修正那个分支。'
  +'输入只有 '+keys.map((k,j)=>k+' '+labels[j]).join('，')+'。动作只能是字符串 试捕、转食、留鱼。没有别的食源不能转食。只剩一尾才能留鱼，急饿且没有别的食源时仍得试捕。转食和留鱼若都去找吃的，只算同一个选择。'
  +(priceWalks(w,a)?'history 里的 estimate 是当时的估计。fish 和 road 分别是预计捕到鱼、去别处取食要花的小时，priorCasts 和 wins 是此前同水域类型、同捕法的次数和渔获。估计只供你复盘，代码中只能读 x 的布尔条件。':'')
  +'试捕要一小时，做木叉或鱼篓另花一小时和一或两份木料。不能预知鱼是否上钩或别处的食物还在不在。不要声称未走的路一定成功。',
  JSON.stringify({name:a.name,trait:a.trait,previous:v.code,tests,now:{t:w.t,misses,...now},feedback,history})]
}
export function acceptFisher(w,job,reply,x){
 const a=actor(w,job),s=a.fishing,prior=current(w,a),table=compileFisher(reply.code,fisherOrigin(w))
 const cases=relevant(w,a).map(({i,t,won,way,outcome})=>({i,t,won,way,outcome}))
 const revised=cases.filter(c=>changedMeal(table[c.i],c.way))
 const bad=revised.filter(c=>!c.won).length,good=revised.length-bad
 // This checks support for an experiment. We cannot score actions that
 // were never taken as successes. Only later hours can verify the change.
 const adopted=bad>good
 if(!adopted){
  const trial=examples(cases)[0]
  const example=trial?'。第 '+trial.failures[0]+' 时 failed='+trial.x.failed+'，原选'+trial.before+'，提案返回'+table[index(trial.x)]+'，可改为'+trial.changeTo.join('或'):''
  x.reason=(bad?'改变的成功经历不少于失败经历，保留旧渔计':'没有改变亲历的失败选择')+example
 }
 const v=register(w,{kind:'渔计',name:String(reply.name||'岸边的取舍').slice(0,24),why:String(reply.why||'重新考虑何时收手').slice(0,160),
  owner:a.id,life:a.life,tribe:a.tribe||0,source:'DeepSeek',parent:prior.id,trigger:job.t,table,code:reply.code,
  cases,adopted,reject:x.reason,support:{bad,good},follow:{done:0,fed:0,losses:0}})
 x.codeVersion=v.id;x.adopted=adopted
 if(adopted)s.v=v.id
 else s.feedback={t:w.t,v:v.id,why:x.reason}
}
export function finishFisher(w,job){
 const a=w.people[job.id-1]
 if(!enabled(w,a)||a.life!==job.life||a.fishing.checked>=job.t)return
 a.fishing.checked=job.t
 a.fishing.pause=w.t+72
}
export function viewFisher(a){
 const s=a?.fishing
 if(!s||s.life!==a.life)return
 return {v:s.v||0,landed:s.landed,missed:s.missed,watched:s.watched,feedback:s.feedback,
  ...(s.foodRoads?{roads:s.foodRoads.slice(-3)}:{}),
  decisions:(s.decisions||[]).map(c=>({...c,observed:labels.filter((_,j)=>c.i&1<<j)}))}
}
