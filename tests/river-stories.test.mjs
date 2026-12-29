import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {deserialize} from 'node:v8'
import {DatabaseSync} from 'node:sqlite'
import {fileURLToPath} from 'node:url'
import {expandState} from '../core/archive-codec.mjs'
import {readNotes,frameBytes} from '../core/ledger-codec.mjs'
import {castOmen} from '../core/omens.mjs'
import {step} from '../core/sim.mjs'
import {log} from '../core/rules.mjs'
import {openWorld} from '../core/rivers.mjs'
import {almanacView,touchAlmanac} from '../core/almanac.mjs'
import {linkedStories} from '../core/river-stories.mjs'
import {riverPage} from '../core/river-view.mjs'

const make=(options={},schema=89)=>openWorld({seed:750,play:'league',offline:true,agency:false,...options},schema)
function run(w,hours){
 const notes=[]
 for(let i=0;i<hours;i++){
  w.pending=[]
  step(w)
  notes.push(...w.pending)
 }
 return notes
}
const points=path=>path.beats.map(b=>[b.t,b.p])
const times=path=>path.beats.map(b=>b.t)
const pathOf=(w,kind)=>almanacView(w).paths.find(p=>p.kind===kind)
function verify(w,page){
 assert.ok(page.paths.length<=6)
 if(page.paths.length){
  const first=page.paths[0]
  assert.equal(page.summary,first.summary)
  assert.equal(page.title,first.title)
 }
 for(const path of page.paths){
  assert.ok(path.beats.length>=2&&path.beats.length<=7)
  let previous=-1
  for(const b of path.beats){
   assert.ok(Number.isInteger(b.t)&&b.t>previous&&b.t>=page.floor&&b.t<=w.t)
   assert.ok(Number.isInteger(b.p)&&b.p>=0&&b.p<65536)
   assert.equal(b.chapter,path.title)
   assert.ok(b.heading&&b.text&&b.face&&b.event)
   assert.match(b.tone,/^[0-9a-f]{6}$/u)
   assert.doesNotMatch(b.heading+b.text+b.aside+path.summary,/[;:；：]|undefined|NaN|参数|策略|触发|日志|判定|采样|权重|版本号/u)
   previous=b.t
  }
  assert.equal(previous,path.t)
  assert.equal(path.p,path.beats.at(-1).p)
  for(const id of path.links)assert.ok(page.chapters.some(x=>x.id===id))
 }
}

test('the book is generated on request and a declined shipment returns goods, not grain',()=>{
 const w=make()
 const events=run(w,107)
 assert.equal(almanacView(w).paths.some(p=>p.title.includes('没能换到粮')),false)
 events.push(...run(w,1))
 const before=JSON.stringify(w),page=riverPage(w,{page:'河谷纪事'}).story
 assert.deepEqual(page,almanacView(w))
 verify(w,page)
 const x=page.paths[0]
 assert.equal(x.kind,'往来')
 assert.match(x.summary,/苍松.*缺 9 份粮.*阿枫.*2 份木料.*芦苇.*只够自用.*没能换到粮/u)
 const exact=['提议','出发','拒绝','归营'].map(kind=>events.find(e=>e.detail?.kind===kind&&e.detail.mission===1))
 assert.deepEqual(points(x),exact.map(e=>[e.t,e.p]))
 assert.match(x.beats.at(-1).aside,/2 份木料/u)
 assert.doesNotMatch(x.summary,/换回.*粮|粮入了仓/u)
 const road=page.paths.find(p=>p.kind==='生计')
 assert.equal(road.beats.length,4)
 assert.match(road.beats[2].text,/带着 3 份粮/u)
 assert.match(road.beats[3].text,/送到了仓库/u)
 assert.equal(JSON.stringify(w),before)
 x.beats.at(-1).text='changed outside'
 assert.equal(JSON.stringify(w),before)
 assert.doesNotMatch(almanacView(w).paths[0].beats.at(-1).text,/changed/u)
})

