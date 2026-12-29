import * as zlib from 'node:zlib'
import {isMarkedAsUntransferable} from 'node:worker_threads'
// Keep the exact V8 graph. A tagged large block is optional, all existing raw
// DEFLATE frames and short chained dictionaries remain readable as before.
const prefix=Buffer.from([0x47,0x52,0x56,0x31,0x28,0xb5,0x2f,0xfd])
// Long saves contain many similar household records. A larger lookup table
// keeps the fast Zstd strategy but can reuse more matches from nearby families.
// Chunking avoids thousands of tiny allocations on multi-MB snapshots.
const stateSettings={chunkSize:524288,params:{
 [zlib.constants.ZSTD_c_compressionLevel]:1,
 [zlib.constants.ZSTD_c_hashLog]:18,
 [zlib.constants.ZSTD_c_windowLog]:20
}}
// A late checkpoint contains many repeated records several MiB apart.
// Most fit in one output chunk at this size. Zstd can still grow it.
const cityParams={
 [zlib.constants.ZSTD_c_compressionLevel]:1,
 [zlib.constants.ZSTD_c_hashLog]:19,
 [zlib.constants.ZSTD_c_windowLog]:23
}
const frameSettings={chunkSize:65536,params:{[zlib.constants.ZSTD_c_compressionLevel]:2}}
export function compressState(raw,large){
 if(large&&zlib.zstdCompressSync){
  const n=raw.byteLength
  const settings=n>=8*1048576?{chunkSize:Math.min(96*1048576,Math.ceil(n/5)),params:cityParams}:
   n>=1048576?stateSettings:frameSettings
  const body=zlib.zstdCompressSync(raw,settings)
  return Buffer.concat([prefix.subarray(0,4),body])
 }
 return zlib.deflateRawSync(raw,{level:1})
}
// Recognise only the two no-dictionary, 32-bit size descriptors we emit.
// A multi-segment frame (0x80) has a window byte before the content size.
export function stateHint(b){
 if(b.length<14||!b.subarray(0,prefix.length).equals(prefix))return 0
 return b[8]===0x80?b.readUInt32LE(10):b[8]===0xa0?b.readUInt32LE(9):0
}
// Only the exact view returned by the decoder owns its spare EOF byte.
// A subarray of the same length, an arbitrary slab or a detached view
// must not acquire the right to transfer its backing allocation.
const spare=new WeakSet()
export function inflateImage(data,options){
 const raw=zlib.zstdDecompressSync(data,options)
 if(raw.byteOffset===0&&raw.length>=65536&&raw.length+1===raw.buffer.byteLength)spare.add(raw)
 return raw
}
export function transferState(b){
 if(!b.byteLength)throw Error('存档块为空或已移交')
 if(b.byteOffset===0&&b.buffer instanceof ArrayBuffer&&!isMarkedAsUntransferable(b.buffer)){
  if(b.byteLength===b.buffer.byteLength)return b
  if(b.byteLength+1===b.buffer.byteLength&&spare.delete(b)){
   new Uint8Array(b.buffer,b.byteLength,1)[0]=0
   return b
  }
 }
 return Uint8Array.from(b)
}
export function expandState(block){
 const b=Buffer.from(block.buffer,block.byteOffset,block.byteLength)
 if(!b.subarray(0,prefix.length).equals(prefix))return zlib.inflateRawSync(b)
 if(!zlib.zstdDecompressSync)throw Error('此大型存档需要支持 Zstandard 的 Node.js')
 // One spare byte avoids allocating a second full-sized chunk just to
 // signal EOF. Treat this as a bounded hint, not a reason to reject a save.
 const bytes=stateHint(b)
 const chunkSize=bytes>=65536&&bytes<=512*1048576&&bytes<=b.length*16?bytes+1:
  b.length>=262144?524288:65536
 const raw=inflateImage(b.subarray(4),{chunkSize})
 // Some Node versions return a short buffer for truncated Zstd input.
 if(bytes&&raw.length!==bytes)throw Error('存档块长度校验失败')
 return raw
}
