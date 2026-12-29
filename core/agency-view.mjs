// Return the public history of ideas, never a resident's working memory,
// private signals, contents of pending requests or the list of recipients.
import {readMeeting,editionLabel,readEdition} from './lesson-reading.mjs'
import {windSources} from './wind-mail.mjs'
import {familyView} from './lesson-families.mjs'
import {aimsView} from './pursuit.mjs'
import {rainDiary} from './glass.mjs'
import {studyTrails} from './study-trails.mjs'
import {reviewView} from './learning-evidence.mjs'
import {results} from './learning-results.mjs'
function passage(before,after){
 if(before===after)return null
 const a=before.split('\n'),b=after.split('\n')
 let i=0,j=0
 while(i<a.length&&i<b.length&&a[i]===b[i])i++
 while(j<a.length-i&&j<b.length-i&&a[a.length-j-1]===b[b.length-j-1])j++
 return {at:i+1,before:a.slice(i,a.length-j).join('\n'),after:b.slice(i,b.length-j).join('\n')}
}
export function collectiveView(w,version=0){
 const s=w.river?.agency
 if(!s)return
 let people=0,active=0,practiced=0
 const holders=new Map()
 for(const a of w.people){
  if(a.kind!=='human'||a.dead)continue
  people++
  const h=a.agency?.life===a.life?a.agency:null,v=h?.v||1
  if(v!==1)active++
  if((h?.uses||h?.tried===v)&&v!==1)practiced++
  holders.set(v,1+(holders.get(v)||0))
 }
 const books=Object.values(s.books)
 const methods=books.map(m=>({
  id:m.id,t:m.t,title:m.title,label:editionLabel(m),parent:m.parent,source:m.source,depth:m.depth,live:holders.get(m.id)||0,
  starts:m.starts,shifted:m.distinct,learnChanged:!!m.learnChanged,decisionChanged:!!m.decisionChanged,exampleChanged:!!m.exampleChanged
 })).reverse()
 const page={...(s.lineages?{families:familyView(w)}:{}),...(w.river.glaze?{glass:rainDiary(w)}:{}),evidence:reviewView(s),trails:studyTrails(s),work:results(w),conduct:s.conduct,counts:{...s.counts},people,active,practiced,methods,journal:s.journal.slice(0,16),
  ...(s.protocol>=4?{aims:aimsView(w)}:{}),meeting:s.lastMeeting?{...s.lastMeeting,reading:readMeeting(s.lastMeeting)}:s.lastMeeting,answer:s.lastAnswer,queued:s.queue.length,base:s.books[1].title,
  letters:(s.postcards||[]).map(row=>{
   const item=s.books[row.id]
   return {...row,...(item?{starts:item.starts,drops:item.drops,comparisons:item.paired,
    distinct:item.distinct,results:item.results}:{}),archived:!item&&!!row.id}
  }),
  depth:Math.max(0,...books.filter(m=>m.uses||m.starts).map(m=>m.depth))}
 const m=Number.isSafeInteger(version)&&s.books[version]
 if(m){
  const p=s.books[m.parent]
  page.selected={...m,canSend:!!(m.id>1&&m.starts&&holders.get(m.id)&&w.river.play==='sandbox'&&windSources(w).some(r=>r.v===m.id)),reading:readEdition(s,m,w.river.play==='sandbox'),live:holders.get(m.id)||0,from:p?.title,
   changes:p?passage(p.code,m.code):null,lesson:p?passage(p.learn,m.learn):null}
 }
 return page
}
