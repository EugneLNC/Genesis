// A map preview and a cast run the same survey. Keep the survey read-only:
// an observer can move the reticle without cloning a large river world, paying
// tribute, calling a model, changing the clock, or rolling a new world seed.
import {X,Y,xy,valid,near,dist,tile,item,hash,season,craterMask} from './web/land.js'
import {climate,distance} from './weather.mjs'
import {log} from './rules.mjs'
import {offerGrain,granaries} from './sky-grain.mjs'
import {offerWind} from './wind-mail.mjs'
import {glassRain} from './glass.mjs'
import {chargeOmen} from './wishes.mjs'

const names={rain:'甘霖',spring:'星泉',ford:'分水',meteor:'天火',glass:'琉璃雨',flock:'鸿雁送粮',wind:'借风传书'}
const dry=(w,q)=>tile(w,q)>=3&&tile(w,q)<7
const point=p=>'('+X(p)+', '+Y(p)+')'
const circle=(p,r)=>{
 const cells=[]
 for(let y=Math.max(0,Y(p)-r);y<=Math.min(255,Y(p)+r);y++)
 for(let x=Math.max(0,X(p)-r);x<=Math.min(255,X(p)+r);x++){
  const q=xy(x,y)
  if(distance(p,q)<=r)cells.push(q)
 }
 return cells.sort((a,b)=>distance(p,a)-distance(p,b)||a-b)
}

