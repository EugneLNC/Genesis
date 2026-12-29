import {applied,resultOf} from './field-notes.mjs'
// Sowing is decided at the plot. A farmer sees soil, mulch, waterworks,
// the calendar and the crop they would normally have chosen. Nobody gets
// tomorrow's weather or a list of fields held by a different community.
import {run,log} from './rules.mjs'
import {register} from './inquiry.mjs'
import {irrigation} from './canals.mjs'
import {terrain,relief} from './atlas.mjs'
import {dist} from './web/land.js'
import {cycle} from './farm.mjs'
import {startCrop} from './landcare.mjs'

const fields=['dry','fertile','spent','canal','mulch','window','late','wheat']
const combinations=Array.from({length:256},(_,i)=>fields.map((_,n)=>i>>n&1))
const base={id:0,name:'依地力与个人经验选种',kind:'田作',code:'x=>0',table:combinations.map(()=>0)}
const names=['照原来的打算','改播豆子','改播小麦']
const labels=['旱原','沃土或芦泽','地力衰退','有水渠','有覆田','豆能熟而麦难熟','霜期将至','原选麦']
const flags=i=>Object.fromEntries(fields.map((k,n)=>[k,!!(i>>n&1)]))
const decision=(v,i)=>v.exceptions?.[i]||v.table[i]||((i&128)?2:1)
export function sower(w,a){
 const v=w.river?.versions[a?.tillage?.v]
 return v?.kind==='田作'&&v.owner===a.id&&v.life===a.life?v:base
}
export function compileSowing(code){
 if(typeof code!=='string'||!code.trim()||code.length>2300)throw Error('请提供简短的选种函数')
 // Keep the 256-state compilation cheap even on a busy host. Only the
 // trusted field names are interpolated, never observations or model data.
 const props=fields.map((k,i)=>k+':!!a['+i+']').join(',')
 const out=run('xs=>xs.map(a=>{const x={'+props+'};return ('+code+'\n)(x)})',combinations)
 if(Array.isArray(out))for(let i=0;i<out.length;i++){
  if(out[i]==='wheat')out[i]=2
  if(out[i]==='bean')out[i]=1
  if(out[i]==='local')out[i]=0
 }
 if(!Array.isArray(out)||out.length!==256||out.some(v=>!Number.isInteger(v)||v<0||v>2))throw Error('选种只能返回 0、1 或 2')
 return out
}
export function sowingChanges(v=base,after){
 const all=[]
 for(let i=0;i<256;i++){
  if((i&3)===3||(i&96)===96)continue
  all.push(i)
 }
 const diff=all.filter(i=>decision(v,i)!==decision(after,i))
 const show=(v,i)=>decision(v,i)===2?'播小麦':'播豆子'
 return {all:all.length,changed:diff.length,examples:diff.slice(0,4).map(i=>({
  case:labels.filter((_,j)=>i>>j&1).join('、')||'平地，原选豆',before:show(v,i),after:show(after,i)}))}
}
// A neighbour can pass on a practice only after trying it. Passing on
// memories of rain does not give another person one's private program.
export function teachWater(w,student,expert){
 const d=expert.tillage?.lastDrought
 if(dist(student.p,expert.p)>1||!d||d.by!==expert.id||!(expert.tillage?.watered>0)||w.t-d.t>504||student.tillage?.drySoils&(1<<d.soil))return
 const s=book(student)
 s.drySoils=(s.drySoils||0)|(1<<d.soil)
 s.lastDrought={...d,learned:w.t}
}
export function shouldWater(w,a,b,p){
 if(b.moisture<22)return true
 if(!a.tillage?.drySoils||b.moisture>=44||(w.river?.schema>=13?irrigation(w,p):b.ditch)||w.fixedRoutines)return false
 const soil=terrain(w,p)
 return !!(a.tillage.drySoils&(1<<soil))
}
const empty=()=>({v:0,cases:[],sown:0,changed:0,failed:0,reaped:0})
function book(a){return a.tillage??=empty()}
function encode(w,soil,site,original){
 const left=503-w.t%672
 return (soil===10?1:0)|(soil===8||soil===9?2:0)|(site.stress>=2?4:0)|(site.canal?8:0)|(site.mulch?16:0)|
  (left>=32&&left<52?32:left<32&&left>=0?64:0)|(original==='wheat'?128:0)
}
export function chooseGrain(w,a,b,site){
 const s=book(a),g=b.growing
 const v=sower(w,a),i=encode(w,g.soil,site,b.crop)
 g.original=b.crop;g.flags=i;g.v=v.id;g.life=a.life
 s.sown++
 if(!w.fixedRoutines&&v.id){
  const crop=decision(v,i)===2?'wheat':'bean'
  applied(w,v.id,a.p,(b.crop===crop?'沿用':'改种')+(crop==='wheat'?'小麦':'豆子'))
  if(b.crop!==crop){
   g.why=(v.exceptions?.[i]?'同样的地试种失败，回到旧法，':'试用「'+v.name+'」，')+names[decision(v,i)]
   s.changed++
   b.crop=crop
  }
 }
}
export function fieldResult(w,a,p,b){
 const last=b.last,g=b.growing
 if(!g||g.flags==null||!last||g.t>=last.t||a.dead)return
 const s=book(a)
 const delay=last.span-(last.crop==='wheat'?52:32)
 const cause=last.delta<0&&last.weather?.flood?'暴雨积涝':last.delta<0?'干风损粮':last.n<=1?'收成只够留种':g.frost>=112?'错过收获时节':last.n===2?'除去种粮只剩一份':g.thirst>=42?'缺水停长':delay>=42?'生长停滞':''
 const row={p,t:w.t,at:g.t,flags:g.by===a.id&&g.life===a.life?g.flags:(g.flags&127)|(last.crop==='wheat'?128:0),crop:last.crop,...(last.weather?{inSky:last.firstSky,dryHours:last.weather.dry,soaked:last.weather.flood,effect:last.delta}:{}),original:g.by===a.id&&g.life===a.life?g.original:last.crop,soil:g.soil,n:last.n,span:last.span,dry:g.thirst||0,frost:g.frost||0,by:g.by,life:g.life,v:g.by===a.id&&g.life===a.life?g.v:undefined,cause}
 // Only the reaper learns on site. A sower who left does not hear a
 // distant harvest. A later meeting may convey the measured yield.
 s.reaped++
 if(!w.fixedRoutines&&g.thirst>=24){
  // A dry spring in one soil does not teach irrigation in all biomes.
  s.drySoils=(s.drySoils||0)|(1<<g.soil)
  s.lastDrought={t:w.t,p,hours:g.thirst,by:a.id,soil:g.soil}
 }
 s.cases.push(row)
 if(s.cases.length>8)s.cases.shift()
 if(cause){
  s.failed++
  s.lastFailure=w.t
  if(s.failed===1||s.failed%4===0)log(w,a.name+'在'+relief[g.soil].name+'收下'+last.n+'份粮。'+cause+'。',a.id,'harvest',p)
 }
 if(g.by===a.id&&g.life===a.life&&g.v===s.v&&g.v){
  const v=sower(w,a)
  if(v.id){
   resultOf(w,g.v,p,'收成 '+last.n+' 份，历时 '+last.span+' 小时'+(cause?'，'+cause:''))
    const stats=v.follow
   stats.total++;stats.net+=last.n-1;stats.hours+=last.span
   if(cause)stats.bad++
  }
 }
}
export function fieldJob(w,a){
 const s=a.tillage
 if(!s?.lastFailure||a.guide||a.dead||w.fixedRoutines||w.t-s.lastFailure>192)return
 const retry=s.checked===s.lastFailure&&s.reconsider!=null&&w.t>=s.reconsider
 if(!retry&&s.checked>=s.lastFailure)return
 const losses=s.cases.filter(row=>row.cause&&w.t-row.t<=504)
 const row=losses.at(-1)
 if(!row||losses.length<2&&row.n>1&&row.span<152)return
 return {t:row.t,p:row.p,role:'田作',id:a.id,tribe:a.tribe||0,life:a.life,v:sower(w,a).id,retry:!!retry,impact:(retry?15:21)+Math.min(30,losses.length*6)}
}
export function fieldPrompt(w,job){
 const a=w.people[job.id-1],j=a&&fieldJob(w,a)
 if(!j||j.t!==job.t||j.p!==job.p||j.life!==job.life||j.v!==job.v||!!job.retry!==j.retry)throw Error('这次田间经历已更新，保留手头的种法')
 const v=sower(w,a),s=a.tillage
 const reconsider=job.retry?'你上次提交的程序在复验中失败，已被拒绝。先根据最后一项 lastTrial.errors 中的实测反例推翻或修正上次的判断，回答必须改变这些条件下的实际选种。数组 before 和 after 分别记录旧方法与未通过的新方法的 [作物、实际收成份数、耗时]。oppositeTest 是复验员在同一田块只更换作物的结果。请逐项核对，豆为 bean，麦为 wheat，麦换成麦没有任何改动。种子只需一份，收6份就是净收5份。short 是收成不足2份的田数，越低越好。先读反例再写代码。已拒绝的程序为 '+s.feedback.code+'。':''
 return [reconsider+`你是虚构河谷里的农夫。根据本人收过的庄稼改写选种判断，减少留种后没有余粮和错过冬前收割，兼顾每小时净产量。每次用一份粮作种，豆子需32小时，麦需52小时，冬季停止生长，断水也停长。豆能养地，麦在肥地、覆田后产量更高。只能利用眼前线索，保留有用的旧判断。目标是提高每季平均净粮、不能增加只够留种的田数或越冬延误。豆子收成少，旱原不覆田种豆可能只够留种。旱原尤其需要观察有无覆田或水渠，按当地条件修正。窗口期要优先考虑能赶在冬前成熟的作物，若两者都来不及，应尊重实地积累的判断。回复 JSON 对象，字段 name 是种法的短中文标题，不要填姓名，why 指出一次具体失败和改动，code 是 JavaScript 同步函数的字符串 x=>作物名称。返回字符串 'local' 沿用原选，'bean' 播成熟快的豆，'wheat' 播成熟慢的麦。还可提供 alternatives 数组，最多两项，每项为 {name,why,code}，分别尝试思路不同的方案，例如谨慎地只改一个风险或组合多个判断。三个程序都必须独立，可在相同试田竞争。x 的布尔字段 dry 旱原，fertile 沃土或芦泽，spent 连种地瘦，canal 有渠，mulch 有覆田，window 入冬前尚有32到51个生长小时，late 不足32小时，wheat 原本想种麦。不要设置资源或访问其他状态。若 lastTrial 是前次失败，请逐项核对复验中的损失，保留已有效部分，收窄会让留种不足的条件。不要重复提交原代码。请在 why 中精确引用一条收成记录，不得自行捏造。`,JSON.stringify({
  name:a.name,previous:{name:v.name,code:v.code,exceptions:v.caution?.cases},recent:s.cases.map(m=>({t:m.t,soil:relief[m.soil].name,view:flags(m.flags),dryHours:m.dry,frozenHours:m.frost,crop:m.crop==='bean'?'豆':'麦',yield:m.n,hours:m.span,cause:m.cause})),
  lastTrial:s.feedback})]
}

