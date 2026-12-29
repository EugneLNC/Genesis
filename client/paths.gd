extends RefCounted

const KEYS=["keep","again","hold"]
const LABELS=["留着新法","重新学","沿用旧法"]
const COLORS=[Color("79efd0"),Color("ffce7e"),Color("ffa89b")]
const INK=Color("132635")

static func current(ui):
	var d=ui.guide.get("paths")
	if not d:return []
	for i in 3:
		var k=KEYS[i]
		var t=int(ui.g.state.t)
		if ui.g.world==d.worlds[k] and d.views[k].has(str(t)):return [d,i,t]
	return []

static func see(ui,i,t):
	var d=ui.guide.paths
	var k=KEYS[i]
	var view=d.views[k][str(int(t))]
	ui.gallery.open({"page":"山脚","t":int(t),"world":d.worlds[k],"p":view.p,"zoom":3.6})

static func link(ui):
	if current(ui):ui.small(ui.g.body,"‹  回到山脚",func():ui.show("山脚"),0,0)

static func story(ui):
	var g=ui.g
	var c=current(ui)
	if not c:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=c[0]
	var i=c[1]
	var t=c[2]
	var view=d.views[KEYS[i]][str(t)]
	g.line("山脚的豆子",ui.GOLD,22)
	g.line("阿竹  ·  第 %d 时    %s"%[t,view.act],COLORS[i],17)
	var r=g.row(g.body,4)
	for j in 3:ui.small(r,LABELS[j],func():see(ui,j,t),104,2 if j==i else 0)
	for k in d.frames.size():
		if k%3==0:r=g.row(g.body,4)
		var at=int(d.frames[k])
		ui.small(r,"%d 时"%at,func():see(ui,i,at),104,2 if t==at else 0)
	var text="山那头有豆子。阿竹刚往粮仓走了几步，又回到原处。他决定下回先试着沿原路多走几步。"
	if t>=693:text="沿用旧法的阿竹终于领到粮。三个人都活着，第一顿饭最多差了八小时。"
	elif t>=688:text="重新学的阿竹也找到了豆子。只回退一次程序，他晚了三个小时。"
	elif t>=685:text="留着新法的阿竹先吃到豆子。他本想去粮仓，绕过山脚后又看见了新的食物。"
	elif t>=680:text="一个已绕到山的另一头。坚持旧法的还在山脚，时而想回仓，时而又想去摘豆。"
	elif t>=671:text="第一次分开了。留住新办法的继续往东，另两个向西。重新摸索的阿竹又走了一次回头路，当场学会了新办法。"
	g.note(text)
	for j in 3:
		var f=d.views[KEYS[j]][str(t)]
		var meal=int(d.ate[KEYS[j]])
		var line="还没吃到" if meal>t else "%d 时吃到了"%meal
		g.line("%s    饱食 %d    %s"%[LABELS[j],f.food,line],COLORS[j],16)
		ui.bar_chart(f.food,100,COLORS[j].to_html(false))
	r=g.row(g.body,5)
	ui.small(r,"找阿竹",func():ui.visit(view.p),102,0)
	ui.small(r,"隔山的豆子",func():ui.visit(d.proof.base),104,0)
	ui.small(r,"原来的仓",func():ui.visit(d.proof.old),102,0)
	if view.v:
		ui.small(g.body,"看阿竹怎样改写自己  ›",func():ui.show("学法",d.id,"个人",view.v),0,2)
	g.line("同一份两岸记录，种子 754。第 664 时起接入辨路，第 668 时同时洞察。中间一路只换回一次旧版，最后一路停用他这辈子的辨路学习。亲历和其他能力都保留。",ui.DIM,14)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func mark(ui):
	var c=current(ui)
	if not c:return
	var g=ui.g
	var d=c[0]
	for i in [2,1,0]:
		var rows=d.views[KEYS[i]]
		var path=PackedVector2Array()
		for t in range(668,c[2]+1):
			var point=g.screen(int(rows[str(t)].p))
			if path.is_empty() or path[-1]!=point:path.append(point)
		if path.size()>1:
			g.draw_polyline(path,INK,6,true)
			g.draw_polyline(path,COLORS[i],3,true)
		g.draw_arc(path[-1],g.zoom*6+4*i,0,TAU,32,COLORS[i],3)
	var pos=g.screen(int(d.views[KEYS[c[1]]][str(c[2])].p))
	ui.trial.pin(pos+Vector2(0,-64),"阿竹",COLORS[c[1]])
	var bean=g.screen(int(d.proof.base))
	if c[2]<=680:ui.trial.pin(bean+Vector2(0,50),"隔山的豆子",ui.GOLD)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("山脚的豆子"))
	test.expect(g.page=="山脚" and g.state.t==668,"at the same junction")
	test.press("看阿竹怎样")
	await test.until(func():return g.page=="学法" and test.find_button(g.body,"48 时")!=null,"active wayfinder")
	test.press("48 时")
	await test.until(func():return g.page=="同场" and ui.parallel.data.has("today"),"parallel study",28)
	test.expect(ui.parallel.data.first==671 and ui.parallel.data.today.firstMeal==685 and ui.parallel.data.baseline.firstMeal==688,"forecasts match recorded bifurcation")
	test.press("末尾")
	test.expect(ui.parallel.tick==48 and int(g.state.t)==668,"the parent hour stays put")
	test.press("‹  返回学法")
	await test.until(func():return g.page=="学法" and test.find_button(g.body,"‹  回到山脚")!=null,"back to route")
	test.press("‹  回到山脚")
	test.press("685 时")
	await test.until(func():return g.page=="山脚" and g.state.t==685,"first food")
	test.press("沿用旧法")
	await test.until(func():return g.page=="山脚" and g.world==ui.guide.paths.worlds.hold and g.state.t==685,"old program")
	test.press("693 时")
	await test.until(func():return g.page=="山脚" and g.state.t==693,"last one found food")
