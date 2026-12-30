// Node 24.14.0. The default path reads CSV and public JSON only.
// --trace replays the recorded rule revisions. --all also checks the 36 histories.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const args=process.argv.slice(2)
assert.ok(args.length<=1, 'Usage: node evidence/check.mjs [--trace | --all | repository-directory]')
const mode = args[0]??'--stats'
if (mode.startsWith('-')) assert.ok(['--stats','--trace','--all'].includes(mode),'Unknown option')
const root = mode.startsWith('-') ? new URL('../',import.meta.url).href : pathToFileURL(resolve(mode)+'/').href
const read=(file,base=import.meta.url)=>readFileSync(new URL(file,base),'utf8').replace(/^\uFEFF/,'')
function table(name,fields){
  const [head,...lines]=read(name).trim().split(/\r?\n/)
  assert.equal(head,fields)
  const names=head.split(',')
  return lines.map(line=>{
    const cols=line.split(',')
    assert.equal(cols.length,names.length)
    return Object.fromEntries(cols.map((v,i)=>{
      if(i===0||i===2)return [names[i],v]
      assert.ok(v!==''&&Number.isFinite(+v))
      return [names[i],Number(v)]
    }))
  })
}
const header='terrain,seed,arm,n,kept,quality,stock,cargo,writes,judgments,cases,learns,alone,passed,setback'
const rows=table('starts.csv',header)
const daily=table('daily.csv','terrain,seed,arm,day,n,quality')
const sum=(xs,f=x=>x)=>xs.reduce((s,x)=>s+f(x),0)
const mean=(xs,f)=>sum(xs,f)/xs.length
const names=['blank','personal','shared']
const arms=names.map(a=>rows.filter(x=>x.arm===a))
const [blank,personal,shared]=arms
assert.equal(rows.length,36)
assert.equal(daily.length,504)
assert.equal(new Set(shared.map(x=>x.seed)).size,12)
const days=(r)=>daily.filter(d=>d.seed===r.seed&&d.arm===r.arm)
for(const arm of arms){
  assert.equal(arm.length,12)
  for(const land of ['ridge','banks','steppe','delta'])assert.equal(arm.filter(r=>r.terrain===land).length,3)
  for(const [i,r] of arm.entries()){
    assert.equal(r.seed,shared[i].seed)
    assert.equal(r.terrain,shared[i].terrain)
    assert.equal(Math.round(100*r.kept/r.n)/100,r.quality)
    assert.equal(r.writes,r.judgments+r.cases)
    assert.equal(r.learns,0)
    const track=days(r)
    assert.equal(track.length,14)
    for(const [j,d] of track.entries()){
      assert.equal(d.terrain,r.terrain)
      assert.equal(d.day,j+1)
      assert.ok(d.quality>=0&&d.quality<=100&&d.n>=(track[j-1]?.n??1))
    }
    assert.equal(track.at(-1).n,r.n)
    assert.equal(track.at(-1).quality,r.quality)
  }
  console.log(arm[0].arm,'batches',sum(arm,r=>r.n),'score',mean(arm,r=>r.kept/r.n).toFixed(4),
    'stock',mean(arm,r=>r.stock).toFixed(3),'cargo',mean(arm,r=>r.cargo).toFixed(3))
}
const totals=['n','writes','judgments','cases','learns','passed','setback'].map(k=>sum(shared,x=>x[k]))
assert.deepEqual(totals,[5471,969,580,389,0,248,64])
console.log('n, writes, judgments, cases, learns, wins, losses',totals,'ties',totals[0]-totals[5]-totals[6])
const score=x=>x.kept/x.n
const delta=(a,b,f=score)=>a.map((x,i)=>f(x)-f(b[i]))
const within=shared.map(x=>(x.kept-x.alone)/x.n)
const ups=x=>x.filter(a=>a>0).length
function paired(label,x){
  const n=x.length,avg=mean(x)
  assert.equal(n,12)
  const sd=Math.sqrt(sum(x,z=>(z-avg)**2)/(n-1))
  const h=2.200985160082949*sd/Math.sqrt(n) // t(11), two-sided 95%
  console.log(label,avg.toFixed(4),'CI', (avg-h).toFixed(4),(avg+h).toFixed(4),'positive',ups(x),'/',n)
}
const dq=delta(shared,personal)
paired('personal - blank',delta(personal,blank))
paired('shared - personal',dq)
paired('same job: observed - initial',within)
paired('cargo',delta(shared,personal,x=>x.cargo))
paired('stock',delta(shared,personal,x=>x.stock))
console.log('same inputs, equal weight per start',mean(shared,score),mean(shared,x=>x.alone/x.n))
console.log('terrain seed A B C whole-game same-job cargo-diff stock-diff writes')
shared.forEach((r,i)=>console.log(r.terrain,r.seed,
  ...arms.map(a=>score(a[i]).toFixed(2)),dq[i].toFixed(2),within[i].toFixed(2),
  r.cargo-personal[i].cargo,r.stock-personal[i].stock,r.writes))
