extends RefCounted

static func personal(ui,d):
	if not d.get("wayfinder"):return
	var s=d.wayfinder
	var g=ui.g
	g.line("绕回了原地",ui.GOLD,19)
	g.line("吃过 %d 次亏，改了 %d 次选路，其中 %d 次连总结教训的办法也变了。"%[s.missed,s.rewrites,s.revisions],ui.LIGHT,16)
	var last=s.losses.back()
	g.line("第 %d 时    %s。"%[last.end,last.why],ui.CORAL,16)
	g.note("出发时   "+last.signs)
	ui.step_button(last.t,last.p)
	if s.v:ui.small(g.body,"查看辨路学法与走法  ›",func():ui.show("学法",d.id,"个人",s.v),0,2)
	if s.get("trip"):g.line("从第 %d 时起在试走，尚未走完。"%s.trip.t,ui.MINT,16)
	for x in s.history.slice(-3):
		g.line("%d 至 %d 时    %s · %s"%[x.t,x.end,x.how,x.outcome],ui.MINT if x.status=="fed" else ui.CORAL if x.status=="failed" else ui.DIM,15)
		if x.get("later"):g.line("后来，第 %d 时%s。这一次另算。"%[x.later.t,x.later.kind],ui.LIGHT,15)
		ui.step_button(x.t,x.p)

static func compare(ui,v):
	var g=ui.g
	var f=v.follow
	var c=v.cause
	g.line("第 %d 时，%s。"%[c.end,c.why],ui.CORAL,16)
	g.note("当时从 "+ui.address(c.p)+" 出发，想去 "+ui.address(c.to)+" 找"+c.kind+"。")
	ui.step_button(c.t,c.p)
	if v.adopted:
		g.line("拿旧事再想一次，他会选 "+ui.address(v.proposal)+"。",ui.MINT,16)
		g.line("实际试走 %d 趟，原定地点得食 %d 趟，未得食 %d 趟，另有变故 %d 趟。"%[f.changed,f.fed,f.failed,f.interrupted],ui.LIGHT,16)
		g.line("其中 %d 趟与上一版去处不同，留在原路也计入。"%f.get("newChoices",0),ui.MINT,16)
		if f.fed:g.note("取到食物的行程里，有 %d 趟与上一版去处不同。"%f.diff)
		if f.get("last"):
			g.note("上次    第 %d 时，%s。"%[f.last.end,f.last.what])
			ui.step_button(f.last.end,f.last.p)
	else:g.line(v.get("reject","这次没改走法。"),ui.CORAL,16)
	g.line("怎样从失败中学",ui.GOLD,18)
	g.note("第一项决定换路的办法，后面几项是他认为下回仍然有用的线索。相同线索再出现时才照做。")
	if v.get("inference"):
		var q=v.inference
		g.line("他怎样改了自己的学法",ui.MINT,17)
		g.note("他重看了 %d 次失手和 %d 趟取粮成功的经历。再遇到「%s」，他会得出「%s」的教训。"%[q.examined,q.wins,"、".join(q.signs),q.chosen])
		if q.backed or q.mistakes:
			g.note("这条判断符合 %d 次得食的做法，也碰上过 %d 次失手。"%[q.backed,q.mistakes])
		if not q.kept:g.note("原来的归纳程序已太长，这一版从最初的学法重新起草。")
	if v.get("derived",0):
		g.note("有些情况下，程序直接给了选法。游戏尝试逐项去掉线索，只有去掉后其余情形都选同一条路，才会省掉这项条件。")
	if v.get("changes",{}).get("revised",0):
		g.line("同样再走错一次，%d 种线索组合会让他得出不同教训。"%v.changes.revised,ui.MINT,16)
		var old=ui.cache.get("previous",{})
		if old.get("learnCode"):
			g.line("原有学法",ui.DIM,15)
			g.entry(old.learnCode,100,func(_s):pass).editable=false
	g.line("这次的学法" if v.adopted else "未采纳的学法",ui.LIGHT,15)
	g.entry(v.learnCode,134,func(_s):pass).editable=false
	g.line("遇到岔路怎么走",ui.GOLD,18)
	g.note("下方是生成的选路规则。推演只看线索，走到哪里、能否吃上饭要看当时的路况和库存。")
