// Rebuild the playable stories from seeds and sandboxed skills. No saves,
// private research archive, model credentials or network access are needed.
import './offline.mjs'
import {DatabaseSync} from 'node:sqlite'
import {constants,copyFileSync,existsSync,linkSync,lstatSync,mkdirSync,mkdtempSync,realpathSync,statfsSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {startAgency,nextCircle,dispatchStudy,deliverStudy,finishCircle} from '../core/agency-circles.mjs'
import {touchAlmanac} from '../core/almanac.mjs'
import {change} from '../core/learning-study.mjs'
import guide from '../stories/valley.json' with {type:'json'}
import programs from '../stories/programs.json' with {type:'json'}

const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)))
const folder=join(root,'showcase'),dest=join(folder,'dawn.sqlite')
const signature=0x47444157

function verify(file){
 const db=new DatabaseSync(file,{readOnly:true})
 try{
  assert.equal(db.prepare('pragma application_id').get().application_id,signature,'不是河谷故事库，已保留原文件')
  assert.equal(db.prepare('pragma quick_check').get().quick_check,'ok')
  assert.equal(db.prepare('select count(*) n from worlds').get().n,guide.rooms.length)
  assert.equal(db.prepare('select count(*) n from frames').get().n,guide.rooms.at(-1).fid)
  assert.ok(db.prepare("select 1 from kv where k='dawn'").get())
 }finally{db.close()}
}

async function replay(g,room){
 const {seed,landscape,model,protocol}=room
 const w=openWorld({seed,landscape,offline:true,play:'sandbox'})
 startAgency(w,programs[room.program],{model,protocol})
 assert.equal(w.river.agency.books[1].key,room.root,'初始策略不匹配')
 if(!g.id)await g.init(w)
 else await g.commit(w,null,'',true)
 assert.ok(!g.cfg.key&&g.w.offline)
 assert.equal(g.id,room.id)
 assert.equal(g.fid,room.first)
 const pending=[...room.study]
 let ticket
 for(let i=0;i<room.hour;i++){
  await g.tick(false)
  const e=pending[0]
  if(!e)continue
  if((room.post?e.sent:e.at)===g.w.t){
   const job=nextCircle(g.w)
   assert.ok(job&&job.n===e.n&&job.t===e.meeting,'未复现原来的讨论')
   if(e.parent)assert.equal(g.w.river.agency.books[job.v].key,e.parent)
   ticket=room.post?dispatchStudy(g.w,job,1):job
  }
  if(e.at!==g.w.t)continue
  assert.ok(ticket&&Object.hasOwn(programs,e.tag))
  const answer=room.post?
   deliverStudy(g.w,ticket,1,programs[e.tag],{name:e.model}):
   finishCircle(g.w,ticket,programs[e.tag],{name:e.model})
  touchAlmanac(g.w)
  for(const k of ['id','offers','result'])assert.equal(answer[k],e[k],room.name+' · 第 '+e.at+' 时')
  pending.shift()
  ticket=undefined
  await g.commit(g.w,null,'')
 }
 await g.checkpoint()
 assert.equal(pending.length,0)
 assert.equal(g.w.t,room.hour)
 assert.equal(g.fid,room.fid)
 // Compare wire values, omitting transient undefined properties as in JSON.
 assert.deepEqual(JSON.parse(JSON.stringify(change(g.w,room.opening))),room.results,room.name+' · 结果不符')
}

async function build(){
 mkdirSync(folder,{recursive:true})
 assert.equal(realpathSync(folder),folder,'请使用项目内的 showcase 文件夹')
 if(existsSync(dest)){
  assert.ok(lstatSync(dest).isFile()&&realpathSync(dest)===dest)
  verify(dest)
  console.log('河谷故事已就绪。')
  return
 }
 const {bsize,bavail}=statfsSync(folder)
 if(bsize*bavail<384*1024**2)throw Error('请预留至少 384 MiB 的空间重建河谷故事。')
 const temp=mkdtempSync(join(folder,'.preparing-')),file=join(temp,'dawn.sqlite')
 try{
  const g=new Game(file,()=>{})
  try{
   for(const room of guide.rooms){
    console.log('正在推演 '+room.id+'/'+guide.rooms.length+'  '+room.name)
    await replay(g,room)
   }
   await g.db('setting',{key:'current',value:guide.opening})
   await g.db('setting',{key:'dawn',value:guide})
  }finally{await g.worker.terminate()}
  const db=new DatabaseSync(file)
  try{db.exec('pragma wal_checkpoint(truncate); pragma journal_mode=delete; pragma application_id='+signature+'; vacuum')}
  finally{db.close()}
  verify(file)
  // Publish without replacing an existing gallery, even on volumes where
  // hard links are unavailable (e.g. exFAT or restricted Windows folders).
  try{linkSync(file,dest)}catch(e){
   if(['EPERM','EACCES','ENOTSUP','ENOSYS','EXDEV','EINVAL'].includes(e.code)){
    try{copyFileSync(file,dest,constants.COPYFILE_EXCL)}catch(copyError){
     if(copyError.code!=='EEXIST')throw copyError
    }
   }else if(e.code!=='EEXIST')throw e
   verify(dest)
  }
  console.log('故事已就绪，共 '+guide.rooms.at(-1).fid+' 帧。')
 }finally{
  if(realpathSync(temp)===temp)rmSync(temp,{recursive:true,force:true,maxRetries:3,retryDelay:150})
 }
}
await build()
