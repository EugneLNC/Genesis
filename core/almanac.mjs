import {reviewValley} from './river-review.mjs'
import {linkedStories} from './river-stories.mjs'

// The almanac observes public events after settlement. It must never draw random
// numbers, emit simulation events, collect private thoughts, or alter old replays.
// Keep just enough evidence to connect a later receipt to the right journey,
// harvester, tool or intervention. An unobserved outcome stays unknown.
const cell=p=>Number.isInteger(p)&&p>=0&&p<65536
const site=(w,p)=>cell(p)?p:cell(w.focus)?w.focus:32896
const person=(w,id)=>id>0?(w.people[id-1]?.id===id?w.people[id-1]:w.people.find(a=>a.id===id)):null
const text=s=>String(s??'').replace(/[^\p{L}\p{N}·]/gu,'').slice(0,16)
const name=(w,id)=>text(person(w,id)?.name)||'一位居民'
const band=(w,id)=>text(w.civic?.groups[id]?.name||w.tribes?.[id]?.name)
const crop=b=>b?.crop==='bean'?'豆子':'小麦'
const goods={stock:'粮',wood:'木料',stone:'石料',copper:'铜料'}
const load=(n,k)=>n+' 份'+(goods[k]||'物资')
const day=t=>'第 '+(1+Math.floor(t/24))+' 天'
const at=(n,t)=>Math.floor(n/24)===Math.floor(t/24)?'今天':day(n)
const ago=h=>h>=24&&h%24===0?h/24+' 天':h+' 小时'
const add=(arr,row,max)=>{arr.push(row);if(arr.length>max)arr.shift()}
const ongoing=w=>w.river?.schema>=89&&w.river.almanac
const plots={
 banks:'河上只有一座窄木桥，每次只能过一个人。',
 delta:'几道河汊分开了人群，沿河绕远也能走到对岸。',
 ridge:'山口很窄，山里有铜矿。炼铜离不开木料。',
 steppe:'旱地上散落着几眼泉水。离水越远，种地越不容易。'
}

// Only on creation or an explicit page request, never once per frame.
function census(w){
 const people=w.people.filter(a=>!a.dead&&a.kind==='human')
 let fields=0,stores=0,food=0
 for(const b of Object.values(w.build)){
  if(b.kind==='field')fields++
  if(b.kind==='store'){stores++;food+=b.stock||0}
 }
 return {n:people.length,fields,stores,food}
}
function opening(w,b){
 const g=Object.values(w.civic?.groups||{}).filter(a=>!a.extinct)
 const seed=w.people.find(a=>a.kind==='sprout'&&!a.dead)
 let title='还没有人家',body='这里只有草木和野地，地上还没有房屋，也没有人开田。',p=site(w,w.focus)
 if(g.length){
  const bins=g.map(a=>({p:a.p,food:w.build[a.p]?.stock??0,name:band(w,a.id)})).sort((a,b)=>a.food-b.food)
  const lo=bins[0],hi=bins.at(-1)
  title=({banks:'木桥两头',delta:'河汊之间',ridge:'山口的铜矿',steppe:'几眼泉水'})[w.river.landscape]||'初到河谷'
  p=w.river.landscape==='banks'?site(w,w.focus):lo.p
  body=b.n+' 人分住 '+g.length+' 处。'+(plots[w.river.landscape]||'')
  if(lo.food<hi.food)body+=hi.name+'仓里有 '+hi.food+' 份粮，'+lo.name+'只有 '+lo.food+' 份。'
 }else if(b.n){
  title=b.fields?'河边的田垄':'最初的营地'
  p=site(w,w.people.find(a=>a.kind==='human'&&!a.dead)?.p)
  body=b.n+' 人在这里落脚。'+(b.fields?'眼前有 '+b.fields+' 块田，仓里存着 '+b.food+' 份粮。':'手边还没有田，也没有粮仓。')
 }else if(seed){
  title='一株豆芽';body='这片野地只有一株豆芽，还没有人定居。';p=seed.p
 }
 return {title,body,p,kind:'立足'}
}
export function beginAlmanac(w){
 if(!(w.river?.schema>=89)||w.river.almanac)return
 const start=census(w)
 start.bins=Object.values(w.civic?.groups||{}).slice(0,6).map(g=>[g.id,w.build[g.p]?.stock||0])
 const a=w.river.almanac={start,seq:w.eventNo||0,serial:0,chapters:[],threads:[],signs:[],cool:[],turns:[],recent:w.t}
 publish(w,a,opening(w,start))
}
function publish(w,a,s){
 const {p,kind,title,body,clan,from,origin}=s
 const row={id:++a.serial,t:w.t,p:site(w,p),kind,title,body}
 if(clan>0)row.clan=clan
 if(s.method>0)row.method=s.method
 if(s.pair?.field&&s.pair.id===s.who&&s.pair.t===w.t&&s.pair.v===s.method){
  const x=s.pair,m=w.river.agency?.books?.[x.v],r=m?.evidence
  // Retain the exact observation even after the recent sample queue rolls.
  const person=w.people[x.id-1]
  if(person&&person.id===x.id&&person.life===x.life){
   row.pair={...x,name:name(w,x.id),through:x.quality!==x.alone,source:m?.source,
    ...(r?{discussed:{size:r.size,t:r.t,p:r.p}}:{})}
  }
 }
 if(s.who>0){row.who=s.who;if(s.life>0)row.life=s.life}
 if(Number.isSafeInteger(from)&&from>=0&&from<w.t&&cell(origin)){row.from=from;row.origin=origin}
 // Preserve the prologue even when the earliest settlements disappear.
 if(a.chapters.length>=24){
  // Keep the earliest discoveries and the last few moments intact. Prefer
  // dropping a repeated occupation to the only report of a famine or treaty.
  const rows=a.chapters
  const duplicate=rows.findIndex((c,i)=>i>0&&i<18&&rows.slice(i+1).some(y=>y.title===c.title))
  const incidental=rows.findIndex((c,i)=>i>0&&i<13&&['技艺','生计','学问'].includes(c.kind)&&rows.slice(i+1).filter(y=>y.kind===c.kind).length>2)
  rows.splice(duplicate>0?duplicate:incidental>0?incidental:1,1)
 }
 a.chapters.push(row)
 if(s.key)add(a.cool,[s.key,w.t],32)
 a.recent=w.t
}
export function almanacHeadline(w){
 const top=ongoing(w)?.chapters?.at(-1)
 if(!top)return null
 const {pair,...notice}=top
 return notice
}
// Each beat is a short, witnessed change at a particular settlement. Prefer
// one continuous story over a list of unrelated highlights from every town.
function beat(a,e,theme,words,score,clan=e.tribe){
 if(!clan)return
 const turns=a.turns??=[]
 const i=turns.findIndex(x=>x.g===clan&&x.theme===theme)
 if(i>=0){
  const last=turns[i]
  if(last.score>score&&e.t-last.t<240||theme==='start')return
  turns.splice(i,1)
 }
 add(turns,{g:clan,t:e.t,theme,words,score},24)
}
function portrait(w,a,now){
 const guard=w.river.play==='guardian'&&w.river.guard
 const clans=w.civic?.groups||{}
 const focus=new Map()
 for(const r of a.turns||[]){
  if(!clans[r.g])continue
  const weight=Math.max(0,r.score-Math.floor((w.t-r.t)/72))
  focus.set(r.g,(focus.get(r.g)||0)+weight)
 }
 const id=(guard&&focus.has(guard)?guard:0)||[...focus].sort((u,v)=>v[1]-u[1])[0]?.[0]
 const g=clans[id],home=band(w,id)
 const turns=g?(a.turns||[]).filter(x=>x.g===id):[]
 const start=a.start,pop=start.n?'当初有 '+start.n+' 人在这里落脚。':'起初这里没有人家。'
 if(!turns.length){
  if(a.chapters.length===1&&w.t===0)return a.chapters[0].body
  const current=a.chapters.findLast(x=>x.id!==1)
  const detail=current?current.body:''
  return pop+detail+(now.n!==start.n?'如今住着 '+now.n+' 人。':now.fields>start.fields?'地里已有 '+now.fields+' 块田。':'')
 }
 const initial=start.bins?.find(([n])=>n===id)
 const d=turns.at(-1)
 // Keep a real turning point and a separate earlier beat, if one exists.
 const before=turns.filter(x=>x.t<d.t&&x.theme!==d.theme).sort((u,v)=>v.score-u.score)[0]
 const then=initial?home+'刚落脚时，仓里有 '+initial[1]+' 份粮。':pop
 const past=before?day(before.t)+'，'+before.words:''
 const nowText=g.extinct?'如今，营地已经空了。':(g.tier==='城市'?home+'如今已是一座城。':g.tier==='村落'?home+'如今是个村子。':'')
 const today=d.theme==='tier'||before?.theme==='tier'||d.theme==='end'?'':nowText
 const count=now.n!==start.n&&start.n?'各地人口从 '+start.n+' 人'+(now.n>start.n?'增到 ':'减到 ')+now.n+' 人。':''
 const moment=before&&day(before.t)===day(d.t)?'当天晚些时候':at(d.t,w.t)
 return then+past+moment+'，'+d.words+today+count
}
// The chapter might end long before the present day. Give the whole valley
// its own date and scale, separate from the local story and its consequences.
function today(start,now){
 if(!now.n)return start.n?'河谷起初住着 '+start.n+' 人，如今已无人定居。':'河谷里还没有人家。'
 if(start.n!==now.n)return (start.n?'河谷起初住着 '+start.n+' 人':'起初没有人家')+'，如今有 '+now.n+' 人。'
 if(start.fields!==now.fields)return '河谷有 '+now.n+' 人。田地从 '+start.fields+' 块变为 '+now.fields+' 块。'
 return '眼下河谷住着 '+now.n+' 人。'+(now.stores?'各处粮仓合起来有 '+now.food+' 份粮。':'')
}
export function almanacView(w){
 const a=ongoing(w),now=census(w),rows=a?.chapters||[]
 const chapters=structuredClone(rows).reverse()
 const latest=chapters[0]
 let summary
 if(!a){
  summary='旧记录没有逐次记下转折。'+(now.n?'眼下有 '+now.n+' 人，'+now.fields+' 块田，仓中共有 '+now.food+' 份粮。':'眼下没有人定居。')
 }else if(!now.n){
  const sprout=w.people.find(x=>x.kind==='sprout')
  summary=a.start.n?'当初这里住着 '+a.start.n+' 人，如今已经没有居民。':sprout?(sprout.dead?'最初的豆芽已经死去。':'豆芽还在野地里生活，尚无人定居。'):'这里还没有人定居。'
  if(latest?.kind==='神迹')summary+=latest.body
 }else{
  summary=portrait(w,a,now)
 }
 const {floor,paths}=linkedStories(w,chapters)
 const lead=paths[0]
 const title=lead?.title||(a&&chapters.length>1?'从落脚到今天':latest?.title||'眼前的河谷')
 const overview=lead?today(a.start,now):''
 return {t:w.t,title,summary:lead?.summary||summary,chapters,legacy:!a,paths,floor,overview,review:a?reviewValley(w,a.start,now,floor):null}
}

