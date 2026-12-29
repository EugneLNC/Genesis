extends RefCounted

const INK=Color("102337")
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffaf94")
const SIDES={"fresh":"采用改法","old":"沿用旧令"}

static func find_story(ui):
	var archive=ui.guide.get("vanguard")
	if not archive:return []
	var t=str(int(ui.g.state.t))
	for d in archive.cases:
		for side in SIDES:
			if ui.g.world==d.worlds[side] and d.views[side].has(t):
				return [d,side,d.views[side][t]]
	return []

static func link(ui):
	if find_story(ui):
		ui.small(ui.g.body,"‹  回到前哨",func():ui.show("前哨"),0,0)

static func jump(ui,d,side,t):
	var row=d.views[side][str(int(t))]
	var p=row.lead.p if row.get("lead") else d.home
	ui.gallery.open({"world":d.worlds[side],"t":int(t),"page":"前哨","zoom":2.75,"p":p})

static func caption(d,t):
	if d.scene=="两次停发":
		if t==292:return "#5 在第 273 时缺往返口粮，#6 在第 292 时碰上公仓无余粮。军议把两份回报放在一起，试着改写远行时的分工。"
		if t==456:return "目的地相同。旧令让掌仓者随军，新令把他留在公仓，另两人集结。"
		if t==460:return "仓里只剩一份种粮。新令允许等候，能不能发粮，仍要看有人送粮回来和掌仓者签批。"
		if t==462:return "旧令一支这时才到齐，没有余粮，停止征调。另一支仍在仓前等。"
		if t==464:return "等了四小时。掌仓者按原村约签出两份粮，留足一份种粮。"
		if t==483:return "两人走了十九小时，抵达对方的粮仓。旧令一支没有出发。"
		if t==487:return "一份粮途中分食，另一份送到了前哨。能把粮送到，仍不一定守得住。"
		var old=d.views.old[str(t)]
		var fresh=d.views.fresh[str(t)]
		var cost="主队值勤从 %d 人时增到 %d 人时。"%[old.duty,fresh.duty] if old.has("duty") and fresh.has("duty") else ""
		return "阿栗退出，没能守住。%s这个时代由%s赢得科技胜利。"%[cost,fresh.get("winner","另一聚落")]
	if t==d.fork:
		return "第 %d 时的回报 #%d    %s"%[d.learned,d.basis,d.lesson]
	if t==d.start:
		if d.order=="借道":return "两边都由同三个人出发。上一队画过一张草图，等翻到第 922 时，看看领队这次往哪里走。"
		return "同一次提议，换了志愿者的分工。点上面的军令，比较谁跟着领队走。" if d.order!="分粮" else "这次连出门的人都一样。下一步看他们何时动用最后一份粮。"
	match d.scene:
		"借道入岭":
			if t<922:return "上回直距 18 格，估计要走 19 时，实际走了 25 时。两边这次仍各领两份军粮。"
			if t==922:return "旧令往东走。采用草图时，领队在原地向北转上岩丘。地图也标出了另一队此刻的位置。"
			if t<954:return "借道的一支先到一小时，却比旧路多跋涉一次。两队途中都分完了口粮，抵达时仓里也没有粮。"
			return "早到一小时仍然空手。新令一支在第 954 时回营，记下「分粮」。旧令一支晚一小时，才开始学「借道」。"
		"两处守备":
			if t<404:return "主队到公仓领粮。后卫还得自己排队、拿到武器和口粮，才能开始轮值。"
			if t<428:return "芦苇在邻村立哨。有人送到军粮只是第一步，两处都得守满一天。"
			return "第 428 时，两队都在前线守满一天。采用分哨时，阿石另领一份粮，留在后方守了 40 小时。旧令让他随主队走了。"
		"留一份粮":
			if t<590:return "上次去程就把粮吃完了。这一回，仓里同样只拨出一份。"
			if t<598:return "旧令一支先吃了最后一份。新令想把它留到前哨，遇到急需仍会分给同伴。"
			return "分食时刻变了，两支队伍都带回了战利品。多留一份粮，仍不一定能立哨。"
		"换两个人":
			if t<857:return "新队先到，领了两份军粮。旧队集齐时，只剩下村约保护的种粮。"
			if t<909:return "改派人手让他们赶上了发粮。可两份口粮都在途中吃掉，抵达时没法拨给哨所。"
			return "这次出征仍然失利。芦苇又写下「分粮」，准备下次留一份给前哨。"
		_:
			if t<335:return "一名同伴留在后方。有人保护粮道，赶往前线的人也就少了一个。"
			if t<433:return "这里看得到队员走到哪。村里的人仍须等到回报送达，才知道前线发生了什么。"
			return "旧队带着战利品归营。新队虽有人驻守粮道，委托到期时仍没收到主队回报，伤亡不明。"

