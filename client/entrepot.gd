extends RefCounted
const Attainment=preload("res://attainment.gd")
const Merchant=preload("res://merchant.gd")
const Pickup=preload("res://pickup.gd")

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")
const INK=Color("122437")
const GOODS={"stock":"粮","wood":"木","stone":"石"}

static func lots(v):
	var parts=[]
	for k in GOODS:
		if v.get(k,0)>0:parts.append("%d%s"%[v[k],GOODS[k]])
	return "、".join(parts) if parts else "暂无"

static func locate(ui,s):
	var choices=s.groups
	if not choices:return {}
	var latest=choices[0]
	var recent=-1
	for x in choices:
		if int(x.id)==ui.chosen-4:return x
		for o in x.sales:
			if o.t>recent:
				recent=o.t
				latest=x
	return latest

static func switch(ui,x):
	ui.visit(x.p)
	ui.show("营造",0,"商路",4+int(x.id))

static func shipment(ui,x,o):
	var g=ui.g
	var f=o.forward
	var accent=MINT if o.done else (CORAL if o.get("closed") else GOLD)
	g.line("#%d   %s → %s → %s"%[o.m,ui.clan(f.source),x.name,ui.clan(f.from)],accent,17)
	g.line("第 %d 时听说有%s，第 %d 时的买主还缺%s。"%[f.sourceAt,GOODS[f.item],f.buyerAt,GOODS[f.item]],DIM,14)
	g.line("预计   %d%s换%d%s，再送%d%s换%d%s"%[f.n,GOODS[f.pay],f.inbound,GOODS[f.item],f.pass,GOODS[f.item],f.out,GOODS[f.earn]],LIGHT,15)
	if o.get("change"):
		var x2=o.change
		g.line("%d 时换了主意。%s的第 %d 时行情更划算，改送 %d%s 求 %d%s。"%[x2.at,ui.clan(x2["from"]),x2.priceAt,x2.qty,GOODS[o.want],x2.got,GOODS[o.pay]],MINT,15)
	var a=o.get("buy",{})
	var b=o.get("sell",{})
	if a.has("end"):
		g.line("%d 时    %s从%s带回 %d%s"%[a.end,ui.actor_name(a.person),ui.clan(a.id),a.n,GOODS[o.want]],MINT if a.n else CORAL,15)
	if b.get("at"):
		if b.get("pickup"):g.line("%d 时    买主到仓前取货"%b.at,LIGHT,15)
		else:g.line("%d 时    %s领出 %d%s 去%s"%[b.at,ui.actor_name(b.person),b.send,GOODS[o.want],ui.clan(b.id)],LIGHT,15)
		if b.get("parallel") and b.parallel.together:
			g.line("#%d 队还在外%s，留在家的人另议了这趟买卖。"%[b.parallel.m,b.parallel.kind],MINT,14)
	if o.get("closed"):
		g.line("%d 时    %s"%[o.closed,o.reason],accent,15)
		g.line("预估 %+.2f    结算 %+.2f    %d 人时"%[f.margin,o.profit,o.hours],MINT if o.profit>0 else CORAL,15)
	else:g.line(o.phase+"    回款归仓才核算。",GOLD,15)
	var bar=g.row(g.body,4)
	ui.small(bar,"货源",func():ui.visit(a.get("p",x.p)),96,0)
	ui.small(bar,"中转",func():ui.visit(x.p),96,0)
	ui.small(bar,"主顾",func():ui.visit(o.p),96,0)

