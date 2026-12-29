// Read-time only. Nothing here ticks the world, sends a request, or writes
// into a save. An old checkpoint, a branch and an archived observation are
// all read from their own evidence, never from the current live head.
const gold='ffda81',mint='8fe7c3',red='ffae96',sky='a0dcfe'
const cell=p=>Number.isInteger(p)&&p>=0&&p<65536
const label=s=>String(s??'').replace(/[^\p{L}\p{N}·]/gu,'').slice(0,16)
const day=t=>'第 '+(1+Math.floor(t/24))+' 天'
const span=n=>n>=24&&n%24===0?n/24+' 天':n+' 小时'
const count=n=>['','一','两','三','四','五','六'][n]||String(n)
const goods={stock:'粮',wood:'木料',stone:'石料'}
const bundle=(k,n)=>n+' 份'+goods[k]
const here=(t,p)=>({t,p})
const beat=(at,heading,text,aside='',tone=gold)=>({
 t:at.t,p:at.p,heading,text,aside,tone,face:heading,event:true
})
const same=(a,b)=>a.t===b.t&&a.p===b.p
const person=(w,id)=>w.people[id-1]?.id===id?w.people[id-1]:null
const group=(w,id)=>w.civic?.groups?.[id]
const point=p=>'（'+(p&255)+'，'+(p>>8)+'）'

function unique(entries){
 const seen=new Set(),duplicate=new Set()
 for(const x of entries)if(x){
  const name=label(x.name)
  if(seen.has(name))duplicate.add(name)
  seen.add(name)
 }
 return duplicate
}

export function linkedStories(w,chapters){
 const a=w.river?.almanac
 const floor=Math.max(0,...[w.parent?.t,w.origin?.source?.t].filter(Number.isSafeInteger))
 if(!a||w.river.schema<89)return {floor,paths:[]}
 const valid=x=>Number.isSafeInteger(x?.t)&&x.t>=floor&&x.t<=w.t&&cell(x.p)
 const towns=Object.values(w.civic?.groups||{})
 const twins=unique(towns),names=unique(w.people)
 const village=id=>{
  const g=group(w,id),name=label(g?.name)
  if(!name||!twins.has(name))return name
  const uniqueSite=cell(g.p)&&!towns.some(x=>x!==g&&x.p===g.p&&label(x.name)===name)
  return name+(uniqueSite?point(g.p):'（第 '+id+' 支）')
 }
 const resident=id=>{
  const name=label(person(w,id)?.name)
  return names.has(name)?name+'（'+id+' 号）':name
 }
 const sources=chapters.filter(valid)
 const all=[]
 function tell(title,summary,kind,clans,beats,score,links=[]){
  if(!title||!summary||beats.length<2||beats.length>7||beats.some((x,i)=>!valid(x)||i&&x.t<=beats[i-1].t))return
  const end=beats.at(-1)
  const ids=links.filter(c=>c&&valid(c)&&c.id>0).map(c=>c.id)
  const people=[...new Set(clans.filter(n=>n>0))]
  const favored=w.river.play==='guardian'&&people.includes(w.river.guard)
  const age=Math.floor((w.t-end.t)/24)
  const rank=score+Number(favored)*13-Math.min(42,age*2)
  all.push({rank,title,summary,kind,clans:people,links:[...new Set(ids)],t:end.t,p:end.p,
   beats:beats.map(b=>({...b,chapter:title}))})
 }
 const ctx={w,a,floor,valid,rows:sources,village,resident,tell}
 journeys(ctx)
 conflicts(ctx)
 harvests(ctx)
 inheritances(ctx)
 practice(ctx)
 improvements(ctx)
 villageLife(ctx)
 signs(ctx)
 all.sort((x,y)=>y.rank-x.rank||y.t-x.t)
 // Keep a variety of subjects in short books. One busy ferry or a large
 // family passing on the same lesson shouldn't crowd out the other stories.
 const kinds=new Set()
 const first=[],others=[]
 for(const x of all){
  if(kinds.has(x.kind))others.push(x)
  else first.push(x)
  kinds.add(x.kind)
 }
 const paths=[]
 for(const {rank,...x} of [...first,...others]){
  if(paths.filter(y=>y.kind===x.kind).length>=2||paths.some(y=>x.title===y.title&&x.clans[0]===y.clans[0]||
   x.kind===y.kind&&x.links.length&&x.links.every(k=>y.links.includes(k))))continue
  paths.push(x)
  if(paths.length===6)break
 }
 return {floor,paths}
}

// g.p may change after the loss of a store. Use the current point for a
// historic receipt only if that very store has survived since the opening.
function oldDepot(w,g){
 const depot=w.build[g.p]
 const opening=w.river.almanac.start?.bins?.find(([i])=>i===g.id)
 if(opening&&depot?.kind==='store'&&depot.clan===g.id&&!depot.works&&
  (depot.stockbook?.initial??opening[1])===opening[1])return g.p
}

