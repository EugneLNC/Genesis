extends RefCounted

# Public receipts. Never read private beliefs or predict a caravan's arrival.
const GOODS = {"stock":"粮","wood":"木","stone":"石"}

static func supply(ui,x):
	var note="%s交粮，%s交%s。与%s成交，用 %d 份%s换回 %d 份%s，期末还有 %d 粮。"%[
		ui.actor_name(x.food.id),ui.actor_name(x.craftsman.id),GOODS[x.resource],ui.clan(x.other),
		x.cost,GOODS[x.paid],x.received,GOODS[x.material],x.stock]
	if x.has("useAt"):note+="第 %d 时，%s（%s），核销 %d 份。"%[x.useAt,x.by,x.use,x.used]
	return note

static func show(ui,c):
	link(ui)
	preload("res://pickup.gd").link(ui)
	if not c.has("attainment"):return
	var d=c.attainment
	var g=ui.g
	g.line("谁第一次学会了手艺",ui.GOLD)
	g.line("老手仍能证明这门手艺在用。同一个人第一次靠长辈传授做出成果，才算新后继。",ui.DIM,15)
	var taught=[]
	var past=[]
	for x in d.learn:
		if x.accepted:taught.append(x)
		elif x.first<x.t:past.append(x)
	if taught.is_empty() and past.is_empty():
		g.line("还没看到跨代传授或旧手艺再用。",ui.DIM,15)
	for x in taught.slice(-2):
		g.line("第 %d 时，%s照着%s的做法，第一次用%s增产。"%[
			x.t,ui.actor_name(x.id),ui.actor_name(x.teacher),x.kind],ui.MINT,15)
	if past.size():
		var x=past.back()
		g.line("第 %d 时，%s又用上了%s。第 %d 时在%s已经会了，不重复记作后继。"%[
			x.t,ui.actor_name(x.id),x.kind,x.first,ui.clan(x.from)],ui.DIM,15)
	if not d.has("reviews"):return
	g.line("粮仓和商队",ui.GOLD)
	if d.has("used"):preload("res://merchant.gd").economy(ui,d)
	else:g.line("本期实收 %d 份货，互补供养 %d 期。经济胜利需守住三期供养，还要实收 19 份货，或有三期由不同居民交粮、交木石，并用本地物产换货。"%[d.volume,d.supplied],ui.DIM,15)
	if d.reviews.size():
		var last=d.reviews.back()
		g.line("第 %d 时，%s"%[last.end,supply(ui,last) if last.ok else last.why+"。"],ui.MINT if last.ok else ui.DIM,15)
	if d.has("pickup"):preload("res://pickup.gd").live(ui,d.pickup)
	g.line("说过的话，办到的事",ui.GOLD)
	g.line("普通买卖不算守约。要兑现早先立下的约定，首末两次至少相隔 48 小时。",ui.DIM,15)
	for x in d.promises.slice(-2):
		var pact="第 %d 时与%s%s。"%[x.t,ui.clan(x.to),x.reason]
		if x.has("source"):
			pact="第 %d 时，%s和%s立下第 %d 号约。第 %d 时与%s%s。"%[
				x.signed,ui.actor_name(x.envoy),ui.actor_name(x.host),x.source,x.t,ui.clan(x.to),x.reason]
		g.line(pact,ui.MINT,15)

static func link(ui):
	var k=frame(ui)
	if k:ui.small(ui.g.body,"‹  回到新学徒" if k[1].school else "‹  回到到期的货约",func():ui.show("行价"),0,0)
# Three short observations share one tab. Historical galleries from before the
# addition have no "bills" index and keep their former navigation.
static func frame(ui):
	if not ui.get("guide"):return []
	var runs=ui.guide.get("entrepot",{}).get("bills",{}).get("runs",{})
	for key in runs:
		var r=runs[key]
		var hour=str(int(ui.g.state.t))
		if int(ui.g.world)==int(r.world) and r.views.has(hour):return [key,r.views[hour]]
	return []

static func go(ui,key,t):
	var r=ui.guide.entrepot.bills.runs[key]
	var x=r.views[str(int(t))]
	ui.gallery.open({"page":"行价","world":r.world,"t":int(t),"p":x.here,"zoom":1.7})

static func school(ui,old,x):
	var id35=ui.actor_name(35)
	match int(x.t):
		0:return "同一个人，换了时代就能再算一名新学徒吗？跟着芦苇的石匠，看看手艺怎样传给新人。"
		571:return "第 3 个时代，%s跟着%s学做石器，第一次用它干成了活。到下一代人接过手艺，还要等多久？"%[id35,ui.actor_name(8)]
		758:return "第 672 时已经换代。现在，%s也从%s那里学会了石作，芦苇本期有了第一名新学徒。"%[ui.actor_name(37),ui.actor_name(8)]
		800:
			if old:return "%s再次用上了石器。旧账本把第 571 时的学徒又计了一次，芦苇就这样赢了科技胜利。"%id35
			return "%s仍然在干活，算一名使用者。他第 571 时已经学会石作，这次不能再当新学徒。芦苇还缺一名真正的后继。"%id35
		852:return "苍松先赢得了文化胜利。芦苇还在做自己的买卖，新办法没有给谁预留第一名。"
		920:return "芦苇先兑现了与苍松的第 20 号换货约，又带回议约的答复。此刻兑现与暮石的第 30 号约。两个伙伴，三笔守约，首末相隔 243 小时。"
		1167:return "又一次换代后，%s第一次靠%s教的石作增产。另一位后继还没有出现。"%[ui.actor_name(51),ui.actor_name(16)]
		_:return "%s也做出了自己的石器并实际用上了。这次两名后继都是真正的新学徒，芦苇达到了科技标准。"%ui.actor_name(49)

