extends RefCounted

const GOLD=Color("ffdb89")
const MINT=Color("8eeac6")
const DIM=Color("b6cad5")
const SKY=Color("9ad6f8")
const FIRE=Color("ffa98a")
const GOODS={"stock":"粮","wood":"木","stone":"石"}

static func bill(ui,s):
	if not s:return
	var g=ui.g
	var person=ui.actor_name(s.id)
	var role=" · 第 %d 队"%s.mission if s.mission else ""
	g.line("%s的%s%s，送到 %d %s"%[ui.clan(s.g),person,role,s.n,GOODS[s.k]],SKY,15)
	var bar=g.row(g.body,4)
	for i in 3:
		var stamp=[s.load,s["pass"],s.t][i]
		var where=[s.source,s.p,s.depot][i]
		var name=["装货","过路","入仓"][i]
		if ui.has_hour(stamp):
			ui.small(bar,"%d %s"%[stamp,name],func():ui.moment(stamp,where),108,0)
		else:
			ui.small(bar,name+"处",func():ui.visit(where),108,0)

static func tally(ui,c):
	if not c:return
	var g=ui.g
	g.line("修好后两天，主仓经这里收货 %d 趟，另一路 %d 趟。%s。"%[c.actual,c.alternative,c.finding],MINT if c.actual>c.alternative else DIM,15)
	if c.get("change"):
		var x=c.change
		g.line("第 %d 时改了主意 · %s"%[x.t,x.name],GOLD,15)
	if c.get("otherLast"):
		var q=c.otherLast
		ui.small(g.body,"看%s那趟货经过的支路  ›"%ui.actor_name(q.id),func():ui.visit(q.p))

static func project(ui,j):
	if j.get("carriage"):
		var x=j.carriage
		ui.g.line("各地有回执的货物共 %d 件。下面是最近一笔。"%x.units,MINT,15)
		bill(ui,x.last)
	tally(ui,j.get("roadCheck"))

static func vote(ui,e):
	var r=e.get("road")
	if not r:return
	var g=ui.g
	if r.get("held"):
		g.line("这是对照记录。这一次沿用原先的人流次序，学到的新办法仍会留给下次表决。",SKY,15)
	elif r.switched:
		var x=r.reason
		g.line("当初让村民改主意的那条路，主仓收货 %d 趟，另一条路 %d 趟。"%[x.received,x.bypassed],FIRE,15)
		g.line("第 %d 时开始，同级路段%s。"%[x.t,x.name],MINT,15)
		g.line(x.code,SKY,14)
		var bar=g.row(g.body,4)
		ui.small(bar,"原先的位置",func():ui.visit(r["default"]),155,0)
		ui.small(bar,"这次提议",func():ui.visit(r.p),155,2)
	elif r.get("reason"):
		g.line("同级路段%s，本次仍提议原址。"%r.reason.name,DIM,15)
	g.line("主仓近三天收货记录，最多保留 48 趟",DIM,14)
	for x in r.options:
		var caption="%s　%d 趟 · %d 人 · %d 件"%[ui.address(x.p),x.trips,x.people,x.units]
		ui.small(g.body,caption,func():ui.visit(x.p),0,2 if x.p==e.p else 0)
	tally(ui,e.get("roadCheck"))

static func history(ui,old):
	if old.change!="道路" or old.evidence.is_empty():return
	var samples=old.evidence.back().groups
	if samples.is_empty() or not samples[0].get("road"):return
	for q in samples:
		var present=true
		for term in old.evidence:
			if not term.groups.any(func(m):return m.g==q.g):present=false
		if not present:continue
		ui.g.line("%s连续使用，末期 %d 人送到 %d 件。"%[ui.clan(q.g),q.practitioners,q.units],MINT,15)
		bill(ui,q.last)

static func active(ui,x):
	ui.g.line("行人经过 %d 步 · 有货单 %d 趟"%[x.steps,x.trips],DIM,15)
	if x.get("guide"):
		ui.g.line("%s已送过两趟，能给人领路。"%ui.actor_name(x.guide),MINT,14)
	bill(ui,x.get("last"))
