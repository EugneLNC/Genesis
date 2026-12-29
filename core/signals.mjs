// A channel between two nearby people. The engine neither interprets a
// symbol nor promotes it to a fact, an instruction or an executable method.
import {dist,valid} from './web/land.js'

const capacity=8,lifeHours=24,sendInterval=2
const blank=Object.freeze([])
const positive=n=>Number.isSafeInteger(n)&&n>0
const clock=t=>Number.isSafeInteger(t)&&t>=0
const resident=(w,id)=>positive(id)?w?.people?.[id-1]:undefined
const speaker=a=>a?.kind==='human'&&!a.dead&&(a.hp===undefined||a.hp>0)&&
 positive(a.id)&&positive(a.life)&&valid(a.p)
const current=a=>a.signals?.life===a.life?a.signals:undefined
const reject=reason=>({ok:false,reason})

// Count Unicode code points, not UTF-16 units. Exclude line breaks,
// controls, invisible formatting, stray surrogates and blank-only strings.
const hidden=/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/u
function visible(s,limit){
 return typeof s==='string'&&s.length>0&&s.length<=2*limit&&[...s].length<=limit&&
  s.trim()===s&&!hidden.test(s)&&/[^\p{M}\p{Z}]/u.test(s)&&!/[\p{Zs}]/u.test(s.replaceAll(' ',''))
}
function copyBody(data){
 if(!data||typeof data!=='object'||Array.isArray(data))return
 const proto=Object.getPrototypeOf(data)
 if(proto!==Object.prototype&&proto!==null)return
 // Inputs are JSON records from the isolated VM. Avoid running accessors
 // even when a host-side caller passes an object directly.
 for(const k of Reflect.ownKeys(data)){
  if(k!=='key'&&k!=='value'&&k!=='at')return
  const d=Object.getOwnPropertyDescriptor(data,k)
  if(!d.enumerable||!Object.hasOwn(d,'value'))return
 }
 if(!Object.hasOwn(data,'key')||!visible(data.key,16))return
 const body={key:data.key}
 if(Object.hasOwn(data,'value')){
  const x=data.value
  if(typeof x!=='boolean'&&!Number.isFinite(x)&&!visible(x,48))return
  body.value=x===0?0:x
 }
 if(Object.hasOwn(data,'at')){
  if(!valid(data.at))return
  body.at=data.at
 }
 return body
}
function locationKnown(w,a,p){
 const radius=a.sight??(w.river?4:5)
 if(Number.isInteger(radius)&&radius>=0&&dist(a.p,p)<=radius)return true
 return Array.isArray(a.memory)&&a.memory.some(m=>m?.p===p&&
  (m.t==null||clock(m.t)&&m.t<=w.t)&&(m.until==null||clock(m.until)&&w.t<=m.until))
}
function recent(w,row){
 if(!clock(row?.t)||row.t>w.t||w.t-row.t>lifeHours||!positive(row.life))return false
 const from=resident(w,row.from)
 // Do not look at the other person's current position, possessions, health
 // or thoughts to decide what was heard. A new life is a different sender.
 return !!from&&from.id===row.from&&from.life===row.life
}

/**
 * Settle a single attempted transmission. The caller supplies the acting
 * resident and the {id,life} snapshot seen at decision time, and accounts
 * for the action's time cost. Recheck membership and range after movement.
 * A sender may deliver once every two hours, regardless of addressee.
 * A recipient never acts on the sender's behalf. A failed send is inert.
 * Only the last eight messages are retained. Do not silently evict a
 * delivery that has not yet had even one turn in which it could be read.
 * @param {object} w simulation world
 * @param {object} a current acting resident, not a copy
 * @param {{id:number,life:number}} target neighbor in the sender's view
 * @param {{key:string,value?:string|number|boolean,at?:number}} signal data only
 * @returns {{ok:true}|{ok:false,reason:string}}
 */
export function deliverSignal(w,a,target,signal){
 if(!clock(w?.t)||!speaker(a)||resident(w,a.id)!==a)return reject('发信者已不可用')
 const b=resident(w,target?.id)
 if(!speaker(b)||b===a||b.id!==target.id||b.life!==target.life)return reject('眼前的对象已改变')
 if(dist(a.p,b.p)>2)return reject('对方已走远')
 const body=copyBody(signal)
 if(!body)return reject('信号内容不合要求')
 if(body.at!==undefined&&!locationKnown(w,a,body.at))return reject('没有见过这个位置')
 const mine=current(a),theirs=current(b)
 if(clock(mine?.sent)&&w.t-mine.sent<sendInterval)return reject('刚发过信号')
 const inbox=Array.isArray(theirs?.inbox)?theirs.inbox.slice(0,capacity).filter(row=>recent(w,row)):[]
 if(inbox.length===capacity&&inbox.every(row=>row.t===w.t))return reject('对方此刻收到的信号太多')
 inbox.unshift({t:w.t,from:a.id,life:a.life,body})
 if(inbox.length>capacity)inbox.pop()
 a.signals={life:a.life,sent:w.t,inbox:mine?.inbox||[]}
 b.signals={life:b.life,...(clock(theirs?.sent)?{sent:theirs.sent}:null),inbox}
 return {ok:true}
}

/**
 * Return a detached immutable array, newest first, for this life's private
 * policy input. A message first appears on the NEXT turn and expires after
 * age 24. Reading does not create, prune or modify any saved state.
 * @param {object} w simulation world
 * @param {object} a current recipient, not a copy
 * @returns {ReadonlyArray<Readonly<{key:string,value?:string|number|boolean,at?:number,from:number,life:number,age:number}>>}
 */
export function readSignals(w,a){
 if(!clock(w?.t)||!speaker(a)||resident(w,a.id)!==a)return blank
 const inbox=current(a)?.inbox
 if(!Array.isArray(inbox)||!inbox.length)return blank
 const messages=[]
 for(let i=0;i<Math.min(inbox.length,capacity);i++){
  const row=inbox[i]
  if(!recent(w,row)||row.t===w.t||row.from===a.id)continue
  const body=copyBody(row.body)
  if(body)messages.push(Object.freeze({...body,from:row.from,life:row.life,age:w.t-row.t}))
 }
 return messages.length?Object.freeze(messages):blank
}
