extends RefCounted

# Shared by the live market book and the two recorded, paired experiments.
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")
const INK=Color("122437")
const GOODS={"stock":"粮","wood":"木","stone":"石"}
const LESSON=["learn","old"]
const NAMES={"full":"留单","none":"不留单","thin":"留单","bypass":"不留单","learn":"保留择匠","old":"撤回一次"}

static func locate(ui):
	var d=ui.guide.get("customs")
	if d:
		var t=str(int(ui.g.state.t))
		for k in d.worlds:
			if d.worlds[k]==ui.g.world and d.views[k].has(t):return [d,k,d.views[k][t]]
	return []

static func link(ui):
	if locate(ui):ui.small(ui.g.body,"‹  回到一张求货单",func():ui.show("转口"),0,0)

static func move(ui,k,t):
	var d=ui.guide.customs
	var a=d.views[k][str(int(t))]
	var pos=a.home
	if k in LESSON and a.get("ship"):pos=a.here
	ui.gallery.open({"page":"转口","world":d.worlds[k],"t":int(t),"p":pos,"zoom":1.75 if k in LESSON else 2.35})

static func cargo(x):
	var words=[]
	for k in GOODS:
		if x.get(k):words.append("%d%s"%[x[k],GOODS[k]])
	return "、".join(words) if words else "空车"

static func tale(t,rich,keep):
	if t==38:return "苍松往东求石。芦苇只剩一块自用石，只能把木料退回。留下这张求货单，下一趟会运什么？"
	if not keep:
		if t==42:return "没有人记下苍松求石的事。阿棠为芦苇自家缺的木料出门，带的粮也多了。"
		if t<60:return "阿棠和暮石换了木头。此时木头仍在车上，芦苇还没收到。"
		return "芦苇先补了自家缺的木。苍松在等的第一块石头，至今没有从这里运去。"
	if t==42:return "阿棠带一份粮往东。她听说暮石存了十二块石。换一换暮石的库存，看看旧消息有多可靠。"
	if not rich:
		if t==51:return "暮石只有一块石，连自用都紧张。阿棠把粮原样运回。消息没传到芦苇，后方还在等。"
		return "阿棠没换到石。粮没损失，路上却花了 19 人时。芦苇重订接单办法，再遇同样的小单打算先等等。"
	match t:
		51:return "暮石拿到一份粮。石头在阿棠车上，芦苇的仓里仍只有一块。一趟买卖要等实物运回家才算完。"
		60:return "芦苇有两块石了。多出来的那块已入公仓。乡亲得重新议价，决定留给自家还是送去苍松。"
		66:return "乡亲倾向把石头送去苍松。阿棠还得找人、领货，眼下石头仍留在仓里。"
		68:return "阿棠又出发了，这回往西。两次委托分别表决，第一趟买到了货，也不能保证第二趟卖得出去。"
		74:return "苍松终于收到第一块石。当初只带来一份木料，这回成交价涨到了两份。木头还在回程路上。"
		_:return "算上两趟共 34 人时。芦苇付一粮、收两木，苍松得到石头。若两次都替自己换木头，芦苇眼下有多少木料？"

static func lesson(t):
	if t==410:return "苍松接了第 5 单。花了 14 人时，交来的石料却留不出余量外卖。下次再遇这种小单，乡亲想先找熟手，或找备足自用料的人。"
	if t==418:return "芦苇求木。若沿用新办法，苍松先让没有存木的阿栗等等。撤回这条，阿栗现在就能接手。"
	if t==419:return "有两份存木的阿枫先接下了活。另一条路上，阿栗已经采到了木。两边的其他人仍按自己的想法行动。"
	if t<458:return "没等熟手的那一边先交了一木。另一边的阿枫没干完，后来还是阿栗接了手。"
	if t<483:return "等过人的那边交木晚了 23 小时，却赶上了一场主张送货的议事。另一边交木虽早，车还没动。"
	if t==483:return "芦苇收下一木。两份粮在回程车上，苍松还不能用。"
	if t<588:return "试了择匠的这一路已经收回两粮。工时和口粮折下来仍亏了，苍松又改了办法，下回碰到同样情况先缓接。"
	return "两边都换回两粮。用新办法早了 85 小时，却多花 7 人时和一份口粮，折算后更亏。这个例子里，早到和划算是两回事。"

