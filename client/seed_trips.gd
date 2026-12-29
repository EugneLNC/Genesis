extends RefCounted

const GOLD=Color("ffdc92")
const MINT=Color("93e2ce")
const LIGHT=Color("fff3dc")
const DIM=Color("b2c6cd")
const CORAL=Color("ffac92")

# Read only the selected resident's journal, subject to the existing reveal check.
static func personal(ui,d):
	var s=d.get("seedTrips")
	var trails=d.get("footmarks")
	if not s and not trails:return
	var g=ui.g
	if ui.guide.has("seeds"):ui.Seeds.link(ui)
	if trails:travel_notes(ui,trails)
	if not s:return
	g.line("种粮和饲料的去处",GOLD,19)
	g.line("领出 %d 份    ·    用上 %d 份    ·    退回 %d 份"%[s.issued,s.used,s.returned],MINT,16)
	if s.get("active"):
		var r=s.active
		var line="仓中领出 1 份" if r.has("picked") else "还没领粮"
		g.line("%s · %s    %s"%[r.phase,line,r.action],GOLD,15)
		var bar=g.row(g.body,5)
		ui.small(bar,"看粮仓",func():ui.visit(r.source),108,0)
		ui.small(bar,"看目的地",func():ui.visit(r.target),108,0)
	if s.spent or s.other or s.lost:
		g.note("自救用去 %d 份，另用 %d 份，因离世中断 %d 份。"%[s.spent,s.other,s.lost])
	if s.detours or s.checks:
		g.line("改送 %d 次，确实用上 %d 次。"%[s.detours,s.rescued],DIM,15)
		if s.checks:
			g.line("再看 %d 次，省下 %d 趟。仍缺 %d 次，没能核实 %d 次。"%[s.checks,s.saved,s.late,s.unclear],DIM,15)
	if s.get("confirmed"):
		g.line("退回时又看见备用地已经补足，共 %d 次。"%s.confirmed,MINT,15)
	if s.get("insight"):
		var i=s.insight
		g.line("旁人的脚步影响了 %d 次选择"%s.informed,GOLD,16)
		g.note("第 %d 时，%s，我决定%s。如果当时%s，按第 %d 版的想法，我会%s。"%[i.t,i.saw,i.choice,i.otherwise,i.v,i.alternative])
		if i.get("end"):g.line("第 %d 时%s · %s。"%[i.end,i.outcome,i.why],MINT,15)
		ui.step_button(i.t,i.at,"看这一次选择")
	if s.get("outcomes"):
		for q in s.outcomes.slice(-2):
			var at="%d 时领粮"%q.picked if q.get("picked") else "%d 时起意"%q.t
			g.line("%s  →  %d 时%s"%[at,q.end,q.outcome],LIGHT,15)
			g.line("%s。走了 %d 格，排队 %d 小时。"%[q.why,q.steps,q.wait],DIM,15)
			if q.get("earned"):
				g.line("等候这小时，%s实得 %d 份。"%[q.earned.task,q.earned.n],MINT,15)
			if q.get("interrupted"):
				g.line("另有 %d 小时在做别的事，最近一次是%s。"%[q.interrupted,q.get("duty","临时差事")],DIM,15)
	if s.get("judge"):criteria(ui,s.judge)
	if not s.version:return
	if not s.get("changes"):return
	if s.version>s.changes.size():
		g.line("共改过 %d 次，这里保留最近 %d 版。"%[s.version,s.changes.size()],DIM,15)
	var versions=g.row(g.body,4)
	var header=g.line("",GOLD,16)
	var reason=g.note("")
	var evidence=g.line("",MINT,15)
	var controls=g.row(g.body)
	var state={"v":s.changes[-1]}
	ui.small(controls,"找当时的位置",func():ui.visit(state.v.at),156,0)
	var go=ui.small(controls,"",func():ui.moment(state.v.cause,state.v.at),156,0)
	var tip=g.line("",LIGHT,16)
	var before=g.entry("",96,func(_t):pass)
	before.editable=false
	before.visible=false
	var after=g.entry("",96,func(_t):pass)
	after.editable=false
	var button=ui.small(g.body,"对照上一次改写",func():pass,0,0)
	var draw=func(v):
		state.v=v
		header.text="调粮第 %d 版   ·   第 %d 时"%[v.v,v.t]
		reason.text=v.why+"。以后"+v.when+"，"+v.from+"改成"+v.to+"。"
		evidence.visible=v.has("evidence")
		if v.get("evidence"):
			var e=v.evidence
			evidence.text="新线索 · 第 %d 时%s，第 %d 时%s。"%[e.priorAt,e.before,v.cause,e.after]
		go.text="回看第 %d 时"%v.cause
		go.visible=ui.has_hour(v.cause)
		tip.text=("上方为旧法，下方为所选版本。\n" if before.visible else "")+"按 %d 条亲历回看，少错 %d 次。"%[v.checked,v.fixed]
		before.text=v.prior
		after.text=v.code
		button.text="收起旧办法" if before.visible else "对照上一次改写"
	for v in s.changes:
		ui.small(versions,"第 %d 版"%v.v,func():draw.call(v),78,0)
	button.pressed.connect(func():
		before.visible=not before.visible
		draw.call(state.v)
	)
	draw.call(state.v)

