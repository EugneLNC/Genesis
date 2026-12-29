// Private in-world speech experiment only. The speaker can choose to say
// "I ate there again" based on their own last two meals. The listener cannot
// read the dates, the place, the speaker's course or its present inventory.
const season=t=>Math.floor(t/168)
const ring=(arr,item,limit)=>{arr.push(item);if(arr.length>limit)arr.shift()}

export function repeatedClaim(s,row,t){
 if(!row?.left||row.ate>=t||season(t)!==season(row.t))return false
 const earlier=s.personal.findLast(x=>x.t<row.t&&x.ate<row.t&&x.p===row.p&&
  x.kind===row.kind&&season(x.t)===season(t))
 // The holder estimates by the spacing of the most recent meals here.
 // Even a justified claim can be wrong by the time somebody arrives.
 return !!earlier&&t-row.t<=row.t-earlier.t
}

// Use an actual demonstration the game already recorded at this hour,
// never a secondhand story. Do not copy the teacher's route or memories.
export function watchedPeer(w,a){
 if(a.fishing?.life!==a.life)return
 const event=a.fishing.places?.find(x=>x.t===w.t&&x.teacher)
 if(!event)return
 const teacher=w.people[event.teacher-1]
 if(teacher?.id!==event.teacher||teacher===a||teacher.dead||teacher.kind!=='human')return
 return {by:teacher.id,life:teacher.life,t:w.t,kind:'捕捞'}
}
export function noteWitness(s,record){
 const book=s.seenPeers??=[]
 if(!book.some(r=>r.t===record.t&&r.by===record.by&&r.life===record.life))
  ring(book,record,6)
}
export function publicFacts(s,q,offer,t,social=false){
 const kind=offer.kind
 const watched=!!s.seenPeers?.some(r=>r.kind===kind&&r.by===q.by&&r.life===q.life&&
  r.t<t&&season(r.t)===season(t))
 const tried=s.personal.some(r=>r.ate<t&&season(r.t)===season(t)&&r.kind===kind)
 const close=!!(social&&(q.x?.kin||q.x?.trusted||q.x?.familiar))
 return {kind,again:!!offer.again,watched,tried,close}
}
const asStrong=(left,right)=>(!left.watched||right.watched)&&(!left.again||right.again)&&(!left.close||right.close)
const applies=(r,x)=>x.kind===r.kind&&(r.allow?asStrong(r,x):asStrong(x,r))
const ruleText=r=>'x.kind==='+JSON.stringify(r.kind)+['watched','again','close']
 .map(k=>r.allow?(r[k]?' && !!x.'+k:''):(r[k]?'':' && !x.'+k)).join('')
const active=(s,t)=>s.press?.filter(x=>x.season===season(t))||[]
const clause=r=>'('+ruleText(r)+')'
// Estimate from one's own last bodily loss only. No access to the next
// hour, configured metabolism or eventual odds of a catch.
export function runway(a,s,t){
 const row=s.hazard
 if(a.food>0||a.water<33||a.bag||row?.t!==t-1||row.life!==a.life||a.hp>=row.hp)return
 const loss=row.hp-a.hp,remaining=Math.ceil(a.hp/loss),horizon=1+2*(a.sight||4)
 return {loss,remaining,horizon,unsafe:remaining<=horizon}
}
export function consentProgram(rows){
 const yes=rows.filter(r=>r.allow),no=rows.filter(r=>!r.allow)
 const ready=['!x.tried',...yes.map(clause)].join(' || ')
 return 'x => (!!x.again || !!x.watched || !!x.close) && ('+ready+')'+(no.length?' && !('+no.map(clause).join(' || ')+')':'')
}
export function chooseTalk(s,x,t,mode){
 if(mode==='again')return x.again
 if(mode==='saw')return x.watched
 if(mode==='social')return !!x.close&&!x.tried
 const credible=!!(x.again||x.watched||x.close)
 if(mode==='either')return credible
 if(!credible)return false
 if(mode==='first')return !x.tried
 const matched=active(s,t).filter(r=>applies(r,x))
 return (!x.tried||matched.some(r=>r.allow))&&!matched.some(r=>!r.allow)
}
export function reconsider(s,h,t){
 const x=h.offered
 if(!x||!h.done||!h.walk||!h.message||h.message.kind!==x.kind||season(t)!==season(h.t))return
 const allow=!!(h.saw&&h.ate&&h.why==='顺路亲自取得')
 const failed=!h.saw&&!h.stopped&&h.steps>=h.reach&&h.why==='仍未吃到'
 if(!allow&&!failed)return
 const was=active(s,t)
 const row={kind:x.kind,again:x.again,watched:x.watched,close:!!x.close,allow,season:season(t),cause:h.t,t}
 if(!x.again&&!x.watched&&!x.close||was.some(r=>r.allow===allow&&applies(r,x)))return
 // Evidence applies to a category of prior experience, never an identity,
 // distance, hidden site or cardinal direction. A failure can constrain a
 // previous success. Stronger evidence remains distinct.
 const next=was.filter(r=>!(r.kind===row.kind&&r.again===row.again&&r.watched===row.watched&&!!r.close===row.close))
 ring(next,row,6)
 const before=consentProgram(was),after=consentProgram(next)
 if(before===after)return
 s.press=next
 const why=allow?'听完找到同类机会，自己也吃到了。这季再听到有同样根据的消息，可以再问':
  '照着话走完一段没看见。这季碰到相同的说法，先自己找'
 s.edits.push({v:++s.v,t,stage:'再问',why,cause:h.t,before,after,x})
}
