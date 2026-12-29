// All scenes are exact public frames. A branch can have a non-zero first
// hour, or two different interventions during the same hour. Never borrow
// scenes, names or statistics from the source world or a later frame.
const finite=Number.isFinite
const metric=s=>({
 human:s.human,hungry:s.hungry??0,stock:Math.round(s.stock??0),
 births:s.births??0,deaths:s.deaths??0
})
const people=x=>x.human||0
const food=x=>x.stock||0
const best=(rows,score)=>rows.reduce((a,v)=>!a||score(v)>score(a)?v:a,null)
const diff=(a,b)=>Math.abs(a.t-b.t)
const valid=p=>Number.isSafeInteger(p)&&p>=0&&p<65536
const distance=(a,b)=>Math.max(Math.abs((a&255)-(b&255)),Math.abs((a>>8)-(b>>8)))
const period=h=>h>0&&h%24===0?h/24+' 天':h+' 小时'
const clans=s=>s.society?.groups||[]
const near=(s,p,k)=>(s.farm?.[k]||[]).reduce((n,row)=>n+Number(valid(row[0])&&distance(row[0],p)<=8),0)
const sign=(n,what,unit)=>n?what+(n>0?'多了 ':'少了 ')+Math.abs(n)+' '+unit:''
const count=(v,one)=>v?'有 '+v+' '+one:'还没有'+one.slice(1)
function numbers(s,p,clan){
 const g=clans(s).find(g=>g.id===clan)
 const q=s.settlements?.[clan]||{}
 return {
  name:g?.name||'',n:g?.n,stock:g?Math.round(g.stock??0):null,tier:g?.tier,
  close:g&&valid(g.p)&&distance(g.p,p)<=8,newhome:g&&g.p!==p,
  fields:near(s,p,'fields'),pens:near(s,p,'pens'),history:q.h,
  roles:g?.roles||{},era:q.era,
  houses:(s.stores||[]).filter(x=>valid(x)&&distance(x,p)<=8).length
 }
}
function highlights(rows,tagged){
 const first=rows[0],last=rows.at(-1),days=last.t-first.t
 const wanted=Math.min(8,Math.ceil(days/48)+3,rows.length)
 const gap=Math.max(1,Math.floor(days/16))
 const sorted=[first,last]
 const add=(row,reason,force=false)=>{
  if(!row||sorted.length>=wanted||sorted.includes(row))return
  if(!force&&sorted.some(v=>diff(v,row)<gap))return
  row.reason=reason;sorted.push(row)
 }
 for(const row of rows.slice(1)){
  row.lost=Math.max(0,row.prevHuman-row.human)
  row.gain=Math.max(0,row.stock-row.prevStock)
 }
 const loss=best(rows.slice(1),x=>x.lost)
 if(loss?.lost)add(loss,'loss',true)
 const lean=best(rows,x=>-food(x))
 if(lean.stock<first.stock||lean.stock<last.stock)add(lean,'lean',true)
 const short=best(rows,x=>x.hungry)
 if(short.hungry)add(short,'need')
 for(const t of tagged)add(rows.find(x=>x.t===t),'place')
 const step=best(rows.slice(1),x=>x.gain)
 if(step?.gain)add(step,'gain')
 if(lean.stock<first.stock)add(rows.find(x=>x.t>lean.t&&x.stock>=first.stock),'recover')
 const peak=best(rows,people)
 if(peak.human>first.human)add(peak,'people')
 // Fill the largest gap first; do not pad an album with identical hours.
 while(sorted.length<wanted){
  const v=best(rows,q=>Math.min(...sorted.map(x=>diff(q,x))))
  if(!v||sorted.some(x=>diff(v,x)<gap))break
  add(v,'time')
 }
 return sorted.sort((a,b)=>a.f-b.f)
}
function chart(rows,stops){
 const picked=new Set(stops)
 if(rows.length<=154)return rows
 // Retain low/high stock and population excursions in each time band.
 const per=Math.ceil(rows.length/36)
 for(let i=0;i<rows.length;i+=per){
  const band=rows.slice(i,i+per)
  for(const v of [people,food,x=>-people(x),x=>-food(x)])picked.add(best(band,v))
 }
 return [...picked].sort((a,b)=>a.f-b.f)
}
function summary(x,prev,first,final){
 const unit=x.local.name||'这个聚落'
 const route=x.local,old=prev?.local
 const isFirst=!prev,span=prev?x.t-prev.t:0
 const title=isFirst?(x.t?'故事从这里接续':'最早的那天'):
   x.reason==='loss'?'人口少了':
   x.reason==='lean'?'粮仓见了底吗？':
   x.reason==='need'?'有人饿着肚子':
   x.reason==='recover'?'又攒回当初的存粮':
   x.reason==='gain'?'仓里的粮多了':
   x.reason==='people'?'又有新面孔了':
   route.tier&&old?.tier&&route.tier!==old.tier?unit+'成了'+route.tier:
   final?'同一片土地，后来呢？':'再回来时，村里变了'
 const sentences=[]
 if(isFirst){
  sentences.push('各地一共有 '+x.human+' 人，仓里共存着 '+x.stock+' 份粮。')
 }else{
  const delta=x.human-prev.human
  const born=x.births-prev.births,dead=x.deaths-prev.deaths
  const lead=span?'又过了 '+period(span)+'，':'还是这个时辰，'
  const line=[born>0?born+' 人出生':'',dead>0?dead+' 人离世':''].filter(Boolean)
  if(!line.length||delta!==born-dead)line.push(delta?sign(delta,'各地合计','人'):'总人口没变')
  const change=sign(x.stock-prev.stock,'存粮','份')
  sentences.push(lead+line.join('，')+'。'+(change?change+'。':''))
 }
 if(x.hungry)sentences.push('这会儿有 '+x.hungry+' 人没吃饱。')
 else if(prev?.hungry)sentences.push('上次还有 '+prev.hungry+' 人饿着，这会儿没人饿肚子了。')
 if(final&&prev!==first&&first){
  const compare=[sign(x.human-first.human,'人口','人'),sign(x.stock-first.stock,'存粮','份')].filter(Boolean)
  if(compare.length)sentences.push('和开头比，'+compare.join('，')+'。')
 }
 const window=[]
 if(route.close){
  if(route.history?.[0]<=x.t&&route.history[0]>(prev?.t??x.t-1)&&typeof route.history?.[1]==='string')
   window.push(route.history[1])
  else window.push(unit+'有 '+route.n+' 人，存粮 '+route.stock+' 份。')
  const except=Object.keys(route.roles||{}).filter(k=>route.roles[k]>0&&old&&old.name&&!old.roles[k])
  if(except.length)window.push('比上次多了'+except.slice(0,3).join('、')+'。')
 }else if(route.name)window.push(unit+'的聚落中心在别处。')
 else window.push('此时这里还看不到这座聚落的旗帜。')
 const view=[sign(route.fields-(old?.fields??route.fields),'田地','块'),sign(route.pens-(old?.pens??route.pens),'畜栏','处')].filter(Boolean)
 if(view.length)window.push('图中附近'+view.join('，')+'。')
 else if(isFirst||final)window.push('周围八格，'+count(route.fields,'块田')+'，'+count(route.pens,'处畜栏')+'。')
 const post=x.post
 if(post?.t>(prev?.t??x.t-1)&&post.t<=x.t&&post.title&&post.body&&!window.includes(post.body)){
  x.detail={title:post.title,body:post.body,t:post.t,p:post.p,clan:post.clan}
 }
 return {heading:title,text:sentences.join(''),aside:window.join('')}
}

