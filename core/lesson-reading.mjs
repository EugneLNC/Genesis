// A reader's view of what was *actually shared*. No private memories,
// extra calls, evaluation of code or fabricated quotes. Keep the manuscript
// intact. A note can describe a different activity from its author's idea.
const terms={
 food:['饱食','点'],water:['水分','点'],hp:['体力','点'],bag:['身上的粮','份'],wood:['手头的木料','份'],
 stone:['手头的石料','份'],give:['分出去的粮','份'],tell:['送出的信','封'],walk:['离出发地的距离','格'],
 quality:['材料完好率','%'],deposit:['送进仓的粮','份']
}
const num=(x,k)=>Number.isFinite(x)?Math.round(x*10)/10+(terms[k][1]==='%'?'':' ')+terms[k][1]:'没有记录'
const sum=(n,k)=>Number.isFinite(n)&&n>0?num(n,k):''
const movement=s=>s==='前往'?'赶路':s
function receipt(x){
 const k=x.check
 if(!Object.hasOwn(terms,k)||!Number.isFinite(x.goal)||!(x.hours>0))return
 const thing=terms[k][0]
 const goal=num(x.goal,k)
 const time=x.hours+' 小时'
 const lead=x.act?'从「'+movement(x.act)+'」开始，':''
 const want={
  walk:'离开起点至少 '+goal,wood:'手里有 '+goal+'木料',stone:'手里有 '+goal+'石料',
  bag:'身上带着 '+goal+'粮',tell:'送出 '+goal+'信',give:'分出 '+goal+'粮',
  deposit:'把 '+goal+'粮送进仓',quality:'平均能保住 '+goal+' 的材料'
 }
 const line=lead+'盼着 '+time+'后'+(want[k]||thing+'能到 '+goal)+'。'
 const c=x.spent
 const known=Number.isFinite(x.after)
 let result=!known?'没有留下最终结果。':'到那时'+(x.ok?'有 ':'只有 ')+num(x.after,k)+'。'
 if(c&&known&&!x.ok&&Number.isFinite(c.first)&&c.first>0)result='第 '+c.first+' 小时曾经够了，到点却只剩 '+num(x.after,k)+'。'
 const notes=[]
 if(c&&c.seen>0){
  if(c.same>0&&x.act&&x.act!=='前往')notes.push('有 '+c.same+' 小时在'+x.act)
  if(c.other&&c.otherHours>0&&c.other!=='前往')notes.push('有 '+c.otherHours+' 小时在'+c.other)
  if(!notes.length&&c.waiting>0)notes.push(c.waiting+' 小时在排队')
  if(!notes.length&&c.moved>0)notes.push('有 '+c.moved+' 小时在走动')
 }
 const detail=notes.length?'期间'+notes.slice(0,2).join('，')+'。':''
 const key=x.act?movement(x.act):thing
 return {topic:key,heading:!known?'没等到结果':x.ok?'这次如愿了':'没能如愿',body:line+result+detail}
}
function work(x){
 if(!x?.sign||!x.what||!Number.isFinite(x.quality))return
 return {topic:x.kind||x.sign,heading:'遇到'+x.sign,
  body:'试了「'+x.what+'」，保住了 '+x.quality+'% 的材料。'}
}
function change(x){
 if(!x?.act)return
 const entries=[]
 for(const k of ['food','water','hp','bag','wood','stone']){
  const v=sum(Math.abs(x[k]),k)
  if(v)entries.push(terms[k][0]+(x[k]>0?'多了 ':'少了 ')+v)
 }
 if(!entries.length)return
 return {topic:movement(x.act),heading:'做过的事',body:'这段记录里，'+movement(x.act)+'之后，'+entries.slice(0,2).join('，')+'。'}
}
function noteEntries(row){
 const seen=new Set(),items=[]
 const source=row?.notes||[]
 // Prefer the original observation if a retelling was posted earlier.
 for(const n of source.filter(n=>n.age==null).concat(source.filter(n=>n.age!=null))){
  const parts=[n.trials?.at(-1)&&receipt(n.trials.at(-1)),work(n.samples?.at(-1))]
  if(!parts.some(Boolean))parts.push(change(n.acts?.at(-1)))
  for(const v of parts){
   if(!v||seen.has(v.body+v.heading))continue
   seen.add(v.body+v.heading)
   items.push({...v,retold:n.age!=null})
  }
 }
 return items
}
export function readMeeting(row){
 const all=noteEntries(row)
 // Show a direct account first when there is one. Do not fill the list with
 // the same claim merely because it was repeated by different messengers.
 return all.slice(0,3)
}
function evidenceLabels(m){
 const notes=readMeeting(m.evidence)
 return notes.length?[...new Set(notes.map(n=>n.topic))].slice(0,2).join('、'):''
}
export function editionLabel(m){
 if(m.id===1)return '大家起初用的办法'
 const keys=evidenceLabels(m)
 return keys?'谈起'+keys:m.model?'村民收到了回信':m.learnChanged?'换个学法试试':'一次商量'
}
function summary(m,parent){
 const edits=[]
 if(m.decisionChanged)edits.push('怎么选择下一步')
 if(m.learnChanged)edits.push('下次怎样从经历中学习')
 if(m.exampleChanged)edits.push('哪些做法值得记住')
 if(m.id===1)return '这份办法随开局一起交给了居民。'
 const author=m.model?'AI 在回信中':m.source==='会面'?'村民碰面后一起':'有人'
 const origin=author+'改写了第 '+m.parent+' 稿。'
 let wording=edits.length?'这次改的是'+edits.join('、')+'。':''
 if(!wording&&parent&&parent.code!==m.code)wording='做决定时参考的内容变了。'
 return origin+wording
}
function hand(x){
 return x.name+'遇到'+x.sign+'，上一稿会选「'+x.before+'」，保住 '+x.initial+'%。实际选了「'+x.after+'」，保住 '+x.actual+'%。'+
  (x.style==='meal'?'饱食从预计增加 '+x.oldQty+' 点变成增加 '+x.qty+' 点。':
  x.oldQty===x.qty?'拿到手的都是 '+x.qty+' 份。':'收下 '+x.qty+' 份，旧稿预计能收 '+x.oldQty+' 份。')
}
function move(x){
 if(x.before===x.after)return x.name+'仍然选择「'+movement(x.after)+'」，'+(x.moved?'目的地换了':'来往的对象换了')+'。'
 return x.name+'决定「'+movement(x.after)+'」。同样的处境，上一稿会选「'+movement(x.before)+'」。'
}
export function readEdition(s,m,personal){
 const parent=s.books[m.parent]
 const work=m.parentTest,act=m.intentTest
 const handCount=work?.n||0,actCount=act?.n||0
 const changes=[]
 if(handCount)changes.push('手艺比了 '+handCount+' 次，'+(work.changed?'有 '+work.changed+' 次换了做法。':'每次两稿都选了同一种做法。'))
 if(actCount)changes.push('日常决定比了 '+actCount+' 次，'+(act.changed?'有 '+act.changed+' 次选得不同。':'两稿选择都一样。'))
 const feedback={title:editionLabel(m),source:summary(m,parent),notes:readMeeting(m.evidence),
  inherited:!!parent&&m.idea===parent.idea,changes,
  failed:(work?.failed||0)+(act?.failed||0)}
 if(!personal)return feedback
 const same=x=>x.v===m.id&&x.kind==='parent'&&x.compare===m.parent
 const hands=s.inspection?.work?.find(same)
 const pair=hands||s.inspection?.acts?.find(same)
 if(pair)feedback.example={text:hands?hand(pair):move(pair),t:pair.t,p:pair.p}
 return feedback
}
