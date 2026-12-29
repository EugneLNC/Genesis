import {contest} from './divinity.mjs'

// The version registry belongs to the installation. Only an approved method
// from a public world may cross its boundary. Never spread a foreign record:
// its name, code, trial, author's identity and personal history stay there.
function portable(v){
 if(!Number.isSafeInteger(v.world)||v.world<1||v.rejected||typeof v.method!=='string')return
 const method=v.method.trim()
 if(!method||method.length>600||method.includes('=>')||[v.actor,v.code,v.submitted,v.failedCode].some(s=>s&&method.includes(s)))return
 return {publicMethod:true,v:v.v,name:'通用复盘方法',method}
}
async function shared(game,rows){
 const candidates=new Map()
 if(contest(game.w))return candidates
 for(const v of rows)if(v.world!==game.id){
  const method=portable(v)
  if(method)candidates.set(v,method)
 }
 if(!candidates.size)return candidates
 const sources=[...new Set(Array.from(candidates.keys(),v=>v.world))]
 const open=new Set(await game.db('publicSources',{sources}))
 for(const v of candidates.keys())if(!open.has(v.world))candidates.delete(v)
 return candidates
}
export async function councilVersions(game){
 const rows=game.methods.slice(-12)
 const foreign=await shared(game,rows)
 const visible=rows.map(v=>v.world===game.id?v:foreign.get(v)).filter(Boolean)
 // Private rows in another save must not displace this world's own records.
 for(let i=game.methods.length-13;i>=0&&visible.length<12;i--)
  if(game.methods[i].world===game.id)visible.unshift(game.methods[i])
 return visible
}
export async function sharedMethod(game,v){
 if(!v)return
 return (await shared(game,[v])).get(v)
}
