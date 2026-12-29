// A walk through the public record. No world restore, LLM calls or writes.
// Keep the original frame ids so a camera cut can never resolve to a later
// command that happens to share the same hour.
const lifeKey=(id,life)=>id+':'+(life||1)
const priority={
 delivery:7,harvest:6,craft:7,family:8,skill:7,supply:6,practice:6,adapt:4,build:7,
 copper:7,birth:9,death:9,society:3,trade:4,farm:3,share:1,reflection:1,tribe:5
}
const norm=x=>Number.isFinite(x)?x:0
const oneLine=s=>String(s||'').replace(/\s+/g,' ').trim()
const unit=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>=a?b-a:null
const allPeople=(q)=>q?.people?.filter(p=>p[2]==='human')||[]
const overview=(s)=>({
 n:norm(s.population?.human),hungry:s.population?.hungry??null,stock:s.population?.stock??null,
 born:s.population?.births,dead:s.population?.deaths,stored:s.farm?.stats?.stored,
 writes:s.river?.schools,tried:s.river?.tried
})
const council=(s,c)=>s.society?.groups?.find(g=>g.id===c)
const quiet='这段时间还没留下两刻相连的记录。再让世界走一小时。'

function moments(db,id,fid,publicView){
 if(!Number.isSafeInteger(fid)||fid<1)return []
 const trail=db.prepare('select id,t from frames where w=? and id<=? order by id desc limit 128').all(id,fid)
 if(trail[0]?.id!==fid)return []
 const data=db.prepare('select data from frames where w=? and id=?')
 const hours=[]
 for(const row of trail){
  if(row.t<trail[0].t-24)break
  const prev=hours.at(-1)
  if(prev&&row.t!==prev.t&&row.t!==prev.t-1)break
  const v=publicView(id,row.id,data.get(id,row.id).data)
  if(!v||v.t!==row.t||!v.river)break
  const same=prev&&row.t===prev.t
  const h=same?prev:{t:v.t,fid:row.id,view:v,events:[],seen:new Set(),news:null}
  if(!same)hours.push(h)
  const b=v.bulletin
  if(!h.news&&b?.t===v.t&&b.who&&b.title&&b.body)h.news=b
  for(const e of v.events??[]){
   if(e.t!==v.t||!e.id||!Object.hasOwn(priority,e.type))continue
   const key=e.seq??[e.type,e.id,e.life,e.msg].join('/')
   if(h.seen.has(key))continue
   h.events.push(e)
   h.seen.add(key)
  }
 }
 return hours.reverse()
}

// Choose a witness on the strength of events recorded for that life, never
// by direction of gain or whether the experiment had the expected outcome.
function witnesses(hours,clan){
 const all=new Map()
 for(const [i,h] of hours.entries()){
  const active=new Map()
  for(const p of allPeople(h.view)){
   const [id,pos,,name,home,act,life=1,tool=0]=p
   const k=lifeKey(id,life)
   let a=all.get(k)
   if(!a){
    a={id,life,name,acts:[],types:new Set(),entered:false,runs:0,notices:0,weight:0,moves:0}
    all.set(k,a)
   }
   if(!clan||home===clan)a.entered=true
   active.set(id,a)
   const prev=a.acts.at(-1)
   if(i&&prev?.i===i-1&&prev.p!==pos)a.moves++
   a.acts.push({i,p:pos,act:oneLine(act)||'停留',home,tool,events:[]})
  }
  if(!i)continue
  const find=(id,life)=>life?all.get(lifeKey(id,life)):active.get(id)
  for(const e of h.events){
   const a=find(e.id,e.life)
   if(!a)continue
   let x=a.acts.at(-1)
   if(e.type==='death'&&x.i===i-1&&e.detail?.kind==='human'){
    x={i,p:e.p??x.p,act:'去世',dead:true,home:x.home,tool:0,events:[]}
    a.acts.push(x)
   }
   if(x.i!==i)continue
   const msg=oneLine(e.msg)
   if(!msg)continue
   const n=e.type==='delivery'?Number(msg.match(/把 (\d+) 份[^。]*送进粮仓。$/u)?.[1]||0):0
   if(n){a.runs++;x.brought=(x.brought||0)+n}
   x.events.push({type:e.type,msg,rank:priority[e.type]})
   if(!a.types.has(e.type))a.weight+=priority[e.type]
   a.types.add(e.type)
  }
  if(h.news){
   const b=h.news,a=find(b.who,b.life),x=a?.acts.at(-1)
   if(x?.i===i){
    x.news={id:b.id,kind:b.kind,title:oneLine(b.title),body:oneLine(b.body)}
    a.notices++
   }
  }
 }
 const ranked=[...all.values()].filter(a=>a.entered)
 for(const a of ranked){
  a.score=a.weight+Math.min(4,a.moves)+Math.min(9,a.runs*3)+(a.notices?60:0)
  a.genre=a.notices?'纪事':a.types.has('death')||a.types.has('birth')||a.types.has('family')?'家事':
   a.types.has('craft')||a.types.has('copper')||a.types.has('practice')?'手艺':
   a.runs?'送粮':a.types.has('supply')||a.types.has('harvest')?'收成':a.types.has('build')?'盖屋':
   a.types.has('tribe')||a.types.has('society')?'往来':a.types.has('skill')?'初试':'足迹'
 }
 return ranked.sort((a,b)=>b.score-a.score||a.id-b.id||a.life-b.life)
}

