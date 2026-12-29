// Background checkpoints only. The newest checkpoint is always complete in
// both places. At most two older images can refer directly to one complete
// image. Never depend on another difference or reconstruct from simulation.
import {createHash} from 'node:crypto'
import {crc32} from 'node:zlib'
import {expandState,stateHint,inflateImage} from './archive-codec.mjs'

const tag=Buffer.from('GRA1'),full=Buffer.from('GRV1'),packedTag=Buffer.from('GRA2')
const page=65536,chunk=2*1048576,header=52,packedHeader=76
const valid=n=>n>=1048576&&n<=256*1048576
const eligible=(n,size)=>n>=1048576&&n<=512*1048576&&size>=17&&size<=128*1048576
const bytes=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)
const fingerprint=b=>createHash('sha256').update(b).digest('base64')
const fail=()=>{throw Error('档案参照与目标时刻不符')}

// Inspect only the Zstd block boundaries of a freshly produced GRV1 image.
// A change near the start can move every later block by a few bytes. Use
// the block ordinal rather than the absolute offset. Any unknown layout
// simply leaves a full checkpoint. The decoder never needs this scanner.
function blocks(data,visit){
 let pos=data[8]===0x80?14:13
 for(let i=0;i<65536&&pos+3<=data.length;i++){
  const code=data.readUIntLE(pos,3),type=code>>>1&3
  const size=code>>>3,len=3+(type===1?1:size)
  if(type===3||size>131072||pos+len>data.length)return false
  visit(i,pos,len)
  pos+=len
  if(code&1)return pos===data.length
 }
 return false
}

function difference(ref,fid,data,n,checksum){
 // Retain one contiguous region. No raw image or second compression pass.
 let start=0,dest=0,match=0,run=0
 const ok=blocks(data,(i,pos,len)=>{
  const prev=ref.hashes[i]
  if(prev?.len!==len||prev.hash!==fingerprint(data.subarray(pos,pos+len))){run=0;return}
  run+=len
  if(run>match){
   start=prev.pos+len-run
   dest=pos+len-run
   match=run
  }
 })
 if(!ok||match<=data.length*.15+packedHeader)return
 const h=Buffer.allocUnsafe(packedHeader+data.length-match)
 packedTag.copy(h)
 h.writeDoubleLE(ref.id,8);h.writeDoubleLE(fid,16);h.writeDoubleLE(ref.fid,24)
 h.writeUInt32LE(ref.size,32);h.writeUInt32LE(ref.checksum,36)
 h.writeUInt32LE(n,40);h.writeUInt32LE(checksum,44)
 h.writeUInt32LE(ref.packed,48);h.writeUInt32LE(ref.crc,52)
 h.writeUInt32LE(data.length,56);h.writeUInt32LE(crc32(data),60)
 h.writeUInt32LE(start,64);h.writeUInt32LE(dest,68);h.writeUInt32LE(match,72)
 data.copy(h,packedHeader,0,dest)
 data.copy(h,packedHeader+dest,dest+match)
 h.writeUInt32LE(crc32(h.subarray(8)),4)
 return {id:ref.id,fid,checksum,original:data.length,base:ref.fid,baseSum:ref.checksum,baseBytes:ref.packed,data:h}
}

export function anchorSeries(){
 let ref,prior,last
 return (id,fid,t,raw,packed,checksum)=>{
  if(!last||last.id!==id||last.t+96!==t||last.fid>=fid){prior=null;ref=null}
  const ready=prior
  last={id,fid,t};prior=null
  const data=bytes(packed),n=raw.length
  if(!eligible(n,data.length)||stateHint(data)!==n){ref=null;return ready}
  // No view into the posted ArrayBuffer survives its transfer to storage.
  if(!ref||ref.uses>=2){
   const hashes=[]
   const ok=blocks(data,(i,pos,len)=>{hashes[i]={pos,len,hash:fingerprint(data.subarray(pos,pos+len))}})
   ref=ok?{id,fid,hashes,checksum,size:n,packed:data.length,crc:crc32(data),uses:0}:null
  }else{
   ref.uses++
   prior=difference(ref,fid,data,n,checksum)
  }
  return ready
 }
}

function plain(data,n,capacity=n){
 if(!bytes(data).subarray(0,4).equals(full))fail()
 // A legacy GRA1 tail can contain just one changed byte.
 const raw=inflateImage(data.subarray(4),{chunkSize:Math.max(64,capacity+1),maxOutputLength:n})
 if(raw.length!==n)fail()
 return raw
}

