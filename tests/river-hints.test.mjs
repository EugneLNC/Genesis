import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkField,recoverHints,flagCheck} from '../core/field-check.mjs'
import {compileAudit,chooseAudit,publicAudit,readAudit} from '../core/experimenter.mjs'
import {strategy} from '../core/ai.mjs'
import {openWorld} from '../core/rivers.mjs'

function attempt(code){
 try{checkField(code)}catch(e){return recoverHints(code,e.message)}
 assert.fail('expected an invalid clue')
}
test('行动稿不改字面与原意，兼容两种有限读法后仍须通过隔离检查',()=>{
 for(const code of [
  "x=>({action:x.choice&&x.choices.探索!=null?'探索':'默认',reason:'x.choice'})",
  "x=>({action:x.dry&&x.water<22?'饮水':x.hungry?'觅食':'默认'})"
 ]){
  const actual=attempt(code)
  assert.ok(actual.code.includes(code))
  assert.ok(actual.note.includes('原稿'))
  checkField(actual.code)
 }
 for(const code of [
  "x=>({action:x.choice?'探索':'默认'})",
  "x=>({action:x.hungry&&x.people?'探索':'默认'})",
  "x=>({action:x.dry?'编造':'默认'})",
  "x=>({action:x.person?'探索':'默认'})"
 ])assert.equal(attempt(code),undefined)
})
test('验法同义词须按所有处境重查，保留原稿并拒绝额外错误',()=>{
 const a={id:2,life:1,food:10,water:10,hp:72}
 const choose=(schema,audit)=>chooseAudit({t:48,river:{schema}},a,{audit},{})
 const code="x=>x.hungry?['再想','空仓']:['保留','远行'];"
 assert.throws(()=>compileAudit(code))
 assert.ok(choose(57,code).error)
 const j=choose(58,code)
 assert.equal(j.error,undefined)
 assert.equal(publicAudit(j).synonym,code)
 assert.equal(j.table.length,256)
 assert.equal(readAudit(j,{hungry:true}).action,'重想')
 assert.equal(readAudit(j,{}).action,'保留')
 assert.ok(choose(58,code.replace('远行','行军')).error)
 assert.ok(choose(58,code.replace('hungry','inDanger')).error)
})
test('行动、验法、改写程序在同一份模型请求中完整列出',()=>{
 const w=openWorld({play:'sandbox',offline:true,seed:756,landscape:'ridge'},58)
 const [message]=strategy(w,w.people[0],'复盘')
 const spec=JSON.parse(message.match(/仅输出 JSON (\{.*?\})。代码/)[1])
 for(const k of ['code','audit','learn','method'])assert.ok(spec[k])
 assert.match(message,/背包空时不能/)
})

test('把布尔条件误写成数字，只有能证明原稿全部放手的情况才恢复，字面量不变',()=>{
 const code='x=>x.food<22 && x.hurt === 0 ? {action:"觅食",reason:"x.hurt === 0"}:{action:"默认"}'
 const fix=flagCheck(code)
 assert.equal(fix.code,code.replace('=== 0','=== false'))
 assert.deepEqual(fix.sample,{n:5,total:10,field:'hurt'})
 assert.equal(flagCheck(fix.code),undefined)
 assert.equal(flagCheck(code.replace('默认','探索')),undefined)
 assert.equal(flagCheck(code.replace('x.hurt','x.hp')),undefined)
 assert.equal(flagCheck(code.replace('x.hurt','+x.hurt')),undefined)
 assert.equal(flagCheck(code.replace('x.hurt','x.trait.hurt')),undefined)
 assert.equal(flagCheck(code.replace('x.hurt','x.hurt === 0 && x.challenge')),undefined)
 assert.equal(flagCheck(code.replace('x.hurt','x.hurt /* x.hurt */')),undefined)
})
