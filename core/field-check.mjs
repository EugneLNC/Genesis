// Probe generated actions before spending time replaying four worlds. A
// learner branch is an expression detached from its writer. Run that actual
// expression separately and require its dependencies to be present.
import {run,policyAction} from './rules.mjs'

const ground={p:777,land:'河漫滩',march:1,guard:0,grain:1,road:false,queue:0}
const seen={p:778,k:'store',d:1,stock:3,age:2,actions:['入仓','取粮'],source:0,origin:1}
const peer={p:776,id:13,d:1,food:93,bag:1,space:2,trust:44}
const cases=[
 {food:9,water:48,hp:66,bag:1,hurt:true,choices:{进食:0,取粮:1,入仓:1,探索:1},last:'取粮',sites:[seen],
  failure:{cause:'取用受阻',hours:1,age:1,action:'取粮'},nearby:[{...ground,p:778,recent:false,exits:2,fresh:6,crowd:0}]},
 {food:72,water:63,hp:100,bag:0,hurt:false,choices:{探索:1},last:'等待',sites:[],failure:null,nearby:[]},
 {food:30,water:14,hp:22,bag:0,hurt:true,choices:{饮水:0,探索:1},last:'饮水',sites:[{...seen,k:'water',p:777,d:0,actions:['饮水']}],
  failure:{cause:'口渴',hours:3,age:0,action:'饮水'},nearby:[{...ground,p:776,recent:true,exits:1,fresh:0,crowd:1}],
  peers:[peer],exchange:{peer:13,stage:'送出',quantity:1,until:144},trail:[776,777],laps:1},
 ...[true,false].map(challenge=>({
  food:60,water:63,hp:87,bag:challenge?0:1,hurt:true,choices:{探索:1},last:'追究',sites:[],failure:null,
  challenge,inSight:true,separation:1,here:{...ground,separation:1},
  nearby:[{...ground,p:778,recent:false,exits:2,fresh:6,crowd:0,separation:2},
   {...ground,p:776,recent:true,exits:1,fresh:0,crowd:1,separation:0}]
 }))
].map(c=>({here:ground,age:107,season:'秋',cold:0,wood:2,stone:0,space:3-c.bag,peers:[],
 exchange:null,challenge:false,inSight:false,separation:null,trait:{},goal:'寻找补给',mood:'平静',p:777,state:{},crossings:[],trail:[],laps:0,hour:141,...c}))
