import {schedule,resultOf} from './agency-helpers.mjs'
import {isProxy} from 'node:util/types'
import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-wasmfile-release-sync'

// Cache only the WASM engine, never a resident function, context or runtime.
const engine=await newQuickJSWASMModuleFromVariant(variant)
const programBytes=14*1024,inputBytes=32*1024
const maxPolls=48
const intrinsics={BaseObjects:true,JSON:true,Eval:true,Promise:true,MapSet:true,RegExp:true}
const arrow=/^(?:[$_\p{ID_Start}][$\p{ID_Continue}]*|\([\s\S]*?\))\s*=>/u
const invalid=()=>{throw Error('思考输入需要普通 JSON 对象')}

// JSON.stringify alone would invoke getters and toJSON hooks on the host.
// Check own data descriptors first. Missing optional values follow normal
// JSON semantics. Only a JSON string, never the caller's object, crosses.
function observation(value){
 if(!value||typeof value!=='object'||isProxy(value)||Array.isArray(value))invalid()
 let remaining=inputBytes,nodes=4096
 function check(v,depth){
  if(depth>24||--nodes<0||remaining<0)invalid()
  if(v===undefined||v===null||typeof v==='boolean'||Number.isFinite(v))return
  if(typeof v==='string'){remaining-=v.length;return}
  if(typeof v!=='object'||isProxy(v))invalid()
  const array=Array.isArray(v),proto=Object.getPrototypeOf(v)
  if(array?proto!==Array.prototype||v.length>4096:proto!==Object.prototype&&proto!==null)invalid()
  const keys=Reflect.ownKeys(v)
  // JSON.stringify expands every hole to null. Count the slots up front
  // so nested sparse arrays cannot cause a large temporary allocation.
  if(array&&(nodes-=Math.max(0,v.length+1-keys.length))<0)invalid()
  for(const key of keys){
   const desc=Object.getOwnPropertyDescriptor(v,key)
   if(typeof key!=='string'||!Object.hasOwn(desc,'value'))invalid()
   remaining-=key.length
   check(desc.value,depth+1)
  }
 }
 check(value,0)
 if(remaining<0)invalid()
 const text=JSON.stringify(value)
 if(Buffer.byteLength(text)>inputBytes)throw Error('思考输入超过 32 KiB')
 return text
}

// The engine needs its compiler and async function prototypes to install
// this trusted prelude. Remove their guest entry points BEFORE loading the
// separately compiled decision. The prelude itself is never a guest global.
const prelude=outputBytes=>`"use strict";(()=>{
 const hide=(o,k)=>Object.defineProperty(o,k,{value:undefined,configurable:false,writable:false})
 const proto=Object.getPrototypeOf, text=Function.prototype.toString, apply=Reflect.apply
 const parse=JSON.parse, send=JSON.stringify, keys=Reflect.ownKeys
 const desc=Object.getOwnPropertyDescriptor, own=Object.hasOwn, finite=Number.isFinite
 const array=Array.isArray, ap=Array.prototype, op=Object.prototype
 const reference=ReferenceError.prototype, type=TypeError.prototype, range=RangeError.prototype
 for(const f of [()=>0,function*(){},async()=>0,async function*(){}])hide(proto(f),'constructor')
 hide(Math,'random')
 for(const k of ['Function','eval','Promise','Date','performance','crypto'])hide(globalThis,k)
 Object.freeze(op);Object.freeze(ap)
 let nodes=2048,remaining=${outputBytes}
 function json(v,depth){
  if(depth>24||--nodes<0)return false
  if(v===null||typeof v==='boolean'||finite(v))return true
  if(typeof v==='string')return (remaining-=v.length)>=0
  if(typeof v!=='object')return false
  const list=array(v),p=proto(v)
  if(list?p!==ap||v.length>2048:p!==op&&p!==null)return false
  const names=keys(v)
  if(list&&names.length!==v.length+1)return false
  for(let i=0;i<names.length;i++){
   const k=names[i]
   if(list&&k==='length')continue
   if(typeof k!=='string'||(remaining-=k.length)<0||list&&k!==''+i)return false
   const d=desc(v,k)
   if(!d.enumerable||!own(d,'value')||!json(d.value,depth+1))return false
  }
  return true
 }
 return (f,input,source)=>{
  if(typeof f!=='function'||apply(text,f,[])!==source)return
  let out
  try{out=f(parse(input))}catch(e){
   // Only classify. Neither an exception's properties nor a stack trace
   // should be forwarded as feedback to a different learning program.
   if(e!==null&&typeof e==='object'){
    const p=proto(e)
    if(p===reference)return 1
    if(p===type)return 2
    if(p===range)return 3
   }
   throw e
  }
  if(!json(out,0))return
  const encoded=send(out)
  if(typeof encoded==='string'&&encoded.length<=${outputBytes})return encoded
 }
})()`

