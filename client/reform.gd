extends RefCounted

const MINT=Color("8ce5c5")
const GOLD=Color("ffda81")
const CORAL=Color("ffa789")
const DIM=Color("b1c9d2")
const LIGHT=Color("fff5dc")
const INK=Color("162a3b")
const NOTES={
	"分印":"议约或赈济时先问谁掌仓。如果掌仓人要出使，原来支持他的人还能再选一位使者。仓钥匙仍归本人。",
	"复信":"上次使者空返，先问对岸有没有新的消息。没有就另议。若无其他提案，等十二小时后再试一次。",
	"待访":"短暂的等待也未能办成事。议会改为等新的见闻或往来，最长等到上次回报后的第 84 小时。",
	"留守":"出兵或给外地送粮前，先听仓边的住户谈口粮。家里有人挨饿时，可以另议或缓议。"
}

static func record_line(ui,x):
	var g=ui.g
	var title="%d 时    %s    #%d"%( [x.t,x.get("actual",x.kind),x.unit] )
	g.line(title+"    "+x.result,MINT if x.result=="履约" else LIGHT,16)
	if x.get("signed"):
		g.line("%s在第 %d 时收下 %d 份粮，%d 时回信抵达。"%[ui.clan(x.to),x.signed.t,x.signed.qty,x.heard],MINT,15)
	elif x.get("why"):g.line(x.why,DIM,15)
	elif x.result=="未报":g.line("委托过期。没人带回消息，议会不据此判断成败。",DIM,15)

static func subsequent(ui,x):
	var g=ui.g
	if not x.get("next"):
		g.line("这版议程还没有可核对的后续提案。",DIM,15)
		return
	var row=x.next
	g.line("再遇提议    %d 时    去%s%s"%[row.t,ui.clan(row.to),row.kind],GOLD,16)
	var older=" → ".join(row.before) if row.before else "直接按原议"
	var newer=" → ".join(row.after) if row.after else "直接按原议"
	if older==newer:g.line("这次两版问法相同。"+newer,DIM,15)
	else:
		g.line("上版会问    "+older,DIM,15)
		g.line("这版会问    "+newer,MINT,15)
	var actual="改办"+str(row.hearing)+"，" if row.get("hearing") and row.hearing!=row.kind else ""
	g.line("实际结果    "+actual+row.result+("，实收 %d 份粮"%row.qty if row.get("qty") else ""),LIGHT,15)

static func amendment(ui,x,code):
	var g=ui.g
	g.line("第 %d 时    第 %d 版    %s"%[x.t,x.v,x.reason],GOLD,18)
	for reason in x.get("lifted",[]):
		var prior=[]
		for unit in reason.units:prior.append("#%d"%unit)
		g.line("%s。对照 %s。"%[reason.reason,"、".join(prior)],MINT,15)
	g.line("上一次复议的依据",ui.LIGHT,15)
	record_line(ui,x.trigger)
	if not x.rules:g.note("旧的复核条件也能办成事。议会先撤回这套复核办法，等下次有了新证据再议。")
	for item in x.rules:
		g.line(item.mode+"  ·  "+item.when,MINT,16)
		g.note(NOTES[item.mode])
		var labels=[]
		for example in item.basis:labels.append("#%d"%example.unit)
		g.line("本地 %d 件经历符合这一条。近期有 %s。"%[item.n,"、".join(labels)],LIGHT,15)
		if item.avoids:
			var contrast=item.avoids[-1]
			g.line("还查过 #%d 的回执，%s时%s。"%[contrast.unit,contrast.kind,contrast.result],DIM,15)
	subsequent(ui,x)
	if code:
		g.note("在 1024 种假设中，有 %d 种会改变听哪些证词或先听谁。是否采取行动，还要看仓前实况。"%x.changed)
		g.line("改写前",DIM,15)
		g.entry(x.before,82,func(_s):pass).editable=false
		g.line("改写后",MINT,15)
		g.entry(x.code,95,func(_s):pass).editable=false

