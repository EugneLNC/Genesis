import {DatabaseSync} from 'node:sqlite'
import {serialize} from 'node:v8'
import {crc32} from 'node:zlib'
import {compressState} from '../core/archive-codec.mjs'
import {mapRecord,mapSource} from '../core/gallery-map.mjs'

// Only the gallery builder opts in. The reader never creates this table.
export function publishMap(db,id,fid,w){
 if(!w?.offline||!w.river||w.people.length<150)return
 const source=mapSource(db,id,fid)
 if(!source)return
 const data=compressState(serialize(mapRecord(w,source)),true)
 db.exec('create table if not exists gallery_map(w integer,f integer primary key,checksum integer,data blob)')
 db.prepare('insert or replace into gallery_map values(?,?,?,?)').run(id,fid,crc32(data),data)
 return data.byteLength
}

export function indexGallery(game,records){
 const recorded=game.onRecording,checkpoint=game.checkpoint.bind(game)
 const record=()=>{
  const {id,fid,w}=game
  const meta=records[id]
  if(!meta||meta.fid!==fid||meta.index||game.sealedFid!==fid)return
  const db=new DatabaseSync(game.storagePath)
  try{
   if(publishMap(db,id,fid,w))meta.index=1
  }finally{db.close()}
 }
 game.onRecording=(...args)=>{recorded(...args);record()}
 game.checkpoint=async()=>{await checkpoint();record()}
}