function journeys({w,a,floor,valid,rows,village,resident,tell}){
 const lanes=new Map()
 for(const q of w.river.teams||[]){
  if(!['换粮','易物'].includes(q.kind)||!q.returned||q.unconfirmed||q.t>w.t||q.at<floor||q.at>=q.t)continue
  const g=group(w,q.from),other=group(w,q.to),actor=resident(q.lead)
  const personAt=q.before?.[q.lead]
  if(!g||!other||g===other||!actor||!personAt?.accepted||personAt.at!==q.at||!cell(personAt.p))continue
  if(q.received?.id!==q.lead||q.received?.how!=='亲自回营'||q.members&&!q.members.includes(q.lead))continue
  // A mandate, actual departure, agreement and physical return are separate
  // events. A refund of the goods sent out never counts as a purchase.
  const trip=a.threads?.find(x=>x.key==='trip'+q.id&&x.g===q.from&&x.t===q.at)
  const market=w.river.markets?.rows?.find(x=>x.m===q.id&&x.lead===q.lead&&x.since===q.at&&
   x.t===q.t&&x.from===q.from&&x.to===q.to)
  const event=k=>w.events.findLast(e=>e.type==='civic'&&e.t>=q.at&&e.t<=q.t&&e.id===q.lead&&e.tribe===q.from&&
   e.detail?.mission===q.id&&e.detail?.other===q.to&&e.detail?.kind===k)
  const outcome=rows.find(x=>x.kind==='往来'&&x.clan===q.from&&x.t===q.t&&x.from===q.at&&x.origin===personAt.p&&
   (q.ok?x.title===label(person(w,q.lead).name)+'把货带回来了':x.title==='没能换到粮'))
  const receipt=event('归营'),start=event('出发'),sale=event('贸易')
  const p=receipt?.p??outcome?.p??market?.home??oldDepot(w,g)
  if(!cell(p)||receipt&&receipt.t!==q.t)continue
  const load=start?.p??market?.depot?.load??p
  const leave=start?.t??trip?.left??market?.trip?.since
  const flexible=g.terminals?.moves?.length&&!market&&!start
  const left=!flexible&&cell(load)&&Number.isInteger(leave)&&leave>=q.at&&leave<q.t?leave:null
  const expected=sale?.detail.want??trip?.swap?.want??market?.want
  const acquired=Object.keys(goods).filter(k=>q.delivered?.[k]>0)
  const item=q.ok&&(acquired.includes(expected)?expected:!expected&&acquired.length===1?acquired[0]:null)
  const refused=q.kind==='换粮'&&!q.ok&&trip?.declined&&!q.delivered?.stock
  if(!refused&&(!item||q.kind==='换粮'&&item!=='stock'))continue
  const key=[q.from,q.to,q.lead].join('/')
  if(!lanes.has(key))lanes.set(key,[])
  const cargo=start?.detail.cargo??trip?.sent
  const paid=Object.keys(goods).find(k=>cargo?.[k]>0&&k!==item)
  const sent=paid?bundle(paid,cargo[paid]):''
  const barter=sale?{t:sale.t,p:sale.p,kind:sale.detail.give,paid:sale.detail.qty,n:sale.detail.n}:
   market?.barter?{...market.barter,p:market.p,kind:market.payment}:null
  lanes.get(key).push({q,trip,left,load,barter,item,paid,sent,refused,rejection:refused&&event('拒绝'),actor,outcome,p,n:q.delivered?.[item],
   t:q.t,at:q.at,start:personAt.p})
 }
 for(const lane of lanes.values()){
  lane.sort((u,v)=>u.at-v.at)
  const last=lane.at(-1)
  const {from,to}=last.q
  const home=village(from),away=village(to),who=last.actor
  const food=lane.filter(x=>x.item==='stock')
  const first=lane.find(x=>x.refused&&x.t<last.at)||food[0]||last
  const path=lane.filter(x=>x.at>=first.at)
  if(path.some((x,i)=>i&&x.at<=path[i-1].t)||w.lost?.some(r=>r.id===last.q.lead&&r.t>=first.at&&r.t<=last.t))continue
  const change=first.item==='stock'&&last.item&&last.item!=='stock'&&last.paid==='stock'&&last.trip?.swap?.want===last.item
  const opening=first.trip?.need?home+'的主仓还缺 '+first.trip.need+' 份粮。':first.q.flags?.short?home+'的主仓没有余粮。':''
  const title=change?who+'带着粮去换'+goods[last.item]:last.refused?who+'没能换到粮':who+(first.q.kind==='换粮'?'的换粮路':'的换货路')
  const reason=first.q.kind==='换粮'?'换粮':'换货'
  const beats=[],links=path.map(x=>x.outcome)
  const arrive=x=>{
   const what=x.refused?'没能换到粮':bundle(x.item,x.n)+'入了仓'
   const elapsed=x.left!==null?'出门 '+span(x.t-x.left)+'后，':''
   const accepted=x.refused?(x.trip.local&&!x.rejection?away+'仓里只够当地用，没能换到粮。':'这一趟没能换到粮。'):
    '这趟带回的 '+bundle(x.item,x.n)+'，已经送进仓库。'
   const refund=x.refused&&Object.keys(goods).find(k=>x.q.delivered[k]>0&&x.trip.sent?.[k]===x.q.delivered[k])
   const extra=refund?'拿回来的仍是出发时带的 '+bundle(refund,x.q.delivered[refund])+'。':''
   return beat(x,what,elapsed+who+'回到'+home+'。'+accepted,extra,x.refused?red:mint)
  }
  const setOut=x=>beat(here(x.left,x.load),x===first?'动身去'+away:change?'这回带着粮出门':'又一次动身',
   who+(x.sent?'带着 '+x.sent:'')+'从'+home+(x.load!==x.p?'的分仓':'')+'出发，前往'+away+'。',x===first?opening:'')
  const exchange=x=>{
   if(valid(x.rejection)&&x.rejection.t>(x.left??x.at)&&x.rejection.t<x.t)
    return beat(x.rejection,'这门买卖没谈成',x.trip.local?away+'仓里的粮只够自己吃，没法换给'+who+'。':away+'没有答应和'+who+'换粮。','',red)
   const b=x.barter
   if(!x.item||!valid(b)||!goods[b.kind]||b.paid<=0||!b.n||b.t<=(x.left??x.at)||b.t>=x.t)return
   return beat(b,'在'+away+'谈成了',who+'用 '+bundle(b.kind,b.paid)+' 换到 '+bundle(x.item,b.n)+'。','还得把货带回'+home+'。',sky)
  }
  if(first.left!==first.at){
   beats.push(beat(here(first.at,first.start),who+'接下了差事',opening+who+'接下了去'+away+reason+'的差事。'))
  }
  if(first.left!==null){
   const b=setOut(first)
   if(beats.length)b.aside=''
   beats.push(b)
  }
  const swap=exchange(first)
  if(swap)beats.push(swap)
  beats.push(arrive(first))
  let summary=opening+(opening?'':home+'的')+who+(first.sent?'带着 '+first.sent:'')+'去'+away+reason+'。'+
   (first.refused?(first.trip.local?'可对方的粮也只够自用，':'没谈成，')+'没能换到粮。':'回程带来 '+bundle(first.item,first.n)+'。')
  if(first!==last){
   const out=food.filter(x=>x.at>=first.at&&x.t<last.at)
   if(change&&out.length>1){
    const total=out.reduce((sum,x)=>sum+x.n,0)
    // A view of the partner's store is a separate event. It never claims a
    // trader was there unless the actual exchange was recorded at that hour.
    const partner=rows.find(c=>c.clan===to&&c.kind==='立足'&&c.t>first.t&&c.t<out.at(-1).t&&
     (c.title===away+'成村了'||c.title===away+'长成了城'))
    if(partner&&!exchange(last)&&beats.length<4){
     beats.push(beat(partner,'换粮路的另一头',partner.body,who+'来换粮，去的就是'+away+'。',sky))
     links.push(partner)
    }
    beats.push(beat(out.at(-1),'来回跑了'+count(out.length)+'趟',who+'又跑了这条路。算上这次，'+out.length+' 趟一共换回 '+total+' 份粮。','',mint))
    summary=home+'的'+who+'跑了'+count(out.length)+'趟'+away+'，共换回 '+total+' 份粮。'
   }
   if(last.left!==null&&beats.length<6)beats.push(setOut(last))
   const deal=exchange(last)
   if(deal&&beats.length<6)beats.push(deal)
   beats.push(arrive(last))
   summary+=last.refused?'再去时却没能换到粮。':change?'后来再去，'+who+'带着 '+last.sent+'出门，带回 '+bundle(last.item,last.n)+'。':'后来又走了一趟，带回 '+bundle(last.item,last.n)+'。'
  }
  // Nations can retain their name through a change in membership. Look for
  // both founding partners in the dated record, never in today's roster.
  const founded=rows.find(c=>{
   if(c.t<=last.t||c.title!=='几地合为一邦'||c.kind!=='往来')return false
   const raw=w.events.find(e=>e.type==='civic'&&e.detail?.kind==='建国'&&same(e,c)&&e.tribe===c.clan)
   if(raw)return raw.detail.members.includes(from)&&raw.detail.members.includes(to)
   const signers=c.body.split('约好一起存粮')[0].replace(/等地$/u,'').split('、')
   return home!==away&&signers.includes(home)&&signers.includes(away)
  })
  // A later envoy is a different trip. Even the same two parties and the
  // same return hour do not prove it was this trader. Match both events.
  const treaty=w.events.find(e=>e.type==='civic'&&e.tribe===from&&e.detail?.other===to&&e.t>last.t&&
   e.detail?.kind==='立约'&&e.detail.kindOf==='议约'&&e.detail.mission&&w.events.some(r=>
    r.type==='civic'&&r.id===last.q.lead&&r.tribe===from&&same(r,e)&&r.detail?.kind==='归营'&&
    r.detail.mission===e.detail.mission&&r.detail.kindOf==='议约'&&r.detail.other===to&&
    !Object.keys(r.detail.cargo||{}).length)&&!w.lost?.some(r=>r.id===last.q.lead&&r.t>=last.t&&r.t<=e.t))
  const pact=treaty&&rows.find(c=>c.clan===from&&c.kind==='往来'&&same(c,treaty)&&
   c.from>last.t&&c.title===home+'与'+away+'共储')
  if(pact&&beats.length<7){
   beats.push(beat(pact,'这回带回来的是约定',who+'又从'+away+'回来了。这次受托去议约，回仓时没有带货。',pact.body,mint))
   links.push(pact)
   summary+='再后来，'+who+'又带回了两地一起存粮的约定。'
  }else if(founded&&beats.length<7){
   beats.push(beat(founded,'几地合为一邦',founded.body,'',mint));links.push(founded)
  }
  if(beats.some(b=>!valid(b)))continue
  tell(title,summary,'往来',[from,to],beats,change&&(founded||pact)?113:change?87:last.refused?95:path.length>1?79:70,links)
 }
}

