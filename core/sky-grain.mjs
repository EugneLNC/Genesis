// Take actual grain. Leave a one-use food cache that is visible to ordinary
// perception. Nobody is assigned the delivery. The journal only knows what
// happened up to the instant grain was eaten or mixed into a traveller's bag.
import {tile,item,valid,dist} from './web/land.js'
import {changeStock} from './stockbook.mjs'
import {log} from './rules.mjs'

export const parcel='~grain'
const living=a=>a?.kind==='human'&&!a.dead
export function granaries(w){
 if(!(w.river?.schema>=89))return []
 const list=[]
 for(const [key,b] of Object.entries(w.build)){
  if(b.kind!=='store'||!Number.isSafeInteger(b.stock)||b.stock<1||w.river.control?.[key]?.captured)continue
  const g=w.civic?.groups?.[b.clan]
  list.push({store:+key,clan:b.clan||0,name:g?.name||'无主仓',stock:b.stock})
 }
 return list.sort((a,b)=>b.stock-a.stock||a.store-b.store)
}
export function offerGrain(w,c,d,cells,reserved){
 const {p,store,bundles=3}=c
 if(!(w.river?.schema>=89))throw Error('鸿雁送粮需要有粮仓的河谷。')
 if(!Number.isSafeInteger(bundles)||bundles<1||bundles>12)throw Error('每趟请选择 1 到 12 份口粮。')
 const sources=granaries(w)
 if(!sources.length)throw Error('尚无存粮。先等到有人收获、把粮送进仓里。')
 const chosen=store===undefined?sources[0]:sources.find(x=>x.store===store)
 if(!chosen)throw Error('选中的粮仓已失守、用尽或不在这里。请重选。')
 if(chosen.stock<bundles)throw Error(chosen.name+'这座仓只剩 '+chosen.stock+' 份。可以少送一些，或换一座仓。')
 if(c.owner!=null&&c.owner!==chosen.clan)throw Error('粮仓已经易主，请重新选择。')
 const sites=cells.filter(q=>valid(q)&&tile(w,q)>=4&&tile(w,q)<7&&!w.build[q]&&!w.used[q]&&!item(w,q)&&!reserved(q)).slice(0,bundles)
 if(sites.length<bundles)throw Error('圈内只有 '+sites.length+' 块可用空地。请扩大范围、减少份数，或点在村旁草地。')
 const people=w.people.filter(a=>living(a)&&dist(p,a.p)<=c.radius+2).length
 d.places=sites
 d.source=chosen
 d.bundles=bundles
 d.distance=dist(chosen.store,p)
 const text=chosen.name+'仓里 '+chosen.stock+' → '+(chosen.stock-bundles)+' 份。送出 '+bundles+' 份，落点附近有 '+people+' 人。'
 return {text,apply(){
  settleFlights(w)
  const flights=w.river.flights??={seq:0,active:[],recent:[]}
  const id=++flights.seq
  changeStock(w,w.build[chosen.store],-bundles,'鸿雁送粮','雁群第 '+id+' 趟')
  for(const q of sites)w.items[q]=parcel
  flights.active.push({id,t:w.t,p,source:chosen,n:bundles,left:sites.slice(),claimed:[],lost:0,expired:0})
  d.trip=id
 }}
}
function announce(w,f,words,p,who=0,done=false){
 const msg='第 '+f.id+' 趟雁粮'
 const e=log(w,msg+'，'+words,who,'sky',p)
 e.detail={trip:f.id,title:done?'雁群归来':'谁先捡到了粮？',body:words,from:f.source.store,start:f.t}
}
export function collectGrain(w,a,p,packed){
 if(w.items[p]!==parcel)return false
 w.items[p]=''
 const f=w.river?.flights?.active.find(trip=>trip.left.includes(p))
 if(!f)return false
 f.left.splice(f.left.indexOf(p),1)
 const row={who:a.id,life:a.life,name:a.name,kind:a.kind,clan:a.tribe||0,hour:w.t-f.t,p,packed}
 f.claimed.push(row)
 if(f.claimed.length===1)announce(w,f,f.source.name+'的粮飞过来 '+row.hour+' 小时后，'+row.name+'最先找到一份，'+(packed?'收进了行囊。':'当场吃了。'),p,a.id)
 return true
}
const present=(w,p)=>w.items[p]===parcel&&!w.build[p]&&!w.used[p]&&tile(w,p)>=3&&tile(w,p)<7
export function settleFlights(w){
 const s=w.river?.flights
 if(!s?.active.length)return
 for(let i=s.active.length-1;i>=0;i--){
  const f=s.active[i]
  for(let j=f.left.length-1;j>=0;j--){
   const p=f.left[j]
   if(!present(w,p))f.lost++
   else if(w.t>=f.t+24)f.expired++
   else continue
   if(w.items[p]===parcel)w.items[p]=''
   f.left.splice(j,1)
  }
  if(f.left.length)continue
  f.end=w.t
  s.active.splice(i,1);s.recent.unshift(f)
  if(s.recent.length>8)s.recent.length=8
  const eat=f.claimed.filter(x=>!x.packed).length,taken=f.claimed.length-eat
  const lines=[f.source.name+'送来的 '+f.n+' 份粮里，'+eat+' 份当场吃了',taken&&taken+' 份装进了行囊',f.lost&&f.lost+' 份随地块改变而遗失',f.expired&&f.expired+' 份一天无人领取，留给了飞鸟']
  announce(w,f,lines.filter(Boolean).join('，')+'。',f.p,0,true)
 }
}
export function flightView(w,id){
 const flights=w.river?.flights
 if(!flights)return
 const t=flights.active.find(x=>x.id===id)||flights.recent.find(x=>x.id===id)
 if(!t)return
 const left=t.left.filter(p=>present(w,p))
 const source=w.build[t.source.store]
 return {...t,left,lost:t.lost+t.left.length-left.length,stock:source?.kind==='store'&&source.clan===t.source.clan?source.stock:null}
}
export function flockFrame(w){
 const s=w.river.flights
 return {latest:flightView(w,s.seq),places:s.active.flatMap(x=>x.left.filter(p=>present(w,p)))}
}

// Fixed cohorts defined immediately before the intervention. A death is
// reported separately. Disappearing from the roster never counts as relief.
export function watchFlight(w,mark,cast,saved=null){
 const {source,p,radius}=mark
 const id=saved?saved.id:cast?w.river.flights.seq:null
 const known=w.people.filter(living)
 const group=members=>({members:members.map(a=>({id:a.id,life:a.life})),hours:0,dead:0,low:0})
 const village=saved?.village??group(known.filter(a=>source.clan&&a.tribe===source.clan))
 const field=saved?.field??group(known.filter(a=>dist(a.p,p)<=radius+2))
 function note(x){
  x.dead=0;x.low=0
  for(const member of x.members){
   const a=w.people[member.id-1]
   if(!living(a)||a.id!==member.id||a.life!==member.life)x.dead++
   else if(a.food<30){x.low++;x.hours++}
  }
 }
 const view=x=>({n:x.members.length,hours:x.hours,dead:x.dead,low:x.low})
 return {
  state:()=>({field,village,id}),
  rebind(next){w=next},
  record(){note(village);note(field)},
  result(){
   const b=w.build[source.store]
   return {stock:b?.kind==='store'&&b.clan===source.clan?b.stock:null,
    village:view(village),field:view(field),trip:id?flightView(w,id):null}
  }
 }
}
