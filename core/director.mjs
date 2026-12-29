import {plot} from './farm.mjs'
import {storyBridge} from './traffic.mjs'
import {create,tick,add,walk} from './world.mjs'
import {prepareGuide,deliver,dismiss} from './guidance.mjs'
import {bond} from './social.mjs'
import {xy,dist,hash,X,Y} from './web/land.js'

export const syntax=`每行一条，使用空格分隔。标题 故事名。地图 河谷 或 地图 原野。时长 36（6至72回合）。角色 名字 x y，每人一行，1至16人，名字不含空格不超过8字。亲人 甲 乙（兄弟姐妹）或 朋友 甲 乙。地图中心0 0，横坐标-11到11，纵坐标-5到5。河谷在x=0有河，不能在水上创建角色或放物品。
事件每行写“回合数 动作 参数”，回合从0开始。也可把回合数换为“相遇 甲 乙”或“抵达 甲 x y”，首次满足相距至多一格才发生。每次只写一项动作。可用动作有 旁白 一句话、前往 甲 x y、驻守 甲 x y、同行 甲 x y（邀请附近亲友一起走）、会合 甲 乙、指控 甲 乙（告诉甲乙偷了粮）、避开 甲 乙、放手 甲、营火 x y、豆子 x y、木屋 x y、桃树 x y、粮仓 x y、麦田 x y、烟花 x y、狼 x y、架桥 y、断桥 y（桥仅河谷可用）。开始时人物会自由行动，可先用0 驻守 名字 x y。不要写代码。每行省略句号及引号。`
export const adaptPrompt=text=>['你是游戏编剧。将用户的故事改编为下列格式的简体中文故事，保留姓名、冲突和目标，写出可通过干预改变的情节。用相遇或抵达触发结局，别提前宣告结局。无法模拟的内容用旁白，不能添加新语法。只输出 JSON 对象 {"script":"含换行的故事文本"}。'+syntax,JSON.stringify({story:text})]
const types={'前往':'move','驻守':'stay','同行':'move','会合':'meet','指控':'blame','避开':'avoid'}
const forms=new Map(Object.entries({'前往':'axy','驻守':'axy','同行':'axy','放手':'a','会合':'aa','指控':'aa','避开':'aa','架桥':'y','断桥':'y','营火':'xy','豆子':'xy','木屋':'xy','桃树':'xy','粮仓':'xy','麦田':'xy','烟花':'xy','狼':'xy'}))
function check(ok,why){if(!ok)throw Error(why)}
function integer(s,min,max){
 const n=Number(s)
 check(/^-?\d+$/.test(s)&&n>=min&&n<=max,'需要 '+min+' 至 '+max+' 的整数')
 return n
}
const pos=(x,y)=>xy(128+integer(x,-11,11),128+integer(y,-5,5))
const place=(x,y)=>xy(128+x,128+y)
function compile(text){
 check(typeof text==='string'&&text.length<=12000,'故事需在 12000 字以内')
 const cast=new Map(),links=[],events=[]
 let title='无题',map='原野',end=36
 const lines=text.split(/\r?\n/).map((s,i)=>({i:i+1,s:s.trim()})).filter(l=>l.s&&!l.s.startsWith('#'))
 check(lines.length<=120,'最多 120 行设定')
 const at=(l,fn)=>{try{fn()}catch(e){throw Error('第 '+l.i+' 行 · '+e.message)}}
 for(const l of lines)at(l,()=>{
  const [op,...v]=l.s.split(/\s+/)
  if(op==='标题'){title=v.join(' ');check(title&&title.length<=40,'请填写 40 字内的标题')}
  else if(op==='地图'){map=v.join('');check(['原野','河谷'].includes(map),'可选河谷或原野')}
  else if(op==='时长'){check(v.length===1,'请填写回合数');end=integer(v[0],6,72)}
  else if(op==='角色'){
   check(v.length===3&&v[0].length<=8&&!cast.has(v[0]),'请填写不同的角色名及两个坐标')
   cast.set(v[0],{p:pos(v[1],v[2]),line:l.i})
  }
 })
 check(cast.size&&cast.size<=16,'请设置 1 至 16 位角色，或用 AI 改编故事原文')
 for(const [name,a] of cast)check(map!=='河谷'||X(a.p)!==128,'第 '+a.line+' 行 · '+name+' 不能从水上出发')
 const actor=n=>check(cast.has(n),'没有这个角色 · '+(n||'未填写'))
 for(const l of lines)at(l,()=>{
  const [when,...v]=l.s.split(/\s+/)
  if(['标题','地图','时长','角色'].includes(when))return
  if(['朋友','亲人'].includes(when)){
   check(v.length===2&&v[0]!==v[1],'请指定两个不同角色');v.forEach(actor);links.push([when,...v]);return
  }
  const ev={line:l.i}
  if(when==='相遇'||when==='抵达'){
   ev.who=v.shift();actor(ev.who)
   if(when==='相遇'){ev.other=v.shift();actor(ev.other);check(ev.who!==ev.other,'不能与自己相遇')}
   else ev.p=pos(v.shift(),v.shift())
  }else ev.t=integer(when,0,end)
  const op=v.shift()
  if(op==='旁白')check(v.length&&v.join(' ').length<=100,'旁白限 1 至 100 字')
  else{
   const form=forms.get(op)
   check(form&&form.length===v.length,'请检查动作和参数 · '+(op||'缺少动作'))
   for(const [i,k] of [...form].entries()){
    if(k==='a')actor(v[i])
    else integer(v[i],k==='x'?-11:-5,k==='x'?11:5)
   }
   if(form==='aa')check(v[0]!==v[1],'请指定不同的人物')
   if(form==='y')check(map==='河谷','桥只能设在河谷中')
  }
  events.push({...ev,op,v})
 })
 return {title,map,end,cast,links,events}
}
function setup({cast,map,links}){
 const w=create(610,'empty'),actors=new Map()
 for(let y=-30;y<=30;y++)for(let x=-15;x<=15;x++){
  const p=place(x,y),r=hash(55,p),river=map==='河谷'
  const outside=Math.max(0,Math.abs(y)-5),bend=Math.round(Math.sin(outside*.29)*Math.min(5,outside*.38))
  const bank=Math.abs(x-bend)
  if(outside&&(!river||bank>3)||Math.abs(x)>11)continue
  w.tiles[p]=river&&!bank?1:river&&bank===1?(outside>1||r<.27?2:3):river&&bank===2&&outside?3:r<.15?5:4
  if(!outside&&bank===1&&river)w.tiles[p]=3
  w.items[p]=bank>2&&r<.12?'tree':''
 }
 for(const [name,a] of cast){
  w.items[a.p]=''
  const h=add(w,'human',a.p)
  Object.assign(h,{name,age:48,food:100,costume:{shirt:['#276c9a','#af3c32','#7b569e','#dd781b'][h.id%4],hat:['blue','white','sand','red'][h.id%4]}})
  actors.set(name,h)
 }
 for(const [kind,a,b] of links)if(kind==='亲人'){
  const parent=-100-actors.get(a).id*20-actors.get(b).id
  for(const n of [a,b])actors.get(n).parents.push(parent)
 }
 for(const [kind,a,b] of links)for(const [u,v] of [[a,b],[b,a]])bond(w,actors.get(u),actors.get(v),38,23,0,kind)
 w.events=[]
 return {w,actors}
}
function execute(w,actors,{op,v}){
 if(op==='旁白')return v.join(' ')
 const a=actors.get(v[0]),b=actors.get(v[1]),msg=[op,...v].join(' ')
 const form=forms.get(op)
 if(form.includes('a'))check(!a.dead&&(!b||form!=='aa'||!b.dead),'角色已离世')
 if(op==='烟花')return {firework:pos(...v)}
 if(op==='放手')dismiss(w,a,'取消指引')
 else if(Object.hasOwn(types,op)){
  const d={id:a.id,life:a.life,text:op==='指控'?b.name+' 偷了粮食，请核实。':msg,intent:types[op],group:op==='同行'?'both':'alone',confidence:86,hours:100,
   ...(form==='aa'?{target:b.id}:{p:pos(v[1],v[2])})}
  prepareGuide(w,d)
  if(d.intent!=='blame')dismiss(w,a,'取消指引')
  deliver(w,d)
 }else if(form==='y'){
  const p=pos('0',v[0])
  check(!w.build[p],'桥面有建筑')
  if(op==='断桥')check(!w.people.some(a=>a.p===p&&!a.dead),'桥上有人，未断桥')
  w.tiles[p]=op==='架桥'?3:1;w.items[p]=''
  storyBridge(w,p,op==='架桥')
 }else{
  const p=pos(...v)
  check(walk(w,p)&&!w.build[p],'请选没有建筑的陆地')
  if(op==='麦田')plot(w,p,'wheat',true)
  else if(op==='桃树'){
   if(!w.peachKey){
    w.peachKey='r'+(++w.revision)
    w.custom[w.peachKey]={name:'桃树',color:'#f28da7',pixels:['..2222..','.222322.','22322232','22232222','.222222.','..1111..','...11...','..1111..']}
   }
   w.items[p]=w.peachKey
  }
  else if(op==='狼'){const wolf=add(w,'wolf',p);wolf.age=40}
  else{
   delete w.used[p];w.items[p]=op==='营火'?'fire':op==='豆子'?'bean':''
   if(op==='粮仓')w.build[p]={kind:'store',stock:12,by:0}
   if(op==='木屋')w.build[p]={kind:'home'}
  }
 }
 return msg
}

export {compile,setup,execute}