// A shared tool name is not enough evidence. A witnessed demonstration
// identifies the teacher's tool. A subsequent use must identify the pupil's
// own newly made tool, even if every other axe has the same name.
const unit=tool=>/[斧锤]$/u.test(tool)?'把':'件'
const work=x=>x.msg?.endsWith('采木成功')?'砍下了木料':x.msg?.endsWith('采石成功')?'采到了石料':'干完了手里的活'
const making=x=>{
 const m=x.msg?.match(/(\d+) 木 (\d+) 石 · (\d+) 时$/u)
 if(!m)return ''
 const material=[+m[1]&&m[1]+' 份木料',+m[2]&&m[2]+' 份石料'].filter(Boolean)
 return material.length?'用了 '+material.join('和 ')+'，花了 '+m[3]+' 小时。':''
}

function inheritances({w,floor,valid,rows,village,resident,tell}){
 const marks=(w.river.inventions||[]).filter(valid)
 const pattern=x=>label(w.crafts?.patterns[x.design-1]?.name)||(x.grade===2?'石器':'木器')
 const replica=(x,y)=>x.id===y.id&&x.life===y.life&&x.design===y.design&&x.g===y.g&&x.grade===y.grade
 const losses=[]
 for(const row of rows){
  const grade=row.title.endsWith('断了石器手艺')?2:row.title.endsWith('断了木器手艺')?1:0
  if(!grade||!row.clan)continue
  const x=marks.find(m=>m.kind==='loss'&&same(m,row)&&m.grade===grade&&
   m.msg?.includes(' · '+label(group(w,row.clan)?.name)+'的'+(grade===2?'石':'木')+'器手艺中断。'))
  // The last maker may have left the group, which is why loss.g can be 0.
  // Use the recorded clan of this interruption, never the maker's new home.
  losses.push({grade,g:row.clan,row,x,t:row.t,p:row.p})
 }
 for(const x of marks){
  if(x.kind!=='heir'&&x.kind!=='use'||!x.teacher||x.teacher===x.id||!x.g||!x.serial||!x.life)continue
  const made=marks.findLast(m=>m.kind==='copy'&&m.t<x.t&&m.teacher===x.teacher&&m.serial===x.serial&&replica(m,x))
  if(!made||!made.from)continue
  const watched=marks.findLast(m=>m.kind==='watch'&&m.t<made.t&&m.teacher===x.teacher&&m.serial===made.from&&replica(m,x))
  if(!watched)continue
  const pupil=resident(x.id),teacher=resident(x.teacher),v=village(x.g),tool=pattern(x)
  if(!pupil||!teacher||!v)continue
  const action=work(x)
  const beats=[
   beat(watched,'在'+teacher+'身边',pupil+'在这里看见'+teacher+'用'+tool+'。',
    watched.msg?.endsWith('还没亲手做过')?'这时，'+pupil+'还没亲手做过。':'',sky),
   beat(made,'自己做一'+unit(tool),span(made.t-watched.t)+'后，'+pupil+'照着'+teacher+'的做法，自己做出了一'+unit(tool)+tool+'。',making(made)),
   beat(x,'新工具派上了用场',pupil+'用自己做的'+tool+action+'。',x.kind==='heir'?'这门手艺传到了后辈手里。':'',mint)
  ]
  const material=x.grade===2?'石器':'木器'
  const loss=losses.find(y=>y.g===x.g&&y.grade===x.grade&&y.t>x.t&&y.x?.design===x.design)
  const spread=rows.find(c=>c.clan===x.g&&c.t>x.t&&c.kind==='时代'&&c.title.endsWith('普遍用起'+material)&&(!loss||c.t<loss.t))
  const links=rows.filter(c=>c.clan===x.g&&[watched,made,x].some(m=>same(c,m)))
  if(spread){
   const outcome=spread.body.split('。').filter(s=>s.includes('过半')||s.includes('采木采石的人'))
   if(outcome.length){
    beats.push(beat(spread,v+'人用什么采木取石',outcome.join('。')+'。','',mint))
    links.push(spread)
   }
  }
  if(loss){
   beats.push(beat(loss,'谁还能做一'+unit(tool)+'新的？',v+'已经找不到会做'+material+'的人。','',red))
   links.push(loss.row)
  }
  // A failed joint and the eventual working tool must have the same
  // maker, life, material, and village. Don't infer a motive from a plan.
  const original=marks.find(m=>m.id===x.teacher&&m.t<watched.t&&m.kind==='invent'&&m.life&&
   m.serial===watched.serial&&m.g===x.g&&m.grade===x.grade&&m.design===x.design)
  const prefix=[]
  let lead=''
  if(original){
   const attempt=marks.findLast(m=>m.id===original.id&&m.life===original.life&&m.g===original.g&&
    m.grade===original.grade&&m.t<original.t&&original.t-m.t<=48&&['invent','copy','fail'].includes(m.kind))
   const joint=attempt?.kind==='fail'&&attempt.msg?.match(/ · ([\p{L}]{2,10})接头松脱，材料报废。/u)
   if(joint){
    prefix.push(beat(attempt,'接头松了',v+'的'+teacher+'试做'+joint[1]+'，接头松了，材料全报废了。',making(attempt),red))
    lead=v+'的'+teacher+'做'+joint[1]+'时接头松了。'+span(original.t-attempt.t)+'后，'+tool+'做成了。'
   }
   prefix.push(beat(original,tool+'做成了',(joint?span(original.t-attempt.t)+'后，':v+'的')+teacher+
    '做出了一'+unit(tool)+tool+'。',making(original)))
   const used=marks.find(m=>m.kind==='use'&&m.serial===original.serial&&replica(m,original)&&m.t>original.t&&m.t<watched.t)
   if(used){
    const firstWork=teacher+'用这'+unit(tool)+tool+work(used)+'。'
    if(prefix.length+beats.length<7)prefix.push(beat(used,'拿去试一回',firstWork,'',mint))
    else beats[0].aside=span(watched.t-used.t)+'前，'+firstWork
   }
   beats.unshift(...prefix)
   links.push(...rows.filter(c=>c.clan===x.g&&prefix.some(m=>same(c,m))))
  }
  const title=teacher+'的手艺，'+pupil+'的'+(/斧$/u.test(tool)?'斧头':/锤$/u.test(tool)?'锤子':'工具')
  const watchedIt=lead?pupil+'看过'+teacher+'用它':pupil+'在'+v+'看过'+teacher+'用'+tool
  const summary=lead+watchedIt+'，后来也做了一'+unit(tool)+'，'+action+'。'+
   (loss?'到了'+day(loss.t)+'，'+v+'却已经没人会做'+material+'了。':spread?'在那之后，'+v+'采来的木石过半都靠'+material+'。':'')
  tell(title,summary,'技艺',[x.g],beats,loss?109:spread?100:81,links)
 }
 for(const loss of losses){
  const {x,g,grade}=loss
  if(!x||!x.design||!x.life)continue
  const use=marks.findLast(m=>m.t<x.t&&m.id===x.id&&m.life===x.life&&m.g===g&&m.design===x.design&&
   m.grade===grade&&['use','heir'].includes(m.kind))
  if(!use)continue
  const made=marks.findLast(m=>m.t<use.t&&m.kind==='invent'&&m.serial===use.serial&&replica(m,use))
  const renewed=marks.find(m=>m.kind==='return'&&m.g===g&&m.grade===grade&&m.t>x.t)
  const proof=renewed&&marks.find(m=>m.kind==='invent'&&same(m,renewed)&&replica(m,renewed))
  const villageName=village(g),first=resident(use.id),tool=pattern(use),term=grade===2?'石器':'木器'
  const result=work(use)
  if(!first||!villageName)continue
  const beats=[],links=[loss.row]
  if(made)beats.push(beat(made,first+'做出一'+unit(tool)+tool,villageName+'的'+first+'在这里试制出了'+tool+'。',making(made),sky))
  beats.push(beat(use,'拿去试一回',(made?span(use.t-made.t)+'后，':'')+first+'用自己做的'+tool+result+'。','',mint))
  const absent=x.g===0&&person(w,x.id)?.life===x.life
  const away=absent&&(person(w,x.id)&&!person(w,x.id).dead||w.lost?.some(r=>r.id===x.id&&r.life===x.life&&r.t>x.t))
  beats.push(beat(loss,'谁还能再做一'+unit(tool)+'？','又过了 '+span(loss.t-use.t)+'，'+villageName+'已经找不到会做'+term+'的人了。',
   away?first+'还活着，这时已经不属于'+villageName+'。':'现成的工具用坏了，谁来做新的？',red))
  const returning=renewed&&resident(renewed.id)
  let summary=first+'用自制的'+tool+result+'。'+span(loss.t-use.t)+'后，'+villageName+'却没有人会做'+term+'了。'
  if(returning&&renewed.t>=floor){
   const interval=span(renewed.t-x.t)
   const independently=proof&&renewed.msg?.endsWith('。独立试验')
   const what=proof?(independently?'独立试出了':'做出了')+pattern(renewed):'掌握了做'+term+'的手艺'
   beats.push(beat(renewed,interval+'后，又有人会了',returning+what+'，'+villageName+'又有了会做'+term+'的人。',
    proof&&pattern(renewed)!==tool?'先前是'+tool+'，这回是'+pattern(renewed)+'。':'',mint))
   summary+=interval+'后，'+returning+what+'。'
   links.push(...rows.filter(c=>c.clan===g&&same(c,renewed)))
  }
  tell(villageName+'断过的'+term+'手艺',summary,'技艺',[g],beats,returning?105:86,links)
 }
}

