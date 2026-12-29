import {axes,advice,transfer} from './inquiry.mjs'
import {teamAt} from './expedition.mjs'

// Compare executable decisions, not the names the author gave the programs.
const teamKeys=['stale','far','weak','opposed','hostile','short']
const lawKeys=['low','empty','broken','war','rebel']
const labels={
 direct:'亲眼看见',old:'消息已旧',relay:'由他人转述',confirmed:'旁证合得上',urgent:'事态紧急',doubt:'来源曾出错',
 stale:'目标消息不新',far:'路途遥远',weak:'领队虚弱',opposed:'反对者多',hostile:'有敌情',short:'后方粮少',
  low:'多人缺粮',empty:'余粮不足',broken:'曾经失约',war:'受到威胁',rebel:'上次表决受阻',office:'守仓人也想随队',
  rough:'上次走这条路有跋涉',exposed:'上次在这处仓前亲见交锋受伤'
}
const describe=v=>v.label+'，记 '+v.keep+' 时'+([1,2].includes(v.how)?'，最多查 '+v.tries+' 次，需 '+v.need+' 次一致':'')
export function versionChanges(w,current,previous){
 if(current.kind==='属地议程')return current.recheckRows||{examples:[],observed:0,changed:0,all:32}
 const individual=current.kind==='学法',law=current.kind==='制度'
 const terrain=current.kind==='军队'&&(current.table?.length===512||previous?.table?.length===512)
 const keys=individual?axes:law?lawKeys:terrain?[...teamKeys,'office','rough','exposed']:current.table?.length===128||previous?.table?.length===128?[...teamKeys,'office']:teamKeys
 const samples=individual?current.evidence||[]:law?[{flags:current.flags,t:current.t}]:
  w.river.teams.filter(q=>q.from===current.tribe&&current.evidence?.includes(q.id))
 const explain=(v,flags,i)=>{
  if(individual)return describe(advice(v,flags))
  if(law)return v?.table?.[i]||'尚无成文制度'
  const commands=teamAt(v,i)
  return (terrain?commands.slice().sort():commands).join('、')||'按原定人手出发'
 }
 const rows=[],used=new Set()
 const add=(flags,t,heading='')=>{
  if(!flags)return
  const i=keys.reduce((n,key,k)=>n+(flags[key]?1<<k:0),0)
  if(used.has(i))return
  used.add(i)
  const before=explain(previous,flags,i),after=explain(current,flags,i)
  if(before===after)return
  rows.push({t,case:heading+(keys.filter(k=>flags[k]).map(k=>labels[k]).join('，')||'没有其他警讯'),before,after})
 }
 if(terrain&&current.recheck)add(current.recheck.flags,current.recheck.t,'回营复测，')
 if(current.kind==='军队'&&current.amendment?.samples)for(const sample of current.amendment.samples.slice().reverse())
  add(Object.fromEntries(keys.map((k,n)=>[k,!!(sample.i&(1<<n))])),sample.t,'委托 #'+sample.id+'，')
 for(const row of samples.slice().reverse())add(row.flags,row.t)
 const observed=rows.length
 for(let i=0;i<2**keys.length;i++)add(Object.fromEntries(keys.map((k,n)=>[k,!!(i&(1<<n))])))
 return {examples:rows.slice(0,3),changed:rows.length,observed,all:used.size}
}
export function independentExam(v){
 const tests=Array.from({length:16},(_,i)=>transfer(v,901+i))
 const m={groups:16,rounds:96,stable:tests.filter(x=>x.stableAt!==null).length}
 for(const k of ['wrongWar','missed','cost','errors','corrections','stableAt']){
  const values=tests.map(x=>x[k]).filter(Number.isFinite)
  m[k]=values.length?Number((values.reduce((a,b)=>a+b,0)/values.length).toFixed(2)):null
 }
 return m
}
