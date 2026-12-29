import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import {mkdtempSync,realpathSync,rmSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname,basename} from 'node:path'
import {serialize,deserialize} from 'node:v8'
import {deflateRawSync,zstdCompressSync} from 'node:zlib'
import {compressState} from '../core/archive-codec.mjs'
import {ledgerWriter,frameBytes,readNotes} from '../core/ledger-codec.mjs'
import {readField} from '../core/field-source.mjs'
import {game,world,print} from './river-archive-offline.mjs'

const opts={skip:!zstdCompressSync}
function ledger(){
 const db=new DatabaseSync(':memory:')
 db.exec('create table frames(id integer primary key,w integer,t integer,data blob); create table notes(w,f,seq,t,type,person,tribe,data text)')
 const save=db.prepare('insert into frames values(?,?,?,?)')
 const read=db.prepare('select data from frames where id=?')
 const writer=ledgerWriter(db)
 const rows=new Map()
 const shared=new Uint32Array(4096)
 for(let i=0;i<shared.length;i++)shared[i]=Math.imul(i,1736183401)^(i<<8)
 function add(fid,t=fid,id=2){
  const raw=serialize({id,t,shared,alias:shared})
  const data=fid%2?compressState(raw,true):deflateRawSync(raw)
  rows.set(fid,{raw,data,id})
  db.exec('begin immediate')
  try{
   save.run(fid,id,t,data)
   writer.append(id,fid,t,raw,data)
   db.exec('commit')
  }catch(e){writer.reset();db.exec('rollback');throw e}
 }
 const get=fid=>read.get(fid).data
 const unpack=(fid,id=2)=>frameBytes(db,id,fid,get(fid))
 return {db,writer,add,get,unpack,rows}
}

test('八帧原字节、随机跳转与损坏检查。未满八帧时始终独立可读',opts,()=>{
 const {db,add,get,unpack,rows}=ledger()
 try{
  for(let i=1;i<8;i++){
   add(i)
   assert.ok(rows.get(i).data.equals(get(i)))
  }
  add(8)
  assert.ok(db.prepare('select sum(length(data)) as n from frames').get().n<30000)
  for(const fid of [8,1,6,7,2,3,4,5]){
   const raw=unpack(fid)
   assert.ok(rows.get(fid).raw.equals(raw))
   const restored=deserialize(raw)
   assert.equal(restored.alias,restored.shared)
  }
  assert.throws(()=>unpack(8,71))
  assert.throws(()=>frameBytes(db,2,9,get(8)))
  db.exec('update frames set data=zeroblob(32) where id=1')
  assert.throws(()=>unpack(6),/校验失败/)
 }finally{db.close()}
})

test('不跨存档、跳时、同小时、每 96 时校验点。八帧合并失败时之前七小时不变',opts,()=>{
 const {db,add,get,rows}=ledger()
 try{
  for(let i=1;i<=4;i++)add(i,i,1)
  for(let i=5;i<=9;i++)add(i)
  add(10,9)
  for(let i=11;i<=21;i++)add(i,i+80)
  for(let i=1;i<=21;i++)assert.ok(rows.get(i).data.equals(get(i)))
  db.exec('create trigger interrupt_pack before update on frames when old.id=19 begin select raise(abort,"测试中断");end')
  add(22,102);add(23,103)
  assert.throws(()=>add(24,104),/测试中断/)
  assert.equal(db.prepare('select count(*) as n from frames').get().n,23)
  for(let i=17;i<=23;i++)assert.ok(rows.get(i).data.equals(get(i)))
 }finally{db.close()}
})