const projects={
 铺路:['铺一条路','新路铺好了','这条路上运过什么'],
 架桥:['架一座桥','桥通了','桥上的货物'],
 修渠:['挖一条水渠','水渠修成了','渠水流进谁的田'],
 渡船:['添一处渡口','渡船下水了','河上多了一处渡口']
}
const history={
 '行人常走这里，路面已有车辙':'泥地上已经压出了车辙。',
 '脚下的土已被来往的行人踩实':'来往的人把脚下的土踩得结结实实。',
 '往返要绕水路，商旅希望有另一处过河点':'来往的商旅过河要绕远。',
 '田地接连缺水，附近能引泉灌田':'田里接连缺水，附近却有一眼泉。'
}
function improvements({w,floor,rows,village,resident,tell}){
 for(const job of (w.river.works||[]).slice(-40)){
  const names=projects[job.kind],who=resident(job.by),town=village(job.g)
  if(!names||!who||!town||job.t<floor||!job.end||job.end<=job.t||job.status!=='落成')continue
  const [plan,done,title]=names
  const reason=history[job.why]||''
  const labor=Object.keys(job.contributions||{}).filter(id=>job.contributions[id]>0)
   .map(id=>resident(+id)).filter(Boolean)
  const helpers=job.labor>0&&labor.length?labor.slice(0,3).join('、')+'在这里干过活。':''
  const beats=[
   beat(job,who+'的提议',reason+town+'的'+who+'提议'+plan+'。',job.yes?.length?'有 '+job.yes.length+' 人赞成，'+(job.no?.length||0)+' 人反对。':'',sky),
   beat(here(job.end,job.p),done,'从提议到完工，前后用了 '+span(job.end-job.t)+'。'+helpers)
  ]
  let summary=reason+town+'的'+who+'提议'+plan+'。'
  const item=job.carriage?.last
  if(item&&item.project===job.id&&item.n>0&&goods[item.k]&&cell(item.depot)&&resident(item.id)&&
   item.pass>job.end&&item.t>item.pass&&job.path?.includes(item.p)){
   const who=resident(item.id),cargo=bundle(item.k,item.n)
   beats.push(beat(here(item.pass,item.p),who+'带货经过这里',who+'带着 '+cargo+' 经过这里。','这时候，货还在路上。',sky))
   beats.push(beat(here(item.t,item.depot),'这批货到了',span(item.t-item.pass)+'后，'+who+'把这 '+cargo+'送到了仓库。','',mint))
   summary+='后来，'+who+'经过这里，把 '+cargo+'送进了仓库。'
  }else if(job.kind==='修渠'){
   const receipt=job.observations?.find(r=>r.action==='收割'&&r.qty>0&&r.t>job.end&&cell(r.p))
   if(!receipt||!resident(receipt.id))continue
   const result=resident(receipt.id)+'从这块灌过渠水的田里收了 '+receipt.qty+' 份粮。'
   beats.push(beat(receipt,'这块田有收成了',result,'',mint))
   summary+=result
  }else if(job.kind==='渡船'&&job.uses>0&&job.last>job.end){
   const result=job.uses===1?'这艘船已经载人渡过一次河。':'到这一天，已有 '+job.uses+' 人次乘船过河。'
   beats.push(beat(here(job.last,job.p),'有人坐船到了对岸',result,job.benefits?'有 '+job.benefits+' 趟还带了物资。':'',mint))
   summary+=result
  }else continue
  const links=rows.filter(c=>c.clan===job.g&&c.kind==='生计'&&beats.some(m=>same(c,m)))
  tell(town+' · '+title,summary,'生计',[job.g],beats,job.kind==='渡船'?63:77,links)
 }
}

