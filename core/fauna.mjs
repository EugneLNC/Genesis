import {dist,near,valid} from './web/land.js'
import {tidyYards} from './farm.mjs'
import {hit} from './review.mjs'
import {log} from './rules.mjs'

// Natural abilities never debit the deity. Only an on-going intervention can
// pay to feed an animal. Pursuit starts from what this individual has seen.
export const markings=['1.1..1.1','121.1211','12221231','.1222221','.12221..','1122111.','121..1..','1.......']
function tally(w,a){
 const rows=w.flocks??={}
 return rows[a.kind]??={flights:0,hatches:0,flames:0,meals:0,ruins:0}
}
export function bloodline(w,a,parents){
 if(!parents.length)return
 const sp=w.species?.[a.kind]
 if(!sp)return
 const ancestor=parents.find(b=>b.origin)
 if(ancestor){a.origin=ancestor.origin;a.divinity=ancestor.divinity}
 tally(w,a).hatches++
}
export function hunt(w,z,sp,walk){
 const {a,prey,target,action}=z
 if(!sp||a.hp<=0||a.dead||a.age<18)return false
 const chasing=action==='捕猎'&&prey&&!prey.dead&&prey.hp>0
 const p=chasing?prey.p:target
 if(!valid(p))return false
 const d=dist(a.p,p)
 if(chasing&&sp.breath&&a.food>10&&d>=2&&d<=4&&(a.nextFire??0)<=w.t){
  const n=Math.max(1,Math.round(sp.attack*.8))
  hit(w,prey,a,n,'吐焰')
  a.breathAt=p;a.act='吐焰';a.nextFire=w.t+8;a.food-=3
  prey.hp-=n;prey.cause='吐焰'
  const b=w.build[p],count=tally(w,a)
  count.flames++
  if(b&&['field','home','store','pen','yard'].includes(b.kind)){
   delete w.build[p];delete w.used[p];w.items[p]=''
   if(b.kind==='pen'||b.kind==='yard')tidyYards(w)
   count.ruins++
   log(w,a.name+'追猎时的火焰烧毁了'+({home:'木屋',store:'粮仓',field:'庄稼',pen:'圈舍',yard:'围栏'}[b.kind])+'。',a.id,'ruin',p)
  }
  if(count.flames<=3||prey.kind==='human')log(w,a.name+'向'+prey.name+'吐焰。',a.id,'flame',p)
  return true
 }
 if(!sp.flight||a.food<5||d<2||(!chasing&&!['逃离','觅食','饮水','取粮','避寒','避暑'].includes(action)))return false
 // Leap at most two cells. Take off and land on land, passing over
 // a marsh, a mountain spur, or one water cell without occupying a ferry.
 for(const via of near(a.p))for(const q of near(via)){
  if(dist(a.p,q)!==2||dist(q,p)!==d-2||!walk(w,q)||w.traffic?.points[q])continue
  a.p=q;a.food-=.45;a.act='飞掠'
  tally(w,a).flights++
  return true
 }
 return false
}
export function fed(w,a){
 if(w.species?.[a.kind])tally(w,a).meals++
}