static func criteria(ui,j):
	if not j.get("weak") and not j.get("additional") and not j.get("sacrificed"):return
	var g=ui.g
	g.line("这趟空跑能说明什么",GOLD,17)
	if j.weak:
		g.line("看到 %d 次很快有人补上。暂不采信 %d 次，再遇到后采信 %d 次。"%[j.weak,j.denied,j.released],DIM,15)
	if j.sacrificed or j.additional:
		g.line("等后仍缺，没能两头兼顾 %d 次。顺手收获后又按原计划送到 %d 次。"%[j.sacrificed,j.additional],DIM,15)
	if not j.get("changes"):return
	var c=j.changes[-1]
	g.line("第 %d 时 · %s · 判断标准第 %d 版"%[c.t,c.task,c.v],MINT,16)
	g.note("最近几趟，我送到 %d 次，自己吃掉 %d 次，因别的差事中断且没送到 %d 次。%s。"%[c.used,c.meals,c.busy,c.reason])
	if c.has("would") and c.would!=c.accept:
		g.line("同一条见闻，按上次的标准会%s，这次我%s。"%["采信" if c.would else "先放一放","采信" if c.accept else "先放一放"],LIGHT,15)
	else:
		g.line("这次的经验%s。真正等过的结果，我照样记下来。"%("可以采信" if c.accept else "先放一放"),LIGHT,15)
	if j.get("lastRelease") and j.lastRelease.get("priorAt"):
		var x=j.lastRelease
		var use="写入调粮第 %d 版。"%x.installed if x.get("installed") else "这次仍沿用原来的办法。"
		g.line("第 %d 时的%s经历，在第 %d 时又遇到一次。%s"%[x.priorAt,x.task,x.t,use],MINT,15)
	ui.step_button(c.t,c.at,"去看这趟退料")
	if j.get("exercise"):practice(ui,j.exercise)
	var detail=g.line("上次与现在怎样判断",DIM,15)
	var old=g.entry(c.prior,93,func(_t):pass)
	var current=g.entry(c.code,93,func(_t):pass)
	old.editable=false
	current.editable=false
	detail.visible=false
	old.visible=false
	current.visible=false
	var button=ui.small(g.body,"查看取信条件的改动",func():pass,0,0)
	button.pressed.connect(func():
		detail.visible=not detail.visible
		old.visible=detail.visible
		current.visible=detail.visible
		button.text="收起取信条件" if detail.visible else "查看取信条件的改动"
	)

# The simulation supplies all eight answers from this resident's two
# programs. Toggling a condition changes only the text in this panel.
static func practice(ui,quiz):
	var g=ui.g
	var idx={"n":int(quiz.actual)}
	var choices=[["只有这趟","另有印证"],["吃得饱","自己饿"],["没被打断","有事打断"]]
	g.line("换种处境看看",GOLD,16)
	g.line("点一下切换条件。只比较两版想法，不会影响本人。",DIM,15)
	var r=g.row(g.body,5)
	var buttons=[]
	var result=g.line("",MINT,16)
	var back=ui.small(g.body,"恢复当时的条件",func():pass,0,0)
	var refresh=func():
		var mode=int(idx.n)
		for j in buttons.size():buttons[j].text=choices[j][(mode>>j)&1]
		var pair=int(quiz.answers[mode])
		var was="采信" if pair&1 else "存疑"
		var now="采信" if pair&2 else "存疑"
		var real=mode==int(quiz.actual)
		back.visible=not real
		result.text="%s    旧法%s  →  新法%s"%["当时" if real else "假设",was,now]
	for k in 3:
		var b=ui.small(r,"",func():pass,97,0)
		buttons.append(b)
		b.pressed.connect(func():
			idx.n=int(idx.n)^(1<<k)
			refresh.call()
		)
	back.pressed.connect(func():
		idx.n=int(quiz.actual)
		refresh.call()
	)
	refresh.call()