function expandPacked(row,base,data){
 if(data.length<packedHeader||crc32(data.subarray(8))!==data.readUInt32LE(4))fail()
 const from=data.readDoubleLE(24),old=data.readUInt32LE(32),n=data.readUInt32LE(40)
 const before=data.readUInt32LE(48),after=data.readUInt32LE(56)
 const start=data.readUInt32LE(64),dest=data.readUInt32LE(68),match=data.readUInt32LE(72)
 if(data.readDoubleLE(8)!==row.w||data.readDoubleLE(16)!==row.f||data.readUInt32LE(44)!==row.checksum||
  !Number.isSafeInteger(from)||from<=0||from>=row.f||!eligible(old,before)||!eligible(n,after)||
  !match||start+match>before||dest+match>after||data.length!==packedHeader+after-match)fail()
 const src=base.get(row.w,from)
 if(!src||src.checksum!==data.readUInt32LE(36)||src.data.length!==before)fail()
 // Validate the exact source image without inflating the earlier world.
 const reference=bytes(src.data)
 if(stateHint(reference)!==old||crc32(reference)!==data.readUInt32LE(52))fail()
 const packed=Buffer.allocUnsafe(after)
 data.copy(packed,0,packedHeader,packedHeader+dest)
 reference.copy(packed,dest,start,start+match)
 data.copy(packed,dest+match,packedHeader+dest)
 if(stateHint(packed)!==n||crc32(packed)!==data.readUInt32LE(60))fail()
 // archiveReader verifies the final uncompressed bytes against row.checksum.
 return plain(packed,n)
}

export function expandAnchor(row,base){
 const data=bytes(row.data)
 if(data.subarray(0,4).equals(packedTag))return expandPacked(row,base,data)
 if(!data.subarray(0,4).equals(tag))return expandState(data)
 if(data.length<header||crc32(data.subarray(8))!==data.readUInt32LE(4))fail()
 const from=data.readDoubleLE(24),n=data.readUInt32LE(40),old=data.readUInt32LE(32)
 if(data.readDoubleLE(8)!==row.w||data.readDoubleLE(16)!==row.f||data.readUInt32LE(44)!==row.checksum||
  !Number.isSafeInteger(from)||from<=0||from>=row.f||!valid(old)||!valid(n))fail()
 const src=base.get(row.w,from)
 if(!src||src.checksum!==data.readUInt32LE(36))fail()
 const reference=plain(src.data,old,Math.max(old,n))
 if(crc32(reference)!==src.checksum)fail()
 // Use the decoder's allocation as the output. If a runtime trims its
 // buffer we can still grow a shorter reference explicitly.
 let raw
 if(reference.length===n)raw=reference
 else if(reference.buffer.byteLength-reference.byteOffset>=n)raw=Buffer.from(reference.buffer,reference.byteOffset,n)
 else{raw=Buffer.alloc(n);reference.copy(raw)}
 const pages=Math.ceil(n/page)
 let p=header+pages,remaining=data.readUInt32LE(48),block,used=0
 if(remaining>n||p>data.length)fail()
 for(let i=0;i<pages;i++){
  const len=Math.min(page,n-i*page)
  if(data[header+i]===1){
   if(i*page+len>old)fail()
   continue
  }
  if(data[header+i]!==0)fail()
  if(!block||used===block.length){
   if(!remaining||p+4>data.length)fail()
   const bytes=data.readUInt32LE(p);p+=4
   if(p+bytes>data.length)fail()
   block=plain(data.subarray(p,p+bytes),Math.min(remaining,chunk))
   remaining-=block.length;p+=bytes;used=0
  }
  if(used+len>block.length)fail()
  block.copy(raw,i*page,used,used+len);used+=len
 }
 if(p!==data.length||remaining||used!==(block?.length??0))fail()
 // archiveReader also verifies every reconstructed block's full CRC.
 return raw
}

// Called only inside the transaction which installs a newer full checkpoint.
// A different connection touching the file, a different seal or any change
// to either checkpoint makes compaction ineligible for this stream.
export function anchorInstaller(db){
 const version=db.prepare('pragma data_version')
 const epoch=()=>version.get().data_version
 const replace=db.prepare(`update main.history1 set data=? where w=? and f=? and base=f
  and checksum=? and length(data)=? and substr(data,1,4)=x'47525631'
  and exists(select 1 from main.history1 a where a.w=history1.w and a.f=? and a.base=a.f
   and a.checksum=? and length(a.data)=? and substr(a.data,1,4)=x'47525631')
  and exists(select 1 from main.sealed_head s where s.w=history1.w and s.f=?)`)
 function install(stream,newest,prior){
  if(!prior||stream.epoch!==epoch()||prior.id!==stream.id||prior.fid!==stream.base||
   prior.base>=prior.fid||prior.fid>=newest||prior.data.length>=prior.original||!db.isTransaction)return 0
  const edit=replace.run(prior.data,stream.id,prior.fid,prior.checksum,prior.original,
   prior.base,prior.baseSum,prior.baseBytes,newest)
  return edit.changes?prior.original-prior.data.length:0
 }
 return {epoch,install}
}
