import {N,xy,X,Y,hash,land,item,tile,season,valid,dist} from '../core/web/land.js'
const S=16
function box(c,color,x,y,w=1,h=1){c.fillStyle=color;c.fillRect(x|0,y|0,w,h)}
function oval(c,color,x,y,r,h){
 for(let i=-h;i<=h;i++){let dx=Math.round(Math.sqrt(1-(i/(h+.25))**2)*r);box(c,color,x-dx,y+i,dx*2+1)}
}
function sprite(c,pattern,colors,x,y,scale=1){
 pattern.forEach((row,i)=>{for(let j=0;j<row.length;j++)if(colors[row[j]])box(c,colors[row[j]],x+j*scale,y+i*scale,scale,scale)})
}
const palm=[
'......11111.....','....11233321....','...1233443321...','...13443433311..','.11234333323321.','1233332323233321','1334323322223321','1233332322333221','.12332221223221.','..111121221211..','......15511.....','......1561......','......1551......','.....155561.....']
const fir=['.......1.......','......131......','......1431.....','.....14331.....','....1433331....','...133332231...','..13332212221..','....1233321....','...143333321...','..13333322221..','.132221222221..','...11333221....','..1333322221...','.133322222221..','13222121222221.','.111151551111..','.....1551......','.....1551......']
const human=['...hhhh....','..hHHHHhh..','.hHhhHHHh..','.hhhsssshh.','.hsssessh..','..sesess...','...ssss....','..occcco...','.soclccos..','.sooccoss..','..obbbbo...','..oo..oo...']
const deer=['.d.d...d.d.','.ddd...ddd.','...dbbbd...','...bbbbb...','...obobo...','...bwwbb.b.','...bboobbbd','..bbbbbwbw.','..bdbbbbbd.','..d.d..d.d.']
const wolf=['.o.....o...','.ho...oh...','.hbbbbbh...','.bobbobb..h','.bbwwbbbbhh','..bboobbbh.','..hhbbbbbh.','..o.o..o.o.']
const sprout=['.....gggg....','...gGGgg.....','....gg.......','...ooooo.....','..occccCo....','.occccccCo...','.occcccccCo..','.occCooooo...','.occcccCo....','..occccco....','...ooooo.....']
const hut=['......oo......','.....oyyo.....','....oyiiyo....','...oyiiyiyo...','..oyiyiyiyyo..','.oyiyyiyyyiyo.','oyyybyyybyyyyo','obbbobbbobbbbo','.owwwwwwwwww o.'.replace(' ',''),'.owwowwbbwwwo.','.owwowwbowwwo.','.owwwwwbowwwo.','.obbbbbbbbbbo.']
const pumpkin=['..g.g..','...g...','.ooo...','oyyyo..','oywwyo.','.oyyo..','..oo...']
const jewel=['...oo...','..oll oo.'.replace(' ',''),'.ollmmmo','olmmmmoo','ommmdddo','.oooooo.']
const building={o:'#553f39',b:'#9a5a34',y:'#ebb04c',i:'#ffe497',w:'#f7db9a'}
const fruit={o:'#93592b',y:'#ffb52e',w:'#fff5af',g:'#31682d'}
const stone={o:'#48505c',l:'#d3dace',m:'#99a4a8',d:'#697884'}
const palettes=[
 ['#234d3e','#256943','#4b9844','#93c950'],['#224a3c','#297346','#52aa49','#b1d34d'],['#214746','#24604d','#368255','#6fb253'],['#264b39','#497c3b','#88b93a','#c2db60']]
