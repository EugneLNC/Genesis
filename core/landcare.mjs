import {hash,near,tile,dist,season} from './web/land.js'
import {consultClouds,readStubble,recordWeather,recordSeed} from './season-school.mjs'
import {hasSky,weatherHarvest} from './rain.mjs'
import {finishWater} from './canals.mjs'
import {terrain,plotReport} from './atlas.mjs'
import {log} from './rules.mjs'
import {chooseGrain,fieldResult,teachWater} from './fieldwork.mjs'

// A few remembered observations, only from harvesting or working with a neighbour.
// Neither the estimated yield nor future rainfall is read from the simulation.
const key=(soil,crop,tired)=>soil+'/'+crop+'/'+Number(tired)
function learn(a,k,rate,t,source){
 const book=a.cultivation??={}
 const entry=book[k]??={n:0,return:0}
 const alpha=entry.n?1/Math.min(5,entry.n+1):1
 entry.return+=alpha*(rate-entry.return);entry.n++
 entry.last=t;entry.by=source
 if(Object.keys(book).length>12){
  const first=Object.keys(book).sort((i,j)=>book[i].last-book[j].last)[0]
  delete book[first]
 }
}
export function teachSoil(w,student,expert){
 const notes=expert.cultivation
 if(!notes||dist(student.p,expert.p)>1||w.t<(student.farmLesson||0)+96)return
 let best
 for(const k in notes){
  const x=notes[k]
  if(x.n<2||x.by!==expert.id||student.cultivation?.[k]||best&&notes[best].n>=x.n)continue
  best=k
 }
 if(!best)return
 learn(student,best,notes[best].return,w.t,expert.id)
 student.farmLesson=w.t
 student.fieldTeacher=expert.id
 if(w.river.schema>=3)teachWater(w,student,expert)
}
export function startCrop(w,a,p,b){
 const soil=terrain(w,p),local=plotReport(w,p),tired=local.stress>=2
 b.stress=local.stress
 const weather=season(w.t)
 const evidence=a.cultivation||{}
 const expected={}
 const experiments=[]
 for(const crop of ['bean','wheat']){
  const record=evidence[key(soil,crop,tired)]
  const base=(local[crop]-1)/(crop==='wheat'?52:32)
  const memory=record?Math.min(.78,.28+.14*record.n):0
  const lead=crop==='bean'&&(weather==='秋'||a.food<60||tired||soil===10&&!local.canal)?.026:0
  const interest=record?0:a.trait==='探索'?.045:.006
  expected[crop]=memory*(record?.return||0)+(1-memory)*base+lead+interest+hash(w.seed+a.id,w.t,p+(crop==='bean'?44:88))*.018
  if(record)experiments.push(record)
 }
 const crop=expected.wheat>expected.bean?'wheat':'bean'
 const why=experiments.length?'参考曾经收过的庄稼':tired&&crop==='bean'?'麦地变瘦，轮种豆子':crop==='bean'?weather==='秋'?'赶在入冬前收一茬':'先种成熟快的豆子':local.manure?'圈舍近，借肥种麦':local.canal?'有渠灌溉，值得等麦熟':'趁地力充足种小麦'
 b.growing={by:a.id,t:w.t,soil,stress:local.stress,why,water:local.canal}
 b.crop=crop
 if(hasSky(w))consultClouds(w,a,p,b,local)
 if(w.river.schema>=3)chooseGrain(w,a,b,local)
 if(hasSky(w))recordSeed(w,a,p,b)
 if(tired&&b.crop==='bean'){
  const s=w.farmStats;s.rotations=(s.rotations||0)+1
  if(s.rotations<=3||s.rotations%100===0)log(w,a.name+'在连种过小麦的田上改播豆子，留地力给下一茬。',a.id,'rotation',p)
 }
}
export function reapCrop(w,p,b){
 const site=plotReport(w,p)
 const amount=site[b.crop]
 b.stock=amount
 b.last={t:w.t,crop:b.crop,n:amount,by:b.growing?.by||b.by,span:w.t-(b.growing?.t??w.t),stress:site.stress,
  canal:site.canal,manure:site.manure,mulch:site.mulch}
 if(hasSky(w)){weatherHarvest(w,b);recordWeather(w,p,b)}
 if(w.river.schema>=13)finishWater(w,p,b,terrain(w,p))
}
export function closeCrop(w,a,p,b,gleaned=false){
 const last=b.last
 if(!last||last.done!=null)return
 last.done=w.t;last.reaper=a.id
 if(gleaned)last.gleaned=true
 else{
  if(hasSky(w))readStubble(w,a,p,b)
  if(w.river.schema>=3)fieldResult(w,a,p,b)
  const rate=(last.n-1)/Math.max(20,last.span)
  learn(a,key(terrain(w,p),last.crop,last.stress>=2),rate,w.t,a.id)
 }
 const replanted=last.crop==='bean'
 b.stress=Math.max(0,Math.min(3,last.stress+(replanted?-2:1)-Number(last.manure)))
 b.end=w.t
}
export function findSite(w,a,store,sites){
 let score=-Infinity,best
 for(const p of sites){
  const s=plotReport(w,p),id=terrain(w,p)
  const river=near(p).some(q=>tile(w,q)<3)
  const farm=x=>a.cultivation?.[key(id,x,false)]?.return||0
  const v=Math.max(s.wheat,s.bean*1.3)+Number(river||s.canal)+.2*s.workers-.28*dist(p,store.p)+Math.max(farm('wheat'),farm('bean'))*10
  if(v>score){score=v;best=p}
 }
 return best
}