export function advanceAlmanac(w){collect(w)}
export function touchAlmanac(w){collect(w)}
function collect(w){
 const a=ongoing(w)
 if(!a)return
 const events=w.pending?.length?w.pending:w.events
 let i=events.length
 while(i&&events[i-1].seq>a.seq&&events[i-1].t===w.t)i--
 let best
 const offer=(entry,weight,key,wait=120)=>{
  if(key&&a.cool.some(([k,t])=>k===key&&w.t-t<wait))return
  if(weight>=100){publish(w,a,{...entry,key});return}
  if(w.t-a.recent<(weight>=90?1:weight>=80?2:weight>=60?6:10))return
  if(!best||weight>best.weight)best={...entry,weight,key}
 }
 for(;i<events.length;i++){
  const e=events[i]
  if(e.seq<=a.seq)continue
  a.seq=e.seq
  observe(w,a,e,offer)
 }
 if(a.checked!==w.t){
  a.checked=w.t
  if(w.t%24===0)a.threads=a.threads.filter(row=>w.t-row.t<=288)
  aftermath(w,a,offer)
  if(w.river.glaze)afterRain(w,offer)
 }
 learning(w,a,offer)
 if(best&&a.recent!==w.t)publish(w,a,best)
}
function remember(a,key,e,fields){
 const x={key,p:e.p,t:e.t,...fields}
 const i=a.threads.findIndex(row=>row.key===key)
 if(i>=0)a.threads.splice(i,1)
 // Fast harvests must not evict every embassy still on the road.
 if(a.threads.length>=40){
  const ix=a.threads.findIndex(row=>row.key.startsWith('basket')&&!row.sign||row.key.startsWith('job'))
  a.threads.splice(Math.max(0,ix),1)
 }
 a.threads.push(x)
 return x
}
const prior=(a,key)=>a.threads.findLast(row=>row.key===key)
const anchor=row=>row?{from:row.t,origin:row.p}:{}

