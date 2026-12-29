// Two distinct questions. Would the manuscript's *direct parent* choose a
// different action? Would the previous learning function write a different
// program from the same notes? Both checks are strictly observational.
import {scoreWind} from './wind-trail.mjs'
import {rememberLine} from './study-trails.mjs'
import {amendment,program,rewrite,decide} from './agency-methods.mjs'

// At most three parent programs stay available to the observer even if
// an asynchronous proposal took longer than the village kept its notes.
// This archive cannot be read or adopted by another resident.
export function rememberParent(s,b){
 const recent=lab(s).sources??=[]
 if(recent.some(x=>x.id===b.id))return
 unique(recent,{id:b.id,code:b.code,learn:b.learn},3)
}
function compareTo(s,id){return s.books[id]??s.inspection?.sources?.find(x=>x.id===id)}
function unique(list,row,max=6){
 list.unshift(row)
 if(list.length>max)list.length=max
}
const total=()=>({n:0,changed:0,up:0,down:0,kept:0,old:0,failed:0})
const stats=(m,k)=>m[k]??=total()
const lab=s=>s.inspection??={twins:[],writers:[],acts:[],work:[]}

// A rewrite may be incompatible with an old program format. An invalid
// counterproposal is never called a win, nor used as a substitute baseline.
export function reviewWriter(w,m,parent,job,validate){
 const s=w.river.agency
 if(m.source==='共研')return
 const author=parent.learnChanged?parent:s.books[parent.teacher]
 if(!author||author.teaching!==parent.teaching)return
 m.teacher=author.id
 const a=lab(s),old=compareTo(s,author.parent)
 const row={t:w.t,p:job.p,v:m.id,teacher:author.id,ancestor:author.parent,parent:parent.id}
 unique(a.writers,row,10)
 author.generated=(author.generated||0)+1
 if(!old){row.status='missing';return}
 try{
  const prev=rewrite({...parent,learn:old.learn},job.notes,job.returns)
  let alt=parent
  if(prev){
   const candidate=program(prev,parent)
   if(amendment(parent,candidate,job.notes).changed){
    validate(candidate)
    alt=candidate
   }
  }
  row.status=alt===parent?'retained':alt.code===m.code?'same':'different'
  if(m.code===alt.code)return
  const known=Object.values(s.books).find(x=>x.code===alt.code)
  const pair={v:m.id,t:w.t,status:row.status,teacher:author.id,ancestor:author.parent}
  if(known)pair.original=known.id
  else pair.code=alt.code
  unique(a.twins,pair,5)
 }catch{row.status='incompatible'}
}
function options(s,m){
 const list=[]
 const parent=compareTo(s,m.parent)
 if(parent)list.push({key:'parentTest',kind:'parent',ref:parent,compare:m.parent})
 const pair=s.inspection?.twins.find(x=>x.v===m.id)
 if(pair){
  const ref=pair.code?pair:compareTo(s,pair.original)
  if(ref)list.push({key:'writerTest',kind:'writer',ref,compare:pair.ancestor,teacher:pair.teacher,status:pair.status})
 }
 return list
}
function keepChoice(a,key,row){
 const list=a[key]
 // One example per revision and comparison. Leave space for both losses
 // and gains. Data can describe a choice, never what the actor was thinking.
 const i=list.findIndex(x=>x.v===row.v&&x.kind===row.kind&&x.act===row.act&&x.change===row.change)
 if(i>=0){
  if(row.strength<=list[i].strength)return
  list.splice(i,1)
 }
 unique(list,row,12)
}
function clue(w,m,k,a){
 return {v:m.id,t:w.t,p:a.p,person:a.id,life:a.life,name:a.name,kind:k.kind,compare:k.compare,
  ...(k.teacher?{teacher:k.teacher,status:k.status}:{})}
}
export function reviewHands(w,a,m,input,fact,tryMethod,level,cargo){
 if(!m.model&&!m.teacher)return
 const s=w.river.agency,c=lab(s)
 for(const k of options(s,m)){
  const x=stats(m,k.key)
  let choice
  try{choice=k.ref.id===1?input.work.options.indexOf(fact.formerHand):tryMethod(k.ref,input)}
  catch{x.failed++;continue}
  if(choice<0){x.failed++;continue}
  const q=level(choice),n=cargo(q)
  x.n++;x.old+=q;x.kept+=fact.quality
  if(choice===fact.pick){
   if(w.river.wind&&k.kind==='parent')scoreWind(w,m,'work')
   continue
  }
  x.changed++
  if(q<fact.quality)x.up++
  if(q>fact.quality)x.down++
  const row={...clue(w,m,k,a),p:fact.p,act:fact.kind,sign:fact.sign,field:fact.field,style:fact.style,
   before:input.work.options[choice],after:fact.what,initial:q,actual:fact.quality,oldQty:n,qty:fact.qty,
   strength:Math.abs(q-fact.quality)+(n!==fact.qty?100:0),change:Math.sign(fact.quality-q)}
  if(w.river.wind&&k.kind==='parent')scoreWind(w,m,'work',row)
  keepChoice(c,'work',row)
  rememberLine(s,m)
 }
}

export function reviewAct(w,m,input,actual,resolve){
 if(!m.model&&!m.teacher)return
 const s=w.river.agency,c=lab(s)
 for(const k of options(s,m)){
  const key=k.key==='parentTest'?'intentTest':'authorIntent'
  const x=m[key]??={n:0,changed:0,failed:0}
  let before
  try{before=resolve(decide(k.ref,input).pick)}
  catch{x.failed++;continue}
  x.n++
  if(actual.action===before.action&&actual.peer===before.peer&&actual.target===before.target){
   if(w.river.wind&&k.kind==='parent')scoreWind(w,m,'plan')
   continue
  }
  x.changed++
  const row={...clue(w,m,k,actual.a),act:actual.action,before:before.action,after:actual.action,
   moved:actual.target!==before.target,partner:actual.peer!==before.peer,strength:actual.action!==before.action?2:1}
  if(w.river.wind&&k.kind==='parent')scoreWind(w,m,'plan',row)
  keepChoice(c,'acts',row)
  rememberLine(s,m)
 }
}
export function reviewView(s){
 const a=s.inspection||{}
 // No private memories or alternative source code in the public feed.
 const rows=[]
 for(const item of Object.values(s.books)){
  if(!item.model&&!item.teacher)continue
  if(!item.parentTest&&!item.intentTest&&!item.generated)continue
  const {id,parent,teacher,t,starts,generated,parentTest,intentTest,writerTest,authorIntent,learnChanged,decisionChanged}=item
  rows.push({id,parent,teacher,t,starts,generated,parentTest,intentTest,writerTest,authorIntent,learnChanged,decisionChanged})
 }
 return {drafts:rows.slice(-18).reverse(),work:a.work||[],acts:a.acts||[],writers:a.writers||[]}
}
