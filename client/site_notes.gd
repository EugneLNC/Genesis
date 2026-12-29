extends RefCounted

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffb099")

static func current(ui):
	var s=ui.guide.get("siting")
	if s:
		for k in s.runs:
			if s.runs[k].world==ui.g.world:return k
	return ""

static func link(ui):
	if current(ui)!="":ui.small(ui.g.body,"‹  返回阿芽与阿月的选址",func():ui.show("选址实录"),0,0)

static func move(ui,key,t):
	var s=ui.guide.siting
	ui.gallery.open({"page":"选址实录","world":s.runs[key].world,"p":s.p,"zoom":3.5,"t":t})

static func page(ui):
	var g=ui.g
	var d=ui.guide.siting
	var key=current(ui)
	var t=int(g.state.t)
	if key=="" or not d.runs[key].checks.has(str(t)):
		g.button(g.body,"回到选址那天",func():move(ui,"model",312))
		return
	var active=d.runs[key]
	var bar=g.row(g.body,5)
	ui.small(bar,"旧法  ·  #24",func():move(ui,"prior",t),0,2 if key=="prior" else 0)
	ui.small(bar,"AI 试行  ·  #26",func():move(ui,"model",t),0,2 if key=="model" else 0)
	for i in range(2):
		var row=g.row(g.body,4)
		for j in range(3):
			var step=int(d.instants[i*3+j])
			ui.small(row,str(step)+" 时",func():move(ui,key,step),0,2 if step==t else 0)
	g.line("芦苇村    ·    第 %d 时"%t,GOLD,20)
	if t==278:
		g.line("浅滩上的渡船停工了。原本能铺路、迁居或造船，村民选择了造船，却迟迟没凑齐人和料。")
		g.line("村民随后决定先做近处的活。议事者把过往三次动议交给 AI 复盘，村里的生活仍在继续。",MINT,16)
	elif t==284:
		g.line("AI 提议，急需的活排在前面，同一处刚失败过的先放一放。",LIGHT)
		g.line("试行分支    %d 人赞成    %d 人反对"%d.ballot,MINT)
		g.line("另一条分支从表决前继续，保留村民自己摸索的办法。两边都还要为下一项工程单独投票。",DIM,16)
		g.line("真实模型用时 %.1f 秒    估计 ¥%.6f    回看免费"%[d.elapsed/1000.0,d.price],DIM,14)
	elif t==312:
		g.line("阿芽看中了密林，阿月想把脚下的土路铺平。两人看到的地点相同，议事的次序变了。",LIGHT,16)
		for i in range(2):
			var a=d.runs.prior.choice[i]
			var b=d.runs.model.choice[i]
			var x=active.choice[i]
			ui.small(g.body,("%s · %s%s    ›"%[x.person,x.land,x.kind]),func():ui.visit(x.p),0,2 if x.win else 0)
			g.line("旧法 %s 级     新法 %s 级    %s"%[String.num(a.score,2),String.num(b.score,2),"本次首选" if x.win else "暂缓"],MINT if x.win else DIM,15)
		g.line("这次的首选得到 %d 票赞成，%d 票反对。"%active.votes,LIGHT,16)
		g.button(g.body,"选址依据与当时的材料",func():ui.show("营造",0,"选址"))
	else:
		var a=d.runs.prior.checks[str(t)].flow
		var b=d.runs.model.checks[str(t)].flow
		g.line("从第 284 时算起，过去了 %d 小时。"%a.h,DIM,15)
		for row in [["旧法",a],["试行",b]]:
			var f=row[1]
			g.line("%s    落成 %d    停工 %d    耗木 %d"%( [row[0],f.closed,f.failed,f.usedWood] ),GOLD,17)
			g.line("通行 %d 次，带物资或有任务 %d 次。\n出发时的 10 人，仍在世 %d 人。仓粮 %d 份。"%[f.use,f.freight,f.alive,f.wheat],LIGHT,16)
			ui.bar_chart(f.freight,maxi(1,maxi(a.freight,b.freight)),"83dbc2" if row[0]=="试行" else "ddb468")
		if t>=572:
			g.line("试行分支的阿棠在第 458 时死于饥饿。通行更频繁，居民的生存却未必更好。",CORAL,16)
		g.line("统计新工程启用后的通行。分支越走越远，后来发生的差异不能全归因于选址。",DIM,14)
	if t>=572 and ui.guide.has("rescue"):
		g.button(g.body,"另一条路  ·  阿棠有机会活下来吗？",func():ui.Rescue.move(ui,"model",427),0,2)
	var links=g.row(g.body,5)
	if t>=284:
		var use=active.checks[str(t)].v
		ui.small(links,"看办法 #%d"%use,func():ui.show("学法",0,"文明",use),0,0)
	if t>=312:ui.small(links,"定位施工处",func():ui.visit(active.p),0,1)
	g.button(g.body,"‹  返回观察指南",ui.gallery.back)

static func draw(ui):
	var g=ui.g
	var k=current(ui)
	if k=="" or g.state.t!=312:return
	var run=ui.guide.siting.runs[k]
	for x in run.choice:
		var at=g.screen(int(x.p)).round()
		var side=-1 if x.kind=="迁居" else 1
		var tone=MINT if x.win else LIGHT
		var size=clampf(7*g.zoom,12,38)
		var edge=Vector2(side*size,0)
		var anchor=at+edge+Vector2(side*30,0)
		var title=x.person+"  ·  "+x.land+x.kind+("  ✓" if x.win else "")
		var wide=g.ui_font.get_string_size(title,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x
		var box=Rect2(at-Vector2.ONE*size,Vector2.ONE*size*2)
		g.draw_rect(box,Color("162f41"),false,5)
		g.draw_rect(box,tone,false,2.5)
		g.draw_line(at+edge,anchor,Color("162f41"),5)
		g.draw_line(at+edge,anchor,tone,2)
		ui.trial.pin(anchor+Vector2(side*(wide*.5+10),0),title,tone)
