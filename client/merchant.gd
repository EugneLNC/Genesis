extends RefCounted

const GOODS = {"stock":"粮","wood":"木","stone":"石"}

static func use_text(ui,x):
	var batch="第 %d 时，%s送来的 #%d 车%s"%[x.arrival,ui.clan(x.partner),x.m,GOODS[x.material]]
	var use="%s领用"%x.actor if x.kind=="居民取用" else "%s（%s）"%[x.actor,x.kind]
	var note="调粮或赈济，单记救急。" if x.aid else x.get("why","前手货源未核实")+"，不计入经济成绩。"
	return "%s入仓。第 %d 时，%s，用去 %d 份。%s"%[batch,x.t,use,x.n,"" if x.ok else note]

static func economy(ui,d):
	var g=ui.g
	g.line("当代实收 %d 份，确认用掉 %d 份普通易货，互补供养 %d 期。"%[d.volume,d.used,d.supplied],ui.MINT,15)
	g.line("按入仓先后核销。居民领食、制成矛、工程落成才算用货。调粮、守约、退货和回流另记。",ui.DIM,15)
	g.line("守住三期供养，再实际用掉 19 份普通易货，或有三期由不同居民交粮、交木石并用上换来的货。同车只抵一期。",ui.DIM,15)
	for x in d.usage.slice(-2):
		g.line(use_text(ui,x),ui.MINT if x.ok else ui.DIM,15)
static func itinerary(ui,x):
	if not x:return "暂时不派车"
	if not x.get("want"):return "改议"+x.kind
	var pledge="，带着 #%d 的约"%x.promise if x.promise else ""
	return "去%s，拿 %d%s换%s%s"%[ui.clan(x.to),x.n,GOODS[x.pay],GOODS[x.want],pledge]

static func proof_source(ui,e):
	var g=ui.g
	var row=g.row(g.body,4)
	var label=g.line("旧\n"+e.previous+"\n\n新\n"+e.code,ui.DIM,14)
	if label is Label:
		label.visible=false
		ui.small(row,"展开或收起采购程序",func():label.visible=not label.visible,0,0)

static func terms(ui,x):
	var g=ui.g
	g.line("第 %d 时，商队第 %d 版判断改变了首选。"%[x.t,x.version],ui.MINT,16)
	g.line("原议    "+itinerary(ui,x.before),ui.LIGHT,15)
	g.line("改议    "+itinerary(ui,x.after),ui.GOLD,15)
	var route=x.x
	var eta="上次经过%s，估计要走 %d 时。"%[route.via,route.eta] if route.road else "还没走过，按距离至少要 %d 时。"%route.eta
	g.line("账面缺 %d 份%s。%s"%[route.need,GOODS[route.want],eta],ui.DIM,15)
	if route.pledged:g.line("货约还剩 %d 时。"%route.due,ui.DIM,15)
	if x.get("result"):
		var y=x.result
		g.line("#%d 归来，用了 %d 人时、%d 粮，带回 %d 份%s。"%[y.m,y.hours,y.rations,y.got,GOODS[x.after.want]],ui.MINT if y.got else ui.CORAL,15)
		if x.get("use"):
			g.line("确认用掉 %d 份，仍在仓 %d 份。"%[x.use.used,x.use.held],ui.DIM,15)
	elif x.get("sent"):g.line("第 %d 时，#%d 装车，尚无归仓凭据。"%[x.sent.at,x.sent.m],ui.DIM,15)
	else:g.line("这是议事前的取舍，还没有相应的装车凭据。",ui.DIM,15)

