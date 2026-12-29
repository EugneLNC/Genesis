import net from 'node:net'
import {copyFileSync,mkdirSync,existsSync,writeFileSync,readFileSync,mkdtempSync,realpathSync,appendFileSync,rmSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomBytes} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {allowHelpers,helpersReport} from './core/agency-helpers.mjs'
import {Game} from './core/game.mjs'
import {canRehearse} from './core/field-class.mjs'
import {gallerySession} from './core/gallery-session.mjs'
import {openWorld} from './core/rivers.mjs'
import * as zlib from 'node:zlib'
import {gunzipSync,gzipSync} from 'node:zlib'
import {statSync} from 'node:fs'
import {monitorEventLoopDelay} from 'node:perf_hooks'
const root=dirname(fileURLToPath(import.meta.url))
const perf=process.argv.includes('--perf')
const growth=process.argv.includes('--growth-smoke')
const craft=process.argv.includes('--craft-smoke')
const society=process.argv.includes('--society-smoke')
const civil=process.argv.includes('--civil-smoke')
const riverLoad=process.argv.includes('--river-scale')
const growing=riverLoad&&process.argv.includes('--grow')
const loadDuration=growing?'3600':process.argv.includes('--long')?'1800':'45'
const loadSize=growing?'20':(['100','300','3000'].find(n=>process.argv.includes('--'+n))||'1000')
const riverSmoke=process.argv.includes('--rivers-smoke'),film=process.argv.includes('--rivers-video')
const dawnTest=process.argv.includes('--dawn-check'),dawnFilm=process.argv.includes('--dawn-film')
const dawn=dawnTest||dawnFilm||process.argv.includes('--dawn')
const playCheck=process.argv.includes('--play-check')
const staged=dawnTest||dawnFilm||playCheck
const compact=(riverSmoke||staged)&&process.argv.includes('--compact')
const chapter=riverSmoke&&process.argv.find(s=>s.startsWith('--chapter='))?.slice(10)
if(chapter&&!/^[a-z]+$/.test(chapter))throw Error('单章测试参数不正确')
const rivers=riverSmoke||film||process.argv.includes('--rivers')||riverLoad
const scale=riverLoad||process.argv.includes('--scale-smoke')
const test=civil||scale||perf||growth||craft||society||process.argv.includes('--smoke')
const settled=scale&&process.argv.includes('--settled')
const exhibit=settled||process.argv.includes('--exhibit')||process.argv.includes('--exhibit-smoke')
const epochSmoke=process.argv.includes('--epoch-smoke')
const epoch=epochSmoke||process.argv.includes('--epoch')
const launchedAt=Date.now()
const isolated=test||exhibit||epoch||rivers||dawn||playCheck
const titleStart=!isolated||playCheck
if((titleStart||dawn)&&!existsSync(join(root,'showcase','dawn.sqlite'))){
 console.log('首次启动，正在离线重建河谷故事。完成后会自动进入游戏。')
 const built=spawnSync(process.execPath,['--disable-warning=ExperimentalWarning',join(root,'scripts','prepare-stories.mjs')],{
  cwd:root,stdio:'inherit',windowsHide:true,env:{...process.env,DEEPSEEK_API_KEY:'',GENESIS_ENV:''}
 })
 if(built.error)throw built.error
 if(built.status!==0)throw Error('故事库未准备好，请在项目目录运行 npm run stories 查看详情。')
}
// Existing installations may point to an external .env without copying its key.
const pointer=join(root,'.genesis-env-path')
if(!isolated&&!process.env.GENESIS_ENV&&!existsSync(join(root,'.env'))&&existsSync(pointer)){
 process.env.GENESIS_ENV=readFileSync(pointer,'utf8').trim()
}
const captures=join(root,'test-results',playCheck?'play':rivers||dawn?'rivers':epoch||test&&process.argv.includes('--epoch-bench')?'epoch':process.argv.includes('--regression')?'regression':'')
if(test||epoch||rivers||staged)mkdirSync(captures,{recursive:true})
// The benchmark runner owns one fresh directory and removes only its
// verified bytes after a second process has opened the save successfully.
const bench=riverLoad&&process.env.GENESIS_BENCH_LABEL
if(bench&&!/^[a-z][a-z0-9-]{2,24}$/.test(bench))throw Error('实测编号无效')
const scratch=bench?realpathSync(process.env.GENESIS_BENCH_PARENT):tmpdir()
const home=isolated?mkdtempSync(join(scratch,'genesis-smoke-')):join(root,'data')
mkdirSync(home,{recursive:true})
if(!isolated&&realpathSync(home)!==join(realpathSync(root),'data'))throw Error('请使用独立的数据目录')
const demo=dawn?join(root,'showcase','dawn.sqlite'):join(captures,'exhibit.sqlite')
const gallery=(dawn||rivers&&!riverLoad&&!epoch&&!exhibit)&&existsSync(demo)
const local=join(home,'valley.sqlite')
if(gallery||dawn||playCheck)process.once('exit',code=>{
 // Only files created in this launch's private directory. Never sweep TEMP.
 try{
  const here=realpathSync(home)
  if(dirname(here)!==realpathSync(tmpdir())||!/^genesis-smoke-[a-zA-Z0-9]{6}$/.test(basename(here)))return
  for(const file of ['valley.sqlite','valley.sqlite-wal','valley.sqlite-shm','valley.sqlite-journal','local.key','window.log',...(playCheck?['试玩笔记.md','feedback-test.jpg']:[])])
   rmSync(join(here,file),{force:true})
  if(!code){rmSync(join(here,'startup.log'),{force:true});rmdirSync(here)}
 }catch(e){console.warn('临时观察记录未完全清理',e.message)}
})
if(epoch)copyFileSync(join(captures,'exhibit.sqlite'),join(home,'valley.sqlite'))
else if(exhibit){
 const base=settled&&process.argv.includes('--epoch-bench')?join(root,'test-results'):captures
 copyFileSync(join(base,existsSync(join(base,'civil-exhibit.sqlite'))?'civil-exhibit.sqlite':'civil-save.sqlite'),join(home,'valley.sqlite'))
}
const keyfile=join(home,'local.key')
if(!existsSync(keyfile))writeFileSync(keyfile,randomBytes(30).toString('hex'),{flag:'wx'})
const key=readFileSync(keyfile,'utf8'),port=isolated?0:4797
let owner=null,away=Date.now(),running=false,next=0,ready=false,period=0,loadFailure=null
let sendMs=0,transfer=0,logical=0,queueBytes=0
// Version two can compress the complete pending frame while the storage
// thread is writing. Only the commit acknowledgement releases the bytes,
// with its real frame ID. Never infer the next SQLite key on the client.
const zipParams={params:{[zlib.constants.ZSTD_c_compressionLevel]:1}}
function encodeFrame(json){
 const bytes=Buffer.from(json)
 return bytes.length+':'+zlib.zstdCompressSync(bytes,zipParams).toString('base64')
}
const send=data=>{
 if(!owner||owner.destroyed)return
 const begin=performance.now()
 const json=JSON.stringify(data)
 // New clients opt in. Keep the line boundary intact for old clients, small
 // messages and local tools. Do not omit even transient changes on a busy map.
 const s=owner.packed&&json.length>128*1024?(owner.packed===2?'!0:'+encodeFrame(json):'~'+gzipSync(json,{level:1}).toString('base64'))+'\n':json+'\n'
 owner.write(s)
 if(riverLoad){
  transfer+=Buffer.byteLength(s);logical+=Buffer.byteLength(json);queueBytes=Math.max(queueBytes,owner.writableLength)
  sendMs+=performance.now()-begin
 }
}
send.prepare=packet=>{
 const socket=owner
 if(!socket||socket.destroyed||socket.packed!==2)return
 const begin=performance.now()
 const json=JSON.stringify(packet)
 const body=encodeFrame(json)
 if(riverLoad){logical+=Buffer.byteLength(json);sendMs+=performance.now()-begin}
 return fid=>{
  if(socket!==owner||socket.destroyed)return // a new connection gets full()
  const s='!'+fid+':'+body+'\n'
  socket.write(s)
  if(riverLoad){transfer+=s.length;queueBytes=Math.max(queueBytes,socket.writableLength)}
 }
}
let g
function report(message){
 console.log(message)
 appendFileSync(join(home,'startup.log'),new Date().toISOString()+'  '+message+'\n')
}
function client(port){
 const bundled=join(process.env.ProgramData||'C:/ProgramData','chocolatey','lib','godot','tools','Godot_v4.6.2-stable_win64.exe')
 const bin=process.env.GENESIS_GODOT_EXE||(process.platform==='win32'&&existsSync(bundled)?bundled:'godot')
 // SW_HIDE also hides Godot's first GUI window on Windows.
const child=spawn(existsSync(bin)?bin:'godot.exe',['--path',join(root,'client'),...((dawnTest||playCheck)&&process.argv.includes('--headless')?['--headless']:[]),...(bench||dawn||playCheck?['--log-file',playCheck?join(captures,'play-godot.log'):dawnTest?join(captures,'dawn-godot.log'):join(home,'window.log')]:[]),...(staged||riverSmoke||film||riverLoad?['--position',process.argv.includes('--edge')?'12288,0':process.argv.includes('--corner')?'1860,995':'72,82','--audio-driver','Dummy']:[]),...(riverSmoke?['--quit-after','40000']:[]),...(staged||perf||scale||civil||epochSmoke||riverSmoke||film?['--resolution',compact?'1280x720':'1920x1080','--max-fps','60']:[]),'--',''+port,key,...(playCheck?['play-check',captures]:dawn?[dawnTest?'dawn-check':dawnFilm?'dawn-film':'dawn',captures]:riverSmoke||film?[film?'film':'rivers',captures]:epochSmoke?['epoch',captures]:process.argv.includes('--exhibit-smoke')?['exhibit',captures]:test?[civil?'civil':scale?'scale':perf?'perf':growth?'growth':craft?'craft':society?'society':'smoke',captures,...(scale?[loadSize,loadDuration,riverLoad?'rivers':settled?'settled':'direct',process.argv.includes('--impact')?'impact':'calm']:[])]:[]),...((staged||riverSmoke||film||riverLoad)&&process.argv.includes('--edge')?['at-edge']:[]),...(compact?['compact']:[]),...(bench?['report='+bench]:[]),...(riverLoad&&process.argv.includes('--sweep')?['sweep']:[])],{windowsHide:false,stdio:'inherit',env:{...process.env,...(playCheck?{GENESIS_PLAY_HOME:home}:{}),DEEPSEEK_API_KEY:''}})
 const checkDeadline=dawnTest||playCheck?setTimeout(()=>{report('独立测试未完成');child.kill()},330000):null
 child.on('spawn',()=>report('Genesis: opening Godot, PID '+child.pid))
 child.on('error',async e=>{report('Cannot start Godot: '+e.message);if(gallery||dawn)await g.worker.terminate();process.exit(1)})
 child.on('exit',(code,signal)=>{
  if(checkDeadline)clearTimeout(checkDeadline)
  if(loadFailure)process.exit(1)
  if(isolated)g.q.finally(async()=>{
   if(playCheck&&code===0){
    const log=join(captures,'play-godot.log')
    if(!existsSync(log)||statSync(log).mtimeMs<launchedAt||!readFileSync(log,'utf8').includes('PLAY CHECK OK')||/^(?:SCRIPT )?ERROR:/m.test(readFileSync(log,'utf8')))code=2
   }
   if(dawnTest&&code===0){
    const log=join(captures,'dawn-godot.log')
    if(!existsSync(log)||statSync(log).mtimeMs<launchedAt||!readFileSync(log,'utf8').includes('DAWN CHECK ["OK"')||/^(?:SCRIPT )?ERROR:/m.test(readFileSync(log,'utf8')))code=2
   }
   if(riverLoad&&code===0){
    const suffix=process.argv.includes('--impact')?'-impact':''
    const reportPath=join(captures,bench?bench+'-godot.json':'scale-'+loadSize+'-'+loadDuration+'-rivers'+suffix+'.json')
    if(!existsSync(reportPath)||statSync(reportPath).mtimeMs<launchedAt){
     report('窗口已退出，未完成本次性能测试。');code=2
    }
   }
   if(g.studyRunner)await g.studyRunner.worker.terminate()
   while(g.comparing)await new Promise(ok=>setTimeout(ok,50))
   await g.worker.terminate()
   process.exit(code??1)
  })
  else if(code!==0){
   report('Godot closed unexpectedly: '+(signal||code))
   process.exitCode=1
   if(!owner&&!g?.idle&&!g?.busy)process.exit(1)
  }
 })
}
let visitor
function seeDawn(){
 if(isolated||visitor)return send({info:'晨光窗口已在运行。'})
 if(!existsSync(join(root,'showcase','dawn.sqlite')))return send({error:'缺少晨光演示记录。'})
 const child=spawn(process.execPath,['--disable-warning=ExperimentalWarning',join(root,'start.mjs'),'--dawn'],{
  cwd:root,windowsHide:true,stdio:'ignore',detached:true,env:{...process.env,DEEPSEEK_API_KEY:''}
 })
 visitor=child
 child.on('error',()=>{visitor=null;send({error:'未能打开晨光窗口。请从 Start-Dawn.cmd 重试。'})})
 child.on('exit',rc=>{visitor=null;if(rc)send({error:'晨光窗口已退出，可从 Start-Dawn.cmd 查看详情。'})})
 child.on('spawn',()=>send({info:'正在打开独立的离线演示，原来的世界照常运行。'}))
 child.unref()
}
const server=net.createServer(s=>{
 s.setNoDelay(true);s.setEncoding('utf8')
 let buffer='',auth=false,seq=0
 const timer=setTimeout(()=>{if(!auth)s.destroy()},5000)
 s.on('error',()=>s.destroy())
 s.on('close',()=>{clearTimeout(timer);if(owner===s){owner=null;away=Date.now();if(ready&&!g.idle){g.paused=true;g.enqueue(()=>g.checkpoint()).catch(()=>{})}}})
 s.on('data',chunk=>{
  buffer+=chunk
  if(buffer.length>100000)return s.destroy()
  let end
  while((end=buffer.indexOf('\n'))!==-1){
   const raw=buffer.slice(0,end);buffer=buffer.slice(end+1)
   let c
   try{c=JSON.parse(raw)}catch{return s.destroy()}
   if(!auth){
    if(c?.key!==key||!ready&&!titleStart)return s.destroy()
    if(owner){send({foreground:true});s.end('{"duplicate":true}\n');return}
    report('Genesis: game window connected')
    s.packed=c.zstd===true&&zlib.zstdCompressSync?2:c.packed===1?1:0;owner=s;auth=true
    if(loadFailure)send({error:loadFailure})
    else if(ready)g.enqueue(()=>g.full()).catch(()=>{})
    continue
   }
   if(!ready||s!==owner||!Number.isSafeInteger(c.seq)||c.seq<=seq)continue
   seq=c.seq
   if(c.op==='launchDawn'&&!isolated){seeDawn();continue}
   g.enqueue(()=>g.command(c)).catch(()=>{})
  }
 })
})
server.on('error',e=>{
 if(e.code==='EADDRINUSE'&&!test){client(port)}
 else throw e
})
server.listen(port,'127.0.0.1',async()=>{
 if(isolated){
  delete process.env.DEEPSEEK_API_KEY
  process.env.GENESIS_ENV=join(home,'offline')
 }
 if(process.env.GENESIS_COMPUTE!=='serial')allowHelpers()
 g=new Game(gallery?gallerySession(local,demo):local,send)
 if(titleStart)client(server.address().port)
 try{await g.init(dawn&&!gallery?openWorld({agency:true,offline:true,seed:750}):playCheck?openWorld({agency:true,purpose:true,offline:true}):isolated?null:openWorld({agency:true,purpose:true}))}
 catch(e){
  report('启动时未能打开世界 '+e.message)
  if(!titleStart)throw e
  // The desktop can be ready *after* a storage failure. Retain the error
  // for the authenticated window until its close event, never retry a write.
  loadFailure='暂时无法读取本地进度。请关闭游戏，查看数据目录的启动记录后再试。'
  if(owner)send({error:loadFailure})
  await g.worker.terminate()
  setTimeout(()=>{if(!owner)process.exit(1)},30000).unref()
  return
 }
 if(dawn){
  g.cfg.key=''
  if(gallery&&(!g.dawnGuide||g.dawnGuide.opening!==g.id))throw Error('没有读到晨光演示的起始记录')
  if(!gallery){
   g.dawnGuide={opening:g.id,rooms:[],fallback:true}
   if(dawnTest)for(let i=0;i<144;i++)await g.tick(false)
  }
 }
 if(riverLoad){
  const big=loadSize==='3000'
  const path=process.argv.find(a=>a.startsWith('--case='))?.slice(7)||'release/rich-750-1000'
  if(!/^[\w-]+\/[\w-]+$/.test(path))throw Error('请选择隔离测试中的千人快照')
  const fresh=growing&&process.argv.includes('--fresh')
  const w=fresh?openWorld({agency:true,purpose:process.argv.includes('--purpose'),map:'valley',n:23,offline:true,seed:750}):big?(await import('./tests/river-scale-world.mjs')).stressWorld(process.argv.includes('--bare')):JSON.parse(gunzipSync(readFileSync(join(captures,path+'.json.gz'))))
  if(!w.offline||!w.river)throw Error('请使用本地观察存档')
  // Compare renderers on the same 3000-person simulation rules.
  if(big&&process.argv.includes('--reference'))w.river.schema=23
  if(growing&&(w.t!==0||w.people.filter(a=>!a.dead&&a.kind==='human').length!==20))throw Error('需要从 20 人开局')
  await g.commit(w,null,'',true)
  const run=growing?'20-grow':loadSize+(process.argv.includes('--long')?'-long':'-quick')+(process.argv.includes('--impact')?'-impact':'')
  const timing=[],loop=monitorEventLoopDelay({resolution:10})
  loop.enable()
  const bytes=()=>['valley.sqlite','valley.sqlite-wal'].reduce((n,f)=>n+(existsSync(join(home,f))?statSync(join(home,f)).size:0),0)
  const start=bytes()
  const initialT=w.t,initialHumans=w.people.filter(a=>a.kind==='human'&&!a.dead).length
  let peak=0
  report('Perf '+run+' · '+home)
  g.onTiming=x=>{
   const mem=Math.max(Math.floor(process.memoryUsage().rss/1048576),Math.ceil(process.resourceUsage().maxRSS/1024))
   peak=Math.max(peak,mem)
   timing.push({...x,sendMs,transfer,logical,queueBytes,mem,stall:loop.max/1e6});loop.reset();sendMs=0;transfer=0;logical=0;queueBytes=0
   if(timing.length%120===0)writeFileSync(join(captures,'live-'+(bench||run)+'.json'),JSON.stringify({t:x.t,last:timing.slice(-6),peak,bytes:bytes()}))
  }
  process.on('exit',()=>writeFileSync(join(captures,bench?bench+'-timing.json':'timing-'+run+'.json'),JSON.stringify({home,start,bytes:bytes(),peak,timing,helpers:helpersReport(),initialT,initialHumans,schema:w.river.schema,case:fresh?'valley-750':big?(process.argv.includes('--bare')?'bare':'provisions'):path,journal:g.diary,causes:g.w.demography?.causes,currentSize:statSync(join(home,'valley.sqlite')).size})))
 }else if(rivers){
  g.riversGuide=existsSync(join(captures,'guide.json'))&&existsSync(demo)?JSON.parse(readFileSync(join(captures,'guide.json'),'utf8')):{offline:true}
  if(chapter){
   if(!g.riversGuide[chapter])throw Error('不存在此观察章节')
   g.riversGuide.focusCheck=chapter
  }
  if(!g.w.river)await g.commit(openWorld({play:'league',map:'strait',offline:true}),null,'',true)
  g.w.offline=true
 }else if(scale){
  const timing=[]
  g.onTiming=x=>timing.push(x)
  process.on('exit',()=>writeFileSync(join(captures,settled?'timing-settled.json':'timing-scale.json'),JSON.stringify(timing)))
 }
 if(isolated)g.cfg.key=''
 if(!dawn&&gallery&&canRehearse(g))g.riversGuide.liveClass=true
 if(epoch){
  g.epochGuide=JSON.parse(readFileSync(join(captures,'guide.json'),'utf8'))
  g.w.offline=true
 }
 if(exhibit&&existsSync(join(captures,'settled.json')))g.exhibit=JSON.parse(readFileSync(join(captures,'settled.json'),'utf8'))
 ready=true
 if(!titleStart)client(server.address().port)
 else if(owner)g.enqueue(()=>g.full()).catch(()=>{})
 setInterval(()=>{
  const now=Date.now()
  if(g.idle&&now>=g.idle){g.idle=0;g.paused=true;g.enqueue(()=>g.checkpoint()).catch(()=>{});send({...g.status(),info:'挂机结束，世界已暂停'})}
  if(!owner&&!g.idle&&!g.busy&&now-away>30000&&!running)g.q.finally(async()=>{if(gallery||dawn)await g.worker.terminate();process.exit()})
  if(!g.paused&&(owner||g.idle)&&!running&&now>=next){
   // Preserve sub-interval time across timer jitter. Limit recovery after a
   // checkpoint to one interval, never burst through a pause or an idle gap.
   const gap=500/g.speed
   if(gap!==period||now-next>gap*2)next=now
   running=true;period=gap;next=Math.max(next+gap,now)
   g.enqueue(()=>g.paused?null:g.tick()).catch(()=>{}).finally(()=>running=false)
  }
 },6)
})