// Only declared event types are public. Never copy free-form logs into a
// chapter. A title, place and outcome must be valid on the selected hour.
function observe(w,a,e,offer){
 const d=e.detail||{}
 const clan=e.tribe||0,p=e.p
 const s={p,clan}
 switch(e.type){
  case 'sky':return offer({p:e.p,from:d.start,origin:d.from,kind:'神迹',title:d.title,body:d.body},96)
  case 'omen':case 'impact':case 'law':return miracle(w,a,e,d,offer)
  case 'farm':case 'delivery':case 'harvest':case 'rotation':case 'flock':
   return livelihood(w,a,e,s,offer)
  case 'civic':return village(w,a,e,d,s,offer)
  case 'era':case 'craft':return craft(w,a,e,d,s,offer)
  case 'works':return project(w,a,e,d,offer)
  case 'copper':{
   const who=name(w,e.id),key='copper'+e.id
   if(e.msg?.endsWith('只剩下黑渣。'))remember(a,key,e,{life:e.life})
   if(e.msg?.endsWith('做成了工具上的护箍。')){
    const last=prior(a,key)
    const saved=last?.life===e.life&&!last?.ring?last:null
    offer({...s,...anchor(saved),kind:'技艺',title:who+'炼出了铜',body:(saved?'上次开炉，只剩下黑渣。':'')+who+'炼出山铜，把它做成了护住工具的铜箍。'},84,'copper',240)
    remember(a,key,e,{life:e.life,ring:true})
   }
   const item=e.msg?.match(/第一次用铜箍加固的工具，多带回一份(木料|石料)。$/u)
   if(item){
    const last=prior(a,key)
    offer({...s,...anchor(last?.ring&&last.life===e.life?last:null),kind:'技艺',title:'铜箍派上了用场',body:who+'第一次用上铜箍加固的工具，多带回一份'+item[1]+'。'},88,'useCopper',288)
   }
   break
  }
  case 'discovery':case 'invent':{
   const fact=prior(a,'site'+e.site)
   if(!fact)break
   const tool=e.type==='invent'
   const body='天火落地，坑里留下暗红的碎片。'+name(w,e.id)+(tool?'花掉一份木材，做成了一件辨别方向的工具。':'把铁针放在碎片和石头旁边，只有靠近碎片的那根针动了。')
   offer({...s,...anchor(fact),kind:'神迹',title:tool?'碎片做成了指针':'铁针动了',body},100)
   break
  }
  case 'victory':{
   const winner=d.divine?text(w.river.gods?.[d.winner]?.name):band(w,d.winner)
   if(winner)offer({p,kind:'时代',title:winner+'赢得这一时代',body:'第 '+d.age+' 个时代，'+winner+'靠'+text(d.via)+'取胜。其他人仍在继续自己的生活。'},100)
   break
  }
  case 'death':{
   const x=person(w,e.id)
   if(x?.kind!=='human'&&x?.kind!=='sprout')break
   const loss=w.lost?.findLast(r=>r.t===w.t&&r.id===e.id&&r.life===e.life)
   if(!loss||!['饥饿','口渴','冻伤','中暑','捕食'].includes(loss.cause))break
   const how={饥饿:'没能熬过饥饿',口渴:'渴死了',冻伤:'死于冻伤',中暑:'死于中暑',捕食:'遭到捕食'}[loss.cause]
   const topic=loss.cause==='饥饿'?'有人饿死了':loss.cause==='口渴'?'有人渴死了':name(w,e.id)+'离世'
   offer({...s,kind:'生计',title:x.kind==='sprout'?'豆芽的一生':topic,body:name(w,e.id)+'活了 '+ago(loss.hours)+'，最终'+how+'。'},77,'death'+loss.cause,172)
   break
  }
  case 'commerce':
   if(d.via?.length===3&&d.qty>0){
    const [u,v,x]=d.via.map(id=>band(w,id))
    offer({p,clan:d.to,kind:'往来',title:'商路连起三地',body:u+'的货先到了'+v+'。这回，'+v+'又和'+x+'做成买卖，'+x+'收到了 '+load(d.qty,d.material)+'。'},82,'routes',216)
   }
   break
  case 'age':return newEra(w,e,d,offer)
  case 'apostle':
   if(e.msg?.endsWith('作为使徒。'))offer({...s,kind:'神迹',title:name(w,e.id)+'成为使徒',body:name(w,e.id)+'被选中传递神谕。居民会怎样回应，要看接下来发生的事。'},100)
   break
  case 'birth':{
   const child=person(w,e.id)
   if(child?.kind!=='human')break
   const parents=(child.parents||[]).map(id=>name(w,id)).join('和')
   offer({...s,kind:'立足',title:name(w,e.id)+'出生了',body:(parents?parents+'有了孩子。':'')+name(w,e.id)+'是这里的第 '+(child.generation||1)+' 代人。'},38,'birth',312)
   break
  }
 }
}
// Use the *same* settlements across all periods. A newly qualified town
// cannot be retroactively counted among the original adopters.
function newEra(w,e,d,offer){
 if(!d.to||!d.change)return
 const skill=text(d.change)
 const history=w.river.history?.findLast(x=>x.number===d.from&&x.end===w.t&&x.change===d.change)
 const windows=history?.evidence||[]
 const first=windows[0],last=windows.at(-1)
 const shared=(last?.groups||[]).filter(x=>windows.every(r=>r.groups.some(y=>y.g===x.g&&y.canTeach)))
 const title=skill+'走进日常'
 const result=d.result==='无霸主'?'上个时代没有霸主。':text(d.result)?text(d.result)+'赢得了上个时代。':''
 if(shared.length<2||first.t>=w.t){
  offer({p:e.p,kind:'时代',title,body:'已有多地靠'+skill+'改变了生产或往来。'+result},100)
  return
 }
 const [one,two]=shared
 const pair=band(w,one.g)+'和'+band(w,two.g)
 const before=first.groups.filter(x=>x.g===one.g||x.g===two.g).reduce((sum,x)=>sum+x.units,0)
 const after=one.units+two.units
 const unit={
  农耕:'从田里收粮',石作:'用石器采木采石',航运:'乘船过河',水利:'从水渠灌过的田里收粮',
  畜牧:'收取蛋奶',铜作:'用铜箍加固的工具干活'
 }[skill]
 const times=skill==='航运'?' 人次':skill==='铜作'?' 次':' 份'
 const work=unit?'两地'+unit+'，头一回合计 '+before+times+'，这回有 '+after+times+'。':'两地的货物沿着修好的路送到了仓库。'
 const familiar={农耕:'种田',航运:'摆渡',水利:'引水灌田',铜作:'用铜箍加固工具',石作:'用石器干活',畜牧:'照料牲畜',道路:'走这条路运货'}[skill]
 const body='连续 '+windows.length+' 次清点，'+pair+'都有人'+(familiar||'在用这门手艺')+'，也都有人能教。'+work+result
 const origin=w.civic?.groups[one.g]?.p
 offer({p:w.civic?.groups[two.g]?.p??e.p,from:first.t,origin,kind:'时代',title,body},100)
}
const tasks={伐木者:'砍树',采集者:'采野果',农夫:'种地',牧人:'照看牲畜',运粮人:'运粮',石工:'采石',工匠:'做工具',商旅:'做买卖'}
function village(w,a,e,d,s,offer){
 const k=d.kind,g=band(w,e.tribe),other=band(w,d.other),who=name(w,e.id)
 if(!g)return
 const tell=(title,body,weight=68,key=k,gap=144,source,kind='立足')=>
  offer({...s,...anchor(source),kind,title,body},weight,key,gap)
 if(k==='立族'){
  beat(a,e,'start',who+'和同伴结成了'+g+'部落。',5)
  tell(g+'有了名字',who+'和几位彼此信得过的伙伴在这里结成了'+g+'部落。',84)
 }else if(k==='分工'&&tasks[d.role]&&d.n>1){
  const role=tasks[d.role],key='job'+s.clan
  const old=prior(a,key)
  if(old&&old.role!==role&&old.id!==e.id&&old.t<w.t)
   tell(g+'分头做活',name(w,old.id)+'常去'+old.role+'。后来，'+who+'也有了固定的活，常去'+role+'。',63,'jobs',164,old,'生计')
  if(!old||old.role!==role)remember(a,key,e,{role,id:e.id})
 }else if(['成村','建城','衰退'].includes(k)){
  const vote=(w.pending||[]).find(x=>x.t===w.t&&x.tribe===s.clan&&x.type==='civic'&&Array.isArray(x.detail?.yes)&&['推举','交接'].includes(x.detail.kind))
  const work=(d.roles||[]).slice(0,3).map(r=>tasks[r]).filter(Boolean)
  const how=work.length>=2?'有人'+work.slice(0,-1).join('，有人')+'，也有人'+work.at(-1)+'。':''
  const grain=d.flow?'这一天入了 '+d.flow+' 份粮。':'这一天没收到新粮。'
  const change=k==='衰退'?(d.tier==='村落'?'从城退回了村子':'又成了营地'):k==='建城'?'从村子长成了城':'从营地长成了村子'
  const fall=k==='衰退'
  const jobs=d.roles.length
  const short=fall&&!d.flow?'这一天没有新粮进仓。':
   fall&&d.old==='城市'&&jobs<3?'要维持一座城，至少得有三种行当。眼下只剩 '+jobs+' 种。':
   fall&&d.old==='城市'&&!d.excess?'除去日常用度，仓里已经没有余粮。':
   fall&&d.local<3?'仓边的人已经不足三个。':''
  const body=g+change+'。'+(short||('仓边有 '+d.local+' 人。'+how+grain))+
   (vote?name(w,vote.id)+'得到 '+vote.detail.yes.length+' 人支持，受托管仓。':d.excess?'留足所需，还余 '+d.excess+' 份。':'')
  const detail=fall?short:work.length>=2?'有人'+work[0]+'，也有人'+work[1]+'，当天入仓 '+d.flow+' 份粮。':''
  beat(a,e,'tier',g+change+'。'+detail,9)
  const prev=prior(a,'tier'+s.clan)
  tell(g+(k==='成村'?'成村了':k==='建城'?'长成了城':d.tier==='村落'?'又成了村子':'只剩营地'),body,k==='衰退'?78:92,k+s.clan,160,prev)
  remember(a,'tier'+s.clan,e)
 }else if(k==='建国'&&d.members?.length>=2){
  const bonds=d.members.slice(0,3).map(id=>band(w,id)).join('、')
  beat(a,e,'nation',bonds+'约定一同存粮和守卫家园。',10)
  tell('几地合为一邦',bonds+(d.members.length>3?'等地':'')+'约好一起存粮，合力防守，由'+who+'主持会商。',100,null,0,null,'往来')
 }else if(k==='退出盟约'&&other){
  tell('两地停止共储',g+'和'+other+'原先约好一起存粮。如今这份约定中止了。',76,k,224,null,'往来')
 }else if(k==='离散'){
  beat(a,e,'end','最后的成员已经离开。',10)
  tell(g+'人去营空',g+'最后的成员已经离开，眼下没有人守着这处营地。',96,'散'+s.clan)
 }else if(k==='授徒'){
  const tool=text(w.crafts?.patterns[d.design-1]?.name)||'工具'
  tell('手艺传到'+g,name(w,d.teacher)+'从外地带来做'+tool+'的手艺。'+who+'学了去，亲手做出了同样的工具。',85,k,144,null,'技艺')
 }else if(k==='越界'&&other){
  tell('同一片地，两家人',other+'的'+who+'在'+g+'常去的地方采集。两边为这片地起了争执。',62,k,184,null,'往来')
 }else if(k==='目击'&&other&&d.roots?.length){
  tell(g+'仓边起了争端',g+'有 '+d.roots.length+' 人亲眼看见'+other+'的人取走粮食。'+who+'就在其中。',74,k,120,null,'往来')
 }else if(k==='安置'&&other){
  tell(who+'在'+g+'落脚',who+'从'+other+'迁来，'+g+'接纳了这位新邻居。'+(d.designs?.length?'一起带来的还有 '+d.designs.length+' 门手艺。':''),73,k,168,null,'往来')
 }else if(d.mission){
  const key='trip'+d.mission
  if(k==='提议'){
   const need=Number(e.msg?.match(/主仓短\s*(\d+)\s*粮/)?.[1])||0
   remember(a,key,e,{g:s.clan,need})
   return
  }
  const trip=prior(a,key)
  if(trip&&trip.g!==s.clan)return
  const need=trip?.need?g+'当时还缺 '+trip.need+' 份粮。':''
  const route=other||'邻地'
  const pair=(title,body,war=false,priority=79)=>tell(title,body,priority,k+(trip?.declined?'拒':'')+s.clan,112,trip,war?'战事':'往来')
  if(k==='出发'&&trip){
   trip.sent={...d.cargo};trip.left=w.t
  }else if(k==='拒绝'&&trip){
   trip.declined=true
   if(e.msg?.includes('仓里只够当地用度'))trip.local=true
  }else if(k==='贸易'&&trip){
   trip.swap={paid:load(d.qty,d.give),want:d.want}
  }else if(k==='归营'&&trip){
   const cargo=d.cargo||{},swap=trip.swap
   if(swap&&cargo[swap.want]){
    const arrived=load(cargo[swap.want],swap.want)
    beat(a,e,'deal',who+'从'+route+'换回了 '+arrived+'。',8)
    const time=trip.left!=null?'出门 '+ago(w.t-trip.left)+'后，':'回来时，'
    pair(who+'把货带回来了',need+who+'拿 '+swap.paid+'去'+route+'做买卖。'+time+g+'的仓里实收 '+arrived+'。')
   }else if(trip.declined&&d.kindOf==='换粮'&&!cargo.stock){
    const parcel=Object.keys(trip.sent||{}).find(k=>cargo[k]>0&&cargo[k]===trip.sent[k])
    beat(a,e,'want',who+'从'+route+'回来，没能换到粮。',9)
    pair('没能换到粮',need+who+'去'+route+'换粮，'+(trip.local?'对方只够自用。':'没谈成。')+(trip.left!=null?'离家 '+ago(w.t-trip.left)+'后，':'')+who+'回到'+g+(parcel?'，带回的仍是原来那 '+load(cargo[parcel],parcel):'，并没有带回粮食')+'。',false,83)
   }else if(trip.taken&&cargo.stock){
    pair('夺来的粮入仓了',who+'一行从'+route+'夺走 '+trip.taken+' 份粮。这次回到'+g+'，实收入仓 '+cargo.stock+' 份。',true,86)
   }
  }else if(k==='开战'){
   beat(a,e,'war',g+'与'+route+'开战。',10)
   pair(g+'和'+route+'开战',who+'和武装队到了'+route+'的粮仓。两地就此开战。',true,95)
  }else if(k==='掠夺'&&d.n){
   if(trip)trip.taken=d.n
   pair('仓里的粮被夺走',who+'一行从'+route+'仓里夺走了 '+d.n+' 份粮。这批粮还没到'+g+'。',true)
  }else if(k==='议和'||k==='投降'){
   beat(a,e,'truce',g+'与'+route+'约定停战四天。',10)
   pair('两地约定停战',g+'和'+route+'约好休战四天，前线还得等人去送信。',true,94)
  }else if(k==='结盟'||k==='立约'){
   beat(a,e,'treaty',g+'和'+route+'约好彼此援助。',9)
   pair(g+'与'+route+(k==='结盟'?'结盟':'共储'),g+'和'+route+(k==='结盟'?'约定，遇上难处要彼此援助。':'约好一起存粮，遇到饥荒相互救济，遇袭时共同守卫。'))
  }else if(k==='赈济'&&d.sent>0){
   pair('救济粮送到了',g+'和'+route+'之间的这次救济，实际交付了 '+load(d.sent,'stock')+'。')
  }
 }
}
function livelihood(w,a,e,s,offer){
 const p=e.p,b=w.build[p],who=name(w,e.id)
 const tell=(title,body,weight,key,gap,source,kind='生计')=>
  offer({...s,...anchor(source),kind,title,body},weight,key,gap)
 if(e.type==='farm'&&e.msg?.startsWith('新辟了')&&b?.kind==='field'){
  // A replacement plot is not the one watered by an earlier rainfall.
  for(const marker of a.signs)if(marker.fields?.includes(p))marker.fields=marker.fields.filter(q=>q!==p)
  if(e.id)remember(a,'field'+p,e,{id:e.id,plant:crop(b)})
  if(e.id)tell('新开了一块田',who+'在这里辟了一块'+crop(b)+'田。播种后还得照看，收成要等庄稼熟了才知道。',65,'field',216)
 }else if(e.type==='rotation'){
  remember(a,'field'+p,e,{id:e.id,plant:'豆子',rotated:true})
  tell('麦田换了豆子',who+'在连种过小麦的地里改播豆子。等这茬成熟，再来看能收多少。',70,'rotation',270)
 }else if(e.type==='flock'&&b?.kind==='pen'){
  const lamb=b.animal==='sheep'
  tell(lamb?'羊圈添了小羊':'小鸡出壳了','这处'+(lamb?'羊圈':'鸡舍')+'添了新成员，现在一共有 '+b.flock.length+' 只。',49,'flock',192)
 }else if(e.type==='harvest'){
  // Farm settlements report the amount actually picked. Soil projections and
  // a crop merely ripening also produce events, but do not match this receipt.
  const m=e.msg?.match(/收了 (\d+) 份(豆子|小麦|羊奶|鸡蛋)。$/u)
  if(!m||!b)return
  const plant=m[2],qty=Number(m[1])
  const plot=prior(a,'field'+p)
  const sown=plot?.plant===plant&&plot.t<e.t
  const sign=a.signs.findLast(q=>q.t<e.t&&e.t-q.t<=168&&q.fields?.includes(p))
  const field=b.kind==='field',milked=plant==='羊奶'
  const stow=field?(plant==='豆子'?'收下豆子':'割下小麦'):(milked?'挤到了羊奶':'拾到了鸡蛋')
  const action=who+(field?'从田里收了 ':milked?'挤了 ':'捡了 ')+qty+' 份'+plant+'。'
  if(sign){
   const rain=sign.kind==='rain'
   const opener=rain?'那场雨浇过这块田。':'这块田就在新泉旁。'
   tell(rain?'雨后的收成':'泉边有了收成',opener+ago(e.t-sign.t)+'后，'+action,100,null,0,sign,'神迹')
   // Multiple prayers on the same field do not create multiple harvests.
   for(const x of a.signs)if(x.fields?.includes(p))x.fields=[]
  }else if(sown){
   const first=name(w,plot.id)
   tell(plot.rotated?'改种后收了豆子':stow,first+(plot.rotated?'在这里改种豆子。':'在这里新开了一块'+plant+'田。')+ago(w.t-plot.t)+'后，'+action,74,'reap',175,plot)
   plot.plant=''
  }else tell(stow,action,48,'reap',216)
  remember(a,'basket'+e.id,e,{life:e.life,qty,plant,sign:sign?.kind||''})
 }else if(e.type==='delivery'){
  const picked=prior(a,'basket'+e.id),m=e.msg?.match(/把 (\d+) 份(豆子|小麦|羊奶|鸡蛋)送进粮仓。$/u)
  if(!picked||!m||picked.life!==e.life||picked.plant!==m[2]||e.t<=picked.t||e.t-picked.t>24||b?.kind!=='store')return
  a.threads.splice(a.threads.indexOf(picked),1)
  const g=band(w,b?.clan)
  const garden=picked.sign==='rain'?'那块淋过雨的田':picked.sign==='spring'?'泉边的田':null
  beat(a,e,'start',who+'把 '+m[1]+' 份'+picked.plant+'送进'+g+'粮仓。',6,b?.clan||e.tribe)
  const title=g?g+'仓里添了'+picked.plant:picked.plant+'送进了粮仓'
  const first=who+(garden?'先在'+garden:'先')+'收了 '+picked.qty+' 份'+picked.plant+'。'
  const second=ago(e.t-picked.t)+'后，'+who+'往'+g+'粮仓送进 '+m[1]+' 份'+picked.plant+'。'
  tell(title,first+second,garden?100:72,garden?null:'delivery',212,picked,garden?'神迹':'生计')
 }
}
function learned(who,elder,source,tool){
 if(!elder)return who+'亲手做了'+tool
 if(source==='研究遗物')return who+'对照'+elder+'留下的旧工具，自己做了'+tool
 if(source==='现场观摩')return who+'看过'+elder+'干活，也做出了'+tool
 if(source==='口述')return who+'听'+elder+'讲过做法，也做出了'+tool
 return who+'沿着'+elder+'的做法试制了'+tool
}
function craft(w,a,e,d,s,offer){
 const k=d.kind
 if(!['era','loss','return','use','heir','invent'].includes(k))return
 const what=['徒手','木器','石器'][d.grade],g=band(w,e.tribe),who=name(w,e.id)
 if(!what)return
 const tool=text(w.crafts?.patterns[d.design-1]?.name)||what
 const tell=(title,body,weight,key,source,kind='技艺')=>
  offer({...s,...anchor(source),kind,title,body},weight,key,216)
 if(k==='era'){
  const h=d.heir,last=d.cycles?.at(-1)?.all
  const hand=h?.name&&h?.elder?learned(text(h.name),text(h.elder),h.source,tool)+'，还亲手用上了。':''
  const workers=last?'最近一回，'+last.workers+' 个采木采石的人里有 '+last.users[d.grade]+' 个主要靠'+what+'干活。':''
  beat(a,e,'craft',g+'的木石已有大半靠'+what+'采来。',10)
  tell(g+(d.grade?'普遍用起'+what:'重回徒手劳作'),hand+g+'连续两回都有过半的木石是靠'+what+'采来的。'+workers,100,null,null,'时代')
 }else if(k==='loss'){
  remember(a,'lost'+s.clan+what,e)
  tell(g+'断了'+what+'手艺',g+'已经找不到会做'+what+'的人了。即使还有旧工具，等它们用坏了，谁来做新的？',88,'loss'+s.clan+what)
 }else if(k==='return'){
  tell(g+'又会做'+what+'了',who+'掌握着做'+what+'的办法。'+g+'一度断掉的手艺又有了传人。',91,'return'+s.clan+what,prior(a,'lost'+s.clan+what))
 }else if(k==='invent'){
  const material=d.grade===2?'石料':'木料'
  tell(who+'做出了'+tool,who+'试着用'+material+'做出一件'+tool+'。它好不好用，还得看能不能派上用场。',61,'tool'+d.grade)
 }else{
  const made=w.river.inventions?.findLast(x=>x.id===e.id&&x.life===e.life&&x.serial===d.serial&&['invent','copy'].includes(x.kind))
  const result=e.msg?.endsWith('采木成功')?'砍下了木料':e.msg?.endsWith('采石成功')?'采到了石料':'用上了它'
  const teacher=d.elder&&d.teacher!==d.id?text(d.elder):''
  if(k==='heir'&&teacher)
   tell('手艺传到了后辈','第 '+d.generation+' 代的'+learned(who,teacher,d.source,tool)+'。这回，'+who+'用它'+result+'。',90,'heir'+d.grade,made)
  else if(made)
   tell(tool+'派上了用场',learned(who,teacher,d.source,tool)+'。'+ago(w.t-made.t)+'后，'+who+'拿着它'+result+'。',73,'used'+d.grade,made)
 }
}