static func hearing(ui,x):
	var g=ui.g
	var who=ui.actor_name(x.lead)
	g.line("第 %d 时    %s    %s"%[x.t,x.mode,x.result],MINT if x.result=="履约" else GOLD,16)
	g.line("原拟派%s去%s%s。%s。"%[who,ui.clan(x.to),x.kind,x.why],LIGHT,15)
	if x.get("elected"):
		g.line("改推%s。%d 人支持，%d 人反对。"%[ui.actor_name(x.elected),x.yes,x.no],MINT,15)
	elif x.get("instead"):
		g.line("改议%s，去往%s。"%[x.instead,ui.clan(x.other)],LIGHT,15)
	elif x.result=="暂缓":g.line("先等新的消息，十二小时后再查验。" if x.mode=="待访" else "这次先不派人，十二小时以后再商量。",DIM,15)
	if x.get("kindSent")=="探路":g.line("队里只先派了探路人，带回消息还要再议。",DIM,15)
	if x.get("signed"):g.line("%d 时对岸实收 %d 份粮，%d 时带回回执。"%[x.signed.t,x.signed.qty,x.end],MINT,15)
	ui.step_button(x.t,x.home,"去议事处")

static func panel(ui,d):
	var g=ui.g
	var rows=d.get("reform",[])
	link(ui)
	if not rows:
		g.note("先等居民派人出使。有人带回回信或在仓门前被挡下，议会才有证据重新讨论。")
		return
	var focus=rows[0]
	var bar
	for i in rows.size():
		var a=rows[i]
		if int(ui.chosen)==int(a.g):focus=a
	for i in rows.size():
		if i%3==0:bar=g.row(g.body,4)
		var item=rows[i]
		var id=int(item.g)
		ui.small(bar,item.name.left(6),func():ui.show("营造",0,"议程",id),104,2 if id==int(focus.g) else 0)
	g.line("%s    第 %d 版议程"%[focus.name,focus.v],GOLD,20)
	g.line("另选使者 %d 次    改议 %d 次    缓议 %d 次"%[focus.renewed,focus.changed,focus.delayed],LIGHT,16)
	if focus.get("control")=="none":g.line("对照期间只保留议程与档案，不执行新增的复议。",CORAL,15)
	elif focus.get("control")=="freeze":g.line("本分支继续使用当前版本，暂缓后续改写。",CORAL,15)
	var tools=g.row(g.body,4)
	for i in 3:
		var label=["这次怎样做","议程改动","查看程序"][i]
		ui.small(tools,label,func():ui.show("营造",i,"议程",int(focus.g)),105,2 if i==ui.actor else 0)
	if not ui.actor:
		if not focus.stays:
			g.note("还没有改变过原定委托。议会从自己的回执里找相似的失利，再决定什么时候听谁作证。求和、紧急驰援等事照常办理。")
		var recent=focus.stays.duplicate()
		recent.reverse()
		for x in recent:hearing(ui,x)
		g.line("近来的结果",GOLD,17)
		recent=focus.cases.duplicate()
		recent.reverse()
		for x in recent:record_line(ui,x)
	else:
		if not focus.edits:g.note("仍按旧议程办理。本地至少两次相似的失利才会尝试改写，不会直接照抄邻村的办法。")
		if focus.edits:
			g.line("用同一份后来的提议比较两版问法，结果只记实况。# 后面是委托编号。",DIM,15)
			if ui.actor==2:g.line("从上往下发问，判断是否需要改推使者、另议或缓办。",DIM,15)
		var entries=focus.edits.duplicate()
		entries.reverse()
		for item in entries:amendment(ui,item,ui.actor==2)
	ui.small(g.body,"定位  "+focus.name,func():ui.visit(focus.p),0,0)

# A single unbroken history, with two separately paired controls. The map
# overlays only recorded positions while the courier was on this commission.
const ACTS=["仓门前","一封回信","换了人"]

static func locate(ui):
	var d=ui.guide.get("reform")
	if d:
		var t=int(ui.g.state.t)
		for key in d.worlds:
			if ui.g.world==d.worlds[key] and d.views[key].has(str(t)):
				for i in d.scenes.size():
					var scene=d.scenes[i]
					if t>=scene.start and t<=scene.end:return [d,i,t,key]
		if d.get("extra"):
			for key in d.extra.worlds:
				if ui.g.world==d.extra.worlds[key] and d.extra.views[key].has(str(t)):return [d,3,t,key]
	return []