// Paired test plots run the very same sowing and growth code as play. These
// worlds have no inhabitants apart from the test farmer, no access to the
// current map, and one unit of seed allocated per attempt. Crop loss is
// charged when nothing is ready at the end of the 288-hour observation window.
// Reference plots are isolated and depend only on the inputs below. Cache
// physical outcomes, never rankings, model replies or a person's experiences.
const testGrows=new Map()
function pairedPlots(v,dossier,seedBase){
 const rows=[]
 for(const soil of [4,8,9,10])for(const t of [12,176,396,452,463,469,489])for(let j=0;j<3;j++){
  const seed=seedBase+j,p=32585+j*8
  const b={kind:'field',seeded:true,stock:0,growth:0,moisture:72,mulch:j===1?2:0,ditch:j===2,stress:j===1?2:0}
  const w={seed,mode:'valley',tiles:{},build:{[p]:b},farmStats:{rotations:9},t,river:{schema:3,versions:v.id?{[v.id]:v}:{},soil:{[p]:soil}}}
  for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)w.tiles[p+dx+256*dy]=4
  const a={id:dossier.id,life:dossier.life,food:78,trait:dossier.trait,cultivation:dossier.cultivation,tillage:{...empty(),v:v.id}}
  startCrop(w,a,p,b)
  // No extra watering, new farmers or divine help during the trial.
  const key=[seed,soil,t,j,b.crop].join('/')
  let outcome=testGrows.get(key)
  if(!outcome){
   while(!b.stock&&w.t<t+288){w.t++;cycle(w)}
   outcome={n:b.stock,hours:w.t-t,over:t<504&&w.t>=504}
   if(testGrows.size>=8192)testGrows.clear()
   testGrows.set(key,outcome)
  }
  rows.push({soil,t,flags:b.growing.flags,mulch:j===1,canal:j===2,crop:b.crop,raw:b.growing.original,...outcome})
 }
 return rows
}
export function farmTrials(v,a,seedBase=842){
 const rows=pairedPlots(v,a,seedBase)
 const hours=rows.reduce((s,r)=>s+r.hours,0),net=rows.reduce((s,r)=>s+r.n-1,0)
 return {total:rows.length,net,hours,rate:+(168*net/hours).toFixed(3),short:rows.filter(r=>r.n<=1).length,
  late:rows.filter(r=>r.over).length,rows}
}
const stats=({rows,...s})=>s
// Return small counterexamples, never the held-out worlds used by the
// research report. These examples are the farmer's own failed trial plots.
function failures(v,old,a){
 const errors=[],issues=new Set()
 for(let i=0;i<8;i++){
  const left=farmTrials(old,a,1100+i*3).rows
  const right=farmTrials(v,a,1100+i*3).rows
  for(const [k,r] of right.entries()){
   const b=left[k],reason=r.n<=1&&b.n>1?'新办法使收成不够两份':r.over&&!b.over?'原能收成，现在越冬了':r.over&&flags(r.flags).window?'有作物能在冬前成熟，当前选种却错失时机':null
   if(!reason||issues.has(reason))continue
   issues.add(reason)
   const other=r.crop==='bean'?2:1
   const trial={...v,id:-2,table:Array(256).fill(other)}
   const alt=farmTrials(trial,a,1100+i*3).rows[k]
   errors.push({reason,ground:relief[r.soil].name,x:flags(r.flags),before:[b.crop,b.n,b.hours],after:[r.crop,r.n,r.hours],
    oppositeTest:[alt.crop,alt.n,alt.hours]})
  }
 }
 return errors
}
export function frostCheck(v,a){
 const total={total:0,net:0,hours:0,short:0,late:0}
 for(let i=0;i<8;i++){
  const row=farmTrials(v,a,1100+i*3)
  for(const k of Object.keys(total))total[k]+=row[k]
 }
 return {...total,rate:+(168*total.net/total.hours).toFixed(3)}
}
// Residents compare repeated, identical conditions as well as totals. If
// the accepted hypothesis would lose seed grain on a particular kind of
// field, keep that person's previous decision in that situation only.
// This local correction is recorded separately from the model's source.
function rememberExceptions(candidate,old,a){
 const exceptions={},proof=[]
 for(let i=0;i<5;i++){
  const before=farmTrials(old,a,1300+3*i).rows
  const after=farmTrials(candidate,a,1300+3*i).rows
  after.forEach((m,j)=>{
   const b=before[j],k=m.flags
   if(m.crop===b.crop||exceptions[k]||!(m.n<=1&&b.n>1||m.over&&!b.over))return
   exceptions[k]=decision(old,k)
   proof.push({flags:k,name:relief[m.soil].name,season:m.t,before:b.n,after:m.n,kept:b.crop,refused:m.crop,
    cause:m.n<=1&&b.n>1?'收成不足两份':'错过冬前收割'})
  })
 }
 return proof.length?{exceptions,proof}:null
}
const improves=(a,b)=>b.rate>a.rate&&b.late<=a.late&&b.short<=a.short&&b.net>=a.net*.90
export function adoptSowing(w,job,reply,x){
 fieldPrompt(w,job)
 const a=w.people[job.id-1],s=a.tillage,old=sower(w,a)
 s.checked=job.t
 s.reconsider=null
 const before=farmTrials(old,a)
 const drafts=[],summaries=[]
 let control
 const variants=[reply,...(Array.isArray(reply.alternatives)?reply.alternatives.slice(0,2):[])]
 for(const [index,proposal] of variants.entries()){
  try{
   const draft={id:-1,kind:'田作',name:!proposal.name||String(proposal.name).startsWith('阿')?a.name+'的选种法':String(proposal.name).slice(0,26),why:String(proposal.why||'复查田间收成').slice(0,260),
    parent:old.id,tribe:a.tribe||0,source:'DeepSeek',owner:a.id,life:a.life,code:proposal.code,table:compileSowing(proposal.code),
    reason:s.cases.findLast(m=>m.t===job.t)?.cause,at:job.t,p:job.p,follow:{total:0,net:0,hours:0,bad:0}}
   let after=farmTrials(draft,a),primary=improves(before,after)
   let check=primary?{before:control??=frostCheck(old,a),after:frostCheck(draft,a)}:null
   let ok=!!check&&improves(check.before,check.after)
   if(ok){
    const memory=rememberExceptions(draft,old,a)
    if(memory){
     draft.exceptions=memory.exceptions
     draft.caution={cases:memory.proof,raw:check.after,total:420}
     draft.source='DeepSeek ＋ 本人试种'
     after=farmTrials(draft,a)
     check={before:control,after:frostCheck(draft,a)}
     ok=improves(before,after)&&improves(check.before,check.after)
    }
   }
   drafts.push({draft,after,primary,check,ok,index})
   summaries.push({index,name:draft.name,code:draft.code,trial:stats(after),retest:check?.after,ok})
  }catch(e){summaries.push({index,error:e.message})}
 }
 if(!drafts.length)throw Error(summaries[0]?.error||'缺少有效的田作程序')
 // A losing candidate never defeats one which met both conditions.
 drafts.sort((p,q)=>Number(q.ok)-Number(p.ok)||Number(q.primary)-Number(p.primary)||
   (q.check?.after.rate??q.after.rate)-(p.check?.after.rate??p.after.rate)||p.index-q.index)
 const {draft,after,primary,check,ok,index}=drafts[0]
 if(variants.length>1){draft.proposals=summaries;draft.selected=index}
 const i=before.rows.findIndex((r,i)=>r.over&&!after.rows[i].over||r.n<=1&&after.rows[i].n>1)
 const j=i>=0?i:before.rows.findIndex((r,i)=>r.crop!==after.rows[i].crop)
 x.before=stats(before);x.after=stats(after)
 if(!ok)x.reason=primary?'另换八组天气后没有稳定改善，保留原有种法':'试田的净收速度没有提高，或留种、越冬和总收成的损失过大'
 if(check)x.retest=check
 if(s.feedback?.code===draft.code&&!ok)x.reason='提案与上次失利的程序相同，保留原版'
 // A surprising failure on unseen weather is new evidence. Allow just
 // one reconsideration after a day, through the normal budgeted queue.
 if(!job.retry&&check&&!ok)s.reconsider=w.t+24
 s.feedback={t:w.t,before:x.before,after:x.after,recheck:check,adopted:ok,code:draft.code,
  errors:check&&!ok?failures(draft,old,a):[]}
 const sample=j<0?null:{terrain:relief[before.rows[j].soil].name,before:before.rows[j],after:after.rows[j]}
 const saved=register(w,{...draft,check,reject:x.reason,plots:{before:x.before,after:x.after,sample},adopted:ok})
 if(ok){s.v=saved.id;s.since=w.t;s.changed=0}
 x.codeVersion=saved.id;x.adopted=ok
}
