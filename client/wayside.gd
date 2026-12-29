extends RefCounted

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const INK=Color("153247")
const PATHS={"share":"路上求助","pass":"各自赶路"}
const MOMENTS=["动身","擦肩前","相遇","三小时后","一天后","两天后"]

static func position(ui):
	var d=ui.guide.get("meals")
	if d:
		var time=str(int(ui.g.state.t))
		for key in PATHS:
			if ui.g.world==d.worlds[key] and d.views[key].has(time):
				return [d,key,d.views[key][time]]
	return []

static func see(ui,k,t):
	var d=ui.guide.meals
	var a=d.views[k][str(int(t))]
	ui.gallery.open({"page":"互助记","p":a.ask.p,"world":d.worlds[k],"t":int(t),"zoom":3.9 if t<18246 else 1.6})

static func show(ui):
	var g=ui.g
	var here=position(ui)
	if not here:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=here[0]
	var k=here[1]
	var a=here[2]
	var t=int(a.t)
	g.line("一份干粮",GOLD,22)
	g.line("第 %d 时    ·    %s遇见%s"%[t,a.ask.name,a.by.name],MINT,16)
	var bar=g.row(g.body,4)
	for key in PATHS:
		ui.small(bar,PATHS[key],func():see(ui,key,t),157,2 if key==k else 0)
	for j in d.ticks.size():
		if j%3==0:bar=g.row(g.body,4)
		var at=int(d.ticks[j])
		ui.small(bar,MOMENTS[j],func():see(ui,k,at),104,2 if t==at else 0)
	var phrase="阿云想去粮仓，肚里已空，身上也没带吃的。另一条路上，阿苔带着一份干粮，正赶去帮人。"
	match t:
		18241:phrase="阿云又饿了一个小时，体力只剩四十九。阿苔还在路的另一头。"
		18242:phrase="阿苔和阿云素不相识。阿云开了口，阿苔把仅有的一份干粮递给她。阿云的体力开始恢复。" if k=="share" else "两个人离得只剩一步。阿云没向路人求助，阿苔的干粮还在身上。阿云继续掉体力。"
		18245:phrase="阿云继续赶路，没动用仓粮。另一个世界里，她也已经吃上饭。差别是多挨了几小时的饿。" if k=="share" else "阿云终于在粮仓吃上了饭。饿过去的这段时间仍留在体力上。"
		18264:phrase="同一天出发的两个阿云都活着。先吃上饭的那个体力更好，肚子却更空。"
		18288:phrase="两天过去，体力高低倒过来了。路上每次相遇、村里每次分粮都可能改变结果。"
	g.note(phrase)
	for key in PATHS:
		var r=d.views[key][str(t)]
		g.line(PATHS[key]+"    ·    阿云体力 %d    饱食 %d"%[r.ask.hp,r.ask.food],MINT if key==k else LIGHT,16)
		ui.bar_chart(r.ask.hp,100,"77dbb7" if key=="share" else "efbd76")
		g.line("阿苔    体力 %d    饱食 %d    随身粮 %d"%[r.by.hp,r.by.food,r.by.bag],DIM,15)
	bar=g.row(g.body,4)
	ui.small(bar,"找到阿云",func():ui.visit(a.ask.p),157,0)
	ui.small(bar,"找到阿苔",func():ui.visit(a.by.p),157,0)
	if a.given+a.refused>0:
		ui.small(g.body,"村里分了 %d 份干粮，婉拒 %d 次  ›"%[a.given,a.refused],func():ui.show("营造",0,"互助"),0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.line("种子 756，从同一时刻起，整座村子只改变一条规则，路上能否向身边的人开口求粮。这里保留了六个时刻。",DIM,14)
	g.queue_redraw()

static func draw(ui):
	var v=position(ui)
	if not v:return
	var g=ui.g
	var a=v[2]
	var direction=1 if int(a.by.p)%256>=int(a.ask.p)%256 else -1
	for who in ["ask","by"]:
		var c=a[who]
		var pt=g.screen(int(c.p))
		if not g.get_viewport_rect().has_point(pt):continue
		var color=MINT if who=="ask" else GOLD
		var label=pt+Vector2(90*direction,-60) if who=="by" else pt+Vector2(-90*direction,60)
		g.draw_arc(pt,6*g.zoom,0,TAU,32,INK,4)
		g.draw_arc(pt,6*g.zoom,0,TAU,32,color,2)
		g.draw_line(pt+(label-pt).normalized()*6*g.zoom,label,color,2)
		ui.trial.pin(label,c.name,color)