static func move(ui,key,t):
	var d=ui.guide.reform
	ui.gallery.open({"page":"改议","t":int(t),"world":d.worlds[key],"p":d.center,"zoom":1.65})

static func link(ui):
	if locate(ui):ui.small(ui.g.body,"‹  回到送信",func():ui.show("改议"),0,0)

static func paragraph(i,t,key,row):
	if key!="actual":
		if not row.rejected:return "还没有表决。居民、仓储、见闻和议程的前史都相同。这次只让苍松不执行额外的复议。"
		if row.rejected.size()==1:return "议会推举的使者也掌管仓钥匙。谁来给使者批粮？这次委托在自家门前就停了。"
		return "两次委托，两次都没发出粮。仅统计这段时间苍松派往芦苇的委托，别村来访另算。"
	if i==0:
		if t<624:return "苍松有粮。第 558、582 时两次派阿岚去议约，却都没能出仓。阿岚自己拿着仓钥匙。第 594 时，议会决定今后送粮先查一件事。"
		if t<625:return "阿岚又被推举了。议会先问谁能批粮，再让原先的支持者另推一名使者。%d 票支持，%d 票反对，阿苔接下了委托。"%[row.yes,row.no]
		if t<644:return "阿岚留在仓边批粮，阿苔带一份粮向芦苇出发。换到「照原议」，看看同一时刻没有复议会怎样。"
		if t<662:return "芦苇已签收。站在地图外的你看得见这件事，苍松的议会还得等阿苔回来。"
		return "这封回信证实换人送到了粮。若从来不用换人，粮能送到吗？下一次援粮，议会遇到了新证据。"
	if i==1:
		if t<846:return "回到同一段历史。苍松又要给芦苇送粮。这次谁拿着钥匙？"
		if t<866:return "这回阿苔出使，掌仓的是另一人。议会照旧查验，没有换人。"
		if t<896:return "芦苇收下了三份粮。回信还在路上，议会暂时仍会每次复核。"
		if t<897:return "援粮的回信终于到了。既然掌仓人与使者本就不同，这一次不换人也能成。"
		return "议会翻看两次拒发，又对照这次顺利出仓，把「每次先查」缩为「使者也掌仓才查」。点开下方的程序，能看到新增的判断。"
	if t<1122:return "如今仓钥匙交到了阿苔手里。她曾顺利送粮两次，这次还该由她送吗？"
	if t<1123:return "阿苔刚获推举，议会又请居民投票。%d 人支持、%d 人反对。这一次，阿苔守仓，阿岚出使。"%[row.yes,row.no]
	if t<1141:return "换了掌仓人，仍然按职责复议。阿岚带着三份粮向芦苇走去。"
	if t<1160:return "芦苇已收到三份粮。阿岚踏上归途，议会还没看见回执。"
	return "两个掌仓人，先后做过彼此的使者。两版办法碰到兼任都会复核。这次能说明换人后仍然有用，还不能说明第二版比第一版送得更多。"

static func comparison(ui,d,scene,t,key):
	var g=ui.g
	for k in ["actual",scene.get("control","")]:
		if not k:continue
		var row=d.views[k][str(t)]
		var label="苍松复议" if k=="actual" else "照原议"
		var ink=MINT if k=="actual" else CORAL
		g.line("%s    拒发 %d 次    已交付 %d    带回凭据 %d"%[label,row.rejected.size(),row.received,row.signed],ink,15)
	if key!="actual":
		g.note("这里仅停用这次起点以后的额外复议。委托仍要集结、领粮、赶路，其他居民与邻村照常决定。")
	elif scene.has("control"):
		g.line("两路都从本次表决前的第 %d 时出发。"%scene.start,DIM,15)

