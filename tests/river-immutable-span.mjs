// Research only. Two independent, earlier GRV1 images share the same run.
// The checkpoint stays byte exact and never needs a resident-level cache.
// Neither the game nor its storage workers import this module.
import {createHash} from 'node:crypto'
import {crc32} from 'node:zlib'
import {stateHint} from '../core/archive-codec.mjs'

const header=128,tag=Buffer.from('LAB2')
const valid=(raw,packed)=>raw>=1048576&&raw<=512*1048576&&packed>=17&&packed<=128*1048576
function requireValid(ok){
 if(!ok)throw Error('双来源样本校验失败')
}
function check(row,a,b){
 requireValid([row.w,row.f,row.t,a.f,b.f,a.t,b.t].every(Number.isSafeInteger)&&
  row.w>0&&a.f>0&&a.f<b.f&&b.f<row.f&&a.t>=0&&a.t+96===b.t&&row.t>b.t&&
  (row.t-a.t)%96===0&&row.t-a.t<12*96)
}
function scan(data,visit){
 let pos=data[8]===0x80?14:13
 for(let i=0;i<65536&&pos+3<=data.length;i++){
  const code=data.readUIntLE(pos,3),type=(code>>>1)&3,size=code>>>3
  const len=3+(type===1?1:size)
  requireValid(type!==3&&size<=131072&&pos+len<=data.length)
  visit(i,pos,len)
  pos+=len
  if(code&1){requireValid(pos===data.length);return}
 }
 requireValid(false)
}
const stamp=(data,pos,len)=>createHash('sha256').update(data.subarray(pos,pos+len)).digest('hex')
export function reference({w,f,t,data,checksum}){
 const n=stateHint(data),size=data.length,blocks=[]
 requireValid(valid(n,size))
 scan(data,(i,pos,len)=>{blocks[i]={pos,len,hash:stamp(data,pos,len)}})
 return {w,f,t,n,checksum,size,key:crc32(data),blocks}
}

export function candidate(row,a,b){
 const {w,f,t,checksum,data}=row,n=stateHint(data)
 check(row,a,b)
 requireValid(w===a.w&&w===b.w&&valid(n,data.length))
 let run=0,best=0,at=0,offsets
 scan(data,(i,pos,len)=>{
  const left=a.blocks[i],right=b.blocks[i]
  if(left?.len!==len||right?.len!==len||left.hash!==right.hash||left.hash!==stamp(data,pos,len)){
   run=0
   return
  }
  run+=len
  if(run>best){
   best=run
   at=pos+len-run
   offsets=[left.pos+len-run,right.pos+len-run]
  }
 })
 if(best<=header+data.length*.15)return null
 const h=Buffer.alloc(header+data.length-best)
 tag.copy(h)
 h.writeDoubleLE(w,8);h.writeDoubleLE(f,16);h.writeDoubleLE(t,24)
 h.writeUInt32LE(n,32);h.writeUInt32LE(checksum,36)
 h.writeUInt32LE(data.length,40);h.writeUInt32LE(crc32(data),44)
 h.writeUInt32LE(at,48);h.writeUInt32LE(best,52)
 for(const [i,r] of [a,b].entries()){
  const p=56+36*i
  h.writeDoubleLE(r.f,p);h.writeDoubleLE(r.t,p+8)
  h.writeUInt32LE(r.n,p+16);h.writeUInt32LE(r.checksum,p+20)
  h.writeUInt32LE(r.size,p+24);h.writeUInt32LE(r.key,p+28)
  h.writeUInt32LE(offsets[i],p+32)
 }
 data.copy(h,header,0,at)
 data.copy(h,header+at,at+best)
 h.writeUInt32LE(crc32(h.subarray(8)),4)
 return {w,f,t,checksum,data:h}
}

export function restorePacked(row,get){
 const {w,f,t,checksum,data:h}=row
 requireValid(h.length>=header&&h.subarray(0,4).equals(tag)&&crc32(h.subarray(8))===h.readUInt32LE(4))
 const n=h.readUInt32LE(32),size=h.readUInt32LE(40),at=h.readUInt32LE(48),len=h.readUInt32LE(52)
 requireValid(h.readDoubleLE(8)===w&&h.readDoubleLE(16)===f&&h.readDoubleLE(24)===t&&
  h.readUInt32LE(36)===checksum&&valid(n,size)&&len&&at+len<=size&&h.length===header+size-len)
 const roots=[56,92].map(p=>({f:h.readDoubleLE(p),t:h.readDoubleLE(p+8),
  n:h.readUInt32LE(p+16),checksum:h.readUInt32LE(p+20),size:h.readUInt32LE(p+24),
  key:h.readUInt32LE(p+28),pos:h.readUInt32LE(p+32)}))
 check(row,...roots)
 for(const r of roots)requireValid(valid(r.n,r.size)&&r.pos+len<=r.size)
 for(const r of roots){
  const a=get(w,r.f)
  if(!a||a.w!==w||a.f!==r.f||a.t!==r.t||a.checksum!==r.checksum||
    a.data.length!==r.size||stateHint(a.data)!==r.n||crc32(a.data)!==r.key)continue
  const packed=Buffer.allocUnsafe(size)
  h.copy(packed,0,header,header+at)
  a.data.copy(packed,at,r.pos,r.pos+len)
  h.copy(packed,at+len,header+at)
  if(crc32(packed)===h.readUInt32LE(44)&&stateHint(packed)===n)return packed
 }
 requireValid(false)
}
