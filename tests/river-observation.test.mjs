import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {add} from '../core/world.mjs'
import {discern} from '../core/divinity.mjs'
import {observe} from '../core/observation.mjs'
import {galleryAnswer,mapAnswer,mapRecord,mapSource} from '../core/gallery-map.mjs'
import {indexGallery} from './river-gallery-index.mjs'

const bytes=x=>JSON.stringify(x)
const selected=1
const secret='只有当时洞察过的人能读'
const plot=32767
async function isolated(run){
 const dir=mkdtempSync(join(tmpdir(),'genesis-observe-'))
 process.env.GENESIS_ENV=join(dir,'offline')
 delete process.env.DEEPSEEK_API_KEY
 const path=join(dir,'world.sqlite')
 let packet,db
 const game=new Game(path,x=>packet=x)
 const call=async c=>{packet=null;await game.command(c);return packet}
 try{
  game.synchronous=true
  await game.init(openWorld({seed:712,offline:true}))
  game.cfg.key=''
  const records={}
  game.riversGuide={offline:true,recordings:records}
  db=new DatabaseSync(path)
  assert.equal(db.prepare("select count(*) as n from sqlite_master where name='gallery_map'").get().n,0)
  game.onRecording=(id,fid,w)=>{
   if(w.offline&&w.river&&w.people.length>=150)records[id]={fid,pending:w.requests.length,civic:{fruit:w.civic.fruit}}
  }
  indexGallery(game,records)
  const w=openWorld({seed:777,play:'league',offline:true,landscape:'ridge',rainMode:'lean'},67)
  const a=w.people[0]
  a.privateNote=secret
  w.tiles[plot]=4
  w.build[plot]={kind:'field',crop:'wheat',growing:{why:secret,by:selected},stock:2}
  while(w.people.length<150)add(w,'human',a.p)
  // Ensure full checkpoints even for this deliberately short test.
  w.fixture='.'.repeat(1024*1024)
  await game.commit(w,null,'',true)
  const id=game.id,hidden=game.fid
  assert.equal(records[id].index,1)
  const visible=structuredClone(w)
  discern(visible,selected)
  await game.commit(visible,null,'')
  const known=game.fid
  const next=structuredClone(visible)
  next.people[0].life++
  next.people[0].privateNote='第二次生命'
  await game.commit(next,null,'')
  const reincarnated=game.fid
  assert.equal(game.fid,records[id].fid)
  game.onRecording=null
  await call({op:'open',id:1})
  await call({op:'open',id})
  assert.ok(game.preview)
  await run({game,call,id,db,records,hidden,known,reincarnated,w,visible,next})
 }finally{
  db?.close()
  await game.worker.terminate()
  rmSync(dir,{recursive:true,force:true,maxRetries:3})
 }
}

test('相同小时跨三帧，人物与地块都遵守本帧的洞察和生命边界',()=>isolated(async({game,call,id,hidden,known,reincarnated})=>{
 const loaded=[]
 const fetch=game.db
 game.db=(op,args)=>{loaded.push(op);return fetch(op,args)}
 for(const fid of [hidden,known,reincarnated,known,hidden]){
  const allowed=fid===known
  const query={id:selected,world:id,fid}
  const {person}=await call({op:'profile',...query})
  assert.equal(person.fid,fid)
  assert.equal(person.life,fid===reincarnated?2:1)
  assert.equal(!!person.private,!allowed)
  assert.equal(bytes(person).includes(secret),allowed)
  const cell=await call({op:'riverPage',page:'地块',p:plot,...query})
  assert.equal(cell.riverPage.fid,fid)
  assert.equal(bytes(cell).includes(secret),allowed)
  const learning=await call({op:'riverPage',page:'学法',p:plot,...query})
  assert.ok(!bytes(learning).includes(secret))
  if(allowed)assert.equal((await call({op:'moment',...query})).moment.life,1)
  else await assert.rejects(call({op:'moment',...query}),/尚未洞察/)
 }
 await assert.rejects(call({op:'profile',id:selected,fid:reincarnated,life:1}),/另一次生命/)
 await assert.rejects(call({op:'moment',id:selected,fid:reincarnated,life:1}),/不属于|尚未洞察/)
 assert.equal((await call({op:'profile',id:selected})).person.private,true)
 await assert.rejects(call({op:'moment',id:selected}),/尚未洞察/)
 await assert.rejects(game.db('moment',{fid:known,person:selected,current:{seed:777,t:0}}),/回放已经更新/)
 assert.equal(game.w,null)
 assert.ok(!loaded.includes('load')&&!loaded.includes('at'))
 await call({op:'open',id:1})
 await assert.rejects(call({op:'profile',world:id,id:selected,fid:known}),/存档已切换/)
 await assert.rejects(call({op:'profile',id:selected,fid:known}),/没有这段历史/)
}))

