// Infer an order on visible features from the successful turn, the original
// choice and harmful alternatives that looked tied one step away. The raw
// fork never becomes program data. No seed, direction or position is learned.
import {run} from './rules.mjs'
const names={ahead:'连续可走的路',sideExits:'沿路的侧出口'}
const dimensions=Object.keys(names)
const seen=(q,k)=>Number.isInteger(q[k])&&q[k]>=0&&q[k]<=(k==='ahead'?6:10)
export function distinguish(sample){
 const {from,to,alternatives, picked}=sample
 if(!alternatives?.length)return
 const choices=picked?.input?.nearby
 if(!Array.isArray(choices)||!choices.includes(to)||!choices.includes(from)||choices.length>4||
    choices.some(q=>!q)||new Set(choices.map(q=>q.p)).size!==choices.length)return
 // A present advantage over the old direction cannot, by itself, explain
 // a choice between two otherwise identical turns. Require an independent
 // contrast with *each* losing alternative.
 const distinguishers=dimensions.filter(k=>choices.every(q=>seen(q,k))&&to[k]>from[k])
 if(!distinguishers.length||!alternatives.every(q=>choices.includes(q)&&distinguishers.some(k=>to[k]>q[k])))return
 const rank=distinguishers.filter(k=>alternatives.every(q=>to[k]>=q[k]))
 if(!alternatives.every(q=>rank.some(k=>to[k]>q[k])))return
 return {
  rank,
  label:rank.map(k=>names[k]).join('和'),
  measured:rank.map(k=>({key:k,name:names[k],before:from[k],to:to[k],other:alternatives.map(q=>q[k])}))
 }
}

export function matchProgram(criterion,field,op,span){
 if(!criterion||!Number.isInteger(span)||!['fresh','march','recent','exits','crowd'].includes(field)||!['<','>'].includes(op))return
 const {rank}=criterion
 if(!Array.isArray(rank)||!rank.length||!rank.every(k=>dimensions.includes(k))||span<0||span>11)return
 const qualifies=rank.map(k=>'q.'+k+'>first.'+k).join('&&')
 const keep=span?'return on?{action:"探路",target:first.p}:null':'return null'
 // Require a strict winner without depending on sort order. A new tie
 // returns control to the resident. No arbitrary first compass direction.
 const dom=rank.map(k=>'q.'+k+'>=b.'+k).join('&&')
 const difference=rank.map(k=>'q.'+k+'>b.'+k).join('||')
 return 'const f=opts.filter(q=>q.fresh===first.fresh);if(f.length!==1)return null;'+
   'const t=x.state.__lastFork;const on=t!=null&&x.hour>=t&&x.hour-t<='+span+';'+
   'if(t==null||x.hour-t>=48){const better=opts.filter(q=>q.'+field+op+'first.'+field+'&&'+qualifies+');'+
   'const win=better.find(q=>better.every(b=>q.p===b.p||('+dom+')&&('+difference+')));'+
   'if(win)return {action:"探路",target:win.p,state:{...x.state,__lastFork:x.hour}};}'+keep+'}'
}

function permutations(xs){
 if(xs.length<2)return [xs]
 return xs.flatMap((q,i)=>permutations(xs.toSpliced(i,1)).map(r=>[q,...r]))
}

// Rotate the order of the *same* visible options, then conceal the
// disambiguating facts. A resident must refrain if the evidence vanishes.
export function testOrder(code,sample,criterion){
 const {picked,from,to}=sample
 const nearby=picked.input.nearby
 const orders=permutations(nearby)
 const inputs=orders.map(xs=>({...picked.input,state:{},nearby:xs}))
 const hidden={...picked.input,state:{},nearby:nearby.map(q=>{
  if(q===from)return q
  const copy={...q}
  for(const k of criterion.rank)copy[k]=from[k]
  return copy
 })}
 const evaluate=xs=>run('xs=>xs.map(x=>('+code+')(x))',xs)
 // Bound each input to the VM even for a full notebook of observations.
 for(let i=0;i<inputs.length;i+=3){
  const result=evaluate(inputs.slice(i,i+3))
  if(result.some(out=>out.action!=='探路'||out.target!==to.p))return
 }
 if(evaluate([hidden])[0].action!=='默认')return
 return {orders:orders.length,concealed:'交还本能',fields:criterion.measured}
}
