extends RefCounted
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ff9f87")

static func survey(ui,d):
	if not d.get("deposit"):return
	var s=d.deposit
	var g=ui.g
	if s.ore>0:
		g.line("含铜的岩石    ·    余 %d 块"%s.ore,GOLD,18)
		if not s.present:g.line("地表石料已采，暂时看不见新露头。",DIM,15)
		g.line("居民须亲自采石才能取得矿料。每次试炉还要付出木料。",LIGHT,15)
	elif s.mined:g.line("这里的铜采尽了，石料仍可能重新露出。",CORAL,16)
	elif s.present:g.line("普通石料，未发现铜矿。",DIM,16)
	if s.mined:g.line("从这格已采 %d 块矿石。"%s.mined,MINT,15)

static func personal(ui,d):
	if not d.get("smith"):return
	var s=d.smith
	var g=ui.g
	g.line("炼铜与制器",GOLD,18)
	g.line("矿石 %d    试成 %d 炉    失败 %d 炉"%[s.ore,s.made,s.lost],LIGHT,16)
	g.line("实际多带回 %d 份材料    铜箍还能用 %d 次"%[s.uses,s.charges],MINT,16)
	if s.get("recent"):
		var m=s.recent
		ui.step_button(m.t,m.p,"采矿  ·  "+m.land)
	for m in s.lessons.slice(-2):
		g.line("第 %d 时，看%s用%s。"%[m.t,ui.actor_name(m.id),m.stove],DIM,15)
	for x in s.attempts.slice(-3):
		g.line("%d 时    %s  ·  %s    用了 %d 木"%[x.t,x.land,x.stove,x.cost],LIGHT,15)
		if x.get("teacher"):g.line("跟%s学了%s。没有这次观摩，本来会选%s。"%[ui.actor_name(x.teacher),x.stove,x.get("unaided","别的做法")],MINT,15)
		g.line("做成一只铜箍" if x.ok else "烧出了黑渣，矿料和柴火都消耗了",MINT if x.ok else CORAL,15)
	if s.v:ui.small(g.body,"查看炉法  ·  #%d  ›"%s.v,func():ui.show("学法",ui.actor,"个人",s.v))
	ui.small(g.body,"全谷的炉火  ›",func():ui.show("学法",0,"山铜"),0,0)

static func journal(ui,d):
	var g=ui.g
	var s=d.copper
	g.line("山铜的去向",GOLD,20)
	g.line("%d 处采过矿   ·   找到 %d 块矿石"%[s.sites,s.found],MINT,17)
	g.line("开炉 %d 次    耗木 %d 份    炼成 %d 次"%[s.trials,s.timber,s.made],LIGHT,16)
	ui.bar_chart(s.made,s.trials,"d28a50")
	g.line("工具加固后实际多带回 %d 份木石。"%s.uses,LIGHT,16)
	g.line("近处有 %d 次观摩。示范改变了选炉并成功复现 %d 次。"%[s.observed,s.learned],DIM,15)
	g.note("石料里偶有山铜。干燥的高坡上容易起火，潮湿的洼地要花更多柴。工匠会记住哪一炉只烧出了黑渣。")
	if ui.competitive():g.line("需要多个聚落持续使用、有人能教、分工与往来同时改变，才可能迎来铜作时代。",MINT,15)
	var r=g.row(g.body,4)
	ui.small(r,"看附近物产",func():
		ui.atlas_view.mode="物产"
		g.zoom=maxf(g.zoom,2.1)
		ui.show("地块"),155,1)
	if ui.guide.get("copper"):ui.small(r,"重看阿初的炉火",func():move(ui,"learn",471),159,0)
	for e in s.events:
		g.line("第 %d 时    %s  ·  %s"%[e.t,e.name,e.kind],GOLD,17)
		if e.kind=="发现":
			g.line("在%s找到矿石，采后还剩 %d 块。"%[e.land,e.left],LIGHT,15)
		elif e.kind=="增产":
			g.line("用第 %d 时炼成的铜箍，多取一份%s。"%[e.from,"石料" if e.material=="stone" else "木料"],MINT,15)
		else:
			g.line("%s  ·  %s    付出 %d 份木料和 1 块矿石"%[e.land,e.stove,e.cost],LIGHT,15)
			if e.get("teacher"):g.line("看过%s的示范后，换了做法。"%ui.actor_name(e.teacher),MINT,15)
		var loc=g.row(g.body,4)
		ui.small(loc,"看人",func():ui.show("学法",e.id,"个人"),74,0)
		ui.small(loc,"地点",func():ui.visit(e.p),74,0)
		ui.small(loc,"回到 %d 时"%e.t,func():ui.moment(e.t,e.p),155,0)

