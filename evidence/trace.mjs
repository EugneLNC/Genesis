// Rebuild only the archived bankroad session in memory, using Genesis's own
// sandbox, clock, decision and meeting functions. No database or API key.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

export async function replayBank(root,room){
  await import(root+'scripts/offline.mjs')
  const {openWorld}=await import(root+'core/rivers.mjs')
  const {startAgency,nextCircle,dispatchStudy,deliverStudy}=await import(root+'core/agency-circles.mjs')
  const {touchAlmanac}=await import(root+'core/almanac.mjs')
  const {watchChoices}=await import(root+'core/agency.mjs')
  const {step}=await import(root+'core/sim.mjs')
  const {change}=await import(root+'core/learning-study.mjs')
  const {familyView}=await import(root+'core/lesson-families.mjs')
  const {program,amendment,rewrite,decide,checkMethod}=await import(root+'core/agency-methods.mjs')
  const {testHands}=await import(root+'core/workbench.mjs')
  const programs=JSON.parse(readFileSync(new URL('stories/programs.json',root),'utf8'))
  const {seed,landscape,model,protocol}=room
  assert.ok(room.post)
  const w=openWorld({seed,landscape,offline:true,play:'sandbox'})
  startAgency(w,programs[room.program],{model,protocol})
  assert.equal(w.river.agency.books[1].key,room.root)
  const wanted=new Set([0,1,2,3,4,5,6,7,8,9,123,176,181,184,205,214,room.hour,...room.road.lessons.map(e=>e.t)])
  const frames=new Map([[0,structuredClone(w)]])
  const pending=[...room.study]
  const masked=new Map(),changes=[]
  let ticket,checked=0
  // An alternative is evaluated on the *same* input and never written back.
  const stop=watchChoices(w,(a,m,x,actual,resolve)=>{
    if(!masked.has(m.id))return
    const other=resolve(decide(masked.get(m.id),x).pick)
    checked++
    if(['action','target','peer'].some(k=>other[k]!==actual[k]))
      changes.push({t:w.t,name:a.name,v:m.id,from:other.action,to:actual.action})
  })
  try{
    for(let i=1;i<=room.hour;i++){
      w.pending=[]
      step(w)
      assert.equal(w.t,i)
      const e=pending[0]
      if(e&&e.sent===i){
        assert.ok(!ticket)
        const job=nextCircle(w)
        assert.ok(job&&job.n===e.n&&job.t===e.meeting)
        ticket=dispatchStudy(w,job,1)
      }
      if(e&&e.at===i){
        assert.ok(ticket&&Object.hasOwn(programs,e.tag))
        const answer=deliverStudy(w,ticket,1,programs[e.tag],{name:e.model})
        touchAlmanac(w)
        for(const k of ['id','offers','result'])assert.equal(answer[k],e[k])
        pending.shift()
        ticket=undefined
      }
      // Recompute each local update independently from its factual parent.
      for(const e of room.road.lessons.filter(x=>x.t===i)){
        const books=w.river.agency.books,m=books[e.v],b=books[e.parent]
        assert.equal(m.parent,e.parent)
        const {notes,returns}=m.evidence
        const inputs=notes.map(n=>!n.trials?n:{...n,trials:n.trials.map(({spent,...r})=>r)})
        const alt=rewrite(b,inputs,returns)
        const draft=alt?program(alt,b):b
        const candidate=alt&&amendment(b,draft,inputs).changed?draft:b
        assert.equal(candidate.key!==m.key,e.changed)
        if(candidate.key!==m.key){
          checkMethod(candidate,protocol)
          testHands(candidate)
          masked.set(m.id,candidate)
        }
      }
      if(wanted.has(i))frames.set(i,structuredClone(w))
    }
  } finally {stop()}
  assert.equal(pending.length,0)
  assert.deepEqual(JSON.parse(JSON.stringify(change(w,room.opening))),room.results)
  const summary=xs=>xs.map(x=>[x.id,x.parent,x.t,x.altered,x.starts,x.children,x.tried])
  assert.deepEqual(summary(familyView(w)),summary(room.road.summary))
  const counts=new Map()
  for(const c of changes)counts.set(c.v,(counts.get(c.v)??0)+1)
  console.log('masked decisions',changes.length,'/',checked,'by version',Object.fromEntries(counts))
  assert.deepEqual([changes.length,checked],[room.road.changes,room.road.checked])
  assert.deepEqual([...counts],[[78,2],[94,2],[99,48]])
  assert.equal(changes.filter(c=>c.name==='夏安游').length,48)
  assert.equal(changes.filter(c=>c.name==='陶山光').length,4)
  const scene=(key,t=room.hour)=>{
    assert.equal(key,room.key)
    assert.ok(frames.has(t),'Missing snapshot at hour '+t)
    return frames.get(t)
  }
  return {scene,at:Array.from({length:10},(_,i)=>scene(room.key,i))}
}
