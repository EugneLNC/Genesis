import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {deserialize} from 'node:v8'
import {valleyAlbum} from '../core/valley-album.mjs'
import {frameBytes} from '../core/ledger-codec.mjs'
import {expandState} from '../core/archive-codec.mjs'
import {path,installed} from './dawn-samples.mjs'

function fixture(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec('create table frames(id integer primary key,w,t,data);create table census(w,f integer primary key,t,human,births,deaths,hungry,stock);create index shown on census(w,f)')
 const post=db.prepare('insert into frames values(?,?,?,?)'),note=db.prepare('insert into census values(?,?,?,?,?,?,?,?)')
 const add=(id,w,t,human,stock=0,sample=true)=>{
  const x={t,river:true,population:{human,stock},society:{groups:[{id:w,p:32800+w,n:human,stock,name:'村'+w}]}}
  post.run(id,w,t,JSON.stringify(x))
  if(sample)note.run(w,id,t,human,0,0,0,stock)
 }
 const asked=[]
 const read=(id,fid,data)=>{asked.push(fid);return JSON.parse(data)}
 const album=(...args)=>valleyAlbum(db,args[0],args[1],read,args[2])
 return {asked,add,album}
}
test('分支中途开始，首末时刻都没有人口采样也能回看，不跨界',t=>{
 const {add,album,asked}=fixture(t)
 add(3,4,0,93)
 add(4,2,157,11,3,false)
 add(5,2,168,12,9)
 add(6,2,171,10,2,false)
 add(7,2,171,5,4)
 add(8,2,172,0,0)
 assert.match(album(2,4).hint,/第一幅/)
 assert.throws(()=>album(2,3))
 const b=album(2,6)
 assert.deepEqual(asked,[4,6,5])
 assert.deepEqual(b.points,[[4,157,11,3],[5,168,12,9],[6,171,10,2]])
 assert.equal(b.beats[0].p,32802)
 assert.match(b.beats[0].heading,/接续/)
 assert.ok(b.beats.every(x=>x.fid<=6&&x.local.name==='村2'))
 assert.throws(()=>album(2,6,4))
})
test('同一时刻的两幅画面保留各自的序号，绝不挑中之后的神迹',t=>{
 const {add,album}=fixture(t)
 for(let i=1;i<=5;i++)add(i,3,0,i*10)
 const book=album(3,4)
 assert.deepEqual(book.beats.map(b=>[b.t,b.fid,b.stat.human]),[[0,1,10],[0,4,40]])
})
test('长局保留实际的低谷和变故，读图不超过八张',t=>{
 const {add,album,asked}=fixture(t)
 for(let i=0;i<4200;i++)add(i+1,1,i*24,i===110?3:55,i===1449?1:99)
 const out=album(1,4200)
 assert.ok(asked.length<=8)
 assert.ok(out.points.length<=154)
 for(const f of [1,111,1450,4200]){
  assert.ok(out.beats.find(x=>x.fid===f))
  assert.ok(out.points.find(x=>x[0]===f))
 }
})
test('晨光的每一页与实际历史对齐，可选择另一部落固定机位', {skip:!installed},t=>{
 const db=new DatabaseSync(path,{readOnly:true})
 t.after(()=>db.close())
 const guide=deserialize(expandState(db.prepare("select body from kv where k='dawn'").get().body))
 const view=(id,f,data)=>deserialize(frameBytes(db,id,f,data))
 for(const r of guide.rooms){
  const a=valleyAlbum(db,r.id,r.fid,view)
  if(a.hint){assert.notEqual(r.key,'delta');continue}
  for(const q of a.beats){
   const s=view(r.id,q.fid,db.prepare('select data from frames where w=? and id=?').get(r.id,q.fid).data)
   assert.equal(q.t,s.t)
   assert.equal(q.stat.human,s.population.human)
   assert.equal(q.stat.stock,Math.round(s.population.stock))
   assert.equal(q.p,a.beats[0].p)
   if(q.detail)assert.ok(q.detail.t<=q.t)
  }
  if(r.key==='delta'){
   const b=valleyAlbum(db,r.id,r.fid,view,2)
   assert.notEqual(b.beats[0].p,a.beats[0].p)
   assert.equal(a.beats[1].stat.stock,11)
   assert.equal(a.beats.at(-1).stat.stock,178)
  }
 }
})