// Uses the small census index, not a full scan of blob / simulation history.
// Read at most eight distinct public frames even after years of play.
export function valleyAlbum(db,id,fid,publicView,clan=0){
 if(!Number.isSafeInteger(fid)||!Number.isSafeInteger(id)||!Number.isSafeInteger(clan))throw Error('请从本局选择一个地点。')
 const first=db.prepare('select id,t from frames where w=? and id<=? order by id limit 1').get(id,fid)
 const last=db.prepare('select id,t from frames where w=? and id=?').get(id,fid)
 if(!first||!last)throw Error('这一页没有留下画面。')
 if(first.id===last.id)return {hint:'这里刚刚留下第一幅画面。过些时候，再回来看看吧。'}
 const cache=new Map()
 const data=db.prepare('select data from frames where w=? and id=?')
 const read=f=>{
  if(cache.has(f))return cache.get(f)
  const row=data.get(id,f)
  if(!row)throw Error('这一天的画面没有保存下来。')
  const v=publicView(id,f,row.data)
  if(!finite(v.population?.human)||!v.river)throw Error('这份早期存档还没有河谷人口记录。')
  cache.set(f,v)
  return v
 }
 const a=read(first.id),b=read(last.id)
 const home=clan?(clans(b).find(x=>x.id===clan)||clans(a).find(x=>x.id===clan)):best(clans(a),x=>x.n)||best(clans(b),x=>x.n)
 if(clan&&!home)throw Error('这一天找不到所选的聚落。')
 const p=valid(home?.p)?home.p:a.stores?.find(valid)??a.people?.find(v=>v[2]==='human')?.[1]??32896
 const team=home?.id??0
 const rows=[{...metric(a.population),f:first.id,t:a.t}]
 const add=x=>{
  const prev=rows.at(-1)
  // Keep the endpoints when same-hour decisions bookend the history.
  if(rows.length>1&&x.t===prev.t)rows.pop()
  const before=rows.at(-1)
  rows.push({...metric(x),t:x.t,f:x.f,prevHuman:before.human,prevStock:before.stock})
 }
 for(const row of db.prepare('select * from census where w=? and f>? and f<? order by f').iterate(id,first.id,fid)){
  if(row.t>a.t&&row.t<b.t)add(row)
 }
 add({...b.population,t:b.t,f:fid})
 const tagged=[b.settlements?.[team]?.h?.[0]]
 const stops=highlights(rows,tagged)
 const points=chart(rows,stops).map(x=>[x.f,x.t,x.human,x.stock])
 const beats=stops.map((x,i)=>{
  const v=read(x.f)
  if(v.t!==x.t||x.human!==v.population.human)throw Error('这张画面和当日的人数对不上。')
  x.local=numbers(v,p,team)
  x.post=v.bulletin
  const fields=summary(x,stops[i-1],rows[0],i===stops.length-1)
  const tone=x.reason==='loss'||x.reason==='need'||x.reason==='lean'?'ffb293':i?'98e6c6':'ffda81'
  return {t:x.t,fid:x.f,p,album:true,chapter:'河谷的变迁',tone,...fields,
   ...(x.detail?{detail:x.detail}:{}),local:x.local,stat:metric(x)}
 })
 return {beats,points,team,name:home?.name||'最早的落脚点',total:rows.length}
}