static func shipping(key,x):
	if x.early:
		match int(x.t):
			0:return "换到铜岭山口。阿安想拿木料换粮。两地先要谈拢，下一趟还得真的送到。"
			85:return "阿安送到两份木料，换回三份粮。阿月和阿安留下两联换货约，第 205 时到期。一联由阿月留下，另一联还在路上。"
			109:return "粮和凭据一起到了苍松。两地现在各执一联。这一趟算实收，下一趟履行约定才能算守约。"
			145:return "阿安再来，带来一份木。芦苇先收到木料，兑现了合同，给了两份粮。苍松的乡亲还没收到粮。"
			_:return "两份粮进了苍松的仓，双方各有一条守约记录。它们对应同一桩买卖，在一地只能认一次。"
	if key=="old":
		match int(x.t):
			0:return "同一颗种子，旧账按盟友间的普通交易计守约，没有检查原来的凭据是否还有效。"
			342:return "约已过期。苍松仍然愿意卖木，旧账把收粮同时算作了守约。"
			634:return "算上第 342 时那张过期凭据，苍松恰好有了三次守约。旧账记下外交达标。"
			_:return "当时只按运输总量和供养计经济成绩。同一批实物有入账，但看不出不同居民怎样支撑这条商路。"
	match int(x.t):
		0:return "芦苇想买木，苍松可以换粮。两边决定交易的那一刻，谁先知道结果？"
		198:return "阿舟用三份粮换三份木，和阿森约好再来。第 6 号货约写明，换货凭据只用到第 318 时。"
		221:return "阿舟带着木料和约券回到芦苇。第一次交易已经完成。手上这张券，还要带去苍松才有用。"
		318:return "阿舟带着四份粮动身。今天恰好是最后期限，货约要求按时到达。出发再及时，也不能省掉走路的时间。"
		342:return "阿舟晚到 24 小时。阿灯愿意另外做一笔买卖，收四份粮，交四份木。货是真的，原来的约券已经过期。"
		372:return "四份木料运回芦苇。两地都收到了想要的货，谁也没有多出一条守约记录。"
		384:return "苍松的仓吏结账。这两天有人交粮，也有人补木，外来的粮已经收下。三件事凑到一起才算一期。"
		410:return "苍松的使者带回了议约答复。对方实收一份粮，双方有据可查，这一次才算守约。"
		528:return "暮石的人来买木料。木头换回三份石，苍松的居民同时维持着粮仓和木料供应。"
		634:return "苍松已与两个伙伴守约，只能查到两笔。要是把阿舟那张过期货约也算上，这时就会多出一项外交达标。"
		_:return "三期有真实交货、分工和存粮，苍松达到了经济标准。这个时代第 375 时已有文化胜者，后来者仍能留下自己的成绩。"

static func open_score(ui,x):
	ui.focus_clan=int(x.focus)
	ui.show("竞逐")