static func story(ui):
	var g=ui.g
	var view=find_story(ui)
	if not view:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var d=view[0]
	var side=view[1]
	var a=view[2]
	var t=int(a.t)
	g.line("前哨的一份粮",GOLD,22)
	var chapters
	var compact=ui.guide.vanguard.cases.size()<=4
	for i in ui.guide.vanguard.cases.size():
		var entry=ui.guide.vanguard.cases[i]
		if i==0 or (not compact and i%3==0):chapters=g.row(g.body,4)
		var width=79 if compact else (106 if i<3 or ui.guide.vanguard.cases.size()>=6 else 162)
		ui.small(chapters,entry.scene,func():jump(ui,entry,side,entry.fork),width,2 if d.scene==entry.scene else 0)
	g.line("%s   ·   第 %d 时   ·   %s"%[d.name,t,d.order],MINT,17)
	var pair=g.row(g.body,4)
	for key in SIDES:ui.small(pair,SIDES[key],func():jump(ui,d,key,t),162,2 if key==side else 0)
	var bar
	for i in d.ticks.size():
		if i%4==0:bar=g.row(g.body,4)
		var h=int(d.ticks[i])
		ui.small(bar,"%d 时"%h,func():jump(ui,d,side,h),79,2 if t==h else 0)
	g.note(caption(d,t))
	for key in SIDES:
		var row=d.views[key][str(t)]
		var tone=MINT if key==side else DIM
		g.line("%s   ·   %s"%[SIDES[key],row.status],tone,16)
		var line="主队 %d 人   领 %d   分食 %d   立哨 %d   退 %d"%[row.ids.size(),row.packed,row.meals,row.usage,row.refund]
		if t==d.fork:line="主仓剩 %d 份粮。"%row.stock if row.stock!=null else "原仓已不能发粮。"
		elif row.get("unknown"):line="没有可信的回报，无法核对用粮。"
		g.line(line,DIM,14)
		if t>=d.start and row.has("duty"):
			g.line("主队累计值勤 %d 人时"%row.duty,DIM,14)
		if row.has("win"):g.line("第 %d 时获得军事胜利。"%row.win,GOLD,15)
		if row.get("held")!=null:
			var rear="后卫 %d 时"%row.watch.hours if row.get("watch") else "没有后卫"
			g.line("前线 %d 时    %s    主仓余粮 %d"%[row.held,rear,row.stock],tone,14)
		if d.order=="借道" and row.get("arrival"):
			g.line("第 %d 时抵达，跋涉 %d 时。"%[row.arrival,row.hill],tone,14)
		if d.scene=="两次停发" and row.has("waited"):
			var decision=ui.actor_name(row.approved)+"已签批" if row.get("approved") else "未签批"
			g.line("保种 %d 份    等待 %d 时    %s"%[row.seedGrain,row.waited,decision],tone,14)
	if a.names:g.line("接令    "+"、".join(a.names),LIGHT,15)
	if a.has("duration"):
		var route="直距 %d 格   预计 %d 时"%[a.distance,a.duration]
		if a.get("arrival"):route+="   实走 %d 时"%(a.arrival-a.left)
		g.line(route,LIGHT,15)
	if a.get("watch"):
		g.line("后卫%s    %s    轮值 %d 时"%[a.watch.name,a.watch.stage,a.watch.hours],MINT,15)
	elif a.get("sight"):g.line(a.sight,DIM,14)
	if a.get("action"):g.line(a.action,MINT,15)
	if a.get("notes"):g.line(a.notes,CORAL,14)
	var pins=g.row(g.body,4)
	ui.small(pins,"主仓",func():ui.visit(d.home),76,0)
	if a.get("lead"):ui.small(pins,"领队",func():ui.visit(a.lead.p),76,0)
	if a.get("watch"):ui.small(pins,"后卫",func():ui.visit(a.watch.p),76,0)
	if t>=d.start:ui.small(pins,"目的地",func():ui.visit(d.p),84,0)
	ui.small(g.body,"查看军令 #%d  ·  %s  ›"%[d.version,d.order],func():ui.show("学法",0,"队伍",d.version),0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	var change="同时改了人手与领粮办法。" if d.scene=="两次停发" else "这次集结只差「%s」一项。"%d.order
	g.line("离线种子 %d，自然开局。第 %d 时只切换军队版本。%s两边都继续学习。线条标出领队足迹。"%[d.seed,d.fork,change],DIM,14)
	g.queue_redraw()

static func mark(ui):
	var v=find_story(ui)
	if not v:return
	var d=v[0]
	var a=v[2]
	var g=ui.g
	var rect=g.get_viewport_rect()
	var color=MINT if v[1]=="fresh" else GOLD
	for i in range(1,a.track.size()):
		var start=g.screen(int(a.track[i-1]))
		var end=g.screen(int(a.track[i]))
		if not rect.has_point(start) and not rect.has_point(end):continue
		g.draw_line(start,end,INK,5)
		g.draw_line(start,end,color,2)
	var tags=[[d.home,"主仓",GOLD,Vector2(-76,-52)]]
	if a.get("lead"):tags.append([a.lead.p,"领队 · "+a.lead.name,color,Vector2(76,-52)])
	if a.get("watch"):tags.append([a.watch.p,"后卫 · "+a.watch.name,CORAL,Vector2(72,54)])
	if d.order=="借道" and a.t==922:
		var key="old" if v[1]=="fresh" else "fresh"
		tags.append([d.views[key]["922"].lead.p,SIDES[key],CORAL,Vector2(-80,62)])
	for item in tags:
		var p=g.screen(int(item[0]))
		if not rect.has_point(p):continue
		var to=(p+item[3]).clamp(Vector2(82,22),rect.size-Vector2(82,22))
		var radius=g.zoom*6
		g.draw_arc(p,radius,0,TAU,32,INK,4)
		g.draw_arc(p,radius,0,TAU,32,item[2],2)
		g.draw_line(p+(to-p).normalized()*radius,to,item[2],2)
		ui.trial.pin(to,item[1],item[2])

static func check(t):
	var g=t.g
	var data=g.rivers.guide.get("vanguard")
	if not data:return
	await t.browse(t.chapter("前哨的一份粮"))
	var first=data.cases[0]
	t.press("428 时")
	await t.until(func():return g.page=="前哨" and g.state.t==428 and find_story(g.rivers),"post chronology")
	var a=first.views.fresh["428"]
	t.expect(a.held==24 and a.watch.hours==40 and a.win==428,"real campaign receipts")
	var old=first.views.old["428"]
	t.expect(old.held==24 and old.watch==null and old.stock==a.stock+1 and not old.has("win"),"one ration for the rear guard")
	t.expect(g.origin[int(a.lead.id)][0][1]==a.lead.p,"real leader position")
	t.press("后卫")
	t.expect(g.point==a.watch.p,"rear guard position")
	await g.capture("vanguard")
	t.press("沿用旧令")
	await t.until(func():return g.world==first.worlds.old and g.state.t==428 and g.page=="前哨","same-hour comparison")
	t.press("留一份粮")
	await t.until(func():return g.world==data.cases[1].worlds.old and g.state.t==577 and g.page=="前哨","next case")
	t.press("590 时")
	await t.until(func():return g.state.t==590 and g.page=="前哨","before the ration")
	t.press("采用改法")
	await t.until(func():return g.world==data.cases[1].worlds.fresh and g.state.t==590 and g.page=="前哨","after the ration")
	t.expect(find_story(g.rivers)[2].meals==0 and data.cases[1].views.old["590"].meals==1,"last ration held")
	t.press("查看军令")
	await t.until(func():return g.page=="学法" and g.rivers.cache.get("chosen",{}).get("id")==data.cases[1].version,"show deployment code")
	if data.cases.size()<5:return
	t.press("‹  回到前哨")
	await t.until(func():return g.page=="前哨","journey after reading code")
	t.press("借道入岭")
	var mountain=data.cases[4]
	await t.until(func():return g.world==mountain.worlds.fresh and g.state.t==628 and g.page=="前哨","returner's sketch")
	t.press("922 时")
	await t.until(func():return g.state.t==922 and g.page=="前哨","turn north")
	var first_turn=mountain.views.fresh["922"].turn
	t.expect(first_turn.next==32633 and g.origin[19][0][1]==32633,"witnessed turn in the pass")
	await g.capture("vanguard-ridge")
	t.press("沿用旧令")
	await t.until(func():return g.world==mountain.worlds.old and g.state.t==922 and g.page=="前哨","turn east")
	t.expect(g.origin[19][0][1]==first_turn.old and first_turn.old==32890,"old route on the same hour")
	t.press("955 时")
	await t.until(func():return g.state.t==955 and g.page=="前哨","two empty returns")
	t.expect(mountain.views.fresh["955"].arrival+1==mountain.views.old["955"].arrival,"earlier arrival")
	t.expect(not mountain.views.fresh["955"].ok and not mountain.views.old["955"].ok,"neither returned with loot")
	if data.cases.size()<6:return
	t.press("两次停发")
	var depot=data.cases[5]
	await t.until(func():return g.world==depot.worlds.old and g.state.t==292 and g.page=="前哨","two depot refusals")
	t.press("464 时")
	await t.until(func():return g.state.t==464 and g.page=="前哨","old depot rule")
	t.expect(depot.views.old["464"].packed==0 and depot.views.old["464"].ids.size()==3,"seed grain protected")
	t.press("采用改法")
	await t.until(func():return g.world==depot.worlds.fresh and g.state.t==464 and g.page=="前哨","wait for signature")
	var issued=find_story(g.rivers)[2]
	t.expect(issued.packed==2 and issued.waited==4 and issued.approved==2 and issued.stayed==2,"signed grant from the same officer")
	await g.capture("vanguard-council")
	t.press("555 时")
	await t.until(func():return g.state.t==555 and g.page=="前哨","late withdrawal")
	var home=find_story(g.rivers)[2]
	t.expect(home.usage==1 and home.meals==1 and not home.ok and home.via=="科技","supply without victory")
	if home.has("duty"):
		t.expect(home.duty==191 and depot.views.old["555"].duty==18,"one count per person per hour")
	t.press("查看军令")
	await t.until(func():return g.page=="学法" and g.rivers.cache.get("chosen",{}).get("id")==depot.version,"read two signed refusals")
	t.expect(g.rivers.cache.chosen.amendment.samples.size()==2,"both mandates retained in the program")
