// A god can move an existing manuscript, never a mind or a copy of a
// resident's memories. Validation and the ordinary mailbox decide delivery.
import {distance} from './weather.mjs'
import {offer,available,stateOf} from './agency-circles.mjs'
import {openWind,stampWind,reportWind} from './wind-trail.mjs'
const MAX=6
const competitive=w=>w.river?.play!=='sandbox'
const titleOf=m=>(m.title||'河谷笔记').slice(0,28)
const group=(w,id)=>w.civic?.groups?.[id]
const owner=(w,a)=>group(w,a.tribe)?.name||'旅人'
const carries=(a,h)=>h&&h.v>1&&h.uses>0&&available(a)
export function windSources(w){
 const s=w.river?.agency
 if(!s||s.frozen)return []
 const seen=new Map()
 const locked=competitive(w)
 for(const a of w.people){
  const h=stateOf(a)
  if(!carries(a,h)||locked&&(!w.river.guard||w.river.guard!==a.tribe))continue
  const m=s.books[h.v]
  if(!m||m.failed||!m.starts)continue
  const x=seen.get(m.id)
  if(x){x.count++;continue}
  const from=owner(w,a)
  // The sender has used this version. It need not be the author.
  seen.set(m.id,{v:m.id,p:a.p,clan:a.tribe||0,from,count:1,t:m.t,
   title:titleOf(m),...(locked?{}:{reader:a.name,holder:a.id,idea:(m.idea||'').slice(0,150),
    source:m.source,lineage:m.lineage||0,parent:m.parent||0,
    work:example(w,m.id)})})
 }
 return [...seen.values()].sort((a,b)=>b.t-a.t||b.v-a.v)
}
function example(w,v){
 const r=w.river.agency.craft?.recent?.find(x=>x.v===v)
 if(r)return {act:r.kind,material:r.sign,what:r.what,quality:r.quality,t:r.t}
}
function ready(w,a,v){
 if(!available(a))return false
 const h=stateOf(a)
 if(!h)return true
 if(h.v===v||h.letter?.id===v&&w.t-h.letter.t<=72)return false
 const live=(h.offers||[]).filter(q=>w.t-q.t<=72&&w.river.agency.books[q.id])
 return live.length<3&&!live.some(q=>q.id===v)
}
function near(w,v,p,radius){
 return w.people.filter(a=>ready(w,a,v)&&distance(a.p,p)<=radius)
  .sort((a,b)=>distance(a.p,p)-distance(b.p,p)||a.id-b.id).slice(0,MAX)
}
function places(w,edition,radius){
 if(!edition)return []
 const known=new Map()
 for(const a of w.people){
  if(!ready(w,a,edition.v))continue
  const g=group(w,a.tribe)
  if(g&&!g.extinct&&g.p!=null&&!known.has(g.id))known.set(g.id,g)
 }
 return [...known.values()].sort((a,b)=>Number(a.id===edition.clan)-Number(b.id===edition.clan)||a.id-b.id)
  .slice(0,12).map(g=>({p:g.p,name:g.name,id:g.id,n:near(w,edition.v,g.p,radius).length}))
}
export function windDesk(w,c={}){
 const list=windSources(w)
 const book=c.edition==null?list[0]:list.find(e=>e.v===c.edition)
 const radius=Number.isInteger(c.radius)&&c.radius>=1&&c.radius<=12?c.radius:5
 const towns=places(w,book,radius)
 const pages=(w.river?.wind?.pages||[]).map(x=>reportWind(w,x))
 return {t:w.t,list,towns,pages,limited:competitive(w),book:book??null}
}
export function offerWind(w,c,d){
 const cards=windSources(w)
 const b=cards.find(x=>x.v===c.edition)
 if(!b)throw Error(cards.length?'这份手稿已经不在传用，换一本看看。':'等居民用上自己改写的手稿，再来传书。')
 const crowd=near(w,b.v,c.p,c.radius)
 if(!crowd.length)throw Error('这里没人能再收下这份手稿。请点另一处人家。')
 d.edition=b.v;d.title=b.title;d.from=b.from;d.start=b.p
 d.places=crowd.map(a=>a.p)
 // Revalidate the actual lives during a competitive quotation. Do not send
 // these identities in the competitive preview.
 d.seals=crowd.map(a=>[a.id,a.life])
 const text='把'+b.from+'传用的《'+b.title+'》送给附近 '+crowd.length+' 人。收下和试用由他们自己决定。'
 return {text,apply(){
  const page=openWind(w,{v:b.v,title:b.title,author:b.reader,p:c.p,source:b.p,from:b.from})
  for(const a of crowd){
   if(!offer(w,a,b.v,'风信'))throw Error('信箱已变，请先重看落点。')
   stampWind(w,page,a,stateOf(a).offers.at(-1))
  }
 }}
}
