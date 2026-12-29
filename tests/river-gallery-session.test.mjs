import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync,readdirSync,realpathSync,statSync,readFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {crc32} from 'node:zlib'
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {add} from '../core/world.mjs'
import {readField} from '../core/field-source.mjs'
import {gallerySession,openGallery,mountGallery} from '../core/gallery-session.mjs'
import {indexGallery} from './river-gallery-index.mjs'

async function play(path,fn){
 let packet
 const g=new Game(path,p=>packet=p)
 try{
  g.synchronous=true
  await g.init(openWorld({seed:331,offline:true},67))
  g.cfg.key=''
  await fn(g,async cmd=>{packet=null;await g.command(cmd);return packet})
 }finally{await g.worker.terminate()}
}

async function build(file){
 const recordings={}
 let town,ledger,clock
 await play(file,async(g,call)=>{
  await g.commit(structuredClone(g.w),g.w,'初始记录')
  g.onRecording=(id,fid,w)=>{recordings[id]={fid,pending:w.requests.length,civic:{fruit:w.civic.fruit}}}
  indexGallery(g,recordings)
  const w=openWorld({map:'strait',play:'league',seed:333,offline:true},67)
  w.people[0].secret='旧时亲历'
  while(w.people.length<364)add(w,'human',w.people[0].p)
  await g.commit(w,null,'',true)
  await g.tick(false)
  assert.ok(g.recordTimings.advance)
  await g.checkpoint()
  const {id,fid}=g
  assert.equal(recordings[id].index,1)
  town={id,fid,t:w.t,seed:w.seed}
  ledger=await call({op:'riverPage',page:'营造',p:w.people[0].p,request:9,fid})
  clock=await g.db('replay',{fid})
  await call({op:'open',id:1})
 })
 const db=new DatabaseSync(file)
 try{
  // Sparse sources need a true high water mark for frames and snapshots.
  db.exec("update saves set id=91; pragma wal_checkpoint(TRUNCATE); pragma journal_mode=DELETE")
 }finally{db.close()}
 return {recordings,town,ledger,clock}
}
const identity=path=>[statSync(path).size,statSync(path).mtimeMs,crc32(readFileSync(path))]
const bytes=path=>['','-shm','-wal'].reduce((n,x)=>n+(statSync(path+x,{throwIfNoEntry:false})?.size||0),0)

