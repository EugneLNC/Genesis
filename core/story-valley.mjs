// Each playable tale is a private starting moment, from the same verified
// public + private record used for the gallery. Never attach the gallery as
// a writable store or treat IDs from it as IDs in the player's world.
import {DatabaseSync} from 'node:sqlite'
import {fileURLToPath} from 'node:url'
import {deserialize} from 'node:v8'
import {expandState} from './archive-codec.mjs'
import {readField} from './field-source.mjs'
import {windDesk} from './wind-mail.mjs'
import {beginEpoch} from './epoch.mjs'

const file=fileURLToPath(new URL('../showcase/dawn.sqlite',import.meta.url))
const openings={
 grain:['ridge',120,'三份口粮'],
 rain:['ridge',336,'雨落谁家'],
 letter:['bankroad',184,'一封信，两座村']
}
export function storyStart(id){
 if(typeof id!=='string'||!Object.hasOwn(openings,id))throw Error('这里没有这段故事。')
 const [key,t,title]=openings[id]
 let room,fid
 try{
  const db=new DatabaseSync(file,{readOnly:true})
  try{
   const doc=deserialize(expandState(db.prepare("select body from kv where k='dawn'").get().body))
   room=doc.rooms.find(item=>item.key===key)
   if(room)fid=db.prepare('select id from frames where w=? and t=? order by id desc limit 1').get(room.id,t)?.id
  }finally{db.close()}
 }catch{throw Error('没有找到完整的河谷故事。请检查 showcase 里的 dawn.sqlite。')}
 if(!fid)throw Error('这段故事缺少开头的记录。')
 const w=readField({path:file,id:room.id,fid,t})
 if(w?.river?.play!=='sandbox'||w.t!==t||!w.river?.agency||id==='letter'&&windDesk(w,{edition:78}).book?.v!==78)
  throw Error('故事的起点无法核对，原来的世界仍在。')
 delete w.parent
 beginEpoch(w,null,{kind:'story',key:id,t})
 if(id==='grain')w.river.attention=1
 w.storyValley={id,start:t}
 w.title=title
 w.offline=true
 return w
}
export function playerTitle(value){
 if(value==null||value==='')return ''
 if(typeof value!=='string'||Array.from(value).length>14||/[\p{Cc}\p{Cf}]/u.test(value))throw Error('请给世界取一个十四字以内的名字。')
 return value.trim()
}
