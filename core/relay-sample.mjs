import {fresh,center} from './sim.mjs'
import {add} from './world.mjs'
import {acceptPolicy} from './ai.mjs'
import {compareBoth} from './compare.mjs'

// The program only proposes actions. Movement, consent, hunger, harvesting,
// transfer and storage are resolved by the normal simulation.
export const relay={
 name:'接力运粮',method:'比较独运和协作的实际入仓量与饥饿时间',
 code:`x=>{
  if(x.food<55 || x.water<35) return {action:'默认'}
  if(x.exchange?.stage==='送出'){
   const b=x.peers.find(p=>p.id===x.exchange.peer)
   if(b && b.d<=1)return {action:'交接',peer:b.id,reason:'当面交给接应者'}
   return {action:'等待',reason:'等约好的同伴靠近'}
  }
  const partner=x.peers.find(b=>b.d<=2&&b.space>=2&&b.food>55&&b.trust>=35)
  if(x.bag>=2&&partner&&x.last!=='邀请')
   return {action:'邀请',peer:partner.id,quantity:2,reason:'询问附近同伴是否愿意分运'}
  if(x.bag>=2&&x.choices.入仓!=null)return {action:'入仓',reason:'暂时无人接应，亲自送粮'}
  if(x.choices.觅食!=null)return {action:'觅食',reason:'继续采集已知食物'}
  return {action:'默认'}
 }`
}

export function relayTrial(){
 const w=fresh('empty',753)
 w.livingHistory=true
 for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){
  const p=center+x+256*y
  w.tiles[p]=4;w.items[p]=''
 }
 const a=add(w,'human',center),b=add(w,'human',center+1)
 a.bag=2;a.food=81;b.trait='互助';b.food=81
 w.build[center+4]={kind:'store',stock:0,by:b.id}
 for(const d of [-2,-3,-257,256,510,-515,768])w.items[center+d]='bean'
 acceptPolicy(w,a,{name:'亲自运粮',summary:'有两份粮就自己送到仓库。',method:'记录单次运送耗时',
  code:`x=>({action:x.food<55?'默认':x.bag>=2&&x.choices.入仓!=null?'入仓':x.choices.觅食!=null?'觅食':'默认'})`},'solo')
 const comparison=compareBoth(w,a.id,relay,'relay')
 const {handoffs,relayDelivered}=comparison.after
 return {v:'离线示例',world:0,person:a.id,actor:a.name,name:relay.name,t:w.t,code:relay.code,previous:a.policy.code,method:relay.method,comparison,
  summary:'本机离线示例。旧计划由本人独运，新计划先邀请同伴接应。原处境实交 '+handoffs+' 份，其中接应者实际送入粮仓 '+relayDelivered+' 份。示例程序由开发者编写，不消耗模型额度，也不会写入当前世界。'}
}
