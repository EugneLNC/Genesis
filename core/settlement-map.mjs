// The map already has census, reserves, missions and treaties in societyView.
// Add only things that would be expensive for the client to reconstruct. This
// is a read-only projection of *this* hour, including when seeking in a replay.
// The client displays at most five full-size town banners. A sixth full
// dossier would exceed 1 KiB when all five also have workshop comparisons.
const LIMIT=5
const tile=p=>Number.isInteger(p)&&p>=0&&p<65536
const recent=(now,t,hours)=>Number.isInteger(t)&&t<=now&&now-t<hours
const adjacent=(a,b)=>tile(a)&&tile(b)&&Math.abs((a&255)-(b&255))+Math.abs((a>>8)-(b>>8))===1
const publicJobs=new Set(['铺路','拓宽','分仓','架桥','渡船','迁居','修渠'])
const priority=new Map([
 ['遭掠夺',5],['偷取',5],['掠夺入仓',5],['赈济转入',4],['赈济转出',4],['调粮转入',4],['调粮转出',4],
 ['赔偿转入',4],['赔偿转出',4],['交易转入',3],['交易转出',3],['访仓捐粮',3],['收成入仓',2],
 ['普通入仓',1],['工粮',1],['取种',1],['居民取用',1],['取饲料',1],['出征口粮',1],['换取家畜',1]
])
// Only display public actions. Never send a character's plan, reasoning,
// pending experiment or policy contents as a tooltip.
const activities=new Map([
 ['垦田','开垦'],['播种','播种'],['覆田','覆田'],['收割','收割'],['运粮入仓','运粮入仓'],
 ['搭建圈舍','搭圈舍'],['添饲料','喂养牲畜'],['拾蛋','拾蛋'],['捕到鱼','捕鱼'],
 ['采木','采木'],['采石','采石'],['入仓','存粮'],['送饭','送饭'],['易物','易物'],
 ['过河灯节','过河灯节'],['谢仓礼','行谢仓礼'],['示范手艺','传授手艺'],['试炼山铜','试炼山铜'],
 ['去看示范','去学手艺'],['核实手艺','验证手艺'],['讲河灯故事','讲河灯故事']
])
function activity(act){
 const known=activities.get(act)
 if(known||typeof act!=='string')return known
 if(act.startsWith('试制'))return '试制工具'
 if(act.startsWith('再制'))return '制作工具'
}

// Keep a handful of important places rich in detail. Even the smallest
// hamlet still has its name, size, granary and diplomacy in societyView.
function featured(w,society){
 const capitals=new Set(society.nations?.map(n=>n.capital))
 const wars=new Set(),out=[]
 for(const pair of society.pairs??[])if(pair.war){wars.add(pair.i);wars.add(pair.j)}
 for(const g of society.groups){
  if(!g.n||!tile(g.p))continue
  const score=(g.id===w.river.guard?1e6:0)+(capitals.has(g.id)?5e5:0)+(wars.has(g.id)?2e5:0)
   +(g.tier==='城市'?1e5:g.tier==='村落'?5e4:0)+(g.stock<g.need?1e4:0)+g.n
  let i=out.length
  while(i&&(score>out[i-1].score||score===out[i-1].score&&g.id<out[i-1].g.id))i--
  if(i>=LIMIT)continue
  out.splice(i,0,{g,score,actions:new Map(),wood:0,stone:0})
  if(out.length>LIMIT)out.pop()
 }
 return new Map(out.map(row=>[row.g.id,row]))
}

// One noteworthy transaction, not a daily net change. A raided depot and a
// returning trade party are different evidence. Never infer one from the other.
function receipt(w,g){
 let best,rank=0
 for(const p of g.depots??[g.p]){
  const b=w.build[p]
  if(!tile(p)||b?.kind!=='store'||b.clan!==g.id||w.river.control?.[p]?.captured)continue
  for(const x of b.stockbook?.recent??[]){
   const weight=priority.get(x.kind)
   if(!weight||!x.delta||!recent(w.t,x.t,12))continue
   if(weight>rank||weight===rank&&x.t>best[2]){
    best=[x.kind,x.delta,x.t,p]
    rank=weight
   }
  }
 }
 return best
}

