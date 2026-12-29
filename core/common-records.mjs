// Evidence can travel with the witnesses to a discussion, not between two
// strangers. A memory is a reference to a previous voluntary meeting; the
// person cannot bring notes that the earlier meeting itself only borrowed.
import {dist} from './web/land.js'
const MAX=48
export function recall(w,listeners,current){
 const s=w.river.agency
 const ledger=s.records??=[]
 const here=w.t,heard=new Set(),old=[]
 for(const a of listeners){
  const id=a.agency?.heard
  if(!id||heard.has(id)||old.length>=5)continue
  const row=ledger.find(x=>x.id===id)
  if(!row||here-row.t>120)continue
  heard.add(id)
  for(const r of row.notes){
   if(old.length>=5)break
   const note={...r,age:here-row.t}
   old.push(note)
  }
 }
 if(old.length){
  s.counts.quoted=(s.counts.quoted||0)+1
  s.counts.retold=(s.counts.retold||0)+old.length
 }
 const id=s.meet+1
 const notes=current.filter((_,i)=>listeners[i].agency?.study?.retell!==false)
 if(notes.length){
  ledger.push({t:here,id,notes})
  while(ledger.length>MAX||ledger.length&&here-ledger[0].t>120)ledger.shift()
  for(const a of listeners)a.agency.heard=id
 }
 return old
}

// Opt-in samples of ordinary acts can be shared in the same language as
// craft samples. No names, locations, raw memories or received messages.
export function episodes(rows,context=false){
 const near=n=>Math.round(n/10)*10
 return rows.slice(-3).map(r=>({
  ...(context?{before:{food:near(r.food-r.delta.food),water:near(r.water-r.delta.water),hp:near(r.hp-r.delta.hp),bag:r.bag-r.delta.bag}}:{}),
  act:r.act,changed:r.chosen&&r.chosen!=='照原意'||false,
  hp:r.delta.hp,food:r.delta.food,water:r.delta.water,bag:r.delta.bag,
  wood:r.delta.wood,stone:r.delta.stone,
  ...(typeof r.ok==='boolean'?{ok:r.ok}:{})
 }))
}

export function witness(w,z,initial){
 const m=z.thought
 if(!m||!z.agencyAction||m.life!==z.a.life)return
 const s=w.river.agency
 const a=z.a,act=z.action
 const facts=s.conduct??={counts:{},choices:0,changed:0,examples:[]}
 const occurred=a.act===act&&z.agencyOk!==false
 const report=facts.counts[act]??={attempts:0,observed:0}
 facts.choices++
 if(m.v>1)facts.changed++
 report.attempts++
 if(!occurred)return
 const [before,water,bag,wood,stone]=initial
 let result=''
 if(act==='传信'&&z.agencyOk)result='把消息带给了近邻'
 else if(act==='分食'&&z.agencyOk&&a.bag===bag-1)result='把一份食物递给了身边的人'
 else if(a.food>before)result='吃上了东西，饱食增加 '+Math.round(a.food-before)+' 点'
 else if(a.water>water)result='喝到了水，水分增加 '+Math.round(a.water-water)+' 点'
 else if(a.bag>bag)result='带上了 '+(a.bag-bag)+' 份口粮'
 else if(a.wood>wood)result='带上了 '+(a.wood-wood)+' 份木材'
 else if(a.stone>stone)result='带上了 '+(a.stone-stone)+' 份石料'
 else if(a.p!==a.from&&dist(a.p,a.from)===1)result='走了一格，还在路上'
 if(!result)return
 report.observed++
 const record={t:w.t,name:a.name,p:a.p,id:a.id,life:a.life,act,result,v:m.v}
 // Keep one recent, verifiable outcome of each kind of act. No inference
 // about the fate or motives of the recipient or about long term benefit.
 facts.examples=[record,...facts.examples.filter(x=>x.act!==act)].slice(0,9)
}
