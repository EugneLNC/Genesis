import {fresh,center} from '../core/sim.mjs'
import {add} from '../core/world.mjs'
import {beginEpoch} from '../core/epoch.mjs'

// Both runs have the same 24 hungry residents, seed and 48 rations. Nothing
// issues a movement or eating order: all decisions come from the live game.
export function trafficFixture(depots=1){
 if(![1,2].includes(depots))throw Error('请选择一座或两座粮仓')
 const w=fresh('empty',750)
 w.title=depots===1?'一仓赈粮':'两仓分流'
 w.offline=true
 w.livingHistory=true
 for(let y=-9;y<=9;y++)for(let x=-9;x<=9;x++){
  const p=center+x+256*y
  w.tiles[p]=4
  w.items[p]=''
 }
 for(let i=0;i<24;i++){
  const a=add(w,'human',center)
  a.food=34
 }
 w.build[center-1]={kind:'store',stock:48/depots,by:0}
 if(depots===2)w.build[center+1]={kind:'store',stock:24,by:0}
 return beginEpoch(w,'empty')
}
