// The caller pays for a spoken hint before these comparisons can apply.
// This receiver's comparison card has no sender identity, coordinates,
// unobserved stocks or direction. A bad eastern trip is not evidence for west.
const foodKind={'领粮':'store','捕捞':'fish','田牧':'field','采食':'forage'}
const term=t=>Math.floor(t/168)
const cap=6
const keep=(xs,x)=>{xs.push(x);if(xs.length>cap)xs.shift()}
const signs={elapsed:1,range:1,trust:-1,helped:-1,kin:-1,fullness:-1,recent:-1,familiarGround:-1}
// After the question has been paid for, trust has already served to select
// the speaker. Reconsider a *route* by its evidence, not someone's identity.
const proof={elapsed:1,range:1,visits:-1,practice:-1,familiarGround:-1}
const fields=x=>Object.hasOwn(x,'visits')?proof:signs
export function replyFacts(a,s,offer,t,course=false){
 const m=offer.message
 if(!m||m.kind!==offer.offer||!(m.when<t)||term(t)!==term(m.when))return
 const kind=foodKind[m.kind]
 if(typeof kind!=='string')return
 const recent=s.personal.filter(r=>r.kind===m.kind&&term(r.t)===term(t)&&r.ate<t)
 if(course){
  if(!Number.isInteger(m.visits)||m.visits<1)return
  const practiced=s.personal.some(r=>r.kind===m.kind&&r.ate<t)||
   (m.kind==='捕捞'&&a.fishing?.life===a.life&&(a.fishing.missed>0||a.fishing.landed>0))
  // Only the *decision* can carry into the same season next year. The offer
  // must still be from this season, and none of its geography is retained.
  return {term:term(t)%4,kind,elapsed:t-m.when,range:m.local?0:m.distant?2:1,
   visits:m.visits,practice:Number(!!practiced),familiarGround:Number(recent.some(r=>r.land===m.land))}
 }
 return {term:term(t),kind,elapsed:t-m.when,range:m.local?0:m.distant?2:1,trust:offer.trust,
  helped:Number(offer.x.familiar),kin:Number(offer.x.kin),fullness:Math.floor(a.food),
  recent:Number(recent.length>0),familiarGround:Number(recent.some(r=>r.land===m.land))}
}
export function noStronger(now,earlier){
 if(now.term!==earlier.term||now.kind!==earlier.kind)return false
 const frame=fields(earlier)
 return fields(now)===frame&&Object.keys(frame).every(k=>frame[k]*(now[k]-earlier[k])>=0)
}
export function adoption(clauses,x){
 return !clauses.some(c=>noStronger(x,c))
}
// This is the printable form of the same finite predicates. A loaded save
// cannot provide code. Offline checks execute it against the data evaluator.
export function adviceProgram(clauses){
 const rows=clauses.map(r=>[
  'x.term==='+JSON.stringify(r.term),'x.kind==='+JSON.stringify(r.kind),
  ...Object.keys(fields(r)).map(k=>'x.'+k+(fields(r)[k]>0?'>=':'<=')+JSON.stringify(r[k]))
 ].join(' && '))
 return rows.length?'x => !('+rows.map(r=>'('+r+')').join(' || ')+')':'x => true'
}
export function closeAdvice(s,h,t,editable){
 if(!h.facts||!h.done||!h.walk)return
 if(h.ate){
  keep(s.directionsWon??=[],h.facts)
  return
 }
 // An unfinished trip, a personal sighting followed by a missed cast or a
 // meal from somebody else cannot train the direction rule.
 if(!editable||h.saw||h.stopped||h.why!=='仍未吃到'||!(h.steps>=h.reach))return
 const was=s.directionRules||[]
 if(!adoption(was,h.facts))return
 const next=was.filter(r=>(fields(h.facts)===proof||r.term===h.facts.term)&&!noStronger(r,h.facts))
 keep(next,h.facts)
 const overlap=s.directionsWon?.some(x=>noStronger(x,h.facts))
 const before=adviceProgram(was),after=adviceProgram(next)
 s.directionRules=next
 const why=overlap?'相似条件下有成有败，等有更好的依据再动身':
  '上次按说的方向走完一段也没找到。再听到同类消息，先看有哪一点更可靠'
 const row={t,v:++s.v,stage:'听后',why,before,after,x:h.facts,cause:h.t,steps:h.steps}
 s.edits.push(row)
}
