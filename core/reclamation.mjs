// An empty granary is not proof that a village has dispersed. A plot becomes
// visibly unattended only after the last member has left for two whole days.
import {ground,plotReport} from './atlas.mjs'
import {dist,season} from './web/land.js'
import {log} from './rules.mjs'
import {startCrop,closeCrop} from './landcare.mjs'
const farm=b=>b?.kind==='field'||b?.kind==='pen'
export function abandoned(w,b){
 if(!b?.clan||!farm(b)||!(w.river?.schema>=11))return false
 const group=w.civic?.groups[b.clan]
 return !!group?.extinct&&!group.members.length&&w.t-group.emptySince>=48
}
function entry(w,a,b,p,action){
 const r=w.river.common??={events:[],gathered:0,claimed:0,seed:0,timber:0}
 const prev=b.clan,clan=a.tribe||0
 const x={t:w.t,p,id:a.id,name:a.name,action,previous:prev,clan,land:ground(w,p).name,
  kind:b.kind==='field'?b.crop==='bean'?'豆田':'麦田':b.animal==='hen'?'鸡舍':'羊圈'}
 if(action==='拾穗')r.gathered++
 else{r.claimed++;r.seed++;r.timber++}
 r.events.push(x)
 if(r.events.length>48)r.events.shift()
 const text=action==='拾穗'?'从无人照料的'+x.kind+'收取一份口粮':'用一份木料和一份粮食'+action+'了原属'+(w.civic.groups[prev]?.name||'旧村')+'的'+x.kind
 if(action!=='拾穗'||!a.glean?.portions)log(w,a.name+text+'。',a.id,'reclaim',p)
 a.stories.unshift([w.t,text]);a.stories.length=Math.min(18,a.stories.length)
 return x
}
// A recently frequented location is a lead, not a licence to see today’s stock.
export function recallFarm(w,a){
 const s=a.glean
 if(w.fixedRoutines||!s||s.life!==a.life||a.bag||a.guide||a.duty)return
 for(let i=s.sites.length-1;i>=0;i--){
  const m=s.sites[i]
  if(!m.left||m.closed||w.t-m.t>144||dist(a.p,m.p)>16)continue
  if(dist(a.p,m.p)<=(a.sight||4)){
   if(!abandoned(w,w.build[m.p])||!w.build[m.p]?.stock){
    m.closed=w.t
    s.misses++
   }
   continue
  }
  if(a.failedSupply?.p===m.p&&a.failedSupply.until>w.t)continue
  if(!m.first)m.first=w.t
  if(w.t-m.first>=28){m.closed=w.t;continue}
  return {crop:true,glean:true,p:m.p,why:'这里没吃的，回曾经拾穗的'+m.land+'看看'}
 }
}
export function glean(w,a,b,p){
 if(!abandoned(w,b)||a.p!==p||a.bag||a.food>=36||!b.stock||a.dead||a.kind!=='human')return false
 const s=a.glean&&a.glean.life===a.life?a.glean:(a.glean={life:a.life,portions:0,misses:0,returns:0,sites:[]})
 const old=s.sites.find(m=>m.p===p)
 if(old?.first&&!old.closed)s.returns++
 const event=entry(w,a,b,p,'拾穗')
 b.stock--
 a.bag=1
 s.portions++
 s.sites=s.sites.filter(m=>m.p!==p).slice(-3)
 s.sites.push({t:w.t,p,land:event.land,left:b.stock})
 const stats=w.farmStats
 if(b.kind==='field'){
  stats.harvest++
  if(!b.stock){
   closeCrop(w,a,p,b,true)
   b.seeded=false;b.growth=0;b.harvests++
  }
 }else if(b.animal==='sheep')stats.milk++
 else stats.eggs++
 return true
}
function viable(w,a,b){
 if(!a.tribe||a.kind!=='human'||!(a.wood>=1)||!(a.bag>=1)||a.load||a.food<61||a.dead||a.duty||a.guide||!abandoned(w,b)||b.stock)return false
 return b.kind==='field'?!b.seeded&&season(w.t)!=='冬':b.flock.length>0&&b.feed<3
}
export function considerLand(w,a,skip){
 if(!a.tribe||!a.wood||!a.bag||a.load||a.food<61||a.duty||a.guide)return
 let best,score=-Infinity
 for(const m of a.memory){
  if(m.k!=='farm'||m.source||m.t!==w.t||skip?.has(m.p))continue
  const p=m.p,b=w.build[p]
  if(!viable(w,a,b))continue
  const q=ground(w,p)
  let potential=q.name==='牧草坡'?7:3
  if(b.kind==='field'){
   const yields=plotReport(w,p)
   potential=Math.max(yields.bean,yields.wheat)+Number(yields.canal)+Number(yields.manure)
  }
  const tried=a.glean?.life===a.life&&a.glean?.sites?.some(x=>x.p===p)
  const value=potential+(tried?2:0)-dist(a.p,p)*.54-q.march*.4
  if(value>score&&value>0){score=value;best={p,action:b.kind==='field'?'复耕':'接养',
   why:(tried?'这里曾让我填饱肚子。':'')+q.name+'上没人照料，拿木料和余粮试试'}}
 }
 return best
}
export function reclaim(w,a,b,p,action){
 if(a.p!==p||!viable(w,a,b)||action!==(b.kind==='field'?'复耕':'接养'))return false
 const clan=w.civic?.groups[a.tribe]
 if(!clan||clan.extinct||!clan.members.includes(a.id))return false
 const event=entry(w,a,b,p,action)
 b.custody=event
 b.by=a.id
 b.clan=a.tribe
 a.wood--;a.bag--
 if(action==='复耕'){
  startCrop(w,a,p,b)
  b.seeded=true;b.growth=0;b.moisture=Math.max(60,b.moisture)
 }else b.feed++
 return true
}
export function landUse(w,p){
 const b=w.build[p]
 if(!farm(b)||!(w.river?.schema>=11))return
 return {vacant:abandoned(w,b),clan:b.clan,stock:b.stock,claim:b.custody,events:w.river.common?.events.filter(x=>x.p===p).slice(-3)}
}
export function landLedger(w){
 if(!(w.river?.schema>=11))return
 let vacant=0,stock=0
 for(const b of Object.values(w.build))if(abandoned(w,b)){vacant++;stock+=b.stock||0}
 const r=w.river.common
 return {vacant,stock,gathered:r?.gathered||0,claimed:r?.claimed||0,seed:r?.seed||0,timber:r?.timber||0,
  news:r?.events.slice(-8).reverse()||[]}
}
