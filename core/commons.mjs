import {applied} from './field-notes.mjs'
import {dist} from './web/land.js'
import {log,run} from './rules.mjs'
import {register} from './inquiry.mjs'
import {ask} from './works.mjs'
import {ring} from './expedition.mjs'
import {districtLaw,reviewDistrict,signedDistrict,visit} from './districts.mjs'

export function settleDistrict(w,g,m,a){
 return visit(w,g,m,a,divide)
}

const get=(w,id)=>w.people[id-1]
const present=(w,g,id)=>{const a=get(w,id);return a&&!a.dead&&a.tribe===g.id&&!a.guide&&!a.duty&&dist(a.p,g.p)<=8}
const voters=(w,g)=>g.members.filter(id=>present(w,g,id)).map(id=>get(w,id))
const objective=['保种粮','互助','接管','迁居']
const states=Array.from({length:32},(_,i)=>({low:!!(i&1),empty:!!(i&2),broken:!!(i&4),war:!!(i&8),rebel:!!(i&16)}))
function state(w,g,b){
 return Number(g.low>=2)+2*Number(b.stock<g.need)+4*Number((g.broken||0)>0)+8*Number(g.danger?.until>=w.t)+16*Number(!!g.failedBallots)
}
function program(w,g){
 // Committees revise allocation clauses in response to locally recorded failures.
 const c=[]
 if(g.failedBallots)c.push(['rebel',g.failedBallots>=2?'迁居':'接管'])
 if(g.scarcity>=12)c.push(['empty','保种粮'])
 if(g.low)c.push(['low','互助'])
 if(g.danger?.until>=w.t)c.push(['war','接管'])
 if(g.broken)c.push(['broken','保种粮'])
 const fallback=g.statute?.clause==='互助'?'保种粮':'互助'
 const code='x => {\n'+c.map(([key,k])=>'  if (x.'+key+') return "'+k+'"').join('\n')+'\n  return "'+fallback+'"\n}'
 return {code,table:states.map(x=>c.find(([key])=>x[key])?.[1]||fallback)}
}
export function compileCharter(code){
 if(typeof code!=='string'||code.length>2900)throw Error('请精简议事程序')
 const table=run('xs=>xs.map(x=>('+code+'\n)(Object.assign(Object.values(x),x)))',states)
 if(!Array.isArray(table)||table.length!==32||table.some(k=>!objective.includes(k)))throw Error('制度需要说明分配和授权方式')
 return table
}
export function councilPrompt(w,g){
 return ['你是虚构文明议事会，依据本村近来实际发生的失败和表决，重写处理配给、授权和迁居的制度。写一个纯 JS 函数 x=>字符串，x只有五个布尔值 low有多人缺粮、empty储备不足、broken有未兑现的委托、war面临袭击、rebel上次表决受阻。只可返回 保种粮、互助、接管、迁居 之一。保种粮限制出兵和转出，互助允许多拨粮，接管需推翻原代表，迁居要说服远端分仓的人另立聚落。所有32种布尔输入均会测试，每条分支（含兜底）只许返回这四个中文值之一。不得预知后果。参考prior保留有用条款，至少令一个真实情形得到不同处置。只输出JSON {name,why,code}。',JSON.stringify({community:g.name,statute:g.statute,prior:w.river.versions[g.statute?.id]?.code,history:g.history,failures:g.broken,votes:w.river.councils.filter(c=>c.g===g.id).slice(-5).map(({t,proposal,yes,no,why,outcome})=>({t,proposal,agree:yes.length,oppose:no.length,why,outcome}))})]
}
function succession(w,g,children,reason){
 const r=w.river
 const entry=ring(r.bonds,{t:w.t,reason,from:g.id,p:g.p,leader:g.speaker,options:children.slice(),kind:'分裂'},128)
 if(r.play==='sandbox'||r.guard!==g.id)return
 if(r.choice)r.choice.options=[...new Set([...r.choice.options,...children])]
 else r.choice={...entry,options:children.slice()}
 log(w,g.name+'已经分为几个独立政权，你可以重新选择守护对象。',0,'succession',g.p)
}
export function chooseHeir(w,id){
 const r=w.river,c=r?.choice
 if(!c||!c.options.includes(id)||!w.civic.groups[id]||w.civic.groups[id].extinct)throw Error('请从尚在的继承者中选择')
 ring(r.bonds,{t:w.t,kind:'续护',from:r.guard,to:id,options:c.options.slice()},128)
 r.guard=id;delete r.choice
 log(w,'你决定守护'+w.civic.groups[id].name+'。此前的时代结算保持原样。',0,'succession',w.civic.groups[id].p)
}
export function divide(w,g,p,ids,reason){
 const b=w.build[p],r=w.river
 if(!r||!b||r.control?.[p]?.captured||b.clan!==g.id||b.kind!=='store'||p===g.p||g.members.length<5||!b.stock)return
 const members=[...new Set(ids)].filter(id=>{
  const a=get(w,id)
  return a&&!a.dead&&a.tribe===g.id&&!a.duty&&!a.guide&&dist(a.p,p)<=5
 })
 if(members.length<2||members.length>g.members.length-2)return
 const id=++w.tribeSeq,name=g.name.slice(0,4)+'新乡'+id
 w.tribes[id]={id,t:w.t,p,name,founder:members[0],parent:g.id}
 const ng=w.civic.groups[id]={id,name,p,members,stores:[p],known:{},claims:{},next:w.t+12,scarcity:0,ledger:{},history:[],need:Math.ceil(members.length*.7),low:0,parent:g.id,since:w.t}
 g.members=g.members.filter(n=>!members.includes(n));g.stores=g.stores.filter(q=>q!==p)
 if(r.schema>=61)handoverDepot(w,b,id)
 b.clan=id;b.by=members[0]
 for(const mid of members){
  const a=get(w,mid);a.tribe=id;a.home=p;a.lastAlly=w.t;a.arrived={from:g.id,t:w.t,skills:a.hand?.known.slice()||[]}
 }
 if(g.statute){
  const old=r.versions[g.statute.id]
  const v=register(w,{...old,owner:id,tribe:id,source:'随迁',parent:g.statute.id,carried:members.slice()})
  ng.statute={...g.statute,id:v.id,officer:members[0],since:w.t}
 }
 const e=log(w,name+'带着分仓里的 '+b.stock+' 份粮独立。'+reason,members[0],'constitution',p)
 e.detail={from:g.id,to:id,who:members,oldCapital:g.p,stock:b.stock,houses:members.map(n=>get(w,n).parents)}
 succession(w,g,[g.id,id],reason)
 return ng
}
export function reconsiderUnion(w,g){
 if(!g.parent||w.t<g.since+144||g.extinct||g.merged)return
 const old=w.civic.groups[g.parent]
 if(!old||old.extinct||old.low>=2||g.scarcity<16)return
 const contact=g.members.find(id=>present(w,g,id)&&old.members.some(n=>dist(get(w,id).p,get(w,n).p)<=2))
 if(!contact)return
 const ballot=ask(w,g,voters(w,g),'互助')
 if(ballot.yes.length<=ballot.no.length||ballot.yes.length<2||old.stores.length===0)return
 const returning=g.members.slice()
 for(const id of returning){
  const a=get(w,id)
  if(!a.dead){a.tribe=old.id;a.lastAlly=w.t;old.members.push(id)}
 }
 for(const p of g.stores)if(w.build[p]?.clan===g.id){
  if(w.river?.schema>=61)handoverDepot(w,w.build[p],old.id)
  w.build[p].clan=old.id;old.stores.push(p)
 }
 g.members=[];g.stores=[];g.extinct=true;g.merged=old.id
 const r=w.river
 ring(r.bonds,{t:w.t,kind:'重新联合',from:g.id,to:old.id,who:returning},128)
 if(r.guard===g.id&&!r.choice)r.guard=old.id
 log(w,g.name+'与故乡重新联合，分仓仍留在原地。',contact,'constitution',g.p)
}
export function deliberate(w,g,draft){
 const b=w.build[g.p],r=w.river
 if(!r||g.extinct||r.control?.[g.p]?.captured||!b||b.kind!=='store'||b.clan!==g.id||w.fixedRoutines)return
 const local=voters(w,g)
 if(local.length<3)return
 const current=w.river.versions[g.statute?.id]
 const at=state(w,g,b)
 // A charter remains a conditional program. Applying an existing clause needs
 // a local mandate too, especially for changing officers or founding a colony.
 const invoke=!draft&&current?.table?.[at]&&current.table[at]!==g.statute.clause&&!g.failedBallots
 const proposal=draft?{code:draft.code,table:compileCharter(draft.code)}:invoke?{table:current.table,code:current.code}:program(w,g)
 if(draft&&current?.table?.every((x,i)=>proposal.table[i]===x))throw Error('新提案在所有情形中都沿用原条款')
 const clause=proposal.table[at]
 if(clause==='迁居'&&districtLaw(w)&&g.district?.pending){
  if(draft)throw Error('已有居民签署的迁居案，须先等分仓的答复或授权到期')
  return
 }
 const why=invoke?'出现新的情形，按「'+current.name+'」的另一条约定重新表决':draft?String(draft.why||'').slice(0,140):g.failedBallots?'先前的改革没有通过':g.scarcity>=12?'连日缺粮，不能再按原办法征调':'有 '+(g.broken||0)+' 次委托失利，重新约定军粮由谁批准'
 const votes=ask(w,g,local,clause,clause==='接管'?.12:0)
 const candidate=votes.yes.find(id=>id!==g.speaker)||votes.yes[0]
 const row=ring(r.councils,{t:w.t,g:g.id,proposal:clause,why,leader:candidate||local[0].id,...votes,old:g.speaker,stock:b.stock,outcome:'未通过'},80)
 const support=votes.yes.length>=2&&votes.yes.length>votes.no.length
 const permit=support&&(clause!=='接管'||candidate!==g.speaker&&votes.yes.length*5>=local.length*3)
 const v=register(w,{...proposal,kind:'制度',owner:g.id,tribe:g.id,parent:g.statute?.id||0,name:String(draft?.name||clause).slice(0,30),why,flags:states[at],source:invoke?'援引旧法':draft?'DeepSeek':'议事会',clause,adopted:permit&&clause!=='迁居',evidence:row.t})
 row.v=v.id
 if(permit&&clause==='迁居'&&districtLaw(w)){
  v.authorized=true
  v.adopted=signedDistrict(w,g,row,divide)
 }else if(permit&&clause==='迁居'){
  for(const p of g.stores){
   if(g.p===p)continue
   const settlers=voters(w,g).filter(a=>dist(a.p,p)<=5&&a.food>=36&&(votes.yes.includes(a.id)||a.trait==='探索')).map(a=>a.id)
   const ng=divide(w,g,p,settlers,why)
   if(ng){row.outcome=ng.name+'独立';row.newGroup=ng.id;v.adopted=true;break}
  }
  if(!v.adopted)row.outcome='同意迁居，尚无可独立生活的分仓'
 }else if(permit){
  if(clause==='接管'){g.speaker=candidate;g.term=w.t+120;row.outcome='改选仓吏'}
  else row.outcome='通过'
  const officer=clause==='接管'||!present(w,g,g.speaker)?candidate:g.speaker
  g.statute={id:v.id,clause,officer,reserve:clause==='保种粮'?Math.max(2,Math.ceil(g.need*.6)):clause==='接管'?1:0,
   cap:clause==='互助'?5:clause==='保种粮'?2:3,since:w.t}
  row.by=officer
 }
 if(row.authorized&&!v.adopted)g.failedBallots=0
 else if(!v.adopted)g.failedBallots=(g.failedBallots||0)+1
 else{g.failedBallots=0;g.broken=0}
 g.reformAt=w.t
 log(w,g.name+'商议「'+clause+'」，'+votes.yes.length+' 人同意，'+votes.no.length+' 人反对。'+row.outcome,row.leader,'constitution',g.p).detail={version:v.id,clause,ok:v.adopted,...(row.authorized?{g:g.id,authorized:true,agenda:row.agenda}:{})}
 return v
}
export function localLaw(w,g){
 if(g.extinct)return
 if(g.parent)reconsiderUnion(w,g)
 if(g.district?.pending)reviewDistrict(w,g,divide)
 if(g.statute&&!present(w,g,g.statute.officer)&&g.speaker&&present(w,g,g.speaker))g.statute.officer=g.speaker
 const b=w.build[g.p],law=w.river.versions[g.statute?.id]
 const key=b&&law?.table?state(w,g,b):0
 const revisit=key&&!g.failedBallots&&law?.table?.[key]!==g.statute?.clause
 if((revisit||g.broken>=2||g.scarcity>20||g.failedBallots)&&(!g.reformAt||w.t-g.reformAt>=144))deliberate(w,g)
}
// A failed column can ask for a short hearing at the same granary. The
// army has no vote. Residents may refuse. Only the clerk can change here,
// never the protected grain, the existing limit or ownership of the store.
export function hearQuartermaster(w,g,m,b,crew){
 const s=m.team,c=g.statute
 if(!(w.river?.schema>=15)||w.river.play==='sandbox'||!s||!c||w.fixedRoutines)return
 const p=m.home,record=s.supply??={p,asked:w.t,at:b.stock,v:c.id,officer:c.officer,reserve:c.reserve,wait:0}
 const stop=(cause,reason)=>{record.cause=cause;record.reason=reason;return {reason}}
 if(g.p!==p||b!==w.build[p]||b.clan!==g.id||w.river.control[p]?.captured)return stop('失仓','原来的粮仓已不能发粮，返回驻地')
 const onRoster=crew.some(v=>v.id===c.officer)
 // A repeat visit consumes real time and a new counter slot. People with
 // little food, urgent injuries or a withdrawn mandate cannot wait forever.
 const patient=w.t-record.asked<4&&w.t-m.since<15&&crew.every(a=>a.food>=44&&a.hp>=48&&!a.guide)
 const wait=cause=>{
  record.wait++;record.pending=cause
  if(record.wait===1)log(w,g.name+'的队伍先等一等，'+cause+'。',m.lead,'dispatch',p)
  return {wait:true}
 }
 if(b.stock<=c.reserve||c.cap<1){
  if(patient&&s.orders.includes('候粮')&&c.cap>0)return wait(b.stock?'等新粮入仓，不动种粮':'等下一次收成')
  return b.stock?stop('保种','仓里只够留下种粮，停止征调'):stop('缺粮','公仓没有余粮，取消行动')
 }
 if(!present(w,g,c.officer)){
  if(s.orders.includes('会签')){
   if(patient&&!onRoster&&w.t-record.asked<2)return wait('等掌仓者回来')
   if(!record.vote){
    const eligible=voters(w,g).filter(a=>a.age>=48&&a.hp>=40&&!a.project)
    const votes=ask(w,g,eligible,'改派掌仓人')
    const deputy=votes.yes.length>=2&&votes.yes.length>votes.no.length?votes.yes[0]:0
    record.vote={t:w.t,old:c.officer,next:deputy,yes:votes.yes,no:votes.no}
    ring(w.river.councils,{t:w.t,g:g.id,proposal:'改派掌仓人',why:'出行队在仓前等候，旧约规定的种粮和拨付上限不变。',leader:deputy||g.speaker||m.lead,...votes,old:c.officer,stock:b.stock,outcome:deputy?'通过':'未通过',by:deputy,mission:m.id},80)
    if(deputy)c.officer=deputy
    log(w,g.name+'有 '+votes.yes.length+' 位乡亲同意改派，'+votes.no.length+' 位不同意。'+(deputy?get(w,deputy).name+'接过仓钥匙。':'这次没能换人。'),deputy||m.lead,'dispatch',p)
   }
  }
  if(!present(w,g,c.officer)){
   if(onRoster){s.failedOffice=c.officer;return stop('随军','守仓人也在队伍中，无人批准军粮')}
   return stop('缺席',record.vote?'没有足够的乡亲同意改派，未发军粮':'掌仓者不在，未能领到军粮')
  }
 }
 record.signed=c.officer;record.check=w.t
 record.wait=w.t-record.asked
 record.issuedUnder=c.id;record.limit=c.cap;record.leftForSeed=c.reserve
}
export function authorized(w,g,stock,requested){
 const c=g.statute
 if(w.river?.control?.[g.p]?.captured)return 0
 if(!w.river||!c)return requested
 if(!present(w,g,c.officer))return 0
 return Math.min(Math.max(0,stock-c.reserve),requested,c.cap)
}
export function dispatchGrain(w,g,m,b,qty){
 if(!w.river)return
 if(g.statute)applied(w,g.statute.id,g.p,'为'+m.kind+'调拨 '+qty+' 份粮')
 const row=ring(w.river.dispatch??=[],{t:w.t,g:g.id,p:g.p,kind:m.kind,v:g.statute?.id||0,officer:g.statute?.officer||g.speaker||m.lead,
  qty,after:b.stock,by:m.lead,mission:m.id,to:g.id===m.from?m.to:m.from},64)
 return row
}
import {handoverDepot} from './merchant.mjs'
