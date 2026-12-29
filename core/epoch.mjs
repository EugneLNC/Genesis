import {enableTraffic} from './traffic.mjs'

// The database supplies the durable world/branch number. Never mint IDs in step().
export function beginEpoch(w,opening,source={kind:'new'}){
 const map=opening||w.origin?.map||(w.script?'story':w.civic?.demo?(w.civic.fruit===1?'plenty':'frontier'):w.mode)
 w.epoch=w.river?3:2
 w.origin={map,play:w.origin?.play||(w.script?'story':'sandbox'),source}
 enableTraffic(w)
 return w
}

// A small record on the actor is rebuilt between archive checkpoints. Capture
// knowledge BEFORE conversations, movement, death and the end-of-hour settlement.
export function recordIntent(w,z){
 const a=z.a
 if(a.kind!=='human')return
 const group=w.civic?.groups[a.tribe]
 let known
 if(Number.isInteger(z.target)){
  const memory=a.memory,p=z.target
  for(let i=0,n=memory.length;i<n;i++)if(memory[i].p===p){known=memory[i];break}
 }
 a.intentAt={t:w.t,life:a.life,p:a.p,tribe:a.tribe||0,nation:group?.nation||0,
  act:z.action,target:z.target,goal:a.mind?.goal,method:z.policyChoice?a.method:null,
  reason:z.reason,guide:!!z.guided,rule:!!z.e?.action,
  protect:z.toFamily?.id||z.recipient?.id||z.partner?.id||a.exchange?.peer,
  known:known?{...known}:null,food:a.food,bag:a.bag,hp:a.hp}
}

export function personMoment(w,id){
 const a=w.people.find(b=>b.id===id)
 if(!a)throw Error('这一刻尚未找到此人')
 const intent=a.intentAt?.t===w.t&&a.life===a.intentAt.life?a.intentAt:null
 const tribe=intent?.tribe??a.tribe??0,group=w.civic?.groups[tribe]
 const nation=intent?.nation??group?.nation??0
 const known=a.memory.slice().sort((a,b)=>b.t-a.t)
 return {id,life:a.life,name:a.name,t:w.t,origin:w.origin,tribe,nation,
  clan:group?.name||w.tribes?.[tribe]?.name,realm:w.civic?.nations?.[nation]?.name,
  intent,act:a.act,p:a.p,food:a.food,bag:a.bag,hp:a.hp,dead:!!a.dead,
  goal:a.mind?.goal,reason:a.mind?.reason,seen:known.filter(m=>!m.source).slice(0,3),
  heard:known.filter(m=>m.source).slice(0,3)}
}
