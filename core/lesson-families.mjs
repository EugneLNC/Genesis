// Small history of accepted remote contributions, plus actual rewrites
// descended from each of them. Use exact learning source equality, never
// an approximate name or depth. Do not keep discarded programs alive.
import {digest} from './agency-methods.mjs'
function create(m){
 const b=m.evidence
 return {id:m.id,t:m.t,parent:m.parent,learn:digest(m.learn),meeting:b.t,size:b.size,p:b.p,title:m.title,
  idea:m.idea,altered:!!m.learnChanged,decision:!!m.decisionChanged,offers:0,
  starts:0,children:0,tried:0,errors:0,history:[]}
}
function register(data,m,parent){
 if(m.model&&m.evidence){
  const node=create(m)
  data.unshift(node)
  if(data.length>10)data.pop()
  return node.id
 }
 const key=parent&&data.find(x=>x.id===parent)
 if(!key)return
 key.children++
 return key.id
}
function count(data,id,fn){
 if(!id||!data)return
 const x=data.find(o=>o.id===id)
 if(x)fn(x)
}

export function published(s,m,parent){
 if(s.protocol<6||!m.model&&!parent?.lineage)return
 const root=register(s.lineages??=[],m,parent?.lineage)
 if(root)m.lineage=root
}
export function offered(s,m,offers){
 if(m.lineage===m.id)count(s.lineages,m.id,q=>{q.offers=offers})
}
export function opened(s,m){
 count(s.lineages,m.lineage,q=>{
  if(q.id===m.id)q.starts++
  else if(m.starts===1)q.tried++
 })
}
export function technical(s,m){
 count(s.lineages,m.lineage,q=>{q.errors++})
}

function survey(w,registry,key,raw){
 const now=new Map(registry.map(x=>[x.id,{carrying:0,direct:0,used:0,same:0,learn:x.learn}]))
 const codes=new Map()
 const s=w.river.agency
 for(const a of w.people){
  if(a.dead||a.kind!=='human'||!a.agency||a.agency.life!==a.life)continue
  const m=s.books[a.agency.v]
  const id=m&&key(m)
  const row=id&&now.get(id)
  if(!row)continue
  row.carrying++
  if(m.id===id)row.direct++
  if(!raw){
   if(!codes.has(m.id))codes.set(m.id,digest(m.learn))
   if(codes.get(m.id)===row.learn)row.same++
  }
  if(a.agency.tried===m.id||a.agency.uses>0)row.used++
 }
 const rows=[]
 for(const x of registry){
  const {carrying,direct,used,same}=now.get(x.id)
  const point=[w.t,carrying,direct,used]
  if(raw){
   const list=x.history
   if(list.at(-1)?.[0]===w.t)list.pop()
   list.push(point)
   if(list.length>40)list.splice(1,1)
  }else{
   const history=x.history.slice()
   if(history.at(-1)?.[0]===w.t)history.pop()
   history.push(point)
   const {learn,...publicFields}=x
   rows.push({...publicFields,history,carrying,direct,used,same})
  }
 }
 return rows
}
export function countFamilies(w){
 const r=w.river.agency.lineages
 if(w.t%24===0&&r?.length)survey(w,r,m=>m.lineage,true)
}
export function familyView(w){
 const r=w.river?.agency?.lineages
 if(r?.length&&w.river.play==='sandbox')return survey(w,r,m=>m.lineage,false)
}

// Historical reader for games that predate this additional bookkeeping.
// It reproduces the publication order exactly without mutating the world.
export function familyReader(){
 const roots=new Map(),prior=new Map(),registry=[]
 const select=m=>roots.get(m.id)
 let cursor=0
 return {
  take(w){
   const s=w.river.agency
   for(let v=cursor+1;v<=s.seq;v++){
    const m=s.books[v]
    if(!m)throw Error('缺少刚写下的手稿')
    const n=register(registry,m,roots.get(m.parent))
    if(n){
     roots.set(v,n)
     if(n===v)registry[0].offers=s.postcards?.find(x=>x.id===v)?.offers??0
    }
   }
   cursor=s.seq
   for(const m of Object.values(s.books)){
    const id=select(m)
    if(!id)continue
    const o=prior.get(m.id)
    if(o&&o.starts===m.starts&&o.failed===m.failed)continue
    count(registry,id,q=>{
     if(m.id===q.id)q.starts=m.starts
     else if(!o?.starts&&m.starts)q.tried++
     q.errors+=m.failed-(o?.failed||0)
    })
    prior.set(m.id,{starts:m.starts,failed:m.failed})
   }
   if(w.t%24===0&&registry.length)survey(w,registry,select,true)
  },
  read:w=>survey(w,registry,select,false)
 }
}