test('names cannot join separate couriers or settlements, missing and unconfirmed trips stay absent',()=>{
 const w=make()
 run(w,108)
 const journey=w.river.teams[0]
 w.civic.groups[1].name=w.civic.groups[2].name='河口'
 w.people[1].name=w.people[4].name='阿云'
 const path=pathOf(w,'往来')
 assert.match(path.summary,/河口（118，122）.*阿云（5 号）.*河口（122，136）/u)
 assert.deepEqual(path.clans,[1,2])
 const witness=journey.received
 journey.received={id:2,how:'亲自回营'}
 assert.equal(pathOf(w,'往来'),undefined)
 journey.received=witness
 journey.unconfirmed=true
 assert.equal(pathOf(w,'往来'),undefined)
 journey.unconfirmed=false
 journey.returned=false
 assert.equal(pathOf(w,'往来'),undefined)
})

test('older, empty and forked worlds never manufacture a scene or change a replay',()=>{
 for(const [map,schema] of [['strait',88],['empty',89],['origin',89]]){
  const w=make({map,play:'sandbox'},schema),before=JSON.stringify(w),page=almanacView(w)
  assert.equal(page.paths.length,0)
  assert.ok(page.summary)
  assert.equal(JSON.stringify(w),before)
 }
 const w=make()
 run(w,108)
 w.parent={world:9,t:77}
 const page=almanacView(w)
 assert.equal(page.floor,77)
 assert.ok(page.chapters.some(c=>c.t<77))
 assert.equal(page.paths.some(x=>x.title.includes('没能换到粮')),false)
 verify(w,page)
 w.origin={source:{t:108}}
 assert.deepEqual(almanacView(w).paths,[])
})

test('a miracle is followed only to actual harvest, with an unambiguous source on the map',()=>{
 const w=make({map:'valley',play:'sandbox'})
 const p=124*256+124
 const e=castOmen(w,{op:'omen',kind:'rain',p,radius:5})
 touchAlmanac(w)
 assert.equal(pathOf(w,'神迹'),undefined)
 const events=run(w,2)
 const harvest=events.find(n=>n.type==='harvest'&&e.detail.fields.includes(n.p))
 const page=almanacView(w)
 verify(w,page)
 const path=page.paths[0]
 assert.equal(path.kind,'神迹')
 assert.deepEqual(points(path).slice(0,2),[[e.t,p],[harvest.t,harvest.p]])
 assert.match(path.summary,/浇上了水.*收了/u)
 const other={...page.chapters.find(c=>c.id===path.links[0]),id:100}
 const spring={...other,title:'地里涌出了泉水'}
 const joint=linkedStories(w,[...page.chapters,spring])
 assert.deepEqual(joint.paths.find(x=>x.kind==='神迹').links,path.links)
 const ambiguous=linkedStories(w,[...page.chapters,other])
 assert.ok(!ambiguous.paths.some(x=>x.kind==='神迹'))
})

test('the needle observation and invention are linked only to their own impact site',()=>{
 const w=make({play:'sandbox'})
 const add=(t,type,p,site)=>{
  w.t=t
  w.pending=[]
  const e=log(w,'私人想法',type==='impact'?0:1,type,p)
  e.site=site
  touchAlmanac(w)
 }
 add(1,'impact',12000,31)
 add(9,'discovery',12001,31)
 add(10,'impact',12100,32)
 add(13,'discovery',12101,32)
 add(18,'invent',12002,31)
 const story=pathOf(w,'神迹')
 assert.deepEqual(points(story),[[1,12000],[9,12001],[18,12002]])
 assert.match(story.beats[1].text,/铁针/u)
 assert.match(story.beats[2].text,/辨别方向/u)
 assert.doesNotMatch(JSON.stringify(story),/私人想法/u)
})