test('地理索引与原世界一致。其他页面、错世界、错时刻不能误用',()=>isolated(async({db,call,id,w,visible,next,hidden,known,reincarnated,game})=>{
 for(const [state,fid] of [[w,hidden],[visible,known],[next,reincarnated]]){
  const before=bytes(state)
  const entry=mapRecord(state,mapSource(db,id,fid))
  for(const p of [0,plot,65535,state.focus,state.people[0].p,...Object.keys(state.build).slice(0,6).map(Number)]){
   for(const page of ['营造','地块','通行']){
    const q={op:page==='通行'?'traffic':'riverPage',p,fid,page,id:selected,request:93}
    const reply=bytes(observe(state,id,q))
    assert.ok(bytes(mapAnswer(entry,q))===reply)
    assert.ok(bytes(galleryAnswer(db,id,fid,q))===reply)
    assert.ok(bytes(await call(q))===reply)
    assert.equal(galleryAnswer(db,id+1,fid,q),undefined)
    assert.equal(galleryAnswer(db,id,fid,q,{seed:state.seed+1,t:state.t}),undefined)
   }
  }
  for(const page of ['神殿','学法','竞逐']){
   const q={op:'riverPage',page,id:selected,p:plot,world:id,request:24,fid}
   assert.equal(galleryAnswer(db,id,fid,q),undefined)
   assert.throws(()=>mapAnswer(entry,q),/完整历史/)
   assert.ok(bytes(await call(q))===bytes(observe(state,id,q)))
  }
  assert.equal(galleryAnswer(db,id,fid,{op:'profile',id:selected}),undefined)
  assert.ok(bytes(state)===before)
 }
 const q={op:'riverPage',page:'地块',p:plot,request:13}
 const now=await call(q)
 assert.ok(bytes(now)===bytes(observe(next,id,q)))
 assert.equal(now.riverPage.fid,0)
 assert.equal(game.w,null)
 const latest=game.fid
 await call({op:'step'})
 assert.ok(!game.preview&&game.w.offline)
 assert.notEqual(game.fid,latest)
 assert.equal(game.w.t,next.t+1)
 assert.ok((await call({op:'council'})).riverPage)
 await call({op:'open',id})
 assert.ok(!game.preview)
}))

test('预览里点在世人物的行迹，同帧读取且不接管模拟',()=>isolated(async({game,call,records})=>{
 const w=openWorld({map:'valley',seed:723,n:154,offline:true},67)
 await game.commit(w,null,'',true)
 const {id,fid}=game
 records[id]={fid,pending:0,civic:{fruit:w.civic.fruit}}
 await call({op:'open',id})
 assert.equal(game.w,null)
 const {moment}=await call({op:'moment',id:1,life:1})
 assert.equal(moment.fid,fid)
 assert.equal(moment.world,id)
 assert.equal(moment.id,1)
 assert.equal(game.w,null)
}))

test('索引交换或损坏返回原始投影，外部连接改变源帧后不复用旧权限',()=>isolated(async({db,call,id,hidden,known})=>{
 const q={op:'riverPage',fid:hidden,page:'地块',p:plot}
 const original=bytes(await call(q))
 assert.ok(!original.includes(secret))
 db.prepare('update gallery_map set (data,checksum)=(select data,checksum from gallery_map where f=?) where f=?').run(known,hidden)
 assert.equal(galleryAnswer(db,id,hidden,q),undefined)
 assert.equal(bytes(await call(q)),original)
 db.prepare('update gallery_map set data=zeroblob(24) where f=?').run(hidden)
 assert.equal(bytes(await call(q)),original)
 const subject={op:'profile',id:selected,fid:known}
 assert.ok(bytes(await call(subject)).includes(secret))
 db.prepare('update history1 set data=zeroblob(48) where f=?').run(known)
 await assert.rejects(call(subject))
 await assert.rejects(call({...q,fid:known}))
}))
