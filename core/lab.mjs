import {run,log} from './rules.mjs'
import {plan} from './world.mjs'
import {dist,item,hash,near,tile} from './web/land.js'
import {relation} from './social.mjs'
import {researchPlan,personality} from './invention.mjs'

// A law only predicts observations. It has no access to inventories, world actions or names.
export const magnetic={
 name:'磁石与铁针',tool:'指向针',
 code:'({material,probe,distance,free,field})=>({pull:material==="shard"&&probe==="iron"?Math.max(0,3-distance):0,bearing:free&&field&&probe==="magnetized"?0:null})',
 use:'({bearing,goal,options})=>bearing===null?null:options.sort((a,b)=>a.range-b.range)[0]?.p??null'
}
export function checkLaw(candidate){
 const {name,tool,code,use}=candidate
 if(![name,tool].every(x=>typeof x==='string'&&x.trim()&&x.length<25))throw Error('研究缺少标题或器具')
 const sample=(material,probe,distance,free=false,field=false)=>{
  const r=run(code,{material,probe,distance,free,field})
  if(!(r.pull>=0&&r.pull<=10&&Number.isFinite(r.pull))||!(r.bearing===null||Number.isFinite(r.bearing)&&r.bearing>=0&&r.bearing<360))throw Error('测量结果无效')
  if((!field||!free||probe!=='magnetized')&&r.bearing!==null)throw Error('没有方向依据')
  return r
 }
 if(sample('rock','iron',1).pull||sample('shard','wood',1).pull||sample('shard','iron',9).pull||!sample('shard','iron',1).pull)throw Error('对照实验未通过')
 sample('shard','magnetized',1,true,false)
 const heading=sample('shard','magnetized',9,true,true).bearing
 if(heading!==0)throw Error('方向校准失败')
 if(run(use,{bearing:0,goal:103,options:[{p:101,range:2}]})!==101)throw Error('工具没有产生可用行动')
 return {name,tool,code,use}
}
export const researchPrompt=['你是游戏物理实验设计者。仅输出 JSON {name,tool,code,use}，前两个为简短中文名。code 为 JS 纯函数源码，输入 {material:"rock"或"shard",probe:"iron"或"wood"或"magnetized",distance,free,field}，输出 {pull:0至10,bearing:null或0}。仅陨石靠近铁针有吸力且会衰减，距离9无力。仅磁化针能自由旋转且有方向场才指北0。use 为工具寻路 JS 纯函数，输入 {bearing,goal,options:[{p,range}]}，返回下一步最近的可行位置 p，缺方向返回 null。严禁函数之外的说明。','河谷有人想试验陨石和铁针。请提出假说与导航方法。']
function note(w,a,text,type='study'){
 a.stories.unshift([w.t,text]);a.stories.length=Math.min(a.stories.length,18)
 log(w,a.name+text,a.id,type,a.p)
 w.events.at(-1).site=a.saw
}
export function impact(w,p){
 const watchers=w.people.filter(a=>!a.dead&&a.kind==='human'&&dist(a.p,p)<=5)
 const key=++w.labSeq
 const site={key,p,t:w.t,stage:0,work:0,witnesses:watchers.map(a=>a.id)}
 w.sites.push(site)
 log(w,'陨石砸开地面，坑底留下暗红的碎片。'+(watchers.length?'附近有 '+watchers.length+' 人目睹了撞击。':''),0,'impact',p)
 for(const a of watchers){
  a.saw=key;a.scared=w.t+2
  a.stories.unshift([w.t,'看见陨石落地，先躲开冲击。'])
  log(w,a.name+'看见火光落下，赶忙躲开。',a.id,'witness',p)
  w.events.at(-1).site=key
  if(a.tribe&&!site.tribe)site.tribe=a.tribe
 }
 w.pending.findLast(e=>e.type==='impact').site=key
}
export function decide(w,a,others){
 const z=plan(w,a,others)
 if(a.kind==='human')personality(w,a)
 if(a.kind!=='human'||z.policyChoice||z.emergency||z.guided||z.foe||z.action==='逃离')return z
 if(a.food<45||a.water<35||a.hp<52)return researchPlan(w,a,others,z)
 const s=w.sites.find(v=>v.key===a.saw)
 if(s&&a.scared>w.t){
  const target=near(a.p).filter(p=>tile(w,p)>=3&&tile(w,p)<7).sort((x,y)=>dist(s.p,y)-dist(s.p,x))[0]
  if(target!=null)return {...z,action:'避开撞击',target,research:true}
 }
 if(s&&s.stage<4&&item(w,s.p)==='shard'&&(!s.owner||s.owner===a.id||s.helper===a.id)){
  if(!s.owner)s.owner=a.id
  return {...z,action:['勘察陨坑','比对铁针','校验方向','组装指向针'][s.stage],target:s.p,research:true}
 }
 if(a.instrument&&Number.isInteger(z.target)&&dist(a.p,z.target)>1&&w.law&&w.t%3===0){
  const options=near(a.p).filter(p=>tile(w,p)>=3&&tile(w,p)<7).map(p=>({p,range:dist(p,z.target)}))
  try{
   const next=run(w.law.use,{bearing:a.instrument.bearing,goal:z.target,options})
   if(options.some(o=>o.p===next))return {...z,action:'持针辨向',target:next,research:true}
  }catch{delete a.instrument}
 }
 return researchPlan(w,a,others,z)
}
import {indexed} from './roster.mjs'
export function experiment(w,waitForLab=false){
 if(!w.sites.length&&w.t%6)return
 const live=(indexed(w)?.living||w.people).filter(a=>!a.dead&&a.kind==='human')
 for(const s of w.sites){
  if(s.stage>=4||item(w,s.p)!=='shard'||s.stage===1&&!w.law)continue
  const local=live.filter(a=>dist(a.p,s.p)<=5)
  for(const a of local)if(!a.saw||!w.sites.some(q=>q.key===a.saw&&q.stage<4))a.saw=s.key
  const a=live.find(a=>a.id===s.owner)
  if(!a||a.food<40||a.water<30||a.guide||dist(a.p,s.p)>8){delete s.owner;continue}
  if(!s.helper)s.helper=local.find(b=>b.id!==a.id&&relation(a,b).hate<30)?.id
  if(a.p!==s.p||!['勘察陨坑','比对铁针','校验方向','组装指向针'].includes(a.act))continue
  const b=local.find(b=>b.id===s.helper&&b.p===s.p&&b.act===a.act)
  s.work+=b?2:1
  if(s.work<4)continue
  s.work=0
  if(s.stage===0){
   note(w,a,'带回一块碎片，想试试它和普通石头有什么区别。')
   if(w.magnet===false){note(w,a,'试着吸引铁针，针尖纹丝不动。');s.stage=5;continue}
   s.stage=1
  }else if(s.stage===1){
   if(!w.law||w.magnet===false){s.stage=5;note(w,a,'没有找到可以复验的规律。');continue}
   const sample=material=>run(w.law.code,{material,probe:'iron',distance:1,free:false,field:false})
   if(!(sample('shard').pull>sample('rock').pull)){s.stage=5;note(w,a,'未能重现吸引现象。');continue}
   a.discovery=s.key
   note(w,a,'把铁针分别放在碎片与石头旁。只有碎片旁的铁针动了。','discovery')
   if(b){b.discovery=s.key;note(w,b,'协助复核，记下了铁针偏移的距离。')}
   s.stage=2
  }else if(s.stage===2){
   const r=run(w.law.code,{material:'shard',probe:'magnetized',distance:9,free:true,field:w.field})
   if(r.bearing!==0){note(w,a,'移开碎片后，针尖没有稳定的方向。试验止步于此。');s.stage=5;continue}
   s.bearing=r.bearing
   note(w,a,'让磁化的针浮在水面。移开碎片后，针尖仍朝北。')
   s.stage=3
  }else{
   const donor=a.wood?a:b?.wood?b:null
   if(!donor){note(w,a,'缺少做底座的木料，这次没能制成工具。');s.stage=5;continue}
   donor.wood--;a.instrument={name:w.law.tool,bearing:s.bearing};a.design=w.law.tool
   note(w,a,'耗去一份木材，制成了「'+w.law.tool+'」。','invent')
   if(b){b.design=a.design;note(w,b,'参与组装，学会了制作方法。')}
   s.stage=4
  }
 }
 if(w.t%6===0)for(const a of live.filter(a=>a.design)){
  const b=live.find(b=>!b.design&&!b.lesson&&dist(a.p,b.p)<=1&&relation(b,a).trust>=38)
  if(b){b.lesson=a.design;note(w,b,'听'+a.name+'讲过'+a.design+'的做法，还没有亲手试过。','lesson')}
 }
}
