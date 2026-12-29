import {meeting} from './apprentices.mjs'
import {appoint,oracle,contest} from './divinity.mjs'
import {trialWish,personalWish} from './wishes.mjs'
import {log} from './rules.mjs'
import {hash} from './web/land.js'

// The other deity observes public wounds, the map, attendance and its own
// ledger. It pays through the same transaction as the player and cannot vote.
export function rivalTurn(w,apply){
 const r=w.river
 if(!contest(w)||r.play!=='guardian'||r.choice||w.t%60!==12)return
 const g=r.gods[2]
 if(g.power<8||g.aidFailedAt===w.t)return
 const people=w.people.filter(a=>!a.dead&&a.kind==='human'&&a.age>=40)
 const apostle=people.find(a=>a.id===g.apostle&&a.life===g.apostleLife)
 const other=!apostle&&people.find(a=>a.tribe&&a.tribe!==r.guard&&a.id!==r.gods[1].apostle)
 if(!apostle&&!other)return
 // The opponent chooses its strategy from public actions, not private
 // intentions, invisible hunger meters, or the result of a future throw.
 const target=people.filter(a=>a.hp<60||['取粮','负伤撤离','避寒','避暑'].includes(a.act))
  .sort((a,b)=>a.hp-b.hp||a.id-b.id)[0]
 if(!target||w.t-(g.lastAid??-120)<80){
  if(other)appoint(w,other.id,2)
  const ideas=['让粮车先过桥','请告诉他们，如果能议和，就别再打了','请教会河对岸的学徒使用你的工具。']
  if(r.schema>=14){
   const prev=g.oracles.at(-1)
   const time=prev?.order==='让工匠传授手艺'?w.t-prev.t:Infinity
   // Try a new market after a failure instead of always teaching at the ford.
   const meetingPoint=time>=120&&meeting(w,people,g)
   if(meetingPoint&&g.power>=5){
    appoint(w,meetingPoint.who,2)
    oracle(w,ideas[2],meetingPoint.p,2)
    return
   }
  }
  const known=people.find(a=>a.tribe!==r.guard&&a.act.includes('试制'))
  oracle(w,known?ideas[2]:ideas[Math.floor(hash(w.seed,w.t)*3)],known?.p??w.focus,2)
  return
 }
 const wish=personalWish(w,target.p,4,2)
 // A new apostle also costs power. Stage that choice inside the very
 // same copy as the aid, so a rejected preview cannot debit either.
 let result
 try{
  result=trialWish(w,wish,(draft,command)=>{
   if(other)appoint(draft,other.id,2)
   apply(draft,command)
  },2,'弦月的祈愿')
 }catch(e){
  if(!e.message?.startsWith('隔离执行失败 · ')&&e.message!=='请先停用不再需要的规则')throw e
  g.aidFailedAt=w.t
  log(w,'弦月的祈愿未生效，未扣神力。'+e.message,0,'error',target.p)
  return
 }
 if(result.insufficient)return
 result.w.river.gods[2].lastAid=w.t
 // Count the opponent's intervention separately. Player commands must still
 // cancel stale proposals even if a rival also acted during deliberation.
 if(r.schema>=39)result.w.river.rivalChanges=(r.rivalChanges||0)+result.w.gen-w.gen
 // No client state or current JS object identity is part of simulation logic.
 Object.assign(w,result.w)
}
