extends RefCounted

static func frame(ui):
	if not ui.get("guide"):return []
	var runs=ui.guide.get("entrepot",{}).get("pickup",{}).get("runs",{})
	for key in runs:
		var run=runs[key]
		var hour=str(int(ui.g.state.t))
		if int(ui.g.world)==int(run.world) and run.views.has(hour):return [key,run.views[hour]]
	return []

static func link(ui):
	if frame(ui):ui.small(ui.g.body,"‹  回到谁去接粮",func():ui.show("行价"),0,0)

static func show_rule(ui,e):
	var g=ui.g
	var row=g.row(g.body,4)
	var label=g.line("上一次\n"+e.before+"\n\n改成\n"+e.code,ui.DIM,14)
	if label is Label:
		label.visible=false
		ui.small(row,"展开或收起接粮程序",func():label.visible=not label.visible,0,0)

static func voices(ui,items,use_name):
	for side in [true,false]:
		for voice in items:
			if voice[1]!=side:continue
			var name=str(voice[0]) if use_name else ui.actor_name(voice[0])
			ui.g.line("%s%s，%s。"%[name,"赞成" if side else "反对",voice[2]],ui.LIGHT if side else ui.CORAL,15)
			break

static func live(ui,d):
	var g=ui.g
	g.line("这趟粮，由谁来取",ui.GOLD,18)
	if d.edits:
		var x=d.edits.back()
		g.line("第 %d 时    与%s的接粮办法改到第 %d 版。"%[x.t,ui.clan(x.to),x.v],ui.MINT,16)
		g.line(x.why+"。",ui.LIGHT,15)
		show_rule(ui,x)
	if d.hearings:
		var x=d.hearings.back()
		g.line("第 %d 时    %s    同意 %d    反对 %d"%[x.t,x.proposal,x.yes.size(),x.no.size()],ui.MINT if x.passed else ui.CORAL,15)
		voices(ui,x.reasons,false)
	if d.offers:
		var x=d.offers.back()
		g.line("%s可来议领至多 %d 粮。第 %d 时截止。%s。"%[ui.clan(x.to),x.n,x.expires,x.result],ui.LIGHT,15)
		if x.get("given"):g.line("已交给来使 %d 份。还没有对方入仓的消息。"%x.given,ui.DIM,15)
		elif not x.get("end"):g.line("不预扣存粮。对方到了，仓前再议能给多少。",ui.DIM,15)
	if d.inbox:
		var x=d.inbox.back()
		g.line("第 %d 时，%s遇到%s。第 %d 时才带回%s的邀约。"%[x.signed,ui.actor_name(x.carrier),ui.actor_name(x.rep),x.heard,ui.clan(x.issuer)],ui.LIGHT,15)
		var b=x.get("balance",x.get("arrival"))
		if b:g.line("第 %d 时    存粮 %d    需留 %d    预计途中再用 %d    缺口 %d"%[b.t,b.stock,b.need,b.draw,b.gap],ui.DIM,15)
		g.line("最迟第 %d 时到仓。%s。"%[x.expires,x.result],ui.LIGHT,15)
		if x.get("got"):
			g.line("第 %d 时入仓 %d 份。%s"%[x.end,x.got,("第 %d 时起已领 %d 份。"%[x.first,x.used]) if x.get("used") else "尚无领食凭据。"],ui.MINT,15)

static func go(ui,key,t):
	var run=ui.guide.entrepot.pickup.runs[key]
	var x=run.views[str(int(t))]
	ui.gallery.open({"page":"行价","world":run.world,"t":int(t),"p":x.here,"zoom":1.6})