static func journal(ui,d,id):
	var g=ui.g
	var a
	for b in d.markets.get("places",[]):
		if b.id==id:a=b.get("merchant");break
	if not a:return
	g.line("货到以后",ui.GOLD,18)
	if a.totals:
		var f=a.totals
		g.line("累计收货 %d 份    用掉 %d    计入经济 %d"%[f.trade,f.used,f.eligible],ui.MINT,15)
		if f.loop:g.line("其中 %d 份曾经从本地运出，回流后不重复记功。"%f.loop,ui.DIM,15)
		if f.aid:g.line("另收援粮 %d 份    已确认居民领食 %d 份"%[f.aid,f.relief],ui.LIGHT,15)
		for x in a.lots.slice(-3):
			var source="调粮" if x.aid else "换货"
			g.line("#%d  %s  %s送来 %d%s    在仓 %d    领用 %d"%[x.m,source,ui.clan(x.partner),x.n,GOODS[x.material],x.held,x.used],ui.LIGHT,14)
		if a.usage:g.line(use_text(ui,a.usage.back()),ui.MINT,15)
		g.line("按入仓先后核销。转卖、材料在建、出行带走的干粮另记，暂不算用掉。",ui.DIM,14)
	if a.decisions:terms(ui,a.decisions.back())
	if a.changes:
		var e=a.changes.back()
		g.line("第 %d 时    采购第 %d 版    %s"%[e.t,e.v,e.act],ui.GOLD,16)
		g.line("核对 #%d 车，%s。"%[e.m,e.why],ui.LIGHT,15)
		proof_source(ui,e)
static func frame(ui):
	if not ui.get("guide"):return []
	var runs=ui.guide.get("entrepot",{}).get("purchases",{}).get("runs",{})
	for key in runs:
		var r=runs[key]
		var at=str(int(ui.g.state.t))
		if int(ui.g.world)==int(r.world) and r.views.has(at):return [key,r.views[at]]
	return []

static func link(ui):
	if frame(ui):ui.small(ui.g.body,"‹  回到阿安改买粮",func():ui.show("行价"),0,0)

static func go(ui,key,t):
	var r=ui.guide.entrepot.purchases.runs[key]
	var x=r.views[str(int(t))]
	ui.gallery.open({"page":"行价","world":r.world,"t":int(t),"p":x.here,"zoom":1.65})

static func account(x,once):
	match int(x.t):
		0:return "苍松和芦苇隔着一段密林。先看两车石头怎么进了苍松的仓，再看商队会不会照旧买下第三车。"
		407:return "阿安后来想买的石头，仓里其实已经有了。第 10 车拿粮换了一份，第 14 车又拿木头换了一份。后者曾从苍松运出，回流后不再算新增财富。"
		420:return "第 10 车石料已躺了 96 小时。商队先记下一条窄规矩。手里有旧货，又不急着开工，先别再拿粮去芦苇换石。"
		503:return "换成木头付款，石头还是整整 96 小时没人领。第二份回执让商队删掉了“只限用粮付款”的条件。下一次准备拿木头换石时，这条判断也会生效。"
		647:return "两边这一刻的存档完全相同。苍松有 2 份石料，比想存的少一份。只在下一小时，让其中一边忽略商队学到的办法。"
		648:
			if once:return "这一次暂时搁下商队的经验，议定拿一木换一石。人选还是阿安，目的地还是芦苇。"
			return "原议让阿安拿一木换一石。两批旧石还没用完，商队提议改换粮。先前有人走过密林，估计到柜要 22 小时。"
		649:return "阿安领出一份木料。两边带的东西一样。从现在起，两边都照常采纳商队的判断。"
		670:
			if once:return "芦苇柜前的人不肯动用自家的石料。阿安只好把原来的木头带回去。"
			return "走到柜前，果然过了 22 小时。芦苇收下木料，阿安带着粮食回去。苍松还没人能领这份粮。"
		690:
			if once:return "同样花了 43 人时。木料退回原仓，货没丢，也没换到想要的石料。"
			return "阿安归来，粮食入仓。账面多了一份进口货，要等人真正领去吃，才算用上。"
		700:
			if once:return "这一趟没有换回粮食。此刻苍松公仓里一份也不剩。另一边的仓库还有一份。"
			return "第 24 车换来的粮，按入仓先后记给了阿枫。领用后公仓还剩一份。看看同一时刻，照旧买石的那边怎样了。"
		_:return "此刻两边的公仓相差五份粮。第 24 车只运回一份，其余差距还有后续活动的影响。若让商队一直改主意，会怎样？"