static func story(ui):
	var g=ui.g
	var c=locate(ui)
	if not c:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	if c[1]==3:
		later(ui,c)
		return
	var d=c[0]
	var i=c[1]
	var t=c[2]
	var key=c[3]
	var scene=d.scenes[i]
	var row=d.views[key][str(t)]
	g.line("谁该去送信",GOLD,22)
	g.line("苍松 → 芦苇    第 %d 时    议程第 %d 版"%[t,row.v],MINT,16)
	var r=g.row(g.body,4)
	for j in 3:
		var at=int(d.scenes[j].start)
		ui.small(r,ACTS[j],func():move(ui,"actual",at),105,2 if j==i else 0)
	if i==2 and d.get("extra"):ui.small(g.body,"另一个村子先听谁？  ›",func():second_move(ui,"revised",d.extra.frames[0]),0,0)
	if scene.has("control"):
		r=g.row(g.body,4)
		ui.small(r,"苍松复议",func():move(ui,"actual",t),160,2 if key=="actual" else 0)
		ui.small(r,"照原议",func():move(ui,scene.control,t),160,2 if key!="actual" else 0)
	for j in scene.frames.size():
		if j%4==0:r=g.row(g.body,4)
		var at=int(scene.frames[j])
		ui.small(r,"%d 时"%at,func():move(ui,key,at),78,2 if t==at else 0)
	g.note(paragraph(i,t,key,row))
	if row.by:
		g.line("%s掌仓    %s出使    %s"%[ui.actor_name(row.clerk),ui.actor_name(row.by),row.stage],LIGHT,16)
	g.line("苍松仓余 %d    本次领粮 %d 份"%[row.stock,row.issued],GOLD,16)
	comparison(ui,d,scene,t,key)
	r=g.row(g.body,4)
	ui.small(r,"看议程与程序",func():ui.show("营造",2,"议程",1),158,2)
	if i<2:ui.small(r,"下一次  ›",func():move(ui,"actual",d.scenes[i+1].start),158,0)
	else:ui.small(r,"‹  最初的议会",func():move(ui,"actual",623),158,0)
	g.note("芦洲水网 753 号世界。三段实况依次发生，中间照常推演。两次对照各自从表决前分开。切换两路看同一时刻的结果。")
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func mark(ui):
	var c=locate(ui)
	if not c:return
	var g=ui.g
	var d=c[0]
	if c[1]==3:
		var u=g.screen(int(d.extra.p))
		var ink=MINT if c[3]=="revised" else CORAL
		g.draw_arc(u,g.zoom*10+4,0,TAU,32,ink,3)
		ui.trial.pin(u+Vector2(0,-56),d.extra.name+"议事处",ink)
		return
	var scene=d.scenes[c[1]]
	var t=c[2]
	var key=c[3]
	var rows=d.views[key]
	var color=MINT if key=="actual" else CORAL
	var path=PackedVector2Array()
	for h in range(int(scene.start),t+1):
		var at=int(rows[str(h)].p)
		if at<0:continue
		var u=g.screen(at)
		if path.is_empty() or path[-1]!=u:path.append(u)
	if path.size()>1:
		g.draw_polyline(path,INK,5,true)
		g.draw_polyline(path,color,2.5,true)
	var p=int(rows[str(t)].p)
	if p>=0:
		g.draw_arc(g.screen(p),g.zoom*7+4,0,TAU,32,color,3)
		ui.trial.pin(g.screen(p)+Vector2(-72,0),ui.actor_name(rows[str(t)].by),color)
	ui.trial.pin(g.screen(int(d.home))+Vector2(66,-16),"苍松",GOLD)
	ui.trial.pin(g.screen(int(d.to))+Vector2(62,10),"芦苇",GOLD)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("谁该去送信"))
	test.expect(g.page=="改议" and g.state.t==623,"before the hearing")
	test.press("644 时")
	await test.until(func():return g.page=="改议" and g.state.t==644,"first gift arrived")
	test.press("照原议")
	await test.until(func():return g.world==ui.guide.reform.worlds.first and g.page=="改议" and g.state.t==644,"paired refusal")
	test.press("一封回信")
	await test.until(func():return g.world==ui.guide.reform.worlds.actual and g.page=="改议" and g.state.t==845,"counterexample")
	test.press("897 时")
	await test.until(func():return g.page=="改议" and g.state.t==897,"rule narrowed")
	test.press("看议程与程序")
	await test.until(func():return g.page=="营造" and test.find_button(g.body,"‹  回到送信")!=null,"local rule and evidence")
	test.expect(ui.actor==2 and ui.chosen==1 and ui.section=="议程","rule view")
	test.press("‹  回到送信")
	test.press("换了人")
	await test.until(func():return g.page=="改议" and g.state.t==1121,"different custodian")
	test.press("1161 时")
	await test.until(func():return g.page=="改议" and g.state.t==1161,"signed receipt")
	test.press("照原议")
	await test.until(func():return g.world==ui.guide.reform.worlds.last and g.page=="改议" and g.state.t==1161,"independent second control")
	if ui.guide.reform.get("extra"):
		var d=ui.guide.reform.extra
		test.press("另一个村子先听谁")
		await test.until(func():return g.world==d.worlds.revised and g.page=="改议" and g.state.t==d.frames[0],"before appeal")
		test.press("再遇")
		await test.until(func():return g.page=="改议" and g.state.t==d.first,"different hearing order")
		test.press("冻结上版")
		await test.until(func():return g.world==d.worlds.frozen and g.page=="改议" and g.state.t==d.first,"old hearing order")
		test.press("结果")
		await test.until(func():return g.page=="改议" and g.state.t==d.end,"actual cost of hearings")