assert.equal(ups(within),12)
console.log('day   blank    personal shared    difference (cumulative scores)')
for(let t=0;t<14;t++){
  const m=arms.map(group=>mean(group,r=>days(r)[t].quality))
  console.log(t+1,...[...m,m[2]-m[1]].map(x=>x.toFixed(5)))
}

const guide=JSON.parse(read('stories/valley.json',root))
for(const [i,arm] of arms.entries())for(const k of ['n','quality','stock','cargo','judgments'])
  assert.equal(+mean(arm,r=>r[k]).toFixed(3),guide.fresh.average[i][k])
const room=guide.rooms.find(r=>r.key==='bankroad')
const road=room.road
assert.equal(room.hour,730)
assert.equal(room.seed,1234)
assert.equal(room.program,'097')
assert.equal(new Set(road.reads.filter(r=>r.root===56).map(r=>r.who)).size,9)
const proposals=road.summary.map(x=>[x.id,x.parent,x.t,x.altered,x.starts,x.children,x.tried]).sort((a,b)=>a[0]-b[0])
assert.deepEqual(proposals,[[56,1,122,true,1,8,8],[155,13,377,true,0,0,0],[204,120,562,true,1,0,0]])
console.log('proposal, parent, hour, rule changed, starts, descendants, tried',proposals)
assert.deepEqual(road.lessons.filter(e=>e.changed).map(e=>e.v),[76,78,94,99])
assert.deepEqual([road.changes,road.checked],[52,126])
for(const e of road.lessons){
  const u=room.inspection.writers.find(x=>x.v===e.v)
  assert.equal(u.parent,e.parent)
  console.log('archive',e.t,e.parent,'->',e.v,u.status,'mask changed:',e.changed)
}
console.log('Checked archived statistics. No simulation required for this step.')
if(mode!=='--stats'){
  await import(root+'scripts/offline.mjs')
  const {replayBank}=await import('./trace.mjs')
  const {scene,at}=await replayBank(root,room)
  await checkStory(root,room,scene,at)
  await checkFeedbackLoop(root,scene)
  if(mode==='--all')await replayStarts(root)
  console.log('All requested offline checks passed.')
}

