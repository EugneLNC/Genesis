extends RefCounted
const LIGHT=Color("fff5dc")
const MINT=Color("87e2c2")
const GOLD=Color("ffda81")
const DIM=Color("b1c9d2")
const CORAL=Color("ffb099")

static func current(ui):
	var logbook=ui.guide.get("expedition")
	if logbook:
		for code in logbook.rows:
			if logbook.rows[code].world==ui.g.world:return code
	return ""

static func link(ui):
	if current(ui)!="":ui.small(ui.g.body,"‹  返回芦苇的征召",func():ui.show("征召"),0,0)

static func to(ui,key,t):
	var archive=ui.guide.expedition
	ui.gallery.open({"page":"征召","world":archive.rows[key].world,"p":archive.p,"zoom":2.45,"t":t})

static func page(ui):
	var g=ui.g
	var key=current(ui)
	if key=="" or not ui.guide.expedition.terms.has(g.state.t):
		g.note("请选择观察指南里的「芦苇的第二次征召」。")
		g.button(g.body,"返回观察指南",ui.gallery.back)
		return
	var archive=ui.guide.expedition
	var d=archive.rows[key]
	var t=int(g.state.t)
	var q=d.time[str(t)]
	g.line("芦苇的第二次征召",GOLD,21)
	g.line("第 252 时，阿棠领军出发，却因无人批准军粮而折返。十二条分支从第 264 时的同一个村庄出发。",LIGHT,15)
	var choices=[["忘却失利","记住失利"],["原派遣","先侦察","AI 结伴"],["旧法保种粮","新法互助"]]
	for i in range(choices.size()):
		var bar=g.row(g.body,5)
		for j in range(choices[i].size()):
			var next=key.left(i)+str(j)+key.substr(i+1)
			ui.small(bar,choices[i][j],func():to(ui,next,t),0,2 if key==next else 0)
	g.line("切换任一项，留在同一时刻。此后各村仍会自己改主意。",DIM,14)
	for n in range(2):
		var line=g.row(g.body,4)
		for index in range(n*4,n*4+4):
			var at=int(archive.terms[index])
			ui.small(line,str(at)+" 时",func():to(ui,key,at),0,2 if at==t else 0)
	g.line("第 %d 时    芦苇存粮 %d 份    死亡 %d 人"%[t,q.food,q.dead],MINT,17)
	if q.ids:
		g.line(q.unit+"  ·  "+q.stage+"   点名字看位置",GOLD,15)
		var band=g.row(g.body,4)
		for item in q.ids:
			ui.small(band,item[1],func():ui.visit(item[2]),0,1)
	var written=0
	for i in range(d.events.size()-1,-1,-1):
		var e=d.events[i]
		if e.t>t:continue
		g.line("%d 时    %s"%[e.t,e.words],LIGHT if not written else DIM,15)
		written+=1
		if written==3:break
	if not written:g.line("士兵们还记得上次为何无功而返。" if key[0]=="1" else "撤去三名士兵上次失利留下的拒绝条件。",DIM,15)
	g.line("同一批原居民  ·  累计损伤",GOLD,17)
	for i in range(3):
		var other=key[0]+str(i)+key[2]
		var at=archive.rows[other].time[str(t)]
		g.line("%s   余粮 %d    损伤 %d    死亡 %d"%[choices[1][i],at.food,at.hurt,at.dead],MINT if i==int(key[1]) else DIM,15)
	g.note("损伤合计每小时体力下降，包含非战斗损耗。目标苍松与芦苇在同一岸。这轮没有队员过桥。")
	var links=g.row(g.body,6)
	if d.unit:ui.small(links,"派遣法 #%d"%d.unit,func():ui.show("学法",0,"队伍",d.unit),0,0)
	ui.small(links,"仓法 #%d"%d.law,func():ui.show("学法",0,"文明",d.law),0,0)
	g.button(g.body,"‹  返回观察指南",ui.gallery.back)