static func note(t,old):
	match t:
		0:return "苍松和芦苇各有一座主仓。将来两地结了仓约，得定期派人走一趟。对方没能开会收粮，要再跑一趟吗？"
		829:return "阿枫带两份粮走过牧草坡，到了芦苇的分仓。有人接待，却找不到能召集议事的代表。粮全带回来了，花了 26 人时。"
		896:return "第二趟又没开成会。两趟都把粮原封带回，合计花去 53 人时。苍松有了新提案，下一次能不能请芦苇来领？"
		1019:return "到这一刻，两个世界的记录逐字相同。两地都有存粮，苍松只听到上次的消息。下一时要决定谁来跑这一趟。"
		1020:
			if old:return "阿枫仍准备带两份粮去芦苇分仓。亲送会占用两地间的出行机会，等他走了，芦苇才能动身。"
			return "阿枫提议先把接粮条件贴在苍松主仓。8 票对 5 票通过。粮仍在仓里，最多可领两份。芦苇还不知道，已安排阿月送粮过来。"
		1037:
			if old:return "阿枫到了又没能开成会，正带着原粮折返。芦苇那边也派了阿月，正朝苍松分仓去。"
			return "阿月给苍松分仓送来五份粮。这里离主仓还有一段路。签过字的阿青恰好在附近，把自己的副本交给她。芦苇仍未收到消息。"
		1042:return "阿枫的两份粮全退回来了。这次又花了 23 人时。阿月还在路上。"
		1054:
			if old:return "阿月已经把五份粮送到苍松分仓，正沿原路回家。仓里收到了，这批粮暂时还没人领走。"
			return "阿月回到芦苇，把阿青签过的邀约交给乡亲。仓里有 215 份，只需留 10 份。现在看不出专程请粮的理由。"
		1068:
			if old:return "阿月也已经回来了。两地来回跑了 58 人时。苍松分仓收了五份粮，还没人领过这批粮。"
			return "阿禾33领到了阿月送来的第一份粮。芦苇没去接粮，却决定让阿月再去一趟苍松，先摸清易物行情。"
		1110:
			if old:return "照旧亲送，两个村子共花了 58 人时。阿月送来的五份粮先入了仓，到现在还没有领食记录。"
			return "告示到期了。苍松不知道芦苇存粮充足，只知道没人来领。下次先看主仓最近有没有来客。算上阿月另跑的探路，两地反而多用了 14 人时。"
		1152:return "阿月在分仓见过阿青，后来又来探路，主仓这 72 时里没有正式接待来使。苍松改回亲送，阿枫又站了出来。"
		1165:return "这一次芦苇的分仓开成了会，阿青36和另一人同意收两份粮。阿枫正在回家，主仓还没听到他的报告。"
		1176:return "阿枫带回收据，亲送这回行得通了。苍松撤下这条路上的接粮条件。翻开程序，能看到它回到了最初的写法。"
		_:return "到第 1200 时，改议的一边往来较少，也少收了五份粮。两边都领用了两份。照旧的两支队伍还在回程，往后的代价仍会变化。"
static func report(ui,x,tag):
	var g=ui.g
	g.line("%s    两村合计 %d 人时"%[tag,x.hours],ui.GOLD,16)
	g.line("赈济    苍松 %d    芦苇 %d    另计探路 %d"%[x.labor[0],x.labor[1],x.other],ui.DIM,15)
	g.line("援粮入仓 %d    已领 %d    仍在途 %d 队"%[x.food[0]+x.food[1],x.eaten[0]+x.eaten[1],x.active],ui.MINT,15)