// Figure 3. Match private trials to the public evidence of the actual rewrites.
// checkStory already rebuilds each child from its own parent and meeting notes.
async function checkFeedbackLoop(root,scene){
  const {reflection}=await import(root+'core/pursuit.mjs')
  const world=t=>scene('bankroad',t)
  const resident=t=>{
    const person=world(t).people.find(a=>a.id===36&&a.life===1)
    assert.ok(person,'Missing resident 36, life 1, at hour '+t)
    return person.agency
  }
  const book=(t,id)=>world(t).river.agency.books[id]
  const rule=book(123,56)
  assert.ok(world(9).river.agency.queue.some(j=>j.t===9&&j.ask&&j.v===1))
  assert.equal(rule.learnChanged,true)
  assert.notEqual(rule.learn,book(9,1).learn)
  console.log('PASS  规则修订与采用   第 9 小时提出请求，第 123 小时采用新规则')

  // Public reports omit the speaker and trial ID. Compare the complete public
  // projection, including time allocation, and exclude retold reports.
  function checkReport(t,id,trial){
    const version=book(t,id)
    assert.equal(version.evidence.t,t)
    assert.equal(version.learn,rule.learn)
    const reports=version.evidence.notes.filter(n=>n.age===undefined)
      .flatMap(n=>n.trials??[]).filter(q=>q.check===trial.check)
    assert.deepEqual(reports,reflection({trials:[trial]}).trials,
      'First-hand report at hour '+t+' does not match trial '+trial.id)
  }
  const stone=resident(177).trials.find(q=>q.id===305)
  assert.ok(stone?.told)
  assert.deepEqual([stone.t,stone.end,stone.check,stone.ok],[167,172,'stone',false])
  checkReport(177,78,stone)
  const first=resident(181)
  assert.deepEqual([first.previous,first.v,first.link.t,first.link.at],[66,78,177,181])
  console.log('PASS  第一次策略改写   第 177 小时根据采石、采木失败改写，第 181 小时采用第 78 版')

  const start=resident(184).aim
  assert.deepEqual([start.t,start.v,start.check,start.meeting.t],[184,78,'walk',177])
  const history=resident(205).trials
  const early=history.find(q=>q.id===start.id)
  const trial=history.find(q=>q.id===372)
  assert.deepEqual([early.t,early.end,early.after],[184,188,4])
  assert.deepEqual([trial.t,trial.end,trial.v,trial.meeting.t,trial.check,trial.goal,trial.after,trial.ok],
    [201,205,78,177,'walk',2,2,true])
  assert.ok(!trial.told)
  console.log('PASS  新策略执行       第 184 小时开始的探路走了四格，第 201 至 205 小时再次探路走了两格')

  const shared=resident(213).trials.find(q=>q.id===trial.id)
  assert.deepEqual(shared,{...trial,told:true})
  checkReport(213,94,trial)
  console.log('PASS  反馈进入下一轮   第 213 小时的亲历报告与第二次探路的目标、结果和执行经过逐项相符')

  const before=book(177,78),after=book(213,94)
  assert.equal(after.parent,before.id)
  const walk=p=>p.code.match(/if\(k==="walk"&&a==="前往"\)return (-?\d+);/)?.[1]??'0'
  assert.deepEqual([walk(before),walk(after)],['0','2'])
  assert.ok(resident(213).offers.some(o=>o.id===94&&o.t===213))
  console.log('PASS  第二次策略改写   第 78 版更新为第 94 版，探路优先级标记从 0 变为 +2')

  const next=resident(214),used=resident(225)
  assert.deepEqual([next.previous,next.v,next.link.t,next.link.at],[78,94,213,214])
  assert.deepEqual([used.tried,used.aim.v,used.aim.t,used.aim.check,used.aim.meeting.t],
    [94,94,225,'walk',213])
  console.log('PASS  更新后再次执行   同一名村民第 214 小时采用第 94 版，第 225 小时用它制订探路计划')
  console.log('RSI feedback loop verified.')
}

