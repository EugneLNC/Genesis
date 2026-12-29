// Test-only fixture. One new local database per interrupted process.
// No configuration, client or external provider is loaded.
import {Game} from '../core/game.mjs'
import {openWorld} from '../core/rivers.mjs'
import {prepareRoster,invalidateRoster} from '../core/roster.mjs'
import {initialBudget} from '../core/ai.mjs'
import {crc32} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {resolve,dirname,basename,join} from 'node:path'
import {writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'

export const base=resolve('test-results/rivers/field-archive')
export function game(file=':memory:'){
 const g=new Game(file,m=>{if(m.error)throw Error(m.error)})
 g.cfg={};g.budget=initialBudget();g.methods=[]
 return g
}
export function world(live=704,t=11){
 const w=openWorld({map:'valley',n:704,offline:true,seed:751})
 w.t=t
 for(const a of w.people.slice(live)){
  a.dead=true;a.cause='年迈';a.act='死亡';a.deathT=t-1
  w.lost.push({id:a.id,t:t-1,life:a.life,hours:1,cause:a.cause})
 }
 invalidateRoster(w)
 const shared={n:new Uint8Array([4,8,15,16,23,42]),tag:'双份引文，同一来源'}
 w.recoveryTest={left:shared,right:shared}
 return prepareRoster(w)
}
export function print(w){
 assert.equal(w.recoveryTest.left,w.recoveryTest.right)
 assert.ok(w.recoveryTest.left.n instanceof Uint8Array)
 return [w.t,crc32(Buffer.from(JSON.stringify(w)))]
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 const folder=resolve(process.argv[2])
 assert.equal(dirname(folder),base)
 assert.match(basename(folder),/^power-[A-Za-z0-9_-]{6}$/)
 const file=join(folder,'sim.sqlite')
 assert.ok(!existsSync(file))
 const g=game(file)
 const w=world(244)
 await g.commit(w,null,'',true)
 const saved=[]
 for(let j=0;j<3;j++){
  await g.tick(false)
  assert.ok(g.recordTimings.advance)
  saved.push({id:g.id,fid:g.fid,expected:print(g.w)})
 }
 writeFileSync(join(folder,'expected.json'),JSON.stringify(saved),{flag:'wx'})
 process.exit(0) // intentionally no seal or worker shutdown
}