static func compare(ui,d,k,t):
	var g=ui.g
	var rich=k in ["full","none"]
	for j in (LESSON if k in LESSON else (["full","none"] if rich else ["thin","bypass"])):
		var a=d.views[j][str(t)]
		var text="苍松 %d石    芦苇 %d木"%[a.buyer.stone,a.middle.wood]
		if k in LESSON:
			if a.arrived:text="%d 时收 %d粮    %d人时    %+.2f"%[a.arrived,a.done,a.hours,a.value]
			elif a.at:text="%d 时发车    粮未归仓"%a.at
			elif a.work:text="%d 时交木    等议事"%a.work
			elif a.starter:text=a.startedBy+"先接    用工 %d 人时"%a.tasks
			else:text="尚未开工"
		g.line(NAMES[j]+"    "+text,MINT if k==j else DIM,15)

static func story(ui):
	var found=locate(ui)
	var g=ui.g
	if not found:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var d=found[0]
	var k=found[1]
	var a=found[2]
	var t=int(a.t)
	var local=k in LESSON
	var rich=k in ["full","none"]
	var keep=k in ["full","thin"]
	g.line("一张求货单",GOLD,22)
	var r=g.row(g.body,4)
	ui.small(r,"阿棠跑两趟",func():move(ui,"full",38),158,0 if local else 2)
	ui.small(r,"草原上学择匠",func():move(ui,"learn",410),158,2 if local else 0)
	if not local:
		r=g.row(g.body,4)
		ui.small(r,"暮石有余",func():move(ui,"full" if keep else "none",t),158,2 if rich else 0)
		ui.small(r,"暮石缺石",func():move(ui,"thin" if keep else "bypass",t),158,0 if rich else 2)
	r=g.row(g.body,4)
	for j in (LESSON if local else (["full","none"] if rich else ["thin","bypass"])):
		ui.small(r,NAMES[j],func():move(ui,j,t),158,2 if k==j else 0)
	var frames=d.lesson if local else d.trade
	for n in frames.size():
		if n%4==0:r=g.row(g.body,4)
		var stamp=int(frames[n])
		ui.small(r,"%d 时"%stamp,func():move(ui,k,stamp),78,2 if stamp==t else 0)
	var summary="第 %d 时    %s"%[t,a.stage]
	if a.ship:summary+="    "+a.name+" · "+cargo(a.cargo)
	g.line(summary,GOLD,16)
	g.note(lesson(t) if local else tale(t,rich,keep))
	compare(ui,d,k,t)
	if local:
		var live=a.rule if a.rule else "照常接单"
		g.line("苍松当前办法    "+live,LIGHT,16)
		g.line("第 410 时从草原 923 的实况分开，仅撤回一次择匠条款。保留两边的接单经历，仍可再学。估值按当地物价扣除本单工时、口粮和进货损耗。",DIM,14)
	else:
		g.line("种子 751，三仓与物资预先布置。暮石初存 12 石或 1 石。每组只在第 38 时撤掉一张求货单，议价、运输、留用都由居民决定。",DIM,14)
	r=g.row(g.body,4)
	ui.small(r,"看求货账本",func():ui.show("营造",0,"商路",3),116,2)
	ui.small(r,"回到仓前",func():ui.visit(a.home),100,0)
	if a.ship:ui.small(r,"看车队",func():ui.visit(a.here),92,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func trail(g,path,tone):
	for i in range(1,path.size()):
		var a=g.screen(int(path[i-1]))
		var b=g.screen(int(path[i]))
		if a.distance_to(b)>g.zoom*17:continue
		g.draw_line(a,b,INK,6)
		g.draw_line(a,b,tone,3)

static func pin(g,p,label,tone,taken):
	var q=g.screen(int(p))
	if not g.get_viewport_rect().has_point(q):return
	g.draw_arc(q,g.zoom*7,0,TAU,30,INK,5)
	g.draw_arc(q,g.zoom*7,0,TAU,30,tone,2)
	g.map_tag(q-Vector2(0,45),label,tone,taken)

static func mark(ui):
	var c=locate(ui)
	if not c:return
	var g=ui.g
	var local=c[1] in LESSON
	var a=c[2]
	var taken=[]
	trail(g,a.first,GOLD)
	trail(g,a.path,MINT)
	if local:
		pin(g,a.home,"苍松  ·  %d 木"%a.middle.wood,MINT,taken)
		pin(g,a.buyer.p,"芦苇  ·  %d 粮"%a.buyer.stock,GOLD,taken)
	else:
		pin(g,a.home,"芦苇  ·  %d 木"%a.middle.wood,GOLD,taken)
		pin(g,a.buyer.p,"苍松  ·  %d 石"%a.buyer.stone,MINT,taken)
		pin(g,a.source.p,"暮石  ·  %d 石"%a.source.stone,GOLD if a.source.stone>1 else CORAL,taken)
	if a.ship:
		var q=g.screen(int(a.here))
		g.draw_arc(q,10*g.zoom,0,TAU,30,INK,5)
		g.draw_arc(q,10*g.zoom,0,TAU,30,MINT,3)
		g.map_tag(q+Vector2(0,50),a.name+" · "+cargo(a.cargo),MINT,taken)
static func choose(ui,s,o):
	s.folio=o.m
	ui.visit(o.home)
	ui.g.queue_redraw()

static func orders(ui,s,o):
	var g=ui.g
	var color=MINT if o.done else (CORAL if o.get("closed") else GOLD)
	g.line("#%d    %s求%s    ·    %s"%[o.m,ui.clan(o.from),GOODS[o.want],o.phase],color,17)
	if o.get("forward"):g.line("%d 时比较了两地价单。最迟 %d 时领货出发。"%[o.t,o.expires],DIM,15)
	else:g.line("%d 时来问，带了 %d%s。最迟 %d 时领货出发。"%[o.t,o.offered,GOODS[o.pay],o.expires],DIM,15)
	if o.get("skipped"):
		var label="先找熟手" if o.act=="择匠" else ("等主顾的消息" if o.act=="核市" else "缓接")
		g.line("第 %d 时按第 %d 版办法%s，至多等到 %d 时。"%[o.skipped,o.edition,label,o.delayUntil],GOLD,15)
	if o.get("renewed"):g.line("第 %d 时，商队 #%d 又来问货。"%[o.renewed,o.repeat],LIGHT,14)
	if o.get("confirmed"):g.line("第 %d 时有了新消息，重新考虑接单。"%o.confirmed,MINT,14)
	if o.get("starter"):
		g.line("%s先接手    用工 %d 人时    采得 %d%s    交仓 %d%s"%[ui.actor_name(o.starter),o.tasks,o.raw,GOODS[o.want],o.saved,GOODS[o.want]],LIGHT,15)
		for h in o.hands.slice(-3):
			var change="在%s采得 %d%s"%[h.get("k","当地"),h.n,GOODS[o.want]] if h.n>0 else "交仓 %d%s"%[-h.n,GOODS[o.want]]
			g.line("%d 时    %s%s"%[h.t,ui.actor_name(h.id),change],DIM,14)
	for branch in ["buy","sell"]:
		var leg=o.get(branch)
		if not leg:continue
		if leg.get("pickup"):
			g.line("%d 时    %s自行取货    商队 #%d"%[leg.end,ui.actor_name(leg.person),leg.m],MINT,15)
			continue
		var desc="进货" if branch=="buy" else "送货"
		if leg.get("shared"):desc="顺道捎送"
		g.line("%d 时    %s #%d    %s带 %d%s 去%s"%[leg.at,desc,leg.m,ui.actor_name(leg.person),leg.send,GOODS[leg.pay],ui.clan(leg.id)],LIGHT,15)
		if leg.get("report"):
			var post=leg.report
			g.line("出发依据    商队 #%d 带来的第 %d 时行情    %d%s"%[post.m,post.t,post.n,GOODS[leg["get"]]],DIM,14)
		if leg.get("end"):
			var result="收回 %d%s"%[leg.n,GOODS[leg["get"]]] if leg.n else "未带回新货"
			if leg.back:result+="    退回 %d%s"%[leg.back,GOODS[leg.pay]]
			g.line("%d 时    %s    %d 人时"%[leg.end,result,leg.hours],DIM,15)
		elif leg.get("late"):g.line("过期未回报，暂按领出物资计损。",CORAL,15)
		else:g.line("还没收到回执。",DIM,15)
	if o.get("reason"):g.line(o.reason,DIM,15)
	if o.has("profit"):
		g.line("本单估值 %+.2f    合计 %d 人时"%[o.profit,o.hours],MINT if o.profit>0 else CORAL,16)
		g.line("工时折 %.2f    口粮折 %.2f"%[o.workCost,o.foodCost],DIM,14)
	var r=g.row(g.body,4)
	ui.small(r,"看第 %d 单路线"%o.m,func():choose(ui,s,o),155,0)
	var h=o.get("closed",o.t)
	if ui.has_hour(h):ui.small(r,"回看第 %d 时"%h,func():ui.moment(h,o.home),151,0)

static func trade(ui,d):
	var g=ui.g
	var s=d.markets.customs
	var a=s.get("stats")
	if not a:
		g.note("来客带着货，主仓却没有余料可换，才会记下一张求货单。附近有人肯赶工，或邻地传来有余货的消息，才有机会送出下一车。")
		return
	g.line("求货 %d    接单 %d    回款 %d    落空 %d"%[a.received,a.ordered,a.returns,a.fail],GOLD,17)
	if a.get("posts"):g.line("另据行情主动转卖 %d 单，已计入接单总数。"%a.posts,DIM,14)
	g.line("从第三地进货 %d 次    两程都成交 %d 次"%[a.imports,a.turns],MINT,16)
	g.line("主顾上门取 %d 单    另有商队捎送 %d 单"%[a.get("pickups",0),a.get("shared",0)],LIGHT,15)
	g.line("接单办法改写 %d 次    暂缓接单 %d 次"%[a.edits,a.changed],LIGHT,15)
	g.line("求货时不交订金。按接单地当初的物价折算换回物资，扣除工时、口粮与进货损耗。未卖出的余料暂不折价。",DIM,14)
	for x in s.places:
		if not x.open and not x.runs and not x.changes:continue
		g.line(ui.clan(x.g)+"    ·    待办 %d 单"%x.open.size(),GOLD,19)
		for post in x.get("cards",[]):
			var route="由"+ui.clan(post.via)+"转告" if post.id!=post.via else "随队带来"
			var quoted=cargo(post.left)
			if quoted=="空车":quoted="无余货"
			g.line("%s第 %d 时的旧价单    %s    %s"%[ui.clan(post.id),post.t,quoted,route],DIM,14)
		if x.clause:
			g.line("第 %d 版    %s    到第 %d 时"%[x.v,x.clause.act,x.clause.until],MINT,16)
			g.line(x.clause.note,DIM,15)
			if x.clause.act=="核市":g.line("上次做完却未送出。等客人再问，或等商队带回可交换的新消息。",LIGHT,15)
		elif x.v:g.line("现在照常接单。",DIM,15)
		for o in x.open:orders(ui,s,o)
		for o in x.runs:orders(ui,s,o)
		if x.changes:
			g.line("接单办法怎么变了",GOLD,17)
			for edit in x.changes:
				var proof=[]
				for m in edit.evidence:proof.append("#%d"%m)
				g.line("%d 时    第 %d 版    据 %s    %s"%[edit.t,edit.v,"、".join(proof),edit.act],LIGHT,15)
				g.line(edit.why,DIM,14)
				g.line("原先    "+edit.old,DIM,14)
				g.line("改为    "+edit.code,MINT,14)
				g.line("128 种可能条件里改了 %d 种。"%edit.changed,DIM,14)
				ui.step_button(edit.t,x.p,"定位"+ui.clan(x.g))

static func draw_trade(ui,markets):
	var g=ui.g
	var s=markets.customs
	var orders_seen=[]
	for x in s.places:orders_seen.append_array(x.open+x.runs)
	if not orders_seen:return
	var focus=orders_seen[0]
	for o in orders_seen:
		if o.m==s.get("folio",-1):
			focus=o
			break
		if o.t>focus.t:focus=o
	var taken=[]
	var active=null
	for k in ["buy","sell"]:
		var part=focus.get(k)
		if not part:continue
		var tint=GOLD if k=="buy" else MINT
		var path=part.get("path",[])
		for a in markets.active:
			if part.m==a.m:
				path=a.path
				active=a
		trail(g,path,tint)
		if k=="buy":pin(g,part.p,"进货  ·  "+ui.clan(part.id),tint,taken)
	pin(g,focus.home,"接单 #%d    %s"%[focus.m,focus.phase],GOLD,taken)
	pin(g,focus.p,ui.clan(focus.from)+"求"+GOODS[focus.want],MINT,taken)
	if active:
		var pos=g.screen(int(active.here))
		g.draw_circle(pos,7,INK)
		g.draw_circle(pos,4,MINT)
		g.map_tag(pos+Vector2(0,44),"#%d    %s"%[active.m,cargo(active.cargo)],MINT,taken)

static func check(test):
	var g=test.g
	var ui=g.rivers
	var d=ui.guide.customs
	await test.browse(test.chapter("一张求货单"))
	test.expect(g.page=="转口" and g.state.t==38,"customs order observed")
	test.press("74 时")
	await test.until(func():return g.page=="转口" and g.state.t==74,"delivery is not a receipt")
	test.expect(locate(ui)[2].done==0 and locate(ui)[2].cargo.wood==2,"wood still on the wagon")
	test.press("不留单")
	await test.until(func():return g.world==d.worlds.none and g.page=="转口" and g.state.t==74,"same visit without note")
	test.expect(locate(ui)[2].buyer.stone==0,"no stone at buyer")
	test.press("留单")
	await test.until(func():return g.world==d.worlds.full and g.page=="转口","restored note")
	test.press("暮石缺石")
	await test.until(func():return g.world==d.worlds.thin and g.page=="转口","supply counterfactual")
	test.expect(locate(ui)[2].hours==19,"empty return takes labor")
	test.press("草原上学择匠")
	await test.until(func():return g.world==d.worlds.learn and g.page=="转口" and g.state.t==410,"natural order")
	test.press("503 时")
	await test.until(func():return g.state.t==503 and g.page=="转口","revision two")
	test.expect(locate(ui)[2].done==2 and locate(ui)[2].rule=="缓接","faster and still costly")
	test.press("看求货账本")
	await test.until(func():return g.page=="营造" and test.find_button(g.body,"看第 9 单路线")!=null,"live journal")
	test.press("看第 9 单路线")
	test.press("‹  回到一张求货单")
	await test.until(func():return g.page=="转口" and g.state.t==503,"back to orders")
	test.press("撤回一次")
	await test.until(func():return g.world==d.worlds.old and g.page=="转口" and g.state.t==503,"worker clause removed")
	test.expect(locate(ui)[2].done==0,"longer wait")
	test.press("588 时")
	await test.until(func():return g.page=="转口" and g.state.t==588,"delayed receipts")
	test.expect(locate(ui)[2].done==2 and locate(ui)[2].value>0,"fewer working hours")