static func story(ui,pair,back):
	var key=pair[0]
	var x=pair[1]
	var g=ui.g
	var runs=ui.guide.entrepot.pickup.runs
	var run=runs[key]
	var t=int(x.t)
	var old=key=="control"
	g.line("谁去接粮",ui.GOLD,22)
	g.line("两岸 916    第 %d 时    %s"%[t,"照旧亲送" if old else "让苍松改议"],ui.DIM,15)
	var row
	for i in run.hours.size():
		if i%4==0:row=g.row(g.body,4)
		var at=int(run.hours[i])
		ui.small(row,"%d 时"%at,func():go(ui,key,at),78,2 if at==t else 0)
	g.note(note(t,old))
	var other="learned" if old else "control"
	if runs[other].views.has(str(t)):
		ui.small(g.body,"同刻看改议" if old else "同刻看照旧亲送",func():go(ui,other,t),0,2)
	if t==1020 and x.vote:
		voices(ui,x.vote.voices,true)
		g.line("最迟第 %d 时来议。告示没有预扣粮食。"%x.until,ui.DIM,15)
	if x.forecast and t==1054:g.line("芦苇估算往返耗粮 %d    缺口 %d"%[x.forecast.draw,x.forecast.gap],ui.MINT,15)
	if t in [829,896,1042,1176] and x.last:
		var r=x.last
		g.line("#%d    %s    %s    %d 人时    退回 %d 粮"%[r.m,r.who,r.status,r.hours,r.returned],ui.LIGHT,15)
	for j in x.visits:
		g.line("#%d    %s    %s    %s"%[j.id,j.who,j.kind,j.stage],ui.MINT,15)
	if t in [1110,1200]:
		var before=runs.control.views[str(t)].costs
		var after=runs.learned.views[str(t)].costs
		g.line("第 1020 时以来，两地间全部委托",ui.GOLD,17)
		report(ui,before,"照旧")
		report(ui,after,"改议")
		g.line("只核销这段时间内新入仓的援粮。工时包括集结和回程，仍在途的计到本时。",ui.DIM,14)
		if t==1200:
			g.line("全图饥饿    %d → %d 人时"%[before.hungry,after.hungry],ui.CORAL,15)
			g.line("从开局起逐时统计饱食低于 30 的居民。十局各跑 1200 时，仅这局提请改议。没有村子凭邀约取走粮食。",ui.DIM,14)
	if x.edit and not old:
		g.line("接粮办法第 %d 版    %s。"%[x.edit.v,x.edit.why],ui.LIGHT,15)
		show_rule(ui,x.edit)
	g.line("主仓    苍松 %d    芦苇 %d"%[x.stock[0],x.stock[1]],ui.DIM,15)
	g.line("仓数供旁观者对照，村民按本地记录和使者来信判断。",ui.DIM,14)
	ui.small(g.body,"看芦苇的记录" if x.focus==2 else "看苍松的记录",func():inspect(ui,x),0,0)
	ui.small(g.body,"回到两份木料",back,0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func inspect(ui,x):
	ui.focus_clan=int(x.focus)
	ui.show("竞逐")

static func check(test):
	var g=test.g
	var ui=g.rivers
	var runs=ui.guide.entrepot.pickup.runs
	test.press("谁去接粮")
	await test.until(func():return g.page=="行价" and g.world==runs.learned.world and g.state.t==896,"second attempt")
	test.expect(frame(ui)[1].edit.v==1,"local rewrite")
	test.press("1020 时")
	await test.until(func():return g.state.t==1020,"local vote")
	test.expect(frame(ui)[1].vote.no==5,"recorded opposition")
	test.press("1037 时")
	await test.until(func():return g.state.t==1037,"meeting at the branch")
	test.expect(frame(ui)[1].letter.by=="阿青" and not frame(ui)[1].read,"no advance notice")
	test.press("1054 时")
	await test.until(func():return g.state.t==1054,"messenger returns")
	test.expect(frame(ui)[1].read==1054 and not frame(ui)[1].forecast.gap,"no fictitious request")
	test.press("1110 时")
	await test.until(func():return g.state.t==1110,"offer expired")
	test.expect(frame(ui)[1].edit.v==2 and frame(ui)[1].costs.hours==72,"travel includes scouting")
	test.press("同刻看照旧亲送")
	await test.until(func():return g.world==runs.control.world and g.state.t==1110,"unchanged procedure")
	test.expect(frame(ui)[1].costs.hours==58,"no scouting trip")
	test.press("同刻看改议")
	await test.until(func():return g.world==runs.learned.world and g.state.t==1110,"amendment")
	test.press("1176 时")
	await test.until(func():return g.state.t==1176,"direct trip succeeded")
	test.expect(frame(ui)[1].edit.v==3,"retired temporary rule")
	test.press("1200 时")
	await test.until(func():return g.state.t==1200,"final accounting")
	test.press("回到两份木料")
	await test.until(func():return g.world==ui.guide.entrepot.world and g.state.t==499,"return from a local vote")