function villageLife({w,a,floor,rows,village,tell}){
 const records=rows.slice().reverse()
 for(const group of Object.values(w.civic?.groups||{})){
  const town=village(group.id)
  if(!town)continue
  const events=records.filter(c=>c.clan===group.id&&c.kind==='立足'&&
   /(?:成村了|长成了城|又成了村子|只剩营地|人去营空)$/u.test(c.title))
  if(!events.length)continue
  const recent=events.slice(-4),first=recent[0],last=recent.at(-1),beats=[]
  const p=oldDepot(w,group),initial=a.start?.bins?.find(([i])=>i===group.id)
  if(!floor&&first.t>0&&cell(p)&&initial)
   beats.push(beat(here(0,p),'人们刚刚落脚',town+'人守着一座粮仓，里面有 '+initial[1]+' 份粮。','',sky))
  for(const c of recent){
   const drop=/(?:又成了村子|只剩营地|人去营空)$/u.test(c.title)
   beats.push(beat(c,c.title,c.body,'',drop?red:mint))
  }
  const links=[...recent]
  // Interleave at most two dated events about livelihoods in this settlement.
  // A neighbouring settlement with the same name is not evidence of a change.
  const local=records.filter(c=>c.kind==='生计'&&c.clan===group.id&&
   /^(新住处有了粮仓|改种后收了豆子|收下豆子|割下小麦|新开了一块田)$|分头做活$|仓里添了/u.test(c.title))
  const jobs=local.filter(c=>!c.title.startsWith('新开')).concat(local.filter(c=>c.title.startsWith('新开')))
  const today=last.t<w.t&&cell(group.p)&&!group.extinct&&group.tier&&w.build[group.p]?.kind==='store'&&w.build[group.p].clan===group.id
  const vacancies=Math.min(2,7-beats.length-Number(!!today))
  const extra=[]
  for(const c of jobs){
   if(extra.length>=vacancies||c.t===w.t||beats.some(b=>b.t===c.t)||c.t<first.t&&!initial)continue
   if(c.from<floor||extra.some(b=>c.title===b.title))continue
   beats.push(beat(c,c.title,c.body,'',gold))
   links.push(c);extra.push(c)
  }
  beats.sort((a,b)=>a.t-b.t)
  const status={城市:'一座城',村落:'一个村子',营地:'一处营地'}[group.tier]
  const now=today&&status?town+'现在是'+status+'。':''
  if(now){
   const stock=w.build[group.p].stock
   beats.push(beat(here(w.t,group.p),'再看眼前的'+town,now+
    (stock>0?'仓里存着 '+stock+' 份粮。':stock===0?'这座粮仓已经空了。':''),'',sky))
  }
  const lastTier=last.title.endsWith('长成了城')?'城市':last.title.endsWith('只剩营地')?'营地':'村落'
  const changed=lastTier==='城市'&&group.tier==='城市'?'怎样长成了城':'的营地后来怎样了'
  const detail=extra[0]
  const outline=detail?(detail.from===undefined?detail.body.split('。')[0]:
   detail.body.split('。').filter(Boolean).at(-1)?.replace(/^(?:后来|\d+ (?:小时|天)后)，/u,'')):''
  const timeline=[first,last,...extra.slice(0,1)].filter((x,i,arr)=>arr.indexOf(x)===i).sort((u,v)=>u.t-v.t)
  const summary=timeline.map((c,i)=>(i&&day(timeline[i-1].t)===day(c.t)?'当天晚些时候':day(c.t))+'，'+
   (c===detail?outline||c.title:c.body.split('。')[0])+'。').join('')+
   (group.tier!==lastTier?now:'')
  tell(town+changed,summary,'立足',[group.id],beats,62+recent.length*4+extra.length*2,links)
 }
}

