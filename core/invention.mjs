import {sip} from './bread-trail.mjs'
import {log,run} from './rules.mjs'
import {dist,item,near,tile,hash} from './web/land.js'
import {relation} from './social.mjs'
import {proposeTool} from './craft.mjs'

const shapes=['act','state','target','draw','give','aid','wear','consume','heat']
function validate(o){
 if(!o||typeof o!=='object'||Object.keys(o).some(k=>!shapes.includes(k)))throw Error('工具输出无效')
 if(o.act!=null&&(typeof o.act!=='string'||o.act.length>24))throw Error('动作名无效')
 for(const k of ['draw','give','aid','wear','consume','heat'])if(o[k]!=null&&(!Number.isInteger(o[k])||o[k]<0||o[k]>100))throw Error('工具剂量无效')
 if(JSON.stringify(o.state||{}).length>1000)throw Error('工具状态过大')
 return o
}
const materialAt=(w,p)=>tile(w,p)<3?'water':item(w,p)||'ground'
const values=['探索未知','照料亲友','储备物资']
export function personality(w,a){
 if(a.mind)return a.mind
 const curious=hash(w.seed,a.id,10),care=hash(w.seed,a.id,12)
 return a.mind={curious,care,goal:a.trait==='探索'?values[0]:a.trait==='互助'?values[1]:values[2],mood:'平静',memories:[]}
}
function record(w,a,text,type='study'){
 a.stories.unshift([w.t,text]);a.stories.length=Math.min(a.stories.length,18)
 const m=personality(w,a)
 m.memories.unshift({t:w.t,text});m.memories.length=Math.min(m.memories.length,48)
 log(w,a.name+' · '+text,a.id,type,a.p)
}
function context(w,a,others,d){
 const here=near(a.p).concat(a.p).map(p=>({p,material:materialAt(w,p)}))
 const known=a.memory.slice(-30).map(m=>({p:m.p,k:m.k,d:dist(a.p,m.p)}))
 return {t:w.t,food:a.food,water:a.water,hp:a.hp,bag:a.bag,trait:a.trait,p:a.p,goal:personality(w,a).goal,
  here,known,neighbors:others.filter(b=>!b.dead&&b.kind==='human'&&dist(a.p,b.p)<=5).map(b=>({id:b.id,p:b.p,d:dist(a.p,b.p),water:b.water,hp:b.hp,food:b.food})),
  charge:d.charge,uses:d.uses,state:d.state,observation:d.observation}
}
export function inventPrompt(w,a){
 if(w.crafts&&!a.hand?.job&&a.memory.some(m=>m.k==='tree')&&a.hand?.jobs){
  return ['针对亲身采集的困难发明劳动工具。只返回 JSON {name,idea,long,wedge,stone,stroke}。中文名称不超过22字，idea 简述加工和用法。long 为布尔值，长柄需两木否则一木。wedge 为布尔值，楔刃额外加工一小时。stone 为0至2块石头，没有见过石料就只能用木头。stroke 是同步纯 JS 函数源码，输入 {target,hardness,leverage,limit}。target 为 tree 或 rock，木硬度1石硬度3，长柄杠杆为1短柄为0，limit 为材料最大承力。针对两种劳动自行设计施力方法，返回1至limit之间的整数，1等于徒手，至少一种用途收益大于1。严禁访问宿主。实际生产、成本、磨损及失败由世界结算。',JSON.stringify({木:a.wood,石:a.stone,见过:[...new Set(a.memory.map(m=>m.k))],完成采集:a.hand.jobs,磨损:a.hand.blunt,失败:a.hand.fail,个人经验:a.hand.known.map(id=>w.crafts.patterns[id-1].name)})]
 }
 return [`你是原始村落居民，针对自己的实际困境发明全新技术。只返回 JSON {name,idea,material,wood,stone,hours,uses,law,code}，名称与设计思路为简短中文。material 选亲眼见过的一种材料标识。wood 1-4，stone 0-2，hours 1-8，uses 1-20。law 是同步纯JS函数源码，输入 {material,hour}，根据该材料定义一种新的可测物性，对对照材料 ground 返回0，对目标材料返回可复现实验的1至100的整数观测值，不能修改已有规律。code 是同步纯JS使用方法，每小时调用。输入 {t,p,goal,water,hp,food,bag,trait,here:[{p,material}],known:[{p,k,d}],neighbors:[{id,p,d,water,hp,food}],charge,uses,state,observation}。p为位置编码，d为距离，属性越低越危急。返回 {} 让生物正常生活，或 {act:中文动作名,state:自定义对象,target:记忆或邻居的位置,draw:从相邻水源装入量,give:交付水量,aid:接收者编号,consume:用掉的豆数,heat:转为体力的量,wear:消耗耐久}，只填必要字段。相邻距离不超过1，水量不超过观测值，食物1颗最多转化10体力。给自己不填aid。试验可能在无邻居无物资下执行，必须能退回正常生活。不得使用宿主API。`,JSON.stringify({name:a.name,trait:a.trait,goal:personality(w,a).goal,wood:a.wood,stone:a.stone,experiences:a.stories.slice(0,6),materials:[...new Set(a.memory.map(m=>m.k))].filter(k=>k!=='house')})]
}
export function submit(w,a,v){
 if(v.stroke&&w.crafts)return proposeTool(w,a,v)
 if(!a||a.dead||a.project||a.device)throw Error('研究者已离开或当前有工具在使用')
 if(typeof v.name!=='string'||!v.name.trim()||v.name.length>22||typeof v.idea!=='string'||v.idea.length>260)throw Error('请给出发明名称与设计')
 if(!a.memory.some(m=>m.k===v.material)||v.material==='house'||v.material==='shard')throw Error('缺少亲身接触的可用材料')
 for(const [key,low,high] of [['wood',1,4],['stone',0,2],['hours',1,8],['uses',1,20]])if(!Number.isInteger(v[key])||v[key]<low||v[key]>high)throw Error('研究成本不合理')
 const library=w.designs??=[]
 const prior=library.find(d=>d.material===v.material&&d.name===v.name)
 if(prior)throw Error('同种材料的同名技术已存在')
 const measured=run(v.law,{material:v.material,hour:0})
 if(!Number.isInteger(measured)||measured<1||measured>100||run(v.law,{material:'ground',hour:0})!==0||run(v.law,{material:v.material,hour:0})!==measured)throw Error('对照试验未通过')
 const ctx=context(w,a,[],{state:{},uses:v.uses,charge:0,observation:measured})
 validate(run(v.code,ctx));validate(run(v.code,{...ctx,known:[],here:[],neighbors:[]}))
 const d={id:library.length+1,name:v.name,idea:v.idea,wood:v.wood,stone:v.stone,hours:v.hours,uses:v.uses,code:v.code,law:v.law,material:v.material,by:a.id,since:w.t}
 library.push(d)
 a.project={id:d.id,work:0}
 record(w,a,'提出「'+d.name+'」的试验。'+d.idea)
}
export function researchPlan(w,a,others,z){
 if(a.kind!=='human')return z
 const m=personality(w,a)
 m.mood=a.hp<50?'恐惧':a.food<40||a.water<30?'焦虑':a.project?'专注':a.device?'好奇':'平静'
 if(m.mood==='焦虑'&&m.goal!=='储备物资'&&a.food<35){
  m.goal='储备物资'
  record(w,a,'挨饿后打算多留些余粮。','adapt')
 }
 if(m.goal==='储备物资'&&a.food>72&&a.bag>=2&&a.built)m.goal=m.care>m.curious?'照料亲友':'探索未知'
 if((w.river?.schema>=53?!z.policyChoice:!a.policy)&&!a.project&&!a.device&&a.food>68&&a.water>55&&!z.e?.action){
  if(m.goal==='照料亲友'&&a.bag>0){
   const friend=others.find(b=>b.kind==='human'&&b.food<35&&dist(a.p,b.p)>1&&relation(a,b).trust>=40)
   if(friend)return {...z,target:friend.p,friend,action:'赶去送粮',research:true,reason:friend.name+'正挨饿，自己还有余粮'}
  }
  if(m.goal==='储备物资'&&a.bag<2){
   const bean=a.memory.find(x=>x.k==='bean'&&dist(a.p,x.p)<=4)
   if(bean)return {...z,target:bean.p,action:'觅食',reason:'想为下次缺粮留一手，附近还有豆子'}
  }
 }
 if(z.guided||z.foe||z.action==='逃离'||a.hp<35)return z
 if(a.project&&a.food>50&&a.water>40){
  const d=w.designs[a.project.id-1]
  const nearest=k=>a.memory.reduce((best,m)=>m.k===k&&(!best||dist(a.p,m.p)<dist(a.p,best.p))?m:best,null)
  const material=a.wood<d.wood?'tree':a.stone<d.stone?'rock':null
  if(material){
   const site=nearest(material)
   if(site)return {...z,target:site.p,action:material==='tree'?'采木':'采石'}
   return z
  }
  const site=nearest(d.material)
  if(!site)return z
  if(dist(a.p,site.p)>1)return {...z,target:site.p,action:'寻找试验材料',research:true}
  return {...z,target:a.p,action:'试制'+d.name,research:true}
 }
 if(!a.device||a.food<35)return z
 const d=w.designs[a.device.id-1]
 try{
  const ctx=context(w,a,others,a.device)
  const o=validate(run(d.code,ctx))
  if(!o.act)return z
  if(o.target!=null&&o.target!==a.p&&![...ctx.here,...ctx.known,...ctx.neighbors].some(k=>k.p===o.target))throw Error('目标超出所知范围')
  return {...z,target:o.target??a.p,action:o.act,research:true,deviceAction:o}
 }catch(e){record(w,a,'停用工具。'+e.message,'error');delete a.device;return z}
}
export function work(w,z){
 const a=z.a
 if(a.project){
  const d=w.designs[a.project.id-1]
  if(z.action!=='试制'+d.name||a.wood<d.wood||a.stone<d.stone)return
  if(!near(a.p).concat(a.p).some(p=>materialAt(w,p)===d.material))return
  if(++a.project.work<d.hours)return
  try{
   const observation=run(d.law,{material:d.material,hour:w.t})
   if(!Number.isInteger(observation)||observation<=0||observation>100)throw Error('未能重现材料性质')
   a.wood-=d.wood;a.stone-=d.stone
   a.device={id:d.id,name:d.name,state:{},charge:0,uses:d.uses,observation}
   a.learned??=[];if(!a.learned.includes(d.id))a.learned.push(d.id)
   record(w,a,'耗去 '+d.wood+' 木、'+d.stone+' 石，经过 '+d.hours+' 小时试制出「'+d.name+'」。','invent')
  }catch(e){record(w,a,'实验失败。'+e.message)}
  delete a.project
 }else if(z.deviceAction&&a.device){
  const o=z.deviceAction,b=o.aid?w.people.find(v=>v.id===o.aid&&!v.dead):a
  const d=a.device
  if(o.draw&&near(a.p).some(p=>tile(w,p)<3))d.charge=Math.min(d.observation,d.charge+o.draw)
  if(b&&dist(a.p,b.p)<=1){
   const give=Math.min(o.give||0,d.charge,100-b.water)
   if(give>0){sip(w,b);b.water+=give;d.charge-=give;record(w,a,'用'+d.name+'给'+b.name+'补充 '+Math.round(give)+' 点水分。','lesson')}
   const count=Math.min(o.consume||0,a.bag)
   if(count&&o.heat){a.bag-=count;b.hp=Math.min(100,b.hp+Math.min(count*10,o.heat))}
  }
  d.state=o.state??d.state
  if((d.uses-=Math.max(1,o.wear||0))<=0){record(w,a,d.name+'已损坏。');delete a.device}
 }
}
export function teach(w,a,b){
 if(!b.learned?.length||a.device||a.project||a.instructed||relation(a,b).trust<50)return
 const id=b.learned[0]
 if(a.learned?.includes(id))return
 a.instructed={teacher:b.id,id,t:w.t};a.project={id,work:0}
 record(w,a,'跟随'+b.name+'学习制作'+w.designs[id-1].name+'，还需亲手试制。','lesson')
}
