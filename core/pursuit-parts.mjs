// Module ids refer to a validated parent, never to a client supplied range.
// Reconstruct only the exact linker shape. Everything else is a single
// authored function. No matching by guessed snippet, indentation or line no.
import {parse} from 'acorn'
import {joinAuthors} from './pursuit-join.mjs'

function split(s){
 const root=parse(s,{ecmaVersion:2022}).body[0]?.expression
 const list=root?.body?.body
 return ['f','d'].map((k,i)=>{
  const def=list?.[i]?.declarations?.[0]
  if(def?.id?.name!==k||def.init?.type!=='ArrowFunctionExpression')throw Error('未能核实分段')
  return s.slice(def.init.start,def.init.end)
 })
}
export function sections({code,learn}){
 if(!code.includes('/*@life*/'))return
 try{
  const [first,daily]=split(code),[old,reflect]=split(learn)
  const base={code:first,learn:old},life={code:daily,learn:reflect}
  const round=joinAuthors(base,life)
  if(round.code===code&&round.learn===learn)return {base,life}
 }catch{}
}
function validatePart(src,label){
 if(typeof src!=='string'||src.length>14336)throw Error('研究程序缺失或过长')
 let tree
 try{tree=parse(src,{ecmaVersion:2022})}
 catch(e){
  let kind='语法有误'
  if(e.message?.startsWith('Unterminated string'))kind='字符串未闭合'
  if(e.message?.startsWith('Unterminated template'))kind='模板未闭合'
  if(e.message?.startsWith('Unterminated comment'))kind='注释未闭合'
  // Include a location, never guest text, in the public fault notice.
  const at=e.loc?'第 '+e.loc.line+' 行第 '+(e.loc.column+1)+' 列':''
  throw Error('研究程序 '+label+' '+at+kind)
 }
 const f=tree.body[0]?.expression
 if(tree.body.length!==1||f?.type!=='ArrowFunctionExpression'||f.async||f.params.length!==1)
  throw Error('研究程序 '+label+' 需要单输入的同步箭头函数')
}
export function revisePart(parent,raw,revision=5){
 if(!raw||raw.decline||typeof raw.code!=='string')return raw
 const p=raw.code.match(/^@(life|base|all)\s+/i)
 const name=p?.[1].toLowerCase()||'all'
 const parts=name==='all'?null:sections(parent)
 const old=parts?parts[name]:parent
 if(name!=='all'&&!parts)throw Error('旧稿没有可以独立替换的这一段')
 const read=(s,prev)=>s?.trim()==='KEEP'?prev:s?.trim()
 const code=read(raw.code.slice(p?.[0].length||0),old.code),learn=read(raw.learn,old.learn)
 if(!code||!learn)throw Error('新手稿缺少可执行的部分')
 if(revision>=7){validatePart(code,'DECIDE');validatePart(learn,'LEARN')}
 const written={title:raw.title,idea:raw.idea,code,learn}
 if(!parts)return written
 const piece=name==='base'?joinAuthors(written,parts.life):joinAuthors(parts.base,written)
 if(!sections(piece))throw Error('新片段不符合函数接口')
 return {...piece,title:raw.title,idea:raw.idea}
}
export function studySections(method,notes,returns){
 const parts=sections(method)
 if(!parts)return {notes,returns,previous:method,task:'交完整手稿。可在 DECIDE 或 LEARN 位置单独写 KEEP 保留这一函数。不要复述未改的部分。'}
 const task=`依据同伴这一次愿意分享的证据，自主选择一块最值得探索的问题，写出新的行为和学法。不要重新抄写整份旧程序。
旧程序有两位作者。base 控制工作、日常本能提案和交流，life 处理自己的生活打算。可自由重构任意一个模块，也可以提交紧凑的全新程序。按之前五个标记输出。特别约定如下，优先于上文的格式说明。
在 [DECIDE] 后另起一行写 @life 或 @base，然后再另起一行写该模块真正的新箭头函数 x=>{...}。在 [LEARN] 后另起一行写同模块的 u=>{...} 函数，不再写@。你也可以在任一个函数的位置单独写 KEEP，意思是照用旧稿，既不用抄也不会丢失。可把决定权留给新的学法，不能只填数据和改数字。模块代码精简到合计约四千字节，避免抄过长。无依据请 [DECLINE] 原因。若决定从头设计整份通用程序才写 @all 并实现劳动与日常两种调用。
@life 只在非工作时运行。x.habit 是已有提案对象，含 pick、why、next，偶尔有 study、adopt、drop、signal、teach。你的日常函数可以沿用它只返回局部覆盖的字段或{}，可返回自己的 memory（独立400字节）。该模块 LEARN 的 u.code 是 life 的独立 DECIDE 代码，你可返回 null 或 {title,idea,code} 其中 code 是完整的新一代 life 箭头函数。相互讨论的目标可以失败，下一步怎么办要有学习的能力。
@base 遵照主接口，工作时直接给出结果，生活时给出提案。其 LEARN 获得和返回的是整份 DECIDE 拼装稿，base.code 原文嵌在里面，须保留拼装。
只交新模块。用自然的中文说出究竟看到什么、想怎样做、可能给谁添麻烦，不能声称已成功。每个模块可以重写自己的学习能力，所有成果均先由当事人自行选择尝试。`
 return {notes,returns,task,previous:{title:method.title,idea:method.idea,...parts}}
}