async function replayStarts(root){
  const {openWorld}=await import(root+'core/rivers.mjs')
  const {startAgency}=await import(root+'core/agency-circles.mjs')
  const {trial}=await import(root+'core/learning-study.mjs')
  const programs=JSON.parse(read('stories/programs.json',root))
  for(const [i,r] of shared.entries()){
    const world=openWorld({seed:r.seed,landscape:r.terrain,agency:false,offline:true})
    startAgency(world,programs['032'])
    const result=trial(world,336)
    assert.equal(result.blocked,false)
    assert.equal(result.base.people,24)
    assert.equal(result.base.stock,40)
    assert.equal(result.end,336)
    assert.equal(result.track.length,14)
    for(const [j,observed] of result.branches.entries()){
      const ref=arms[j][i]
      for(const k of header.split(',').slice(3))assert.equal(observed[k],ref[k],r.seed+' '+ref.arm+' '+k)
      for(const [d,a] of days(ref).entries()){
        const {t,branches}=result.track[d]
        assert.deepEqual([t,...branches[j].slice(2)],[a.day*24,a.n,a.quality],r.seed+' '+ref.arm+' day '+a.day)
      }
    }
    console.log(r.terrain,r.seed,'matched three 14-day histories and all final columns')
  }
}
async function checkStory(root,room,scene,at){
  const road=room.road
  await checkOpening(root,room,scene,at)
  await checkRidge(root)
  const {program,rewrite,amendment,checkMethod}=await import(root+'core/agency-methods.mjs')
  const {testHands}=await import(root+'core/workbench.mjs')
  const {readMeeting,compareMeeting}=await import(root+'core/meeting-study.mjs')
  const family=road.lessons.filter(x=>x.root===56)
  assert.equal(family.length,8)
  // In meeting order. The parent and the previous personal version can differ.
  assert.deepEqual(family.map(x=>[x.t,x.parent,x.v]),[
    [133,56,61],[139,61,66],[158,66,72],[173,61,76],
    [177,72,78],[181,76,81],[213,78,94],[225,81,99]
  ])
  assert.deepEqual(family.filter(e=>e.changed).map(e=>e.v),[76,78,94,99])
  assert.deepEqual([road.changes,road.checked],[52,126])
  for(const e of family){
    const w=scene('bankroad',e.t),books=w.river.agency.books,m=books[e.v],b=books[e.parent]
    const {notes,returns}=m.evidence
    const stripped=notes.map(n=>!n.trials?n:{...n,trials:n.trials.map(({spent,...rest})=>rest)})
    const rebuild=(source,material)=>{
      const next=rewrite(source,material,returns)
      if(!next)return b
      const proposal=program(next,b)
      if(!amendment(b,proposal,material).changed)return b
      checkMethod(proposal,7)
      testHands(proposal)
      return proposal
    }
    const factual=rebuild(b,notes)
    assert.equal(factual.key,m.key)
    assert.equal(m.learn,b.learn)
    const old=rebuild({...b,learn:books[1].learn},notes)
    const masked=rebuild(b,stripped)
    const status=old===b?'retained':old.code===m.code?'same':'different'
    assert.equal(status,room.inspection.writers.find(x=>x.v===e.v).status)
    assert.equal(masked.key!==m.key,e.changed)
    console.log(e.t,e.parent,'->',e.v,status,'masked change',e.changed)
    const wood=x=>x.code.match(/if\(k==="wood"&&a==="采木"\)return (-?\d+)/)?.[1]
    if(e.v===61){
      const invited=w.people.filter(p=>p.agency?.offers?.some(o=>o.id===61))
      assert.deepEqual(invited.map(p=>[p.name,p.agency.v]),[['阿禾',51],['阿青',56]])
      assert.equal(m.teacher,56)
      assert.ok(invited[0].agency.trials.some(q=>q.told&&q.check==='deposit'&&q.after===2&&q.ok))
      const firsthand=notes.filter(n=>n.age===undefined).flatMap(n=>n.trials??[])
      assert.deepEqual(firsthand.map(t=>[t.check,t.act,t.goal,t.after,t.ok]),[['deposit','运粮入仓',1,2,true]])
      assert.ok(!b.code.includes('if(k==="deposit"&&a==="运粮入仓")return 2'))
      assert.ok(m.code.includes('if(k==="deposit"&&a==="运粮入仓")return 2'))
      console.log('133: first local change, deposit target 1, deposited 2, priority +2')
    }
    if(e.v===66){
      const q=notes.filter(n=>n.age===undefined).flatMap(n=>n.trials??[])
        .filter(t=>t.check==='wood'&&t.act==='采木')
      assert.deepEqual(q.map(t=>[t.before,t.after,t.ok]),[[3,6,true]])
      assert.deepEqual([wood(b),wood(m)],[undefined,'2'])
      console.log('139: successful wood trial, priority +2')
    }
    if(e.v===72){
      assert.deepEqual([wood(b),wood(m)],['2','2'])
      const fruit='if(k==="采果"&&s==="薄皮野果")return {w:"逐颗摘",b:""}'
      assert.ok(!b.code.includes(fruit)&&m.code.includes(fruit))
    }
    if(e.v===78){
      console.log('wood priority (parent / masked / full)',[b,masked,m].map(wood))
      const stone=x=>x.code.match(/if\(k==="stone"&&a==="采石"\)return (-?\d+)/)?.[1]
      assert.deepEqual([b,masked,m].map(wood),['2','-1','-2'])
      assert.deepEqual([masked,m].map(stone),['-1','-2'])
      assert.equal(old,b)
      assert.ok(books[1].learn.includes('f>=2&&f>g'))
      assert.ok(books[56].learn.includes('same-mv<=seen/3'))
      assert.ok(books[56].learn.includes('if(!sameJob&&!disturbed)'))
      const own=notes.filter(n=>n.age===undefined).flatMap(n=>n.trials??[])
      const woodTrials=own.filter(t=>t.check==='wood'&&t.act==='采木')
      assert.equal(woodTrials.length,1)
      const q=woodTrials[0],s=q.spent
      assert.deepEqual([q.intent,q.before,q.goal,q.after,q.ok],['入仓',1,2,1,false])
      assert.equal(s.other,'入仓')
      assert.deepEqual([s.seen,s.same,s.moved,s.waiting,s.otherHours],[6,1,5,0,2])
      assert.ok(s.same-s.moved<=s.seen/3 && s.waiting<=s.same/2 && s.otherHours<s.seen/2)
      const stoneTrials=own.filter(t=>t.check==='stone'&&t.act==='采石')
      assert.equal(stoneTrials.length,1)
      const t=stoneTrials[0],st=t.spent
      assert.deepEqual([t.intent,t.before,t.goal,t.after,t.ok],['回家',0,1,0,false])
      assert.deepEqual([st.seen,st.same,st.moved,st.waiting,st.other,st.otherHours],[6,1,2,0,'歇息',4])
      assert.ok(st.same-st.moved<=st.seen/3 && st.otherHours>=st.seen/2)
      assert.deepEqual(w.people.filter(a=>a.agency?.trials?.some(r=>r.t===167&&r.end===172&&
        r.act===t.act&&r.intent===t.intent&&r.spent?.otherHours===4&&r.told)).map(a=>a.name),['陶山光'])
      assert.ok(books[56].learn.includes('disturbed=seen>0&&'))
      console.log('177: stone trial, masked / full',JSON.stringify(t),[masked,m].map(stone))
      const author=w.people.filter(a=>a.agency?.trials?.some(t=>t.check==='wood'&&t.t===162&&
        t.end===167&&t.act===q.act&&t.intent===q.intent&&t.told&&t.spent?.moved===5))
      assert.deepEqual(author.map(a=>a.name),['阿枫'])
      console.log('177: first-hand wood attempt',author[0].name,JSON.stringify(q))
      // Distinguish who was using which policy from what was rewritten.
      const participants=['阿枫','陶山光'].map(name=>w.people.find(p=>p.name===name).agency)
      assert.deepEqual(participants.map(a=>a.v),[72,66])
      assert.ok(participants.every(a=>a.offers.some(o=>o.id===78)))
      assert.equal(m.parent,participants[0].v)
      assert.equal(books[72].parent,participants[1].v)
      const used=scene('bankroad',181).people.find(p=>p.name==='陶山光').agency
      assert.deepEqual([used.previous,used.v,used.link.t,used.link.at],[66,78,177,181])
      console.log('177: 阿枫 72, 陶山光 66, parent 72 -> 78, adopted by 陶山光 66 -> 78 at 181')
      const start=scene('bankroad',176),entry=readMeeting(w,78)
      await checkPlans(root,start,entry,[masked,m],old)
      const pair=compareMeeting(start,entry,null,24)
      console.log('first difference',pair.first,pair.who.name,pair.decisions.map(x=>x.action))
      console.log('goal, target, hours, final',pair.goals.map(x=>[x.check,x.goal,x.hours,x.after]))
      assert.deepEqual(pair.goals.map(x=>[x.check,x.goal,x.hours,x.after]),[['wood',1,6,0],['walk',2,5,4]])
      assert.equal(pair.first,8)
      assert.equal(pair.who.name,'陶山光')
      assert.deepEqual(pair.decisions.map(x=>x.action),['采木','前往'])
    }
  }
  const end=scene('bankroad'), {familyView}=await import(root+'core/lesson-families.mjs')
  const line=familyView(end).find(x=>x.id===56)
  assert.deepEqual([end.t,line.children,line.tried],[730,8,8])
  const books=end.river.agency.books
  assert.equal(books[99].last,727)
  assert.ok(road.reads.some(r=>r.v===78&&r.name==='陶山光'&&r.t===184))
  assert.equal(books[99].learn,books[56].learn)
  assert.ok(end.people.some(a=>!a.dead&&a.name==='夏安游'&&a.agency?.v===99))
  console.log('730 h: 8 local rewrites, version 99 last active at 727, still held by 夏安游')
}

