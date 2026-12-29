import {shortTime} from './web/land.js'
// Summaries are built strictly from the event stream filtered for this reader.
export function chronicle(notes,view='world',name=''){
 const list=notes.slice().reverse()
 if(!list.length)return null
 const latest=type=>list.findLast(e=>e.type===type)
 const start=latest('impact')
 const discovery=latest('discovery'),tool=latest('invent')
 const story=latest('story'),death=latest('death'),founding=latest('tribe')
 if(view==='world'&&list.some(e=>['age','victory','succession','goal','constitution','grace','works'].includes(e.type))){
  const sequence=list.filter(e=>['age','victory','succession','goal','constitution','grace','works','ice','testimony'].includes(e.type)).slice(-5)
  return {title:sequence.some(e=>e.type==='age')?'河谷换代记':sequence.some(e=>e.type==='victory')?'谁赢得了这个时代':'渡口两岸',refs:sequence.map(e=>e.fid),
   text:sequence.map(e=>shortTime(e.t)+'，'+e.msg).join('\n\n')}
 }
 const select=[]
 const add=e=>{if(e&&!select.includes(e))select.push(e)}
 let title
 if(view==='person'){
  title=name+'的一生'
  const run=latest('outcome')||latest('practice')
  if(run?.detail){
   const key=run.detail
   const related=list.filter(e=>e.life===run.life&&e.detail?.t===key.t&&e.detail.version===key.version)
   const trigger=list.findLast(e=>e.type==='reflection'&&e.life===run.life&&e.t<=key.t)
   const steps=[trigger,...related].filter(Boolean)
   const first=steps[0]
   const result=related.find(e=>e.type==='outcome')?.detail
   const intro=trigger?trigger.msg.replace(name+' · ','')+'。':''
   const firstUse=key.applied?'第 '+key.applied+' 小时，第一次照着新打算行动，去'+key.first+'。':'这个打算还没有付诸行动。'
   const effect=result?'随后的 '+result.after.hours+' 小时里，有 '+result.after.low+' 小时饱食不足，采到了 '+result.after.wood+' 份木材和 '+result.after.stone+' 份石料。':''
   return {title:name+'的第 '+run.life+' 次生命 · '+key.name,refs:steps.map(e=>e.fid),
    text:shortTime(first.t)+'，'+intro+'第 '+key.t+' 小时，'+name+'有了新的打算。'+key.to+'。\n\n'+firstUse+effect}
  }
  add(latest('witness')||list[0])
  add(discovery||latest('policy')||latest('rumor'))
  add(tool||latest('lesson')||latest('study'))
  add(list.at(-1))
 }else if(view==='tribe'){
  title=name+'人的记述'
  add(list[0]);add(latest('witness'));add(latest('rumor'));add(tool||discovery);add(list.at(-1))
 }else if(latest('civic')&&latest('civic').seq>Math.max(start?.seq||0,latest('era')?.seq||0)){
  const e=latest('civic')
  const trail=list.filter(x=>x.type==='civic'&&x.detail.mission===e.detail.mission).slice(-4)
  return {title:'部落往来 · '+e.detail.kind,refs:trail.map(x=>x.fid),text:trail.map(x=>shortTime(x.t)+'，'+x.msg+'。').join('\n')}
 }else if(latest('era')&&(!start||latest('era').seq>start.seq)){
  const e=latest('era'),h=e.detail.heir
  title='河谷里的新手艺'
  return {title,refs:[e.fid],text:shortTime(e.t)+'，'+e.msg+'。'+(h?h.elder+'的手艺传到了第'+h.generation+'代。'+h.name+'亲手做出第'+h.serial+'号工具，又带着它完成了劳动。':'')}
 }else if(start){
  const chain=list.filter(e=>e.site===start.site&&e.seq>start.seq)
  const made=chain.find(e=>e.type==='invent')
  const observed=chain.find(e=>e.type==='discovery')
  title=made?'碎片指向北方':observed?'偏转的针尖':'天火坠入河谷'
  add(start);add(observed)
  if(made)add(chain.find(e=>e.type==='study'&&e.seq>observed?.seq&&e.id===made.id))
  add(made||chain.at(-1))
 }else{
  title=story?'河岸两边':tool?'最初的手艺':founding?'相聚成族':death?'生与别离':'河谷初记'
  add(list[0]);add(story||founding||discovery);add(tool||death);add(list.at(-1))
 }
 const sorted=select.sort((a,b)=>a.seq-b.seq)
 return {title,refs:sorted.map(e=>e.fid),text:sorted.map((e,i)=>{
  const prev=sorted[i-1]
  const when=!prev?'第 '+(Math.floor(e.t/24)+1)+' 天，':prev.t===e.t?'':e.t-prev.t<24?'\n\n'+(e.t-prev.t)+' 小时后，':'\n\n'+shortTime(e.t)+'，'
  if(e.type==='impact'&&e.damage?.stores===1&&e.damage.ruins===1){
   const {losses,hurt}=e.damage
   return when+'一颗陨石砸穿了粮仓。'+(losses?'仓里的 '+losses+' 份粮食全毁了。':'')+(hurt?hurt+' 个生命受到冲击。':'幸好无人伤亡。')+'废墟里留下了一块暗红的碎片。'
  }
  const msg=e.msg.replaceAll(' · ','，')
  return when+msg+(/[。！？]$/.test(msg)?'':'。')
 }).join('')}
}
