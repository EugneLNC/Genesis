// Workshops are held by actual tool users. The god can point to a market;
// the teacher must hear the message, travel, consent, and still own the tool.
// Pupils judge a visible demonstration against their own working instruments.
import {dist,tile} from './web/land.js'
import {relation} from './social.mjs'
import {ring} from './expedition.mjs'
import {log} from './rules.mjs'

export function betterTool(w,h,d,force){
 if(!d||h.known.includes(d.id)||h.practice[d.id])return false
 const interest=h.last==='rock'?['rock','tree']:['tree','rock']
 for(const job of interest){
  const output=force(d,job)
  if(output<2)continue
  let best=1,upkeep=Infinity
  for(const id of h.known){
   const old=w.crafts.patterns[id-1]
   const q=force(old,job)
   if(q>best){best=q;upkeep=old.time/old.life}
   else if(q===best)upkeep=Math.min(upkeep,old.time/old.life)
  }
  if(output>best||output===best&&d.time/d.life<upkeep-.04)return true
 }
 return false
}
const showing=(a,t)=>a.act==='示范手艺'&&a.tutoring?.until>=t&&a.tool?.wear>0&&a.hand?.practice?.[a.tool.id]
function invite(w,a,other,force){
 if(!showing(other,w.t)||other.dead||other===a)return
 const f=relation(a,other)
 if(f.hate>=25||f.trust<35)return
 const d=w.crafts.patterns[other.tool.id-1]
 if(!betterTool(w,a.hand,d,force))return
 return {d,f}
}
// Curiosity gets a learner to the bench. Only consecutive hours close enough
// to observe the same real tool help a cautious newcomer verify its value.
export function apprentice(w,a,h,nearby,force){
 if(!w.river?.classesUntil||w.t>w.river.classesUntil||a.age<8||h.job||a.guide||a.duty||a.project||
   a.food<51||a.water<39||a.hp<60||a.tutoring?.until>=w.t&&a.act==='示范手艺'||h.lesson?.sponsor)return
 let pick,high=-Infinity
 for(const b of nearby){
  const offer=invite(w,a,b,force)
  if(!offer)continue
  const d=dist(a.p,b.p)
  if(d>(a.sight||4))continue
  const value=(d<=1?60:0)+offer.f.trust-d*3+Number(offer.d.stone>0)*10
  if(value>high){high=value;pick={b,d,offer}}
 }
 if(!pick)return
 const {b,d,offer}=pick
 if(d>1){
  if(a.age<40||a.trait==='储备'&&offer.f.trust<45||a.hand.jobs<1&&a.trait!=='探索')return
  return {action:'去看示范',target:b.p,reason:'看见'+b.name+'在教人用'+offer.d.name+'，走近些看清做法'}
 }
 const old=h.observing
 const fresh=old?.teacher!==b.id||old.life!==b.life||old.serial!==b.tool.serial||old.at!==w.t-1
 const times=fresh?1:old.times+1
 h.observing={teacher:b.id,life:b.life,at:w.t,serial:b.tool.serial,times}
 const need=offer.f.trust>=45?1:a.trait==='储备'?3:2
 if(times<need)return {action:'核实手艺',target:a.p,reason:'不熟悉这位工匠，先再看一遍'}
 return {b,d:offer.d,times}
}
export function witness(w,a,b,d,h,times){
 const u=b.tool
 const sponsor={...b.tutoring,pupil:a.id,learnerLife:a.life,home:a.tribe||0,when:w.t,mentor:b.id,life:b.life,from:b.tribe||0,seenAt:b.p,times}
 h.lesson={id:d.id,teacher:b.id,life:b.life,watch:true,serial:u.serial,chain:u.chain,from:b.tribe||0,
  clue:{stone:!!d.stone,shape:d.wedge},sponsor}
 b.hand.taught=(b.hand.taught||0)+1
 evidence(w,a,sponsor,d,'观摩',u.serial)
 return h.lesson
}
// Each community must supply its own independent pupil. A teacher cannot
// change the score by migrating or by using another person's completed tool.
export function newPupil(w,a,u){
 const b=u.sponsor
 if(!b||w.river.age.gods[b.by]?.pupils?.[a.id])return false
 return !!(a.id===u.maker&&a.life===u.life&&b.learnerLife===a.life&&b.home&&b.from&&a.tribe===b.home&&b.home!==b.from&&b.pupil===a.id&&
  b.mentor!==a.id&&b.mentor===u.teacher&&b.times>=1&&b.when>=b.at&&b.when<=b.until&&b.when<w.t)
}
export function evidence(w,a,b,d,kind,serial){
 const s=w.river.school??={visits:0,made:0,used:0,foreign:0,notes:[]}
 if(kind==='观摩')s.visits++
 if(kind==='再制')s.made++
 if(kind==='应用')s.used++
 if(kind==='异地传承')s.foreign++
 const mentor=w.people[b.mentor-1]
 ring(s.notes,{t:w.t,kind,p:a.p,id:a.id,life:a.life,name:a.name,tribe:a.tribe||0,mentor:b.mentor,master:mentor.name,
  old:mentor.generation,young:a.generation,home:b.home,from:b.from,by:b.by,when:b.when,tool:d.name,design:d.id,serial,oracle:b.source},60)
}
// The rival only reads visible tools, positions, public ages and the
// settlements that already demonstrated results. No private trust or recipes.
export function meeting(w,people,g){
 const r=w.river,past=r.age.gods[g.id]?.book.传人||{}
 let best,score=-Infinity
 const ranked=people.filter(a=>a.tool&&a.tribe&&a.act!=='示范手艺'&&a.id!==r.gods[1].apostle)
 const candidates=ranked.sort((a,b)=>a.generation-b.generation||a.id-b.id).slice(0,32)
 for(const elder of candidates){
  const voice=people.find(b=>b.id!==elder.id&&b.id!==r.gods[1].apostle&&b.tribe===elder.tribe&&dist(b.p,elder.p)<=2&&b.act!=='负伤撤离')
  if(!voice)continue
  for(const b of people){
   if(!b.tribe||b.generation<=elder.generation||elder.tribe===b.tribe||past[b.tribe]||b.act==='负伤撤离')continue
   const home=w.civic.groups[b.tribe]?.p
   const point=home!=null&&dist(home,b.p)<=5?home:b.p
   const km=dist(elder.p,point)
   if(km>23||tile(w,point)<3||tile(w,point)>=7)continue
   const val=30-km+(b.tool?0:5)+(g.apostle===voice.id?1:0)+(w.crafts.patterns[elder.tool.id-1]?.stone?5:0)
   if(val>score){score=val;best={p:point,who:voice.id}}
  }
 }
 return best
}
export function announce(w,a){
 w.river.classesUntil=Math.max(w.river.classesUntil||0,a.tutoring.until)
 log(w,a.name+'愿意带着工具去授艺。学徒要先看示范，再亲自做一件。',a.id,'testimony',a.p)
}
