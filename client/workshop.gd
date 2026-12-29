extends RefCounted

const MINT=Color("82e3bf")
const TEXT={
	64:"同一份草稿，遇上两种处境。在原处境里少挨饿两小时。背包空了、饱食只剩 15 时，整整两天都处于危险。阿白给这套办法加了一个条件。",
	72:"两边饱食都已见底。新写的判断要求出发前先看自己饿到什么程度。太饿就暂用老办法，走到一半再饿也别突然掉头。",
	80:"两边终于吃到了东西。这时还没有一次行动是新办法决定的。继续往下看。",
	96:"两边都在往粮仓走。再过一小时，阿白要在路上的食物和仓里的粮食之间作选择。",
	97:"修订版让阿白在这里采食，原策略还在赶路。此时落脚处相同，饱食已经拉开了差距。",
	98:"两条路从这里分开。阿白吃过东西就去找木料，另一边仍在往粮仓走。",
	99:"修订版比原来早了几步。换到金色那一边，看看走远路的人接下来会怎样。",
	100:"原策略也取到了粮。修订版早三小时吃上饭。两边都没有饿到危险的程度。",
	112:"两边后来都能吃饱。现在下结论还太早，跳到十天后看看。",
	304:"十天里只用了一次新行动。两边累计低饱食都是 15 小时。这次改法能改变选择，长期好处还要再看。"
}

static func branch(ui):
	return "with" if ui.g.world==ui.guide.workshop.worlds["with"] else "base"

static func jump(ui,k,t):
	var d=ui.guide.workshop
	ui.gallery.open({"page":"试错","t":int(t),"world":d.worlds[k],"p":d.views[k][str(int(t))].p,"zoom":2.8})

static func story(ui):
	var d=ui.guide.workshop
	var g=ui.g
	var key=branch(ui)
	var t=int(g.state.t)
	var i=d.frames.find(float(t))
	if i<0:i=d.frames.find(t)
	if i<0 or d.worlds[key]!=g.world:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var active=key=="with"
	var a=d.views[key][str(t)]
	g.line("阿白的第三条路",ui.GOLD,22)
	var r=g.row(g.body,4)
	ui.small(r,"原策略",func():jump(ui,"base",t),112,2 if not active else 0)
	ui.small(r,"修订版",func():jump(ui,"with",t),112,2 if active else 0)
	ui.small(r,"第 %d 时"%t,func():ui.visit(a.p),107,0)
	r=g.row(g.body,4)
	if i>0:ui.small(r,"‹ 上一刻",func():jump(ui,key,d.frames[i-1]),96)
	ui.small(r,"看分歧" if t<97 else "十天后",func():jump(ui,key,97 if t<97 else 304),108,1)
	if i+1<d.frames.size():ui.small(r,"下一刻 ›",func():jump(ui,key,d.frames[i+1]),108,2)
	for k in ["base","with"]:
		var v=d.views[k][str(t)]
		var caption="原策略" if k=="base" else "修订版"
		g.line("%s    %s   饱食 %d   累计挨饿 %d 时"%[caption,v.act,v.food,v.low],ui.GOLD if k=="base" else MINT,15)
		ui.bar_chart(v.food,100,"ffc875" if k=="base" else "82e3bf")
	g.note(TEXT[t])
	ui.small(g.body,"V1 · 低粮时，哪里出了错",func():g.compare_version(d.versions[0],true),0,0)
	ui.small(g.body,"V2 · 看修订和留出复试",func():g.compare_version(d.versions[1],false,false,false,false,false,true),0,2)
	g.note("铜岭山口 756   ·   两条路都从第 64 时继续。重用一次真实回话，原请求约 ¥%.5f。修订和对照均在本机完成。"%d.fee)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back)
	g.queue_redraw()

static func mark(ui):
	var g=ui.g
	var d=ui.guide.workshop
	var key=branch(ui)
	var k=str(int(g.state.t))
	if not d.views[key].has(k) or d.worlds[key]!=g.world:return
	var a=d.views[key][k]
	var b=d.views["base" if key=="with" else "with"][k]
	var pos=g.screen(int(a.p))
	var sec=g.screen(int(b.p))
	var ink=MINT if key=="with" else ui.GOLD
	var pen=ui.GOLD if key=="with" else MINT
	g.draw_arc(pos,g.zoom*5+4,0,TAU,32,ink,2)
	if a.p!=b.p and g.get_viewport_rect().has_point(sec):
		g.draw_arc(sec,g.zoom*4+1,0,TAU,28,pen,1.5)
		g.draw_dashed_line(pos,sec,Color(pen,0.8),1.4,6)
		ui.trial.pin(sec+Vector2(0,42),"另一条路",pen)
	ui.trial.pin(pos+Vector2(0,-49),a.name+" · "+a.act,ink)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("阿白的第三条路"))
	test.expect(g.page=="试错" and g.state.t==64,"replay at receipt")
	test.press("看分歧")
	await test.until(func():return g.page=="试错" and g.state.t==97,"counterfactual")
	test.press("原策略")
	await test.until(func():return g.page=="试错" and g.state.t==97 and branch(ui)=="base","swap origin")
	test.press("V1 · 低粮时")
	test.expect(g.page=="策略对照" and g.contrast_version=="V1","draft risk")
	test.press("‹ 回到试错")
	test.press("V2 · 看修订")
	test.expect(g.page=="策略对照" and g.contrast_version=="V2","control")
	test.press("低粮")
	test.press("留出复试")
	test.press("‹ 回到试错")
	test.press("十天后")
	await test.until(func():return g.page=="试错" and g.state.t==304,"ten days")
