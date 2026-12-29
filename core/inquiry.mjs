import {applied,resultOf} from './field-notes.mjs'
// Executable ways of learning. A compiled table makes the sandbox result part
// of the recorded input. Neither a load nor a simulation tick executes new AI code.
import {run,log} from './rules.mjs'
import {dist,hash} from './web/land.js'
import {incident} from './review.mjs'
export const axes=['direct','old','relay','confirmed','urgent','doubt']
const modes=['采信','实地核验','询问旁证','暂缓']
const all=Array.from({length:64},(_,i)=>Object.fromEntries(axes.map((name,k)=>[name,!!(i&(1<<k))])))
const index=x=>(x.direct?1:0)+(x.old?2:0)+(x.relay?4:0)+(x.confirmed?8:0)+(x.urgent?16:0)+(x.doubt?32:0)
const base=x=>[!x.direct&&x.doubt?1:0,160,1,1]
const initial={id:0,kind:'学法',name:'先信熟人',code:base.toString(),table:all.flatMap(base),why:'听到消息就记下，除非说法已有疑点。'}
const probes=table=>table.reduce((s,n,i)=>s+(i%4===0&&i/4%2===1&&n!==0?1:0),0)
export function compileMethod(code){
 if(typeof code!=='string'||code.length>2900)throw Error('请精简学习程序')
 const result=run('xs=>xs.map(x=>('+code+'\n)(Object.assign(Object.values(x),x)))',all)
 if(!Array.isArray(result)||result.length!==64||result.some(row=>!Array.isArray(row)||row.length!==4||
  row.some((v,i)=>!Number.isInteger(v)||v<[0,6,1,1][i]||v>[3,160,3,3][i])))throw Error('学习程序须返回 [办法0到3,记忆6到160,试验1到3,采纳1到3]')
 if(result.some(row=>row[2]<row[3]))throw Error('所需证词比试验次数多')
 const table=result.flat()
 if(probes(table))throw Error('本人眼前的事实不能被传闻替换')
 return table
}
export function method(w,a){
 return w.river?.versions[a?.study?.active]||initial
}
export function advice(version,f){
 const v=version?.table||initial.table,i=index(f)*4
 return {how:v[i],label:modes[v[i]],keep:v[i+1],tries:v[i+2],need:v[i+3]}
}
export function reportFlags(w,a,m){
 return {direct:!m.source,old:w.t-m.t>=6,relay:!!(m.origin&&m.origin!==m.source),confirmed:!!m.witness,
  urgent:a.food<32&&!a.bag,doubt:!!(a.study?.bad?.includes(m.origin||m.source)||m.conflict)}
}
export function heard(w,a,m){
 if(!w.river||!m.source||m.k!=='house'||m.building!=='store')return
 const v=method(w,a),flags=reportFlags(w,a,m),rule=advice(v,flags)
 // Freeze what was knowable at decision time. The age and urgency at
 // confirmation can be completely different after travelling for a day.
 m.query={t:w.t,idx:index(flags),v:v.id,how:rule.how}
 m.until=m.t+rule.keep;m.how=rule.how
 if(!v.id||rule.how===0||!m.stock)return
 const s=a.study
 const root=m.origin||m.source
 const test={p:m.p,by:m.source,root,t:w.t,v:v.id,tries:rule.tries,need:rule.need,ends:Math.min(m.until,w.t+18),observations:[]}
 if(rule.how===1&&a.food>=48&&!a.duty&&!a.guide&&!s.check)s.check=test
 if(rule.how===2&&(!s.ask||s.ask.ends<w.t))s.ask=test
 if(s.lastHear!==w.t){
  applied(w,v.id,a.p,'听说仓里有粮，选择'+rule.label)
  s.lastHear=w.t;s.uses=(s.uses||0)+1
  if(s.uses<=2)log(w,a.name+'听到一条仓粮消息，选择'+rule.label,a.id,'inquiry',a.p)
 }
}
export function crossCheck(w,a,b){
 const s=a.study,x=s?.ask
 if(!x)return
 if(w.t>(x.ends??x.t+18)||x.v&&x.v!==s.active){delete s.ask;return}
 const m=a.memory.find(m=>m.k==='house'&&m.p===x.p&&m.source)
 if(!m){delete s.ask;return}
 if((m.origin||m.source)!==x.root){delete s.ask;return}
 const proof=b.memory.find(u=>u.k==='house'&&u.p===x.p&&w.t-u.t<8)
 if(!proof)return
 const root=proof.origin||proof.source||b.id,obs=x.observations??=[]
 if(root===a.id||root===x.root||obs.some(o=>o.root===root))return
 obs.push({root,by:b.id,t:w.t,stock:proof.stock||0})
 s.checks=(s.checks||0)+1;s.cost=(s.cost||0)+1
 const yes=obs.filter(v=>v.stock>0).length,need=x.need||1
 if(yes<need&&yes+(x.tries||1)-obs.length>=need)return
 if(yes>=need){m.witness=b.id;m.how=0}
 else{m.conflict=true;m.how=1;s.check={...x,t:w.t,tries:1,need:1,observations:[]}}
 archiveCheck(s,x,w.t,'旁证',yes>=need)
 delete s.ask
 log(w,a.name+'听过 '+obs.length+' 个独立来源，'+(m.conflict?'说法冲突，决定亲自去看':'证词相符，决定采信'),a.id,'inquiry',a.p)
}
function archiveCheck(s,x,t,kind,ok){
 const ledger=s.exams??=[]
 ledger.push({...x,end:t,kind,ok})
 if(ledger.length>10)ledger.shift()
}
// A direct sighting always supersedes a rumour. A cautious observer can also
// require repeated sightings before relying on this depot for a longer trip.
export function observeDepot(w,a,m,stock){
 const s=a.study,x=s?.check
 if(!x||x.p!==m.p)return
 if(w.t>(x.ends??x.t+18)||x.v&&x.v!==s.active){delete s.check;return}
 const obs=x.observations??=[]
 if(obs.at(-1)?.t===w.t)return
 obs.push({by:a.id,t:w.t,stock:stock||0})
 s.checks=(s.checks||0)+1
 const yes=obs.filter(o=>o.stock>0).length,need=x.need||1
 if(yes<need&&yes+(x.tries||1)-obs.length>=need){m.how=1;return}
 archiveCheck(s,x,w.t,'实地',yes>=need)
 delete s.check;delete m.how
 if(obs.length>1)log(w,a.name+'复看了 '+obs.length+' 次粮仓，'+(yes>=need?'决定在这里补给':'不再依靠这处存粮'),a.id,'inquiry',a.p)
}
export function inspectPlan(w,a,z){
 const s=a.study,c=s?.check
 if(!c)return
 if(w.t>(c.ends??c.t+18)||c.v&&c.v!==s.active||!a.memory.some(m=>m.p===c.p&&m.k==='house')){delete s.check;return}
 if(a.duty||a.guide||a.project||z.policyChoice||a.food<48||z.emergency||z.e?.action||z.foe||z.guided||z.research||z.action==='逃离')return
 s.cost=(s.cost||0)+1
 const near=dist(a.p,c.p)<=(a.sight||5)
 return {a,e:z.e,target:near?a.p:c.p,action:'核实仓粮',reason:near?'留在这里，再看看仓粮是否稳定':'先走到能看清粮仓的位置，再决定要不要带人来'}
}
function localProgram(signals){
 // Program synthesis from this learner's own counterexamples. Feature selection,
 // including the order of exceptions, changes which evidence must be collected.
 const tests=signals.map(t=>t.split('+').map(k=>'x.'+k).join(' && ')).join(' || ')||'false'
 const decide=makeDecision(signals)
 return {table:all.flatMap(decide),code:'x => {\n  if (x.direct || x.confirmed) return [0,160,1,1]\n  if ('+tests+') return x.urgent ? [2,18,1,1] : [1,32,2,2]\n  return x.doubt ? [1,48,2,2] : [0,96,1,1]\n}'}
}
// Offline synthesis uses the same predicates as the displayed JS. No host eval.
function makeDecision(signals){
 return x=>x.direct||x.confirmed?[0,160,1,1]:signals.some(t=>t.split('+').every(k=>x[k]))?x.urgent?[2,18,1,1]:[1,32,2,2]:x.doubt?[1,48,2,2]:[0,96,1,1]
}
const study=a=>a.study??={active:0,samples:[],bad:[],signals:[],checks:0,cost:0}
function score(version,feedback){
 let loss=0
 for(const x of feedback){
  const d=advice(version,x.flags)
  loss+=d.how===0?(x.ok?0:6):d.how===3?(x.ok?6:0):d.how===2?(x.flags.urgent&&x.ok?3:1):2
 }
 return loss
}
export function register(w,entry){
 const id=++w.river.seq
 const record={...entry,id,t:w.t}
 w.river.versions[id]=record
 return record
}
export function adopt(w,a,v,source='亲历',teacher=0){
 const s=study(a),prior=method(w,a)
 const before=score(prior,s.samples),after=score(v,s.samples)
 if(after>before||!s.samples.length||v.table.every((x,i)=>prior.table[i]===x))return false
 const x=register(w,{kind:'学法',parent:s.active,owner:a.id,life:a.life,tribe:a.tribe||0,teacher,source,
  code:v.code,table:v.table.slice(),name:v.name,why:v.why,loss:[before,after],evidence:s.samples.slice(-6)})
 s.active=x.id;s.last=w.t;s.uses=0
 const msg=a.name+'改了核实消息的办法，采用「'+v.name+'」'
 log(w,msg,a.id,'method',a.p).detail={from:prior.id,to:x.id,teacher}
 w.river.lessons.unshift({id:a.id,t:w.t,v:x.id,from:prior.id,msg})
 if(w.river.lessons.length>50)w.river.lessons.pop()
 return x
}
export function confirmReport(w,a,m,now){
 if(!w.river||a.kind!=='human'||!m.source||m.building!=='store'||w.fixedRoutines)return
 const s=study(a),ok=!!m.stock===!!now,flags=all[m.query?.idx]||reportFlags(w,a,m)
 const proof={t:w.t,p:m.p,origin:m.origin||m.source,heard:m.stock||0,seen:now||0,age:w.t-m.t,ok,flags,
  decided:m.query?.t,by:m.query?.v??s.active,how:modes[m.query?.how??m.how??0]}
 if(m.query?.v&&m.query.how&&m.stock)resultOf(w,m.query.v,m.p,ok?'核实了粮仓有粮':'抵达时已经没有粮')
 if(m.query)delete m.query
 s.samples.push(proof);if(s.samples.length>18)s.samples.shift()
 if(s.check?.p===m.p&&!w.build[m.p])observeDepot(w,a,m,0)
 if(s.ask?.p===m.p)delete s.ask
 if(ok){if(s.bad.includes(proof.origin))s.bad=s.bad.filter(n=>n!==proof.origin);return}
 s.misses=(s.misses||0)+1
 if(!s.bad.includes(proof.origin)){s.bad.push(proof.origin);if(s.bad.length>6)s.bad.shift()}
 const reason='听说有 '+proof.heard+' 份粮，消息发出 '+proof.age+' 时后亲眼看到 '+proof.seen+' 份'
 if(m.stock&&!now)incident(w,a,'仓粮消息失准',{keep:true,penalty:14,detail:reason})
 if(s.signals.length>=5||s.last&&w.t-s.last<12)return
 let best,loss=score(method(w,a),s.samples)
 for(const key of ['old','relay','old+relay','doubt','urgent']){
  if(!key.split('+').every(k=>flags[k])||s.signals.includes(key))continue
  const proposal=localProgram([...s.signals,key])
  const value=score(proposal,s.samples)
  if(value<loss){best={...proposal,key};loss=value}
 }
 if(!best)return
 const title={old:'先查旧消息',relay:'转述要追源','old+relay':'复核旧传闻',doubt:'疑点多问一次',urgent:'急事先问旁证'}[best.key]
 if(adopt(w,a,{...best,name:title,why:reason+'。'+title+'，再决定是否出发。'}))s.signals.push(best.key)
}
export function teachMethod(w,a,b){
 if(!b.study?.active||b.study.uses<1||!a.study?.misses||a.study.last>w.t-48||a.study.taught===b.study.active)return
 const v=method(w,b)
 a.study.taught=v.id
 if(score(v,a.study.samples)<score(method(w,a),a.study.samples)&&hash(w.seed,a.id,b.id)<(a.trait==='探索'?.85:.52))
  adopt(w,a,v,'当面学到',b.id)
}
// Independent diagnostic. Only general evidence features survive the transfer.
// No old place, stock level, teller, or battle answer enters the next decision.
export function transfer(v,seed=83,rounds=96){
 const result={feedback:0,wrongWar:0,missed:0,cost:0,verified:0,rounds,errors:0,stableAt:null,corrections:null}
 let doubt=0,streak=0
 for(let i=1;i<=rounds;i++){
  const old=hash(seed,i,1)<.5,relay=hash(seed,i,2)<.5,urgent=hash(seed,i,3)<.25
  const truth=hash(seed,i,4)<.46,confirmed=hash(seed,i,7)<.18
  const warning=confirmed||hash(seed,i,5)>(old?.63:relay?.27:.04)?truth:!truth
  const d=advice(v,{old,relay,urgent,confirmed,direct:false,doubt:doubt>=3})
  let act=warning
  if(d.how===3)act=false
  if(d.how===1||d.how===2){
   const time=d.how===1?2:1
   result.cost+=time+d.tries-1;result.verified++
   const observations=Array.from({length:d.tries},(_,j)=>hash(seed,i,j+30)<(d.how===1?.96:.8)?truth:!truth)
   act=observations.filter(Boolean).length>=d.need
   if(urgent&&time+d.tries-1>1)act=false
  }
  if(act&&!truth)result.wrongWar++
  if(!act&&truth)result.missed++
  if(act!==truth){result.feedback++;doubt++;streak=0}
  else {
   if(warning===truth)doubt=Math.max(0,doubt-1)
   if(++streak===8&&result.stableAt==null){result.stableAt=i;result.corrections=result.feedback}
  }
 }
 result.errors=result.wrongWar+result.missed
 return result
}
export function learningPrompt(w,a){
 const current=method(w,a),history=[]
 let prior=w.river.versions[current.parent]
 while(prior&&prior.owner===a.id&&prior.life===a.life&&history.length<3){
  history.push({name:prior.name,why:prior.why,observedLoss:prior.loss})
  prior=w.river.versions[prior.parent]
 }
 return ['你给一个虚构居民改写学习方法。只根据他自己核对过的偏差，写纯 JS 箭头函数 x=>[...]。不许访问外部变量，禁止时间和随机数。x 只有六个布尔值 direct本人看见、old消息超过六小时、relay转述、confirmed多个独立来源、urgent当务之急、doubt来源曾错。返回数组[选择,记忆时长,复核次数,至少几份一致才采信]。选择 0采信 1实地核验耗2小时 2问旁证耗1小时 3暂缓，时长整数6到160，次数1到3，一致数1到次数。每追加一次复核多耗1小时，紧急事件必须在1小时内作出判断。direct时选择必须为0。feedback 记录决策时的条件及后来的亲眼核实。ok 仅代表当时的传闻是否和后来相符，不直接代表决策对错。参考自己以前改过的版本。既要避免扑空，也要避免对真实的好机会一概暂缓。不要把每个有疑点的来源都当成假话，观察核实所花的时间。保留已经有效的特例，至少改变一条近期实际遇到的判断，修复有证据的错误。返回JSON对象 {name,why,code}，name和why用简短中文，code为完整函数字符串。',JSON.stringify({person:a.name,trait:a.trait,method:current.code,history,design:current.why,uses:a.study?.uses||0,verification:a.study?.exams?.slice(-3).map(x=>({kind:x.kind,takes:x.end-x.t,ok:x.ok,count:x.observations.length})),feedback:a.study?.samples.map(({ok,age,heard,seen,flags,how})=>({ok,age,heard,seen,flags,how}))})]
}
export function acceptLearning(w,a,reply){
 if(!a?.study?.samples.length||a.dead)throw Error('当事人已不在或尚未核实过消息')
 const table=compileMethod(reply.code)
 const v=adopt(w,a,{name:String(reply.name||'独立复核').slice(0,26),why:String(reply.why||'').slice(0,160),code:reply.code,table},'DeepSeek')
 if(!v)throw Error('新办法没有通过本人的旧经历复核或没有实际改变')
 return v
}
