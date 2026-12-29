import {crc32} from 'node:zlib'
import {deserialize} from 'node:v8'
import {expandState} from './archive-codec.mjs'
import {observe} from './observation.mjs'
import {riverPage} from './river-view.mjs'
import {fisheryView} from './fishery.mjs'
import {dwelling} from './homes.mjs'

// Optional regional index for the offline gallery. Its identity includes
// the original compressed block, so a missing or damaged source cannot be
// masked by a valid index. Neither ordinary saves nor comparisons use it.
export function mapSource(db,id,fid){
 const source=db.prepare(`select t,checksum,h.data,f.data as frame from frames f join history1 h
  on h.w=f.w and h.f=f.id and h.base=f.id where f.w=? and f.id=?`).get(id,fid)
  ??db.prepare(`select t,checksum,w.body as data,f.data as frame from frames f join sealed_head s
   on s.w=f.w and s.f=f.id join worlds w on w.id=f.w and w.hour=f.t
   join advance a on a.w=f.w and a.f=f.id where f.w=? and f.id=?`).get(id,fid)
 if(source?.data)return {id,fid,t:source.t,sum:source.checksum,block:crc32(source.data),frame:crc32(source.frame)}
}

export function indexedPage(c){
 return c.op==='traffic'||c.op==='riverPage'&&(c.page==='地块'||c.page==='营造')
}

// This is a map, never a playable state. Keep the inputs to survey,
// dwelling, fishing and traffic, without the inhabitants' life histories.
export function mapRecord(w,source){
 if(!w.river||!w.offline||w.t!==source.t)throw Error('地图与离线记录不符')
 const {t,seed,mode,epoch,scars,items,tiles,used,build,fixedRoutines,river:r}=w
 const people=w.people.map(({id,name,p,life,dead,home,kind,duty})=>({id,name,p,life,dead,home,kind,duty}))
 const groups=Object.create(null)
 for(const g of Object.values(w.civic?.groups||{})){
  const {id,p,extinct,emptySince,members,tier,market,claims}=g
  groups[id]={id,p,extinct,emptySince,members,tier,market,claims}
 }
 const civic=w.civic&&{groups,fruit:w.civic.fruit}
 const traffic=w.traffic&&{bridges:w.traffic.bridges,wear:w.traffic.wear,points:w.traffic.points}
 const {schema,play,guard,soil,ferries,ice,roads,works,channels,trails,rain,copper,common,fishing,homes}=r
 const river={schema,play,guard,soil,ferries,ice,roads,works,channels,trails,rain,copper,common,fishing,homes,
  gods:{1:{insights:r.gods[1].insights}}}
 const map={t,seed,mode,epoch,scars,items,tiles,used,build,fixedRoutines,people,civic,traffic,river}
 const ledger=riverPage(w,{page:'营造',p:-1})
 return {edition:1,source,map,ledger}
}

export function mapAnswer({map,ledger,source},query){
 if(!indexedPage(query))throw Error('该页面须查看完整历史')
 if(query.page!=='营造'||query.op!=='riverPage')return observe(map,source.id,query)
 // The ledger is public and independent of the selected location. Fish
 // sightings and the order of nearby homes are specific to this click.
 return {riverPage:{...ledger,request:query.request,fish:fisheryView(map,query.p),
  homes:dwelling(map,query.p,true),world:source.id,fid:query.fid||0}}
}

const lastMap=new WeakMap()
export function galleryAnswer(db,id,fid,query,current){
 if(!indexedPage(query))return
 try{
  const {writes,epoch}=db.prepare('select total_changes() as writes,data_version as epoch from pragma_data_version').get()
  const last=lastMap.get(db)
  if(last?.id===id&&last.fid===fid&&last.writes===writes&&last.epoch===epoch){
   const known=last.entry.deref()
   if(known&&(!current||current.t===known.map.t&&current.seed===known.map.seed))return mapAnswer(known,query)
  }
  const row=db.prepare('select checksum,data from gallery_map where w=? and f=?').get(id,fid)
  if(!row||crc32(row.data)!==row.checksum)return
  const entry=deserialize(expandState(row.data)),source=mapSource(db,id,fid)
  if(!source||entry.edition!==1||Object.keys(source).some(k=>entry.source[k]!==source[k]))return
  if(entry.map.t!==source.t||current&&(current.t!==source.t||current.seed!==entry.map.seed))return
  lastMap.set(db,{id,fid,writes,epoch,entry:new WeakRef(entry)})
  return mapAnswer(entry,query)
 }catch{
  // Always fall back to the verified world, including on older catalogues.
 }
}