# Exposed only by the ordinary personal knowledge check. Map pins refer to
# remembered positions, never the stock or a relative's present location.
static func travel_notes(ui,s):
	var g=ui.g
	var names={"depot":"见过粮食的仓","receipt":"自己领过饭的旧仓","relative":"家人说起的仓","fields":"有过收成的田圈","village":"家人曾送饭的地方"}
	g.line("断粮时的归路",GOLD,18)
	g.line("折返 %d 次  ·  到原仓领到 %d 次  ·  附近吃上 %d 次"%[s.tried,s.claimed,s.nearby],MINT,15)
	if s.get("helped"):g.note("还有 %d 趟，有人把饭送到我手里。"%s.helped)
	if s.get("missed"):g.note("其中 %d 趟没找到补给。路标只说明过去有过食物。"%s.missed)
	if s.trip:
		var trip=s.trip
		g.line("正在找%s。%s"%[names[trip.k],"这回提早出发了。" if trip.early else ""],LIGHT,15)
		if trip.get("estimated"):g.note("按最近的脚程，出发时估计要走 %d 小时。"%trip.estimated)
		ui.small(g.body,"看记得的地方",func():ui.visit(trip.p),0,0)
	if s.get("rows"):
		var z=s.rows[-1]
		var known="亲眼见过粮食" if not z.by else "家人 #%d 亲自领过粮"%z.by
		if z.k=="receipt":known="自己领过饭"
		elif z.k=="village":known="家人送过饭"
		g.note("第 %d 时，想起第 %d 时%s的地方。走了 %d 步，第 %d 时%s。"%[z.t,z.seen,known,z.steps,z.end,z.result])
		if z.get("estimated"):
			g.line("估计走到原地要 %d 小时，实际到这次有结果用了 %d 小时。"%[z.estimated,z.hours],DIM,15)
		if z.get("sources"):
			var sources=PackedStringArray()
			for x in z.sources:
				sources.append(("#%d "%x.by if x.get("by") else "")+x.kind)
			g.line("当时的补给  ·  "+"、".join(sources),MINT,15)
			if z.sources.size()>1:g.line("同一时有几份补给，这一趟不拿来判断哪条路可靠。",DIM,15)
			elif z.get("help"):g.line("这顿饭有人帮忙，不能据此认定粮仓还有粮。",DIM,15)
		elif z.get("help"):
			var who="，是 #%d 帮的忙"%z.help.by if z.help.get("by") else ""
			g.line("这一顿靠%s%s。"%[z.help.kind,who],MINT,15)
		ui.step_button(z.t,z.from,"看当时从哪儿出发")
	if s.get("looks"):
		var clue=s.looks[-1]
		g.line("离线对照  ·  旧票还能不能用",GOLD,16)
		g.note("第 %d 时，我在%s。第 %d 时去过的仓，第 %d 时又见它空了。估计还能撑 %d 小时，回去约要 %d 小时。"%[clue.t,clue.ground,clue.seen,clue.empty,clue.budget,clue.hours])
		var choice="先按原来的路多找一步。" if clue.scout else "来不及了，直接往回走。"
		g.note("还余 %d 小时。附近多走一格再回来，大约要 %d 小时。%s"%[clue.left,clue.round,choice])
		if clue.get("next"):g.line("第 %d 时，原定行动为%s。"%[clue.nextAt,clue.next],DIM,15)
		if clue.get("result"):g.line("第 %d 时，%s。"%[clue.end,clue.result],MINT,15)
		ui.step_button(clue.t,clue.at,"看这一步")
	if s.get("deferred") and s.get("waits"):
		var q=s.waits[-1]
		var instead="这次先换了一个地方找。" if q.get("other") else "这次先留在附近找。"
		g.note("过去的扑空让我改变了 %d 次选择。第 %d 时还剩 %d 饱腹，按第 %d 版判断，我没去%s。%s"%[s.deferred,q.t,q.food,q.v,names[q.k],instead])
		ui.step_button(q.t,q.at,"看这次改变主意")
	if not s.get("changes"):return
	g.line("返程判断第 %d 版  ·  已提早出发 %d 次"%[s.version,s.early],GOLD,16)
	var versions=g.row(g.body,4)
	var event=g.line("",MINT,16)
	var note=g.note("")
	var old=g.entry("",72,func(_v):pass)
	var code=g.entry("",84,func(_v):pass)
	var describe=func(c):
		var when=c.get("when","遇到相似的情形")
		when=when.replace("不属于还在远处","地点不远").replace("不属于消息过了一天","消息还不到一天")
		var next="打算早点往回走" if c.early else "先在附近找，来不及了就赶紧回去"
		event.text="第 %d 时  ·  %s  ·  最低饱腹 %d"%[c.t,c.cause,c.get("lowest",c.get("low",0))]
		note.text="以后遇到这种情况（%s），我%s。"%[when,next]
		old.text=c.prior
		code.text=c.code
	if s.changes.size()>1:
		for c in s.changes:ui.small(versions,"第 %d 版"%c.v,func():describe.call(c),74,0)
	else:
		versions.visible=false
	describe.call(s.changes[-1])
	old.editable=false
	code.editable=false
	old.visible=false
	code.visible=false
	var keys=g.note("上面是旧办法，下面是新办法。urgent 表示已经很饿，last 表示再不走可能赶不上。")
	keys.visible=false
	var toggle=ui.small(g.body,"前后两版怎样决定返程",func():pass,0,0)
	toggle.pressed.connect(func():
		code.visible=not code.visible
		old.visible=code.visible
		keys.visible=code.visible
		toggle.text="收起返程判断" if code.visible else "前后两版怎样决定返程"
	)