const works={铺路:'新路铺好了',修渠:'水渠修好了',拓宽:'窄路拓宽了',架桥:'桥通了',渡船:'渡船开张了',分仓:'多了一座粮仓',迁居:'新住处有了粮仓'}
function project(w,a,e,d,offer){
 if(d.status!=='落成'||!works[d.kind])return
 const j=w.river.works.findLast(x=>x.id===d.work)
 if(!j||j.end!==w.t)return
 const reason={
  '行人常走这里，路面已有车辙':'地上压出了车辙。',
  '仓库离住处太远，送粮要走两趟':'原来的仓库离住处远，送粮得跑两趟。',
  '营地接连缺粮，几家人想换个地方':'营地接连缺粮。'
 }[j.why]||''
 const g=band(w,d.g),who=name(w,e.id)
 const suggestion=({渡船:'开渡船',分仓:'另建粮仓',拓宽:'把路拓宽'})[d.kind]||d.kind
 const outcome=g+(d.kind==='分仓'?'':'的')+works[d.kind]+'。'
 const body=reason+who+'提议'+suggestion+'，'+j.yes.length+' 人赞成，'+j.no.length+' 人反对。'+(j.end>j.t?ago(j.end-j.t)+'后，':'')+outcome
 beat(a,e,'project',outcome,d.kind==='铺路'?4:7,j.g)
 offer({p:e.p,from:j.t,origin:j.p,clan:d.g,kind:'生计',title:works[d.kind],body},d.kind==='铺路'?62:76,d.kind,216)
 // After completion we can follow actual cargo receipts and ferry crossings.
 if(['架桥','铺路','渡船','修渠'].includes(j.kind)){
  const x=w.river.works.lastIndexOf(j)
  add(a.projects??=[],{id:j.id,x,t:w.t,p:j.p},6)
 }
}
function afterRain(w,offer){
 const all=w.river.glaze.zones
 for(const z of all){
  const x=z.turn
  if(x?.t===w.t){
   const short=x.qty-x.expected
   const count=short?(short>0?'多':'少')+(x.style==='meal'?'填饱了 '+Math.abs(amount(short))+' 点肚子':'收了 '+Math.abs(amount(short))+' 份'):'到手的份量相同'
   const lead='落雨过了 '+ago(w.t-z.t)+'，'+text(x.name)+'碰上'+text(x.sign)+'。'
   const pair='按初学时的「'+text(x.formerly)+'」可保住 '+x.prior+'%。这回用「'+text(x.what)+'」保住了 '+x.quality+'%，'+count+'。'
   offer({p:x.p,from:z.t,origin:z.p,kind:'神迹',title:text(x.name)+'换了个手法',body:lead+pair,who:x.id,life:x.life,clan:x.clan,method:x.v,pair:x},100)
  }
  if(z.end===w.t){
   const totals=z.n?'这七天里试过 '+z.n+' 批。拿每批材料跟初学时的办法比，'+z.better+' 批保存得更好，'+z.worse+' 批损耗反而更多。':'这场雨里没有人动过结晶的物产。'
   offer({p:z.p,origin:z.p,from:z.t,kind:'神迹',title:'薄晶消融',body:totals},100)
  }
 }
 if(all.length>1&&all.some((z,i)=>z.end<=w.t&&i<all.length-1))
  w.river.glaze.zones=all.filter((z,i)=>z.end>w.t||i===all.length-1)
}
function miracle(w,a,e,d,offer){
 const p=e.p
 const record=(title,body,link)=>offer({p,...anchor(link),kind:'神迹',title,body},100)
 if(e.type==='omen'){
  const m={kind:d.kind,p,t:e.t}
  if(d.fields?.length)m.fields=d.fields.slice(0,48)
  if(d.kind==='wind'){
   record('纸鸢带来了一份手稿',text(d.from)+'的《'+text(d.title)+'》随风落到 '+d.places.length+' 人手里。每人都可以不采纳，看过以后也可以重写。')
  }else if(d.kind==='flock'){
   record('鸿雁衔粮',d.source.name+'的粮仓拿出了 '+d.bundles+' 份粮，仓里剩下 '+(d.source.stock-d.bundles)+' 份。雁群把口粮放在地上，谁靠近都能捡。')
  }else if(d.kind==='glass'){
   const count=(d.places?.length||0)+(d.fields?.length||0)
   record('一场琉璃雨','一层薄晶裹住了'+(count?count+' 处物产':'雨里的土地')+'。七天里，庄稼、树木和石头的韧性会改变。老办法还管用吗？')
  }else if(d.kind==='rain'){
   const parts=[]
   if(d.deadLand)parts.push(d.deadLand+' 格陨坑又长出了青草')
   if(d.fields?.length)parts.push(d.fields.length+' 块田浇上了水')
   if(d.beans)parts.push('地里长出 '+d.beans+' 丛野果')
   if(d.pasture?.length)parts.push(d.pasture.length+' 处牧草重新长起')
   if(d.refreshed)parts.push(d.refreshed+' 人接雨解渴')
   record(d.deadLand?'陨坑返青':d.fields?.length?'田里下雨了':'一场甘霖','雨落下来，'+parts.join('，')+'。')
   if(d.beans)m.places=d.places.filter(q=>w.items[q]==='bean').slice(0,32)
   if(m.fields||m.places?.length)add(a.signs,m,5)
  }else if(d.kind==='spring'){
   record('地里涌出了泉水','新泉漫开 '+d.water+' 格。'+(d.fields.length?'泉边有 '+d.fields.length+' 块田，往后能借这里的水生长。':'岸边已经可以取水。'))
   add(a.signs,{...m,places:d.places.slice(0,30)},5)
  }else if(d.kind==='ford'){
   record('水分开了','河床上露出一条 '+d.places.length+' 格长的沙洲，两岸之间多了一条步行的路。')
   add(a.signs,{...m,places:d.places.slice(0,24),ends:d.ends},5)
  }
 }else if(e.type==='impact'){
  const x=e.damage||{},loss=[]
  if(x.ruins)loss.push('毁了 '+x.ruins+' 处建筑'+(x.stores?'，其中有 '+x.stores+' 座粮仓':''))
  if(x.losses)loss.push('损失 '+x.losses+' 份存粮')
  if(x.hurt)loss.push(x.hurt+' 个生灵受到冲击')
  record(x.stores?'天火毁了粮仓':'天火落地','陨石砸开了地面，'+(loss.length?loss.join('，')+'。':'')+'坑底留下暗红色的碎片。')
  if(e.site)remember(a,'site'+e.site,e)
 }else if(e.type==='law'){
  const power=w.powers?.findLast(x=>x.op==='climate'&&x.p===p&&e.msg?.startsWith(x.name))
  if(power&&e.msg?.includes('持续')){
   const season=power.temp<0?'寒潮':power.temp>35?'热浪':'温和天气'
   const zone=power.all?'整个世界':'周围 '+power.radius+' 格'
   record(season+'降临',zone+'的气温变为 '+power.temp+'℃。'+(power.end?'这场'+season+'预计持续 '+ago(power.end-w.t)+'。':''))
  }
  const birth=e.msg?.match(/^(\d+) 只(.{1,16})在 \(\d+,\d+\) 一带诞生。$/u)
  if(birth&&text(birth[2]))record('新物种现身','这里多了 '+birth[1]+' 只'+text(birth[2])+'。')
 }
}

