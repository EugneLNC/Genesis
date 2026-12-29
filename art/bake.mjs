// Pack Genesis pixel art into fixed-size RGBA cells. No browser at runtime.
import {writeFileSync} from 'node:fs'
import {ground,person,mountain,tree,sprite,hut,pumpkin,jewel,stone,fruit,building} from './art.js'
import {art,pal} from './icons.js'
const bytes=Buffer.alloc(512*512*4)
let index=0,x=0,y=0
const c={
 save(){},restore(){x=y=0},translate(u,v){x=u;y=v},
 fillRect(i,j,w,h){
  const [r,g,b,a=255]=Buffer.from(this.fillStyle.slice(1),'hex')
  for(let v=j+y;v<j+y+h;v++)for(let u=i+x;u<i+x+w;u++){
   if(u<0||u>=32||v<0||v>=32)continue
   const p=((index>>4)*32*512+(index%16)*32+u+v*512)*4
   const m=bytes[p+3]*(1-a/255),alpha=a+m
   ;[r,g,b].forEach((z,t)=>bytes[p+t]=(z*a+bytes[p+t]*m)/alpha)
   bytes[p+3]=alpha
  }
 }
}
for(const [name,rows] of Object.entries(art)){
 sprite(c,rows,name==='gear'?{...pal,l:'#bbd7dc'}:pal,0,0)
 index++
}
for(let i=0;i<9;i++){
 index=16+i
 person(c,{kind:['human','sprout','wolf','deer'][Math.max(0,i-5)],age:90,id:i,p:1,from:1},16,23,0)
}
index=25;sprite(c,hut,building,9,10);sprite(c,pumpkin,fruit,9,17)
index++;sprite(c,hut,{...building,y:'#d96634',i:'#f99b53'},9,10)
index++;sprite(c,jewel,stone,12,18)
index++;sprite(c,pumpkin,fruit,13,16)
index++;sprite(c,['...w...','..wrw..','.rwywr.','rywwyyr','ryyyyyr','bbrrbbb'],{w:'#ffea99',y:'#ffb52e',r:'#f45429',b:'#724535'},13,16)
index++;sprite(c,['......oo...','...ooocbo..','..occlcbo..','.obllclbbo.','oblccbbdboo','odbbdddddbo','.ooooooooo.'],{o:'#432e48',d:'#573f66',b:'#87547e',c:'#da7990',l:'#ffc189'},11,16)
index++;sprite(c,['b......b','b......b','bbbbbbbb','ooooooo.'],{b:'#ad7643',o:'#654032'},12,19)
for(let i=0;i<4;i++){index=32+i;mountain(c,16,23,.5+i*.15)}
for(const [si,s] of ['春','夏','秋','冬'].entries()){
 for(let i=0;i<4;i++){index=36+si*4+i;tree(c,16,22,.1+i*.25,s)}
 for(let k=0;k<8;k++)for(let i=0;i<6;i++){
  const p=15200+457*i,tiles={[p]:k}
  for(const d of [1,-1,256,-256])tiles[p+d]=k
  index=64+si*48+k*6+i;ground(c,{tiles,seed:753},p,0,0,0,s)
 }
}
// Small livestock, crops and timber fences, each aligned to a 16px map tile.
const farmPal={o:'#4a342b',d:'#775033',b:'#a45e32',t:'#d5944f',s:'#f4bf69',g:'#427141',l:'#9ebd3c',L:'#e9ea68',y:'#e79122',Y:'#ffcd43',w:'#fff1b6',c:'#c8beaa',W:'#fff8df',r:'#ce4f24',k:'#282039',m:'#dfb691'}
index=11
sprite(c,['.........YY...','......y.YY....','....y.YYY..yy.','....YYYy.YYY..','....Yy.YYY....','.gg..YYY...gg.','..lgg.y.glll..','....lg.ggg....','.....gg.......','...owwwwo.....','..osstttbo....','..otsttbbo....','...obbbbo.....','....oooo......'],farmPal,1,1)
index=12
sprite(c,['.........oo.......','........orro......','.......oyyrro.....','......oyyyrbro....','.....oyyyrrbbr o...'.replace(' ',''),'....oyrrrrobbbro..','...orrrrrodtbtbro.','..orrrrrodtwwttbbo','.obbbbboodtwwttboo','..odtbbbodttttttbo','..otttbbooooooobbo','..odtbbbodkkkkobbo','..otttbbodkkkkobbo','..obbbbbooooooobbo','...o..o..ostso.o..','........osttso....','.......ottstso....'],farmPal,7,7)
index=13
sprite(c,['..oooooo....','.owYwYwYo...','oYwYoYwYYo..','oyYYoyYYyo..','oyYyoyYyyo..','obbbobbbbo..','.oooooooo...'],farmPal,2,5)
index=14
sprite(c,['ooo.............','oso.............','otoooooooooooooo','odtsssssssssssss','otdddddddddddddd','otoooooooooooooo','odo.............','ooo.............'],farmPal,0,4)
index=15
for(let i=0;i<16;i++)sprite(c,['odto'],farmPal,6,i)
sprite(c,['oooo','osso','otto','oddo','oooo'],farmPal,6,4)
index=52
sprite(c,['....ooo.ooo....','...oWWWoWWWo...','..oWWWWWWWWoo..','.oWWWWWWWWoddo.','oWWWWWWWWoddddo','ocWWWWWWcoWkddo','.ocWWWWccoddddo','.ooccccco.ommo.','..oooooo...oo..','..od..od.......','..oo..oo.......'],farmPal,8,11)
index=53
sprite(c,['.......r.r..','......orro..','..o...oWWo..','.oWo.oWkWoY.','.oWWoWWWWoy.','..oWWcWWWo..','..occcWco...','...ooooo....','....y.y.....','...yy.yy....'],farmPal,10,11)
index=54
sprite(c,['..oo.oo...', '.oWWoWWo..','oWWWWWWoo.','oWWWWWoddo','occWccokdo','.oooooomo.','..o..o....'],farmPal,11,13)
index=55
sprite(c,['...ooo..','..oYYo..','ooYYkoY.','oYYYYo..','.oooo...','..y.y...'],farmPal,12,15)
for(let i=0;i<8;i++){
 index=56+i
 const stage=i%4
 for(let y=0;y<16;y++){
  c.fillStyle=['#80472e','#9c5930','#bd7440','#dc9350','#b6683d','#82432a','#b7743e','#935334'][y%8]
  c.fillRect(0,y,16,1)
 }
 for(let j=0;j<16;j++){
  c.fillStyle=j%2?'#93492c':'#d99455'
  c.fillRect((j*5+i)%16,(j*7+1)%16,2,1)
 }
 if(stage)for(let j of [7,14])for(let x=0;x<15;x+=5){
  let pic=stage===1?['l..l','glg.','.g..']:i<4?
    (stage===2?['.lL..','.Ll..','.ll..','lgl.l','.lgl.','..g..']:['..w..','.wYY.','.YYy.','.yY..','Yly.Y','.glY.','..g..']):
    (stage===2?['.l..','lLl.','gg.l','..g.']:['..l..','.LLl.','lglLl','goYlg','lggg.','..g..'])
  sprite(c,pic,farmPal,x,j-pic.length)
 }
}
writeFileSync(new URL('../client/valley.rgba',import.meta.url),bytes)