static func journal(ui,d):
	var g=ui.g
	var s=d.markets.exchange
	var x=locate(ui,s)
	if not x:
		g.note("仓前有人才会张贴余货与需求。人们在路上相遇，再把外地的价单带回来。")
		return
	var r=g.row(g.body,4)
	for j in s.groups:ui.small(r,j.name,func():switch(ui,j),104,2 if j.id==x.id else 0)
	var totals=s.get("totals")
	if totals:
		g.line("三地转卖    已发 %d    货到中转 %d    回款 %d"%[totals.started,totals.ready,totals.returned],MINT,16)
		if totals.get("concurrent") or totals.get("redirected"):
			g.line("与另一队同时在外 %d 车    到仓后改了买卖 %d 车"%[totals.get("concurrent",0),totals.get("redirected",0)],LIGHT,15)
		g.line("账本显示主动比过两地价单才出发的委托。来客直接求货另见「转口」。",DIM,14)
	g.line(x.name+"的集市",GOLD,19)
	Merchant.journal(ui,d,x.id)
	if x.post:
		g.line("第 %d 时   余 %s    求 %s"%[x.post.t,lots(x.post.spare),lots(x.post.needs)],LIGHT,15)
	for o in x.sales:shipment(ui,x,o)
	if x.get("renewal"):review(ui,x.renewal)
	if not x.sales:
		if x.offers:
			var f=x.offers[0]
			g.line("上次比较    "+ui.clan(f.source)+"的"+GOODS[f.item]+"运往"+ui.clan(f.from),LIGHT,16)
			g.line("第 %d 时估计两程余 %+.2f。还要议事、凑齐人手与货物。"%[f.t,f.margin],DIM,14)
		else:g.note("还没找到能接上的两家。要有余货、有人愿买，算过路程还划算，才会有人提议绕路。")
	g.line("来往消息",GOLD,18)
	for sign in x.signs:
		g.line("%s   第 %d 时    %s   信用 %+.0f"%[ui.clan(sign.id),sign.t,sign.channel,sign.trust],MINT,16)
		g.line("%d 时听到    余 %s    求 %s"%[sign.heard,lots(sign.spare),lots(sign.needs)],LIGHT,15)
		if sign.get("site"):ui.small(g.body,"去看发现路牌的地方",func():ui.visit(sign.site),0,0)
	if not x.signs:g.line("没有仍在时限内的价单。",DIM,15)
	g.line("消息使用原来的日期，只报三份以内。信用按最近的柜前回执计算，交了货却在途中丢失，不能归咎卖主。",DIM,14)
	if x.legs:g.line("价格与信用",GOLD,17)
	for a in x.legs:
		var text="符合预期" if a.kept else ("未按旧价成交" if a.broken else "无法核对")
		g.line("#%d   %s    %s    带回 %d%s"%[a.m,ui.clan(a.id),text,a.n,GOODS[a["get"]]],CORAL if a.broken else LIGHT,15)
		if a.preferred:g.line("老主顾凭先前两次实付，按较好的旧价多换到一份。",MINT,14)
	for edit in x.edits:
		g.line("议价第 %d 版    %s    据 #%d"%[edit.v,edit.act,edit.m],GOLD,16)
		g.line("%d 时    %s"%[edit.t,edit.why],LIGHT,15)
		g.line("原先    "+edit.old,DIM,14)
		g.line("改用    "+edit.code,MINT,14)
	for a in x.actions:
		g.line("第 %d 时    %s的%s议案    %s"%[a.t,ui.clan(a.id),GOODS[a["get"]],a.act],DIM,14)
	if x.trips:g.line("出门找买卖",GOLD,17)
	for trip in x.trips:
		g.line("%s向%s打听%s    %d 时%s"%[ui.actor_name(trip.id),trip.dir,GOODS[trip.need],trip.t,trip.why],LIGHT,15)
	for a in x.shifts:
		g.line("%d 时    %s原想向%s，读了上次经历，改往%s。"%[a.t,ui.actor_name(a.who),a.from,a.to],MINT,15)
	if x.search:
		g.line("探访第 %d 版    %d 时"%[x.mapV,x.search.t],GOLD,16)
		g.line("方向 0 对应东，顺时针每次转 45°。新消息能推翻旧的避让办法。",DIM,14)
		g.line(x.search.code,DIM,14)
	ui.step_button(d.t,x.p,"定位"+x.name+"集市")

static func itinerary(ui,row):
	if not row:return "暂缓换货"
	return "去%s拿 %d%s 换%s"%[ui.clan(row.to),row.n,GOODS[row.pay],GOODS[row["get"]]]