function signs({rows,tell}){
 const results=rows.filter(c=>c.kind==='神迹'&&Number.isInteger(c.from)&&cell(c.origin))
 const origins={
  '雨后的收成':['田里下雨了','陨坑返青'],'雨后有人来摘果':['一场甘霖','田里下雨了','陨坑返青'],
  '泉边有了收成':['地里涌出了泉水'],'有人来泉边喝水':['地里涌出了泉水'],
  '沙洲上有了脚印':['水分开了'],'碎片做成了指针':['天火毁了粮仓','天火落地'],
  '铁针动了':['天火毁了粮仓','天火落地']
 }
 for(const next of results){
  const source=rows.filter(c=>c.t===next.from&&c.p===next.origin&&c.kind==='神迹'&&origins[next.title]?.includes(c.title))
  if(source.length!==1||source[0].from!==undefined)continue
  const initial=source[0]
  const rest=results.filter(c=>c.from===next.t&&c.origin===next.p&&/仓里添了|送进了粮仓$/u.test(c.title))
  const chain=[initial]
  if(next.title==='碎片做成了指针'){
   const sightings=results.filter(c=>c.title==='铁针动了'&&c.t<next.t&&c.from===initial.t&&c.origin===initial.p)
   if(sightings.length===1)chain.push(sightings[0])
  }
  chain.push(next)
  if(rest.length===1)chain.push(rest[0])
  const beats=chain.map((c,i)=>beat(c,c.title,c.body.replace(/^天火落地，坑里留下暗红的碎片。/u,''),'',i?mint:gold))
  const title=({
   '雨后的收成':'雨后，田里收了什么？','泉边有了收成':'新泉旁的庄稼','有人来泉边喝水':'谁来新泉边喝了水？',
   '雨后有人来摘果':'雨后，谁来摘了果？','沙洲上有了脚印':'谁先踏上了沙洲？','碎片做成了指针':'用陨石碎片做成的指针',
   '铁针动了':'从天外来的石头'
  })[next.title]||next.title
  const summary=initial.body+beats[chain.indexOf(next)].text
  tell(title,summary,'神迹',chain.map(c=>c.clan),beats,chain.length===3?124:122,chain)
 }
}