static func story(ui,pair,back):
	var g=ui.g
	var key=pair[0]
	var x=pair[1]
	var once=key=="once"
	var t=int(x.t)
	var d=ui.guide.entrepot.purchases
	var run=d.runs[key]
	g.line("阿安改买粮",ui.GOLD,22)
	g.line("草原 916    第 %d 时    %s"%[t,"仅第 648 时照旧" if once else "照商队学来的办法"],ui.DIM,15)
	var row
	for i in run.hours.size():
		if i%4==0:row=g.row(g.body,4)
		var at=int(run.hours[i])
		ui.small(row,"%d 时"%at,func():go(ui,key,at),78,2 if at==t else 0)
	g.note(account(x,once))
	var other="learned" if once else "once"
	if d.runs[other].views.has(str(t)):
		ui.small(g.body,"同刻看改买粮" if once else "同刻看照旧买石",func():go(ui,other,t),0,2)
	g.line("%s公仓    %d 粮   %d 木   %d 石"%[x.buyer,x.stock,x.wood,x.stone],ui.MINT,16)
	if t in [407,420,503,647,648,649]:
		g.line("第 10 车还剩 %d 石    第 14 车还剩 %d 石"%[x.held[0],x.held[1]],ui.LIGHT,15)
	if x.wanted:
		g.line("#24    %s赴%s求%s    %s"%[x.actor,x.seller,GOODS[x.wanted],x.stage],ui.GOLD,16)
		if x.hours:g.line("耗费 %d 人时    %d 份路粮"%[x.hours,x.rations],ui.DIM,15)
	if x.used:g.line("第 %d 时    %s领走一份粮"%[x.used,x.who],ui.MINT,15)
	if x.edit and t<=649:
		g.line("第 503 时    两份回执改变了采购办法",ui.LIGHT,15)
		proof_source(ui,x.edit)
	if t==710:
		g.line("另看三张地图，连续推演 1200 小时",ui.GOLD,17)
		g.line("每张地图都从头对照。一边只记账，另一边还采纳改议。以下是三局合计。",ui.DIM,15)
		g.line("可核实用货    %d → %d 份"%[d.before.ordinaryUsed,d.after.ordinaryUsed],ui.MINT,15)
		g.line("互补供养    %d → %d 期"%[d.before.supplied,d.after.supplied],ui.CORAL,15)
		g.line("饥饿    %d → %d 人时"%[d.before.hungryHours,d.after.hungryHours],ui.CORAL,15)
		g.line("每小时统计饱食低于 30 的人数。另两张地图的三项数据都没变，差异来自这一张草原。",ui.DIM,14)
	ui.small(g.body,"翻开苍松的账本",func():ui.show("营造",0,"商路",5),0,0)
	ui.small(g.body,"回到两份木料",back,0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func check(test):
	var g=test.g
	var ui=g.rivers
	var runs=ui.guide.entrepot.purchases.runs
	test.press("阿安改买粮")
	await test.until(func():return g.page=="行价" and g.world==runs.learned.world and g.state.t==503,"two loads in storage")
	test.expect(frame(ui)[1].edit.proof.size()==2,"two invoices broaden the rule")
	test.press("648 时")
	await test.until(func():return g.state.t==648,"the grain vote")
	test.expect(frame(ui)[1].wanted=="stock","grain order")
	test.press("同刻看照旧买石")
	await test.until(func():return g.world==runs.once.world and g.state.t==648,"one decision disabled")
	test.expect(frame(ui)[1].wanted=="stone","stone order")
	test.press("690 时")
	await test.until(func():return g.state.t==690,"stone refused")
	test.expect(frame(ui)[1].returned==1,"wood returned")
	test.press("同刻看改买粮")
	await test.until(func():return g.world==runs.learned.world and g.state.t==690,"grain received")
	test.expect(frame(ui)[1].arrived==690 and not frame(ui)[1].used,"arrival is not yet use")
	test.press("700 时")
	await test.until(func():return g.state.t==700,"grain used")
	test.expect(frame(ui)[1].used==700,"resident took food")
	test.press("回到两份木料")
	await test.until(func():return g.world==ui.guide.entrepot.world and g.state.t==499,"return from the purchasing comparison")