static func review(ui,r):
	var g=ui.g
	g.line("这趟生意，哪里没算对？",GOLD,18)
	g.line("每趟按出发地当时的价格折算，扣掉交出的货、路上的人时和口粮。转卖要把两趟合起来另看。",DIM,14)
	for d in r.decisions:
		g.line("%d 时    %s    第 %d 版改了首选"%[d.t,d.act,d.v],MINT,16)
		g.line("原议    "+itinerary(ui,d.before),LIGHT,15)
		g.line("改议    "+itinerary(ui,d.after),LIGHT,15)
		if d.get("result"):
			var b=d.result
			g.line("%d 时    #%d 归仓 %d%s    单趟 %+.2f"%[b.t,d.dispatched.m,b.got,GOODS[d.after["get"]],b.net],MINT if b.net>0 else CORAL,15)
		elif d.get("dispatched"):g.line("%d 时，商队 #%d 已出发。"%[d.dispatched.t,d.dispatched.m],GOLD,14)
		else:g.line("这是议事前的取舍，还没有相应的发车回执。",DIM,14)
	if r.enquiry and r.enquiry.get("started"):
		var e=r.enquiry
		g.line("%d 时，%s亲自去问%s的%s还有没有余量。"%[e.started,ui.actor_name(e.by),ui.clan(e.id),GOODS[e["get"]]],MINT,15)
	for edit in r.edits:
		g.line("第 %d 版    据 #%d 归来后的账目"%[edit.v,edit.m],GOLD,16)
		g.line("%d 时    %s。%s。"%[edit.t,edit.why,edit.act],LIGHT,15)
		g.line("原先    "+edit.old,DIM,14)
		g.line("改用    "+edit.code,MINT,14)
	if r.v:
		if r.active:g.line("仍有 %d 条办法在用。新回执能推翻旧约。"%r.active.size(),DIM,14)
		else:g.line("旧办法已不再适用。",DIM,14)
	for e in r.entries:
		g.line("#%d    %s    %d 人时    单趟 %+.2f"%[e.m,ui.clan(e.facts.id),e.hours,e.net],MINT if e.net>=0 else CORAL,15)
		var planned="还没有价单" if e.expected==null else "原估 %d%s"%[e.expected,GOODS[e.facts["get"]]]
		g.line("%s    实收 %d%s    路费折 %.2f"%[planned,e.got,GOODS[e.facts["get"]],e.freight],DIM,14)
		if e.facts.withdrawn:g.line("原来第 %d 时的求购，已被 %d 时带回的价单改过。"%[e.first,e.received],GOLD,14)

static func draw(ui,d):
	var g=ui.g
	var x=locate(ui,d.markets.exchange)
	if not x:return
	var taken=[]
	if x.sales:
		var o=x.sales[0]
		for key in ["buy","sell"]:
			var leg=o.get(key)
			if not leg:continue
			var path=leg.get("path",[])
			for a in d.markets.active:
				if a.m==leg.m:path=a.path
			for i in range(1,path.size()):
				var a=g.screen(int(path[i-1]))
				var b=g.screen(int(path[i]))
				if a.distance_to(b)>g.zoom*17:continue
				g.draw_line(a,b,INK,6)
				g.draw_line(a,b,GOLD if key=="buy" else MINT,3)
		pin(g,o.buy.p,"货源  ·  "+ui.clan(o.buy.id),GOLD,taken)
		pin(g,o.p,"主顾  ·  "+ui.clan(o.from),MINT,taken)
	else:
		if x.trips:
			var route=x.trips[0].path
			for i in range(1,route.size()):
				var last=g.screen(int(route[i-1]))
				var next=g.screen(int(route[i]))
				if last.distance_to(next)>g.zoom*17:continue
				g.draw_line(last,next,INK,5)
				g.draw_line(last,next,GOLD,2)
		for sign in x.signs:
			pin(g,sign.p,"%s   %d 时的价单"%[ui.clan(sign.id),sign.t],MINT,taken)
	pin(g,x.p,x.name+"集市",LIGHT,taken)

static func pin(g,p,name,tone,taken):
	var q=g.screen(int(p))
	if not g.get_viewport_rect().has_point(q):return
	g.draw_arc(q,g.zoom*7,0,TAU,30,INK,5)
	g.draw_arc(q,g.zoom*7,0,TAU,30,tone,2)
	g.map_tag(q-Vector2(0,45),name,tone,taken)

static func page_frame(ui):
	var d=ui.guide.get("entrepot")
	if d and int(d.world)==int(ui.g.world):return d.views.get(str(int(ui.g.state.t)))
	return null

static func link(ui):
	Attainment.link(ui)
	Merchant.link(ui)
	Pickup.link(ui)
	if page_frame(ui):ui.small(ui.g.body,"‹  回到两份木料",func():ui.show("行价"),0,0)
	elif side_frame(ui):ui.small(ui.g.body,"‹  回到阿月的商路",func():ui.show("行价"),0,0)
	elif dispatch_frame(ui):ui.small(ui.g.body,"‹  回到第二支商队",func():ui.show("行价"),0,0)

