// A survivor is observed for more hours than a casualty. Keep the raw
// counters on both paths for display. Assess injury, hunger and thirst only
// during the hours both persons were alive; score a rescue separately.
// Old replays did not store the pre-rounding flags, and retain the old test.
export function pairedHours(before,after){
 if(!before?.cause||!after||after.cause||!Number.isSafeInteger(before.hours)||before.hours<1||
    !Number.isSafeInteger(after.hours)||before.hours>after.hours||before.score?.length!==before.hours||
    after.score?.length!==after.hours+1||!after.exposure||after.exposure.length!==after.hours||
    typeof after.exposure!=='string'||/[^0-7]/.test(after.exposure))return after
 let danger=0,low=0,dry=0
 for(let i=0;i<before.hours-1;i++){
  const bits=Number(after.exposure[i])
  danger+=Number(!!bits)
  low+=bits&1
  dry+=(bits>>1)&1
 }
 return {...after,danger,low,dry,score:after.score.slice(0,before.hours)}
}
export function survivalLoss(before,after){
 if(after.hours<before.hours||after.cause&&!before.cause)return true
 const c=pairedHours(before,after)
 return c.danger>before.danger||c.low>before.low||c.dry>before.dry
}
export function safetyHours(q){
 // Death itself, and every missed hour thereafter, count as lost life.
 return q.score.length-1-q.danger
}
