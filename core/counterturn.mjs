// An experience can show that a plausible plan interfered with the
// resident's own judgment. Replay decisions one at a time, then induce
// a portable exception. No clock, coordinate, named entity or future
// outcome can appear in its vocabulary. Evaluation always stays in QuickJS.
import {blankWriter,borrowed} from './pupil.mjs'
import {compileLearner} from './autodidact.mjs'
import {checkField} from './field-check.mjs'
import {observations,damage,receipt} from './second-thought.mjs'
const clues=[
 ['x.last==="进食"','刚吃过东西',x=>x.last==='进食'],
 ['x.last==="探路"','上一步在探路',x=>x.last==='探路'],
 ['x.here.grain>0','脚下适宜耕种',x=>x.here.grain>0],
 ['x.here.march>1.2','脚下难走',x=>x.here.march>1.2],
 ['x.here.guard>0','身边有掩护',x=>x.here.guard>0],
 ['x.laps>0','刚经过这片地方',x=>x.laps>0],
 ['x.choices.觅食!=null','认得采集处',x=>x.choices.觅食!=null],
 ['x.choices.取粮!=null','认得有粮的仓',x=>x.choices.取粮!=null],
 ['x.nearby.some(q=>q.road)','旁边有路',x=>x.nearby.some(q=>q.road)],
 ['x.peers.some(q=>q.d<=2)','两步内有同伴',x=>x.peers.some(q=>q.d<=2)],
 ['x.food<22','眼下快断粮',x=>x.food<22],
 ['x.hurt','刚刚受伤',x=>x.hurt],
 ['x.here.road','正走在路上',x=>x.here.road],
 ['x.food<36','正找吃的',x=>x.food<36],
 ['x.inSight','看见有过节的人',x=>x.inSight],
 ['x.sites.some(q=>q.k==="water"&&q.d<=3)','记得近处有水',x=>x.sites.some(q=>q.k==='water'&&q.d<=3)]
]
const flags=x=>clues.reduce((i,c,k)=>c[2](x)?i|1<<k:i,0)
const contains=(r,i)=>(i&r.mask)===r.value
const describe=(r,code)=>clues.flatMap(([f,z],i)=>r.mask>>i&1?
 [r.value>>i&1?code?f:z:code?'!('+f+')':'不满足「'+z+'」']:[]).join(code?'&&':'，')
const size=x=>x.toString(2).split('1').length-1
const masks=clues.flatMap((_,i)=>[1<<i,...Array.from({length:i},(_,j)=>(1<<i)|(1<<j))])
// A counterexample is stronger than several successes. Turn-over and tie
// cases remain separate. Never classify a non-executed proposal as evidence.
export function inferPause(samples){
 const proposals=new Map()
 for(const s of samples)if(s.win)for(const mask of masks){
  const value=mask&s.flags
  if(proposals.has(mask+':'+value))continue
  const r={mask,value}
  const fit=samples.filter(q=>contains(r,q.flags))
  if(fit.some(q=>q.loss))continue
  const n=fit.filter(q=>q.win).length
  const score=n*4-(fit.length-n)*3-size(mask)
  if(score<=0)continue
  proposals.set(mask+':'+value,{...r,n,score,turns:fit.map(x=>x.at)})
 }
 const unique=new Set()
 return [...proposals.values()].sort((a,b)=>b.score-a.score||a.mask-b.mask).filter(r=>{
  const key=r.turns.join('/')
  if(unique.has(key))return false
  unique.add(key)
  return true
 })
}
const final=a=>a.score.at(-1)[0]
const health=(b,a)=>[a.hours-b.hours,Number(!!b.cause)-Number(!!a.cause),
 b.danger-a.danger,damage(b)-damage(a),final(a)-final(b),b.low-a.low,b.dry-a.dry]
export const saferTurn=(b,a)=>{
 const delta=health(b,a)
 return delta.every(n=>n>=0)&&delta.some(n=>n>0)&&!a.cause?delta:null
}

// Trial intervention. Only the world being replayed can read these instants.
// The learner receives no raw actor input, even in a rejected proposal.
const act=y=>y?.action??y
const members=new Set(['前往','等待','取粮','探路','探索','避战','觅食'])
const allowed=x=>!x.bag&&x.water>=22&&!x.exchange&&!x.challenge
const same=(a,b)=>['timeline','score','route'].every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]))
function examine(recall,old,replay,n){
 const rows=[],version=recall.lesson.v
 const original=replay({rows,version})
 if(!same(original,old.before))throw Error('重演未对上本人原路')
 const taken=rows.filter(q=>q.used&&members.has(act(q.output))&&allowed(q.input))
 if(!taken.length)return
 const positions=new Set()
 for(let i=0;i<Math.min(n,taken.length);i++){
  positions.add(Math.round(i*(taken.length-1)/Math.max(1,Math.min(n,taken.length)-1)))
 }
 const trials=[]
 const sample=(selected,group=false)=>{
  const turns=selected.map(r=>r.at)
  const alt=replay({omit:new Set(turns),version})
  const win=!!saferTurn(original,alt)
  const loss=health(original,alt).some(x=>x<0)
  const first=original.timeline.findIndex((s,k)=>k&&(s!==alt.timeline[k]||
   String(original.route[k])!==String(alt.route[k])))
  const i=turns[0]-recall.source.t
  const data={turns,group,win:win&&first===i,loss,first:first>0?recall.source.t+first:undefined,
   old:original.timeline[i],instead:alt.timeline[i],result:receipt(alt)}
  trials.push(data)
  return data
 }
 const samples=[]
 for(const k of positions){
  const q=taken[k]
  const {win,loss}=sample([q])
  samples.push({flags:flags(q.input),at:q.at,win,loss})
 }
 let rules=inferPause(samples)
 // For a repeated interruption, skipping just once may make no difference.
 // Test the entire observed obstacle, without crediting any individual turn.
 const all=taken.map(q=>({at:q.at,flags:flags(q.input)}))
 if(!rules.length&&taken.length>=2&&sample(taken,true).win){
  const rest=rows.filter(q=>q.used&&!taken.includes(q))
  const labels=all.map(s=>({...s,win:true})).concat(rest.map(q=>({flags:flags(q.input),loss:true,at:q.at})))
  const uniform=rest.length?inferPause(labels).filter(r=>r.n===taken.length):[]
  // When not a single common terrain clue fits, keep the plain distress
  // guard. A program that only delegates still has to beat the controls.
  rules=uniform.length?uniform:[{mask:0,value:0,n:taken.length,turns:all.map(q=>q.at)}]
  rules=rules.map(x=>({...x,group:true}))
 }
 return {trials,rules,observed:all.length,queried:positions.size}
}
function purpose(change,b){
 const f=change.facts
 if(f.hungry&&!f.ate&&b.low>=3)return ['f.hungry&&!f.ate','x.food<36','挨饿时没吃上饭']
 if(f.hurt&&damage(b)>0)return ['f.hurt','x.hurt','受过伤']
}
const arm=(m,i)=>m.branches[m.plan[i]]