static func move(ui,k,t):
	var d=ui.guide.copper
	if t==471:k="learn"
	var f=d.views[k][str(t)]
	ui.gallery.open({"page":"炉火","world":d.worlds[k],"p":d.p if t<=667 else f.p,"zoom":3.6,"t":t})

static func page(ui):
	var d=ui.guide.copper
	var g=ui.g
	var t=int(g.state.t)
	var k="learn" if g.world==d.worlds.learn else "apart"
	if g.world!=d.worlds[k] or not d.views[k].has(str(t)):
		ui.small(g.body,"回看示范",func():move(ui,"learn",471))
		return
	var a=d.views[k][str(t)]
	g.line("阿初的炉火",GOLD,23)
	g.line("第 %d 时    第 %d 代传给第 %d 代"%[t,d.generations[0],d.generations[1]],MINT,16)
	var steps=g.row(g.body,3)
	for q in [471,666,667,688,1254]:
		var title={471:"观摩",666:"取矿",667:"试炉",688:"收获",1254:"后来"}[q]
		ui.small(steps,title,func():move(ui,k,q),62,2 if t==q else 0)
	if t==471:
		g.note("阿初在这片冲积地上用两捆柴烧出了铜。阿安在两格之内，看清了风炉的做法。此刻他还没有做出自己的铜箍。")
	else:
		var r=g.row(g.body,4)
		ui.small(r,"记得示范",func():move(ui,"learn",t),156,2 if k=="learn" else 0)
		ui.small(r,"忘却示范",func():move(ui,"apart",t),156,2 if k=="apart" else 0)
		if t==666:g.note("195 小时后，阿安亲自采到一块山铜。现在分成两条路，右边只去掉了当年这次观摩的记忆。")
		elif t==667:g.note("阿安记得风炉的样子，多花了一捆柴，炼成了第一只铜箍。" if k=="learn" else "没人教他的这一次，阿安选了省柴的浅炉。炉火熄灭，只剩黑渣。")
		elif t==688:g.note("从炼成到有用，又过了 21 小时。阿安砍木时第一次靠铜箍多带回了一份木材。" if k=="learn" else "没有铜箍，阿安依然得靠手上的家伙过日子。两条路的选择开始不同。")
		else:g.note("对照同一个人两段经历。右边的阿安也能重新学习、找矿、自己试验。")
	g.line("%s    正在%s"%[a.student,a.act],GOLD,17)
	g.line("随身木料 %d   矿石 %d   铜箍余 %d 次"%[a.wood,a.ore,a.tools],LIGHT,16)
	if t>=666:
		for b in ["learn","apart"]:
			var e=d.views[b][str(t)]
			var choice="等候试炉" if not e.get("trial") else e.trial+("成了" if e.success else "未成")
			g.line("%s  ·  %s    增产 %d 份"%["记得" if b=="learn" else "忘却",choice,e.extra],MINT if b==k else DIM,16)
		g.line("增产只算铜箍实际多带回的木石，包含沿途的后续选择。",DIM,14)
		if t>=688:
			var when=g.row(g.body,6)
			for q in [709,903]:ui.small(when,"%d 时"%q,func():move(ui,k,q),126,0)
	ui.small(g.body,"查看全谷试炉记录",func():ui.show("学法",0,"山铜"),0,1)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func draw(ui):
	var d=ui.guide.copper
	var g=ui.g
	var t=int(g.state.t)
	var k="learn" if g.world==d.worlds.learn else "apart"
	if g.world!=d.worlds[k] or not d.views[k].has(str(t)):return
	var a=d.views[k][str(t)]
	var pos=g.screen(int(a.p))
	var r=7*g.zoom
	g.draw_arc(pos,r,0,TAU,28,Color("183449"),6)
	g.draw_arc(pos,r,0,TAU,28,GOLD,3)
	ui.trial.pin(pos+Vector2(0,52),"阿安  ·  "+a.act,GOLD)
	if t==471:
		var first=g.screen(int(a.by))
		g.draw_arc(first,r,0,TAU,28,MINT,3)
		ui.trial.pin(first-Vector2(0,59),"阿初  ·  试炉",MINT)
