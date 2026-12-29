// A resident's system for judging proposed changes is itself revisable.
// Only this life can supply labels. The output is a full 256-entry truth
// table + equivalent source. It can neither spend money nor declare success.
const fields=['hungry','dry','hurt','turns','wait','ate','delivered','worked']
const words=['挨饿','缺水','受伤','走回头路','等待','吃上饭','交粮','采木石']
const tests=['空仓','干渴','伤后','远行']
const stance=['保留','再看','重想']
const answer=v=>({action:stance[parseInt(v,16)>>2],test:tests[parseInt(v,16)&3]})
const bitset=f=>fields.reduce((v,k,j)=>v|(+!!f[k]<<j),0)
const size=v=>{let n=0;for(;v;v&=v-1)n++;return n}
const flags=Array.from({length:256},(_,i)=>i)
const same=(v,r)=>(v&r.mask)===r.bits
const compare=(before,after)=>flags.reduce((n,i)=>n+Number(before[i]!==after[i]),0)
function show(r,code){
 const out=[]
 for(let i=0;i<8;i++)if(r.mask>>i&1)
  out.push((r.bits>>i&1?'':code?'!':'没有')+(code?'x.'+fields[i]:words[i]))
 return out.join(code?'&&':'、')
}

// Repeated examples can support generalisation over a clue that actually
// varied. No generalisation to unobserved combinations on a lone incident.
// Do not erase contrary examples or convert mixed evidence into certainty.
export function inferJudgments(examples){
 const seen=new Map()
 for(const q of examples){
  const group=seen.get(q.bits)
  if(!group)seen.set(q.bits,{bits:q.bits,value:q.value,n:1})
  else{group.n++;if(group.value!==q.value)group.value=null}
 }
 const cases=[...seen.values()],rules=[]
 const add=(x,y=x)=>{
  if(!x.value||x.value!==y.value||!['8','9','a','b','4','5','6','7'].includes(x.value))return
  // One pair differing along three axes cannot justify a whole cube.
  if(size(x.bits^y.bits)>2)return
  const mask=255^(x.bits^y.bits)
  const r={mask,bits:x.bits&mask,value:x.value}
  const support=cases.filter(e=>same(e.bits,r))
  if(!mask||support.some(q=>q.value!==x.value))return
  if((x.value<'8'||mask!==255)&&support.reduce((n,q)=>n+q.n,0)<2)return
  if(rules.some(q=>q.mask===r.mask&&q.bits===r.bits))return
  r.support=support.reduce((n,q)=>n+q.n,0)
  rules.push(r)
 }
 for(const [i,x] of cases.entries()){
  add(x)
  for(const y of cases.slice(i+1))add(x,y)
 }
 const ranked=rules.sort((a,b)=>size(a.mask)-size(b.mask)||b.support-a.support||a.bits-b.bits)
 const kept=[]
 for(const r of ranked){
  if(kept.length===10)break
  const match=flags.filter(i=>same(i,r))
  // Even a combination not in the data cannot have conflicting branches.
  if(kept.some(q=>r.value!==q.value&&match.some(i=>same(i,q))))continue
  if(match.every(i=>kept.some(q=>same(i,q))))continue
  kept.push(r)
 }
 return kept
}

function rebuild(j){
 const m=j.notebook,old=j.table,rules=inferJudgments(m.examples)
 const map=flags.map(i=>rules.find(r=>same(i,r))?.value??m.base.table[i]).join('')
 const active=rules.filter(r=>flags.some(i=>same(i,r)&&map[i]!==m.base.table[i]))
 const guards=active.map(r=>{
  const {action,test}=answer(r.value)
  return '('+show(r,true)+')?'+JSON.stringify([action,test])+':'
 })
 // Never evaluate generated JS inside the simulation. The game reads the
 // table directly. The readable source can be recompiled in isolation.
 let code=guards.length?'x=>'+guards.join('')+'('+m.base.code+'\n)(x)':m.base.code
 if(code.length>2950){
  const bits=fields.map((f,i)=>'(+x.'+f+'<<'+i+')').join('|')
  code='x=>{const y=parseInt("'+map+'"['+bits+'],16);return ['+JSON.stringify(stance)+'[y>>2],'+JSON.stringify(tests)+'[y&3]]}'
 }
 j.table=map;j.code=code
 m.acts=active.map(r=>({...r,when:show(r,false),...answer(r.value)}))
 m.changes=compare(m.base.table,map)
 return compare(old,map)
}

export function inheritJudgments(j,last,retain){
 const b=last?.notebook
 if(!b?.examples?.length||!j||j.life!==last.life||j.person!==last.person)return
 const base=retain?{...b.base}:{code:j.code,table:j.table}
 j.notebook={base,origin:last.version,examples:b.examples.map(x=>({...x})),tests:[],edits:[]}
 rebuild(j)
}

export function auditExperience(j,row,record,q){
 if(!row.used||row.end-row.begin!==12||!record.before||!record.after||!j.table||!j.code)return
 const i=bitset(row.facts),a=record.after,b=record.before
 if(j.notebook?.examples.some(r=>r.end===row.end&&r.v===j.version))return
 const hungry=row.facts.hungry&&a.low>b.low+4
 const dry=row.facts.dry&&a.dry>b.dry+4
 const injury=row.facts.hurt&&q.hurt>=20
 const restored=(row.facts.ate||row.facts.delivered||row.facts.worked)&&
  a.low<=2&&a.dry<=2&&q.hurt===0&&!row.facts.wait
 // Immediate survival losses constitute evidence even if the old program
 // has just been withdrawn. An uneventful trial is a guard, not a success.
 const value=hungry||dry||injury?injury?'a':dry&&(!hungry||a.dry>a.low)?'9':'8':
  restored&&row.real&&parseInt((j.notebook?.base.table||j.table)[i],16)>=8?(4+tests.indexOf(row.test)).toString(16):null
 const m=j.notebook??={base:{code:j.code,table:j.table},examples:[],tests:[],edits:[]}
 const predicted=j.table[i],anchor=m.base.table[i]
 if(value&&anchor!==predicted){
  m.tests.push({at:row.end,old:answer(anchor),next:answer(predicted),observed:answer(value),
   before:anchor===value,after:predicted===value})
  if(m.tests.length>10)m.tests.shift()
 }
 m.examples.push({bits:i,value,end:row.end,v:j.version})
 if(m.examples.length>18)m.examples.shift()
 if(!value&&!m.changes)return
 const changed=rebuild(j)
 if(!changed)return
 const cause=hungry?'低饱食 '+b.low+' → '+a.low+' 小时':dry?'缺水 '+b.dry+' → '+a.dry+' 小时':
  injury?'损失 '+Math.round(q.hurt)+' 点生命':restored?'已经补给或完成工作':'出现了相反经历'
 m.edits.push({end:row.end,changed,cause,before:answer(predicted),after:answer(j.table[i]),
  contrast:value&&predicted!==value?'原判断与后果不符':'合并前后的经历'})
 if(m.edits.length>8)m.edits.shift()
}
export function showJudgments(j){
 const book=j?.notebook
 if(!book||!(book.changes||book.edits.length||book.tests.length))return
 return {initial:book.base.code,changed:book.changes,observed:book.examples.length,
  origin:book.origin,clauses:book.acts,edits:book.edits,tests:book.tests}
}
