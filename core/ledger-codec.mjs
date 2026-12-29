// Keep the original V8 bytes, frame ids and event ordering. Every ordinary
// hour is committed on its own. Only eight consecutive hours written by the
// same running session may be folded together, in the eighth transaction.
import {serialize,deserialize} from 'node:v8'
import * as z from 'node:zlib'
import {expandState} from './archive-codec.mjs'

const tag=Buffer.from('GRP2'),header=13,count=8,limit=12*1048576
const options={chunkSize:262144,params:{
 [z.constants.ZSTD_c_compressionLevel]:2,
 [z.constants.ZSTD_c_windowLog]:23,
 [z.constants.ZSTD_c_hashLog]:18
}}
const fullText=new Set(['death','trade','craft','era','civic'])
const bytes=b=>Buffer.from(b.buffer,b.byteOffset,b.byteLength)
const stamp=db=>db.prepare('select data_version as epoch,total_changes() as writes from pragma_data_version').get()
const invalid=()=>{throw Error('历史画面校验失败，请选择其他时刻')}
const cache=new WeakMap()

export function frameBytes(db,id,fid,data){
 const b=bytes(data)
 if(!b.subarray(0,4).equals(tag))return expandState(b)
 if(b.length<header)invalid()
 const slot=b[4],first=fid-slot
 if(slot>=count||first<=0||slot&&b.length!==header)invalid()
 const key=b.readUInt32LE(5),{epoch,writes}=stamp(db)
 const last=cache.get(db)
 let group
 if(last?.id===id&&last.first===first&&last.key===key&&last.epoch===epoch&&last.writes===writes)
  group=last.group.deref()
 if(!group){
  const stored=slot?db.prepare('select data from frames where w=? and id=?').get(id,first)?.data:b
  if(!stored||stored.length<=header)invalid()
  const head=bytes(stored),body=head.subarray(header)
  if(!head.subarray(0,4).equals(tag)||head[4]!==0||head.readUInt32LE(5)!==key||z.crc32(body)!==key)invalid()
  group=deserialize(z.zstdDecompressSync(body,{chunkSize:262144,maxOutputLength:limit+4096}))
  if(group.id!==id||group.first!==first||group.rows?.length!==count||z.crc32(group.rows[0])!==head.readUInt32LE(9))invalid()
  cache.set(db,{id,first,key,epoch,writes,group:new WeakRef(group)})
 }
 const raw=group.rows[slot]
 if(z.crc32(raw)!==b.readUInt32LE(9))invalid()
 return raw
}

export function ledgerWriter(db){
 const put=db.prepare('insert into main.notes values(?,?,?,?,?,?,?,?)')
 const update=db.prepare('update main.frames set data=? where w=? and id=? and t=? and data=?')
 let rows=[],size=0
 function reset(){rows=[];size=0}
 function append(id,fid,t,raw,data){
  const previous=rows.at(-1)
  if(!raw||!z.zstdCompressSync||raw.byteLength>limit/count||t%96===0){reset();return}
  if(previous&&(previous.id!==id||previous.fid+1!==fid||previous.t+1!==t))reset()
  // The simulation can transfer the public input to another worker. Keep
  // only the bounded group and never a reference to the simulation itself.
  rows.push({id,fid,t,raw:Buffer.from(raw),data})
  size+=data.length
  if(rows.length!==count)return
  const chunk=rows,original=size
  reset()
  if(original<32768)return
  const group={id,first:chunk[0].fid,rows:chunk.map(r=>r.raw)}
  const body=z.zstdCompressSync(serialize(group),options)
  if(body.length+header*count>=original*.85)return
  const key=z.crc32(body)
  for(const [slot,r] of chunk.entries()){
   const h=Buffer.alloc(header)
   tag.copy(h);h[4]=slot
   h.writeUInt32LE(key,5);h.writeUInt32LE(z.crc32(r.raw),9)
   // A stale or damaged row must never be silently replaced. The caller
   // rolls back the whole transaction, leaving all earlier hours intact.
   if(update.run(slot?h:Buffer.concat([h,body]),id,r.fid,r.t,r.data).changes!==1)invalid()
  }
 }

 function notes(id,fid,events,compact){
  // JSON columns used for SQL predicates remain untouched. Other entries
  // retain their searchable row, with a JSON array denoting a packet slot.
  const texts=events.map(e=>JSON.stringify(e))
  if(compact&&z.zstdCompressSync&&events.length>=48){
   const lines=[id+'/'+fid]
   let total=0
   for(const [i,e] of events.entries())if(!fullText.has(e.type)){
    lines.push(texts[i]);total+=Buffer.byteLength(texts[i])+1
   }
   if(lines.length>=33&&total>=4096&&total<limit){
    const raw=Buffer.from(lines.join('\n')),body=z.zstdCompressSync(raw)
    if(body.length+lines.length*8<total*.85){
     db.exec('create table if not exists main.note_pages(f integer primary key,w integer,checksum integer,data blob)')
     db.prepare('insert into main.note_pages values(?,?,?,?)').run(fid,id,z.crc32(raw),body)
     let slot=0
     for(const [i,e] of events.entries())if(!fullText.has(e.type))texts[i]='['+(++slot)+']'
    }
   }
  }
  for(const [i,e] of events.entries())put.run(id,fid,e.seq,e.t,e.type,e.id,e.tribe||0,texts[i])
 }
 return {append,notes,reset}
}

export function readNotes(db,id,rows){
 let frame,lines
 return rows.map(row=>{
  let text=row.data
  if(text[0]==='['){
   if(frame!==row.f){
    const page=db.prepare('select data,checksum from note_pages where w=? and f=?').get(id,row.f)
    if(!page)throw Error('缺少这一小时的事件记录')
    const raw=z.zstdDecompressSync(page.data,{maxOutputLength:limit+128})
    lines=raw.toString().split('\n')
    frame=row.f
    if(z.crc32(raw)!==page.checksum||lines[0]!==id+'/'+frame)throw Error('历史事件校验失败')
   }
   const slot=Number(text.slice(1,-1))
   if(!Number.isInteger(slot)||slot<1||slot>=lines.length||text!=='['+slot+']')throw Error('历史事件索引失效')
   text=lines[slot]
  }
  const e=JSON.parse(text)
  if(row.seq!=null&&row.seq!==e.seq)throw Error('历史事件序号不符')
  return {...e,fid:row.f}
 })
}
