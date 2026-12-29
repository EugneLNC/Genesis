// Encode the original in-game island sprite in a multi-size Windows icon.
import {art,pal} from '../art/icons.js'
import {writeFileSync} from 'node:fs'
import {crc32,deflateSync} from 'node:zlib'
const uint=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(tag,bytes){
 const data=Buffer.concat([Buffer.from(tag),bytes])
 return Buffer.concat([uint(bytes.length),data,uint(crc32(data))])
}
function image(n){
 const rgba=Buffer.alloc((4*n+1)*n)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const base=n/16,k=art.island[Math.floor(y/base)][Math.floor(x/base)]
  if(pal[k])Buffer.from(pal[k].slice(1)+'ff','hex').copy(rgba,(4*n+1)*y+1+4*x)
 }
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([uint(n),uint(n),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',deflateSync(rgba)),chunk('IEND',Buffer.alloc(0))])
}
writeFileSync(new URL('../client/island.png',import.meta.url),image(128))
const sizes=[16,32,48,64,128,256]
const header=Buffer.alloc(6+16*sizes.length)
header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
let offset=header.length
const icons=sizes.map((n,i)=>{
 const body=image(n),p=6+i*16
 header[p]=header[p+1]=n&255
 header.writeUInt16LE(1,p+4);header.writeUInt16LE(32,p+6)
 header.writeUInt32LE(body.length,p+8)
 header.writeUInt32LE(offset,p+12)
 offset+=body.length
 return body
})
writeFileSync(new URL('./island.ico',import.meta.url),Buffer.concat([header,...icons]))
