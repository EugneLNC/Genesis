extends RefCounted

const Customs=preload("res://customs.gd")
const Entrepot=preload("res://entrepot.gd")
const MarketSites=preload("res://market_sites.gd")
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")
const INK=Color("122437")
const GOODS={"stock":"粮","wood":"木","stone":"石"}

static func bundle(v):
	var parts=[]
	for k in GOODS:
		if v.get(k,0)>0:parts.append("%d%s"%[v[k],GOODS[k]])
	return "、".join(parts) if parts else "无"

static func journal(ui,d):
	var g=ui.g
	var s=d.get("markets")
	if not s:return
	var chapter=ui.guide.get("caravans")
	if chapter and chapter.worlds.values().any(func(id):return int(id)==int(g.world)):
		ui.small(g.body,"‹  回到阿栗换石",func():ui.show("行商"),0,0)
	Customs.link(ui)
	Entrepot.link(ui)
	g.line("商路与地方收支",GOLD,20)
	g.line("发车 %d    换货归仓 %d    未带回新货 %d"%[s.sent,s.returned,s.failed],LIGHT,16)
	g.line("已结委托 %d 人时    整车货损 %d 次    未发车 %d 次"%[s.hours,s.lost,s.cancelled],DIM,15)
	var nav=g.row(g.body,4)
	var choices=["行商","各仓","复盘"]
	if s.get("customs"):choices.append("转口")
	if s.get("exchange"):choices.append("市集")
	var page=clampi(int(ui.chosen),0,choices.size()-1)
	for n in choices.size():
		ui.small(nav,choices[n],func():ui.show("营造",0,"商路",n),[104,78,62][choices.size()-3],2 if page==n else 0)
	match page:
		1:stores(ui,s)
		2:review(ui,s)
		3:Customs.trade(ui,d)
		4:Entrepot.journal(ui,d)
		_:trips(ui,d,s)
	g.queue_redraw()

static func locate(ui,s,entry):
	s.highlight=entry.m
	var path=entry.path
	var center=int(path[path.size()>>1]) if path else int(entry.home)
	ui.visit(center)
	ui.g.queue_redraw()

static func trips(ui,d,s):
	var g=ui.g
	g.line("地图按第 %d 时的账册标线。点「看路径」可切换车队。"%d.t,DIM,15)
	if not s.active and not s.rows:
		g.note("还没有商队上路。营地要先遇到别处来的人，商量好留多少自用，再找到愿意走一趟的人。")
		ui.small(g.body,"去看各地仓储  ›",func():ui.show("营造",0,"商路",1),0,0)
	for a in s.active:
		g.line("#%d  %s → %s    %s"%[a.m,ui.clan(a.from),ui.clan(a.to),a.stage],GOLD,17)
		g.line("%s带队    车上 %s    已用 %d 人时"%[ui.actor_name(a.lead),bundle(a.cargo),a.hours],LIGHT,15)
		if a.unloaded:g.line("对岸已收 %d%s，家乡尚未收到回货。"%[a.unloaded,GOODS[a.payment]],MINT,15)
		else:g.line(a.reason,DIM,15)
		var tools=g.row(g.body,4)
		ui.small(tools,"看路径",func():locate(ui,s,a),102,0)
		ui.small(tools,"车队位置",func():ui.visit(a.here),104,0)
		ui.small(tools,"看领队",func():ui.visit_person(a.lead),102,0)
	if s.rows:g.line("近来的回执与损失",GOLD,18)
	for a in s.rows:
		var color=MINT if a.got>0 else CORAL
		g.line("#%d  %s → %s    %s"%[a.m,ui.clan(a.from),ui.clan(a.to),a.status],color,17)
		var sent="带出 %d%s"%[a.sent,GOODS[a.payment]]
		var received="带回 %d%s"%[a.got,GOODS[a.want]]
		if a.returned and not a.got:received="原货退回 %d%s"%[a.returned,GOODS[a.payment]]
		if a.sent:g.line(sent+"    "+received,LIGHT,16)
		if a.returned and a.got:g.line("拆单实付 %d%s，另有 %d%s 随车退回。"%[a.unloaded,GOODS[a.payment],a.returned,GOODS[a.payment]],MINT,15)
		if a.get("hand"):g.line("只需一人就挑得动，是否结伴由队伍自己定。",DIM,15)
		if a.get("bulletin"):g.line("动身前听说对方愿卖 %d%s，消息来自第 %d 时。"%[a.bulletin.n,GOODS[a.want],a.bulletin.t],DIM,15)
		if a.get("notice"):g.line("第 %d 时问到可再换的货    %s"%[a.notice.t,bundle(a.notice.left)],GOLD,15)
		if a.unloaded and not a.got:g.line("对岸已收货，回程途中失货。",CORAL,15)
		if not a.got:g.line(a.report,DIM,15)
		if a.get("promiseState"):g.line("上次凭据 #%d    %s"%[a.promise,a.promiseState],MINT if a.promiseState=="兑现" else CORAL,15)
		if a.get("nextQuote"):g.line("对岸另许下一趟一份换一份，期限到第 %d 时。"%a.nextQuote.expires,DIM,15)
		g.line("占用 %d 人时    排队 %d 人时    干粮净支 %d"%[a.hours,a.wait,a.rations],DIM,15)
		if a.get("quote"):g.line("出发底价 %d%s    对岸报价 %d%s"%[a.quote.asked,GOODS[a.want],a.quote.quoted,GOODS[a.want]],LIGHT,15)
		if a.get("start") and a.get("finish") and a.sent:
			g.line("主仓装车前  "+bundle(a.start)+"\n归仓后  "+bundle(a.finish)+"  ·  含同期收支",DIM,15)
		var buttons=g.row(g.body,4)
		ui.small(buttons,"看路径",func():locate(ui,s,a),102,0)
		if a.get("barter"):ui.small(buttons,"成交 %d 时"%a.barter.t,func():ui.moment(a.barter.t,a.p),105,0)
		ui.small(buttons,"回看 %d 时"%a.t,func():ui.moment(a.t,a.home),105,0)

