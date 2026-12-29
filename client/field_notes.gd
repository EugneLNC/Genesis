extends RefCounted
# These panels only receive a farmer's private history after an insight.
const MINT=Color("87e2c2")
const GOLD=Color("ffda81")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffb099")

static func grain(k):
	return "麦" if k=="wheat" else "豆"

static func workers(ui,d):
	var g=ui.g
	if d.get("rescued",[]).size():
		g.line("问路和折返",GOLD,19)
		g.line("眼前没有食物，他们是怎样找到粮的？",DIM,16)
		for z in d.rescued:
			g.button(g.body,"%s    第 %d 时领到粮    ›"%[z.name,z.t],func():ui.show("学法",int(z.id),"个人"))
	if d.get("sowers",[]).is_empty():return
	g.line("刚从田里回来的人",GOLD,19)
	for z in d.sowers:
		g.button(g.body,"%s    第 %d 时  ·  收%s %d 份   ›"%[z.name,z.t,grain(z.crop),z.n],func():ui.show("学法",z.id,"个人"))

static func person(ui,d):
	var g=ui.g
	if d.get("relief"):
		var r=d.relief
		g.line("断粮后学会的办法",GOLD,19)
		g.line("第 %d 时开始打听粮源。会问身边的人，也会往上次领到粮的地方走。"%r.first,LIGHT,16)
		g.line("求助或折返后领粮 %d 次，扑空或受阻 %d 次。"%[r.success,r.misses],MINT,16)
		if r.get("trip"):g.line("正在前往 "+ui.address(r.trip.p),GOLD,16)
		for x in r.recent.slice(0,3):
			var hint=ui.actor_name(x.by)+"指路" if x.by else "折回旧仓"
			g.line("%s · %d 小时后%s"%[hint,x.end-x.t,x.result],MINT if x.result=="领到粮" else DIM,16)
			ui.step_button(x.t,x.from,"从这里出发")
			ui.step_button(x.end,x.p,"粮仓  "+ui.address(x.p))
	if d.get("shelter"):
		var s=d.shelter
		g.line("在冲突中学会撤离",GOLD,18)
		g.line("在%s受伤，损失了 %d 点体力。此后 %d 次改变撤离方向。"%[s.hurt.ground,s.hurt.loss,s.uses],LIGHT,16)
		if s.get("last"):ui.step_button(s.last.t,s.last.target,"回看撤离")
	if not d.get("tillage"):return
	var t=d.tillage
	g.line("田间手记",GOLD,19)
	g.line("播种 %d 次    收获 %d 次    歉收或延误 %d 次"%[t.sown,t.reaped,t.failed],MINT,16)
	if t.get("lastDrought"):
		var lost=t.lastDrought
		var how="亲眼见过" if lost.by==d.id else "听"+ui.actor_name(lost.by)+"说过"
		g.line("%s庄稼缺水停长 %d 小时。再遇同类土壤，已经提前浇灌 %d 次。"%[how,lost.hours,t.get("watered",0)],LIGHT,16)
		if t.get("water"):ui.step_button(t.water.t,t.water.p,"回看提前浇灌")
	if t.v:
		ui.small(g.body,"选种判断已改变 %d 次  ·  对比新旧办法  ›"%t.changed,func():ui.show("学法",d.id,"个人",t.v),0,2)
	var rows=t.cases.slice(-3)
	rows.reverse()
	for z in rows:
		var note="  ·  "+z.cause if z.cause else ""
		g.line("第 %d 时   收%s %d 份%s"%[z.t,grain(z.crop),z.n,note],CORAL if z.cause else LIGHT,16)
		g.line("播种至成熟 %d 小时    缺水 %d    冻停 %d"%[z.span,z.dry,z.frost],DIM,15)
		ui.step_button(z.t,z.p,"这块田  "+ui.address(z.p))

static func compare(ui,v):
	var g=ui.g
	var a=v.plots.before
	var b=v.plots.after
	g.line("同田试种  ·  %d 块"%a.total,GOLD,19)
	g.line("每季净粮    %.2f → %.2f 份"%[a.rate,b.rate],MINT if b.rate>a.rate else CORAL)
	g.line("未赶上冬前收割    %d → %d 块"%[a.late,b.late])
	g.line("收成不足两份    %d → %d 块"%[a.short,b.short])
	var s=v.plots.get("sample")
	if s:
		g.note("同一块%s。原来播%s，%d 小时收 %d 份。改播%s后，%d 小时收 %d 份。"%[s.terrain,grain(s.before.crop),s.before.hours,s.before.n,grain(s.after.crop),s.after.hours,s.after.n])
	g.line("试田按相同天气推演，扣掉种粮。实际收成还取决于谁照料这块田。",DIM,15)
	if v.get("check"):
		var c=v.check
		g.line("另换天气复验  ·  %d 块"%c.before.total,GOLD,18)
		g.line("未赶上冬前收割    %d → %d 块"%[c.before.late,c.after.late])
		g.line("收成不足两份    %d → %d 块"%[c.before.short,c.after.short])
	if v.has("caution"):
		var l=v.caution
		g.line("本人留下的例外  ·  %d 种"%l.cases.size(),GOLD,18)
		for z in l.cases.slice(0,2):
			g.line("%s试种%s时%s，仍用旧法种%s。"%[z.name,grain(z.refused),z.cause,grain(z.kept)],LIGHT,16)
		g.line("在另 %d 块试田上找出例外，再用原条件复验。下方保留模型原文。"%l.total,DIM,15)
	if v.has("proposals"):
		g.line("同次提出的 %d 种办法"%v.proposals.size(),GOLD,18)
		for candidate in v.proposals:
			if candidate.has("error"):
				g.line("未能试种   ·   "+str(candidate.error),CORAL,15)
				continue
			var rank="采用" if candidate.index==v.selected and v.adopted else ("备选" if candidate.ok else "未通过")
			g.line("%s    %s    %.2f 份 / 季"%[rank,candidate.name,candidate.trial.rate],MINT if rank=="采用" else DIM,15)
	if v.adopted:
		g.line("通过试种，开始在村里实践",MINT)
		if v.follow.total:g.line("亲自播收 %d 茬    净收 %d 份    遇挫 %d 次"%[v.follow.total,v.follow.net,v.follow.bad],LIGHT,16)
		else:g.line("还没见到本人完成首轮播收。",DIM,15)
	else:g.line(v.get("reject","未通过试种，保留旧办法"),CORAL)
