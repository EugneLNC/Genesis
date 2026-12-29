// A suspended craft order used to block even bare-handed fishing. A worker
// can learn exceptions from their own unfinished searches and real meals.
// This file never reads fish stocks, changes work orders or grants food.
const notes=a=>a.hand?.shore?.life===a.life?a.hand.shore:undefined
const fresh=a=>({life:a.life,v:0,rows:[],lessons:[],hours:0,meals:0,times:0,returns:0,visits:[]})
const ring=(xs,row,n)=>{xs.push(row);if(xs.length>n)xs.shift()}
// Each row is a conjunction. Store data, never evaluate source from a save.
// The equivalent source shown in the journal is replayed by offline tests.
export const pauseRecipe=rows=>'x => '+(rows.map(r=>'('+r.map(k=>'!!x.'+k).join(' && ')+')').join(' || ')||'false')
export const pauseChoice=(rows,x)=>rows.some(r=>r.every(k=>!!x[k]))
// Offline ablations can freeze everyone or a single person's single life.
// They do not bypass decisions in a live game.
function trial(w,a){
 const opt=w.offline&&w.river?.shoreTrial
 if(typeof opt==='string')return opt
 return opt?.id===a.id&&opt.life===a.life?opt.mode:null
}
function learn(w,a,fields,from){
 const s=notes(a)||(a.hand.shore=fresh(a))
 if(s.rows.some(r=>r.includes(fields[1])))return
 const prior=pauseRecipe(s.rows)
 s.rows=[...s.rows,fields]
 const change={v:++s.v,t:w.t,p:a.p,life:a.life,kind:fields[1],prior,code:pauseRecipe(s.rows),from}
 ring(s.lessons,change,4)
}
export function mayPause(w,a,z,probe){
 if(!(w.river?.schema>=73)||w.fixedRoutines||probe||z.action!=='探索'||a.food>=36||
  a.footmarks?.trip||a.seedTrip||a.suggestion||a.study?.check||z.commitment||z.emergency)return false
 const recent=a.refuge?.life===a.life?a.refuge.attempts?.at(-1):null
 if(recent&&recent.end==null)return false
 const mode=trial(w,a)
 if(mode==='legacy')return false
 const job=a.hand.job,prev=job.hungry
 if(prev){
  delete job.hungry
  // The very next hour, check what was actually done. An obligation,
  // another person's meal or a different life cannot train this rule.
  if(mode!=='held'&&prev.life===a.life&&w.t===prev.t+1&&a.from===prev.p&&a.act==='探索'&&
   prev.stage===job.hours&&a.food<=prev.food&&a.hp<=prev.hp&&(!a.food||a.food<prev.food)&&
   !a.bag&&!notes(a)?.rows.length)learn(w,a,['urgent','visible'],prev)
 }
 if(mode!=='held'&&notes(a)?.rows.length)return true
 job.hungry={life:a.life,t:w.t,p:a.p,stage:job.hours,hp:a.hp,food:a.food}
 return false
}
// The caller already checked a reachable, visible shoal or the resident's
// own dated landing, in the normal order. A memory is not a current catch.
export function shoreChoice(a,visible,p,seen){
 const s=notes(a),input={urgent:a.food<12,visible,earned:!visible}
 if(!s||!pauseChoice(s.rows,input))return
 return {v:s.v,input,p,seen,at:a.p,stage:a.hand.job.hours}
}
export function recordShore(w,z,foodBefore){
 const {a,shorePause:r}=z,s=notes(a),job=a.hand?.job
 if(!r||!s||s.v!==r.v||!job||job.hours!==r.stage)return
 const last=a.fishing?.life===a.life?a.fishing.last:null
 const cast=last?.t===w.t&&last.p===r.p
 const ate=!!(cast&&last.ok&&a.act==='捕到鱼'&&a.food>foodBefore&&!a.bag)
 let row=s.visits.at(-1)
 if(!row||row.end!==w.t-1||row.life!==a.life||row.meal||row.stage!==job.hours||r.input.earned&&!row.returning){
  const task=job.draft||w.crafts?.patterns?.[job.id-1]
  row={t:w.t,life:a.life,at:r.at,p:r.p,stage:r.stage,tool:task?.name||'工具',v:r.v,returning:r.input.earned,
   seen:r.seen,casts:0,missed:0,steps:0,input:r.input,rule:pauseRecipe(s.rows)}
  s.times++
  if(row.returning)s.returns++
  ring(s.visits,row,4)
 }
 row.end=w.t
 row.action=a.act
 row.to=a.p
 s.hours++
 if(a.p!==r.at)row.steps++
 if(cast){
  row.casts++
  if(!last.ok)row.missed++
 }
 if(ate){
  s.meals++
  row.meal=r.p
  if(trial(w,a)!=='sensor'&&!s.rows.some(r=>r.includes('earned'))){
   learn(w,a,['urgent','earned'],{t:w.t,p:r.p,at:a.p,life:a.life,stage:job.hours,method:last.method})
  }
 }
 // Keep the first lesson in action even after the rolling journal fills.
 if(!s.first||s.first.t===row.t&&s.first.life===row.life)s.first={...row}
 if(row.returning&&(!s.firstReturn||s.firstReturn.t===row.t&&s.firstReturn.life===row.life))s.firstReturn={...row}
}
export function viewShorePause(a){
 const s=notes(a)
 if(!s?.v)return
 const {v,hours,meals,times,returns,lessons,visits,first,firstReturn}=s
 return structuredClone({v,hours,meals,times,returns,lessons,visits,first,firstReturn,code:pauseRecipe(s.rows)})
}
export function reviveShore(a,memory){
 if(!a.hand)return
 if(a.hand.job)delete a.hand.job.hungry
 const s=a.hand.shore
 if(!s)return
 if(memory==='all'){s.life=a.life;return}
 delete a.hand.shore
 if(memory==='skills'&&s.v)a.hand.shore={...fresh(a),v:s.v,rows:s.rows.map(fields=>[...fields])}
}
