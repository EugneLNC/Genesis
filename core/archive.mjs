import {crc32,deflateRawSync,inflateRawSync} from 'node:zlib'
import {deserialize,serialize} from 'node:v8'
import {expandAnchor} from './anchor-codec.mjs'

// Keep exact serialized state, including shared references and typed arrays.
// Each compressed block uses the matching region of the last frame as a dictionary.
const span=16384, period=24
const dictionary=(prev,offset)=>prev.subarray(Math.max(0,offset-8192),offset+span+8192)
function delta(buf,prev){
 const parts=[]
 for(let i=0;i<buf.length;i+=span){
  parts.push(deflateRawSync(buf.subarray(i,i+span),{level:1,dictionary:dictionary(prev,i)}))
 }
 return serialize(parts)
}
function expand(data,prev){
 const parts=deserialize(data)
 return Buffer.concat(parts.map((part,i)=>inflateRawSync(part,{dictionary:dictionary(prev,i*span),maxOutputLength:span})))
}

export function archive(db){
 db.exec(`CREATE TABLE IF NOT EXISTS history1(
   f INTEGER PRIMARY KEY,w INTEGER,base INTEGER,checksum INTEGER,data BLOB);
   CREATE INDEX IF NOT EXISTS history_range ON history1(w,f);`)
 const insert=db.prepare('insert into main.history1 values(?,?,?,?,?)')
 let last
 return {
  ...archiveReader(db),
  // The caller publishes the cache only after COMMIT succeeds.
  write(id,fid,buf,full){
   const prev=last?.id===id&&last.depth<period-1?last:null
   const encoded=prev&&buf.length<1024*1024?delta(buf,prev.buf):null
   const patch=encoded&&encoded.length<full.length
   const base=patch?prev.base:fid
   insert.run(fid,id,base,crc32(buf),patch?encoded:full)
   return ()=>{last=buf.length<1024*1024?{id,base,buf,depth:patch?prev.depth+1:0}:null}
  }
 }
}

// Comparison workers must not initialize tables, prepare writes or use the
// writer's delta cache. Both connections verify the exact same CRC chain.
export function archiveReader(db){
 const get=db.prepare('select base from history1 where w=? and f=?')
 const source=db.prepare('select checksum,data from history1 where w=? and f=? and base=f')
 const range=db.prepare('select * from history1 where w=? and f between ? and ? order by f')
 return {
  exists:(id,fid)=>!!get.get(id,fid),
  read(id,fid,raw=false){
   const head=get.get(id,fid)
   if(!head)throw Error('旧历史只保留了地图和动作，请选择完整快照。')
   try{
    let buf,end
    for(const row of range.iterate(id,head.base,fid)){
     if(row.base!==head.base)throw Error()
     buf=row.f===head.base?expandAnchor(row,source):expand(row.data,buf)
     if(crc32(buf)!==row.checksum)throw Error()
     end=row.f
    }
    if(end!==fid)throw Error()
    return raw?buf:deserialize(buf)
   }catch{throw Error('历史状态校验失败，请选择其他时刻或完整快照。')}
  }
 }
}