// Recover the smallest conjunction when the affected rows form a cube.
// Use a closed lookup only for an irregular union. The complete 256 inputs
// are compiled again below, so this never broadens an existing writer.
const axes=['hungry','dry','hurt','turns','wait','ate','delivered','worked']
export function writerGuard(rows){
 if(rows.length!==256||!rows.some(Boolean))throw Error('没有可验证的改法')
 const pivot=rows.indexOf(true)
 let mask=255
 for(let i=0;i<256;i++)if(rows[i])mask&=~(pivot^i)
 if(rows.every((yes,i)=>yes===((i&mask)===(pivot&mask))))
  return axes.flatMap((f,i)=>mask>>i&1?[(pivot>>i&1?'':'!')+'f.'+f]:[]).join('&&')||'true'
 const idx=axes.map((s,k)=>'(+!!f.'+s+'<<'+k+')').join('|')
 return '"'+rows.map(Number).join('')+'"['+idx+']==="1"'
}
function draft(a,x,parent,focus,rule){
 const [when,predicate,why]=focus
 const extra=rule.mask?'&&'+describe(rule,true):''
 const patch='x=>'+predicate+'&&!x.bag&&x.water>=22&&!x.challenge&&!x.exchange'+extra+
  '?{action:"默认"}:null'
 const base=a.policy?.code
 if(!base)return
 // Do not retrain the other branches of the writer merely because one
 // response was harmful. Only amend rows with the same previous answer.
 const group=parent.plan[observations(x.facts)]
 const applicable=Array.from(parent.plan,(s,i)=>s===group&&(
  when==='f.hurt'?!!(i&4):!!(i&1)&&!(i&32)))
 const guard=writerGuard(applicable)
 const learn='f=>('+guard+')?('+patch+'):('+x.learn+'\n)(f)'
 const code='x=>('+patch+')(x)??('+base+'\n)(x)'
 if(code.length>14000||learn.length>4500)return
 let changed=0
 try{
  const next=compileLearner(learn)
  for(let i=0;i<256;i++)if(arm(parent,i)!==arm(next,i)){
   if(!applicable[i])return
   changed++
  }
  checkField(code)
  if(!changed||arm(next,observations(x.facts))===arm(parent,observations(x.facts)))return
 }catch{return}
 const cue=rule.mask?describe(rule,false):'需要自己判断下一步'
 const reason=why+'。'+(rule.group?'单独让出一步没有找到办法，改看连续几次。':'只换一步，重走了自己经历过的路。')
 const summary=(when==='f.hurt'?'刚受伤':'缺吃的')+'、手上没粮，'+cue+'时，先照常做打算，其他时候仍用旧法。'
 return {proposal:{name:x.from+' · 懂得放手',method:reason+summary,summary,code,learn,recipe:a.policy.recipe||null},
  proof:{task:'让路',why:reason,when:guard,order:[cue],changed,summary,guard:describe(rule,true),turns:rule.turns,group:!!rule.group}}
}

export function counterTurns(source,id,x,recalled,old,walk){
 if(!old?.reproduced||old.length!==12||!x?.learn||!recalled?.source||!old.before?.uses)return
 const a=source.people[id-1],actor=recalled.source.people[id-1]
 const pupil=x.pupil&&source.river?.schema>=72&&borrowed(a,x.pupil,x.from)&&
  borrowed(actor,x.pupil,x.from)&&old.origin?.pupil?.since===x.pupil.since
 if(!a||!actor||a.dead||a.id!==id||a.life!==actor.life||actor.id!==id||actor.method!==x.from||a.method!==x.from||
   !actor.policy||(actor.policy.from||a.policy?.from)&&!pupil||actor.policy.code!==a.policy?.code||x.at!==old.at+12)return
 const focus=purpose(x,old.before)
 if(!focus||old.before.switched||old.before.cause)return
 let parent
 try{parent=blankWriter(a,x)||compileLearner(x.learn)}catch{return}
 const match=arm(parent,observations(x.facts))
 if(match!==x.source&&!(x.induce&&!match))return
 const run=record=>walk(recalled.source,id,{},'fixture',12,null,true,null,null,record)
 const n=source.people.length>=360?2:source.people.length>=90?4:8
 const found=examine(recalled,old,run,n)
 if(!found)return
 const {rules,...evidence}=found
 const options=rules.slice(0,3).map(r=>draft(a,x,parent,focus,r)).filter(Boolean)
 return {evidence,options}
}