static func select_hour(ui,t):
	var d=ui.guide.entrepot
	var a=d.views[str(int(t))]
	ui.gallery.open({"page":"行价","world":d.world,"t":int(t),"p":a.here,"zoom":1.55})

static func chapter(t):
	match t:
		0:return "三座仓刚开张。芦苇只有一份石料，谁缺木、谁有余粮，阿竹还得自己去问。"
		447:return "有人在路上碰到了暮石的人，带回一张老价单。上面说缺一份木头。价单写的是当时的需要，不能保证今天还作数。"
		464:return "暮石来客有了新消息，缺的木头从一份涨到三份。只是芦苇的木头自己也要用。"
		495:return "苍松有木头。芦苇眼下正缺石料，拿粮去苍松换木，再送去暮石换石，值不值得跑这两趟？"
		499:return "阿竹领了两份粮，打算从苍松换两份木，再卖给暮石。乡亲照旧价估计能带回三份石料。"
		519:return "苍松收了粮，给阿竹装了两份木。车还停在苍松，芦苇的人暂时用不上这批木料。"
		540:return "木料进仓。芦苇的存木从两份变成四份。要不要再跑一趟，还得等下一次议事。"
		608:return "阿竹在路上遇见了人，带回暮石的新价单。上面已经不求木料，出发时看的那张却还写着缺三份。"
		614:return "六小时过去，阿竹依照当初的打算，领了两份木料去暮石。仓前已经收到了新价单，议事时却没用它重算。"
		643:return "暮石收下两份木，只肯给一份石。阿竹正在回程，这笔账要等她到家才能结。"
		_:return "石料归仓。两趟共费 104 人时，另用两份口粮。这桩买卖有了回款，折成本地物价却亏了。"

