// A resident changes plans frequently. Keep the common slots in the same order
// instead of repeatedly deleting them and turning the hot object into a dictionary.
// No actor references are persisted here. Full saves remain ordinary data objects.
const hot=new WeakSet()
const ready=new WeakSet()
// Use one shared layout, including for the first residents in a restored town.
const slots={
  id:0,kind:'',name:'',p:0,from:0,born:0,age:0,hp:0,food:0,water:0,life:0,start:0,
  parents:undefined,generation:undefined,plans:undefined,priorities:undefined,craft:undefined,trait:undefined,
  memory:undefined,stories:undefined,habits:undefined,skills:undefined,bag:undefined,wood:undefined,stone:undefined,
  axe:undefined,work:undefined,revives:undefined,method:undefined,act:undefined,dir:undefined,policy:undefined,
  links:undefined,hand:undefined,home:undefined,sight:undefined,mind:undefined,intentAt:undefined,goal:undefined,
  recent:undefined,lastGoal:undefined,shortages:undefined,vital:undefined,trail:undefined,labour:undefined,
  effort:undefined,lastAlly:undefined,restUntil:undefined,study:undefined,lastTransit:undefined,service:undefined,
  working:undefined,routine:undefined,role:undefined,lastResult:undefined,familyNote:undefined,cases:undefined,
  votes:undefined,metMate:undefined,partner:undefined,childAt:undefined,care:undefined,nextBirth:undefined,
  youngest:undefined,promised:undefined,built:undefined,march:undefined,warmUntil:undefined,sighting:undefined,
  resupply:undefined,cause:undefined,avoidUntil:undefined,avoidId:undefined,fightAt:undefined,fed:undefined,
  tool:undefined,weapon:undefined,lastScout:undefined,accord:undefined,martial:undefined,serviceRecord:undefined,
  tribe:undefined,load:undefined,jug:undefined,duty:undefined,sent:undefined,arrived:undefined,lastLearn:undefined,
  failedSupply:undefined,supplyTrip:undefined,blows:undefined,construction:undefined,evidence:undefined,commute:undefined,
  gainedWood:undefined,gainedStone:undefined,receipt:undefined,interrupted:undefined,exchange:undefined,withdraw:undefined,
  resume:undefined,suggestion:undefined,religion:undefined,message:undefined,yardPlan:undefined,guide:undefined,project:undefined,
  idea:undefined,reviewing:undefined,reviewAfter:undefined,retracted:undefined,consider:undefined,
  relief:undefined,receipts:undefined,assistedAt:undefined,triedSign:undefined,cultivation:undefined,tillage:undefined,shelterLesson:undefined,farmLesson:undefined,fieldTeacher:undefined,lastSailing:undefined,boatSkill:undefined,
  smith:undefined,refuge:undefined,glean:undefined,boatJob:undefined,sailing:undefined,journey:undefined,lodging:undefined,assistance:undefined,fishing:undefined,wayfinding:undefined,
  crossingLost:undefined,device:undefined,jobPath:undefined,beliefs:undefined,fallback:undefined,
  exploring:undefined,seedTrip:undefined,seedLedger:undefined,dead:undefined,lastStudy:undefined,saw:undefined,scared:undefined,instrument:undefined,mate:undefined,
  // Both are written even on ordinary walks. Appending keys to hundreds of
  // existing fields one resident at a time pushes the entire row into a
  // dictionary. Reserve the two slots together with the rest of the roster.
  agency:undefined,signals:undefined,footmarks:undefined,lastSetback:undefined
}
function arrange(a){
 const b=Object.assign({...slots},a)
 hot.add(b)
 return b
}
export const rosterMember=(w,a)=>ready.has(w.people)?arrange(a):a
// Called only at an ownership boundary (new Game, clone, branch, database
// restore). A local caller never loses the actor it is currently editing.
export function prepareRoster(w){
 if(!w?.river||w.people.length<220||ready.has(w.people))return w
 for(let i=0;i<w.people.length;i++){
  const a=w.people[i]
  if(!a.dead&&!hot.has(a))w.people[i]=arrange(a)
 }
 ready.add(w.people)
 return w
}
export function clearSlot(a,key){
 if(hot.has(a))a[key]=undefined
 else delete a[key]
}

// Keep live residents ordered by their permanent IDs. A short list of unresolved
// ideas also includes residents who died between the question and the reply.
const districts=new WeakMap()
const censusRow=a=>a.kind==='human'
function note(d,a){
 d.scanned++
 if(!a.dead)d.living.push(a)
 if(a.idea)d.ideas.push(a)
 if(censusRow(a)){
  if(a.parents.some(id=>id>0))d.births++
  d.generation=Math.max(d.generation,a.generation)
 }
}
export function indexed(w){
 if(!ready.has(w.people))return
 let d=districts.get(w.people)
 if(!d){
  d={scanned:0,losses:0,deaths:0,births:0,generation:0,living:[],ideas:[]}
  districts.set(w.people,d)
 }
 while(d.scanned<w.people.length)note(d,w.people[d.scanned])
 if(w.lost.length>d.losses){
  d.living=d.living.filter(a=>!a.dead)
  while(d.losses<w.lost.length){
   const e=w.lost[d.losses++],a=w.people[e.id-1]
   if(a?.kind==='human')d.deaths++
  }
 }
 return d
}
export function invalidateRoster(w){districts.delete(w.people)}
export function activeResidents(w){return indexed(w)?.living||w.people.filter(a=>!a.dead)}