function portrait(a,hours){
 let drop=0,news,highlight=0,weight=-1
 const acts=new Map(a.acts.map(x=>[x.i,x]))
 const beats=hours.map(({t,fid,view},i)=>{
  const x=acts.get(i),v=overview(view),info={t,fid,n:v.n,stock:v.stock,hungry:v.hungry}
  if(!x)return {...info,absent:true}
  const {p,act,home,tool,dead}=x
  const g=council(view,home)
  const top=x.events.sort((u,v)=>v.rank-u.rank)
  if(x.brought)drop+=x.brought
  const rank=x.news?20:top[0]?.rank||0
  if(rank>weight){weight=rank;highlight=i}
  if(x.news&&!news)news=x.news
  return {...info,p,act,home:g?.name??'',tool,dead,drop,
   ...(x.news?{news:x.news}:{}),notes:top.slice(0,3).map(e=>e.msg)}
 })
 const here=a.acts.at(-1).home
 const start=council(hours[0].view,here),end=council(hours.at(-1).view,here)
 const home=here&&start&&end&&a.acts.every(x=>x.home===here)?
  {name:end.name,stock:start.stock,now:end.stock}:undefined
 const key=beats[highlight]
 const title=news?.title??(a.runs?'往粮仓送了 '+drop+' 份':key.notes?.[0]||a.name+'在忙什么？')
 return {id:a.id,life:a.life,name:a.name,genre:a.genre,moves:a.moves,home,drop,
  runs:a.runs,first:a.acts[0].i,last:a.acts.at(-1).i,highlight,title,beats}
}

export function daybook(db,id,fid,publicView,{who=0,life=0,clan=0}={}){
 const hours=moments(db,id,fid,publicView)
 if(hours.length<2)return {hint:quiet}
 const ranked=witnesses(hours,clan)
 const first=who?ranked.find(a=>a.id===who&&(!life||a.life===life)):ranked[0]
 if(!first)return {hint:who?'这段时间没有见到这位居民。换个时刻看看。':'这段时间没有记下居民的行踪。'}
 const list=[first]
 for(const different of [true,false]){
  for(const a of ranked){
   if(list.length===4)break
   if(list.some(x=>x.id===a.id||different&&x.genre===a.genre))continue
   list.push(a)
  }
 }
 const start=hours[0],end=hours.at(-1)
 const from=overview(start.view),now=overview(end.view)
 return {start:start.t,end:end.t,span:end.t-start.t,from,now,
  born:unit(from.born,now.born),dead:unit(from.dead,now.dead),stored:unit(from.stored,now.stored),
  writes:unit(from.writes,now.writes),tried:unit(from.tried,now.tried),
  cast:list.map(a=>portrait(a,hours))}
}