static func second_move(ui,k,t):
	var d=ui.guide.reform.extra
	ui.gallery.open({"page":"改议","t":int(t),"world":d.worlds[k],"p":d.p,"zoom":2.1})

static func later(ui,c):
	var g=ui.g
	var d=c[0].extra
	var t=c[2]
	var key=c[3]
	var current=d.views[key][str(t)]
	g.line("另一个村子先听谁？",GOLD,21)
	g.line("%s    %s    第 %d 时    第 %d 版"%[d.scene,d.name,t,current.v],MINT,16)
	var r=g.row(g.body,4)
	ui.small(r,"继续改写",func():second_move(ui,"revised",t),158,2 if key=="revised" else 0)
	ui.small(r,"冻结上版",func():second_move(ui,"frozen",t),158,2 if key=="frozen" else 0)
	r=g.row(g.body,4)
	for j in 5:
		var at=int(d.frames[j])
		ui.small(r,["原议","二版","三版","再遇","结果"][j],func():second_move(ui,key,at),62,2 if t==at else 0)
	var ids=[]
	for n in d.basis:ids.append("#%d"%n)
	g.note("这是另一个世界。村里换过使者，还是两次空手而归。翻出 %s 的回报，议会发现还有一件事该先问。"%"、".join(ids))
	g.line("第 %d 版    "%d.old+" → ".join(d.order),CORAL,16)
	if t>=d.t:
		g.line("第 %d 版    "%d.new_v+" → ".join(d.new_order),MINT,16)
		g.note(d.explain+"。分印是把掌仓和出使分给两个人。复信是打听上次空返后，对岸有没有新消息。")
	if t>=1326:
		g.line("第 3 版    "+str(d.third),GOLD,16)
		g.note("第 57 号委托又在仓前停发。第三版改看消息新旧和委托类型。即使使者和掌仓人不同也能复核。")
	if t>=d.first:
		g.line("%d 时    又推举%s去%s%s"%[d.first,current.who,ui.clan(current.to),current.kind],GOLD,16)
		for k in ["revised","frozen"]:
			var a=d.views[k][str(t)]
			var label="继续改写" if k=="revised" else "冻结上版"
			var decision="先探路" if a.sent=="探路" else "去领粮"
			g.line("%s    %s"%[label,decision+("    "+str(a.result) if decision!=a.result else "")],MINT if k=="revised" else CORAL,16)
			if t==int(d.end):g.line("凭回执确认的粮食 %d 份    公差 %d 人时"%[a.received,a.service],DIM,15)
		if t==int(d.end):
			g.note("第三版查出掌仓人不在，改议易物。探路人带回了消息，没带回送粮凭据。六天里两边都没确认新的送粮，继续改写这一路反而多用了 12 人时。")
		else:
			g.note("旧议照常去领粮。第三版问了仓前情况，当下没人能批粮，居民转而商量易物，先派人探路。")
	ui.small(g.body,"看此时的议程与程序",func():ui.show("营造",2,"议程",int(d.id)),0,2)
	g.note("两路都照常议事。一路允许继续改写议程，另一路在第 %d 版停笔。其他聚落各自演化。"%d.old)
	r=g.row(g.body,4)
	ui.small(r,"‹  回到苍松",func():move(ui,"actual",1161),158,0)
	ui.small(r,"返回亲历河谷",ui.gallery.back,158,0)
	g.queue_redraw()