static func story(ui):
	var pickup=Pickup.frame(ui)
	if pickup:
		Pickup.story(ui,pickup,func():select_hour(ui,499))
		return
	var cart=Merchant.frame(ui)
	if cart:
		Merchant.story(ui,cart,func():select_hour(ui,499))
		return
	var bill=Attainment.frame(ui)
	if bill:
		Attainment.story(ui,bill,func():select_hour(ui,499))
		return
	var pair=dispatch_frame(ui)
	if pair:
		describe_dispatch(ui,pair)
		return
	var fork=side_frame(ui)
	if fork:
		compare(ui,fork)
		return
	var a=page_frame(ui)
	var g=ui.g
	if not a:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var t=int(a.t)
	g.line("两份木料的去向",GOLD,22)
	if ui.guide.entrepot.has("purchases"):
		var local=g.row(g.body,4)
		ui.small(local,"阿安改买粮",func():Merchant.go(ui,"learned",503),148,2)
		if ui.guide.entrepot.has("pickup"):ui.small(local,"谁去接粮",func():Pickup.go(ui,"learned",896),158,2)
	if ui.guide.entrepot.has("freight"):
		var routes=g.row(g.body,4)
		ui.small(routes,"对照 · 阿月换了商路",func():go_side(ui,"kept",893),170,2)
		if ui.guide.entrepot.has("second"):ui.small(routes,"第二支商队",func():go_dispatch(ui,821),138,0)
	if ui.guide.entrepot.has("bills"):
		var bills=g.row(g.body,4)
		ui.small(bills,"到期的货约",func():Attainment.go(ui,"held",318),148,0)
		ui.small(bills,"新学徒与老朋友",func():Attainment.go(ui,"newSchool",571),158,0)
	g.line("苍松供木    →    芦苇转手    →    暮石买木",MINT,16)
	var row
	var frames=ui.guide.entrepot.frames
	for i in frames.size():
		if i%4==0:row=g.row(g.body,4)
		var stamp=int(frames[i])
		ui.small(row,"%d 时"%stamp,func():select_hour(ui,stamp),78,2 if stamp==t else 0)
	g.note(chapter(t))
	if a.ship:g.line("车队 #%d    %s    %s    %s"%[a.ship,a.actor,a.leg,lots(a.cargo)],GOLD,16)
	g.line("芦苇仓前    %d粮    %d木    %d石"%[a.middle.stock,a.middle.wood,a.middle.stone],LIGHT,16)
	if a.bid:
		g.line("暮石    第 %d 时写下    %d 时传到"%[a.bid.t,a.bid.heard],DIM,15)
		g.line("求 %d木    每木估 %.2f    可出 %d石"%[a.bid.need,a.bid.price,a.bid.stone],MINT if a.bid.need else CORAL,16)
	if a.supply:g.line("苍松    第 %d 时写下    可出 %d木"%[a.supply.t,a.supply.wood],DIM,15)
	if a.earn:
		g.line("原先预计    换回 %d石    余 %+.2f"%[a.earn,a.margin],GOLD,16)
		if a.done:
			g.line("实际归仓    换回 %d石    余 %+.2f"%[a.done,a.profit],CORAL,16)
			g.line("芦苇把接单办法改成了「%s」。这次只看到了亏损和改动。新办法能否少吃亏，还得等下一单。"%a.rule,LIGHT,15)
		else:g.line("第二程还没有回款。",DIM,15)
	row=g.row(g.body,4)
	ui.small(row,"看芦苇市集",func():ui.show("营造",0,"商路",6),124,2)
	ui.small(row,"中转仓",func():ui.visit(a.middle.p),92,0)
	if a.ship:ui.small(row,"跟车",func():ui.visit(a.here),82,0)
	g.line("芦洲 945 · 第 41 版实况。三地从开局自行演化。图上的仓储只给观察者看，商队按各自听到的消息行动。",DIM,14)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func mark(ui):
	var pickup=Pickup.frame(ui)
	if pickup:
		var v=pickup[1]
		var labels=[]
		pin(ui.g,v.home,"苍松主仓",GOLD,labels)
		pin(ui.g,v.dest,"芦苇主仓",MINT,labels)
		if v.letter:pin(ui.g,v.letter.site,"分仓 · "+v.letter.by+"递给"+v.letter.recipient,LIGHT,labels)
		for x in v.visits:
			if not v.letter:pin(ui.g,x.p,x.who+" · "+x.kind,LIGHT,labels)
		return
	var cart=Merchant.frame(ui)
	if cart:
		var a=cart[1]
		var pins=[]
		pin(ui.g,a.home,a.buyer+"仓",GOLD,pins)
		pin(ui.g,a.host,a.seller+"仓",MINT,pins)
		if a.actor and a.t<690:pin(ui.g,a.here,a.actor+" · 求"+GOODS[a.wanted],LIGHT,pins)
		return
	var bills=Attainment.frame(ui)
	if bills:
		var x=bills[1]
		var used=[]
		pin(ui.g,x.store,x.seller+"仓",MINT,used)
		pin(ui.g,x.home,x.buyer+"仓",GOLD,used)
		if x.who:pin(ui.g,x.here,x.who+("交货" if x.ship and x.here==x.store else ""),LIGHT,used)
		return
	var pair=dispatch_frame(ui)
	if pair:
		draw_dispatch(ui,pair)
		return
	var fork=side_frame(ui)
	if fork:
		show_road(ui,fork)
		return
	var a=page_frame(ui)
	if not a:return
	var g=ui.g
	var taken=[]
	for j in [0,1]:
		var path=a.first if j==0 else a.last
		for n in range(1,path.size()):
			var start=g.screen(int(path[n-1]))
			var end=g.screen(int(path[n]))
			if start.distance_to(end)>g.zoom*17:continue
			g.draw_line(start,end,INK,6)
			g.draw_line(start,end,GOLD if j==0 else MINT,3)
	pin(g,a.source.p,"苍松   %d 木"%a.source.wood,GOLD,taken)
	pin(g,a.middle.p,"芦苇   %d 木   %d 石"%[a.middle.wood,a.middle.stone],LIGHT,taken)
	pin(g,a.buyer.p,"暮石   %d 石"%a.buyer.stone,MINT,taken)
	if a.ship:
		var q=g.screen(int(a.here))
		g.draw_arc(q,g.zoom*10,0,TAU,30,INK,5)
		g.draw_arc(q,g.zoom*10,0,TAU,30,MINT,3)
		g.map_tag(q+Vector2(0,44),a.actor+" · "+lots(a.cargo),MINT,taken)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("两份木料的去向"))
	test.expect(g.page=="行价" and g.state.t==499,"observed three-market order")
	test.expect(page_frame(ui).bid.need==3 and page_frame(ui).ship==10,"buyer used to need wood")
	test.press("608 时")
	await test.until(func():return g.page=="行价" and g.state.t==608,"the posted demand changed")
	test.expect(page_frame(ui).bid.need==0 and page_frame(ui).bid.by==10,"the leader heard the update")
	test.press("看芦苇市集")
	await test.until(func():return g.page=="营造" and test.find_button(g.body,"市集")!=null,"local exchange journal")
	test.press("‹  回到两份木料")
	await test.until(func():return g.page=="行价" and g.state.t==608,"back to exchange")
	test.press("643 时")
	await test.until(func():return g.page=="行价" and g.state.t==643,"waiting for stone")
	test.expect(page_frame(ui).done==0 and page_frame(ui).cargo.stone==1,"only one stone is on the wagon")
	test.press("672 时")
	await test.until(func():return g.page=="行价" and g.state.t==672,"receipt")
	test.expect(page_frame(ui).done==1 and page_frame(ui).profit<0,"negative return despite success")
	if not ui.guide.entrepot.has("freight"):return
	test.press("对照 · 阿月换了商路")
	await test.until(func():return g.page=="行价" and g.state.t==893,"freight experiment")
	test.press("921 时")
	await test.until(func():return g.page=="行价" and g.state.t==921,"one unit arrived")
	test.expect(side_frame(ui)[1].got==1,"one early delivery")
	test.press("撤回一条")
	await test.until(func():return g.page=="行价" and g.world==ui.guide.entrepot.freight.worlds.omitted,"same hour, removed condition")
	test.expect(side_frame(ui)[1].got==0,"still waiting")
	test.press("976 时")
	await test.until(func():return g.page=="行价" and g.state.t==976,"later receipt arrived")
	test.expect(side_frame(ui)[1].got==3,"larger late shipment")
	test.press("回到两份木料")
	await test.until(func():return g.page=="行价" and g.state.t==499 and g.world==ui.guide.entrepot.world,"back from comparison")
	if not ui.guide.entrepot.has("second"):return
	test.press("第二支商队")
	await test.until(func():return g.page=="行价" and g.state.t==821,"two teams")
	test.expect(dispatch_frame(ui).ship==34 and dispatch_frame(ui).other==32,"different people on the two roads")
	test.press("876 时")
	await test.until(func():return g.page=="行价" and g.state.t==876,"two stone delivered")
	test.expect(dispatch_frame(ui).done==2 and dispatch_frame(ui).rule.contains("小单试价"),"credit changed")
	test.press("回到两份木料")
	await test.until(func():return g.page=="行价" and g.state.t==499 and g.world==ui.guide.entrepot.world,"back from convoys")
	if ui.guide.entrepot.has("bills"):await Attainment.check(test)
	if ui.guide.entrepot.has("purchases"):await Merchant.check(test)
	if ui.guide.entrepot.has("pickup"):await Pickup.check(test)