static func story(ui,pair,back):
	var key=pair[0]
	var x=pair[1]
	var g=ui.g
	var run=ui.guide.entrepot.bills.runs[key]
	var t=int(x.t)
	var old=key=="old" or key=="oldSchool"
	g.line("新学徒与老朋友" if x.school else "到期的货约",ui.GOLD,22)
	var tabs=g.row(g.body,4)
	ui.small(tabs,"晚到的阿舟",func():go(ui,"held",318),110,2 if not x.school and not x.early else 0)
	ui.small(tabs,"守时的阿安",func():go(ui,"early",85),110,2 if x.early else 0)
	ui.small(tabs,"新学徒",func():go(ui,"newSchool",571),83,2 if x.school else 0)
	g.line("%s %d  ·  第 %d 版  ·  第 %d 时"%["山口" if x.early else "两岸",run.seed,run.version,t],ui.DIM,15)
	var row
	for i in run.hours.size():
		if i%4==0:row=g.row(g.body,4)
		var tick=int(run.hours[i])
		ui.small(row,"%d 时"%tick,func():go(ui,key,tick),78,2 if tick==t else 0)
	g.note(school(ui,old,x) if x.school else shipping(key,x))
	if x.school:
		g.line("芦苇    %d 人独立使用    %d 名后继"%[x.users,x.learned],ui.MINT,16)
		if x.practice:
			g.line("%s的石作    初次用在第 %d 时"%[x.who,x.practice.first],ui.LIGHT,15)
		if t==920:
			for q in x.diplomacy:g.line("第 %d 时    %s    %s"%[q[0],ui.clan(q[1]),q[3]],ui.MINT,15)
	else:
		g.line("%s仓    %d 粮   %d 木   %d 石"%[x.main,x.stock,x.wood,x.stone],ui.LIGHT,16)
		if x.ship:g.line("第 %d 支商队    %s    %s"%[x.ship,x.who,x.stage],ui.LIGHT,15)
		if x.hostArrival:
			g.line("%s第 %d 时收货    %s"%[x.seller,x.hostArrival,("%s第 %d 时收货"%[x.buyer,x.homeArrival]) if x.homeArrival else "另一程尚未入仓"],ui.MINT,15)
		if x.labor:
			var v=x.labor
			g.line("第 %d 时，%s交粮。第 %d 时，%s交%s。"%[v.foodAt,v.food,v.craftAt,v.craftsman,GOODS[v.resource]],ui.MINT,15)
			g.line("第 %d 时，给出 %d %s，收到 %d %s。期末存粮 %d 份。"%[v.delivery,v.cost,GOODS[v.paid],v.got,GOODS[v.material],v.stock],ui.LIGHT,15)
		if not x.early:
			g.line("实收 %d 份    供养 %d 期%s"%[x.goods,x.care,"" if old else "    互补 %d 期"%x.supplied],ui.LIGHT,15)
		else:
			g.line("芦苇%s    苍松%s"%["已记守约" if x.hostPact else "尚未记守约","已记守约" if x.homePact else "尚未记守约"],ui.MINT,15)
	g.line("%s    %d 个伙伴    %d 笔守约"%[x.main,x.allies,x.treaties],ui.LIGHT,15)
	if x.winner:g.line("第 %d 时，%s以%s先胜。"%[x.winner.t,x.winner.name,x.winner.via],ui.GOLD,15)
	if x.crossings:g.line("%s已达标    %s"%[x.main,"  ·  ".join(x.crossings)],ui.MINT,15)
	row=g.row(g.body,4)
	if not x.early:
		var other=("newSchool" if old else "oldSchool") if x.school else ("held" if old else "old")
		if ui.guide.entrepot.bills.runs[other].views.has(str(t)):
			ui.small(row,"同刻看新账" if old else "同刻看旧账",func():go(ui,other,t),120,2)
	ui.small(row,"查计分凭据",func():open_score(ui,x),120,0)
	ui.small(g.body,"回到两份木料",back,0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()
static func check(test):
	var g=test.g
	var ui=g.rivers
	var runs=ui.guide.entrepot.bills.runs
	test.press("到期的货约")
	await test.until(func():return g.page=="行价" and g.world==runs.held.world and g.state.t==318,"last day of a pledge")
	test.expect(frame(ui)[1].carried==6,"two signed copies met on the next trip")
	test.press("342 时")
	await test.until(func():return g.page=="行价" and g.state.t==342,"signed bill expired on the way")
	test.expect(not frame(ui)[1].hostPact and frame(ui)[1].hostArrival==342,"delivery without diplomatic credit")
	test.press("同刻看旧账")
	await test.until(func():return g.world==runs.old.world and g.state.t==342,"same goods in the older ledger")
	test.expect(frame(ui)[1].hostPact,"ordinary sale counted in v55")
	test.press("同刻看新账")
	await test.until(func():return g.world==runs.held.world and g.state.t==342,"new ledger restored")
	test.press("672 时")
	await test.until(func():return g.page=="行价" and g.state.t==672,"local work and delivery")
	test.expect(frame(ui)[1].supplied==3 and frame(ui)[1].crossings.has("经济"),"three qualifying terms")
	test.press("守时的阿安")
	await test.until(func():return g.world==runs.early.world and g.state.t==85,"the timely shipment")
	test.press("145 时")
	await test.until(func():return g.state.t==145,"arrival at the first warehouse")
	test.expect(frame(ui)[1].hostPact and not frame(ui)[1].homePact,"each warehouse needs own evidence")
	test.press("新学徒")
	await test.until(func():return g.world==runs.newSchool.world and g.state.t==571,"first use by the learner")
	test.press("800 时")
	await test.until(func():return g.state.t==800,"two users, one new successor")
	test.expect(frame(ui)[1].learned==1 and not frame(ui)[1].winner,"old craft remains in use")
	test.press("同刻看旧账")
	await test.until(func():return g.world==runs.oldSchool.world and g.state.t==800,"former school score")
	test.expect(frame(ui)[1].winner.via=="科技","old scoring counted one pupil twice")
	test.press("同刻看新账")
	await test.until(func():return g.world==runs.newSchool.world and g.state.t==800,"new school score")
	test.press("920 时")
	await test.until(func():return g.state.t==920,"three exercised obligations")
	test.expect(frame(ui)[1].crossings.has("外交"),"real diplomacy")
	test.press("1198 时")
	await test.until(func():return g.state.t==1198,"new generation completed the work")
	test.expect(frame(ui)[1].crossings.has("科技") and frame(ui)[1].practice.accepted,"new apprentices counted")
	test.press("回到两份木料")
	await test.until(func():return g.page=="行价" and g.world==ui.guide.entrepot.world and g.state.t==499,"return from obligations")
