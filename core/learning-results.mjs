// Physical outcomes from the worker and paired questions are different data.
// Keep a fixed number of witnessed examples. Nobody can learn by peeking at
// this book. The only learning signal comes from the job that was performed.
import {observeJob} from './pursuit.mjs'
import {logGlass} from './glass.mjs'
import {witnessCraft,turns} from './learning-trail.mjs'
const totals=()=>({cargo:0,cn:0,cp:0,meal:0,hn:0,hp:0})
export function rememberWork(w,a,h,c,r,m,k,industry){
 // Ages/time/location are witness metadata, not part of the model's input.
 const prior=h.efforts?.findLast(f=>f[0]===r.sign)
 if(!h.efforts)h.efforts=[]
 h.efforts.push([r.sign,r.t,r.p,r.what,r.quality,r.v])
 if(h.efforts.length>12)h.efforts.shift()
 const bin=c.store??=totals(),meal=r.style==='meal'
 bin[meal?'meal':'cargo']+=r.qty
 bin[meal?'hn':'cn']+=r.expected
 bin[meal?'hp':'cp']+=r.priorQty
 const key=meal?'hp':'cp'
 industry[key]=(industry[key]||0)+r.priorQty
 if(r.alone!==r.quality){
  const kind=r.alone<r.quality?'passed':'setback'
  c[kind]=(c[kind]||0)+1
 }
 if(h.aim)observeJob(a,r.quality)
 if(w.river?.glaze)logGlass(w,a,h,r,m,k,prior)
 witnessCraft(w,a,h,c,r,m,k,prior)
 if(r.v===1&&r.quality===r.prior&&!prior)return
 const history=c.examples??={}
 // One per craft and direction, including losses. First physically different
 // batch takes precedence over cases with identical integer yields.
 const byTeaching=r.alone!==r.quality
 const source=byTeaching?r.alone:r.prior,qty=byTeaching?r.priorQty:r.expected
 if(source===r.quality)return
 const slot=k+(byTeaching?'Talk':'Self')+(r.quality>source?'Up':'Down')
 const important=qty!==r.qty
 if(history[slot]&&(history[slot].impact||!important))return
 history[slot]={...r,name:a.name,field:k,source:m.source,through:byTeaching,impact:important,
  ...(h.link&&h.link.id===r.v?{via:h.link,who:h.link.from?w.people[h.link.from-1]?.name:undefined}:{}),
  ...(m.evidence?{discussed:{size:m.evidence.size,t:m.evidence.t,p:m.evidence.p}}:{}),
  ...(prior?{last:{t:prior[1],p:prior[2],what:prior[3],quality:prior[4],v:prior[5]}}:{})}
}
function headline(t){
 const pct=n=>Math.round(n/t.n)
 return {n:t.n,initial:pct(t.before),own:pct(t.alone),now:pct(t.kept),better:t.better,worse:t.worse}
}
const unit=(t,n)=>Math.round(100*t/n)/100
export function results(w){
 const s=w.river?.agency,c=s?.craft
 if(!c?.n)return null
 const stats=headline(c)
 const activities=[]
 for(const [key,f] of Object.entries(c.fields)){
  const list={key,title:f.title,...headline(f),cargo:f.cargo,cn:f.cn,solo:f.cp,meal:f.meal,hn:f.hn,individual:f.hp}
  list.habits=Object.entries(f.habits).map(([name,rows])=>({name,actions:Object.entries(rows).map(([what,[n,q]])=>({what,n,quality:Math.round(q/n)}))}))
  activities.push(list)
 }
 const cases=Object.values(c.examples||{}).sort((a,b)=>Number(b.impact)-Number(a.impact)||a.t-b.t)
 const store=c.store||totals()
 return {...stats,cases,stories:turns(c),activities,store,repeated:c.recalled,ordinary:c.ordinary,errors:(c.errors||0)+(c.shadowErrors||0),
  passed:c.passed||0,setback:c.setback||0,practiced:c.practiced,first:c.byDay[0]?.[0]||0,
  track:[...c.byDay,[w.t,c.n,c.kept,c.before]].map(([t,n,k,base])=>[t,n,n?unit(k,n):0,n?unit(base,n):0])}
}