// Honour not only the visible bridge or field but also the inlet of a canal
// and any unfinished work. Those tiles may still look empty on the surface.
function rightsOfWay(w){
 const held=new Set()
 const r=w.river
 if(r){
  for(const j of r.works)if(j.end==null||j.status==='落成')
   for(const p of j.path||[])held.add(p)
 }
 return p=>held.has(p)||w.traffic?.bridges[p]||r?.roads[p]||r?.ice[p]!=null||
  r?.ferries[p]||r?.channels?.[p]!=null
}
function rain(w,p,r,d){
 const reserved=rightsOfWay(w),mask=w.scars&&craterMask(w)
 const sprouts=[],crops=[],green=[],people=[]
 for(const q of circle(p,r)){
  const b=w.build[q]
  if(b){
   if(b.kind==='field'&&b.seeded&&!b.stock){
    const temp=climate(w,q)?.temp
    const frozen=temp==null?season(w.t)==='冬':temp<0
    // The ordinary farm cycle must still observe and ripen the crop. Avoid
    // putting food into a store or forging a harvest/research observation.
    const size=b.crop==='bean'?32:52
    const next=frozen?b.growth:Math.max(b.growth,Math.min(size-1,b.growth+24))
    if(b.moisture<100||next>b.growth){
     if(!d.sample&&next>b.growth)d.sample={p:q,crop:b.crop,before:Math.floor(100*b.growth/size),after:Math.floor(100*next/size)}
     crops.push([q,next]);d.fields.push(q)
    }
   }else if(b.kind==='pen'&&b.flock.length&&b.grass<100)d.pasture.push(q)
   continue
  }
  if(!dry(w,q)||tile(w,q)===3||reserved(q)||w.used[q])continue
  const k=item(w,q)
  const scar=mask&&(mask[q>>3]&(1<<(q&7)))
  if(scar&&tile(w,q)===6)green.push(q)
  // Use a stable scattering of seed sites. Repeatedly casting at the same
  // point must not expand the patch each time or reset the picking cooldown.
  if((!k||k==='bean')&&(tile(w,q)!==6||scar))sprouts.push(q)
 }
 const seeds=sprouts.filter((q,i)=>(!i||hash(w.seed+471,q)<.13)&&!item(w,q))
 for(const a of w.people)if(!a.dead&&a.kind==='human'&&a.water<100&&distance(p,a.p)<=r)people.push(a)
 d.places=[...new Set([...green,...seeds])]
 d.refreshed=people.length;d.beans=seeds.length;d.deadLand=green.length
 const results=[]
 if(crops.length)results.push(crops.length+' 块田得到灌溉')
 if(d.pasture.length)results.push(d.pasture.length+' 处牧草再生')
 if(green.length)results.push(green.length+' 格陨坑返青')
 if(seeds.length)results.push('长出 '+seeds.length+' 丛野果')
 if(people.length)results.push(people.length+' 人接雨解渴')
 if(!results.length)throw Error('这里不缺雨。找一片枯田、草地或陨坑试试。')
 return {text:results.join('，')+'。',apply(){
  for(const [q,growth] of crops){w.build[q].growth=growth;w.build[q].moisture=100}
  for(const q of d.pasture)w.build[q].grass=100
  for(const q of green){
   // Removing the mask must not reveal pre-impact trees, homes or supplies.
   w.items[q]??='';w.tiles[q]=4
   mask[q>>3]&=~(1<<(q&7))
  }
  if(green.length)w.scars=mask.toString('base64')
  for(const q of seeds)w.items[q]='bean'
  for(const a of people)a.water=100
 }}
}
function spring(w,p,r,d){
 const reserved=rightsOfWay(w),people=new Set(w.people.filter(a=>!a.dead).map(a=>a.p))
 const room=new Set(circle(p,r).filter(q=>tile(w,q)>=4&&tile(w,q)<7&&!w.build[q]&&
  !item(w,q)&&!w.used[q]&&!people.has(q)&&!reserved(q)&&!(climate(w,q)?.temp<=-12)))
 // One connected pool, with at least one walkable shore for drinking.
 const head=[...room].find(q=>near(q).some(n=>dry(w,n)))
 if(head==null)throw Error('泉眼需要不结冰的空地。请避开山峰、道路、房屋和生灵。')
 const pool=new Set([head]),limit=1+Math.floor(r*r/5)
 for(const q of pool)for(const n of near(q))if(room.has(n)&&pool.size<limit)pool.add(n)
 const bank=()=>[...pool].some(q=>near(q).some(n=>!pool.has(n)&&dry(w,n)))
 while(pool.size>1&&!bank())pool.delete([...pool].at(-1))
 d.places=[...pool];d.water=pool.size;d.head=head
 // Same two orthogonal steps used for natural irrigation by farm.mjs.
 const wet=new Set(d.places.flatMap(q=>near(q).flatMap(n=>[n,...near(n)])))
 d.fields=[...wet].filter(q=>w.build[q]?.kind==='field')
 const result=d.fields.length?'，两格内有 '+d.fields.length+' 块田可借水生长。':'，人们能来岸边取水。'
 return {text:'水面铺开 '+pool.size+' 格'+result,apply(){
  const mask=w.scars&&craterMask(w)
  for(const q of pool){
   w.tiles[q]=2;w.items[q]=''
   if(mask)mask[q>>3]&=~(1<<(q&7))
  }
  if(mask)w.scars=mask.toString('base64')
 }}
}
function ford(w,p,r,d){
 const reserved=rightsOfWay(w)
 const water=q=>tile(w,q)<3&&!w.build[q]&&!item(w,q)&&!reserved(q)
 // The selected water square remains on the path. Prefer the shorter of
 // the two crossings; reject a partial line into open sea or a cliff.
 const span=(origin,stride)=>{
  const arms=[]
  for(const step of [-stride,stride]){
   const arm=[]
   for(let i=1;i<=r;i++){
    const q=origin+i*step
    if(!valid(q)||dist(q,origin)!==i)break
    if(dry(w,q)&&!w.traffic?.bridges[q]&&w.river?.ice[q]==null){
     arms.push([...arm,q]);break
    }
    if(!water(q))break
    arm.push(q)
   }
  }
  if(arms.length===2)return [...arms[0].reverse(),origin,...arms[1]]
 }
 const starts=tile(w,p)<3?[p]:near(p)
 const path=starts.filter(water).flatMap(q=>[span(q,1),span(q,256)]).filter(Boolean).sort((a,b)=>a.length-b.length)[0]
 if(!path)throw Error('找不到两岸。点中窄河的水面，或增大距离让沙洲接到对岸。')
 d.places=path.slice(1,-1);d.ends=[path[0],path.at(-1)]
 d.head=d.places.includes(p)?p:d.places.find(q=>dist(p,q)===1)
 return {text:'河床升起 '+d.places.length+' 格沙洲，两岸已有路相通。',apply(){
  for(const q of d.places){w.tiles[q]=3;w.items[q]='';delete w.used[q]}
 }}
}
function survey(w,c){
 const {kind,p,radius=4}=c
 if(!valid(p))throw Error('请在地图内选择落点')
 if(!Number.isInteger(radius)||radius<1||radius>12)throw Error('神迹的范围请选 1～12 格')
 if(typeof kind!=='string'||!Object.hasOwn(names,kind))throw Error('请选择要施展的神迹')
 const d={kind,fields:[],places:[],pasture:[],beans:0,deadLand:0,refreshed:0}
 if(kind==='meteor'){
  const structures=circle(p,radius).filter(q=>w.build[q]&&w.build[q].kind!=='yard')
  const losses=structures.reduce((n,q)=>n+(w.build[q].stock||0),0)
  const lives=w.people.filter(a=>!a.dead&&distance(a.p,p)<=radius)
  // The reticle only needs occupied squares. One square can hold many agents.
  const risk={structures,lives:[...new Set(lives.map(a=>a.p))]}
  return {p,radius,kind,text:'圈内有 '+lives.length+' 个生命、'+structures.length+' 座建筑、'+losses+' 份存粮。',places:[p],risk}
 }
 const operation=kind==='wind'?offerWind(w,{...c,radius},d):kind==='flock'?offerGrain(w,{...c,radius},d,circle(p,radius),rightsOfWay(w)):kind==='glass'?glassRain(w,p,radius,d,circle(p,radius)):{rain,spring,ford}[kind](w,p,radius,d)
 d.touched=d.fields.length+d.pasture.length+d.places.length
 return {kind,p:d.head??p,radius,detail:d,...operation}
}
export function previewOmen(w,c){
 try{
  const {kind,p,radius,text,detail,places,risk}=survey(w,c)
  const view={kind,p,radius,text,places:places||detail.places,fields:detail?.fields||[],pasture:detail?.pasture||[],ends:detail?.ends||[],sample:detail?.sample,t:w.t}
  if(risk)view.risk=risk
  if(kind==='wind'){
   Object.assign(view,{edition:detail.edition,title:detail.title,from:detail.from,start:detail.start,n:detail.seals.length})
   if(w.river.play==='sandbox')view.recipients=detail.seals.map(([id,life])=>({id,life,name:w.people[id-1].name,p:w.people[id-1].p}))
  }
  if(kind==='flock')Object.assign(view,{source:detail.source,bundles:detail.bundles,sources:granaries(w)})
  // Only a preview carries these cues. A forecast, save, bill or journal entry
  // must never depend on what the observer chose to highlight on the map.
  if(kind==='rain'&&detail.deadLand){
   const mask=craterMask(w)
   view.ash=detail.places.filter(q=>tile(w,q)===6&&(mask[q>>3]&(1<<(q&7))))
  }
  return view
 }catch(e){return {error:e.message,t:w.t,...(c?.kind==='flock'?{sources:granaries(w)}:{})}}
}
export function castOmen(w,c){
 if(c.kind==='meteor')throw Error('天火请按陨石规则施展')
 const {kind,p,radius,text,detail,apply}=survey(w,c)
 const name=names[kind]
 chargeOmen(w,name,radius,detail,text)
 apply()
 const lead=kind==='wind'?'纸鸢飞到 '+point(p):kind==='flock'?'鸿雁落在 '+point(p):kind==='glass'?'琉璃雨落在 '+point(p):kind==='rain'?'甘霖落在 '+point(p):kind==='spring'?'星泉在 '+point(p)+' 涌出':'河水在 '+point(p)+' 分开'
 const e=log(w,lead+'。'+text,0,'omen',p)
 e.radius=radius;e.detail=detail
 if(w.ritual)e.origin=w.ritual.id
 return e
}