// A tool does not establish an era. An observed failed attempt can be paired
// only with the same craftsperson's next successful build using that material,
// in this life and this tribe. No claim about why a later attempt succeeded.
function craftEvents(w,shown){
 const events=w.river.inventions??[],failed=new Map()
 for(let i=Math.max(0,events.length-80);i<events.length;i++){
  const e=events[i],row=shown.get(e.g)
  if(!row||!tile(e.p)||!recent(w.t,e.t,60)||![1,2].includes(e.grade)||!e.id||!e.life)continue
  if(!['fail','copy','invent','heir'].includes(e.kind))continue
  const key=e.g+'-'+e.id+'-'+e.life+'-'+e.grade
  if(e.kind==='fail'){failed.set(key,e);continue}
  const prior=e.kind!=='heir'&&failed.get(key)
  if(e.kind!=='heir')failed.delete(key)
  if(!recent(w.t,e.t,12))continue
  const pair=prior&&e.t>prior.t&&e.t-prior.t<=48
  const rank=pair?4:e.kind==='heir'?3:e.kind==='copy'?2:1
  if(rank<(row.rank??0))continue
  row.rank=rank
  row.invention=[e.kind,e.grade,e.t,e.p]
  if(pair){
   row.invention.push(prior.t,prior.p)
   row.maker=[e.id,e.life]
  }
 }
}

// Walk *backwards* along recorded steps. Stop at a discontinuity instead of
// drawing a route across water, a teleport or a row boundary. The destination
// on the live map is separate from this proof of the route already travelled.
const compass=new Map([[-256,'N'],[1,'E'],[256,'S'],[-1,'W']])
function footprints(a,m){
 if(!adjacent(a.p,a.from))return ''
 const last=m?.track
 const prior=m?(last?.at(-1)===a.p?last.slice(-6,-1).reverse():[]):a.trail
 const stops=prior?.[0]===a.from?prior:[a.from]
 let p=a.p,steps=''
 for(const q of stops){
  if(!adjacent(p,q)||steps.length>=5)break
  steps+=compass.get(q-p)
  p=q
 }
 return steps
}

function journeys(w,society,shown){
 const missions=w.civic?.parties
 if(!missions?.length||!society.parties?.length)return
 const visible=new Map(society.parties.map(m=>[m.id,m]))
 for(const m of missions){
  const row=shown.get(m.from),report=visible.get(m.id)
  if(!row||!report||report.from!==m.from||report.stage!==m.stage||m.done||m.stage==='集结')continue
  if(row.q&&(!report.armed||row.armed))continue
  const a=w.people?.[m.lead-1]
  if(a?.id!==m.lead||!a?.life||a.dead||a.tribe!==m.from||a.duty!==m.id||a.life!==m.life||a.p!==report.p)continue
  row.q=[m.id,a.id,a.life,Number.isInteger(m.left)&&m.left<=w.t?m.left:-1,footprints(a,m)]
  row.armed=report.armed
 }
}

function milestones(w,id){
 const a=w.river.almanac
 if(!a)return
 const start=a.chapters?.[0]?.t
 const bin=a.start?.bins?.find(row=>row[0]===id)
 const opening=bin&&Number.isInteger(bin[1])&&Number.isInteger(start)&&start>=0&&start<=w.t
 const last=a.threads?.find(e=>e.key==='tier'+id&&tile(e.p)&&Number.isInteger(e.t)&&e.t>=0&&e.t<=w.t)
 if(!opening&&!last)return
 const v=opening?[start,bin[1]]:[-1,-1]
 if(last)v.push(last.t,last.p)
 return v
}