test('同一帧内事件正文无损归档，旧记录与需要 SQL 筛选的事件保持直接可读',opts,()=>{
 const {db,writer}=ledger()
 try{
  const types=['rumor','trade','death','era','craft','civic','share','feud','delivery']
  const events=Array.from({length:200},(_,i)=>({seq:i+1,t:35,id:i%13,life:1,type:types[i%types.length],
   msg:'附近山脚有余粮。\n请先查实。'.repeat(6),detail:{kind:'评议',peer:1,design:i,mission:36}}))
  writer.notes(2,89,events,false)
  writer.notes(2,90,events,true)
  const all=db.prepare('select f,seq,data,type from notes where w=2 order by f,seq desc').all()
  assert.deepEqual(readNotes(db,2,all),[89,90].flatMap(fid=>events.map(e=>({...e,fid})).reverse()))
  assert.ok(all.some(r=>r.data[0]==='['))
  for(const {type,data,seq,f} of all)if(f===89||['civic','death','trade','era','craft'].includes(type))
   assert.equal(data,JSON.stringify(events[seq-1]))
  assert.ok(db.prepare("select count(*) n from notes where type='civic' and json_extract(data,'$.detail.mission')=36").get().n>0)
  assert.throws(()=>readNotes(db,5,all),/缺少/)
  const clicked=all.find(r=>r.data[0]==='[')
  assert.throws(()=>readNotes(db,2,[{...clicked,seq:0}]),/序号/)
  db.exec('update note_pages set checksum=checksum+1')
  assert.throws(()=>readNotes(db,2,all),/校验/)
 }finally{db.close()}
})

test('完整存档线程在未封存时关闭。重开、逐时回看、独立试验、个人行迹与平行世界仍可读取',opts,async t=>{
 const root=realpathSync(tmpdir()),dir=mkdtempSync(join(root,'genesis-ledger-'))
 const path=join(dir,'test.sqlite')
 let g=game(path)
 try{
  const expected=[]
  await g.commit(world(244,8),null,'',true)
  const {id}=g,origin=g.fid
  for(let i=0;i<8;i++){
   await g.tick(false)
   assert.ok(g.recordTimings.advance)
   const {fid}=g
   expected.push({fid,mark:print(g.w),visible:await g.db('replay',{fid})})
  }
  await g.worker.terminate()
  g=null
  const db=new DatabaseSync(path)
  let compact
  try{
   const rows=db.prepare('select id,data from frames where w=? order by id').all(id)
   assert.equal(rows.length,9)
   const chunks=rows.slice(1)
   assert.ok(chunks.every(row=>Buffer.from(row.data).subarray(0,4).toString()==='GRP2'))
   compact=chunks.reduce((n,row)=>n+row.data.length,0)
   const notes=Array.from({length:65},(_,i)=>({t:8,seq:i+90001,id:1,life:1,type:'share',msg:'这次见闻应该由人物、成长和学法页同时读到。'.repeat(3)}))
   const writer=ledgerWriter(db)
   writer.notes(id,origin,notes,true)
   // This separate log has no later events pushing this sample out of the
   // global learning panel's 36-row window.
   writer.notes(99,99,notes,true)
  }finally{db.close()}
  const last=expected.at(-1)
  g=game(path)
  g.id=id;g.w=await g.db('load');g.fid=await g.db('latest')
  assert.deepEqual(print(g.w),last.mark)
  assert.deepEqual(print(readField({path,id,fid:last.fid,t:16})),last.mark)
  for(const r of expected){
   assert.deepEqual(await g.db('replay',{fid:r.fid}),r.visible)
   assert.deepEqual(print(await g.db('at',{fid:r.fid})),r.mark)
  }
  assert.equal((await g.db('moment',{person:1,fid:last.fid,life:1})).route.length,9)
  const found=await g.db('locate',{person:1,t:8,seq:90001,life:1})
  assert.equal(found,origin)
  for(const op of ['learning','growth','notes']){
   const rows=await g.db(op,{id:99,person:1})
   assert.ok(rows.some(x=>x.fid===99&&x.type==='share'&&x.msg.includes('见闻')),op)
   assert.ok((await g.db(op,{person:1})).every(x=>Number.isInteger(x.seq)&&x.type),op)
  }
  await g.command({op:'fork',fid:expected[2].fid})
  assert.equal(g.w.parent.fid,expected[2].fid)
  assert.equal(g.w.t,11)
  await g.tick(false)
  assert.equal(g.w.t,12)
  t.diagnostic(JSON.stringify({compact,disk:statSync(path).size}))
 }finally{
  await g?.worker.terminate()
  if(dirname(realpathSync(dir))===root&&/^genesis-ledger-[a-zA-Z0-9]{6}$/.test(basename(dir)))
   rmSync(dir,{recursive:true,force:true,maxRetries:4})
 }
})