// Workbench witnesses contain both what was harvested and a repeat of the
// exact same job without the shared method. A prior job is a different batch
// and is never counted as that control. Only the first went into inventory.
const amount=n=>Math.round(n*10)/10
function practice({w,valid,rows,resident,tell}){
 const s=w.river.agency,craft=s?.craft
 if(!craft)return
 const used=new Set()
 const records=[...Object.values(craft.trails||{}),...Object.values(craft.examples||{})]
 for(const x of records){
  if(!valid(x)||!x.id||!x.life||!x.sign||!x.kind||!x.what||!Number.isFinite(x.qty))continue
  const key=[x.id,x.life,x.t,x.p,x.field].join('/')
  if(used.has(key))continue
  used.add(key)
  const name=resident(x.id),kind=label(x.kind),sign=label(x.sign),choice=label(x.what)
  if(!name||!sign||!choice)continue
  const social=x.through&&x.v>1&&x.what!==x.formerHand&&x.quality!==x.alone
  const base=social?x.alone:x.prior,initial=label(social?x.formerHand:x.formerly)
  const expected=social?x.priorQty:x.expected
  if(!initial||![x.quality,base,expected].every(Number.isFinite)||base===x.quality)continue
  const food=x.style==='meal',unit=food?' 点饱腹感':' 份'+({tree:'木料',field:'粮',rock:'石料',bean:'果实'}[x.field]||'')
  const received=(food?'吃下去补了 ':'收下 ')+amount(x.qty)+unit+'。'
  const estimate=amount(expected)+unit
  const impact=amount(x.qty)!==amount(expected),good=x.quality>base
  const earlier=valid(x.last)&&x.last.t<x.t&&x.last.what!==x.what&&Number.isFinite(x.last.quality)
  const via=social&&x.via?.id===x.v&&valid(x.via)&&x.via.t<x.t&&x.via.at>=x.via.t&&x.via.at<=x.t&&
   x.via.from&&x.via.from!==x.id&&resident(x.via.from)
  const talk=social&&valid(x.discussed)&&x.discussed.size>0&&x.discussed.t<x.t&&x.discussed
  // A shared method is not evidence that this person was at the meeting.
  const beats=[]
  if(earlier)beats.push(beat(x.last,'上一次遇到'+sign,name+'当时选了「'+label(x.last.what)+'」，这批材料保住了 '+x.last.quality+'%。','',sky))
  const assisted=talk&&s.books?.[x.v]?.model?.name&&s.books[x.v].evidence?.t===talk.t
  if(talk&&(!earlier||talk.t!==x.last.t)){
   const advice=talk.hand===x.what?'有人用过「'+choice+'」，保住了 '+talk.quality+'%。':''
   const detail=assisted?'后来，AI 读过这次交流的记录，写下了一套新办法。':''
   beats.push(beat(talk,'在这里交换经验',talk.size+' 人聚在一起，说起以前试过的办法。'+advice,detail,sky))
  }
  if(via&&!beats.some(b=>b.t===x.via.t)){
   const family=x.via.source==='家传'
   beats.push(beat(x.via,family?'家里的手艺':via+'把办法传了过来',
    via+'把一套办法传给了'+(family?'自己的孩子':'')+name+'。',''))
  }
  if(!beats.length)continue
  beats.sort((a,b)=>a.t-b.t)
  const explanation=(social?'只凭自己的经验，'+name+'原本会选':'按初学时的办法会选')+'「'+initial+'」，同一批预计能得 '+estimate+'。'
  const comparison=impact?explanation:explanation+'原先预计能保住 '+base+'%，这回保住了 '+x.quality+'%，到手分量一样。'
  const how=name+'遇到'+sign+'，'+(earlier?'改用':'选了')+'「'+choice+'」，'+received
  beats.push(beat(x,impact?good?'这回多得了些':'这回反而少了':'分量没变',how,comparison,good?mint:red))
  const title=via?via+'传给'+name+'的办法':!good&&impact?name+'这回收得少了':name+(earlier?'换了种':'试了一种')+kind+'的办法'
  const intro=via?via+'把办法传给了'+name+'。':earlier?'上回遇见'+sign+'，'+name+'用的是「'+label(x.last.what)+'」。':''
  const links=rows.filter(c=>c.kind==='学问'&&
   (c.who===x.id&&c.life===x.life&&same(c,x)||talk&&c.method===x.v&&same(c,talk)))
  const score=assisted&&impact?96:social&&impact?77+(via?4:0)+(earlier?2:0):assisted?72:impact?69:53
  const result=impact?explanation:'换过手法，'+(food?'补的饱腹感':'实际收下的分量')+'和原先估计的一样。'
  tell(title,intro+how+result,'学问',[x.clan],beats,score,links)
 }
}

