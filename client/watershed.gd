extends RefCounted

# Both maps seek to the same hour. Never borrow a later marker for an early view.
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const BLUE=Color("79d9ff")
const INK=Color("153247")

static func find_case(ui):
	for d in ui.guide.get("watersheds",[]):
		for k in d.maps:
			if d.worlds[k]==ui.g.world and d.views[k].has(str(int(ui.g.state.t))):
				return [d,k,d.views[k][str(int(ui.g.state.t))]]
	return []

static func move(ui,d,k,t):
	var a=d.views[k][str(int(t))]
	var loc=a.get("landmark",{}).get("p",32896)
	var z=2.1 if t==0 else 2.6
	if k=="delta" and t in [56,346,821]:z=3.35
	ui.gallery.open({"page":"河山","world":d.worlds[k],"p":loc,"zoom":z,"t":t})

static func story(k,a):
	var f=a.get("landmark",{})
	match k:
		"delta":
			match int(a.t):
				0:return "暮石的西边多了一道河汊。能走的陆路还在，谁愿意为一条近路付出木料？"
				56:return "河汊上有船了。还没有人搭它到过对岸，船板却已经开始老化。"
				346:return "阿川看过阿阳摆渡，又亲自走完三趟水路，如今也能独自修船。这座渡口已经修过一次。"
				821:return "阿川也收了徒弟。阿夏从他身上学会修船。这个渡口已送过 %d 趟人，修过 %d 次。"%[f.uses,f.upkeep]
				1199:return "从前的学徒也能教人了。航运已在两地延续两轮，下一小时再看船工、货物和分工能否一起维持下来。"
				_:return "芦苇和暮石连续三轮都在用船运货，有分工，也有人会教。河谷走进了航运时代。"
		"banks":
			if a.t==0:return "主河上有一座窄木桥。开局的居民、聚落和储备与芦洲相同，山川和野外物产决定了起初的路。"
			if a.t==56:return "另一条时间线上的第一条船已经下水。此时这条河上还没有建成的渡船。"
			if a.t<=821:return "船能造出来，客人却未必常来。这段时间里，全谷有 %d 趟带货过河，岸边修船 %d 次。"%[a.bridges.cargo,a.bridges.repaired]
			return "先后建成的 %d 处渡口只剩 %d 处可用。这里也曾有人学会修船，水运还没成为两地共同的生计。"%[a.bridges.built,a.bridges.active]
		"steppe":
			match int(a.t):
				0:return "旱地里散着几眼泉。田和水只隔几格，庄稼也可能熬不过干旱。"
				1488:return "此时铜岭的村落把铜箍用在了日常采集上。泉谷也有人会炼铜，河谷仍处在农耕时代。"
				1556:return "%s提议的水渠完工了。顺着亮线可以找到取水的泉眼。水刚引到地头，粮食还得等到收割才算数。"%f.by
				2693:return "第二道渠也通了。第一道渠帮过的田已被收割 %d 次。有人懂得种田，未必就有人能把经验传下去。"%f.uses
				3119:return "三道渠都还在。再过一小时，两个聚落就要交出第三轮的收成。"
				_:return "三轮都有渠灌收成，有人分工，也留有能教人的农夫。%s的农事让河谷迈进水利时代。"%("和".join(a.witness))
		"ridge":
			if a.t==0:return "同样的家庭在山口落脚。陡坡拖慢了脚步，石缝里也藏着矿料。"
			if a.t==1488:return "铜岭迎来铜作时代。工匠做成的铜箍已经为村落多带回 %d 份木石。"%a.metal.bonus
			return "第 %d 时，%s靠铜箍多带回一份材料。曾经普及的工艺仍有人在用，往后的时代也可能由别的生计推动。"%[f.t,f.by]
	return ""

static func page(ui):
	var g=ui.g
	var v=find_case(ui)
	if not v:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=v[0]
	var k=v[1]
	var a=v[2]
	var t=int(a.t)
	var boat=d.seed==753
	g.line(d.title,GOLD,22)
	g.line("第 %d 时    ·    %s    ·    %d 人"%[t,a.age,a.humans],MINT,16)
	var pair=g.row(g.body,4)
	for side in d.maps:
		ui.small(pair,d.names[side],func():move(ui,d,side,t),155,2 if side==k else 0)
	var steps
	for i in d.times.size():
		if i%3==0:steps=g.row(g.body,4)
		var h=int(d.times[i])
		ui.small(steps,d.labels[i]+"  %d"%h,func():move(ui,d,k,h),102,2 if h==t else 0)
	g.note(story(k,a))
	g.line("同一小时的两条路",GOLD,18)
	for side in d.maps:
		var row=d.views[side][str(t)]
		g.line("%s     %s    %d 人"%[d.names[side],row.age,row.humans],MINT if side==k else DIM,16)
		if boat:
			g.line("渡河 %d 趟   带货 %d 趟   维修 %d 次"%[row.bridges.uses,row.bridges.cargo,row.bridges.repaired],LIGHT,15)
		else:
			g.line("渠灌收粮 %d 份   铜箍增产 %d 份木石"%[row.canals.cargo,row.metal.bonus],LIGHT,15)
	if t>0:
		if boat and k=="delta" and t>=346:
			g.line("河汊渡口的师徒",GOLD,18)
			for x in a.landmark.pupils:
				g.line("第 %d 时   %s  →  %s"%[x.t,x.teacher,x.name],DIM,15)
		g.line("累计至当前时刻。"+("登船后到达对岸才算一趟。商队的货只记在领队车上。" if boat else "粮食只计收割入袋的分量。木石只计工具多带回的部分。"),DIM,14)
		if a.history:
			g.line("本地经历的时代",GOLD,18)
			for h in a.history:
				g.line("%d 时    %s兴起   ·   上时代%s"%[h[0],h[1],"无霸主" if h[2]=="无霸主" else "由"+h[2]+"胜出"],LIGHT,15)
	g.line("种子 %d    同一批家庭和储备，地貌与野外物产不同。"%d.seed,DIM,14)
	var loc=g.row(g.body,4)
	ui.small(loc,"变革的依据",func():ui.show("竞逐",0,"变革"),155,1)
	ui.small(loc,"返回亲历河谷",ui.gallery.back,155,0)
	g.queue_redraw()

static func draw(ui):
	var g=ui.g
	var v=find_case(ui)
	if not v:return
	var a=v[2]
	for route in a.routes:
		var path=PackedVector2Array()
		for p in route:path.push_back(g.screen(int(p)))
		if path.size()>1:
			g.draw_polyline(path,INK,6)
			g.draw_polyline(path,BLUE,3)
		else:g.draw_arc(path[0],g.zoom*6,0,TAU,24,BLUE,2)
	if not a.get("landmark"):return
	var f=a.landmark
	var point=g.screen(int(f.p))
	g.draw_arc(point,8*g.zoom,0,TAU,32,INK,6)
	g.draw_arc(point,8*g.zoom,0,TAU,32,GOLD,3)
	ui.trial.pin(point-Vector2(0,48),f.caption,GOLD)
	if f.has("spring"):
		var spring=g.screen(int(f.spring))
		g.draw_arc(spring,6*g.zoom,0,TAU,24,BLUE,3)
		ui.trial.pin(spring+Vector2(0,39),"取水处",BLUE)
