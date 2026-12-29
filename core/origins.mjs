// One explicitly requested preview. A throwaway opening uses the same
// terrain, starting inventory and resource placement as the actual world.
// Nothing is committed and no actor ever sees these survey results.
import {openWorld} from './rivers.mjs'
import {terrain} from './atlas.mjs'
import {marketSite} from './market-sites.mjs'
import {X,Y,xy,item} from './web/land.js'

const alphabet='0123456789ABCDEFG'
export function startingValley({seed,dual,landscape,rainMode}){
 if(!Number.isSafeInteger(seed)||seed<1||seed>99999999||typeof dual!=='boolean')throw Error('地图种子或聚落数量有误')
 const w=openWorld({seed,dual,landscape,rainMode,offline:true})
 const left=104,top=113,width=49,height=31
 const villages=[]
 let squares='',features=''
 for(let y=top;y<top+height;y++)for(let x=left;x<left+width;x++){
  const p=xy(x,y)
  const what=item(w,p)
  squares+=alphabet[terrain(w,p)]
  features+=what==='tree'?'t':what==='rock'?'s':what==='bean'?'b':' '
 }
 for(let i=1;i<=(dual?2:3);i++){
  const v=w.tribes[i],b=w.build[v.p]
  const {spots}=marketSite(w,v,[]).terrain
  villages.push({id:i,name:v.name,x:X(v.p)-left,y:Y(v.p)-top,stock:b.stock,wood:b.wood,stone:b.stone,
   open:spots.plot?.n||0,trees:spots.wood?.n||0,rocks:spots.stone?.n||0,best:spots.plot?.land||''})
 }
 return {seed,dual,landscape:w.river.landscape,rainMode,width,height,squares,features,villages}
}