export function settlementMap(w,society,live){
 if(!w.river||!society?.groups?.length)return {}
 const shown=featured(w,society)
 for(const a of live){
  const row=shown.get(a.tribe)
  if(!row||a.dead||a.kind!=='human'||!tile(a.p))continue
  const tool=a.tool&&w.crafts?.patterns?.[a.tool.id-1]
  if(tool)tool.stone?row.stone++:row.wood++
  const act=activity(a.act)
  if(!act)continue
  const tasks=row.actions
  if(!tasks.has(act))tasks.set(act,{summary:[act,0,a.p],worker:a})
  const task=tasks.get(act)
  task.summary[1]++
  if(!row.carrier&&a.bag>0&&a.life&&['运粮入仓','入仓'].includes(a.act)&&tile(a.goal)&&a.goal!==a.p){
   const depot=w.build[a.goal]
   if(depot?.kind==='store'&&depot.clan===a.tribe&&!w.river.control?.[a.goal]?.captured){
    row.carrier=task
    task.summary[2]=a.p
    task.worker=a
   }
  }
 }
 // Pending projects have a direct index. Never rescan a centuries-long ledger
 // for finished construction on every hour.
 const works=w.river.works??[]
 function record(j){
  const row=shown.get(j?.g)
  if(!row||!tile(j.p)||!publicJobs.has(j.kind))return
  const active=j.status==='施工'||j.status==='备料'
  if(!active&&(!['停工','落成'].includes(j.status)||!recent(w.t,j.end,24)))return
  const t=active?j.t:j.end
  if(t>w.t||!Number.isInteger(t))return
  if(!row.work||!row.active&&(active||t>row.work[2])){
   row.work=[j.kind,j.status,t,j.p]
   row.active=active
  }
 }
 for(const index of Object.values(w.river.pendingWorks??{}))record(works[index])
 for(let i=works.length-1;i>=Math.max(0,works.length-48);i--)record(works[i])
 craftEvents(w,shown)
 journeys(w,society,shown)
 // The public account of a promotion may outlive its short-lived map
 // pin. Keep the original date and wording; don't infer past causes from
 // the present roles or yesterday's stock.
 for(const beat of w.river.almanac?.turns??[]){
  if(beat.theme!=='tier'||!Number.isInteger(beat.t)||beat.t<0||beat.t>w.t||
    typeof beat.words!=='string'||!beat.words.length||beat.words.length>72)continue
  const row=shown.get(beat.g)
  if(row&&(!row.h||beat.t>row.h[0]))row.h=[beat.t,beat.words]
 }
 const rows={}
 for(const [id,row] of shown){
  const detail={}
  let lead=row.carrier
  if(!lead)for(const task of row.actions.values())if(!lead||task.summary[1]>lead.summary[1])lead=task
  if(lead){
   detail.a=lead.summary
   const a=lead.worker
   if(a.id&&a.life)row.w=row.carrier?[a.id,a.life,footprints(a),a.bag,a.goal]:[a.id,a.life]
  }
  row.v=milestones(w,id)
  if(row.wood||row.stone)detail.u=[row.wood,row.stone]
  const era=w.crafts?.groups?.[id]?.era
  if(era===1||era===2)detail.era=era
  if(row.invention)detail.i=row.invention
  if(row.maker)detail.m=row.maker
  if(row.work)detail.b=row.work
  const r=receipt(w,row.g)
  if(r)detail.r=r
  if(detail.a||detail.u||detail.b||detail.r||detail.i||detail.era)rows[id]=detail
 }
 // Drop optional extras first on crowded hours. Older recordings without
 // these fields remain readable. Tiny packets need no second serialization.
 const bounded=shown.size>=4||shown.size>=2&&[...shown.values()].some(row=>row.h)
 let room=bounded?1024-Buffer.byteLength(JSON.stringify({settlements:rows})):1024
 for(const key of ['q','w','v','h'])for(const [id,row] of shown){
  if(!row[key])continue
  if(bounded){
   const size=Buffer.byteLength(JSON.stringify(row[key]))+5+(rows[id]?0:String(id).length+5)
   if(size>room)continue
   room-=size
  }
  ;(rows[id]??={})[key]=row[key]
 }
 return rows
}
