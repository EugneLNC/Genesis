import {climate} from './weather.mjs'
import {near,tile,dist} from './web/land.js'
import {log} from './rules.mjs'
const bank=(w,p)=>{
 const reached=new Set([p])
 for(const q of reached){
  if(tile(w,q)>=3&&tile(w,q)<7&&!w.build[q])return q
  for(const n of near(q))if(dist(p,n)<=20)reached.add(n)
 }
}
// Only real shallows and river cells freeze. Preserve the exact authored water
// beneath each tile instead of turning an entire thawed river into deep ocean.
export function ice(w){
 const r=w.river
 if(!r)return
 const climates=w.powers?.filter(p=>p.op==='climate')||[]
 const signature=climates.map(v=>v.id).join(',')+'|'+w.revision+'|'+(w.labSeq||0)
 if(r.freeze===signature)return
 r.freeze=signature
 let thaw=0,freeze=0
 for(const k in r.ice){
  const p=+k
  if(w.tiles[p]===3&&climate(w,p)?.temp<=-12)continue
  if(w.tiles[p]===3){
   if(r.ice[p]<0)delete w.tiles[p]
   else w.tiles[p]=r.ice[p]
   thaw++
  }
  delete r.ice[p]
 }
 if(climates.some(v=>v.temp<=-12))for(let p=0;p<65536;p++){
  const t=tile(w,p)
  if((t!==1&&t!==2)||w.build[p]||!(climate(w,p)?.temp<=-12))continue
  r.ice[p]=w.tiles[p]??-1;w.tiles[p]=3;freeze++
 }
 if(thaw){
  for(const a of w.people)if(!a.dead&&tile(w,a.p)<3){
   const q=bank(w,a.p)
   if(q!=null){a.from=a.p;a.p=q;a.act='回到河岸';a.hp=Math.max(1,a.hp-9)}
  }
  log(w,'冰路消融，'+thaw+' 格水面重新阻隔陆路。',0,'ice',w.focus)
 }
 if(freeze)log(w,'寒潮封住了 '+freeze+' 格水面，河上出现冰路。',0,'ice',w.focus)
 if(thaw||freeze)r.iceVersion=(r.iceVersion||0)+1
}
