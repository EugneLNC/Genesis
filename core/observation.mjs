import {riverPage,outsider} from './river-view.mjs'
import {atlasBytes} from './atlas.mjs'
import {trafficDetail} from './traffic.mjs'
import {revealed} from './divinity.mjs'
import {familyView} from './demography.mjs'
import {craftsmanship} from './craft.mjs'
import {inner} from './learning.mjs'
import {ties} from './social.mjs'

// Render the same answer on either side of the storage boundary. A historic
// inspection has no access to this hour's thoughts, insight or relationships.
export function observe(w,world,c,thinking){
 const {id,p,op}=c,fid=c.fid||0
 if(op==='riverPage')return {riverPage:{...riverPage(w,c),world,fid}}
 if(op==='atlas')return {atlas:atlasBytes(w)}
 if(op==='traffic'){
  const site=w.epoch&&trafficDetail(w,p)
  return {trafficLog:{site:site||null,p,fid,t:w.t,world}}
 }
 if(op!=='profile')throw Error('不能在历史帧执行操作')
 const a=w.people.find(a=>a.id===id)
 if(!a)throw Error('请选择一名居民')
 if(c.life&&a.life!==c.life)throw Error('这一刻已进入另一次生命，请查看当时的事件记录')
 if(!revealed(w,id,a.life))return {person:outsider(w,a,fid)}
 const pending=!fid&&thinking?.world===world&&thinking.id===id&&thinking.life===a.life?thinking:null
 const {agency,signals,...profile}=a
 return {person:{...profile,family:familyView(w,a),implement:a.tool?craftsmanship(w,a.tool.id):null,
  inner:inner(a,pending),fid,t:w.t,memory:a.memory.length,ties:ties(w,a).slice(0,6)}}
}
