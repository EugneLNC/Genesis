// Read the last stubble on the spot, not a list of the entire valley's yields.
// The memory that travels with a farmer contains only local clues and harvests.
import {sky} from './rain.mjs'

const keys=['dry','lee','river','soil','water','mulch','late','wet']
const labels=['刮干风','背风','低洼','旱原','可引水','有覆盖','霜前','正在下雨']
function clues(w,g,local,d){
 const left=504-w.t%672
 return +d.dry|+d.lee<<1|+(g.soil===8||g.soil===9)<<2|+(g.soil===10)<<3|
  +!!local.canal<<4|+!!local.mulch<<5|+(left<=52&&left>=0)<<6|+d.rain<<7
}
const count=Array.from({length:256},(_,n)=>n.toString(2).replaceAll('0','').length)
const masks=Array.from({length:255},(_,n)=>n+1).sort((a,b)=>count[a]-count[b]||a-b)
const match=(r,x)=>(x&r.mask)===r.value
const text=(rule,names,neg)=>names.map((s,i)=>rule.mask>>i&1?(rule.value>>i&1?'':neg)+s:null).filter(Boolean)
const grains={bean:'豆子',wheat:'小麦'}
export function writeSowing(rows){
 // If both crops disappointed under the same conditions, keep ordinary
 // husbandry. Otherwise seek the shortest sufficient test that still
 // distinguishes actual recent successes and failures on that crop.
 const rules=[]
 const seen=new Set()
 for(const x of rows.slice().reverse()){
  if(seen.has(x.flags))continue
  seen.add(x.flags)
  if(!x.short)continue
  const alt=x.crop==='bean'?'wheat':'bean'
  if(alt==='wheat'&&(x.flags&64||x.loss==='缺水'))continue
  const bad=rows.filter(r=>r.crop===x.crop&&!r.short&&r.t>x.t-480||r.crop===alt&&r.short&&r.t>x.t-480)
  // A buffer against overgeneralising a single local accident. The first
  // trial retains both the terrain and moisture clues even without contrast.
  const anchor=x.loss==='水涝'?4:x.loss==='霜冻'?64:24
  const must=bad.length?anchor:anchor|1|2|4|8|16|128
  const mask=masks.find(m=>(m&must)===must&&!bad.some(y=>(y.flags&m)===(x.flags&m)))
  if(!mask)continue
  const rule={mask,value:x.flags&mask,from:x.crop,to:alt,source:x.t,p:x.p,proof:x.loss,examples:bad.length}
  rule.condition=text(rule,labels,'不').join('、')
  rules.push(rule)
  if(rules.length===3)break
 }
 const source='(x,crop)=>'+rules.map(r=>'crop==="'+r.from+'" && '+text(r,keys.map(k=>'x.'+k),'!').join(' && ')+' ? "'+r.to+'" : ').join('')+'crop'
 return {rules,source}
}
export function rainCrop(rule,flags,crop){
 return rule?.rules.find(r=>r.from===crop&&match(r,flags))?.to||crop
}
export function verifyCrop(code,run){
 const table=run('xs=>xs.map(i=>{const x={'+keys.map((k,j)=>k+':!!(i&'+(1<<j)+')').join(',')+'};return ('+code+')(x,i<256?"bean":"wheat")==="bean"?1:0}).join("")',Array.from({length:512},(_,i)=>i))
 return table
}

// One season's losses do not justify a standing order in every lowland.
// Price an exception in grain per growing hour including the seed. Risk of
// *this* storm may be estimated only from the records this farmer has read.
export function redress(rule,book,site,day,food,t,flags){
 const key=rule.proof,from=rule.from,to=rule.to
 const span=c=>c==='wheat'?52:32
 const same=book.observations.filter(row=>row.crop===from&&match(rule,row.flags)&&row.t<=t&&row.t>t-672)
 const bad=same.filter(row=>row.loss===key&&row.short)
 if(!bad.length)return '只记得旧年收成'
 const shift=504-t%672
 if(to==='wheat'){
  if(food<48)return '先留口粮，等不起晚熟的麦子'
  if(shift<=52)return '立冬前等不到麦熟'
 }
 const exposure=key==='水涝'?day.rain:key==='霜冻'?shift<=52:day.dry
 if(!exposure&&bad.length<2)return '只有一次受损，今天的天色又不同'
 const lost=bad.reduce((n,x)=>n+Math.max(0,-(x.delta||0)),0)
 const delay=bad.reduce((n,x)=>n+Math.min(168,Math.max(0,x.hours-span(from))),0)
 const margin=exposure?1:.5
 const estimate=(site[from]-1-margin*lost/same.length)/(span(from)+margin*delay/same.length)
 const alt=(site[to]-1)/span(to)
 if(alt<estimate)return '扣掉种粮和等候，仍是原先种法合算'
 // A prior change is only a counterexample once the farmer actually
 // returned to see it fail at least as badly.
 const last=book.observations.findLast(x=>x.tried?.from===from&&x.crop===to&&x.t>rule.source&&match(rule,x.flags))
 if(last&&last.net*last.tried.hours<=last.tried.net*last.hours)return '上回改种，按时日算下来没赚到粮'
}
const contemporary=w=>w.river.schema>=44||w.offline&&w.river.rain?.practice===2

