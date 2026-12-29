import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {step} from '../core/sim.mjs'
function trim(m){
 const {riversGuide:ignored,...rest}=m
 return JSON.parse(JSON.stringify(rest))
}
async function isolated(fn){
 const root=mkdtempSync(join(tmpdir(),'genesis-view-'))
 process.env.GENESIS_ENV=join(root,'disabled')
 delete process.env.DEEPSEEK_API_KEY
 let packet
 const g=new Game(join(root,'try.sqlite'),p=>packet=p)
 const r={}
 try{
  g.synchronous=true
  await g.init(openWorld({seed:791,play:'league',offline:true}))
  g.cfg.key=''
  g.riversGuide={recordings:r,offline:true}
  const w=openWorld({seed:816,play:'league',rainMode:'lean',landscape:'ridge',offline:true})
  w.civic.fruit=.31
  for(let i=0;i<12;i++){step(w);w.pending=[]}
  await g.commit(w,null,'',true)
  const {id,fid}=g
  r[id]={fid,pending:w.requests.length,civic:{fruit:w.civic.fruit}}
  g.full()
  const original=trim(packet)
  await g.command({op:'open',id:1})
  assert(!g.preview)
  await fn({g,id,fid,r,original,get:()=>packet})
 }finally{
  await g.worker.terminate()
  rmSync(root,{recursive:true,force:true,maxRetries:4})
 }
}
test('观察版先显示原样地图，不解开私人存档。重连、取图、看历史、切换都不影响进度',()=>isolated(async({g,id,fid,original,get})=>{
 const access=g.db
 const calls=[]
 g.db=(op,data)=>{calls.push(op);return access(op,data)}
 await g.command({op:'open',id})
 assert(g.preview)
 assert.deepEqual(trim(get()),original)
 assert.equal(g.w,null)
 await g.command({op:'sync'})
 assert.deepEqual(trim(get()),original)
 assert(get().riversGuide)
 await g.command({op:'atlas'})
 assert.equal(get().atlas,original.atlas)
 await g.command({op:'replay',fid})
 assert.equal(get().past.fid,fid)
 assert.equal(get().past.t,original.state.t)
 await g.command({op:'list'})
 assert.equal(get().library.worlds.length,2)
 assert(!calls.includes('load'))
 await g.command({op:'open',id:1})
 assert.equal(g.id,1)
 assert.equal(g.w.t,0)
}))
test('接管前先核对完整世界，推进后绝不复用旧图，离线观察不能侵入普通存档',()=>isolated(async({g,id,fid,r,original,get})=>{
 await g.command({op:'open',id})
 await g.command({op:'riverPage',page:'地块',p:30887})
 assert(!g.preview)
 assert(g.w.offline)
 g.full()
 assert.deepEqual(trim(get()),original)
 await g.command({op:'open',id})
 assert(g.preview)
 await g.command({op:'step'})
 assert(!g.preview)
 assert.equal(g.w.t,original.state.t+1)
 const latest=g.fid
 assert.notEqual(latest,fid)
 await g.command({op:'open',id})
 assert(!g.preview)
 assert.equal(g.fid,latest)
 assert.equal(g.w.t,original.state.t+1)
 r[id].fid=latest
 g.riversGuide=null
 await g.command({op:'open',id})
 assert(!g.preview)
}))
