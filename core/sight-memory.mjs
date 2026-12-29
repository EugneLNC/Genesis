// A shoreline may fill all 60 slots. Keep distinct places and recent first-hand
// observations before duplicate cells of old water. This ranks facts only.
// It may not read unseen terrain, actual stock, intent, or the planned action.
// Sequential within a sight pass. Scratch arrays never enter the world state.
const patch=new Uint32Array(4096),priority=new Uint8Array(256),buckets=new Uint16Array(9)
let scan=0
const block=p=>((p&252)>>2)|((p>>4)&4032)
export function trimSight(a,t){
 const mem=a.memory
 if(mem.length<=60)return
 if(++scan>0xffffffff){patch.fill(0);scan=1}
 buckets.fill(0)
 // Live sight has precedence even if the corresponding fact is old in the list.
 for(const m of mem)if(m.k==='water'&&m.t===t&&!m.source)patch[block(m.p)]=scan
 // 60 remembered facts plus at most 85 cells with two facts apiece.
 const ranks=mem.length<=priority.length?priority:new Uint8Array(mem.length)
 for(let i=mem.length-1;i>=0;i--){
  const m=mem[i],now=m.t===t&&!m.source
  let rank
  if(now)rank=m.k==='water'?6:m.building==='store'||m.k==='bean'?8:7
  else if(m.k==='water'){
   const k=block(m.p)
   rank=patch[k]===scan?0:3
   patch[k]=scan
  }else if(m.building==='store')rank=5
  else rank=m.t<t-12?1:m.source?2:4
  ranks[i]=rank;buckets[rank]++
 }
 let remove=mem.length-60,cut=0
 while(remove>buckets[cut])remove-=buckets[cut++]
 let kept=0,last
 for(let i=0;i<mem.length;i++){
  if(ranks[i]<cut||ranks[i]===cut&&remove>0){
   if(ranks[i]===cut)remove--
   last=mem[i]
  }else mem[kept++]=mem[i]
 }
 mem.length=kept
 return last
}
