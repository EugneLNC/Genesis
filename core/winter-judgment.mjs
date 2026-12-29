// Learn when to put a tool away. The learner receives one resident, an
// observed blow, or the open/closed state of a bank in sight. No seed,
// unseen fish, hidden ice thickness, alternative simulation or other minds.
const hold=(list,row,n=6)=>{list.push(row);if(list.length>n)list.shift()}
const state=a=>a.hand?.iceHunt?.life===a.life?a.hand.iceHunt:null
const journal=a=>{
 const j=state(a)?.judgment
 return j?.life===a.life?j:null
}
const empty=life=>({life,v:0,clauses:[],edits:[],notes:[],wins:[],losses:[]})
const matches=(clause,x)=>clause.every(k=>x[k])
export const wouldStop=(rows,x)=>rows.some(row=>matches(row,x))
export const stopCode=rows=>'x => '+(rows.map(row=>'('+row.map(k=>'!!x.'+k).join(' && ')+')').join(' || ')||'false')

// Spend time on another strike and estimate further casts using only
// gear at hand and this person's past casting attempts. A hole lasts six
// fishing hours. Never ask whether those casts would actually succeed.
function observe(a,t,d){
 const f=a.fishing?.life===a.life?a.fishing:null
 let n=0,landed=0
 for(const depth of f?.results||[]){
  for(const [k,v] of Object.entries(depth)){
   if(+k&&!f.gear?.[k])continue
   n+=v.n
   landed+=v.ok
  }
 }
 const attempts=Math.min(6,Math.ceil((n+1)/(landed+1)))
 const budget=(1+attempts)*1.1+.5
 const backup=!!a.memory?.some(m=>!m.source&&m.t===t&&(m.k==='bean'||m.k==='house'&&m.stock>0))
 const x={blocked:!d.hit&&!d.chips,slow:!d.hit&&d.chips<=1,last:a.tool?.left===1,
  tight:a.food<budget,backup,bare:!f?.gear?.some(v=>v>0)}
 return {x,budget,attempts,n,landed}
}
function update(j,t,why,x,next){
 const old=stopCode(j.clauses),code=stopCode(next)
 if(old===code)return
 j.clauses=next
 const edit={life:j.life,v:++j.v,t,why,old,code,input:x}
 hold(j.edits,edit,5)
 j.firstEdit??=edit
}
function undo(j,t,x,why){
 update(j,t,why,x,j.clauses.filter(c=>!matches(c,x)))
}

// Pick a short rule grounded in both poor progress and opportunity cost.
// "One use left" can qualify an exception, but cannot justify quitting
// on its own. Protect earlier openings and detours which yielded nothing.
const terms=['blocked','slow','last','tight','backup','bare']
const pairs=['blocked','slow'].flatMap(k=>['tight','backup'].map(cost=>[k,cost]))
const hypotheses=pairs.concat(pairs.flatMap(pair=>terms.filter(k=>!pair.includes(k)).map(k=>[...pair,k])))
function consider(j,t,x){
 if(wouldStop(j.clauses,x))return
 const history=[...j.wins,...j.losses]
 const clause=hypotheses.find(c=>matches(c,x)&&!history.some(q=>matches(c,q)))
 if(clause)update(j,t,'冰未开',x,[clause.slice(),...j.clauses.filter(c=>!clause.every(k=>c.includes(k)))].slice(0,4))
}

export function recordCut(a,row){
 const h=state(a)
 if(!h||row.life!==a.life||!row.serial)return
 const j=journal(a)||(h.judgment=empty(a.life))
 const {t,target,serial,chips,hit,opened}=row
 j.last={t,target,serial,chips,hit,opened}
 if(!opened)return
 const {x}=observe(a,t,row)
 hold(j.wins,x)
 undo(j,t,x,'亲手开口')
 const r=j.notes.at(-1)
 if(r&&r.life===a.life&&r.p===target&&r.serial===serial&&!r.meal&&r.t<t&&t-r.t<=168){
  r.opened=t
  r.style=row.style
 }
}
export function recordSupper(a,row){
 const r=journal(a)?.notes.at(-1)
 if(r&&r.life===a.life&&r.p===row.target&&row.ownCut&&row.won&&
   r.opened<row.t&&row.t<=r.opened+6&&!r.meal)r.meal=row.t
}

// Called only after the original winter planner finds a bank it would
// really visit. Declining returns the unmodified ordinary action pipeline.
export function spareTool(a,t,p,open){
 const j=journal(a)
 if(!j||open||!a.tool?.left)return false
 if(j.pending){
  const r=j.notes.at(-1)
  return r.p===p&&r.serial===a.tool.serial&&t<=r.through
 }
 const d=j.last
 if(!d||d.opened||d.serial!==a.tool.serial||d.target!==p||d.t>=t||t-d.t>168)return false
 const view=observe(a,t,d)
 const fresh=d.t===t-1
 if(fresh&&!d.hit&&(view.x.tight||view.x.backup))consider(j,t,view.x)
 if(!wouldStop(j.clauses,view.x))return false
 const r={t,p,fresh,serial:d.serial,at:a.p,life:a.life,v:j.v,food:a.food,wear:a.tool.left,
  evidence:d,view,through:t+view.attempts,before:a.food}
 j.pending=true
 hold(j.notes,r)
 return true
}

// Compare observed satiety, never infer the origin of a gift or even
// whether the food came from the detour. End before crediting a later
// season or another life. The last note is also the pending note, so
// ordinary JSON round trips need no object identity preservation.
export function reviewCut(a,t,revise=true){
 const j=journal(a)
 if(!j?.pending||a.dead)return
 const r=j.notes.at(-1)
 if(r.life!==a.life||t<r.t||t>r.through){delete j.pending;return}
 const recovered=a.food>r.before
 r.before=a.food
 if(!recovered&&t<r.through&&a.tool?.serial===r.serial&&t%672!==671)return
 r.end=t
 r.atEnd=a.p
 r.recovered=recovered
 r.left=a.tool?.serial===r.serial?a.tool.left:0
 if(!recovered&&t===r.through&&revise){
  hold(j.losses,r.view.x)
  undo(j,t,r.view.x,'换路仍饿')
 }
 delete j.pending
}
export function renewJudgment(previous,h,memory){
 if(!previous?.v||memory==='none'){delete h.judgment;return}
 const j=h.judgment=empty(h.life)
 j.v=previous.v
 j.clauses=previous.clauses.map(row=>row.slice())
 if(memory==='all'){
  j.wins=previous.wins
  j.losses=previous.losses
  j.edits=previous.edits
  j.notes=previous.notes
 }
 // Neither a live decision nor an unfinished journey crosses a death.
}
export function viewJudgment(a){
 const j=journal(a)
 if(!j?.v)return
 const note=j.notes.at(-1),last=j.edits.at(-1)
 return structuredClone({v:j.v,life:j.life,code:stopCode(j.clauses),first:j.firstEdit,
  last:last?.life===j.life?last:undefined,note:note?.life===j.life?note:undefined})
}