const withTurns=cases.map((q,i)=>({...q,turns:i?0:2}))
const withMeal=withTurns.map((q,i)=>({...q,ate:i%3===2}))
export function checkField(code,patch=false,schema=65){
 if(typeof code!=='string'||!code.trim())throw Error('缺少行动程序')
 if(/\b(?:Date|performance)\s*\.\s*now\s*\(/.test(code))throw Error('居民只能使用游戏时间 x.hour，单位为小时。不能读取现实时间')
 const results=run(`xs=>{
  const action=Function('"use strict";return ('+${JSON.stringify(code)}+'\\n)')()
  let bad=''
  const valid=(o,k)=>{
   const ok=Object.prototype.hasOwnProperty.call(o,k)
   if(!ok&&typeof k==='string')bad=k||'(空)'
   return ok
  }
  const guard={get(o,k){valid(o,k);return o[k]},has:valid}
  const rows=xs.map(x=>action(new Proxy(x,guard)))
  if(bad)throw Error("行动未提供线索 "+bad.slice(0,36))
  return rows
 }`,schema>=80?withMeal:schema>=65?withTurns:cases)
 if(!Array.isArray(results)||results.length!==cases.length)throw Error('部分处境缺少行动')
 for(const result of results)if(!patch||result!=null)policyAction(result)
}

// A model may put the end of a return statement inside the object literal.
// Only move that one delimiter for a plain action and optional short reason,
// after a syntax failure. Do not invent branches or complete cut-off code.
export function finishAction(code,schema=65){
 if(typeof code!=='string'||code.length>13000||!code.includes(';}'))return
 const pattern=/\breturn\s*\{\s*action\s*:\s*(?:'[^'\\\n]{1,14}'|"[^"\\\n]{1,14}")\s*(?:,\s*reason\s*:\s*(?:'[^'\\\n]{0,90}'|"[^"\\\n]{0,90}")\s*)?;\s*\}/gu
 const found=[...code.matchAll(pattern)]
 if(found.length!==1)return
 try{run('()=>typeof ('+code+'\n)==="function"',[]);return}
 catch(e){if(!/expecting '\}'|unexpected token/i.test(e.message))return}
 const segment=found[0][0],at=found[0].index
 const candidate=code.slice(0,at)+segment.replace(/;\s*\}$/,'};')+code.slice(at+segment.length)
 try{checkField(candidate,false,schema)}catch{return}
 return candidate
}

// A few otherwise valid expressions arrive with full-width delimiters.
// Exclude templates, regular expressions, comments and division rather than
// guess at token boundaries. Preserve every character inside string literals.
export function punctuation(code){
 if(typeof code!=='string'||code.length>13000||!/[（）［］｛｝，；：]/u.test(code))return
 const punctuation='（）［］｛｝，；：',ascii='()[]{},;:'
 let out='',quote=''
 for(let i=0;i<code.length;i++){
  const ch=code[i]
  if(quote){
   out+=ch
   if(ch==='\\'){if(++i===code.length)return;out+=code[i]}
   else if(ch===quote)quote=''
   continue
  }
  if(ch==='/'||ch==='`')return
  if(ch==='"'||ch==="'")quote=ch
  const k=punctuation.indexOf(ch)
  out+=k<0?ch:ascii[k]
 }
 if(quote||out===code)return
 const parse=s=>run('()=>typeof ('+s+'\n)==="function"',[])
 try{parse(code);return}catch{}
 try{if(parse(out))return out}catch{}
}

// A short verified adapter for two current-value flags and the common
// singular spelling of choices. Other unknown reads still hit the probe's
// proxy. Do not edit quoted reasons, identifiers or the submitted body.
export function recoverHints(code,problem,schema=65){
 if(typeof code!=='string'||code.length>13500||!/行动未提供线索 (choice|dry|hungry)(?:\s|$)/.test(problem))return
 const aliases=[],checks=[]
 if(/\.choice\b/u.test(code)&&/\.choices\b/u.test(code)){
  checks.push('k==="choice"?o.choices:')
  aliases.push('choice 指向 choices')
 }
 if(/\.hungry\b/u.test(code)){
  checks.push('k==="hungry"?o.food<22:')
  aliases.push('hungry 指当下饱食低于 22')
 }
 if(/\.dry\b/u.test(code)){
  checks.push('k==="dry"?o.water<22:')
  aliases.push('dry 指当下水分低于 22')
 }
 if(!checks.length)return
 const candidate='x=>('+code+'\n)(new Proxy(x,{get:(o,k)=>'+checks.join('')+'o[k]}))'
 try{checkField(candidate,false,schema)}catch{return}
 return {code:candidate,note:'当次行动输入补充了兼容读法。'+aliases.join('，')+'。保留原稿。'}
}

const observations=cases.flatMap((c,i)=>[false,true].map(hurt=>({...c,hurt,challenge:false,
 food:i%2?15:9,water:78,here:{...ground,weather:'有雨'},
 nearby:[{...ground,p:778,recent:false,exits:2,fresh:7,unseen:8,crowd:0,weather:'有雨'}]})))
// Some action writers compare a boolean with the *number* zero. This
// always fails for strict equality. Only repair a single, simple test on
// the root argument when it demonstrably silences the entire action on
// the diagnostic inputs. A probe is not an observation by the resident.
export function flagCheck(code){
 if(typeof code!=='string'||code.length>12500||!/^\s*(?:x|\(\s*x\s*\))\s*=>/.test(code)||
  /[\x60/\\]|\b(?:function|eval)\b/.test(code))return
 const masked=code.replace(/'[^'\n]*'|"[^"\n]*"/g,v=>' '.repeat(v.length))
 if(/['"]/.test(masked)||/\bx\s*=(?!=)|(?:let|const|var)\s+x\b|\(\s*x\s*\)\s*=>/.test(masked.slice(masked.indexOf('=>')+2)))return
 const pattern=/(?:&&|\|\||\(|\?|:|=>|\breturn)\s*x\.(hurt|challenge|inSight)\s*(===|!==)\s*([01])(?=\s*(?:\)|\?|&&|\|\|))/g
 const found=[...masked.matchAll(pattern)]
 if(found.length!==1)return
 const [m]=found,at=m.index+m[0].length-1
 const repaired=code.slice(0,at)+(m[3]==='1'?'true':'false')+code.slice(at+1)
 const actions=s=>run('xs=>xs.map(x=>('+s+'\n)(x).action)',observations)
 try{
  checkField(code);checkField(repaired)
  const initial=actions(code),next=actions(repaired)
  if(!initial.every(x=>x==='默认')||!next.some(x=>x&&x!=='默认'))return
  const label=({hurt:'刚受伤',challenge:'正追究仇敌',inSight:'看见对手'})[m[1]]
  const n=next.filter(x=>x&&x!=='默认').length
  return {code:repaired,note:'“'+label+'”只有是或否。原稿拿它和数字 '+m[3]+' 比较，换成布尔值后，'+initial.length+' 组输入中提出行动的次数从 0 变成 '+n+'。这只是输入检查，实效要看同场试跑。',sample:{n,total:initial.length,field:m[1]}}
 }catch{}
}
