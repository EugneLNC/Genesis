import {test} from 'node:test'
import assert from 'node:assert/strict'
import {think} from '../core/agency-vm.mjs'

test('Only JSON crosses the boundary. Local edits cannot mutate the original observation',()=>{
 const input={id:7,near:[{food:3,p:5}],notes:'河岸\n"风"\u0000🌱',options:[undefined,1],missing:undefined}
 const before=structuredClone(input)
 assert.deepEqual(think('({near,notes,options})=>{near[0].p++;return {near,notes,options}};',input),
  {near:[{food:3,p:6}],notes:input.notes,options:[null,1]})
 assert.deepEqual(input,before)
 for(const v of ['英文与中文\n"\\\u0000',12.25,null,false,[3,5],{n:12}]){
  assert.deepEqual(think('观察 => 观察.value',{value:v}),v)
 }
 const special=JSON.parse('{"__proto__":{"visible":17},"region":"west"}')
 assert.equal(think('s=>s.visible??null',special),null)
 assert.deepEqual(think('s=>s',special),special)
 assert.equal(think('s=>s.a',Object.assign(Object.create(null),{a:3})),3)
})

test('No time, native randomness, dynamic compiler, host APIs or asynchronous work',()=>{
 const types=think(`s=>[
  typeof Date,typeof performance,typeof Math.random,typeof crypto,typeof eval,typeof Function,
  typeof fetch,typeof XMLHttpRequest,typeof WebSocket,typeof process,typeof require,typeof module,
  typeof os,typeof std,typeof Deno,typeof console,typeof document,typeof Promise,typeof Worker,
  typeof SharedArrayBuffer,typeof Atomics,typeof setTimeout,typeof WebAssembly,
  typeof (function(){}).constructor,typeof (async function(){}).constructor,
  typeof (function*(){}).constructor,typeof (async function*(){}).constructor
 ]`,{})
 assert.ok(types.every(t=>t==='undefined'))
 for(const code of ['s=>Date.now()','s=>Math.random()','s=>eval("1")','s=>new Function("return 1")',
  'async s=>s','s=>(async()=>0)()','s=>{void import("unavailable");return 1}']){
  assert.throws(()=>think(code,{}),Error)
 }
 assert.equal(think('s=>3',{}),3)
})

test('Each call owns a new realm even after changes to globals and a thrown exception',()=>{
 const write='s=>{globalThis.secret=s.secret;Math.memo=1;JSON.stringify=()=>null;return {value:secret}}'
 const inspect='s=>[typeof secret,typeof Math.memo,typeof JSON.stringify]'
 const clean=['undefined','undefined','function']
 assert.deepEqual(think(write,{secret:3}),{value:3})
 assert.deepEqual(think(inspect,{}),clean)
 assert.throws(()=>think('s=>{globalThis.secret=s.note;throw {get message(){return s.note}}}',{note:'never-forward'}),
  error=>error instanceof Error&&!error.message.includes('never-forward'))
 assert.deepEqual(think(inspect,{}),clean)
 assert.equal(think('s=>new Set(s.values).size',{values:[1,1,5]}),2)
})

test('Host hooks are never invoked. No custom objects or cyclic inputs',()=>{
 let hooks=0
 const loop={};loop.loop=loop
 const get=()=>{hooks++;return 0}
 for(const x of [null,42,[],{n:Infinity},loop,{x:new Map()},{x:()=>0},{x:{toJSON:get}},
  Object.defineProperty({},'x',{get}),new Proxy({},{get,ownKeys:get}),{v:new Proxy({},{get})}]){
  assert.throws(()=>think('s=>1',x),Error)
 }
 assert.equal(hooks,0)
})

test('Diagnostics expose only a fixed error category, never data from a guest',()=>{
 const secret='private-being-tested'
 for(const [code,kind] of [
  ['x=>unknownName(x.secret)','ReferenceError'],
  ['x=>x.absent[x.secret]','TypeError'],
  ['x=>new Array(-1)','RangeError'],
  ['x=>{const e=new TypeError(x.secret);Object.defineProperty(e,"message",{get(){while(true){}}});throw e}','TypeError']
 ]){
  assert.throws(()=>think(code,{secret}),e=>e.message==='思考执行失败 · '+kind)
 }
 assert.throws(()=>think('x=>{throw {name:"TypeError",message:x.secret}}',{secret}),
  e=>e.message==='思考执行失败或资源不足')
 assert.equal(think('x=>1',{}),1)
})

