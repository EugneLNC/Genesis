// Read-only reconstruction for the player. Do not derive public facts from
// private memories, and keep a changed plan distinct from its settlement.
const describe=m=>m.learnChanged&&m.decisionChanged?'判断和学习两段程序':m.learnChanged?'学习的程序':m.decisionChanged?'做判断的程序':'参考的经验'
// Preserve at most the shared samples behind observed differences. These
// records never put an extinct program back in the hands of a villager.
export function rememberLine(s,m){
 if(!m?.evidence||!s.inspection)return
 const o=s.inspection.origins??={}
 const known=id=>s.books[id]||o[id]
 for(let i=0;i<5&&m;i++){
  if(!m.teacher&&!m.model)break
  const {id,parent,teacher,t,posted,model,decisionChanged,exampleChanged,learnChanged,evidence}=m
  if(!o[id]&&evidence){
   const {size,t:at,p,notes}=evidence
   const samples=notes.filter(n=>n.age===undefined).flatMap(n=>n.samples||[])
    .map(({sign,what,quality})=>({sign,what,quality}))
   o[id]={id,parent,t,posted,teacher,model:model?{name:model.name}:undefined,decisionChanged,exampleChanged,learnChanged,
    evidence:{size,t:at,p,notes:[{samples}]}}
  }
  if(m.model)break
  m=known(m.parent)
 }
 const keep=new Set()
 for(const x of [...s.inspection.work,...s.inspection.acts]){
  let v=x.v
  for(let i=0;i<5&&o[v];i++){
   keep.add(v)
   if(o[v].model)break
   v=o[v].parent
  }
 }
 for(const id of Object.keys(o))if(!keep.has(+id))delete o[id]
}
const source=m=>m.model?.name?'AI 和居民':'居民'
const chapter='一份手稿的去向'
const pad=(v,t,p,heading,text,aside,face,tone='ffda81')=>({t,p,heading,text,aside,face,tone,chapter,paper:v,event:true})
function observed(m,sign){
 const event=m.evidence
 if(!event)return ''
 const data=event.notes.filter(n=>n.age===undefined).flatMap(n=>n.samples||[])
 if(!data.length)return ''
 const relevant=data.filter(s=>s.sign===sign)
 const material=relevant.length?sign:data[0].sign
 const lines=data.filter(s=>s.sign===material).slice(0,3)
 const how=lines.map(q=>'「'+q.what+'」保住 '+q.quality+'%')
 return '说起'+material+'，'+how.join('，')+'。'
}
function early(v,m,s,x){
 const d=m.evidence,letter=s.postcards?.find(q=>q.id===v)
 if(!d)return []
 const a=observed(m,x.sign)
 const trail=[]
 if(m.model&&d.t<m.t){
  const when=letter?.sent??m.posted
  const where=when!=null?'寄出 '+(m.t-when)+' 小时后，回信送到了。':'等到回信来到时，他们还得自己决定试不试。'
  trail.push(pad(v,d.t,d.p,d.size+' 个人碰了面',
   (a||'他们愿意说出自己的见闻，向外请教。')+'他们把问题和手里的第 '+m.parent+' 稿一起交给了 AI。',
   '记下碰面的地方。日子照常过，原来的稿子仍然能用。','这次会面  ·  '+d.size+' 人','9ad8f9'))
  delete trail.at(-1).paper
  trail.push(pad(v,m.t,d.p,'有人收到了回信',where+'第 '+v+' 稿改了'+describe(m)+'。',
   (letter?'当时有 '+letter.offers+' 人收到邀请。':'')+'接到信的人可以试用，也可以继续用自己的办法。','第 '+v+' 稿  ·  回到会面地','89e4c5'))
 }else{
  const headline=m.model?'AI 写回了新手稿':m.exampleChanged?'第 '+v+' 稿添了新见闻':'碰面后，手稿又变了'
  const rich='第 '+m.parent+' 稿变成第 '+v+' 稿。'+(m.exampleChanged?'原来的判断和学习方法还在用。':'这次改了'+describe(m)+'。')
  trail.push(pad(v,m.t,d.p,headline,a||d.size+' 个人一起交流了各自的经历。',rich,'第 '+v+' 稿  ·  '+source(m),m.model?'89e4c5':'9ad8f9'))
 }
 return trail
}
function comparison(s,x){
 const m=s.books[x.v]||s.inspection?.origins?.[x.v]
 const writer=x.kind==='writer'
 const label=writer?'换回旧学法':'沿用第 '+x.compare+' 稿'
 const phrasing=writer?'在那次会面，给新旧两种学习程序相同的原稿和见闻，各写一次。':'同一个人，同一时刻、同一批材料，亲身经历和试验机会都相同。'
 let outcome
 if(x.field){
  const delta=x.qty-x.oldQty
  const margin=Math.abs(delta)
  const amount=x.style==='meal'?margin.toFixed(1)+' 点饱食':margin+' 份'
  outcome=margin<.01?'两边到手的一样多。':(delta>0?'多得了 ':'少得了 ')+amount+'。'
 }else outcome='这里只比较选择。能不能办成，还要看实况。'
 const heading=x.field?(x.change<0?'新招也有吃亏的时候':x.change>0?x.name+'换了做法':'所选不同，结果一样'):x.name+'有了另一种打算'
 const difference=x.field?'处理'+x.sign+'时，'+label+'会选「'+x.before+'」，'+x.name+'用了「'+x.after+'」。':
   label+'会选「'+x.before+'」，'+x.name+'选了「'+x.after+'」'+(x.before===x.after?'，但换了目标。':'。')
 const face=x.name+'  ·  '+x.after
 const b=pad(x.v,x.t,x.p,heading,difference+outcome,phrasing+(x.field?'只有右边进入实况。':''),face,
  x.change<0?'ffa487':'89e4c5')
 b.check=x
 if(!x.field)b.aside=writer?phrasing:'这是两份手稿当时提出的打算，只有新稿的选择进入结算。'
 if(writer&&x.status==='retained')b.aside+='旧学法这次会留用原稿。'
 if(m)b.origin=m.parent
 return b
}
function line(s,x){
 const pages=[]
 const source=id=>s.books[id]||s.inspection?.origins?.[id]
 let m=source(x.v)
 for(let i=0;i<5&&m;i++){
  if(!m.teacher&&!m.model)break
  pages.unshift(...early(m.id,m,s,x))
  if(m.model)break
  m=source(m.parent)
 }
 pages.push(comparison(s,x))
 return pages
}
export function studyTrails(s){
 const a=s.inspection
 if(!a)return []
 const items=[...a.work,...a.acts]
 const list=[]
 const seen=new Set()
 for(const x of items){
  if(x.t==null)continue
  const id=x.v+'-'+x.kind+'-'+(x.field||x.act)+'-'+(x.change??'')
  if(seen.has(id))continue
  seen.add(id)
  const beats=line(s,x)
  const labels=x.kind==='writer'?'两种学法':x.field?'新旧手稿':'日常决定'
  list.push({label:labels+'  ·  '+x.name+'的'+x.act,beats,case:x})
 }
 return list.sort((a,b)=>Number(b.case.kind==='writer')-Number(a.case.kind==='writer')||b.case.t-a.case.t)
}