static func stores(ui,s):
	var g=ui.g
	var focus=MarketSites.show(ui,s)
	if not s.places:g.line("当前没有可查的主仓。",DIM,15)
	elif not focus:g.line("主仓按现存量议价。采收记录来自近 96 小时仓边最近 32 次实际收获，收获尚需交存。",DIM,15)
	for a in s.places:
		if focus and focus.id!=a.id:continue
		g.line(a.name+"    ·    "+ui.address(a.p),g.clan_color(a.id),18)
		g.line("现有   "+bundle(a.stock),LIGHT,17)
		g.line("留用   "+bundle(a.floor)+"    距备足还差   "+bundle(a.gap),DIM,15)
		if a.work:g.line("留用的材料中包括"+a.work+"所需。",GOLD,15)
		for k in GOODS:
			if a.units[k]>0:g.line("采得 %d%s    最近一次在%s"%[a.units[k],GOODS[k],a.land[k]],DIM,15)
		g.line("商贸实收  "+bundle(a.received)+"    实付  "+bundle(a.out),MINT,15)
		for e in a.imports:
			g.line("%d 份外来%s中，%d 份来自%s。"%[e.total,GOODS[e.k],e.n,ui.clan(e.id)],LIGHT,15)
			ui.bar_chart(e.n,e.total,"e9b460" if e.n*4>=e.total*3 else "72d2ac")
		if a.open:g.line("发出未见回执 %d 单"%a.open,GOLD,15)
		for v in a.get("notices",[]).slice(-3):
			g.line("第 %d 时在%s问到    可换 %s"%[v.t,ui.clan(v.id),bundle(v.left)],GOLD,15)
			g.line("商队 #%d 带回的口信，沿用至第 %d 时。对方未预留货物。"%[v.m,v.t+96],DIM,14)
		for v in a.quotes.slice(-2):
			g.line("%s的凭据 #%d    1%s 换 1%s    第 %d 时到期"%[ui.clan(v.id),v.m,GOODS[v.payment],GOODS[v.want],v.expires],GOLD,15)
		for v in a.promises.slice(-2):
			g.line("第 %d 时  ·  %s的凭据 #%d    %s"%[v.t,ui.clan(v.id),v.source,v.result],MINT if v.result=="兑现" else CORAL,15)
		ui.small(g.body,"定位"+a.name+"粮仓  ›",func():ui.visit(a.p),0,0)
	g.line("收支和来源按近 192 小时最近 32 笔实际交换计算。回货未到前，家乡的收支里还没有这笔交易。",DIM,15)
	g.line("凭据只许下一次当面交换，不会提前留货。有人缺粮或仓法改了，承诺也可能落空。",DIM,15)