test('Code, input and output byte limits include UTF-8 and JSON quoting',()=>{
 assert.equal(think('s=>1'.padEnd(14*1024),{}),1)
 assert.throws(()=>think('s=>1'.padEnd(14*1024-2)+'汉',{}),/14 KiB/)
 assert.equal(think('s=>s.v.length',{v:'a'.repeat(32760)}),32760)
 assert.throws(()=>think('s=>0',{v:'a'.repeat(32761)}),/32 KiB/)
 assert.throws(()=>think('s=>0',{v:'水'.repeat(11000)}),/32 KiB/)
 assert.equal(think('s=>s.v',{v:'a'.repeat(8190)}).length,8190)
 assert.throws(()=>think('s=>s.v',{v:'a'.repeat(8191)}),/8 KiB/)
 assert.throws(()=>think('s=>s.v',{v:'火'.repeat(2731)}),/8 KiB/)
})

test('Only an explicit host rewrite admits a 16 KiB reply, including JSON escaping',()=>{
 const draft='s=>({code:s.v,learn:"u=>null"})',header=Buffer.byteLength(JSON.stringify({code:'',learn:'u=>null'}))
 const value='河'.repeat(3500)+'"'.repeat(400)
 const input={rewrite:true,v:value+'a'.repeat(16384-header-3500*3-400*2)}
 const expected={code:input.v,learn:'u=>null'}
 assert.equal(Buffer.byteLength(JSON.stringify(expected)),16384)
 for(const options of [undefined,{rewrite:1},{rewrite:'true'},{rewrite:false}])
  assert.throws(()=>think(draft,input,options),/8 KiB/)
 assert.deepEqual(think(draft,input,{rewrite:true}),expected)
 assert.throws(()=>think(draft,{v:input.v+'a'},{rewrite:true}),/16 KiB/)
 assert.throws(()=>think('s=>"x".repeat(16383)',{},{rewrite:true}),/16 KiB/)
 assert.throws(()=>think(draft,input),/8 KiB/)
 assert.equal(think('u=>null',{notes:[]},{rewrite:true}),null)
})

test('A program can emit a complete child function but never execute it in the host',()=>{
 const rethink='u=>{const f=x=>({pick:x.choices.length-1,memory:{n:1}});return {code:f.toString(),idea:u.notes[0].report}}'
 const child=think(rethink,{notes:[{report:'目击'}]},{rewrite:true})
 assert.equal(child.idea,'目击')
 assert.equal(typeof child.code,'string')
 assert.deepEqual(think(child.code,{choices:[{act:'照原意'},{act:'等待'}]}),{pick:1,memory:{n:1}})
 assert.equal(think('x=>typeof f',{}),'undefined')
})

test('Holes in sparse input arrays consume the JSON budget',()=>{
 const row=Array(2000)
 assert.equal(think('s=>s.v.filter(x=>x===null).length',{v:row}),2000)
 assert.throws(()=>think('s=>1',{v:[row,row,row]}),/普通 JSON/)
})

test('Invalid syntax, coercion and non-JSON values cause errors instead of silent data loss',()=>{
 for(const code of [null,'','function(s){return 1}','s=>{','s=>1, (s=>2)','s=>undefined',
  's=>NaN','s=>Infinity','s=>3n','s=>({bad:undefined})','s=>()=>1','s=>new Map()','s=>[,,3]',
  's=>({get x(){return 1}})','s=>({[Symbol()]:true})','s=>{s.self=s;return s}',
  's=>Array.from({length:2050},()=>1)','s=>new Array(4000000)']){
  assert.throws(()=>think(code,{}),Error,String(code))
 }
})

test('Fixed interpreter budget, stack and memory exhaustion never poison the next decision',()=>{
 for(let i=0;i<2;i++){
  assert.throws(()=>think('s=>{while(true){}}',{}),/指令预算/)
  assert.throws(()=>think('s=>{function f(){return f()}return f()}',{}),Error)
  assert.throws(()=>think('s=>new Array(2000000).fill(1).length',{}),Error)
  assert.equal(think('s=>s.values.reduce((a,b)=>a+b,0)',{values:[1,2,3]}),6)
 }
})
