// Untrusted programs are parsed here, and run ONLY inside agency-vm.
// Structural comparisons ignore formatting, comments, variable renames,
// captions and numeric literals. The strongest evidence is a *different
// physical choice* in a paired decision on the same observation.
import {createHash} from 'node:crypto'
import {parse} from 'acorn'
import {checkBindings} from './agency-bindings.mjs'
import {think} from './agency-vm.mjs'
export const digest=value=>createHash('sha256').update(value).digest('hex').slice(0,24)
const safeKeys=new Set(['__proto__','constructor','prototype'])
const nothing=k=>k==='start'||k==='end'||k==='raw'||k==='loc'
export const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
export function prose(s,n){
 if(typeof s!=='string')return ''
 return [...s.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]+/gu,' ').trim()].slice(0,n).join('')
}
export function memory(value){
 if(!record(value)||Buffer.byteLength(JSON.stringify(value))>1024)return false
 const stack=[[value,1]]
 while(stack.length){
  const [o,depth]=stack.pop()
  if(depth>9)return false
  for(const k of Object.keys(o)){
   if(safeKeys.has(k))return false
   const v=o[k]
   if(v!==null&&typeof v==='object')stack.push([v,depth+1])
  }
 }
 return true
}
export function decide(program,input,ticket){
 const out=think(program.code,input,{ticket})
 if(!record(out)||!Number.isSafeInteger(out.pick)||out.pick<0||out.pick>=input.choices.length)
  throw Error('没有从可用行动中选择')
 if(out.memory!==undefined&&!memory(out.memory))throw Error('私有记忆格式或容量不合要求')
 if(out.study!=null&&(!record(out.study)||!prose(out.study.question,64)||!prose(out.study.report,64)))
  throw Error('没有同时留下问题和见闻')
 return out
}
// Static data can be useful, but appending a row to an array of examples
// is not a new algorithm. Compare a second tree with literal tables folded.
// Comments, titles, local renames and scalar tuning do not constitute drafts.
function inert(n,d=0){
 if(!n||d>72)return false
 if(n.type==='Literal')return !n.regex
 if(n.type==='UnaryExpression'&&(n.operator==='-'||n.operator==='+'))return inert(n.argument,d+1)
 if(n.type==='ArrayExpression')return n.elements.every(v=>inert(v,d+1))
 if(n.type==='ObjectExpression')return n.properties.every(v=>v.type==='Property'&&!v.computed&&v.kind==='init'&&inert(v.value,d+1))
 return false
}
function syntax(code){
 let tree
 try{tree=parse(code,{ecmaVersion:2022,sourceType:'script'})}
 catch{throw Error('研究程序语法错误')}
 const f=tree.body[0]?.expression
 if(tree.body.length!==1||f?.type!=='ArrowFunctionExpression'||f.async||f.params.length!==1)
  throw Error('只接受单输入的同步箭头函数')
 const parts=[],locals=new Map(),tables=[]
 let fold=false
 function visit(v,depth,fixed=false){
  if(depth>96)throw Error('程序嵌套过深')
  if(!v||typeof v!=='object'){parts.push(v);return}
  if(Array.isArray(v)){parts.push('[');for(const n of v)visit(n,depth+1);parts.push(']');return}
  const t=v.type
  if(['ImportExpression','ThisExpression','MetaProperty','WithStatement','ClassDeclaration','ClassExpression'].includes(t)||
   v.async||v.generator||t==='Identifier'&&['eval','Function','globalThis','Date','WebAssembly','require','process','crypto','fetch','Promise'].includes(v.name)||t==='MemberExpression'&&!v.computed&&v.object?.name==='Math'&&v.property?.name==='random')
   throw Error('请只使用独立同步函数')
  if(fold&&(t==='ArrayExpression'||t==='ObjectExpression')&&inert(v)){
   parts.push(t,'constant')
   if(t==='ArrayExpression'||depth<=10){
    // Preserve the vocabulary of a sample table, never its scores.
    const words=[]
    const walk=n=>{
     if(n.type==='Literal'&&typeof n.value==='string')words.push(n.value)
     if(n.type==='ArrayExpression')for(const item of n.elements)walk(item)
     if(n.type==='ObjectExpression')for(const p of n.properties){
      const key=p.key.name??p.key.value
      if(!['why','title','idea','report','question'].includes(key))walk(p.value)
     }
    }
    walk(v);if(words.length)tables.push(words)
   }
   return
  }
  if(t==='Literal'){parts.push(t,v.regex?'regex':typeof v.value);return}
  if(t==='TemplateElement'){parts.push(t);return}
  if(t==='Identifier'){
   if(!locals.has(v.name)&&!fixed)locals.set(v.name,locals.size)
   parts.push(t,fixed?v.name:locals.get(v.name));return
  }
  parts.push('(')
  for(const k of Object.keys(v)){
   if(nothing(k))continue
   parts.push(k)
   visit(v[k],depth+1,(k==='property'||k==='key')&&!v.computed)
  }
  parts.push(')')
 }
 visit(f,0)
 const full=digest(JSON.stringify(parts))
 parts.length=0;locals.clear();fold=true;visit(f,0)
 return {full,flow:digest(JSON.stringify(parts)),cases:digest(JSON.stringify(tables))}
}
export function identity({code,learn}){
 return digest(code+'\0'+learn)
}
export function program(raw,parent){
 const title=prose(raw?.title,16),idea=prose(raw?.idea,120)
 const code=raw?.code?.trim?.(),learn=(raw?.learn??parent?.learn)?.trim?.()
 if(!title||!idea||!code||!learn)throw Error('缺少决策、学习程序或说明')
 if(Buffer.byteLength(code)+Buffer.byteLength(learn)>14200)throw Error('研究程序过长')
 const key=identity({code,learn})
 const decision=syntax(code),learning=syntax(learn)
 return {title,idea,code,learn,key,shape:decision.full,writer:learning.full,
  flow:decision.flow,teaching:learning.flow,table:decision.cases}
}
function evidenceTerms(code,words){
 // A new conclusion for an existing condition can require changing the
 // action name but no new branch. Count this as revising empirical evidence,
 // not a structural innovation or the adoption of a different caption.
 const result=[]
 const scan=(v,caption=false)=>{
  if(!v||typeof v!=='object'||caption)return
  if(v.type==='Property'&&!v.computed&&['why','title','idea','report','question'].includes(v.key.name??v.key.value))return
  if(v.type==='Literal'&&words.has(v.value))result.push(v.value)
  if(v.type==='AssignmentExpression'&&v.left.name==='why')return
  for(const node of Object.values(v))scan(node)
 }
 scan(parse(code,{ecmaVersion:2022,sourceType:'script'}))
 return JSON.stringify(result)
}
export function amendment(parent,draft,notes=[]){
 const b=parent.flow?parent:program(parent)
 const learnChanged=draft.teaching!==b.teaching,decisionChanged=draft.flow!==b.flow
 let exampleChanged=!learnChanged&&!decisionChanged&&draft.table!==b.table
 if(!exampleChanged&&!learnChanged&&!decisionChanged&&b.key!==draft.key&&notes.length){
  const seen=new Set()
  for(const n of notes){
   for(const row of n.samples||[])if(row.what)seen.add(row.what)
   for(const a of n.acts||[])if(a.act)seen.add(a.act)
  }
  if(seen.size)exampleChanged=evidenceTerms(b.code,seen)!==evidenceTerms(draft.code,seen)
 }
 return {learnChanged,decisionChanged,exampleChanged,changed:b.key!==draft.key&&(learnChanged||decisionChanged||exampleChanged)}
}

