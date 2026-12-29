import {depotMovement} from './merchant.mjs'
// Keep the ledger on the building: replacing a ruined granary starts a new
// account. An old save opens at its last real stock, without invented receipts.
const opening=stock=>({initial:stock,totals:{},recent:[]})
function entry(book,t,kind,delta,actor,stock){
 book.totals[kind]=(book.totals[kind]||0)+delta
 book.recent.unshift({t,kind,delta,actor,stock})
 if(book.recent.length>10)book.recent.pop()
}
function reconcile(book,t,stock){
 let expected=book.initial
 for(const kind in book.totals)expected+=book.totals[kind]
 if(expected!==stock)entry(book,t,'盘点差额',stock-expected,'来源不明',stock)
}

export function changeStock(w,b,delta,kind,actor,m){
 if(b?.kind!=='store'||!Number.isSafeInteger(delta)||!Number.isSafeInteger(b.stock+delta)||b.stock+delta<0)
  throw Error('粮仓或收支数量无效')
 if(!delta)return
 const book=b.stockbook??=opening(b.stock)
 reconcile(book,w.t,b.stock)
 b.stock+=delta
 entry(book,w.t,kind,delta,actor,b.stock)
 if(w.river?.schema>=61)depotMovement(w,b,'stock',delta,kind,actor,m)
}

// Cargo may include other resources. Only journal food when it actually
// enters or leaves a depot, never on a vote, promise or transfer in transit.
export function moveCargo(w,b,m,delta,kind,resource='stock'){
 if(resource!=='stock'){
  if(b?.kind!=='store'||!['wood','stone'].includes(resource)||!Number.isSafeInteger(delta))
   throw Error('仓库或货物无效')
  const next=(b[resource]??0)+delta
  if(!Number.isSafeInteger(next)||next<0)throw Error('货物余量不足')
  b[resource]=next
  if(w.river?.schema>=61)depotMovement(w,b,resource,delta,kind,null,m)
  return
 }
 const team=w.civic.groups[m.from]?.name||'远行'
 changeStock(w,b,delta,kind,team+m.kind+'队 #'+m.id,m)
}

export function depotView(w,p){
 const b=w.build[p]
 if(b?.kind!=='store')return null
 const book=b.stockbook?structuredClone(b.stockbook):opening(b.stock)
 // Inspection never rewrites a world or history frame. Persist discrepancies
 // on the next real movement, even when no observer is watching.
 reconcile(book,w.t,b.stock)
 return {p:+p,stock:b.stock,clan:b.clan||0,...book}
}
