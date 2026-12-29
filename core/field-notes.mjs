// A proposal, an action taken and an observed result are three distinct events.
// These notes are only for the observer, never fed into the resident's choices.
const personal=new Set(['学法','试验','行路','田作','退路','渔计','辨路','炉法'])
export function enroll(w,x){
 const v=w.river.versions[x.codeVersion]
 if(!x.adopted||!v||v.source!=='DeepSeek')return
 v.practiceLog={version:v.id,count:0,reports:0,rows:[]}
}
function evidence(w,id){
 if(!id)return
 const q=w.river?.versions[id]?.practiceLog
 return q?.version===id?q:null
}
function append(q,k,note){
 q[k]++
 if(!q.first)q.first=note
 q.rows.push(note)
 if(q.rows.length>4)q.rows.shift()
}
export function applied(w,id,p,what){
 const q=evidence(w,id)
 if(!q)return
 append(q,'count',{t:w.t,p,what})
}
export function resultOf(w,id,p,what){
 const q=evidence(w,id)
 if(!q||!q.count)return
 append(q,'reports',{t:w.t,p,what,report:true})
}
export function journal(w,id,expose,owner){
 const r=w.river
 const allowed=x=>!personal.has(x.role)||expose&&x.id===id&&x.life===owner.life||
   !id&&r.play==='sandbox'&&w.people[x.id-1]?.life===x.life
 const all=(r.intelligence||[]).filter(allowed)
 const status={adopted:0,observed:0,reported:0,n:all.length,cost:0,unknown:0}
 for(const x of all){
  status.cost+=x.cost||0
  if(!x.adopted)continue
  status.adopted++
  const q=evidence(w,x.codeVersion)
  if(!q)status.unknown++
  if(q?.count)status.observed++
  if(q?.reports)status.reported++
 }
 const intelligence=all.slice(-10).reverse().map(x=>({...x,practice:evidence(w,x.codeVersion)||undefined}))
 return {intelligence,journal:status}
}
