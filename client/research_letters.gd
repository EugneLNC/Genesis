extends RefCounted

const LEAF=Color("91e3c6")
const PAPER=Color("fff5dc")
const SKY=Color("a3dafe")
const DIM=Color("b0c9d1")
const GOLD=Color("ffda81")
const RED=Color("ffa785")

static func overview(g,a):
	var box=a.get("letters",[])
	if box:
		var used=box.filter(func(c):return c.get("starts",0)>0)
		var line="收到 %d 封回信，%d 份手稿有人试过    ›"%[box.size(),used.size()]
		var button=g.rivers.small(g.body,line,func():g.lessons.switch(g,"mail"),0,0)
		button.tooltip_text="按回信计，保留最近十封"
	elif g.status.get("studying") and g.status.automation.get("last",{}) and g.status.automation.last.get("name")=="群体共研":
		g.rivers.small(g.body,"大家正等回信，日子照常过   ›",func():g.lessons.switch(g,"mail"),0,0)

static func card_for_trails(g,trails):
	g.rivers.small(g.body,"看 %d 段真实选择和旧法对照   ›"%trails.size(),func():g.dawn.proofs(g,trails),0,2)

static func open(g,a):
	var r=g.rivers
	var box=a.get("letters",[])
	var auto_state=g.status.automation
	g.line("一封信，能改变谁的做法？",GOLD,19)
	if a.get("trails"):
		card_for_trails(g,a.trails)
	if not box:
		g.note("住得近的人碰面时，会挑愿意说的事一起琢磨。他们可以自己写出新办法，也可以请 AI 一起改。拿到回信，试不试仍由居民决定。")
		if g.dawn.active():
			g.line("这是离线观察。可翻看别的河谷里真实寄回的手稿。",LEAF)
			g.button(g.body,"看两个人怎样改写学法   ›",func():g.dawn.research(g),0,2)
		elif g.past:g.line("当时还没有收到回信。",DIM)
		elif not auto_state.ready:
			g.line("本地学习一直可用。外部 AI 当前没有参与。",LEAF,16)
		else:g.line("现在还没有收到回信。",SKY)
	if not g.past and not g.dawn.active():
		g.line("外部 AI    ·    "+auto_state.reason,SKY,15)
		var nav=g.row(g.body,6)
		r.small(nav,"查看共研与花费",func():r.show("学法",0,"AI"),155,0)
		r.small(nav,"额度设置",func():g.open_panel("设置"),130,0)
	if not box:
		if a.get("meeting"):
			g.line("上一次见面",GOLD,17)
			preload("res://agency.gd").report(r,a.meeting)
		g.lessons.footer(g)
		return
	g.line("信只交给当时在场且仍在世的人。下方保留最近十封。",DIM,15)
	for b in box:
		var when=g.book.stamp(b.t)
		var duration=b.t-b.sent
		g.line(when+"    ·    等了 %d 小时"%duration if duration>0 else when,GOLD,17)
		if not b.get("id"):
			g.line(b.result,RED,16)
		else:
			g.line("第 %d 稿    %s"%[b.id,b.title],PAPER,18)
			if b.get("fresh"):
				g.line("这次连学习办法也改了。" if b.learn else "这次修改了做判断的办法。" if b.judge else "这次补进了新经验。",LEAF,16)
			else:g.line("这份提议在河谷里已有记录。",DIM,16)
			g.line("%d 人参与讨论，回信送到 %d 人手中。"%[b.group,b.get("offers",0)],DIM,16)
			if b.get("archived"):g.line("手稿已失传，结果不全。",DIM,15)
			else:
				for m in a.get("evidence",{}).get("drafts",[]):
					if m.id==b.id:preload("res://dawn_studies.gd").parent_result(g,m)
				g.line("试用 %d 次，退回 %d 次。"%[b.starts,b.drops] if b.starts else "还没人试过。",PAPER,16)
				if b.get("results"):
					var p=b.results
					g.line("用它做了 %d 批。按个人经验试算，完好率 %.1f%%。实作 %.1f%%。"%[p.n,float(p.alone)/p.n,float(p.kept)/p.n],LEAF if p.kept>p.alone else RED if p.kept<p.alone else DIM,16)
				if b.comparisons:
					g.line("日常与劳作共对照 %d 次，%d 次换了选择。"%[b.comparisons,b.distinct],DIM,15)
		var nav=g.row(g.body,5)
		r.small(nav,"回到碰面时",func():r.moment(b.meeting,b.p),137,0)
		if b.get("id") and not b.get("archived"):r.small(nav,"看原稿  ›",func():r.show("学法",0,"群体",b.id),131,0)
		if b.get("fresh") and b.get("offers",0)>0 and g.state.get("river",{}).get("play")=="sandbox" and g.rivers.has_hour(int(b.t)):
			r.small(g.body,"试试没收到第 %d 稿会怎样    ›"%b.id,func():g.ink.open(g,b.id,b.t),0,1)
		if b.get("model") and b.model.get("cost")!=null:g.line("这封信约 ¥%.4f"%b.model.cost,DIM,14)
	g.lessons.footer(g)