test('identical amounts harvested twice by one person are not interchangeable receipts',()=>{
 const w=make()
 run(w,61)
 const page=almanacView(w)
 const cut=page.paths.find(p=>p.title==='这块田的收成')
 const delivery=page.paths.find(p=>p.title==='送到仓里的豆子')
 assert.deepEqual(times(cut),[3,40])
 assert.deepEqual(times(delivery),[59,61])
 assert.equal(cut.beats[1].p,delivery.beats[0].p)
 assert.match(cut.summary,/阿云.*阿宁.*3 份豆子/u)
 assert.match(delivery.summary,/阿宁.*3 份豆子.*阿宁.*3 份豆子/u)
 assert.doesNotMatch(cut.summary,/送进/u)
})

test('war, captured food and food delivered home are traced to one party, never a neighbouring mission',()=>{
 const w=make({play:'guardian'})
 const event=(t,kind,place,mission=7,extra={})=>{
  w.t=t
  w.pending=[]
  const e=log(w,'不可见的私事',1,'civic',w.tribes[place].p)
  e.tribe=1
  e.detail={kind,mission,kindOf:'出征',other:2,...extra}
  touchAlmanac(w)
 }
 event(20,'提议',1)
 event(22,'出发',1)
 assert.equal(pathOf(w,'战事'),undefined)
 event(40,'开战',2)
 assert.match(pathOf(w,'战事').summary,/苍松与芦苇开战/u)
 assert.doesNotMatch(pathOf(w,'战事').summary,/抢|夺|收入/u)
 event(44,'掠夺',2,7,{n:6})
 event(54,'归营',1,8,{cargo:{stock:3}})
 assert.doesNotMatch(pathOf(w,'战事').summary,/实收/u)
 event(58,'归营',1,7,{cargo:{stock:4}})
 const path=pathOf(w,'战事')
 assert.deepEqual(times(path),[22,40,44,58])
 assert.match(path.summary,/夺走 6 份粮.*实收 4 份/u)
 assert.doesNotMatch(JSON.stringify(path),/3 份|不可见/u)
})

// These are regression checks on the shipped historical recording, never
// a saved game or a generated database. No writable SQLite handle is opened.
const file=fileURLToPath(new URL('../showcase/dawn.sqlite',import.meta.url))
function gallery(title,fn){
 test(title,{skip:!existsSync(file)},()=>{
  const db=new DatabaseSync(file,{readOnly:true})
  try{
   const load=id=>deserialize(expandState(db.prepare('select body from worlds where id=?').get(id).body))
   const recorded=(id,b)=>{
    const r=db.prepare('select data,id from frames where w=? and t=? order by id desc limit 1').get(id,b.t)
    assert.ok(r,'missing hour '+b.t+' of '+id)
    const frame=deserialize(frameBytes(db,id,r.id,r.data))
    assert.equal(frame.t,b.t)
    return frame
   }
   const log=(id,topic)=>readNotes(db,id,db.prepare('select f,data from notes where w=? and type=? order by f,seq').all(id,topic))
   fn(load,recorded,log,db.prepare('select id from worlds order by id').all().map(r=>r.id))
   assert.equal(db.prepare('select total_changes() n').get().n,0)
  }finally{db.close()}
 })
}

gallery('all published worlds open every story beat at the recorded hour', (load,recorded,_log,ids)=>{
 assert.ok(ids.length>=4)
 for(const id of ids){
  const w=load(id),before=JSON.stringify(w),page=almanacView(w)
  verify(w,page)
  assert.equal(JSON.stringify(w),before)
  assert.ok(page.paths.length>=3)
  for(const p of page.paths)for(const b of p.beats)recorded(id,b)
 }
})

