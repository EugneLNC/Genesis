// A single new playable rehearsal in a throwaway gallery session. Only the
// entry state and already received programs are used. The clock, controller,
// rejection checks and all later decisions are the ordinary game's.
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {isGallery} from './gallery-session.mjs'
import {revealed,discern} from './divinity.mjs'
import {paths} from './lifeline.mjs'

const root=new URL('../test-results/rivers/',import.meta.url)
const entry=new URL('late80/origin.json.gz',root)
const replies=new URL('study/live-1798280428227/case.json',root)
const actor=20
const lesson=new WeakSet()
export const isClassStart=w=>lesson.has(w)
export function canRehearse(game){
 return isGallery(game.storagePath)&&game.riversGuide?.offline&&!game.cfg.key&&
  !game.budget.entries.length&&existsSync(entry)&&existsSync(replies)
}
const verify=(file,digest)=>{
 const bytes=readFileSync(file)
 if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('这份亲历记录已经改变，不能用来开局。仍可从图集查看其他故事。')
 return bytes
}
function origin(){
 const w=JSON.parse(gunzipSync(verify(entry,'e9ce1e0559b175ab252880a2e5a12eb10e77243c036bec038738c8e4e279ad8f')))
 const x=JSON.parse(verify(replies,'5eb3089da4cd17313da5e894c585b142b6098d5e02996825b60090e6d4a34ea6'))
 // Discard identifiers that referred to the recording database. Preserve
 // the real method names, checks and rejected versions preceding this hour.
 const methods=x.results.flatMap(v=>v.revisions||[v.method]).filter(m=>m&&m.t<=w.t).map(m=>{
  const {atFid,world,...data}=m
  if(data.lesson)delete data.lesson.fid
  return {...data,recorded:true}
 })
 if(w.t!==323||w.river.schema!==80||w.people[actor-1].method!=='V8'||
  methods.length!==9||!methods.every((m,i)=>m.v==='V'+(i+1))||methods[7].code!==w.people[actor-1].policy.code)
  throw Error('这份记录无法核对')
 w.title='阿白的岔路'
 w.offline=true
 return {w,methods}
}

export async function enterClass(game,view,experiment=false){
 if(!canRehearse(game))throw Error('请从亲历河谷的离线图集开始')
 if(game.busy||game.comparing)throw Error('请等当前试验结束')
 const existing=game.classID
 if(existing){
  if(existing!==game.id)await game.command({op:'open',id:existing})
 }else{
  if(game.methods.length)throw Error('现在有另一组试验，请重新打开观察版再进入。')
  const {w,methods}=origin()
  // This changes just the local writer. Keep terrain, economy and the
  // character physics of the source world for both groups.
  if(experiment)w.river.practice=experiment===86?86:85
  if(view)discern(w,actor)
  await game.checkpoint()
  lesson.add(w)
  try{await game.commit(w,null,'',true)}
  finally{lesson.delete(w)}
  game.classID=game.id;game.classInsight=!!view
  game.methods=methods.map(m=>({...m,world:game.id}))
  // This temporary database disappears when the gallery closes.
  await game.db('setting',{key:'methods',value:game.methods})
 }
 game.send({...game.status(),enterClass:true})
}

export function markClassInsight(game,w,id){
 if(game.id===game.classID&&id===actor&&w.t===323&&revealed(w,id,1))game.classInsight=true
}

export function classStatus(game){
 if(!game.classID||game.classID!==game.id||!game.w)return
 const w=game.w,a=w.people[actor-1],life=1
 const row={person:actor,life,name:a.name,t:w.t,p:a.p,ended:a.life!==life||!!a.dead}
 if(!revealed(w,actor,life))return row
 const run=w.reviewRuns?.V8,j=run?.evaluator,later=j?.follow
 const book=paths(game,{id:actor,life,filter:'local'})
 const item=book.items[0]
 const revision=game.methods.findLast(m=>m.world===game.id&&m.person===actor&&m.life===life&&m.t>323&&!m.rejected)
 const practice=revision&&w.reviewRuns?.[revision.v]?.opportunity
 const view=w.river.gods[1].insights[actor]
 const log=revision?.writerTrial?.later
 const route=log?.fork
 const span=log?.duration
 const proof=log?.distinction
 const principle=proof?.orders&&proof.selected===log.selected&&proof.fields?.length?
  {orders:proof.orders,concealed:proof.concealed,fields:proof.fields}:null
 const course=route?.supported&&revision.comparison?.lesson?.reproduced?
  {begin:revision.comparison.lesson.at,version:revision.local?.from,at:route.at,principle,
   hp:route.one.hp,old:route.old.hp,other:route.ties.some(o=>o.dead),
   ...(Number.isInteger(span?.chosen)?{span:span.chosen,prior:span.uses,now:log.runs[log.selected].actual.uses}:{})}:null
 return {...row,visible:true,startSeen:!!game.classInsight,until:view.until,hp:Math.round(a.hp),food:Math.round(a.food),act:a.act,
  current:a.policy?.off||a.method==='root'?'本能':a.method,
  prior:run?.opportunity?.used||0,withdrawn:run?.rolledAt,
  thinking:game.thinking?.id===actor,attempts:book.count,
  ...(later?{later:{t:later.through,low:later.low,hurt:later.hurt,meal:later.meal?.at,done:later.done}}:{}),
  ...(item?{last:{v:item.v,t:item.t,status:item.status,why:item.stop,from:item.source}}:{}),
  ...(revision?{adopted:{v:revision.v,source:revision.local?.from,summary:revision.summary,
   course,changed:w.reviewRuns?.[revision.v]?.evaluator?.writer?.changed||0,used:practice?.used||0}}:{})}
}