const tally=w=>w.river.rain
function take(w,a,p,b){
 if(!b.last?.weather||b.last.flags==null||b.last.t>=w.t)return
 const s=a.rainBook
 const r=b.last
 if(s.observations.some(x=>x.p===p&&x.t===r.t))return
 const x=r.weather
 const loss=x.flood>=(r.crop==='bean'?13:24)?'水涝':x.dry>=(r.crop==='bean'?24:14)||r.thirst>=36?'缺水':r.frost>=108?'霜冻':''
 const short=!!loss&&(r.delta<0||r.thirst>=36||r.frost>=108)
 const fact={p,t:r.t,crop:r.crop,flags:r.flags,net:r.n-1,hours:r.span,loss,short,read:w.t}
 if(contemporary(w)){
  fact.delta=r.delta
  if(r.tried)fact.tried={...r.tried}
 }
 s.observations.push(fact)
 if(s.observations.length>10)s.observations.shift()
 if(!short&&!s.rule)return
 const next=writeSowing(s.observations)
 if(next.source===s.rule?.source||!s.rule&&!next.rules.length)return
 const ledger=tally(w)
 s.v++;ledger.revised=(ledger.revised||0)+1
 s.rule={...next,t:w.t,v:s.v}
}

export function consultClouds(w,a,p,b,local){
 const g=b.growing,d=sky(w,p)
 g.sky=d.sky
 g.rainFlags=clues(w,g,local,d)
 if(a.p!==p||a.dead||w.fixedRoutines||w.offline&&w.river.holdRains)return
 if(a.rainBook?.life!==a.life)a.rainBook={life:a.life,v:0,observations:[],trials:0}
 take(w,a,p,b)
 const book=a.rainBook
 const rule=book.rule?.rules.find(r=>r.from===b.crop&&match(r,g.rainFlags))
 if(!rule)return
 g.change={source:rule.source,crop:b.crop,p:rule.p,v:book.v,proof:rule.proof}
 if(contemporary(w)){
  const veto=redress(rule,book,local,d,a.food,w.t,g.rainFlags)
  if(veto){
   book.lastDoubt={t:w.t,p,from:b.crop,to:rule.to,why:veto,source:rule.source}
   const ledger=tally(w)
   ledger.passed=(ledger.passed||0)+1
   delete g.change
   return
  }
  const seen=book.observations.findLast(row=>row.t===rule.source&&row.p===rule.p)
  if(seen)g.change.tried={from:b.crop,net:seen.net,hours:seen.hours,source:rule.source}
 }
 b.crop=rule.to
 g.why='上回见过'+rule.proof+'损失，这次试种'+grains[rule.to]
}
export function recordSeed(w,a,p,b){
 const g=b.growing,r=tally(w)
 if(!g?.change||g.change.crop===b.crop){
  if(g?.change)delete g.change
  return
 }
 r.trials=(r.trials||0)+1
 a.rainBook.trials++
 const e={p,t:w.t,id:a.id,life:a.life,name:a.name,old:g.change.crop,crop:b.crop,sky:g.sky}
 if(g.change.tried)e.tried=g.change.tried
 const events=r.traces??=[]
 events.push(e)
 if(events.length>40)events.shift()
}
export function recordWeather(w,p,b){
 const g=b.growing,r=tally(w)
 if(!g?.weather)return
 const last=b.last
 last.flags=g.rainFlags
 last.thirst=g.thirst||0
 last.frost=g.frost||0
 if(!g.change)return
 if(g.change.tried)last.tried=g.change.tried
 const e=r.traces.find(x=>x.p===p&&x.t===g.t)
 if(e)Object.assign(e,{n:b.stock,end:w.t})
 r.closed=(r.closed||0)+1
 r.produced=(r.produced||0)+last.n
}
export function readStubble(w,a,p,b){
 if(a.p!==p||a.dead||w.fixedRoutines||w.offline&&w.river.holdRains||!b.last?.weather)return
 if(a.rainBook?.life!==a.life)a.rainBook={life:a.life,v:0,observations:[],trials:0}
 take(w,a,p,b)
}
