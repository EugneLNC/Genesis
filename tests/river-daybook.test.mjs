import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {serialize,deserialize} from 'node:v8'
import {installed,path} from './dawn-samples.mjs'
import {daybook} from '../core/daybook.mjs'
import {frameBytes} from '../core/ledger-codec.mjs'
const live=(db,w,fid,params)=>daybook(db,w,fid,(n,f,b)=>deserialize(frameBytes(db,n,f,b)),params)
const fake=(body)=>{
 const db=new DatabaseSync(':memory:')
 try{
  db.exec('create table frames(id integer primary key,w integer,t integer,data blob)')
  let fid=0
  const insert=(t,fields={},w=7)=>{
   const row={river:{play:'sandbox'},people:[[19,18001+t,'human','阿苗',1,'散步',1]],population:{human:1},events:[],t,...fields}
   db.prepare('insert into frames values(?,?,?,?)').run(++fid,w,t,serialize(row))
   return fid
  }
  body(insert,(f=fid,args)=>daybook(db,7,f,(_w,_f,data)=>deserialize(data),args))
 }finally{db.close()}
}
test('阿竹的一天是 25 个历史时刻，三趟送入七份，净增与送粮分开看',{skip:!installed},()=>{
 const db=new DatabaseSync(path,{readOnly:true})
 try{
  const end=db.prepare('select max(id) f from frames where w=1 and t=336').get().f
  const r=live(db,1,end)
  const a=r.cast[0]
  assert.equal(a.name,'阿竹')
  assert.equal(a.beats.length,25)
  assert.deepEqual(a.beats.map(b=>b.t),Array.from({length:25},(_,i)=>312+i))
  assert.equal(a.beats[a.highlight].news.title,'收割损耗多了')
  assert.match(a.beats[a.highlight].news.body,/91%.*48%/)
  assert.deepEqual([a.id,a.life,a.drop,a.runs],[10,1,7,3])
  assert.deepEqual(a.home,{name:'芦苇',stock:91,now:114})
  assert.deepEqual([r.from.stock,r.now.stock,r.stored,r.writes,r.tried],[160,178,40,5,17])
  for(const c of r.cast)for(const b of c.beats){
   const v=deserialize(frameBytes(db,1,b.fid,db.prepare('select data from frames where w=1 and id=?').get(b.fid).data))
   assert.equal(v.t,b.t)
   assert.equal(v.people.find(a=>a[0]===c.id&&a[6]===c.life)?.[1],b.p)
  }
  assert.equal(live(db,1,end,{who:17,life:1}).cast[0].name,'阿阳')
  assert.equal(live(db,1,end,{who:17,life:1}).cast[0].beats.at(-1).act,'觅食')
  assert.ok(live(db,1,end,{who:17,life:2}).hint)
  assert.ok(live(db,1,end,{clan:300}).hint)
 }finally{db.close()}
})

test('同小时多条命令取最后的已知画面，实际送粮只记一次，不读另一个世界和这以后',()=>fake((put,get)=>{
 const e={id:19,t:2,life:1,seq:4,msg:'阿苗把 3 份豆子送进粮仓。',type:'delivery'}
 put(1,{events:[{...e,t:1,seq:1}]})
 put(2,{events:[e]})
 put(5,{},3)
 const fid=put(2,{events:[e],people:[[19,100,'human','阿苗',1,'读信',1]]})
 put(2,{events:[{...e,seq:5}]})
 put(3)
 const r=get(fid)
 const x=r.cast[0]
 assert.equal(x.drop,3)
 assert.equal(x.beats.at(-1).p,100)
 assert.equal(r.span,1)
 assert.equal(r.now.stock,null)
 assert.equal(get().cast[0].drop,6)
 assert.ok(get(3).hint)
}))
test('历史缺口不插值，没满一天时标清长度',()=>fake((put,get)=>{
 put(0)
 put(50)
 assert.ok(get().hint)
 put(51)
 put(52)
 const r=get()
 assert.deepEqual([r.start,r.end,r.span],[50,52,2])
 assert.ok(get(100).hint)
 assert.ok(get(-1).hint)
}))
test('同一人的前后两次生命分开。没有归因给别人的纪事，也不暴露内心和私稿。',()=>fake((put,get)=>{
 put(0)
 put(1,{people:[],events:[{type:'death',id:19,t:1,life:1,p:18001,detail:{kind:'human'},msg:'阿苗去世'}]})
 put(2,{people:[[19,18004,'human','阿苗',3,'走路',2]],events:[{id:19,t:2,life:1,type:'delivery',msg:'阿苗把 9 份豆子送进粮仓。'}]})
 put(3,{people:[[19,18005,'human','阿苗',3,'进食',2]],bulletin:{t:3,title:'秘密',who:3,body:'不该出现'},private:'秘密',events:[{type:'policy',msg:'秘密',id:19,life:2,t:3}]})
 const old=get(undefined,{who:19,life:1}).cast[0],now=get(undefined,{who:19,life:2}).cast[0]
 assert.equal(old.beats[1].dead,true)
 assert.equal(old.beats[2].absent,true)
 assert.ok(now.beats[0].absent&&now.beats[1].absent)
 assert.equal(now.beats[2].p,18004)
 assert.equal(now.drop,0)
 assert.equal(old.drop,0)
 assert.ok(!JSON.stringify([old,now]).includes('秘密'))
}))
test('只按当时可知的动向选同行人，不挑成绩好的故事',()=>fake((put,get)=>{
 const people=[[4,0,'human','阿美',2,'收割',1],[7,1,'human','阿苗',3,'歇息',2],[2,103,'deer','鹿',0,'走',1]]
 put(10,{people})
 put(11,{people,bulletin:{kind:'学问',t:11,who:7,life:2,title:'失手',body:'昨天的办法没有奏效。',pair:{unpublished:'秘密'}}})
 assert.equal(get().cast[0].id,7)
 assert.equal(get(undefined,{clan:2}).cast[0].id,4)
 assert.equal(get().cast.length,2)
 assert.ok(!JSON.stringify(get()).includes('秘密'))
 put(12,{people:[]})
 assert.ok(get().cast.every(a=>a.beats[2].absent))
}))