// Pair only milestones whose observer already connected a specific plot,
// crop and worker (or a specific person's basket and delivery). The first
// sentence belongs to the earlier hour, not the date on the printed page.
function harvests({rows,valid,tell}){
 for(const c of rows){
  if(c.kind!=='生计'||!Number.isInteger(c.from)||!valid({t:c.from,p:c.origin}))continue
  const gathered=/^(割下小麦|收下豆子|改种后收了豆子)$/u.test(c.title)
  const stored=/仓里添了|送进了粮仓$/u.test(c.title)
  if(!gathered&&!stored)continue
  const result=c.body.match(/^([^。]+。)(\d+ (?:天|小时))后，([^。]+。)$/u)
  if(!result||result[2]!==span(c.t-c.from))continue
  const n=gathered?(c.title==='改种后收了豆子'?'麦田改种了豆子':'这里开了一块新田'):'收成还没送到仓里'
  const beats=[beat(here(c.from,c.origin),n,result[1],'',sky),beat(c,c.title,result[2]+'后，'+result[3],'',mint)]
  tell((gathered?'这块田的收成':'送到仓里的'+(result[1].match(/份(小麦|豆子|鸡蛋|羊奶)/u)?.[1]||'收成')),c.body,
   '生计',[c.clan],beats,60,[c])
 }
}

// Envoys and armed parties sometimes have the same destination. The same
// mission number, people, life, direction and mandate are required here.
// Neither a departure nor a declaration of war implies a successful raid.
function conflicts({w,rows,valid,resident,village,tell}){
 const parties=new Map()
 for(const e of w.events){
  const d=e.detail
  if(e.type!=='civic'||!valid(e)||!d?.mission||!e.tribe||!d.other||e.tribe===d.other||!e.id||!e.life||
   !['袭仓','出征','议和','投降'].includes(d.kindOf)||!['出发','开战','掠夺','归营','议和','投降'].includes(d.kind))continue
  const k=[e.tribe,d.other,d.mission,e.id,e.life,d.kindOf].join('/')
  if(!parties.has(k))parties.set(k,[])
  parties.get(k).push(e)
 }
 for(const events of parties.values()){
  const first=events[0],from=first.tribe,to=first.detail.other
  const home=village(from),away=village(to),who=resident(first.id)
  if(!home||!away||!who||events.length<2)continue
  const start=events.find(e=>e.detail.kind==='出发')
  const stop=events.find(e=>['议和','投降'].includes(e.detail.kind))
  const war=events.find(e=>e.detail.kind==='开战')
  const seized=events.find(e=>e.detail.kind==='掠夺'&&e.detail.n>0)
  const end=events.find(e=>e.detail.kind==='归营')
  const links=rows.filter(c=>c.clan===from&&c.kind==='战事'&&events.some(e=>same(c,e)))
  if(!links.length)continue
  const beats=[],peace=['议和','投降'].includes(first.detail.kindOf)
  if(start)beats.push(beat(start,who+'从'+home+'出发',peace?
   who+'动身去'+away+'，这次受托去谈停战。':who+'随武装队从'+home+'出发，向'+away+'的粮仓进发。','',sky))
  if(peace){
   if(!stop)continue
   const summary=home+'与'+away+'约定休战四天，前线还在等信。'
   beats.push(beat(stop,'四天的休战',summary,'',gold))
   if(end)beats.push(beat(end,who+'回来了',who+'把停战的消息带回了'+home+'。','',mint))
   tell(home+'和'+away+'的停战约定',summary,'战事',[from,to],beats,91,links)
   continue
  }
  const clash=home+'与'+away+'开战了。'
  if(war&&(!seized||war.t<seized.t))beats.push(beat(war,'在'+away+'的仓前',who+'和武装队抵达粮仓。'+clash,'',red))
  const n=seized?.detail.n,arrived=end?.detail.cargo?.stock
  const got=who+'一行从'+away+'夺走 '+n+' 份粮。'
  const returned=end&&seized&&arrived>0&&arrived<=n&&end.t>seized.t
  if(seized)beats.push(beat(seized,'还没到家',(war&&war.t===seized.t?clash:'')+got,'此时，这批粮还在路上。',red))
  const delivery=home+'仓里实收 '+arrived+' 份。'
  if(returned)beats.push(beat(end,'最后入仓多少',span(end.t-seized.t)+'后，'+who+'回来了。'+delivery,'',gold))
  const summary=(war?clash:'')+(seized?got:'')+(returned?delivery:'')
  const title=seized?'从'+away+'抢来的粮':home+'和'+away+'开战'
  tell(title,summary,'战事',[from,to],beats,seized?98:90,links)
 }
}
