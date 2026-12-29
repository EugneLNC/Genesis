// Shared technical ceiling. Food, care and habitat determine sustainable population.
export const MAX_LIVE=4096
export function requireSpace(w,n=1){
 if(!Number.isSafeInteger(n)||n<1||w.people.reduce((s,a)=>s+Number(!a.dead),0)+n>MAX_LIVE)
  throw Error('当前世界最多容纳 '+MAX_LIVE+' 个活体')
}
