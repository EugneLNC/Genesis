import {test} from 'node:test'
import assert from 'node:assert/strict'
import {run} from '../core/rules.mjs'
import {testDraft,improveDraft,condition,contrast} from '../core/counterexample.mjs'
import {punctuation} from '../core/field-check.mjs'
const note={food:35,water:80,hp:90,bag:0,wood:0,stone:0,state:{}}
const point=(danger,work=1,uses=3)=>({
 hours:48,score:Array.from({length:48},(_,i)=>[70,i<danger?6:42,50]),
 danger,low:danger,dry:0,delivered:0,relayDelivered:0,work,uses
})
const trial=(a,b,row={})=>({before:point(a),after:point(b),clues:condition({...note,...row})})
const comparison=()=>({...trial(9,6),scarcity:trial(32,46,{food:15}),unfamiliar:trial(1,1)})
const a={method:'root'}
const idea={name:'途中觅食',code:'x=>x.state.turn>0 ? {action:"默认",state:{}} : {action:"觅食",state:{turn:1}}'}
test('以同一人的当前感知分辨草稿成败，开始一程和继续一程是不同的决定',()=>{
 const b=comparison()
 const {lesson,proposal}=improveDraft({},a,idea,b)
 assert.deepEqual(lesson.mask,1)
 assert.match(lesson.test,/food/)
 assert.equal(run(proposal.code,{...note,food:15}).action,'默认')
 const one=run(proposal.code,note)
 assert.equal(one.action,'觅食')
 const end=run(proposal.code,{...note,state:one.state,food:15})
 assert.equal(end.action,'默认')
 assert.equal(run(proposal.code,{...note,state:end.state}).action,'觅食')
 assert.equal(run(proposal.code,{...note,state:end.state,food:15}).action,'默认')
})
test('学出的入口可以取决于多个线索，与试验名字和人员编号无关',()=>{
 const c=comparison()
 c.scarcity.clues=condition({...note,hp:10,food:15})
 c.unfamiliar=trial(5,3,{hp:10})
 c.probe={...trial(7,6,{food:15}),test:'伤后'}
 const {lesson}=improveDraft({},a,idea,c)
 assert.equal(lesson.mask,5)
 assert.match(lesson.test,/hp/)
 assert.match(lesson.test,/food/)
 c.probe.clues=c.scarcity.clues
 assert.equal(improveDraft({},a,idea,c),undefined)
 delete c.probe
 delete c.scarcity.clues
 assert.equal(improveDraft({},a,idea,c),undefined)
})
test('未能区分、没有实际用过、人物已亡和没尝到好处，均不能造出进步',()=>{
 const c=comparison()
 assert.equal(improveDraft({},{...a,dead:true},idea,c),undefined)
 c.after.uses=0
 assert.equal(improveDraft({},a,idea,c),undefined)
 c.after.uses=1;c.after.dry=2
 assert.equal(contrast(c)[0].gain,false)
 assert.equal(improveDraft({},a,idea,c),undefined)
 c.after.dry=0;c.after.cause='饥饿'
 assert.equal(improveDraft({},a,idea,c),undefined)
})
test('复试既要留下有益的行动，也不能把代价转嫁给下一场',()=>{
 const c=comparison(),n=comparison()
 n.scarcity=trial(32,32,{food:15})
 assert.equal(testDraft(c,n,trial(1,1)),'')
 assert.match(testDraft(c,n,trial(1,2)),/留出/)
 const dry=trial(6,4);dry.after.dry=5
 assert.match(testDraft(c,n,dry),/留出/)
 n.after=point(9)
 assert.match(testDraft(c,n,trial(1,1)),/好处/)
})

test('学到的拒绝出发条件不能抹掉原有策略的私有状态',()=>{
 const original={method:'V1',policy:{code:'x=>({action:"等待",state:{seen:(x.state.seen||0)+1}})'}}
 const {proposal}=improveDraft({},original,idea,comparison())
 let step=run(proposal.code,{...note,food:8})
 assert.equal(step.action,'等待')
 step=run(proposal.code,{...note,food:9,state:step.state})
 assert.equal(Object.values(step.state)[0].base.seen,2)
 step=run(proposal.code,{...note,food:30,state:step.state})
 assert.equal(step.action,'觅食')
 step=run(proposal.code,{...note,food:8,state:step.state})
 assert.equal(step.action,'默认')
 assert.equal(Object.values(step.state)[0].base.seen,2)
})
test('全角标点只在语法出错的程序正文内修复，字符串保持不变',()=>{
 const s="x=>[...（x.stale?['斥候']:[]）,...（x.office?['留守','改选']:[]）]"
 const code=punctuation(s)
 assert.deepEqual(run(code,{stale:true,office:true}),['斥候','留守','改选'])
 assert.equal(punctuation(code),undefined)
 const text="x=>（{action:'默认'， reason:'休息一下（口渴）'}）"
 assert.equal(run(punctuation(text),{}).reason,'休息一下（口渴）')
 assert.equal(punctuation(text.slice(0,-1)),undefined)
 assert.equal(punctuation("x=>({action:'等待',reason:'去看看（北方）'})"),undefined)
 assert.equal(punctuation("x=>/（）/.test('（）')"),undefined)
 assert.equal(punctuation("x=>（1/*原因（）*/）"),undefined)
})
