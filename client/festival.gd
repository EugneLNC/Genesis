extends RefCounted

static func testimony(ui,x):
	if not x.has("heard"):
		return "%s过过河灯节，又教给了%s。"%[ui.actor_name(x.id),ui.actor_name(x.pupil)]
	return "第 %d 时%s亲自过节，第 %d 时传给%s。第 %d 时，这位听众放下%s，在%s头一次亲手办节。"%[
		x.practiced,ui.actor_name(x.teacher),x.heard,ui.actor_name(x.pupil),x.t,x.work,ui.clan(x.to)]

static func chronicle(ui,x):
	var who=ui.actor_name(x.by)
	match str(x.k):
		"听说","谢绝":
			var other=ui.actor_name(x.pupil)
			var invitation="放下%s，邀%s听故事"%[x.work,other]
			if x.has("instead"):
				invitation="原想问%s，改邀%s"%[ui.actor_name(x.instead),other]
			return who+invitation+"。"+other+x.why+"。"
		"未实践":
			return who+"听说后一直没抽出时间，散了这次兴致。"
		"暂缓":
			return "%s没急着邀请%s，先继续%s。"%[who,ui.actor_name(x.pupil),x.work]
		"错过":
			return who+"等了一天，没有再遇到合适的听众。"
		"初试":
			if x.get("teacher"):
				return "%s把%s讲的故事变成了自己的第一次河灯节。"%[who,ui.actor_name(x.teacher)]
			return who+"在水边办起了河灯节。"
	return who+"腾出一小时，重温了"+ui.clan(x.origin)+"的河灯节。"

static func show(ui,c):
	if not c.has("festival"):return
	var g=ui.g
	var f=c.festival
	if f.history.size():
		g.line("上回议定的事，后来如何",ui.GOLD,17)
		for m in f.history.slice(-2):
			if m.prior=="":
				g.line("第 %d 时，第一次商议，提议以%s为先。"%[m.t,m.proposal],ui.DIM,15)
				continue
			var result="继续看重"+m.chosen if m.chosen==m.prior else "改以"+m.chosen+"为先"
			if m.get("veto"):result="有人提出改议"+m.proposal+"，表决未通过"
			elif m.chosen!=m.prior and m.baseline!=m.chosen:result=m.why+"，"+result
			g.line("第 %d 时复核%s。%s。%s。"%[m.t,m.prior,m.evidence,result],ui.MINT if m.gain else ui.LIGHT,15)
	g.line("河灯传到哪儿了",ui.GOLD,17)
	g.line("异乡人学会河灯节，再当面教给别的外乡人。听众另花一小时亲手办过，才算一位新传人。",ui.DIM,15)
	g.line("本地办节 %d 次，邀请 %d 次，其中 %d 次被谢绝。共用了 %d 人时。"%[f.made,f.heard+f.declined,f.declined,f.cost],ui.LIGHT,15)
	if f.versions.size():
		var v=f.versions.back()
		if v.get("together"):
			g.line("第 %d 时，等不到下一次见面。改成有人可选才换人，只有一人就当面问。"%v.t,ui.MINT,15)
		else:
			g.line("第 %d 时总结了 %d 次谢绝。遇到“%s”的人，先问别人，或改天再问。"%[v.t,v.failed.size(),v.unless],ui.MINT,15)
		for attempt in f.versions:
			g.line("第 %d 版改问 %d 次，%d 次有人愿听，后来在村里看到 %d 人办节。暂缓后错过 %d 次。%s"%[attempt.id,attempt.tests,attempt.accepted,attempt.get("made",0),attempt.get("expired",0),"后来撤回了。" if attempt.has("retired") else ""],ui.DIM,15)
			if attempt.has("last"):
				var r=attempt.last
				g.line("第 %d 时，%s听%s讲了%s的河灯节。第 %d 时，自己放下%s办了一回。"%[r.heard,ui.actor_name(r.pupil),ui.actor_name(r.by),ui.clan(r.origin),r.t,r.work],ui.MINT,15)
				var trial=g.row(g.body)
				ui.small(trial,"看第 %d 版邀约"%attempt.id,func():ui.moment(r.heard,r.met),150,0)
				ui.small(trial,"看听众办节",func():ui.moment(r.t,r.p),148,0)
	for x in f.receipts.slice(-2):
		g.line("第 %d 时，%s"%[x.t,chronicle(ui,x)],ui.LIGHT,15)
	if f.abroad.size():
		var x=f.abroad.back()
		g.line(testimony(ui,x),ui.MINT,15)
		if not x.has("heard"):return
		var row=g.row(g.body)
		ui.small(row,"看当面传授",func():ui.moment(x.heard,x.met),147,0)
		ui.small(row,"看后来亲手办节",func():ui.moment(x.t,x.p),166,0)
	elif f.receipts.size():
		var last=f.receipts.back()
		ui.small(g.body,"看看当时的情形",func():ui.moment(last.t,last.p),0,0)