// Replay the shared condition of one prespecified start. The stored run has daily
// and final summaries only. Read the actual new programs as the engine emits them.
async function checkRidge(root){
  const {openWorld}=await import(root+'core/rivers.mjs')
  const {startAgency}=await import(root+'core/agency-circles.mjs')
  const {prepareRoster}=await import(root+'core/roster.mjs')
  const {step}=await import(root+'core/sim.mjs')
  const {record,change,setLearning}=await import(root+'core/learning-study.mjs')
  const programs=JSON.parse(readFileSync(new URL('stories/programs.json',root),'utf8'))
  const row=shared.find(x=>x.seed===680009)
  const initial=openWorld({seed:row.seed,landscape:row.terrain,agency:false,offline:true})
  startAgency(initial,programs['032'])
  const base=record(initial),w=setLearning(prepareRoster(structuredClone(initial)),'shared')
  const books=w.river.agency.books
  assert.equal(base.stock,40)
  assert.equal(books[1].key,'7955042b1b2135512e7fb383')
  const {hash}=await import(root+'core/web/land.js')
  const {sample}=await import(root+'core/workbench.mjs')
  const {think}=await import(root+'core/agency-vm.mjs')
  const {watchChoices}=await import(root+'core/agency.mjs')
  const offers=[], daily=[]
  const stop=watchChoices(w,(a,m,x)=>{
    if(w.t===8&&a.name==='阿初')offers.push([m.id,x.depth,x.offer?.source,
      x.me.hp>=35&&x.me.food>=15&&x.me.water>=12,x.t-x.memory.a>=6])
  })
  let prior
  for(let h=1;h<=336;h++){
    if(h===13)prior=structuredClone(w.people.find(a=>a.name==='阿初').agency)
    w.pending=[]
    step(w)
    if(h===8){
      stop()
      assert.deepEqual(offers,[[1,0,'会面',true,true]])
      const a=w.people.find(a=>a.name==='阿初').agency
      assert.deepEqual([a.previous,a.v,a.link.t,a.link.at],[1,2,6,8])
    }
    if(h===13){
      // Use the pre-outcome practice history and the workbench's original draw.
      const a=w.people.find(a=>a.name==='阿初')
      const fact=w.river.agency.craft.recent.find(x=>x.id===a.id&&x.t===h)
      assert.deepEqual([fact.v,fact.sign,fact.formerHand,fact.what,fact.alone,fact.quality],
        [2,'松软的白木','劈短段','劈短段',98,98])
      assert.deepEqual(prior.practice.map(t=>[t.sign,t.what,t.quality]),[['松软的白木','楔开厚料',55]])
      const {work}=sample(w,fact.p,fact.field)
      const draw=hash(w.seed+19,a.id+w.t*503,fact.p)
      const pair=[1,2].map(i=>think(books[i].code,{work,draw,memory:prior.memory,practice:prior.practice}))
      assert.deepEqual(pair.map(v=>[work.options[v.pick],v.why]),[['劈短段','试新法'],['劈短段','用共研']])
      console.log('13: 阿初, draw / reasons / scores',draw,pair.map(v=>v.why),fact.alone,fact.quality)
    }
    if(h===6||h===8){
      if(h===6){
        const holder=w.people.find(a=>a.name==='阿初').agency
        assert.ok(holder.offers.some(o=>o.id===2&&o.source==='会面'&&o.t===6))
        assert.deepEqual(holder.practice.map(x=>[x.sign,x.what,x.quality]),[['松软的白木','楔开厚料',55]])
      }
      const m=books[h===6?2:4],b=books[1]
      const rows=m.evidence.notes.filter(n=>n.age===undefined)
        .flatMap(n=>n.samples??[]).map(q=>[q.sign,q.what,q.quality])
      const rules=x=>x.code.split('/*D_END*/;')[1].split('return null;')[0]
      assert.deepEqual([m.t,m.parent,m.learn===b.learn,m.decisionChanged,m.exampleChanged],
        [h,1,true,h===6,h===8])
      assert.equal(rules(b),'')
      assert.equal(rules(m),h===6?'if(k==="伐木"&&s==="松软的白木")return {w:"劈短段",b:""};':'')
      assert.deepEqual(rows,h===6?[['松软的白木','劈短段',90],['松软的白木','楔开厚料',55]]:
        [['松软的白木','楔开厚料',47],['坚韧的赤木','削薄片',47]])
      console.log('680009',h,'h',m.parent,'->',m.id,rows,rules(m)||'samples only')
    }
    if(h%24===0){
      const cur=change(w,base)
      daily.push([cur.people,cur.stock,cur.n,cur.quality])
    }
  }
  // round-reserved-32.json, results[0].track[*].branches[2]
  assert.deepEqual(daily,[[25,11,24,76.5],
    [28,7,48,77.17],
    [29,18,86,78.31],
    [29,12,113,77.57],
    [30,19,143,77.69],
    [30,27,176,78.27],
    [31,39,208,77.5],
    [32,49,249,77.18],
    [32,47,293,77.47],
    [33,65,332,77.75],
    [34,73,362,78.27],
    [34,78,394,78.63],
    [33,104,441,79.3],
    [32,107,472,79.71]])
  const cur=change(w,base)
  for(const k of header.split(',').slice(3))assert.equal(cur[k],row[k],k)
  const meter=w.river.agency.craft
  const skipped=(meter.recalled||0)+(meter.ordinary||0)
  console.log('680009 shared: counted vs beyond hourly limit',meter.n,skipped)
  console.log('680009: matched all 14 daily rows and final columns',cur.judgments,cur.cases)
}