gallery('the first stone axe, its reproduction and the later interruption are different events', (load,recorded,log)=>{
 const w=load(1),path=almanacView(w).paths[0]
 assert.equal(path.kind,'技艺')
 assert.deepEqual(times(path),[155,165,178,179,230,233,252])
 const events=log(1,'craft').concat(log(1,'era'))
 const labels=['fail','invent','use','watch','copy','heir','era']
 for(const [i,b] of path.beats.entries()){
  const note=events.find(e=>e.t===b.t&&e.p===b.p&&e.detail.kind===labels[i])
  assert.ok(note,'unproven step '+labels[i])
  if(i<6)assert.equal(note.id,i<3?24:33)
 }
 assert.match(path.summary,/阿原.*长柄石斧.*接头松了.*10 小时后.*短柄石斧.*阿禾33.*砍下.*过半/u)
 assert.match(path.beats.at(-1).text,/4 个采木采石的人里有 3 个/u)
 assert.doesNotMatch(path.summary,/断了|没人会做|多数居民/u)
 const other=almanacView(load(4)).paths[0]
 assert.match(other.summary,/第 14 天.*没人会做石器/u)
 assert.equal(other.beats.at(-1).t,318)
 // Same name, person, material and hour are insufficient without this
 // exact teacher's tool and pupil's own serial.
 const copy=w.river.inventions.find(m=>m.id===33&&m.t===230)
 copy.from+=1
 assert.ok(!almanacView(w).paths.some(p=>p.title===path.title))
 copy.from-=1
 copy.life+=1
 assert.ok(!almanacView(w).paths.some(p=>p.title===path.title))
})

gallery('a living former member is not reported dead and independent recovery is not inheritance', (load,recorded)=>{
 const w=load(2),path=almanacView(w).paths[0]
 assert.deepEqual(times(path),[258,259,276,332])
 assert.match(path.summary,/阿草.*短柄石斧.*17 小时.*56 小时.*阿冬独立试出了长柄石斧/u)
 assert.doesNotMatch(path.summary,/传给|死亡|去世/u)
 const b=path.beats[2],a=recorded(2,b).people.find(r=>r[0]===28)
 assert.equal(a[3],'阿草')
 assert.equal(a[4],0)
 assert.equal(a[1],b.p)
 assert.match(b.aside,/还活着/u)
 const fallback=w.river.inventions.find(m=>m.kind==='invent'&&m.t===332&&m.id===7)
 fallback.life++
 assert.doesNotMatch(almanacView(w).paths.find(p=>p.title===path.title).summary,/独立试出/u)
})

gallery('trade dates come from loading and returns, not proposal or a nearby trader', (load,recorded,log)=>{
 const path=pathOf(load(2),'往来'),events=log(2,'civic')
 assert.deepEqual(times(path),[198,206,252,260,306])
 assert.deepEqual(points(path),['提议','出发','归营','出发','归营'].map((kind,i)=>{
  const e=events.find(x=>x.detail.kind===kind&&x.id===2&&x.detail.mission===(i<3?1:2))
  return [e.t,e.p]
 }))
 assert.match(path.beats[2].text,/46 小时后/u)
 assert.doesNotMatch(path.beats[2].text,/54 小时后/u)
 for(const [id,t] of [[1,301],[4,303]]){
  const x=pathOf(load(id),'往来')
  const sale=x.beats.find(b=>b.t===t)
  assert.ok(sale)
  const match=log(id,'civic').find(e=>e.t===t&&e.p===sale.p&&e.detail.kind==='贸易'&&e.id===9)
  assert.equal(match.detail.give,'stock')
  assert.equal(match.detail.want,'stone')
  assert.match(sale.text,/阿木.*3 份粮.*2 份石料/u)
 }
})

