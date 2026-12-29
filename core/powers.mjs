import {MAX_LIVE,requireSpace} from './capacity.mjs'
import {hash,valid,X,Y,xy,craterMask,names} from './web/land.js'
import {markings} from './fauna.mjs'
import {distance} from './weather.mjs'
import {add,walk,death} from './world.mjs'
import {impact} from './lab.mjs'
import {log} from './rules.mjs'
import {tidyYards} from './farm.mjs'
import {damageRoad} from './works.mjs'
import {sustain,chargeSpecies,chargePower} from './wishes.mjs'
import {castOmen} from './omens.mjs'

function number(n,min,max,label){
 if(!Number.isInteger(n)||n<min||n>max)throw Error(label+' 请填 '+min+'～'+max+' 的整数')
 return n
}
function meteor(w,v){
 const {radius:r,protect}=v
 const p=v.random?Math.floor(hash(w.seed+v.id,w.t,v.fired)*65536):v.p
 const mask=craterMask(w)
 let losses=0,ruins=0,stores=0,hurt=0
 for(let x=Math.max(0,X(p)-r);x<=Math.min(255,X(p)+r);x++)
 for(let y=Math.max(0,Y(p)-r);y<=Math.min(255,Y(p)+r);y++){
  const q=xy(x,y)
  if(distance(q,p)>r)continue
  const b=w.build[q]
  if(w.river)damageRoad(w,q,'陨石毁坏了通道')
  if(b&&b.kind!=='yard'){ruins++;losses+=b.stock||0;if(b.kind==='store')stores++}
  delete w.build[q];delete w.used[q];delete w.tiles[q];delete w.items[q]
  mask[q>>3]|=1<<(q&7)
  if(q===p)w.items[q]='shard'
  else if(distance(p,q)<4&&hash(w.seed,q,w.t)>.73)w.items[q]='rock'
 }
 w.scars=mask.toString('base64')
 tidyYards(w)
 if(!protect)for(const a of w.people)if(!a.dead&&distance(a.p,p)<=r){
  hurt++;a.hp=Math.max(0,a.hp-Math.round(140-110*distance(a.p,p)/Math.max(1,r)))
  if(!a.hp)death(w,a,'陨石撞击')
 }
 // Retire research locations whose fragments were erased by another impact.
 w.sites=w.sites.filter(site=>site.p!==p&&distance(site.p,p)>r)
 impact(w,p)
 const e=w.pending.findLast(e=>e.type==='impact')
 e.radius=r;e.damage={ruins,stores,losses,hurt}
 e.msg='半径 '+r+' 格的陨石落在 ('+X(p)+','+Y(p)+')，摧毁 '+ruins+' 座建筑，损失 '+losses+' 份粮食。'+(hurt?hurt+' 个生命受到冲击。':'没有伤亡。')
 e.witnesses=w.sites.at(-1).witnesses
 v.fired++
}
const patterns=[
 ['.1....1.','.21..12.','.222222.','12322321','12211221','.222222.','.12..21.','.11..11.'],
 ['..1..1..','.131131.','..2222..','.212212.','12233221','12222221','.22..22.','.11..11.'],
 ['...11...','..1331..','.123321.','12211221','.222222.','..2112..','.21..12.','1......1']
]
function species(w,c){
 const name=String(c.name??'').trim()
 if(!name||name.length>16||Object.values(names).includes(name)||Object.values(w.species||{}).some(v=>v.name===name))throw Error('请输入一个尚未使用的物种名，限 16 字')
 const count=number(c.count??4,1,MAX_LIVE,'数量')
 const taken=new Set(w.people.filter(a=>!a.dead).map(a=>a.p))
 requireSpace(w,count)
 const diet=c.diet??'herbivore',color=c.color??'#85dbea'
 if([c.flight,c.breath].some(v=>v!=null&&typeof v!=='boolean'))throw Error('飞行与吐焰请填 true 或 false')
 if(c.breath&&diet==='herbivore')throw Error('吐焰用于捕猎，请选捕食或杂食')
 const pixels=c.pixels??(c.flight||c.breath?markings:patterns[diet==='predator'?0:diet==='omnivore'?2:1])
 if(!['predator','herbivore','omnivore'].includes(diet)||!/^#[0-9a-f]{6}$/i.test(color)||!Array.isArray(pixels)||pixels.length!==8||!pixels.every(v=>typeof v==='string'&&/^[.123]{8}$/.test(v)))throw Error('请检查物种食性、颜色或像素图')
 const sp={name,diet,color,pixels,attack:number(c.attack??25,1,100,'攻击力'),cold:number(c.cold??0,0,120,'耐寒'),heat:number(c.heat??0,0,120,'耐热')}
 if(c.flight)sp.flight=true
 if(c.breath)sp.breath=true
 const spots=[]
 for(let r=0;r<256&&spots.length<count;r++)for(let y=-r;y<=r&&spots.length<count;y++)for(let x=-r;x<=r&&spots.length<count;x+=Math.abs(y)===r?1:2*r){
  const q=c.p+x+y*256
  if(X(q)!==X(c.p)+x||!walk(w,q)||taken.has(q)||w.build[q])continue
  spots.push(q)
 }
 if(spots.length<count)throw Error('没有足够的空地容纳新物种')
 w.species??={}
 const kind='sp_'+(Object.keys(w.species).length+1)
 w.species[kind]=sp
 if(w.ritual)chargeSpecies(w,sp,count,kind)
 for(const p of spots)add(w,kind,p)
 log(w,count+' 只'+name+'在 ('+X(spots[0])+','+Y(spots[0])+') 一带诞生。',0,'law',spots[0])
}
export function cast(w,c){
 if(!valid(c.p))throw Error('请选择地图上的位置')
 if(c.op==='species')return species(w,c)
 if(c.op==='omen')return castOmen(w,c)
 w.powers??=[]
 if(c.op==='cancelPower'){
  const i=w.powers.findIndex(v=>v.id===c.powerId)
  if(i<0)throw Error('这项神迹已结束')
  log(w,'终止了'+w.powers.splice(i,1)[0].name+'。',0,'law')
  return
 }
 const v={op:c.op,id:w.powerSeq=(w.powerSeq||0)+1,p:c.p,radius:number(c.radius??2,0,128,'半径'),protect:!!c.protect}
 if(c.op==='meteor'){
  v.every=number(c.every??0,0,1000000,'间隔')
  v.random=!!c.random;v.fired=0
  v.remaining=number(c.count??(v.every?0:1),0,1000000,'次数')
  if(!v.every&&v.remaining!==1)throw Error('连续陨石需要填写间隔小时')
  v.next=w.t+number(c.delay??v.every,0,1000000,'首次等待')
  v.name=(v.random?'随机':'定点')+'陨石 · 半径 '+v.radius+' 格'
  if(w.ritual)chargePower(w,v)
  if(v.next===w.t){
   meteor(w,v)
   if(v.remaining&&--v.remaining===0)return
   v.next+=v.every
  }
 }else if(c.op==='climate'){
  v.temp=number(c.temp,-120,120,'气温')
  v.all=c.all!==false
  const duration=number(c.duration??72,0,1000000,'持续时间')
  v.end=duration?w.t+duration:0
  v.name=(v.all?'全球':'局部')+(v.temp<0?'寒潮':v.temp>35?'热浪':'温和气候')+' '+v.temp+'℃'
  if(w.ritual)chargePower(w,v)
 }else throw Error('未知神迹')
 w.powers.push(v)
 log(w,v.name+(v.next?'，将于第 '+v.next+' 小时降临':v.end?'，持续 '+(v.end-w.t)+' 小时':'，持续至撤销'),0,'law',v.p)
}
export function advancePowers(w){
 if(!w.powers?.length)return
 w.powers=w.powers.filter(v=>{
  if(w.river&&!sustain(w,v))return false
  if(v.end&&w.t>v.end){log(w,v.name+'结束。',0,'law',v.p);return false}
  if(v.op==='meteor'&&w.t>=v.next){
   meteor(w,v)
   if(v.remaining&&--v.remaining===0)return false
   v.next=w.t+v.every
  }
  return true
 })
}
function digits(text){
 return text.replace(/[零一二两三四五六七八九十百]+(?=个?小时|天|格|度|只|颗|次)/g,word=>{
  let sum=0,n=0
  for(const ch of word){
   if(ch==='十'||ch==='百'){sum+=(n||1)*(ch==='十'?10:100);n=0}
   else n=ch==='两'?2:'零一二三四五六七八九'.indexOf(ch)
  }
  return String(sum+n)
 })
}
const hours=m=>m?Number(m[1]||1)*(m[2]==='天'?24:1):undefined
export function parsePower(c){
 const s=digits(c.text.trim())
 if(/取消|不要|禁止|移除|撤销|不落|停止|不能|如果|当.+时/.test(s))return
 // Only consume simple, immediate instructions. Conditional, named, compound
 // and periodic miracles still belong to the free-form rule writer.
 const sign=s.replace(/[，,。！!\s]/g,'').match(/^(?:请|我要|我想|我希望)?(?:在这里|这里|此处|在此)?(?:半径(\d+)格)?(?:施展|赐下|降下|降|来|造出|生成|涌出|升起)?(?:一场|一道|一眼)?(甘霖|春雨|甘露|星泉|泉眼|清泉|分水|分水开路|沙洲)(?:半径(\d+)格)?$/)
 if(sign){
  const kind=/泉/.test(sign[2])?'spring':/水|沙洲/.test(sign[2])?'ford':'rain'
  return {...c,op:'omen',kind,radius:Number(sign[1]??sign[3]??c.radius??4)}
 }
 if(/陨石|陨星|流星雨/.test(s)&&!/磁/.test(s)){
  const every=hours(s.match(/每(?:隔)?\s*(\d*)个?(小时|天)/))??(/自动|自主|定时|不断|周期|流星雨/.test(s)?24:0)
  const radius=s.match(/半径\s*(\d+)|(\d+)\s*格/)
  const count=s.match(/(?:共|总计|连续)\s*(\d+)[次颗]/)??s.match(/(\d+)[次颗]/)
  return {...c,op:'meteor',radius:radius?Number(radius[1]??radius[2]):/巨大|巨型|超大/.test(s)?24:/大型|大陨石/.test(s)?10:c.radius,
   every,delay:hours(s.match(/(\d+)个?(小时|天)(?:之)?后/)),count:count&&(!every||/共|总计|连续/.test(s))?Number(count[1]):undefined,
   protect:c.protect||/保护|不伤|避开|别伤/.test(s),random:/随机|任意|各地/.test(s)||!!every&&!/定点|这里|原地/.test(s)}
 }
 if(/极寒|极热|严寒|酷热|热浪|寒潮|高温|低温|零下/.test(s)){
  const temp=s.match(/(零下|-)?(\d+)\s*(度|℃)/)
  return {...c,op:'climate',all:/全球|全世界|整个世界/.test(s)||c.all!==false&&!/这里|选区|局部|半径/.test(s),radius:Number(s.match(/半径\s*(\d+)/)?.[1]??c.radius??8),
   temp:temp?Number(temp[2])*(temp[1]?-1:1):/极热|酷热|热浪|高温/.test(s)?60:-40,
   duration:/永久|永远/.test(s)?0:hours(s.match(/(\d+)个?(小时|天)/))??72}
 }
 const m=s.match(/[「“『"]([^」”』"]+)[」”』"]|(?:名为|叫做?|物种[:：])\s*([\u4e00-\u9fa5A-Za-z]{1,16}?)(?=的|[，,。 ]|$)/)
 if(m&&/物种|生物|动物|创造|诞生|生成/.test(s)){
  const colors={蓝:'#67aaff',白:'#faffff',紫:'#b482ff',黑:'#595064',红:'#e65349',绿:'#6cca59',金:'#f5c248'}
  const flight=/飞行|会飞|能飞|有翼|飞翔|翅膀/.test(s)&&!/不会飞|不能飞|无翼/.test(s)
  const breath=/喷火|吐火|吐焰|喷焰|喷出火/.test(s)&&!/不会喷火|不喷火/.test(s)
  return {...c,op:'species',name:m[1]||m[2],flight,breath,diet:/杂食/.test(s)?'omnivore':breath||/食肉|肉食|捕食|狩猎/.test(s)?'predator':'herbivore',
   color:colors[s.match(/([蓝白紫黑红绿金])色/)?.[1]],cold:/耐寒|抗寒/.test(s)?65:0,heat:/耐热|抗热/.test(s)?65:0,count:Number(s.match(/(\d+)\s*只/)?.[1]??4)}
 }
}