// The caller chooses this envelope before compiling the guest. Ordinary
// decisions cannot opt in by adding a flag to their observation or reply.
const decisions=prelude(8192),rewrites=prelude(16384)
const categories=['','ReferenceError','TypeError','RangeError']

// The helper only accepts the same checked JSON that the VM would see.
// Discard a speculative failure, then let the real caller decide how to
// handle it (in exactly the usual order).
export function anticipate(code,input){
 if(typeof code!=='string'||code.length>programBytes||Buffer.byteLength(code)>programBytes)return
 try{return schedule(code,observation(input))}catch{return}
}

export function think(code,input,{rewrite=false,ticket}={}){
 const kib=rewrite===true?16:8
 if(typeof code!=='string'||code.length>programBytes||Buffer.byteLength(code)>programBytes)
  throw Error('思考程序须在 14 KiB 以内')
 const source=code.trim().replace(/;$/,'').trimEnd()
 if(!arrow.test(source)||source.includes('\0'))throw Error('思考程序需要一个箭头函数')
 const text=observation(input)
 if(ticket&&kib===8){
  const out=resultOf(ticket,code,text)
  if(out!==undefined)return out
 }
 let polls=0
 // Count interpreter checks, not milliseconds or host scheduling delays.
 const rt=engine.newRuntime({memoryLimitBytes:8*1024**2,maxStackSizeBytes:256*1024,
  interruptHandler:()=>++polls>maxPolls})
 const owned=[]
 let vm
 function take(handle){owned.push(handle);return handle}
 function checked(result,message){
  if(result.error){
   // Never dump a guest exception. It may itself contain getters or secrets.
   result.error.dispose()
   throw Error(polls>maxPolls?'思考超出指令预算':message)
  }
  return take(result.value)
 }
 try{
  vm=rt.newContext({intrinsics})
  const guard=checked(vm.evalCode(kib===16?rewrites:decisions,'guard.js'),'思考环境初始化失败')
  const fn=checked(vm.evalCode('"use strict";(\n'+source+'\n)','decision.js',{type:'global',strict:true}),'思考程序语法错误')
  const result=checked(vm.callFunction(guard,vm.undefined,fn,take(vm.newString(text)),take(vm.newString(source))),
   '思考执行失败或资源不足')
  if(polls>maxPolls)throw Error('思考超出指令预算')
  const kind=vm.typeof(result)
  if(kind==='number')throw Error('思考执行失败 · '+categories[vm.getNumber(result)])
  if(rt.hasPendingJob()||kind!=='string')throw Error('须同步返回 '+kib+' KiB 以内的普通 JSON')
  const answer=vm.getString(result)
  if(Buffer.byteLength(answer)>kib*1024)throw Error('思考输出超过 '+kib+' KiB')
  return JSON.parse(answer)
 }finally{
  for(let i=owned.length-1;i>=0;i--)owned[i].dispose()
  vm?.dispose()
  rt.dispose()
 }
}