// Interface checks have no pass score for a particular action, goal or
// belief. They only reject programs that cannot safely be offered.
export function checkMethod(m,protocol=0){
 if(protocol>=6)checkBindings(m)
 const blank={t:1,season:'春',...(protocol>=4?{plan:null,trials:[]}:{}),me:{hp:91,food:71,water:90,age:600,bag:0,wood:0,stone:0,p:3104,trait:'互助'},
  place:{land:'草甸',march:1,grain:1,guard:1},peers:[],choices:[{act:'照原意',intent:'探索'}],
  draw:.49,practice:[],fresh:0,depth:0,trace:[],inbox:[],memory:{},previous:false,offer:null}
 const first=decide(m,blank)
 decide(m,{...blank,t:3,draw:.61,fresh:1,practice:[{kind:'取材',sign:'干燥',pick:1,what:'分拣',quality:58}],memory:first.memory||{},previous:true,
  peers:[{id:7,life:1,p:3105,d:1,family:false,trust:22,food:60,bag:1}],
  offer:{depth:1,source:'传信',title:'新想法',idea:'提出新想法',age:1},inbox:[{key:'询问',from:7,life:1,age:1}],
  choices:[...blank.choices,{act:'等待',p:3104},{act:'移动',p:3105,d:1,land:'林地',march:1,grain:1,guard:1,road:false},{act:'传信',peer:7,life:1}],
  trace:[{t:1,act:'探索',p:3104,hp:91,food:71,water:90,bag:0,wood:0,stone:0,delta:{hp:0,food:-1,water:1,bag:0,wood:0,stone:0}}]})
 if(protocol>=6){
  // Exercise a delayed outcome, a plan in progress and urgent needs.
  // The probes discard all memory. No preference or result is scored.
  const last={check:'walk',act:'前往',intent:'探索',goal:3,hours:4,before:0,after:0,ok:false}
  const choices=blank.choices.concat([{act:'等待'},{act:'采木',d:1},{act:'前往',peer:4,d:2},{act:'觅食',d:2}])
  decide(m,{...blank,t:12,choices,trials:[last]})
  decide(m,{...blank,t:13,choices,trials:[last,{...last,after:4,ok:true}],
   me:{...blank.me,food:15,water:29},plan:{check:'bag',goal:1,hours:5,idea:'试试'}})
  if(protocol>=7){
   const spent={seen:4,same:1,moved:3,waiting:1,other:'赶路',otherHours:2,peak:3,first:3,food:-4,water:-4,hp:0}
   decide(m,{...blank,t:18,choices,trials:[{...last,spent}],plan:{check:'food',goal:77,hours:6,idea:'想一想',spent:{...spent,first:null,peak:69}}})
   decide(m,{...blank,t:19,choices,trials:[{...last,check:'quality',after:null,spent:{...spent,first:null,peak:null}}]})
  }
 }
 rewrite(m,[],[])
 return m
}
export function rewrite({code,title,idea,learn},notes,returns){
 const out=think(learn,{code,title,idea,notes,returns},{rewrite:true})
 if(out!==null&&(!record(out)||typeof out.code!=='string'||!prose(out.title,16)||!prose(out.idea,120)))
  throw Error('研究程序没有生成完整的下一版')
 return out
}