// Follow the two real planner calls, preserving the same random input and
// personal observations. Only the meeting at hour 177 drops spent on one side.
async function checkPlans(root,start,entry,programs,retained){
  const {think}=await import(root+'core/agency-vm.mjs')
  const {tryMeeting}=await import(root+'core/agency-circles.mjs')
  const {prepareRoster}=await import(root+'core/roster.mjs')
  const {step}=await import(root+'core/sim.mjs')
  const {watchChoices}=await import(root+'core/agency.mjs')
  const calls=[]
  for(const omit of [true,false]){
    const w=prepareRoster(structuredClone(start))
    tryMeeting(w,entry,omit)
    const stop=watchChoices(w,(a,m,x,out)=>{
      if(w.t===184&&a.name==='陶山光'){
        assert.equal(m.key,programs[omit?0:1].key)
        assert.deepEqual([a.agency.link.id,a.agency.link.t,a.agency.link.at],[78,177,181])
        assert.deepEqual([x.me.wood,x.me.stone,x.plan],[0,0,null])
        assert.ok(x.me.food>65&&x.me.water>55&&x.me.hp>45)
        assert.ok(m.code.includes('if(j===-2)continue;'))
        assert.ok(m.code.includes('Math.floor((+x.draw||0)*arr.length)'))
        assert.deepEqual(x.trials.map(t=>[t.check,t.act,t.ok,t.spent?.otherHours]),[['stone','采石',false,4]])
        if(omit){
          const q=x.trials[0]
          assert.deepEqual([q.intent,q.spent.seen,q.spent.same,q.spent.moved],['回家',6,1,2])
          // The one stone trial is excused. There is no wood trial in this input.
          assert.ok(q.spent.same-q.spent.moved<=q.spent.seen/3)
          assert.ok(m.code.includes('if(!active||(seen>0&&(same-mv<=seen/3||wt>same/2)))return 0;'))
          assert.ok(m.code.includes('const s=j*3+nt(k,a)*2+(a.length<8?1:0)'))
          assert.ok(m.code.includes('return bi>=0&&bs>-6?bi:-1;'))
          for(const [k,a] of [['wood','采木'],['stone','采石']]){
            assert.ok(m.code.includes('if(k==="'+k+'"&&a==="'+a+'")return -1;'))
            const score=(-1)*3+0*2+(a.length<8?1:0)
            assert.equal(score,-2)
            assert.ok(score>-6)
          }
          console.log('184: masked, two -1 markers, two scores -2 > -6')
        }
        if(!omit){
          // One fixed observation only. With the original writer no offer
          // would have been produced. Do not pretend #72 was Tao's program.
          const books=w.river.agency.books
          assert.equal(a.agency.previous,66)
          assert.equal(retained.key,books[72].key)
          assert.equal(m.key,books[78].key)
          const picks=[books[66],retained,m].map(p=>{
            const result=think(p.code,x)
            const {check,goal,hours}=result.plan
            return [x.choices[result.pick].act,check,goal,hours]
          })
          assert.deepEqual(picks,[['采木','wood',1,6],['采木','wood',1,6],['前往','walk',2,5]])
          console.log('184: single fixed input, earlier personal #66 / retained #72 / actual #78',picks)
        }
        calls.push([x.draw,x.choices.map(c=>c.act),out.action])
      }
    })
    try{for(let i=0;i<8;i++){w.pending=[];step(w)}}finally{stop()}
  }
  assert.deepEqual(calls.map(c=>c[2]),['采木','前往'])
  assert.deepEqual(calls[0].slice(0,2),calls[1].slice(0,2))
  assert.equal(calls[0][0].toFixed(4),'0.2454')
  assert.deepEqual([...new Set(calls[0][1])],['照原意','等待','移动','采石','取粮','采木','觅食','前往'])
  console.log('184: shared draw, available actions, two choices',calls[0][0],calls[0][1],calls.map(c=>c[2]))
}