function tree(c,x,y,r,s){
 let pine=r<.42,colors=palettes[Math.floor(r*4)%4]
 if(s==='秋'&&r>.45)colors=['#633e2a','#a45325','#dc7f29','#ffbd49']
 if(s==='冬')colors=['#294558','#386464','#559080','#effbfa']
 oval(c,'#193d3744',x+2,y,8,2)
 sprite(c,pine?fir:palm,{1:colors[0],2:colors[1],3:colors[2],4:colors[3],5:'#754228',6:'#ba7940'},x-7,y-(pine?17:13))
}
function mountain(c,x,y,r){
 let height=13+Math.floor(r*11)
 oval(c,'#4c563a66',x,y,12,3)
 for(let i=0;i<height;i++){
  let w=Math.floor(i*.69),left=x-w,right=x+w
  let snowy=i<height*.36
  box(c,'#53545d',left-1,y-height+i,2*w+3)
  box(c,snowy?'#fafff0':'#aca698',left,y-height+i,w+1)
  box(c,snowy?'#c4d0d0':'#777782',x+1,y-height+i,w)
  if(i>height*.22&&i%4<3)box(c,snowy?'#f1fcff':'#d5cfb8',left+1,y-height+i,2)
  if(i>height*.45)box(c,'#565968',x+Math.floor(w*.4),y-height+i,Math.floor(w*.38))
 }
}
const shirts=['#fa6457','#55c7db','#f6ae42','#ca89e6','#f2e3bd','#5a91db']
function person(c,a,x,y,t){
 oval(c,'#1d353451',x,y,5,1)
 let stride=a.from!==a.p&&t%600<300
 let colors={o:'#302c35',s:'#ffcf95',e:'#332634',h:['#563531','#453239','#773b2d','#9e572e'][a.id%4],H:'#b56337',b:'#9f6940',d:'#51382d',w:'#fff1d8',c:shirts[a.id%6],l:'#fff3cd',g:'#28683f',G:'#9bd341',C:'#fbb33c'}
 if(a.kind==='sprout')colors.c='#ffda45'
 if(a.kind==='wolf')colors.b='#878b96'
 let pic=a.kind==='human'?human:a.kind==='sprout'?sprout:a.kind==='wolf'?wolf:deer
 c.save();c.translate(x,y-(stride?1:0))
 if(a.costume){
  const {shirt,hat}=a.costume
  colors.c=shirt;colors.s='#d99761';colors.b='#f5d395';colors.h='#38273a';colors.H='#583736'
  const band={gold:'#e1a42f',white:'#fff4ce',red:'#c47344',blue:'#65b6c1',sand:'#dcc180'}[hat]
  sprite(c,pic,colors,-5,-pic.length)
  box(c,band,-4,-12,8,2);box(c,band,-5,-11,10)
  box(c,'#ffe6a2',-3,-12,6)
  if(hat==='gold'){
   box(c,'#234563',-4,-10,8);box(c,'#ffee81',0,-14,1,5)
   box(c,band,-5,-10,2,5);box(c,band,4,-10,2,5)
  }
  if(a.bag){box(c,'#905635',-7,-6,4,5);box(c,'#f2c47c',-7,-5,3,3);box(c,'#7e4c2a',-6,-7,2)}
  if(stride)box(c,'#513636',1,0,2)
  c.restore();return
 }
 if(a.age<50)c.scale(.8,.8)
 sprite(c,pic,colors,-5,-pic.length)
 if(a.bag>0)sprite(c,pumpkin,fruit,-9,-8)
 else if(a.act==='采木'||a.act==='建造'){
  box(c,'#704627',6,-9,1,7);box(c,'#f7e1bc',5,-10,4,3)
 }
 c.restore()
}
const water=['#2685bc','#34aaca','#5ccfce']
function ground(c,w,p,x,y,t,s){
 let k=tile(w,p),r=hash(w.seed,p),q=hash(w.seed+103,p)
 let grass=s==='冬'?['#d3eae8','#d9f0ed','#c9e4e6']:s==='秋'?['#c8bd60','#cbc55c','#c0b65e']:s==='夏'?['#7cbc52','#81bf55','#78b74e']:['#90ca61','#94cd64','#8cc65e']
 let col=k<3?water[k]:k===3?'#f1d88a':k===5?(s==='冬'?'#adcacc':'#69ae57'):k===6?'#a0b568':k===7?'#93988b':grass[(r*3)|0]
 box(c,col,x,y,S,S)
 if(k<3){
  for(let j=0;j<3;j++){
   let u=Math.floor(hash(p,j)*12),v=Math.floor(hash(p,j+5)*15)
   box(c,j?'#c1f3f442':'#146fa33d',x+u,y+v,2+Math.floor(q*4))
  }
  for(const [dx,dy,dp]of [[0,-1,-256],[0,1,256],[1,0,1],[-1,0,-1]]){
   if(tile(w,p+dp)<3)continue
   for(let j=0;j<16;j++){
    let size=2+Math.floor(hash(p,j>>2)*3)
    for(let m=0;m<=size;m++){
     let a=dx===1?15-m:dx===-1?m:j,b=dy===1?15-m:dy===-1?m:j
     box(c,m===size?'#d4f8db':m===0?'#c2985f':'#76dcd2',x+a,y+b)
    }
   }
  }
 }else{
  for(let j=0;j<7;j++){
   let u=hash(p,22+j)*14|0,v=hash(p,14+j)*15|0
   box(c,j%2?'#fff6b030':'#2852371c',x+u,y+v,1+(j%3))
  }
  if(k===4||k===5){
   for(let j=0;j<(r<.65?1:3);j++){
    let u=x+2+(hash(p,j+1)*11|0),v=y+4+(hash(p,j+8)*11|0)
    box(c,'#407e456e',u,v,2);box(c,'#407e456e',u-1,v-1);box(c,'#e3ed818c',u+1,v-2)
    if(q>.92){box(c,r<.34?'#ff9070':r>.7?'#fff5c9':'#ffdd50',u-1,v-3,2,2)}
   }
  }
 }
}


export {ground,person,mountain,tree,sprite,hut,pumpkin,jewel,stone,fruit,building}
