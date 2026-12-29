extends RefCounted

static func current(ui):
	var d=ui.guide.get("moon")
	if d:
		for key in ["newer","old"]:
			var time=int(ui.g.state.t)
			if ui.g.world==d.worlds[key] and d.views[key].has(str(time)):return [d,key,time]
	return []

static func see(ui,k,t):
	var d=ui.guide.moon
	var v=d.views[k][str(int(t))]
	ui.gallery.open({"page":"月行","t":int(t),"world":d.worlds[k],"p":v.p,"zoom":3.3})

static func link(ui):
	if current(ui):ui.small(ui.g.body,"‹  回到阿月的三趟路",func():ui.show("月行"),0,0)

static func story(ui):
	var g=ui.g
	var c=current(ui)
	if not c:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=c[0]
	var k=c[1]
	var t=c[2]
	var here=d.views[k][str(t)]
	g.line("阿月的三趟路",ui.GOLD,22)
	g.line("第 %d 时    ·    阿月正在%s"%[t,here.act],ui.MINT,17)
	var bar=g.row(g.body,4)
	ui.small(bar,"读懂原答复",func():see(ui,"newer",t),157,2 if k=="newer" else 0)
	ui.small(bar,"沿用亲学的办法",func():see(ui,"old",t),157,2 if k=="old" else 0)
	var names=["改学法","第一趟","第二趟","取到粮","第三趟","没拿到","再出发"]
	for j in d.ticks.size():
		if j==0 or j==3:bar=g.row(g.body,4)
		var at=int(d.ticks[j])
		ui.small(bar,names[j],func():see(ui,k,at),104 if j<3 else 77,2 if at==t else 0)
	var text="阿月在粮仓之间来回走。她改过一次，碰到岔路又回到原地。这一次，模型给她写了新的学法。"
	if t>=1420:text="阿月没再守着仓门。她改了总结教训的办法，到别处拾穗。下一版能不能成功，还得等下一趟。"
	elif t>=1417:text="粮仓就在脚下，却没能领到粮。这个教训让阿月亲手改了刚才那版程序。"
	elif t>=1414:text="第三趟，两条路上的阿月终于走向不同的格子。哪座仓能让她领到粮？"
	elif t>=1390:text="第二趟，她在选定的仓里领到了粮。另一条路上的她此时也拿到了粮。"
	elif t>=1386:text="第二趟，她又选了不同的仓。两个方向暂时还在同一条路上。"
	elif t>=1377:text="第一趟。相隔六百多小时，才第一次遇到新学法适用的分岔。她想去的仓变了，脚下走的路却一样。途中她还会再换地方。"
	g.note(text)
	for branch in ["old","newer"]:
		var v=d.views[branch][str(t)]
		var title="读懂答复" if branch=="newer" else "亲身学习"
		var tone=ui.MINT if branch=="newer" else ui.GOLD
		g.line("%s    版本 %d    饱食 %d"%[title,v.v,v.food],tone,16)
		g.line("脚下 "+ui.address(v.p)+("    前往 "+ui.address(v.goal) if v.get("goal")!=null else ""),ui.LIGHT,15)
	ui.small(g.body,"读第 %d 版辨路程序  ›"%here.v,func():ui.show("学法",d.id,"个人",here.v),0,2)
	if k=="newer" and t>=1417:
		ui.small(g.body,"再读模型写的第 %d 版"%d.version,func():ui.show("学法",d.id,"个人",d.version),0,0)
	if here.get("goal")!=null:ui.small(g.body,"看看她想去哪里",func():ui.visit(here.goal),0,0)
	var m=d.receipt
	g.line("旱原 751。单独调出阿月的经历。模型首次返回的是直接选法，旧版拒收。这里用兼容后的引擎重新读同一份答复，两边均在第 749 和 1375 时洞察。",ui.DIM,14)
	g.line("%s    输入 %d    输出 %d\n原调用估算 ¥%.6f，本次回放不再计费。"%[m.model,m.input,m.output,m.amount],ui.DIM,14)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func mark(ui):
	var c=current(ui)
	if not c:return
	var g=ui.g
	var view=c[0].views[c[1]][str(c[2])]
	var from=g.screen(int(view.p))
	var tint=ui.GOLD if c[1]=="old" else ui.MINT
	if view.get("goal")!=null and view.p!=view.goal:
		var to=g.screen(int(view.goal))
		g.draw_dashed_line(from,to,Color("243a4e"),5,10)
		g.draw_dashed_line(from,to,tint,2,10)
		g.draw_arc(to,6*g.zoom,0,TAU,16,tint,2)
		ui.trial.pin(to+Vector2(0,52),"目的地",tint)
	g.draw_arc(from,7*g.zoom,0,TAU,24,tint,3)
	ui.trial.pin(from+Vector2(0,-56),"阿月",tint)

static func check(test):
	var g=test.g
	var ui=g.rivers
	var d=ui.guide.moon
	await test.browse(test.chapter("阿月的三趟路"))
	test.press("第二趟")
	await test.until(func():return g.page=="月行" and g.state.t==1386,"next harvest memory")
	test.press("沿用亲学")
	await test.until(func():return g.page=="月行" and g.state.t==1386 and g.world==d.worlds.old,"same hour on old program")
	test.press("读懂原答复")
	await test.until(func():return g.page=="月行" and g.world==d.worlds.newer and g.state.t==1386,"reply reapplied")
	test.press("没拿到")
	await test.until(func():return g.page=="月行" and g.state.t==1417,"permission refused")
	test.press("读第 %d 版"%d.next)
	await test.until(func():return g.page=="学法" and ui.cache.get("chosen",{}).get("id")==d.next,"resident rewrites learner after refusal")
	test.press("追溯上一版")
	await test.until(func():return g.page=="学法" and ui.cache.get("chosen",{}).get("id")==d.version,"read the original reply's three decisions")
	test.expect(ui.cache.chosen.follow.newChoices==3 and ui.cache.chosen.follow.fed==1,"only verified meals")
