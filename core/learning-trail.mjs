// The timeline is for the observer alone. It never chooses a student, a
// teacher, an action or a successor. Keep one legible change per category
// AND occupation, including failures, rather than a log per resident.
export function witnessCraft(w,a,h,c,x,m,k,prior){
 const direct=x.quality-x.alone,zero=x.quality-x.prior
 const remembered=prior&&x.what!==prior[3]&&x.t>prior[1]
 const own=remembered&&!direct&&x.quality>prior[4]&&zero>0
 if(!own&&!direct)return
 const bucket=c.trails??={}
 const key=own?'self':direct<0?'loss':'share'
 const delta=direct||x.quality-prior[4]
 const impact=x.qty!==(direct?x.priorQty:x.expected)
 const link=h.link?.id===x.v?h.link:null
 const who=link?.from?w.people[link.from-1]?.name:null
 const types=[key]
 if(direct&&link?.source==='家传')types.push('family')
 if(direct&&m.source==='共研')types.push('study')
 if(direct&&link?.source==='传信')types.push('letter')
 const score=Math.abs(delta)+(impact?50:0)+(who?12:0)
 if(types.every(t=>bucket[t+k]?.score>=score))return
 const most=m.evidence
 const recent=most?.notes?.flatMap(n=>n.samples||[]).filter(r=>r.sign===x.sign&&r.kind===x.kind)||[]
 const talked=recent.find(r=>r.what===x.what)
 const row={...x,name:a.name,field:k,source:m.source,through:!!direct,impact,score,
  version:{parent:m.parent,born:m.t,depth:m.depth,judge:!!m.decisionChanged,learn:!!m.learnChanged},
  ...(link?{via:link,...(who?{who}:{})}:{}),
  ...(most?{discussed:{size:most.size,t:most.t,p:most.p,same:recent.length,
   ...(talked?{hand:talked.what,quality:talked.quality}:{})}}:{}),
  ...(prior?{last:{t:prior[1],p:prior[2],what:prior[3],quality:prior[4],v:prior[5]}}:{})}
 for(const t of types)if(!bucket[t+k]||score>bucket[t+k].score)bucket[t+k]=row
}

export function turns(c){
 const tales=[],taken=new Set(),crafts=new Set()
 const all=Object.entries(c.trails||{}).sort((a,b)=>b[1].score-a[1].score||a[1].t-b[1].t)
 for(const flavor of ['self','share','loss','family','study','letter']){
  const candidates=all.filter(([k,x])=>k.startsWith(flavor)&&!taken.has(x.t+'/'+x.id))
  const picked=candidates.find(([,x])=>!crafts.has(x.field)&&x.impact)??candidates[0]
  if(!picked)continue
  const x=picked[1]
  taken.add(x.t+'/'+x.id);crafts.add(x.field)
  tales.push({flavor,...x})
 }
 return tales
}
