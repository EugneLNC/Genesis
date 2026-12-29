// Rehydrate only the requested frame from the offline exhibit via the engine's
// own read-only, verified branch reader. No writable database and no API.
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'
import {deserialize} from 'node:v8'
import {expandState} from '../core/archive-codec.mjs'
import {readField} from '../core/field-source.mjs'
export const path=fileURLToPath(new URL('../showcase/dawn.sqlite',import.meta.url))
export const installed=existsSync(path)
export function scene(key,t=null){
 const db=new DatabaseSync(path,{readOnly:true})
 let room
 try{
  const doc=deserialize(expandState(db.prepare("select body from kv where k='dawn'").get().body))
  room=doc.rooms.find(x=>x.key===key)
 }finally{db.close()}
 if(!room)throw Error('展厅不存在 '+key)
 const hour=t??room.hour
 const fid=t===null?room.fid:room.moments[t]
 if(!fid)throw Error('没有这个时间的标记 '+hour)
 return readField({path,id:room.id,fid,t:hour})
}