function aftermath(w,a,offer){
 // Read actual arrivals. Generic road usage can also be a single footstep,
 // so it is insufficient to claim a complete trip or food delivered.
 for(const q of a.projects||[]){
  const j=w.river.works[q.x]
  if(j?.id!==q.id||j.status!=='落成'||w.t-q.t>144){q.done=true;continue}
  const cargo=j.carriage?.last,cut=j.observations?.at(-1)
  const g=band(w,j.g)
  const note=(title,body,p)=>{
   offer({...anchor(q),clan:j.g,kind:'生计',title,body,p},67,'use'+j.kind,216)
   q.done=true
  }
  if(cargo?.t===w.t&&cargo.n>0){
   const path=j.kind==='架桥'?'新桥':'新路'
   note(path+'上有了货运',g+'修好'+path+'后，'+name(w,cargo.id)+'经这里运货，在仓里交了 '+load(cargo.n,cargo.k)+'。',cargo.depot)
  }else if(j.kind==='渡船'&&j.uses&&j.last===w.t)
   note('渡船载人过河',g+'开通了渡船。'+ago(w.t-q.t)+'后，已经有人坐它到了对岸。',j.p)
  else if(j.kind==='修渠'&&cut?.t===w.t&&cut.qty)
   note('渠边的庄稼熟了',g+'修好的渠给这块田送过水。'+name(w,cut.id)+'从这里收了 '+cut.qty+' 份粮。',cut.p)
 }
 if(a.projects?.length)a.projects=a.projects.filter(q=>!q.done)
 if(!a.signs.length)return
 a.signs=a.signs.filter(q=>(q.fields?.length||q.places?.length)&&w.t-q.t<=168)
 for(const q of a.signs){
  if(q.t>=w.t||!q.places?.length)continue
  const ford=q.kind==='ford',spring=q.kind==='spring'
  const visitor=w.people.find(x=>{
   if(x.dead||x.kind!=='human')return false
   if(ford)return w.tiles[x.p]===3&&q.ends?.includes(x.from)&&q.places.includes(x.p)
   if(spring)return x.act==='饮水'&&x.water>=80&&w.tiles[x.goal]===2&&q.places.includes(x.goal)&&
    Math.abs((x.p&255)-(x.goal&255))+Math.abs((x.p>>8)-(x.goal>>8))===1
   return x.act==='觅食'&&x.p===x.goal&&w.used[x.p]&&q.places.includes(x.p)
  })
  if(!visitor)continue
  const title=ford?'沙洲上有了脚印':spring?'有人来泉边喝水':'雨后有人来摘果'
  const action=ford?'从岸边踏上了新露出的沙洲。':spring?'来到新泉边饮水。':'来到长出野果的地方觅食。'
  const cause=ford?'河水分开':spring?'泉水涌出':'甘霖落下'
  offer({...anchor(q),p:visitor.p,kind:'神迹',clan:visitor.tribe,title,body:cause+' '+ago(w.t-q.t)+'后，'+name(w,visitor.id)+action},100)
  q.places=[]
 }
}
const amount=n=>Math.round(n*10)/10
// The same written method can be tried in several places. Two workers
// using it is public evidence of use, not proof that one taught the other.
function fellowWorker(w,a,x,offer){
 if(!(x.v>1)||!x.id||!cell(x.p))return
 const tried=a.hands??=[]
 const first=tried.find(y=>y.method===x.v)
 if(!first){
  add(tried,{method:x.v,t:x.t,p:x.p,who:x.id,clan:x.clan,task:text(x.kind)},12)
  return
 }
 if(first.who===x.id||first.t>=x.t||first.t+336<x.t)return
 const relative=person(w,x.id)?.parents?.includes(first.who)
 const away=x.clan&&first.clan&&x.clan!==first.clan
 const title=relative?'两代人试了同一个办法':away?'两地试了同一个办法':'又有人试了这招'
 const start=(away?band(w,first.clan)+'的':'')+name(w,first.who)
 const next=(relative?'这家的孩子':away?band(w,x.clan)+'的':'')+name(w,x.id)
 const body=start+'在'+first.task+'时用过这套办法。'+ago(w.t-first.t)+'后，'+next+'也试了它，遇到'+text(x.sign)+'时选了「'+text(x.what)+'」。'
 offer({kind:'学问',title,body,...anchor(first),p:x.p,who:x.id,method:x.v,life:x.life,clan:x.clan},
  relative||away?93:74,relative?'descendant':away?'foreign':'shared',172)
}
function hands(w,a,c,offer){
 if(!c||!c.n||a.batches===c.n)return
 const recent=c.recent.slice(0,c.n-(a.batches||0))
 a.batches=c.n
 for(const x of recent){
  if(x.t!==w.t||!cell(x.p))continue
  fellowWorker(w,a,x,offer)
  // A novice and an experienced worker running the old method are distinct
  // comparisons. The actual worker alone gets food or inventory.
  const revised=x.v>1&&x.formerHand!==x.what
  const old=revised?x.alone:x.prior
  const former=revised?x.formerHand:x.formerly
  const expected=revised?x.priorQty:x.expected
  if(old===x.quality||!former||!x.what)continue
  const benefit=x.quality>old
  const key=(revised?'rewrite':'practice')+(benefit?'gain':'loss')
  if(a.cool.some(([k,t])=>k===key&&w.t-t<120))continue
  const who=x.id?name(w,x.id):band(w,x.clan)?band(w,x.clan)+'的一位居民':'一位居民'
  const meeting=w.river.agency.books?.[x.v]?.evidence
  const trace=revised&&meeting?.size&&meeting.t<w.t
  const history=trace?day(meeting.t)+'，'+meeting.size+' 人交换了经验。':''
  const how=revised?'经验不变，照最早的做法会选':'按初学时的办法会选'
  const lead=history+who+'碰上'+text(x.sign)+(trace?'，照新办法':'，这回')+'选了「'+text(x.what)+'」。'
  const result=how+'「'+text(former)+'」，同一批材料能保住 '+old+'%。这回保住了 '+x.quality+'%。'
  const meal=x.style==='meal',unit=meal?' 点饱腹感':' 份'
  const actual=(meal?'吃下去补了 ':'实际收下 ')+amount(x.qty)+unit
  const diff=Number.isFinite(expected)?expected===x.qty?(meal?'，和原先一样。':'，拿到手的数量没变。'):'，原先预计能得 '+amount(expected)+unit+'。':'。'
  const title=text(x.kind)+(benefit?'损耗少了':'损耗多了')
  if(trace&&x.clan&&expected!==x.qty&&Number.isFinite(expected)){
   const quantity=Math.abs(amount(x.qty-expected))
   const effect=(x.qty>expected?'多':'少')+(meal?'补了 ':'收了 ')+quantity+unit
   if(quantity)beat(a,x,'method',who+'试了大伙商量的办法，'+text(x.kind)+'时比按老办法估算的'+effect+'。',8,x.clan)
  }
  offer({p:x.p,pair:x,...anchor(revised?meeting:null),clan:x.clan,method:x.v,who:x.id,life:x.life,kind:'学问',title,body:lead+result+actual+diff},
   revised?90:benefit?68:72,key,120)
 }
}
function learning(w,a,offer){
 const s=w.river.agency
 if(!s)return
 hands(w,a,s.craft,offer)
 const counts=s.counts
 if(!counts)return
 if(counts.distinct!==a.tried){
  a.tried=counts.distinct
  for(const m of Object.values(s.books||{})){
   const first=m.first,meet=m.evidence
   if(!meet||first?.t!==w.t||first.work||!cell(first.p)||!first.before||!first.after)continue
   if(w.river.play!=='sandbox')continue
   const change=first.redirected?'做的事相同，选的对象却变了。':'照旧办法会选「'+text(first.before)+'」，这回选的是「'+text(first.after)+'」。'
   const lead=meet.size+' 人凑在一起，交换过各自的见闻。有人试了那次商量出来的办法。'
   offer({p:first.p,...anchor(meet),kind:'学问',title:'同一处境，两种选择',body:lead+change+'结果怎样，还要往后看。'},81,'choice',98)
  }
 }
 if(a.written===counts.writes)return
 a.written=counts.writes
 const row=s.journal?.find(x=>x.t===w.t&&x.what==='改写')
 const m=s.books?.[row?.id],meet=m?.evidence
 if(meet&&cell(meet.p)){
  const action=m.exampleChanged?'他们留下几次亲身尝试，供后来人参考。':m.learnChanged&&m.decisionChanged?'他们商量出一套新做法，还改了平时总结经验的方式。':m.learnChanged?'他们试着换个办法总结经验。':'他们商量出一套新做法。'
  const body=meet.size+' 人交换了见闻。'+action+'下一回遇上相似的事，再看谁会照着做。'
  offer({kind:'学问',title:m.exampleChanged?'大家把心得记在了一起':'几个人凑出新主意',body,method:m.id,p:meet.p,...anchor(meet)},64,'writing',144)
 }
}
