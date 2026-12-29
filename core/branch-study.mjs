import {Worker} from 'node:worker_threads'
import {serialize} from 'node:v8'
import {readMeeting} from './meeting-study.mjs'
import {readDecision} from './choice-study.mjs'
import {postage} from './letter-study.mjs'
import {testedOmen} from './omen-study.mjs'

export async function beginStudy(game,c){
 const world=game.id,request=c.request,forecast=c.op==='omenFuture',letter=c.op==='letterStudy',choice=c.op==='choiceStudy',channel=choice?'choiceStudy':forecast?'omenFuture':letter?'letterStudy':'learningStudy'
 const send=packet=>{
  if(game.id===world)game.send({[channel]:{request,world,...packet}})
 }
 if(game.comparing)return send({error:'已有一次推演在进行。'})
 try{
  let omen
  if(forecast){
   if(c.fid!==game.fid)throw Error('世界已向前走，暂停后可从这一刻再看。')
   const {kind,p,radius,hours,action}=testedOmen(game.w,c)
   omen={kind,p,radius,hours,...(kind==="wind"?{edition:action.edition}:{}),...(kind==="flock"?{store:action.store,bundles:action.bundles,owner:action.owner}:{}),...(Number.isSafeInteger(c.care)&&c.care>0?{care:c.care}:{})}
  }else{
   if(!game.w.river?.agency)throw Error('请选择可以自主学习的新河谷。')
   if(choice&&(![24,72].includes(c.hours)||game.w.river.play!=='sandbox'||!Number.isSafeInteger(c.t)||c.t<1||c.t>game.w.t))throw Error('请从自由沙盒中选择一段经历。')
   if(![24,72,168,336].includes(c.hours))throw Error('请重新选择观察天数。')
  }
  if(letter&&(!Number.isSafeInteger(c.t)||c.t<0||c.t>game.w.t))throw Error('找不到当时的河谷。')
  let decision
  if(choice){
   const after=(await game.db('frameAt',{t:c.t})).fid
   decision=(c.meeting===true?readMeeting:readDecision)(after===game.fid?game.w:await game.db('at',{fid:after}),c.sample)
  }
  const fid=choice?(await game.db('frameAt',{t:c.t-1})).fid:letter?(await game.db('frameAt',{t:c.t})).fid:forecast?game.fid:c.opening?(await game.db('earliest')).fid:c.fid||game.fid
  const w=fid===game.fid?game.w:await game.db('at',{fid})
  if(!forecast&&!w.river?.agency)throw Error('这一刻还没有开始共同研究。')
  if(w.river.choice)throw Error('部落正在分裂，请先选择守护对象。')
  const mail=letter?postage(w,c.v,c.hours):null
  const bytes=serialize(w)
  const worker=new Worker(new URL('./learning-worker.mjs',import.meta.url),{
   workerData:{bytes,hours:c.hours,omen,mail,decision},transferList:[bytes.buffer],
   env:{},execArgv:[]})
  const token={world,request,worker,channel}
  game.comparing=true;game.studyRunner=token
  let done=false
  const finish=reply=>{
   if(done)return
   done=true
   clearTimeout(timer)
   if(game.studyRunner!==token)return
   game.comparing=false;game.studyRunner=null
   if(forecast&&game.id===world&&reply.result)
    game.prediction={world,request,fid,result:reply.result}
   send(reply)
  }
  const timer=setTimeout(()=>{worker.terminate();finish({error:'本次观察用时过长，请选择更短时段。'})},360000)
  worker.on('message',m=>m.elapsed?send(m):finish(m))
  worker.once('error',()=>finish({error:'未能完成平行推演，原世界可以继续。'}))
  worker.once('exit',()=>finish({stopped:true}))
  send({running:true,hours:c.hours,t:w.t,fid})
 }catch(e){send({error:e.message})}
}
export function stopStudy(game,c={}){
 const running=game.studyRunner
 if(!running||c.request!=null&&(running.request!==c.request||running.channel!==(c.target==='choiceStudy'?'choiceStudy':c.target==='omenFuture'?'omenFuture':c.target==='letterStudy'?'letterStudy':'learningStudy')))return
 return running.worker.terminate()
}
