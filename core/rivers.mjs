import {beginAlmanac} from './almanac.mjs'
import {startAgency} from './agency-circles.mjs'
import origin from './agency-origin.json' with {type:'json'}
import purposeRoot from './agency-purpose.json' with {type:'json'}
import {beginRains} from './rain.mjs'
import {fresh} from './sim.mjs'
import {beginEpoch} from './epoch.mjs'
import {basin} from './atlas.mjs'
import {meet} from './society.mjs'
import {storyBridge} from './traffic.mjs'
import {bond} from './social.mjs'
import {log} from './rules.mjs'
import {startContest} from './ages.mjs'
import {createGods} from './divinity.mjs'

// Only freshly created worlds take the latest rules. Replays keep the
// revision stored with their opening frame, even after a fork.
export const riverRevision=89
export const modes={sandbox:'自由沙盒',league:'文明竞争',guardian:'守护神对抗'}
export const landscapes={
 banks:['两岸争渡','河谷的木桥只能容一人通行。苍松砍木，芦苇种粮。'],
 delta:['芦洲水网','芦洲被汊河分开，水道尽处还有一条陆路。是绕远，还是合力造船？'],
 steppe:['赤土泉谷','几眼泉水散在旱地里。先到河边开田，还是从泉眼引水？'],
 ridge:['铜岭山口','山口狭窄，石缝里有山铜。炉火要木料，谷外的商旅也要通行。']
}
export const playTitle=w=>modes[w.river?.play]||modes.sandbox
// Test replays may request the historical rules at construction. Selecting
// them after startContest would already have written today's victory rules.
export function openWorld({agency=false,purpose=false,play='sandbox',map='strait',seed=753,n=23,offline=false,guard=1,dual=false,scarce=false,landscape='banks',rainMode='steady'}={},revision=riverRevision){
 if(!Number.isInteger(revision)||revision<1||revision>riverRevision)throw Error('没有这个河谷规则版本')
 if(!Object.hasOwn(modes,play))throw Error('请选择游戏模式')
 if(!['strait','valley','tribe','empty','origin'].includes(map))throw Error('请重新选择地图')
 if(map!=='strait'&&play!=='sandbox')throw Error('文明竞争与守护神对抗请使用两岸争渡开局')
 if(!Object.hasOwn(landscapes,landscape)||map!=='strait'&&landscape!=='banks')throw Error('请重新选择河谷地貌')
 const count=dual?2:3
 if(!Number.isInteger(guard)||guard<1||guard>count)throw Error('请选择一方守护')
 const w=map==='strait'?fresh('tribe',seed,count*8+3):fresh(map,seed,n)
 w.livingHistory=true
 beginEpoch(w,map)
 w.epoch=3;w.origin.play=play
 w.offline=!!offline
 const r=w.river={schema:revision,landscape,iceVersion:0,play,guard:play==='sandbox'?0:guard,map,soil:{},roads:{},works:[],ferries:{},ice:{},fords:[],seq:0,
  versions:{},lessons:[],teams:[],councils:[],inventions:[],tales:[],bonds:[],events:[],failures:[],scarce}
 if(map==='strait'){
  w.title=(dual?'双岸 · ':'')+landscapes[landscape][0]+' · '+modes[play]
  w.people.forEach(a=>{a.stories=[]})
  w.events=[];w.pending=[];w.traffic.points={}
  basin(w,count,bond)
  beginRains(w,rainMode)
  meet(w,w.people,()=>[])
  storyBridge(w,w.focus,true)
  for(const g of Object.values(w.civic.groups))g.next=12
  log(w,landscapes[landscape][1]+(landscape==='banks'?(dual?'':'暮石守着东岸的石坡。')+'谁会先过河？':''),0,'opening',w.focus)
 }else if(w.civic){
  w.civic.fruit=scarce?.43:.97;w.civic.regrow=scarce?108:46
  w.title=(map==='valley'?'初晴河谷':'原始河谷')+(scarce?' · 薄收':' · 丰年')
 }
 startContest(w)
 createGods(w)
 if(revision>=89){
  if(agency&&purpose){r.attention=1;startAgency(w,purposeRoot,{model:purposeRoot.model,protocol:7})}
  else if(agency)startAgency(w,origin,{model:origin.model,protocol:3})
  beginAlmanac(w)
 }
 return w
}