static func side_frame(ui):
	var d=ui.guide.get("entrepot",{}).get("freight")
	if d:
		var t=str(int(ui.g.state.t))
		for k in d.worlds:
			if int(d.worlds[k])==int(ui.g.world) and d.views[k].has(t):return [k,d.views[k][t]]
	return []

static func go_side(ui,k,t):
	var d=ui.guide.entrepot.freight
	var a=d.views[k][str(int(t))]
	ui.gallery.open({"page":"行价","world":d.worlds[k],"t":int(t),"p":a.here,"zoom":1.6})

static func describe_trade(t):
	match t:
		0:return "三座聚落刚刚开仓。先看芦苇的商人几次跑远路，赚的货有没有抵过人力和路粮。"
		558:return "芦苇交了两份粮，收回两份木。这趟用了 43 人时，还吃掉一份口粮。入仓时才知道又白忙了。"
		893:return "这次收回三份木，84 人时和两份口粮又把差价吃光了。芦苇翻出第 19 和 33 车的账本，重写去苍松买木的办法。"
		894:return "原先打算去苍松，一份粮换木的毛利估作 0.27。上次远行花了 2.30。重算后，阿月打算去近处的苍松新乡。另一路暂时没人出发。"
		895:return "走近路的阿月领了一份粮。撤回验价条款的一路，芦苇仍在等下一次机会。"
		921:return "走近路的阿月交一粮，带一木回家。用工比上次少得多，可这点差价依然不够付路费。芦苇又改了一次办法。"
		936:return "另一路刚铺完路。阿月这回领了三份粮，还是朝苍松去了。"
		976:return "两边都收到木料。近处早到 55 小时，少用 54 人时。远处一次带回了三份木，按当时当地的价格算还有盈余。"
		_:return "到第 1018 时，改走近路的一边修了渠，另一边铺了路，还开通了渡船。两路都没查到待建工程因缺木等料。早到的好处够不够抵过差价，这一次还看不出。"