gallery('three grain imports and a later stone delivery remain tied to the same person and pair of settlements', (load,recorded,log)=>{
 const w=load(3),path=almanacView(w).paths[0],events=log(3,'civic')
 assert.equal(path.kind,'往来')
 assert.deepEqual(times(path),[66,110,120,211,216,258,314])
 const back=events.filter(x=>x.id===8&&x.detail.kind==='归营'&&x.tribe===1&&x.detail.other===2&&['换粮','易物'].includes(x.detail.kindOf))
 assert.deepEqual(back.map(e=>e.t),[110,156,211,258])
 assert.deepEqual(back.map(e=>e.detail.cargo.stock||0),[2,2,3,0])
 assert.equal(back.at(-1).detail.cargo.stone,2)
 assert.match(path.summary,/苍松.*阿安.*三趟芦苇.*7 份粮.*2 份粮.*2 份石料/u)
 const embassy=events.find(e=>e.id===8&&e.t===314&&e.detail.kind==='归营'&&e.detail.kindOf==='议约')
 assert.deepEqual(embassy.detail.cargo,{})
 assert.ok(events.some(e=>e.detail.kind==='立约'&&e.detail.mission===embassy.detail.mission&&e.t===embassy.t))
 assert.match(path.beats.at(-1).heading,/约定/u)
 assert.match(path.summary,/两地一起存粮/u)
 const onRoad=path.beats.find(b=>b.t===120)
 assert.ok(events.some(e=>e.t===120&&e.p===onRoad.p&&e.detail.kind==='成村'&&e.tribe===2))
 assert.doesNotMatch(onRoad.text,/阿安|谈成/u)
 const town=almanacView(w).paths.find(p=>p.kind==='立足'&&p.clans[0]===1)
 assert.match(town.summary,/第 10 天，阿苔.*收了 3 份小麦/u)
 assert.doesNotMatch(town.summary,/第 10 天，阿冬.*新开/u)
 const declined=almanacView(w).paths.find(p=>p.kind==='立足'&&p.clans[0]===2)
 assert.match(declined.summary,/长成了城.*现在是一个村子/u)
 // The mandate for the stone shipment cannot be attributed to a different life.
 w.lost.push({id:8,life:1,t:214})
 assert.ok(!almanacView(w).paths.some(p=>p.title===path.title))
})

gallery('the letter, the physical batch and its paired estimate are separate, including a losing method', (load,recorded)=>{
 const path=pathOf(load(3),'学问')
 assert.deepEqual(times(path),[88,297,307])
 assert.match(path.beats[0].aside,/AI/u)
 assert.match(path.summary,/阿宁.*阿溪38.*劈短段.*收下 3 份木料.*楔开厚料.*预计能得 1 份木料/u)
 for(const b of path.beats.slice(1)){
  const actor=recorded(3,b).people.find(r=>r[0]===38)
  assert.equal(actor[1],b.p)
 }
 const loss=almanacView(load(4)).paths.find(p=>p.kind==='学问'&&p.t===332)
 assert.equal(loss.beats.at(-1).tone,'ffae96')
 assert.match(loss.summary,/阿宁.*齐腰割.*收下 2 份粮.*兜穗收.*预计能得 3 份粮/u)
 assert.ok(!loss.beats.some(b=>b.aside.includes('AI')))
})

test('the real in-memory game returns an historical page without knowledge from later frames or rewinding live state',async t=>{
 const {Game}=await import('../core/game.mjs')
 const {initialBudget}=await import('../core/ai.mjs')
 let packet
 const g=new Game(':memory:',data=>{packet=data})
 t.after(()=>g.worker.terminate())
 const query=async options=>{packet=null;await g.command(options);return packet}
 Object.assign(g,{cfg:{},budget:initialBudget(),methods:[],synchronous:true})
 await g.db('init')
 await g.commit(make(),null,'',true)
 const start=g.fid
 for(let i=0;i<18;i++)await g.tick(false)
 const first=g.fid,cmd={op:'riverPage',page:'河谷纪事',request:-38}
 const live=(await query(cmd)).riverPage
 assert.equal(live.request,cmd.request)
 assert.ok(live.story.paths.length)
 for(let i=0;i<5;i++)await g.tick(false)
 const now=g.fid
 for(const step of live.story.paths[0].beats){
  const at=(await query({op:'atTime',t:step.t})).past
  assert.equal(at.t,step.t)
 }
 const page=(await query({...cmd,fid:first})).riverPage
 assert.equal(page.fid,first)
 assert.deepEqual(page.story,live.story)
 const opening=(await query({...cmd,fid:start})).riverPage
 assert.equal(opening.story.t,0)
 assert.deepEqual(opening.story.paths,[])
 assert.equal(g.w.t,23)
 assert.equal(g.fid,now)
 assert.equal(g.budget.entries.length,0)
})
