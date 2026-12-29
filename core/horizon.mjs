// A council can see its own stores, witnesses and receipts. The public
// race still runs in all six directions even if the council changes course.
import {localFaith} from './lay-rites.mjs'
const total=(x,k)=>Object.values(x?.book[k]||{}).reduce((n,a)=>n+a,0)
const count=(x,k)=>Object.keys(x?.book[k]||{}).length
const routeFor={袭仓:'军事',出征:'军事',驰援:'军事',换粮:'经济',易物:'经济',请粮:'经济',
 结盟:'外交',议约:'外交',赔偿:'外交',议和:'外交',赈济:'外交'}
const push=(a,v,n)=>{a.push(v);if(a.length>n)a.shift();return v}
const labels={
 军事:'防线有警，先考虑守军和运粮人',经济:'供养家人，拿本地余货换短缺的材料',
 科技:'请老手把会用的工具教给新人',外交:'先找有来往的邻居兑现承诺',
 文化:'让乡亲腾出时间当面讲河灯故事',信仰:'遇到求援时，按本地的信俗接济邻居'}
const home=(w,g)=>g.stores.reduce((n,p)=>n+(w.build[p]?.stock||0),0)
function ledger(w,g){
 const v=w.river.age,x=v.civs[g.id],s=g.fairs
 return {t:w.t,age:v.number,posts:count(x,'据点'),guards:count(x,'补给'),
  cargo:total(x,'实用'),market:count(x,'互市'),care:count(x,'安居'),hands:count(x,'手艺'),heirs:count(x,'后继'),
  pacts:count(x,'守约'),hosts:count(x,'伙伴'),abroad:count(x,'习俗'),rites:w.river.schema>=74?localFaith(x):count(x,'传统'),
  time:s?.cost||0,declined:s?.declined||0,heard:s?.heard||0,stock:home(w,g)}
}
function observations(w,g,now,past){
 const events=(g.assembly?.cases||[]).filter(e=>e.heard>past.t&&e.heard<=w.t&&e.result==='空返')
 const failed=name=>events.filter(e=>routeFor[e.actual]===name).length
 const delta=k=>now[k]-(past[k]||0)
 const cost=delta('time'),heard=delta('heard'),declined=delta('declined')
 const fact=(gain,loss,text)=>({gain,loss,text})
 return {
  军事:fact(delta('posts')>0||delta('guards')>0,delta('posts')<0||failed('军事')>0,
   '仍守着 '+now.posts+' 处据点，本期累计送达 '+now.guards+' 笔军粮'),
  经济:fact(delta('care')>0||delta('cargo')>0||delta('market')>0,failed('经济')>0||now.stock<g.need&&now.stock<past.stock,
   '公仓 '+past.stock+' → '+now.stock+' 粮，确认用掉 '+delta('cargo')+' 份外货'+(delta('market')?'，实现互补供养':delta('care')?'，守住了本期供养':'')),
  科技:fact(delta('heirs')>0||delta('hands')>0,false,
   '有 '+delta('hands')+' 名新操作者，'+delta('heirs')+' 名后继实际做出了成果'),
  外交:fact(delta('pacts')>0,failed('外交')>0,
   '新履行 '+delta('pacts')+' 笔承诺，已有 '+now.hosts+' 个守约伙伴'),
  文化:fact(delta('abroad')>0||heard>0,declined>0&&heard===0&&delta('abroad')===0,
   '办节与邀约用去 '+cost+' 人时，'+heard+' 人次愿听，'+declined+' 次谢绝，异乡新增 '+delta('abroad')+' 位传人'),
  信仰:fact(delta('rites')>0,delta('rites')<0,'本地信俗从 '+(past.rites||0)+' 人到 '+now.rites+' 人')
 }
}

export function reconsider(w,g,ranked,candidates){
 const h=g.horizon??={history:[],deferred:{},stalled:0}
 const now=ledger(w,g),cur=g.goal?.name
 // At the start of an age only scorekeeping restarts. Never turn a
 // cleared ledger into a lost fort, a failed harvest or an abandoned faith.
 let past=h.last||{...now,t:w.river.age.start,time:0,declined:0,heard:0}
 if(past.age!==now.age){
  const {t,stock,time,declined,heard}=past
  past={t,stock,time,declined,heard}
 }
 const news=observations(w,g,now,past),result=news[cur]
 h.last=now
 h.stalled=result&&!result.gain&&cur===h.tried?h.stalled+1:result&&!result.gain?1:0
 h.tried=cur
 const visible={
  军事:!!(g.danger?.until>w.t||now.posts||now.guards),
  经济:true,
  科技:candidates.some(a=>a.hand?.known.length),
  外交:Object.keys(g.known).length>0,
  文化:candidates.some(a=>a.festival?.count||a.heardRite),
  信仰:candidates.some(a=>a.religion||w.river.schema>=74&&a.lay?.last)
 }
 // An empty ledger is not a loss. After two inconclusive periods try a
 // productive alternative only if one has actually delivered here.
 const threat=g.danger?.until>w.t,shortage=g.low>0||now.stock<g.need
 const urgent=shortage?'经济':threat?'军事':null
 if(result?.loss&&!result.gain)h.deferred[cur]=w.t+96
 for(const route of Object.keys(h.deferred)){
  if(h.deferred[route]<=w.t||news[route].gain)delete h.deferred[route]
 }
 const offers=ranked.filter(x=>visible[x.name]&&!h.deferred[x.name])
 const candidatesWithGain=offers.filter(x=>news[x.name].gain&&x.name!==cur)
 let top=ranked.find(x=>x.name===urgent)
 let why=shortage?'眼下有人缺粮或公仓未留够口粮':threat?'营地收到警报':''
 if(!top&&h.stalled>=2&&candidatesWithGain.length){
  top=candidatesWithGain[0]
  why='连续两期没有新增成果，'+news[top.name].text
 }
 if(!top){
  top=offers[0]||ranked.find(x=>visible[x.name])||ranked[0]
  why=result?.loss&&!result.gain&&top.name!==cur?'先缓一缓，换个办法':labels[top.name]
  if(w.river.schema>=74&&top.name==='信仰'&&why===labels.信仰&&candidates.some(a=>a.lay?.last))
   why='公仓旁有人自愿行礼，邻村求援时优先商量接济'
 }
 const entry=push(h.history,{t:w.t,age:now.age,prior:cur||'',evidence:result?.text||'首次议事',
  proposal:top.name,why,baseline:ranked[0].name,review:h.stalled,
  loss:!!result?.loss,gain:!!result?.gain,chosen:cur||''},8)
 return {top,entry}
}

export function festivalView(w,g){
 if(!(w.river.schema>=62)||w.river.play==='sandbox')return {}
 const s=g.fairs
 const people=w.river.age.civs[g.id]?.examples?.习俗||[]
 return {festival:{cost:s?.cost||0,heard:s?.heard||0,declined:s?.declined||0,made:s?.made||0,
  receipts:s?.receipts.slice(-5)||[],versions:s?.versions.slice(-2)||[],history:g.horizon?.history.slice(-3)||[],
  abroad:people.slice(-4)}}
}
