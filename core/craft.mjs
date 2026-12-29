import {apprentice,betterTool,witness,newPupil,evidence as schoolNote} from './apprentices.mjs'
import {clearSlot} from './roster.mjs'
import {log,run} from './rules.mjs'
import {advice,method} from './inquiry.mjs'
import {ring} from './expedition.mjs'
import {record,usedTechnology} from './ages.mjs'
import {dist,hash} from './web/land.js'
import {relation} from './social.mjs'

const span=36
const mat=['徒手','木','石']
const band=(w,a)=>a.tribe||0
const person=(w,id)=>w.people[id-1]?.id===id?w.people[id-1]:w.people.find(x=>x.id===id)
const book=(w,id)=>w.crafts.patterns[id-1]
const grade=d=>d?.stone?2:d?1:0
const skill=a=>a.hand??={jobs:0,blunt:0,fail:0,known:[],made:0,used:0,practice:{}}
function closest(a,k){
 let candidate,range=Infinity
 for(const m of a.memory)if(m.k===k){
  const d=dist(a.p,m.p)
  if(d<range){candidate=m;range=d}
 }
 return candidate
}
export function startCraft(w){
 w.crafts={patterns:[],serial:0,groups:{},relics:[],first:{},totals:[0,1,2].map(()=>({hours:0,work:0,travel:0,make:0}))}
}
function note(w,a,kind,msg,d,extra={}){
 const c=w.crafts
 const e=log(w,a.name+' · '+msg,a.id,kind==='era'?'era':'craft',a.p)
 e.detail={kind,grade:grade(d),design:d?.id,name:d?.name,generation:a.generation,...extra}
 const key=kind+':'+e.detail.grade
 if(!c.first[key]){c.first[key]=w.t;e.first=true}
 if(w.river&&['relic','idea','hear','watch','fail','invent','copy','use','heir','loss','return','school'].includes(kind))
  ring(w.river.inventions,{t:w.t,id:a.id,life:a.life,g:a.tribe||0,p:a.p,kind,msg:e.msg,grade:grade(d),teacher:extra.teacher,serial:extra.serial,design:d?.id,from:extra.from},80)
 return e
}
// A blade and haft trade leverage against cost. Material alone confers no bonus.
export function force(d,k,off=false){
 if(!d||off)return 1
 const hardness=d.stone?3:1
 const leverage=d.long?1:0
 const fit=(k==='tree')===d.wedge
 const limit=Math.min(4,hardness+1+leverage)
 if(d.tested)return d.tested[k]||1
 return Math.max(1,limit-(fit?0:1))
}
export function proposeTool(w,a,v){
 if(!w.crafts||!a||a.hand?.job||a.project||a.dead||a.kind!=='human')throw Error('此刻不能开始试制')
 if(typeof v.name!=='string'||!v.name.trim()||v.name.length>22||typeof v.idea!=='string'||v.idea.length>260||typeof v.stroke!=='string'||
   ![v.long,v.wedge].every(x=>typeof x==='boolean')||![0,1,2].includes(v.stone))throw Error('缺少试验参数')
 if(!a.memory.some(m=>m.k==='tree')||v.stone&&!a.memory.some(m=>m.k==='rock'))throw Error('尚未见过所需材料')
 const d=shape(v.stone,v.long,v.wedge)
 const tested={}
 Object.assign(d,{name:v.name,idea:v.idea,stroke:v.stroke})
 for(const target of ['tree','rock']){
  const hardness=v.stone?3:1,leverage=+v.long,limit=Math.min(4,hardness+1+leverage)
  const ctx={target,hardness,leverage,limit}
  const f=run(v.stroke,ctx)
  if(!Number.isInteger(f)||f<1||f>limit||run(v.stroke,ctx)!==f)throw Error('工具超出材料承载能力或试验不可复现')
  tested[target]=f
 }
 d.tested=tested
 if(force(d,'tree')+force(d,'rock')<=2)throw Error('试验未显示工具效用')
 skill(a).job={draft:d,source:'AI 设计',hours:0}
 note(w,a,'idea','想试制'+d.name+'。'+d.idea,d)
}
function shape(stone,long,wedge){
 const wood=1+Number(long)
 return {stone,long,wedge,wood,name:(long?'长柄':'短柄')+(stone===2?'双石':stone?'石':'木')+(wedge?'斧':'锤'),
  time:wood+stone+Number(wedge),life:3+stone*5+Number(long)+Number(!wedge)}
}
export function familyCraft(w,a,parents){
 if(!w.crafts||!parents.length||a.kind!=='human')return
 const p=parents.find(x=>x.hand?.used>=2&&hash(w.seed,a.id,x.id)<.55)
 if(!p)return
 skill(a).inclination=p.id
 note(w,a,'inherit','从'+p.name+'继承动手的倾向，仍需自己学艺')
}
// No world-wide recipe lookup. Only a live practitioner or a nearby object can seed a lesson.
function look(w,a,nearby,h){
 if(w.river?.schema>=14&&w.river.classesUntil>=w.t){
  const lead=apprentice(w,a,h,nearby,force)
  if(lead?.b){
   const lesson=witness(w,a,lead.b,lead.d,h,lead.times)
   note(w,a,'watch','跟着'+lead.b.name+'看'+lead.d.name+'的做法，准备自己试一把',lead.d,lesson)
   return
  }
  if(lead||h.lesson?.sponsor)return lead
 }
 const best=Math.max(0,...h.known.map(id=>grade(book(w,id))))
 if(best===2||h.job)return
 for(const b of nearby){
  const u=b.tool
  if(!u||u.wear===0||dist(a.p,b.p)>2||relation(a,b).trust<45||relation(a,b).hate>=30)continue
  const d=book(w,u.id)
  if(grade(d)<=best||grade(d)<grade(book(w,h.lesson?.id)))continue
  const tutoring=w.river&&b.tutoring?.until>=w.t&&b.act==='示范手艺'&&b.hand?.practice?.[u.id]
  const watch=dist(a.p,b.p)<=1&&(w.t-b.hand.lastUse<=2||!!tutoring)
  if(h.lesson?.id===d.id&&(h.lesson.watch||!watch))continue
  if(h.lesson&&grade(d)===grade(book(w,h.lesson.id))&&!watch)continue
  h.lesson={id:d.id,teacher:b.id,life:b.life,watch,serial:u.serial,chain:u.chain}
  if(w.river){
   h.lesson.clue={stone:!!d.stone,shape:watch?d.wedge:null}
   h.lesson.from=b.tribe||0
   if(watch&&tutoring&&!(w.river.schema>=14))h.lesson.sponsor={...b.tutoring,pupil:a.id,when:w.t,mentor:b.id,life:b.life}
   if(watch)b.hand.taught=(b.hand.taught||0)+1
  }
  note(w,a,watch?'watch':'hear',(watch?'看着':'听')+b.name+(watch?'用':'讲解')+d.name+'，还没亲手做过',d,h.lesson)
  return
 }
 if(h.lesson)return
 const r=w.crafts.relics.find(x=>dist(a.p,x.p)<=1&&grade(book(w,x.id))>best)
 if(r){
  h.lesson={id:r.id,serial:r.serial,relic:true,teacher:r.maker,chain:r.chain}
  if(w.river)h.lesson.clue={stone:grade(book(w,r.id))===2,shape:r.wear<2?book(w,r.id).wedge:null}
  note(w,a,'relic','拆看'+person(w,r.maker).name+'遗下的'+book(w,r.id).name+' #'+r.serial,book(w,r.id),h.lesson)
 }
}
function intend(w,a,h,rock){
 const known=h.known.map(id=>book(w,id))
 const usable=d=>!d.stone||a.stone>=d.stone||rock
 const learned=book(w,h.lesson?.id)
 const best=known.filter(usable).sort((x,y)=>grade(y)-grade(x)||y.life-x.life)[0]
 if(w.river&&h.lesson?.clue&&!h.lesson.watch){
  const m=h.lesson
  // Spoken claims reveal a material. A damaged head may reveal its edge.
  // Neither grants the original dimensions, strength, or a teacher's recipe.
  if(!h.jobs||m.clue.stone&&!a.stone&&!rock)return best?{id:best.id,source:'补做',hours:0}:undefined
  const rule=advice(method(w,a),{old:m.relic,relay:!m.relic,confirmed:false,doubt:h.fail>0})
  const trials=Array.from({length:Math.max(2,rule.tries)},(_,i)=>{
   const long=!!((i+h.fail+a.id)%2)
   const wedge=m.clue.shape??(i%2===0?h.last==='tree':h.last!=='tree')
   return shape(m.clue.stone?(a.stone>1&&long?2:1):0,long,wedge)
  })
  const fit=d=>force(d,h.last)*(a.trait==='探索'?4:2)-d.time+hash(w.seed,a.id,d.time+h.fail)
  const draft=trials.sort((a,b)=>fit(b)-fit(a))[0]
  draft.idea=(m.relic?'残件':'口述')+'只说明了局部特征。试想'+trials.map(d=>d.name).join('、')+'，决定先制'+draft.name+'。'
  draft.evidence={serial:m.serial,clue:m.clue,alternatives:trials.map(d=>d.name)}
  note(w,a,'idea',draft.idea,draft,{serial:m.serial})
  return {draft,source:m.relic?'研究遗物':'口述',fromObject:m.serial,hours:0}
 }
 if(learned&&usable(learned)&&(grade(learned)>grade(best)||w.river?.schema>=14&&h.lesson?.sponsor&&betterTool(w,h,learned,force))){
  const l=h.lesson
  return {id:l.id,source:l.relic?'研究遗物':l.watch?'现场观摩':'口述',teacher:l.teacher,serial:l.serial,chain:l.chain,hours:0,...(l.sponsor?{sponsor:l.sponsor}:{})}
 }
 // A failed joint or a worn edge prompts a different experiment.
 const stone=(rock||a.stone)&&h.blunt>=(h.inclination||a.trait==='探索'?2:3)&&grade(best)<2
 if(best&&!stone)return {id:best.id,source:'补做',hours:0}
 if(h.jobs<1)return
 const long=hash(w.seed,a.id,h.fail+7)>.62
 const wedge=h.last!=='rock'||hash(w.seed,a.id,h.jobs)<.65
 const draft=shape(stone?(a.stone>1?2:1):0,long,wedge)
 const task=h.last==='rock'?'采石':'伐木'
 const hours=Math.ceil(4/force(draft,h.last))
 const previous=Math.ceil(4/force(best,h.last))
 // Reject a hypothetical replacement if durability cannot pay for the detour.
 const trip=stone&&!a.stone?dist(a.p,rock.p):0
 if(best&&trip+draft.time>draft.life*(previous-hours+best.time/best.life))return {id:best.id,source:'补做',hours:0}
 draft.idea=(best?'已经磨坏 '+h.blunt+' 件，想用石头换掉木刃。':'徒手'+task+'太慢，试试'+(wedge?'削出楔刃。':'用锤头敲击。'))+
  '预计'+task+'从 '+previous+' 时变为 '+hours+' 时。'
 note(w,a,'idea',draft.idea,draft,{parent:best?.id})
 return {draft,source:'独立试验',parent:best?.id,hours:0}
}
export function craftPlan(w,a,z,nearby){
 if(!w.crafts||a.kind!=='human')return z
 const h=skill(a)
 const visit=a.age>=8&&look(w,a,nearby,h)
 if(a.age<40||a.project||a.guide||z.policyChoice||z.guided||z.foe||z.farmJob||z.research||z.emergency||z.e?.action||
  a.hp<55||a.food<57||a.water<40||!['采木','采石','建造','探索','觅食'].includes(z.action))return z
 if(visit&&(!a.tool||a.food>=65))return {...z,...visit}
 const rock=closest(a,'rock'),tree=closest(a,'tree')
 if(!a.tool&&!h.job)h.job=intend(w,a,h,rock)
 const job=h.job
 const d=job&&(job.draft||book(w,job.id))
 const gather=(m,reason)=>({...z,action:m.k==='tree'?'采木':'采石',target:m.p,reason})
 if(d){
  const need=a.wood<d.wood?'tree':a.stone<d.stone?'rock':null
  if(!need){
   const helper=!job.id&&nearby.find(b=>b.kind==='human'&&b.age>=40&&b.hand?.jobs&&dist(a.p,b.p)<=1&&relation(a,b).trust>=48)
   return {...z,action:(job.id?'再制':'试制')+d.name,target:a.p,crafting:true,helper,reason:job.source+'，要用 '+d.wood+' 木、'+d.stone+' 石'}
  }
  const m=need==='tree'?tree:rock
  if(m)return gather(m,'为'+d.name+'找材料')
  if(need==='rock'&&(job.waited=(job.waited||0)+1)>8){
   note(w,a,'shortage','找不到石料，搁置'+d.name+'，先用手边的材料',d)
   delete h.job;h.blunt=0
  }
 }
 if(z.action==='建造'||a.bag===0&&z.action==='觅食'&&a.food<74)return z
 if(a.wood<4&&tree)return gather(tree,'为建屋和炊火备柴')
 if(a.stone<1&&rock)return gather(rock,'取石备用')
 return z
}
export function make(w,a,z){
 const h=a.hand,j=h.job,d=j.draft||book(w,j.id)
 if(!d||a.wood<d.wood||a.stone<d.stone)return
 if(z.helper&&!z.helper.dead&&dist(z.helper.p,a.p)<=1)j.helper=z.helper.id
 const total=w.crafts.totals[grade(d)]
 total.hours++;total.make++
 if(++j.hours<d.time+(j.source==='研究遗物'?2:0))return
 a.wood-=d.wood;a.stone-=d.stone
 delete h.job
 const risk=j.id||j.fromObject?(j.source==='口述'?.28:j.source==='研究遗物'?.36:0):.38
 const help=j.helper?person(w,j.helper):null
 const failed=hash(w.seed+a.id,h.made+19,h.fail+31)<risk/(1+h.fail+(help?1:0))
 const cost=d.wood+' 木'+(d.stone?' '+d.stone+' 石':'')+' · '+j.hours+' 时'
 if(failed){
  h.fail++
  if(w.river&&h.fail%2===0){
   ring(w.river.failures,{t:w.t,id:a.id,life:a.life,role:'试验',tribe:a.tribe||0,impact:17,cost,idea:d.name,serial:j.fromObject},48)
  }
  note(w,a,'fail',d.name+'接头松脱，材料报废。'+cost,d,{cost})
  return
 }
 if(!j.id){
  Object.assign(d,{id:w.crafts.patterns.length+1,by:a.id,t:w.t,parent:j.parent,helper:j.helper})
  w.crafts.patterns.push(d)
 }
 if(!h.known.includes(d.id))h.known.push(d.id)
 if(h.lesson?.id===d.id||j.fromObject)delete h.lesson
 h.made++
 const paths=h.paths??={}
 const chain=paths[d.id]??=[...(j.chain||[]).slice(-15),a.id]
 const u=a.tool={id:d.id,serial:++w.crafts.serial,maker:a.id,life:a.life,wear:0,left:d.life,teacher:j.teacher,from:j.serial,source:j.source,chain,...(j.sponsor?{sponsor:j.sponsor}:{})}
 if(w.river?.schema>=14&&u.sponsor)schoolNote(w,a,u.sponsor,d,'再制',u.serial)
 const msg=(help?'与'+help.name+'一起':'')+(j.id?(j.teacher?'根据'+person(w,j.teacher).name+'的手艺独立再制':'磨损后补做'):'试制出')+d.name+' #'+u.serial+'。'+cost
 note(w,a,!j.id?'invent':j.teacher?'copy':'remake',msg,d,{...u,helper:j.helper,cost,parent:j.parent})
}
export function workEffort(w,a,k){
 return force(book(w,a.tool?.id),k,w.noToolEffect)
}
export function travel(w,a,z){
 if(!w.crafts||a.kind!=='human'||!['采木','采石'].includes(z.action))return
 const index=workEffort(w,a,z.action==='采木'?'tree':'rock')>1?grade(book(w,a.tool.id)):0
 const row=w.crafts.totals[index]
 row.hours++
 if(a.p!==z.target)row.travel++
}
export function produce(w,a,k,n){
 if(!n)return
 const c=w.crafts,h=skill(a),u=a.tool,d=book(w,u?.id)
 const g=workEffort(w,a,k)>1?grade(d):0
 h.jobs++;h.last=k
 // Use completed loads as the unit, even when the stockpile is almost full.
 const amount=k==='tree'?n/2:n
 c.totals[g].work+=amount
 const group=ledger(w,band(w,a))
 for(const key of ['all',k]){
  const r=group.now[key]
  r.units[g]+=amount;r.people[a.id]??=[0,0,0];r.people[a.id][g]+=amount
 }
 if(!u)return
 u.wear++;u.left--
 if(g){
  h.lastUse=w.t;h.used++
  if(w.river&&g===2)usedTechnology(w,a.tribe,'石作',a.id,amount,a.role||k,true,u.teacher)
  const first=!h.practice[d.id]
  h.practice[d.id]=w.t
  const elder=person(w,u.teacher)
  const passed=elder&&elder.generation<a.generation&&u.maker===a.id&&u.life===a.life
  if(w.river?.schema>=14&&first&&u.sponsor)schoolNote(w,a,u.sponsor,d,'应用',u.serial)
  if(u.sponsor&&first&&passed&&u.source==='现场观摩'&&a.tribe&&u.sponsor.from!==a.tribe&&
     u.sponsor.mentor===u.teacher&&u.sponsor.pupil===a.id&&u.sponsor.when<=w.t&&u.sponsor.when>=u.sponsor.at){
   const b=u.sponsor
   if((!(w.river.schema>=14)||newPupil(w,a,u))&&record(w,b.by,'传人',a.tribe,1,{teacher:elder.id,id:a.id,design:d.id,seen:b.when,oracle:b.source,serial:u.serial},true)){
    if(w.river.schema>=14){
      const v=w.river.age.gods[b.by]
      ;(v.pupils??={})[a.id]=a.tribe
      schoolNote(w,a,b,d,'异地传承',u.serial)
     }
    w.river.gods[b.by].actions.智慧++
    log(w,a.name+'独立做出了'+d.name+'并首次用上它，曾经观摩'+elder.name+'应神谕演示。',a.id,'ritual',a.p)
   }
  }
  if(first||passed&&!group.heirs[g]){
   const proof={id:a.id,name:a.name,teacher:u.teacher,elder:elder?.name,serial:u.serial,design:d.id,t:w.t,generation:a.generation,source:u.source}
   if(passed)group.heirs[g]=proof
   note(w,a,passed?'heir':'use',(passed?'第 '+a.generation+' 代接手，':'')+'用自制的'+d.name+' #'+u.serial+(k==='tree'?' 采木':' 采石')+'成功',d,proof)
  }
 }
 if(!u.left){
  h.blunt++
  note(w,a,'break',d.name+' #'+u.serial+'用过 '+u.wear+' 次，刃口已坏',d,{...u})
  clearSlot(a,'tool')
 }
}
export function leaveTool(w,a){
 if(!w.crafts||!a.tool)return
 const r={...a.tool,p:a.p,t:w.t}
 w.crafts.relics.unshift(r)
 if(w.crafts.relics.length>128)w.crafts.relics.pop()
 clearSlot(a,'tool')
 note(w,a,'drop','留下'+book(w,r.id).name+' #'+r.serial,book(w,r.id),r)
}
function window(){
 return Object.fromEntries(['all','tree','rock'].map(k=>[k,{units:[0,0,0],people:{}}]))
}
function ledger(w,id){
 return w.crafts.groups[id]??={id,now:window(),past:[],heirs:{},era:0,holders:[[],[],[]],lost:{}}
}
function outcome(row){
 const people=Object.values(row.people),work=row.units.reduce((a,b)=>a+b,0)
 const users=row.units.map((_,i)=>people.filter(x=>x[i]>(x[0]+x[1]+x[2])/2).length)
 const enough=people.length>=3&&work>=4
 const majority=enough?users.findIndex((n,i)=>n>people.length/2&&row.units[i]>work/2):-1
 return {work,workers:people.length,users,units:row.units,majority,enough}
}
import {indexed} from './roster.mjs'
export function closeCraft(w){
 if(!w.crafts)return
 const c=w.crafts,by=new Map()
 for(const a of indexed(w)?.living||w.people)if(!a.dead&&a.kind==='human'){
  const id=band(w,a)
  if(!by.has(id))by.set(id,[])
  by.get(id).push(a)
  if(a.hand?.known.length)ledger(w,id)
 }
 for(const b of Object.values(c.groups)){
  const local=by.get(b.id)||[]
  for(const i of [1,2]){
   const was=b.holders[i]
   const now=local.filter(a=>a.hand?.known.some(key=>grade(book(w,key))===i)).map(a=>a.id)
   b.holders[i]=now
   if(!b.id)continue
   if(was.length&&!now.length){
    const last=person(w,was.at(-1))
    b.lost[i]=w.t;delete b.heirs[i]
    const design=last.hand?.known.find(key=>grade(book(w,key))===i)
    const e=note(w,last,'loss',w.tribes[b.id].name+'的'+mat[i]+'器手艺中断。最后掌握者为'+was.map(id=>person(w,id).name).join('、'),book(w,design),{grade:i,holders:was})
    e.tribe=b.id
   }else if(now.length&&b.lost[i]){
    const a=person(w,now[0])
    const design=a.hand.known.find(key=>grade(book(w,key))===i)
    note(w,a,'return',w.tribes[b.id].name+'重获'+mat[i]+'器手艺。'+(a.tool?.id===design?a.tool.source:'掌握者归来'),book(w,design),{grade:i,interrupted:b.lost[i]})
    delete b.lost[i]
   }
  }
  if(w.t%span)continue
  const row={end:w.t,all:outcome(b.now.all),tree:outcome(b.now.tree),rock:outcome(b.now.rock)}
  b.now=window()
  b.past=[...b.past.slice(-1),row]
  if(!b.id||b.past.length!==2)continue
  const i=row.all.majority
  if(i<0||i===b.era||b.past[0].all.majority!==i||i&&(!b.holders[i].length||!b.heirs[i]))continue
  const old=b.era;b.era=i
  const a=person(w,b.heirs[i]?.id||local[0]?.id)
  if(!a){b.era=old;continue}
  const msg=w.tribes[b.id].name+'连续两期以'+(i?mat[i]+'器':'徒手')+'为主，'+(i?'进入'+mat[i]+'器时代':'恢复徒手生产')
  const e=note(w,a,'era',msg,book(w,b.heirs[i]?.design),{old,grade:i,cycles:b.past,heir:b.heirs[i]})
  e.tribe=b.id
 }
}
export function overview(w){
 const c=w.crafts
 if(!c)return null
 const groups=Object.values(c.groups).filter(b=>b.id).map(b=>({
  id:b.id,name:w.tribes[b.id].name,era:b.era,holders:b.holders.map(ids=>ids.map(id=>person(w,id).name)),
  heirs:b.heirs,lost:b.lost,past:b.past,current:outcome(b.now.all),
  stone: w.people.filter(a=>!a.dead&&a.tribe===b.id).reduce((n,a)=>n+a.stone,0)
 })).sort((a,b)=>b.current.work-a.current.work||a.id-b.id)
 return {groups,span,first:c.first,totals:c.totals,count:c.patterns.length,serial:c.serial,t:w.t}
}
export function craftsmanship(w,id){
 const d=book(w,id)
 if(!d)return
 const holders=w.people.filter(a=>!a.dead&&a.hand?.known.includes(d.id))
 const lines=w.people.map(a=>a.hand?.paths?.[id]).filter(path=>path?.length>1)
  .sort((a,b)=>b.length-a.length).slice(0,6).map(path=>path.map(n=>person(w,n).name).join(' → '))
 return {...d,maker:person(w,d.by).name,woodH:Math.ceil(4/force(d,'tree',w.noToolEffect)),rockH:Math.ceil(4/force(d,'rock',w.noToolEffect)),
  lines,living:holders.map(a=>a.name),used:holders.filter(a=>a.hand.practice[id]).map(a=>a.name)}
}
