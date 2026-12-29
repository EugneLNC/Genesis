import {readFile} from 'node:fs/promises'
import {run,log,policyAction} from './rules.mjs'
import {season} from './web/land.js'
import {seen} from './knowledge.mjs'
export async function config(){
 let source={}
 try{
  const raw=await readFile(process.env.GENESIS_ENV||new URL('../.env',import.meta.url),'utf8')
  for(const l of raw.split(/\r?\n/)){
   const m=l.trim().match(/^(DEEPSEEK_API_KEY|DEEPSEEK_MODEL)\s*=\s*["']?([^"'#\s]+)/)
   if(m)source[m[1]]=m[2]
  }
 }catch{}
 let model=process.env.GENESIS_DESIGN_MODEL||source.DEEPSEEK_MODEL||'deepseek-flash'
 if(!/^[a-zA-Z0-9._-]{1,60}$/.test(model))model='unknown'
 return {key:process.env.DEEPSEEK_API_KEY||source.DEEPSEEK_API_KEY,model}
}
const design=`你是 Genesis 像素沙盒的世界规则程序员。仅输出 JSON {"name":"短标题","summary":"实际效果和限制","code":"x=>({...})","duration":0}，duration 是有效小时数，0 永久。代码必须是同步纯 JS 箭头函数，无外部依赖、无日期、无随机。每个时刻从头执行，输入 x={t,season:'春'|'夏'|'秋'|'冬',elapsed,init,p,x,y,radius,people:[{id,p,kind,hp,food,water,age}]}。p是选区中心，坐标编码 y*256+x，地图边长256，区域为曼哈顿距离半径，people仅包含选定活体。世界每168小时一季。仅返回必要字段，支持以下返回值：
{regen:false 禁止资源再生,cold:0至10每小时失温伤害附近房屋营火免疫,thirst:0至10每小时口渴消耗,hunger:0至10饥饿消耗,ageless:true,immortal:true,revive:{times:1,p:"here"或陆地位置整数,hp:80,cost:0至12颗豆子,memory:"skills"或"all"或"none"},pulse:[{id,health:-5,food:1,water:1}]每项增减-30到30,place:[{p,kind:"lake"或"grass"或"tree"或"bean"或"rock"或"fire"或"custom"}],spawn:[{p,kind:"human"或"sprout"或"wolf"或"deer"}],custom:{name:"实体名",color:"#ff9988",pixels:8个长度8的字符串数组用.123表示透明轮廓主体高光,food:0,water:0,warm:0}}。place/spawn 各最多128个，区域外禁止，物种和固定名单不许改地形，按意图可破坏建筑。x.buildings=[{p,kind,stock}]。destroy:[位置整数]先拆除建筑清空物品，建筑和农牧设施由居民自主建造，神迹通过环境间接影响生产。也可用pit坑、shard陨石、store粮仓、home木屋、clear平地覆盖，notice为观测描述。不能在活体格挖湖，新增实体尽量设计自己的像素图。只在 x.init 初始放置，用三元表达式。脉冲最多128个，按需使用。严禁改变账本。个体规则可用 behavior:[{id,action}] 给选定的在世个体设定条件式行动优先级，action 限于 觅食、饮水、避寒、采木、采石、入仓、探索、休息、默认。目标由个体按自己已知的信息选择。people 还含 bag、wood、stone、trait、parents、act。未触发时可返回空对象。需要摧毁时务必返回destroy，保留生命时不要扣血。若做不到输出 {"error":"具体缺少的能力"}。不要重复别的规则。
还可以直接返回 {"name":"标题","miracles":[...]}，每个对象支持以下四种之一，可组合，附加 code 时先施展神迹再运行规则。不需要附加效果时省略 code。位置由玩家选点决定，气候范围由玩家决定。
1. 简单定时、立即坠落的真陨石用 {"op":"meteor","radius":24,"every":24,"random":true,"count":0}。半径0至128，巨大默认24，每隔every小时降落，count=0无限，可填delay为首次等待小时。单次用every:0,count:1。自动时默认随机位置，非自动时默认定点。
若要求根据人口、季节、具体事件条件或变化的大小落下陨石，则使用 code 的返回字段 meteor:{p:落点整数,radius:0至128整数}，只在触发的小时返回该字段，不能为null。局部作用时整个圆必须在选区内。可以读取x.seed与x.state，用整数运算生成可重演的伪随机值。
2. 冷热用 {"op":"climate","temp":-40,"duration":72,"radius":8}，温度-120至120，duration为小时，0永久。
3. 创造新物种要用 {"op":"species","name":"霜狼","diet":"predator","count":6,"color":"#7edefa","cold":60,"heat":0,"attack":24,"pixels":["..."]}，diet=herbivore食草/predator捕食/omnivore杂食，cold、heat 是0～120整数耐受，attack为1～100整数伤害，pixels可省略或自绘8行每行8字符的.123像素图。新物种会活动、觅食、繁衍。flight 布尔值允许飞掠两格，breath 布尔值允许捕食或杂食类每 8 小时喷火一次追猎，触及的木屋、粮仓或农田会遭殃。额外能力可通过同一份 code 使用 x.species（物种编号映射到属性与name），根据 x.species[a.kind]?.name 识别后代。
4. 即时施雨、涌泉、分水用 {"op":"omen","kind":"rain","radius":4}。rain 甘霖润泽田地牧草、陨坑返青、长野果和解渴，spring 在附近空地形成可饮用泉水，ford 在窄河两岸间升起永久沙洲。半径 1 至 12 格，分水指每岸最远距离。可附加 code 设置额外规则。`
const evolve=`你是 Genesis 生物的策略设计器，根据自己的经历生成一项可与其他策略共存的改进。仅输出 JSON {"name":"策略名","summary":"依据与变化","code":"x=>({action:...})","method":"下一次复盘如何观察失败和设计新策略的通用方法，不含坐标、配方或个人经历","recipe":null}。代码为纯同步 JS 函数，无外部变量，输入 x={food,water,hp,age,season,cold,bag,wood,choices,trait}。food,water,hp越低越危险，choices 是可选行动名到距离的字典，每个分支必须返回含 action 字段的对象，例如 {action:'觅食'} 或 {action:'默认'}，禁止直接返回字符串。可返回行动名称 觅食 饮水 避寒 采木 采石 入仓 探索 或 默认，根据目标和经历设计具体的条件分支。补给过远时要考虑储备和退路。优先处理危险，平时尽量使用默认以便生物继续生活。若搬运困难，可发明新的携带工具，recipe={name,wood:1至4,stone:0至2,hours:1至8,extra:1至4,uses:2至20}均为整数，extra不能超过wood+stone。无法制造其他类型。不能改变世界规则或获得未知地点。`
export function proposal(w,body){
 const original=body.replace?w.rules.find(r=>r.id===body.replace&&!r.off):null
 if(body.replace&&!original)throw Error('原规则已失效')
 return [design+' 可使用 x.state 存取这条规则自己的记忆，初始为空对象。返回 state 字段会在下一步传回，最多4096字符。若有 original，请重写该条完整函数，已落地的造物不会自动清除，避免重复放置。另返回建议范围 target，取值 zone 当前画笔、all 世界、human 人类全体及后代、sprout 芽灵全体及后代、deer 鹿群、wolf 狼群，默认尊重玩家选区，不允许修改固定名单。仅输出短小有效的完整 JSON，不要逐格列举地图，用循环或表达式。',JSON.stringify({wish:body.wish,scope:body.scope,t:w.t,season:season(w.t),species:w.species,active:w.powers,original:original?.code,rules:w.rules.filter(r=>!r.off).map(r=>r.name),center:body.scope.p??w.focus})]
}
const planAPI=`可以自行编写多步计划。可读取 x.goal、x.mood、x.last（上次行动）、x.state（策略私有记忆，初始{}）、x.p（当前位置）、x.stone、x.space（空余背包容量）。输出可带 state 对象（限1024字节）和 reason（理由）。只有行动被选中才更新 state，结果须下轮核实。
x.sites 是本人见闻数组，每项 {p,k,d,stock,age,source,origin,actions}，位置、种类、距离、当时库存、距目击小时、转述者编号(0亲见)、原始来源编号、可用动作。可从中选择任一目标返回 target:该项.p，库存和消息会过期。x.peers 是附近同伴数组 {id,p,d,food,bag,space,trust}。禁止写死坐标和编号，数组可能为空。
扩展动作有「前往」见闻或同伴位置 target、「进食」自带口粮、「取粮」已知有库存粮仓、「等待」一小时、「邀请」附近两格内同伴接粮，附 peer:同伴id 和 quantity:正整数。对方可拒绝。x.exchange 默认null，约好后为 {peer,stage,quantity,until}。送出者在 stage 为「送出」且相邻时可「交接」，可「取消」，约定仅四小时。接应者自己决定是否接受，会尝试送到自己记得的粮仓。行动可被紧急求生打断。请按教训选择必要动作与退出条件，保留原先有益分支，不要默认总在等待或求助。`
import {learnPrompt} from './autodidact.mjs'
import {explorerPrompt} from './exploring.mjs'
import {rehearsalPrompt} from './rehearsal.mjs'
import {auditPrompt} from './experimenter.mjs'
export function strategy(w,a,reason,parent,review={}){
 const {sites,peers,here,nearby,crossings,hurt,trail,laps,turns}=seen(w,a,w.people)
 const terrain=w.river?'河谷新增 x.here（脚下）、x.nearby（相邻可通行格，动作前往可用其p）以及近处的 sites 提供 {p,land 地形名,march 基础耗时,guard 掩护,grain 农产修正,road,queue 排队人数}。x.crossings 是自己亲历或听说的渡口事故列表，元素 {p,age 事发距今小时,heard,own,lost 损失份数,hurt}。事故可能已经过去，不得假定一定无法通过，优先近期危险和现有见闻。不要在危险地点停留，也不能无限原地打转。':''
 const {failure,failedVersion,failedCode,failedResult,failedReason,previousVersion,previousResult,previousChange}=review
 const instructions=(w.river?.rain?'x.here 和相邻的 x.nearby 里，weather 为当前天气（有雨、暴雨、干风、晴间云、冬歇），lee 为是否在背风处。干风拖慢野果再生，湿地长时间暴雨会减产，未提供未来天气。':'')+'根据 failure 里的实际遭遇复盘，并返回完整可执行 code。previous 是当前运行的程序。failedCode 是当时的失败程序，回退后可能与 previous 不同。生命垂危不代表缺粮，根据 attacks 和实际失血判断是否遭袭，遇袭时考虑远离冲突、绕行或等待，不能把觅食当成治疗。没有证据不可臆断原因。区分交接失约、排队与无粮，勿把试验结果说成实况。针对原因修改具体行动选择，避免简单重发相同代码。在 summary 中说明此前怎样、现在何时做什么、可如何验证，不能宣称已经成功。'
 const extra=w.river?.schema>=31&&!a.dead
 const view48=w.river?.schema>=48?'别遗漏 method 字段，写一段不含个人信息的通用复盘方法。x.separation 是 x.here.separation 的别称，无对手为 null。粮仓的 k 是 store，不是 grain。x.nearby 每个邻格另有 unseen，用自己近一天的探路脚印估计能多看到多少新地方。grain 表示土地肥力，不是可取用的粮食。找粮时居民可能拒绝低效绕路或重复探路。':''
 const format=w.river?.schema>=47?'请写短小清楚的行动程序，每条路径都要 return {action:...}，无明确目标时 return {action:"默认"}。不要嵌套多层 state，不返回数组。x 没有 experiences、memory、beliefs、name、seen、method 或 attacks。failure 也没有 hurt 字段，伤情看 x.hurt。动作交由居民自己决定是否执行。饥饿时遇到本地已有补给计划，他会比较新旧去处的消息时效和路程。若 junction 有扑空记录，可据此调整择路。x.challenge 为真时正想追究一个仇敌。x.inSight 为真时看见了这人或一天内打过自己的人，x.here、x.nearby 额外有 separation 到最近一人的距离，可返回 {action:"避战",target:可走邻格的p} 选择躲避冲突，不会停止对手行动，其他输出均维持原决定。':''
 const specification=extra&&w.river.schema>=58?
  evolve.replace('"recipe":null}', '"recipe":null,"audit":"x=>[判断,加试]","learn":"f=>改法或null"}')+
  '同一个 JSON 里写全 code、audit、learn、method，各程序分开。x.hurt、x.challenge、x.inSight 是布尔值，不能和数字0或1做严格相等判断，未受伤写 !x.hurt。行动里用 x.food<22、x.water<22，不要把验法里的 hungry 和 dry 用在行动里。可行动作表名为 x.choices。邀请是把自己带的粮交给别人，背包空时不能靠邀请向人要粮。':evolve
 return [specification+(w.river?.schema>=86?'相邻路口 q.ahead 是往这个方向能看清的连续可走格数，q.sideExits 是这段路两侧看得见的侧路口数。视野外可能有障碍，不能把路口等同于食物。':'')+(w.river?.schema>=80?'行动输入 x.ate 表示最近最多十二个小时记录中饱食曾比前一个小时增加超过8点，和此刻是否挨饿是两件事。':'')+(w.river?.schema>=65?'行动输入 x.turns 为最近六步中原路折返次数（走 A、B、A 算一次），x.laps 是重复踩过的格数。复盘输入 f.turns 才表示观察期间至少两次折返。不要从折返推出未观察到的距离、动机或仓内余粮。':'')+view48+format+(w.river?.schema>=39?planAPI.replace('只有行动被选中才更新 state','行动被选中或明确交还给默认时才更新 state'):planAPI)+terrain+instructions+(extra?auditPrompt:'')+(w.river?.schema>=33?rehearsalPrompt:'')+(extra&&w.river.schema>=37?explorerPrompt+learnPrompt+(w.river.schema>=38?'x.sites 每项的 k 是字符串，如 store 表示粮仓，bean 表示豆子，tree 表示树木，water 表示水，绝不能读取 k.store。不要引入无关决策，核心改动以一至两个触发条件为宜。返回「默认」并附 state 可结束自己的计划，记下这次放手，不算一次成功行动。所有动作和改法中，x.hour 是当前世界小时数。x.failure 默认为 null，最近24小时本人遭遇的不顺为 {cause,action,hours,age}（事件、当时做的事、持续了几小时、距今小时），会过期。不得使用 Date、performance、Math.random 或全局变量。只有行动输入 x 可在行动程序内读取，原始复盘报告、编号、故事、建议理由均不在 x 中。改法返回 x=>... 后会独立运行，不要引用外层变量。':''):''),JSON.stringify({reason,hurt,trail,laps,turns,...(w.river?.schema>=47?{junction:a.policy?.junction,priorError:review.programError}:{}),previousLearn:review.lastAudit?.learn,rejectedLearn:review.lastAudit?.writerError,...(extra?{lastAudit:review.lastAudit,rejectedDraft:review.rejectedDraft,lesson:review.lesson,priorTests:review.priorTests}:{}),here,nearby,crossings,failure,failedVersion,failedCode,failedResult,failedReason,previousVersion,previousResult,previousChange,priorMethod:parent?.method,trait:a.trait,kind:a.kind,food:a.food,water:a.water,hp:a.hp,act:a.act,
 sightings:sites.sort((x,y)=>x.d-y.d).slice(0,8).map(({k,d,stock,age,source})=>({k,d,stock,age,heard:!!source})),
 contacts:peers.slice(0,4).map(({d,space,trust})=>({d,space,trust})),beliefs:a.beliefs?.slice(0,3).map(({name,stage,why})=>({name,stage,why})),
 bag:a.bag,wood:a.wood,experiences:a.stories.slice(0,8),skills:a.skills.map(s=>s.name),previous:a.policy?.off?undefined:a.policy?.code,
 goal:a.mind?.goal,mood:a.mind?.mood,routine:a.routine,observed:a.lastResult,
 concerns:a.cases?.slice(0,3).map(({name,stage,evidence})=>({name,stage,evidence})),guide:a.guide?.text})]
}
export function acceptPolicy(w,a,out,version){
 if(typeof out.method!=='string'||!out.method||out.method.length>600||typeof out.name!=='string')throw Error('缺少复盘方法或策略名')
 if(typeof out.code!=='string')throw Error('没有收到行动代码')
 for(const choices of [{觅食:2,饮水:3},{入仓:16},{}]){
  const sites=Object.entries(choices).map(([action,d])=>({k:({觅食:'bean',饮水:'water',入仓:'store'})[action],p:1000+d,d,age:1,source:0,actions:[action]}))
  const peers=choices.入仓?[{id:2,p:1001,d:1,space:3,food:70,bag:0,trust:55}]:[]
  policyAction(run(out.code,{...(w.river?.schema>=37||w.terrainTrial>=37?{hurt:false,trail:[],laps:0,...(w.river?.schema>=38||w.terrainTrial>=38?{hour:w.t||0,failure:null,...((w.river?.schema||w.terrainTrial)>=65?{turns:0}:{}),...((w.river?.schema||w.terrainTrial)>=80?{ate:false}:{}),...(w.river?.schema>=47||w.terrainTrial>=47?{challenge:false,inSight:false}:{})}:{})}:{}),...(w.river||w.terrainTrial?{here:{p:1000,land:'草甸',march:1,guard:0,grain:0,road:false,queue:0},nearby:[],crossings:[]}:{}),food:35,water:51,hp:80,age:75,season:'春',cold:0,bag:1,wood:1,stone:0,p:1000,space:2,sites,peers,exchange:null,choices,trait:a.trait,goal:a.mind?.goal||'',mood:a.mind?.mood||'',last:a.act,state:{}}))
 }
 const r=out.recipe
 if(r&&(!Object.keys(r).every(k=>['name','wood','stone','hours','extra','uses'].includes(k))||typeof r.name!=='string'||![['wood',1,4],['stone',0,2],['hours',1,8],['extra',1,4],['uses',2,20]].every(([k,min,max])=>Number.isInteger(r[k])&&r[k]>=min&&r[k]<=max)||r.extra>r.wood+r.stone))throw Error('材料或载重不合理')
 if(!w.methods.includes(version))w.methods.push(version)
 if(a.dead)w.research=version
 else{
  delete a.consider
  a.method=version;a.craft=0
  a.policy={name:out.name.slice(0,30),code:out.code,summary:String(out.summary).slice(0,250),recipe:r||null,since:w.t}
 }
 log(w,a.name+' · '+(a.dead?'留下复盘方法':'尝试 '+out.name)+' · '+String(out.summary).slice(0,140),a.id,'policy',a.p)
}
export const initialBudget=()=>({total:0,reserve:0,cap:0,entries:[]})
export function balance(b){
 const used=b.entries.reduce((n,v)=>n+v.amount,0)
 const free=Math.max(0,b.total-used)
 const held=Math.min(free,Math.max(0,b.reserve-b.entries.reduce((n,v)=>n+(v.auto?0:v.amount),0)))
 return {used,free,held,auto:Math.max(0,free-held),calls:b.entries.filter(e=>e.auto).length}
}
const rates={'deepseek-flash':[2,8],'deepseek-v4-flash':[2,8],'deepseek-v4-pro':[9,27]}
// An accounting estimate only. Never truncate the model response to this size.
const estimatedOutput=3000
function literalLines(s){
 let text='',quoted=false,escaped=false
 const controls={'\n':'\\n','\t':'\\t','\r':'\\r'}
 for(const c of s){
  if(quoted&&escaped){text+=c;escaped=false;continue}
  if(quoted&&c==='\\')escaped=true
  if(c==='"')quoted=!quoted
  text+=quoted&&controls[c]||c
 }
 return text
}
export function parseCompletion(body,report){
 const choice=body?.choices?.[0],content=choice?.message?.content
 if(choice?.finish_reason==='length')throw Error('模型输出达到长度上限，规则未应用。可拆分为几条独立建议，或改用本地示例。')
 if(choice?.finish_reason==='content_filter')throw Error('模型未提供可用内容，原有规则保留。')
 if(typeof content!=='string'||!content.trim())throw Error('模型返回了空内容，未应用。已保留输入，可以重新生成。')
 const raw=content.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'')
 let out
 try{out=JSON.parse(raw)}catch{
  // Repair serialization only. No second request, no fabricated closing
  // parentheses, no inferred rules, and never complete truncated responses.
  const invalid=()=>{throw Error('模型返回的 JSON 不完整或格式有误，未执行其中的代码。请检查输入或重新生成。')}
  if(choice.finish_reason!=='stop')invalid()
  const s=literalLines(raw)
  try{
   out=JSON.parse(s)
   report?.('转义字符串内换行或制表符')
  }catch{
   // A few replies omit just the terminal quote of the last "code" field.
   // Only accept a plain program record, not game actions or nested objects.
   if(!s.endsWith('}'))invalid()
   // A completed code record was followed by a stray apostrophe and brace.
   // Only remove that exact suffix following a closed object. No partial JSON,
   // instructions, multiple values, or extraneous fields are accepted here.
   const suffix=s.endsWith("}'}")
   try{out=JSON.parse(suffix?s.slice(0,-2):s.slice(0,-1)+'"}')}catch{invalid()}
   if(!out||typeof out.code!=='string'||!out.code.includes('=>')||
     Object.keys(out).at(-1)!=='code'||Object.keys(out).some(k=>!['name','why','code'].includes(k))||
     typeof out.why!=='string'||typeof out.name!=='string')invalid()
   report?.(suffix?'移除完整程序对象之后多余的单引号和右括号':'补齐末尾代码字段的引号')
  }
 }
 if(!out||Array.isArray(out)||typeof out!=='object')throw Error('模型没有返回有效的方案对象。')
 if(out.error)throw Error(String(out.error).slice(0,150))
 return out
}
export function quote(model,messages){
 let rate=rates[model]
 if(!Array.isArray(rate))throw Error('没有该模型的本地费率，已停止调用')
 return Math.ceil((rate[0]*(Buffer.byteLength(JSON.stringify(messages))+512)+rate[1]*estimatedOutput)/100)/10000
}
export async function request({config,budget,save,world,plan,trigger,auto=false,label,messages,fetcher=fetch,observeReply,programReader,deliberate=false}){
 if(!config.key)throw Error('未读取到 DeepSeek 配置，可使用本地规则')
 const amount=quote(config.model,messages),left=balance(budget)
 if(auto&&(left.calls>=budget.cap||plan&&(plan.used+amount>plan.limit||plan.sent>=plan.max)))throw Error('自动调用已到计划上限')
 if(amount>(auto?left.auto:left.free)+1e-9)throw Error('可用预算不足 · 预计占用 ¥'+amount.toFixed(4))
 const e={time:Date.now(),amount,auto,label,world,trigger,model:config.model,status:'待核'}
 budget.entries.push(e)
 if(auto&&plan){plan.sent++;plan.used+=amount}
 await save()
 try{
  const res=await fetcher('https://api.deepseek.com/chat/completions',{method:'POST',signal:AbortSignal.timeout(deliberate?600000:240000),
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.key},
   body:JSON.stringify({model:config.model,thinking:{type:deliberate?'enabled':'disabled'},...(!programReader?{response_format:{type:'json_object'}}:{}),messages:messages.map((content,i)=>({role:i?'user':'system',content}))})})
  if(!res.ok)throw Error('DeepSeek 返回 '+res.status+'，请检查模型或余额')
  let body
  try{body=await res.json()}catch{throw Error('DeepSeek 连接中断或响应为空，用量待核。没有自动重试。')}
  const u=body?.usage
  if(Number.isInteger(u?.prompt_tokens)&&Number.isInteger(u?.completion_tokens)){
   e.input=u.prompt_tokens;e.output=u.completion_tokens
   let [i,o]=rates[e.model];e.amount=(i*e.input+o*e.output)/1e6
   e.status='已估算';if(auto&&plan)plan.used+=e.amount-amount
  }
  const choice=body?.choices?.[0]
   if(typeof choice?.finish_reason==='string')e.finishReason=choice.finish_reason.slice(0,32)
   if(observeReply&&typeof choice?.message?.content==='string')observeReply(choice.message.content,e.finishReason)
  try{
    const out=(programReader||parseCompletion)(body,note=>{e.format=note})
   if(label==='复盘')e.proposal=out
   e.result='已返回'
   return out
  }catch(err){e.result=err.message;throw err}
 }catch(err){
  const error=err.name==='TimeoutError'||err.name==='AbortError'?'模型响应超时，输入保留，未自动重试。':
   err.message==='fetch failed'?'连接 DeepSeek 失败，请检查网络。未自动重试。':err.message
  e.result=error
  throw Error(error)
 }finally{await save()}
}
