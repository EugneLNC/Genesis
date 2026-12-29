// The stamp is evidence of a transmission, not a name for a program.
// Someone else may know precisely the same program independently. Only
// follow offers made through the specific copy the player sent.
const KEEP=5, WINDOW=72, LIMIT=48
function find(w,stamp){
 if(!stamp)return
 const page=w.river?.wind?.pages.find(x=>x.no===stamp[0])
 if(!page||w.t>page.at+WINDOW)return
 const r=page.receipts[stamp[1]]
 if(r)return {page,r}
}
export function openWind(w,{v,title,author,p,source,from}){
 const l=w.river.wind??={seq:0,pages:[]}
 const page={no:++l.seq,at:w.t,v,title,author,p,source,from,receipts:[],changed:[]}
 l.pages.unshift(page)
 if(l.pages.length>KEEP)l.pages.pop()
 return page
}
export function stampWind(w,page,a,q,parent=null){
 if(!q||page.v!==q.id)return
 const i=page.receipts.length
 if(i>=LIMIT){page.full=true;return}
 q.wind=[page.no,i]
 page.receipts.push({id:a.id,life:a.life,name:a.name,p:a.p,t:w.t,clan:a.tribe||0,
  ...(parent===null?{}:{parent,source:q.source})})
}
export function passWind(w,a,q,from){
 const h=from?.agency
 if(!h?.link?.wind||h.v!==q.id||h.tried!==q.id||from.life!==h.life||!['传信','家传'].includes(q.source))return
 const found=find(w,h.link.wind)
 if(found&&found.r.id===from.id&&found.r.life===from.life&&found.r.tried!=null)
  stampWind(w,found.page,a,q,h.link.wind[1])
}
export function answerWind(w,q,how){
 const x=find(w,q?.wind)
 if(!x||x.r.reply!=null)return
 x.r.reply=w.t
 x.r.how=how
}
export function useWind(w,h,m,a,act,original,craft=null){
 const x=find(w,h?.link?.wind)
 if(!x||x.page.v!==m.id||x.r.id!==a.id||x.r.life!==a.life||x.r.how!=='接受')return
 if(!craft&&x.r.decision==null)x.r.decision={t:w.t,p:a.p,act}
 if(x.r.tried!=null)return
 Object.assign(x.r,{tried:w.t,place:craft?.p??a.p,act,original,...(craft?{craft}:null)})
}
// A local descendant is tagged only for a real meeting attended by someone
// who already tried THIS copy and is currently using it as the parent.
export function reviseWind(w,m,job,authors){
 if(m.model||job.t!==w.t||!m.evidence)return
 const seen=new Set()
 for(const a of authors){
  const h=a.agency
  if(h?.life!==a.life||h.v!==job.v||m.parent!==job.v)continue
  const x=find(w,h.link?.wind)
  if(!x||seen.has(x.page.no)||x.r.id!==a.id||x.r.life!==a.life||x.r.tried==null||x.r.tried>job.t)continue
  seen.add(x.page.no)
  if(x.page.changed.length<8){
   const row={v:m.id,t:w.t,p:job.p,who:a.id,name:a.name,title:m.title}
   if(w.river.play==='sandbox'){
    row.size=job.members.length
    row.action=!!m.decisionChanged
    row.teaching=!!m.learnChanged
    row.example=!!m.exampleChanged
    // A pair of mentions can refer to one piece of work. Show them as
    // notes, never as two distinct successful experiments or a cause.
    const samples=job.notes.flatMap(n=>n.samples||[]).filter(n=>n.sign&&n.what&&Number.isFinite(n.quality))
    if(samples.length)row.note={sign:samples[0].sign,what:samples[0].what,quality:samples[0].quality}
   }
   x.page.changed.push(row)
  }
  else x.page.more=true
 }
}
// Short observation of a specific descendant, even if the manuscript
// later leaves the library. Only record tests already done by the game.
// This is a version comparison, not evidence that a letter caused a win.
export function scoreWind(w,m,lane,change=null){
 if(w.river.play!=='sandbox')return
 for(const page of w.river.wind.pages){
  if(w.t>page.at+WINDOW||page.v!==m.parent)continue
  const c=page.changed.find(item=>item.v===m.id)
  if(!c)continue
  const stats=c[lane]??={n:0,diff:0,up:0,down:0}
  stats.n++
  if(!change)continue
  stats.diff++
  if(change.change>0)stats.up++
  if(change.change<0)stats.down++
  if(!stats.first)stats.first={...change}
 }
}
export function reportWind(w,page=w.river?.wind?.pages[0]){
 if(!page)return null
 const competitive=w.river.play!=='sandbox'
 const rows=page.receipts.map(q=>{
  const a=w.people[q.id-1]
  const lost=!a||a.id!==q.id||a.life!==q.life||!!a.dead
  const state=q.tried!=null?'试过':q.how==='拒绝'?'未采纳':q.how==='略过'?'错过':
   w.t>=page.at+WINDOW?'期满':lost?'离世':q.how==='接受'?'接下':'未读'
  return {...q,state}
 })
 const direct=rows.filter(x=>x.parent==null)
 const readers=new Set(rows.filter(x=>x.tried!=null).map(x=>x.id+'-'+x.life))
 const carried=rows.filter(x=>x.parent!=null)
 const closed=w.t>=page.at+WINDOW
 const base={no:page.no,at:page.at,v:page.v,title:page.title,p:page.p,source:page.source,
  elapsed:Math.min(WINDOW,w.t-page.at),closed,n:direct.length,readers:readers.size,passed:carried.length,
  learned:direct.filter(x=>x.tried!=null).length,rewrites:page.changed.length,more:!!page.more,full:!!page.full}
 // In competitions show aggregate visible activity only. No thoughts or
 // disclosure of an individual's refusal to follow a god.
 if(competitive)return base
 return {...base,rows,author:page.author,from:page.from,changed:page.changed,
  accepted:direct.filter(x=>x.how==='接受').length,
  declined:direct.filter(x=>x.how==='拒绝').length}
}
export function windBanner(w){
 const d=reportWind(w)
 if(!d)return
 return {no:d.no,v:d.v,at:d.at,n:d.n,learned:d.learned,readers:d.readers,passed:d.passed,rewrites:d.rewrites}
}