test('临时干预接续原章节，回放、洞察、分支和独立策略试验只使用指定场次',async t=>{
 const root=realpathSync(tmpdir()),dir=mkdtempSync(join(root,'genesis-gallery-'))
 const base=join(dir,"图集 %25 #& + ' 离线.sqlite"),local=join(dir,'我的观察.sqlite')
 process.env.GENESIS_ENV=join(dir,'no-env')
 delete process.env.DEEPSEEK_API_KEY
 try{
  const {recordings,town,ledger,clock}=await build(base)
  const seal=identity(base)
  const scope=gallerySession(local,base)
  assert.throws(()=>gallerySession(base,base),/临时目录/)
  let changed,snapshot,head,branch,start
  const {id,fid,seed}=town
  await play(scope,async(g,call)=>{
   assert.equal(g.id,1)
   g.riversGuide={offline:true,recordings}
   assert.equal((await g.db('list')).worlds.length,2)
   assert.equal((await g.db('restore',{snap:91})).seed,331)
   await call({op:'open',id})
   assert.ok(g.preview)
   assert.deepEqual(await g.db('replay',{fid}),clock)
   const p=clock.people.find(a=>a[0]===1)[1]
   assert.deepEqual(await call({op:'riverPage',page:'营造',p,request:9,fid}),ledger)
   assert.equal((await call({op:'profile',id:1})).person.private,true)
   await assert.rejects(call({op:'moment',id:1}),/尚未洞察/)
   assert.equal(g.w,null)
   const original=readField({path:scope,...town})
   assert.equal(original.people[0].secret,'旧时亲历')
   await g.db('seal',{fid,w:original})
   assert.throws(()=>readField({path:scope,...town,id:1}),/不一致/)
   const check=openGallery(scope,true)
   try{
    mountGallery(check,scope)
    assert.equal(check.prepare('select count(body) n from main.worlds').get().n,0)
    for(const name of ['frames','advance','terrain_history','notes','history1','saves'])
     assert.equal(check.prepare('select count(*) n from main.'+name).get().n,0)
   }finally{check.close()}
   start=bytes(local)
   assert.ok(start<400000)
   // Continue the original journal without making another whole-world copy.
   await call({op:'step'})
   assert.equal(g.fid,fid+1)
   assert.ok(g.recordTimings.advance)
   assert.equal(readField({path:scope,id,fid:g.fid,t:2,seed}).t,2)
   const hidden=g.fid
   await call({op:'insight',id:1})
   changed=g.fid
   assert.equal(changed,hidden+1)
   snapshot=(await g.db('list')).saves[0].id
   assert.equal(snapshot,92)
   assert.equal((await call({op:'moment',id:1,fid:changed})).moment.fid,changed)
   assert.equal((await call({op:'profile',id:1,fid:changed})).person.secret,'旧时亲历')
   assert.equal((await call({op:'profile',id:1,fid:hidden})).person.private,true)
   assert.equal((await g.db('frameAt',{t:2})).fid,changed)
   assert.equal((await g.db('time',{t:2,early:true})).fid,hidden)
   assert.equal((await g.db('replay',{fid:hidden,dir:-1})).fid,fid)
   assert.equal((await g.db('replay',{fid,dir:1})).fid,hidden)
   assert.ok(!readField({path:scope,id,fid:hidden,t:2,seed}).river.gods[1].insights[1])
   assert.ok(readField({path:scope,id,fid:changed,t:2,seed}).river.gods[1].insights[1])
   await call({op:'step'})
   head=g.fid
   await call({op:'fork',fid})
   branch=g.id
   assert.equal(g.w.parent.fid,fid)
   assert.equal(branch,3)
   assert.equal(g.fid,head+1)
   await call({op:'open',id})
   assert.ok(!g.preview)
   assert.equal(g.fid,head)
   assert.equal(g.w.t,3)
   await call({op:'restore',id:snapshot})
   assert.equal(g.id,4)
   assert.equal(g.w.t,2)
   assert.equal((await call({op:'profile',id:1})).person.private,true)
  })
  await play(scope,async(g,call)=>{
   assert.equal(g.id,4)
   assert.equal((await g.db('list')).worlds.length,4)
   await call({op:'open',id:branch})
   assert.equal(g.w.t,town.t)
   await call({op:'open',id})
   assert.equal(g.fid,head)
   assert.ok(g.w.river.gods[1].insights[1])
   assert.deepEqual(await g.db('replay',{fid}),clock)
   assert.equal(readField({path:scope,id,fid:head,t:3,seed}).t,3)
   assert.equal(readField({path:scope,...town}).t,1)
  })
  const verify=openGallery(scope)
  try{
   assert.throws(()=>verify.exec('delete from original.frames where 0'),/readonly/)
  }finally{verify.close()}
  await play(gallerySession(join(dir,'第二场.db'),base),async(g,call)=>{
   assert.equal(g.id,1)
   assert.equal((await g.db('list')).worlds.length,2)
   await call({op:'open',id})
   assert.equal(g.fid,fid)
   assert.equal((await call({op:'profile',id:1})).person.private,true)
   await assert.rejects(g.db('at',{fid:changed}))
  })
  assert.deepEqual(identity(base),seal)
  assert.deepEqual(readdirSync(dir).filter(x=>x.startsWith(basename(base))),[basename(base)])
  t.diagnostic(JSON.stringify({source:seal[0],preview:start,local:bytes(local),id,fid,changed,head,branch}))
 }finally{
  if(dirname(realpathSync(dir))===root&&/^genesis-gallery-[a-zA-Z0-9]{6}$/.test(basename(dir)))
   rmSync(dir,{recursive:true,force:true,maxRetries:4})
 }
})
