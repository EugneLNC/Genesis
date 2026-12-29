import {stat,statfs} from 'node:fs/promises'
import {dirname} from 'node:path'

// Measure file lengths only. In particular do not open SQLite, scan the save
// directory, hold a WAL reader, or count the read-only source of an exhibit.
async function lengths(path){
 const size=async file=>{
  try{return (await stat(file)).size}
  catch(e){if(e.code==='ENOENT'&&file!==path)return 0;throw e}
 }
 const [main,wal,shm]=await Promise.all([size(path),size(path+'-wal'),size(path+'-shm')])
 return {main,logs:wal+shm,bytes:main+wal+shm}
}
async function available(path){
 try{const disk=await statfs(dirname(path));return disk.bavail*disk.bsize}
 catch{return null}
}

// First-run fallback only, in bytes per simulated hour. Interpolate the
// recorded 20, 160, 500 and 1,000-person field67 runs by total roster size
// (including deaths). At 700 the anchor interval changes from 32 to 96 hours.
const bands=[[0,3000],[23,5000],[266,43000],[699,83000],[700,38000],
 [1060,57000],[2300,107000],[6600,300000]]
function reference(n){
 let i=1
 while(i<bands.length-1&&n>bands[i][0])i++
 const [a,x]=bands[i-1],[b,y]=bands[i]
 return x+(y-x)*(n-a)/(b-a)
}

export class StorageMeter{
 constructor(path,measure=lengths,clock=Date.now){
  this.temporary=!!path?.gallery
  this.path=typeof path==='string'?path:path?.file
  if(this.path===':memory:')this.path=null
  this.measure=measure
  this.clock=clock
 }
 bind(id,t){
  const old=this.run
  if(!old||old.id!==id||t<old.t)this.run={id,t,next:0,history:[],failures:0}
  this.run.t=t
  return this.run
 }
 // One outstanding read per world, with no timers or file reads on hot ticks.
 sample(r){
  if(!this.path)return Promise.resolve(null)
  if(r.pending)return r.pending
  const t=r.t
  r.pending=this.measure(this.path).then(s=>{
   r.failures=0
   const h=r.history
   if(h.at(-1)?.t===t)h.pop()
   h.push({...s,t})
   while(h.length>64||h.length>2&&h[1].t<=t-384)h.shift()
   return h.at(-1)
  }).catch(()=>{r.failures++;return null}).finally(()=>{r.pending=null})
  return r.pending
 }
 observe(id,t,idle){
  if(!this.path)return
  const r=this.bind(id,t),now=this.clock()
  if(r.next>now)return
  r.next=now+(idle&&r.plan?.limit?1000:5000)
  this.sample(r)
 }
 async begin(id,t,addedMB=0){
  if(!Number.isSafeInteger(addedMB)||addedMB<0||!Number.isSafeInteger(addedMB*1e6))throw Error('请输入非负整数 MB，0 表示不限')
  const r=this.bind(id,t)
  // Finish an earlier reading before choosing this plan's own baseline.
  if(r.pending)await r.pending
  const start=await this.sample(r)
  if(!start&&addedMB)throw Error('无法测量本次新增存档，暂不能按容量挂机')
  r.plan=start?{base:start.bytes,limit:addedMB*1e6}:null
  r.next=this.clock()+(addedMB?1000:5000)
 }
 stopReason(id){
  const r=this.run
  if(!r||r.id!==id||!r.plan?.limit)return
  if(r.failures>=2)return '连续两次无法读取存档大小，本次限量挂机已暂停'
  if(r.history.at(-1).bytes-r.plan.base>=r.plan.limit)
   return '存档新增已达 '+r.plan.limit/1e6+' MB，挂机已暂停'
 }
 async report({id,w,preview,rate,speed,paused,idle}){
  const state=w??preview?.state
  const r=this.bind(id,state.t)
  const [s,free]=await Promise.all([this.sample(r),this.path?available(this.path):null])
  if(!s)return {world:id,unavailable:true,memory:!this.path}
  const first=r.history[0],hours=s.t-first.t,growth=s.bytes-first.bytes
  // WAL allocation is bursty. Only extrapolate from a long enough interval
  // that includes at least one normal anchor. Paused time adds no game hours.
  const roster=state.people.length
  const measured=hours>=(roster>=700?96:32)&&growth>0
  const nominal=2*speed
  const pace=!paused&&rate>0?Math.min(rate,nominal):nominal
  const hourly=measured?growth/hours:reference(roster)
  const plan=idle&&r.plan
  return {world:id,...s,temporary:this.temporary,free,hours,growth,measured,
   perMinute:Math.round(hourly*pace*60),limit:plan?.limit||0,
   added:plan?Math.max(0,s.bytes-plan.base):null}
 }
}