// Check hours 0 to 9 against the original opening. No shadow value is written back.
async function checkOpening(root,room,scene,at){
  const {item}=await import(root+'core/web/land.js')
  assert.ok(at[0].crafts)
  assert.equal(at[0].river.agency.books[1].key,room.root)
  const who=(t,name)=>at[t].people.find(a=>a.name===name)
  const tree=who(4,'阿青').p
  for(const [name,base] of [['阿青',0],['阿岚',1]]){
    const entry=who(6,name).agency.trials.find(v=>v.t===1&&v.check==='wood')
    assert.deepEqual([entry.act,entry.intent,entry.hours,entry.end,entry.before,entry.goal,entry.after,entry.ok],
      ['采木','采木',6,6,base,base+1,base,false])
    assert.deepEqual([entry.spent.seen,entry.spent.same,entry.spent.moved],[6,6,4])
    for(let i=1;i<=6;i++){
      const a=who(i,name)
      assert.equal(a.act,'采木')
      assert.equal(a.wood,base)
      assert.equal(a.p!==who(i-1,name).p,i<=4)
      assert.equal(a.work,Math.max(0,i-3))
      if(i>=4)assert.deepEqual([a.p,a.working],[tree,tree])
    }
    assert.deepEqual(who(6,name).agency.practice??[],[])
  }
  assert.equal(item(at[6],tree),'tree')
  assert.equal(item(at[7],tree),'')
  const a=who(7,'阿岚'), b=who(7,'阿青')
  assert.deepEqual([a.p,b.p,a.wood,b.wood,b.work],[tree,tree,3,0,3])
  const row=at[7].river.agency.craft.recent.find(x=>x.id===a.id&&x.t===7)
  assert.deepEqual([row.p,row.kind,row.sign,row.what,row.quality,row.qty],
    [tree,'伐木','松软的白木','削薄片',67,2])
  // Keep the material, carrying capacity and rounding variate fixed. These
  // shadow scores and yields do not enter either resident's history.
  const {sample,yieldRate}=await import(root+'core/workbench.mjs')
  const {hash}=await import(root+'core/web/land.js')
  const material=sample(at[7],tree,'tree')
  const salt=hash(at[7].seed+3921,tree,7)
  const scores=[0,1,2].map(i=>yieldRate(material,i))
  const carry=9-who(6,'阿岚').wood
  const units=scores.map(q=>Math.min(carry,Math.max(1,Math.floor(3*q/100+salt))))
  assert.equal(material.resistance.toFixed(2),'0.94')
  assert.deepEqual(scores,[67,97,54])
  assert.deepEqual(units,[2,3,1])
  assert.deepEqual([scores[row.pick],units[row.pick]],[row.quality,row.qty])
  console.log('7: actual hand 0, fixed material and rounding, scores and units',scores,units)
  assert.equal(who(8,'阿岚').act,'试制短柄木斧')
  const s=at[9].river.agency,job=s.queue.find(j=>j.t===9)
  assert.deepEqual(job.members.map(q=>at[9].people[q[0]-1].name),['阿岚','阿青'])
  assert.deepEqual(job.notes[0].samples,a.agency.practice)
  assert.equal(job.notes[1].samples.length,0)
  assert.deepEqual(job.notes[1].trials,room.road.basis)
  assert.equal(s.books[2].parent,1)
  assert.deepEqual([s.books[2].t,s.books[2].exampleChanged,s.books[2].decisionChanged,s.books[2].learnChanged],[9,true,false,false])
  const delivered=room.study.find(e=>e.id===56)
  assert.deepEqual([delivered.sent,delivered.at,delivered.detail.parent],[9,122,1])
  const linked=scene('bankroad',123).people.find(p=>p.name==='阿青').agency.link
  assert.deepEqual([linked.id,linked.t,linked.at],[56,122,123])
  // The host tests a rule on the original material before offering it.
  // Only the delivered edition is used by the village. The probe is discarded.
  const {program,rewrite,checkMethod}=await import(root+'core/agency-methods.mjs')
  const {testHands}=await import(root+'core/workbench.mjs')
  const incoming=scene('bankroad',123).river.agency.books[56]
  assert.deepEqual(incoming.evidence.notes,job.notes)
  assert.deepEqual(incoming.evidence.returns,job.returns)
  const probe=source=>{
    const p=program(rewrite(source,job.notes,job.returns),source)
    checkMethod(p,7)
    testHands(p)
    return p
  }
  const mark=p=>p.code.match(/if\(k==="wood"&&a==="采木"\)return (-?\d+)/)?.[1]??'0'
  assert.equal(probe(s.books[1]).code,s.books[2].code)
  assert.deepEqual([mark(s.books[2]),mark(incoming),mark(probe(incoming))],['0','0','-2'])
  console.log('9: original wood priority 0, delivered 56 still 0, discarded trial of new rule -2')
  console.log('bankroad: opening frames 0–9, both failed plans, shared tree, 67/100, two units, report, delivery, adoption verified')
}
