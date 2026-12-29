import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readMeeting,editionLabel,readEdition} from '../core/lesson-reading.mjs'

const aim={check:'wood',act:'采木',goal:3,hours:6,ok:false,before:1,after:2,
 spent:{seen:6,moved:5,same:1,other:'取粮',otherHours:4,first:3}}
const hand={kind:'采石',sign:'有裂纹的石头',what:'磨出石刃',quality:57}
const field={question:'验wood',report:'未达wood',trials:[aim],samples:[hand]}
test('亲历优先，重复转述只出现一次。曾经攒够和到期够用分开',()=>{
 const row={notes:[{age:13,...field},field]}
 const before=JSON.stringify(row), actual=readMeeting(row)
 assert.equal(actual.length,2)
 assert.equal(actual[0].retold,false)
 assert.match(actual[0].body,/3 份木料.*第 3 小时曾经够了.*2 份.*1 小时在采木.*4 小时在取粮/)
 assert.match(actual[1].body,/磨出石刃.*57%/)
 assert.doesNotMatch(JSON.stringify(actual),/wood|food|5 小时/)
 assert.equal(JSON.stringify(row),before)
 assert.equal(editionLabel({id:17,evidence:row}),'谈起采木、采石')
})
test('没有收尾的事不算失败，零和没有观察分开，见闻不打印灵感或定位',()=>{
 const n={age:0,trials:[{...aim,after:null,idea:'一段私心',p:333}]}
 const [m]=readMeeting({notes:[n]})
 assert.equal(m.retold,true)
 assert.match(m.body,/没有留下最终结果/)
 assert.doesNotMatch(JSON.stringify(m),/没能如愿|333|一段私心|undefined|null/)
 const [zero]=readMeeting({notes:[{trials:[{...aim,spent:null,after:0}]}]})
 assert.match(zero.body,/0 份/)
 assert.doesNotMatch(zero.body,/第 3 小时/)
 const [echo]=readMeeting({notes:[{acts:[{act:'分食',before:{name:'保密',food:36},bag:-1}]}]})
 assert.match(echo.body,/粮少了 1 份/)
 assert.doesNotMatch(JSON.stringify(echo),/保密|36|before/)
 assert.deepEqual(readMeeting({notes:[{trials:[{...aim,check:'unknown'}]}]}),[])
})
test('能核对每种公开目标和计量单位，不用未知结果填零',()=>{
 const fields={water:'点',food:'点',hp:'点',bag:'份',wood:'份',stone:'份',give:'份',deposit:'份',walk:'格',tell:'封',quality:'%'}
 for(const [check,unit] of Object.entries(fields)){
  const [x]=readMeeting({notes:[{trials:[{...aim,act:'前往',spent:null,check,after:4,ok:true}]}]})
  assert.ok(x.body.includes('4'+(unit==='%'?'':' ')+unit))
  assert.equal(x.heading,'这次如愿了')
  assert.doesNotMatch(x.body,/undefined|NaN/)
 }
})
test('对照仅取直接上一稿，排除其他作者、其他人换稿前的版本与未通过试算的决定',()=>{
 const m={id:6,parent:3,source:'会面',learnChanged:true,code:'A',idea:'愿望',first:{from:5},intentTest:{n:3,changed:1,failed:2}}
 const x={v:6,kind:'parent',compare:3,t:16,p:1,name:'山',before:'守候',after:'守候',moved:true}
 const s={books:{3:{idea:'愿望',code:'A'}},inspection:{work:[],acts:[{...x,compare:5,name:'张'},{...x,kind:'writer',name:'海'},x]}}
 const v=readEdition(s,m,true)
 assert.match(v.source,/第 3 稿.*从经历中学习/)
 assert.equal(v.inherited,true)
 assert.equal(v.failed,2)
 assert.match(v.changes[0],/3 次.*1 次/)
 assert.match(v.example.text,/山.*目的地换了/)
 assert.equal(readEdition(s,m,false).example,undefined)
 assert.equal(readEdition(s,{id:1},true).changes.length,0)
})