static func compare(ui,fork):
	var g=ui.g
	var d=ui.guide.entrepot.freight
	var k=fork[0]
	var a=fork[1]
	var t=int(a.t)
	g.line("阿月换了商路",GOLD,22)
	var row=g.row(g.body,4)
	ui.small(row,"保留新办法",func():go_side(ui,"kept",t),158,2 if k=="kept" else 0)
	ui.small(row,"撤回一条",func():go_side(ui,"omitted",t),158,2 if k=="omitted" else 0)
	for i in d.hours.size():
		if i%3==0:row=g.row(g.body,4)
		var stamp=int(d.hours[i])
		ui.small(row,"%d 时"%stamp,func():go_side(ui,k,stamp),104,2 if stamp==t else 0)
	g.note(describe_trade(t))
	for j in ["kept","omitted"]:
		var v=d.views[j][str(t)]
		var title="保留" if j=="kept" else "撤回"
		var desc="还没出发"
		if t<894:desc="分开前"
		if v.arrival:desc="%d 时到 %d木    %d 人时    %+.2f"%[v.arrival,v.got,v.hours,v.cost]
		elif v.order:desc="%s    #%d %s"%[v.leader,v.order,v.stage]
		g.line(title+"    "+desc,MINT if j==k else DIM,15)
	g.line("芦苇仓前    %d 粮    %d 木"%[a.grain,a.wood],GOLD,16)
	if a.jobs:
		for job in a.jobs:ui.small(g.body,"%d 时 · %s落成   用去 %d木"%[job.t,job.name,job.cost],func():ui.visit(job.p),0,0)
	if t>=558:
		g.line("正在用的办法    第 %d 版记录"%a.turn,LIGHT,15)
		g.line(a.code,MINT,14)
		if k=="omitted" and t>=893:g.line("撤回了第 4 版里的一条判断。以前的经历仍在。",DIM,14)
	g.line("草原 943 · 第 45 版实况。两路都从第 0 时推演，第 893 时只改一条判断。以后仍由居民自己行动。这里比较分开后第一笔归来的换货。",DIM,14)
	if t>=558:ui.small(g.body,"看芦苇市集",func():ui.show("营造",0,"商路",6),0,0)
	ui.small(g.body,"回到两份木料",func():select_hour(ui,499),0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func show_road(ui,fork):
	var g=ui.g
	var a=fork[1]
	var taken=[]
	var tone=MINT if fork[0]=="kept" else GOLD
	for n in range(1,a.trail.size()):
		var start=g.screen(int(a.trail[n-1]))
		var end=g.screen(int(a.trail[n]))
		if start.distance_to(end)>g.zoom*17:continue
		g.draw_line(start,end,INK,6)
		g.draw_line(start,end,tone,3)
	for job in a.jobs:pin(g,job.p,job.name+" · "+str(int(job.t)),MINT,taken)
	if a.next:pin(g,a.next.p,a.next.name,MINT,taken)
	pin(g,a.source.p,a.source.name,GOLD,taken)
	pin(g,a.home,"芦苇   %d 木"%a.wood,LIGHT,taken)
	if a.stage:
		var q=g.screen(int(a.here))
		g.draw_arc(q,g.zoom*10,0,TAU,30,INK,5)
		g.draw_arc(q,g.zoom*10,0,TAU,30,tone,3)
		g.map_tag(q+Vector2(0,44),a.leader+" · "+a.stage,tone,taken)

static func dispatch_frame(ui):
	var d=ui.guide.get("entrepot",{}).get("second")
	if d and int(d.world)==int(ui.g.world):return d.views.get(str(int(ui.g.state.t)))
	return null

static func go_dispatch(ui,t):
	var d=ui.guide.entrepot.second
	ui.gallery.open({"page":"行价","world":d.world,"t":int(t),"p":d.views[str(int(t))].here,"zoom":1.5})

static func describe_dispatch(ui,a):
	var g=ui.g
	var t=int(a.t)
	var row
	g.line("第二支商队",GOLD,22)
	g.line("山脊 942    苍松供粮，芦苇转卖给暮石",MINT,16)
	var hours=ui.guide.entrepot.second.hours
	for i in hours.size():
		if i%4==0:row=g.row(g.body,4)
		var stamp=int(hours[i])
		ui.small(row,"%d 时"%stamp,func():go_dispatch(ui,stamp),78,2 if stamp==t else 0)
	match t:
		0:g.note("阿月还没见过另外两座聚落的价单。后来她发现，苍松肯拿粮食换木头，暮石则有芦苇要的石料。")
		662:g.note("芦苇拿出两份木料。两张价单上说，能先换两粮，再去暮石换三石。阿月先跑第一程。")
		690:g.note("苍松的阿枫收下木料，装给阿月两份粮食。她要把这车粮带回去，乡亲们才知道买卖成了。")
		733:g.note("粮已入仓。暮石的行情会不会变？要再派人带粮过去，还得重新商议。")
		816:g.note("%s正在去苍松的路上。家里的人没有等她回来，推举了另一位领队。%s还在集结，尚未领货。"%[a.scout,a.name])
		821:g.note("%s领了两粮，朝暮石出发。%s另去苍松探路。两队的人手各自招募，口粮和货物也各记一份账。"%[a.name,a.scout])
		849:g.note("暮石的阿白收了两份粮，可旧价里的三份石只换到两份。车还在回程，芦苇仓里的人暂时不知道。")
		_:g.note("两份石料归仓。两趟共用了 135 人时，略有亏损。芦苇准备缓接相似的转卖单。再拿暮石的旧价单换石，先带一份试价。")
	g.line("芦苇仓前    %d粮    %d木    %d石"%[a.stock,a.wood,a.stone],LIGHT,15)
	if a.ship:g.line("#%d    %s    %s    %s"%[a.ship,a.name,a.stage,lots(a.cargo)],MINT,15)
	if a.other:
		g.line("#%d    %s    探路"%[a.other,a.scout],GOLD,15)
		g.line("送货队有 %d 人支持，本仓留粮底线 %d。"%[a.yes,a.guard],DIM,14)
		row=g.row(g.body,4)
		ui.small(row,"看探路人",func():ui.visit(a.place),145,0)
		ui.small(row,"看送货人",func():ui.visit(a.here),145,0)
	if a.done:
		g.line("原估 %+.2f    实收 %d石    结算 %+.2f"%[a.agreement,a.done,a.profit],CORAL,16)
		g.line("从本次回执写出的议价办法",GOLD,15)
		g.line(a.rule,MINT,14)
	g.line("第 45 版实况。两份粮按入仓和领货数量记账。粮食混放，不能认定两趟装的是同一袋。",DIM,14)
	if t>0:ui.small(g.body,"看芦苇市集",func():ui.show("营造",0,"商路",6),0,0)
	ui.small(g.body,"回到两份木料",func():select_hour(ui,499),0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func draw_dispatch(ui,a):
	var g=ui.g
	var taken=[]
	for j in [0,1]:
		var path=a.get("first" if j==0 else "last",[])
		for i in range(1,path.size()):
			var start=g.screen(int(path[i-1]))
			var end=g.screen(int(path[i]))
			if start.distance_to(end)>g.zoom*17:continue
			g.draw_line(start,end,INK,6)
			g.draw_line(start,end,GOLD if j==0 else MINT,3)
	pin(g,a.source,"苍松",GOLD,taken)
	pin(g,a.home,"芦苇   %d 粮"%a.stock,LIGHT,taken)
	pin(g,a.client,"暮石",MINT,taken)
	if a.other:pin(g,a.place,a.scout+" · 探路",GOLD,taken)
	if a.ship:
		var q=g.screen(int(a.here))
		g.draw_arc(q,g.zoom*10,0,TAU,30,INK,5)
		g.draw_arc(q,g.zoom*10,0,TAU,30,MINT,3)
		g.map_tag(q+Vector2(0,45),a.name+" · "+lots(a.cargo),MINT,taken)
