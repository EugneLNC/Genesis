import {DatabaseSync} from 'node:sqlite'
import {existsSync,realpathSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// A gallery session exists only in the isolated launcher and the offline tour.
// Pass the same immutable pair to the archive and to any comparison worker.
function stamp(file){
 const s=statSync(file,{bigint:true})
 if(!s.isFile())throw Error('找不到已封存的本地图集')
 return [s.dev,s.ino,s.size,s.mtimeNs].join('/')
}
export function gallerySession(local,source){
 const file=resolve(local),gallery=realpathSync(source)
 if(existsSync(file))throw Error('图集观察需要新的临时目录')
 return Object.freeze({file,gallery,source:stamp(gallery)})
}
export function isGallery(path){
 return typeof path?.file==='string'&&typeof path.gallery==='string'&&typeof path.source==='string'
}

export function openGallery(path,readOnly=false){
 const {file,gallery,source}=path
 if(stamp(gallery)!==source)throw Error('图集已更新，请重新打开')
 const existing=existsSync(file)
 if(existing&&stamp(file)===source)throw Error('请勿将图集用作临时存档')
 const db=new DatabaseSync(file,{readOnly,timeout:1000})
 try{
  if(existing&&db.prepare('select source from main.gallery_session').get()?.source!==source)
   throw Error('该临时档属于另一份图集')
  // Parameter binding alone does not quote URI delimiters in Windows names.
  // mode=ro also makes a missing file an error instead of creating an empty DB.
  db.prepare('ATTACH DATABASE ? AS original').run(pathToFileURL(gallery).href+'?mode=ro')
  if(db.prepare('pragma original.journal_mode').get().journal_mode!=='delete'||stamp(gallery)!==source)
   throw Error('请使用已经封存的离线图集')
  return db
 }catch(e){db.close();throw e}
}

// Only the tiny world directory and seal numbers are writable metadata.
// World bodies fall through to the source until the first local checkpoint.
// A view uses the unqualified name for reads. Every writer targets main.
export function mountGallery(db,path,writer=false){
 const version=db.prepare('pragma original.data_version')
 const epoch=version.get().data_version
 const tables=new Set(db.prepare("select name from original.sqlite_schema where type='table'").all().map(r=>r.name))
 if(!tables.has('worlds')||!tables.has('frames')||!tables.has('kv'))throw Error('离线图集目录不完整')
 if(writer&&!db.prepare("select 1 from main.sqlite_schema where name='gallery_session'").get()){
  db.exec('BEGIN IMMEDIATE')
  try{
   db.exec('create table main.gallery_session(source text); insert into main.worlds(id,title,hour) select id,title,hour from original.worlds')
   db.prepare('insert into main.gallery_session values(?)').run(path.source)
   if(tables.has('sealed_head'))db.exec('insert into main.sealed_head select * from original.sealed_head')
   // No dummy frame. Reserve every source ID (including gaps in sparse tours).
   for(const name of ['frames','saves'])if(tables.has(name))
    db.exec(`insert into main.sqlite_sequence(name,seq) select '${name}',coalesce(max(id),0) from original.${name}`)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 db.exec(`create temp view worlds as select id,title,hour,
  coalesce(body,(select o.body from original.worlds o where o.id=l.id)) as body from main.worlds l`)
 for(const name of ['frames','notes','advance','census','saves','saved_frame','terrain_history','history1','kv']){
  if(!tables.has(name))continue
  // A verified recovery block or a changed preference can replace a source
  // row. The remaining tables are append-only across the session boundary.
  const key=name==='history1'?'f':name==='kv'?'k':null
  const skip=key?`where not exists (select 1 from main.${name} l where l.${key}=o.${key})`:''
  db.exec(`create temp view ${name} as select * from main.${name} union all select * from original.${name} o ${skip}`)
 }
 return ()=>{
  if(version.get().data_version!==epoch)throw Error('图集已更新，请重新打开')
 }
}
