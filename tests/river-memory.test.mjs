import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {path,installed} from './dawn-samples.mjs'
import {readField} from '../core/field-source.mjs'
import {separate,chooseAgain,readDecision} from '../core/choice-study.mjs'
const row=a=>[a,null,null],a=row('取粮'),b=row('采木')
const pick=[{action:a[0]},{action:b[0]}]

test('a pair may be sufficient even when adding more information sometimes reverses a choice',()=>{
 const x=separate([a,b,a,a,a,a,b,b],pick)
 assert.deepEqual(x.minimal,[1,6])
 assert.deepEqual(x.pivotal,[1,2])
 assert.deepEqual(separate([a,b,a,b,a,b,b,b],pick).pivotal,[])
 assert.equal(separate([a,a,b],pick),undefined)
 assert.equal(separate([a,b,a,a],pick),undefined)
 assert.equal(separate([a,b,b,b],pick).variations.length,4)
})
test('new targets count. A failed subset cannot certify minimality',()=>{
 const c=['前往',null,72],d=['前往',null,97]
 const targets=[{action:'前往',target:72},{action:'前往',target:97}]
 const x=separate([c,null,c,d],targets)
 assert.deepEqual(x.pivotal,[0])
 assert.deepEqual(x.minimal,[])
 assert.equal(x.variations[1],null)
 assert.equal(x.variations[2].destination,'unseen')
 assert.equal(x.variations[3].destination,'current')
})
test('the actual two missed objectives change a decision only in combination. No observer result is fed into the next hour',{skip:!installed},()=>{
 const db=new DatabaseSync(path,{readOnly:true})
 const id=db.prepare("select w from frames where t=908").get()?.w
 db.close()
 if(!id)throw Error('no archived world')
 function at(t){
  const archive=new DatabaseSync(path,{readOnly:true})
  const {fid}=archive.prepare('select id as fid from frames where w=? and t=?').get(id,t)
  archive.close()
  return readField({id,t,fid,path})
 }
 const e=readDecision(at(314),25)
 assert.deepEqual(e.previous.map(x=>[x.act,x.ok]),[['采石',false],['前往',true],['采石',false],['入仓',false]])
 const start=at(313)
 const original=structuredClone(start)
 const pair=chooseAgain(start,e,null,72)
 assert.deepEqual(structuredClone(start),original)
 assert.deepEqual(pair.lessons.minimal,[5])
 assert.deepEqual(pair.lessons.pivotal,[0,2])
 assert.equal(pair.lessons.variations.length,16)
 for(const [mask,q] of pair.lessons.variations.entries()){
  assert.equal(q.action,(mask&5)===5?'采木':'采石')
 }
 assert.deepEqual(pair.who.tracks.map(side=>side[24][2]),[54,94])
 assert.equal(pair.track[24].total,22)
 assert.deepEqual(pair.goals.map(q=>q.ok),[false,false])
 assert.equal(pair.ripple.name,'阿竹')
 assert.equal(pair.ripple.t,5)
 assert.deepEqual(pair.meals.map(list=>list[0].hour),[30,18])
 assert.deepEqual(pair.who.tracks.map(side=>side[48][2]),[75,70])
 assert.deepEqual(pair.who.tracks.map(side=>side[72][2]),[87,88])
 assert.throws(()=>chooseAgain(start,e,null,9999),/一天或三天/)
})