static func review(ui,s):
	var g=ui.g
	g.line("修订 %d 次    改变议案 %d 次"%[s.revisions,s.changed],MINT,17)
	g.line("对照同一次议事，去掉当地学来的换货条款，看原先会提哪一案。能否成行还要看人手、表决和库存。",DIM,15)
	if not s.decisions:g.line("还没有改变选择的议案。",LIGHT,16)
	for a in s.decisions.slice(0,4):
		g.line("%s  ·  第 %d 时    第 %d 版"%[ui.clan(a.g),a.t,a.v],GOLD,17)
		g.line("原议   "+a.before,DIM,15)
		g.line("改为   "+a.after,MINT,16)
		var proof=[]
		for m in a.proof:proof.append("#%d"%m)
		g.line("依据 "+ "、".join(proof)+"    "+a.reason,LIGHT,15)
		ui.step_button(a.t,a.p,"看议事地点")
	for a in s.places:
		if not a.methods:continue
		g.line(a.name+"在用的条款    ·    第 %d 版"%a.edition,GOLD,17)
		for clause in a.methods:
			g.line(clause.note+"。",LIGHT,15)
			g.line("依据商队 #%d    第 %d 时到期"%[clause.m,clause.until],DIM,14)
	g.line("修订记录",GOLD,18)
	for a in s.edits:
		g.line("%s · 第 %d 版    依据商队 #%d"%[ui.clan(a.g),a.v,a.m],LIGHT,16)
		g.line(a.reason+"。"+a.note+"。",DIM,15)
		if a.replaced:g.line("撤下旧条款    "+"、".join(a.replaced),CORAL,15)
		ui.step_button(a.t,a.p,"定位"+ui.clan(a.g))
	if not s.edits:g.line("要等亲历者回报，或委托到期仍未见回执，才会修订。",DIM,15)

static func draw(ui,d):
	if not d or not d.get("markets") or d.get("world",ui.g.world)!=ui.g.world:return
	var g=ui.g
	var s=d.markets
	if ui.chosen==1 and MarketSites.draw(ui,s):return
	if ui.chosen>=4 and s.get("exchange"):
		Entrepot.draw(ui,d)
		return
	if ui.chosen==3 and s.get("customs"):
		Customs.draw_trade(ui,s)
		return
	var focus=null
	for a in s.active+s.rows:
		if a.m==s.get("highlight",-1) or (focus==null and a.path):focus=a
	var taken=[]
	if focus:
		var path=focus.path
		var color=GOLD if focus.has("stage") else MINT if focus.got>0 else CORAL
		for i in range(1,path.size()):
			var origin=g.screen(int(path[i-1]))
			var destination=g.screen(int(path[i]))
			if origin.distance_to(destination)>17*g.zoom:continue
			g.draw_line(origin,destination,INK,6)
			g.draw_line(origin,destination,color,3)
		if path:
			var last=g.screen(int(path[-1]))
			g.draw_circle(last,7,INK)
			g.draw_circle(last,4,color)
			g.map_tag(last+Vector2(0,42),"#%d    %s"%[focus.m,focus.get("stage",focus.get("status",""))],color,taken)
	for a in s.places:
		var pt=g.screen(int(a.p))
		if not g.get_viewport_rect().has_point(pt):continue
		var tone=CORAL if a.stock.stock<a.floor.stock else MINT
		g.draw_arc(pt,clampf(g.zoom*7,7,26),0,TAU,28,INK,5)
		g.draw_arc(pt,clampf(g.zoom*7,7,26),0,TAU,28,tone,2)
		g.map_tag(pt-Vector2(0,40),"%s   粮%d 木%d 石%d"%[a.name,a.stock.stock,a.stock.wood,a.stock.stone],tone,taken)
