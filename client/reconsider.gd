extends RefCounted
# Recorded hours are sparse. Show the time and the edition explicitly.
const MINT=Color("82e3bf")
const PEACH=Color("ffab83")
const WORDS={
	54:"阿白还在找吃的。居民会边走边想，这次回话用了十个世界小时。",
	64:"第一版叫「饥前止探」。阿白给自己立了条规矩，饿着又吃不到，就得重想。此时饱食只剩 8。",
	72:"阿白从阿月那里听说了水源。饱食已经见底，这条消息还没能解决眼前的饥饿。",
	76:"整整十二小时都饿着，生命掉了 20。第一版只接管过一次行动。阿白依照自己的判断提出再想一次，下回还要试试仓空了怎么办。",
	80:"阿白第一次成功采食。此时第二版还没有写出来。看起来的进步，究竟该算在谁头上？",
	88:"又过了八小时，阿白才等到下一次复盘。提交给模型的有上次代码、亲历的饥饿，也有阿白自己选的加试。",
	103:"第二版收到。过去只在挨饿又没吃到时重想，这一次连判断成败的办法也改了。256 种可能的经历中，有 192 种会改判或换题。",
	114:"新一轮观察没有再挨饿。拿新办法回到旧困境，双方却都饿了十二小时、走了同一条路。旧试跑还会冻结部分学习，不能据此把好转归功于第二版。",
	424:"轮到阿鹿。仓里没粮的加试中，危险从 15 小时降到 9 小时，低粮试验却从 9 增至 11。眼前境况已变，阿鹿先把这份办法留着。",
	477:"第 476 时又碰上相似的处境，阿鹿才开始试用。接下来几天，看看谁愿意学，谁又会放弃。",
	597:"同一套「探途稳粮」，阿青、阿木和阿岚先后从阿鹿那里学去。点名字，看看他们当时在哪里。",
	653:"阿木先停了下来。阿鹿自己仍在用这套办法。再过八个小时，会有更多人学会它。",
	661:"阿鹿前后共用过 145 次。最近一次观察，低饱食从此前的 1 小时增至 12 小时，阿鹿决定退回旧办法。消息还没传到每个人那里。",
	720:"阿鹿再次提出新办法。低粮试验的危险从 0 增至 14 小时，这一版被搁置。五名同伴仍各自依据亲历和听说的消息做决定。",
	888:"五人中，两人试过后遇到困难，两人听到阿鹿更正。阿溪还在用，已经试了 189 次，仍没有足够证据表明这招对自己有益。"
}

static func jump(ui,t):
	var d=ui.guide.reconsider
	ui.gallery.open({"page":"再想","t":int(t),"world":d.world,"p":d.views[str(int(t))].p,"zoom":2.5 if t<500 else 1.5})

static func locate(ui):
	var d=ui.guide.get("reconsider")
	if d and d.world==ui.g.world:return d.views.get(str(int(ui.g.state.t)))
	return null

static func story(ui):
	var g=ui.g
	var a=locate(ui)
	if not a:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var d=ui.guide.reconsider
	var t=int(g.state.t)
	var i=d.frames.find(float(t))
	if i<0:i=d.frames.find(t)
	g.line("谁说了算" if t>=400 else "那十二个小时",ui.GOLD,22)
	var r=g.row(g.body,4)
	ui.small(r,"阿白 · 重想",func():jump(ui,54),150,2 if t<400 else 0)
	ui.small(r,"阿鹿 · 传播",func():jump(ui,424),150,2 if t>=400 else 0)
	r=g.row(g.body,4)
	if i>0:ui.small(r,"‹ 上一刻",func():jump(ui,d.frames[i-1]),103,0)
	ui.small(r,"第 %d 时"%t,func():ui.visit(a.p),104,1)
	if i+1<d.frames.size():ui.small(r,"下一刻 ›",func():jump(ui,d.frames[i+1]),103,2)
	g.line("%s    %s    饱食 %d    生命 %d"%[a.name,a.act,a.food,a.hp],MINT,16)
	g.note(WORDS[t])
	if t<400:
		g.line("低饱食时数   ·   实际经历",ui.GOLD,15)
		for ver in ["V1","V2"]:
			var h=d.versions[ver].evaluator.last
			if t>=h.end:
				g.line("%d 至 %d 时     %s     %d / 12"%[h.begin,h.end,ver,h.low],ui.LIGHT,15)
				ui.bar_chart(h.low,12,"ffc875" if h.low else "82e3bf")
		if t>=64:ui.small(g.body,"V1 · 看阿白如何判断失败",func():g.compare_version(d.versions.V1),0,0)
		if t>=103:ui.small(g.body,"V2 · 用两版走一遍旧路",func():g.compare_version(d.versions.V2,false,false,false,true),0,2)
	else:
		ui.small(g.body,"V4 · 看空仓时的两条路",func():g.compare_version(d.versions.V4,false,false,true),0,2)
		if t>=720:ui.small(g.body,"V7 · 查看没通过的改法",func():g.compare_version(d.versions.V7,true),0,0)
		for x in a.team:
			var label="停用" if x.off else "试用"
			var suffix=x.why.trim_prefix("实况观察结束，")
			ui.small(g.body,"%s    第 %d 时学会    %s · %d 次"%[x.name,x.since,label,x.uses],func():ui.visit(x.p),0,0 if x.off else 1)
			g.line(suffix,PEACH if x.off else MINT,15)
	g.note("铜岭山口 756   ·   实际模型自动复盘。按时间摘录保存的进程，版本详情含后续观察。")
	ui.small(g.body,"返回亲历河谷",ui.gallery.back)
	g.queue_redraw()

static func mark(ui):
	var a=locate(ui)
	if not a:return
	var g=ui.g
	var team=a.team if a.team else [a]
	var taken=[]
	for x in team:
		var pos=g.screen(int(x.p))
		if not g.get_viewport_rect().grow(16).has_point(pos):continue
		var tone=ui.GOLD if x.id==a.id else (PEACH if x.off else MINT)
		g.draw_arc(pos,g.zoom*5+5,0,TAU,28,tone,2)
		var at=pos+Vector2(0,-45)
		var k=0
		while k<6:
			var ok=true
			for point in taken:
				if absf(point.x-at.x)<85 and absf(point.y-at.y)<32:ok=false;break
			if ok:break
			k+=1
			at=pos+Vector2((-48 if k%2 else 48)*(1+(k%3)),35*(1+int(k/2.0)))
		taken.append(at)
		g.draw_line(pos,at,tone,1.5,true)
		ui.trial.pin(at,x.name,tone)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("再想一次"))
	test.expect(g.page=="再想" and g.state.t==54,"actual assessor")
	test.press("下一刻")
	await test.until(func():return g.page=="再想" and g.state.t==64,"first answer")
	jump(ui,114)
	await test.until(func():return g.page=="再想" and g.state.t==114,"post review")
	test.press("V2 · 用两版")
	test.expect(g.page=="策略对照" and g.contrast_version=="V2","lesson chart")
	test.press("‹ 回到再想")
	test.press("阿鹿 · 传播")
	await test.until(func():return g.page=="再想" and g.state.t==424,"teacher")
	jump(ui,888)
	await test.until(func():return g.page=="再想" and g.state.t==888,"diffusion")
	test.expect(locate(ui).team.size()==6,"five learners")
	test.press("阿溪38")
	test.press("V7 · 查看")
	test.expect(g.page=="策略对照" and g.contrast_version=="V7","rejected policy")
	test.press("‹ 回到再想")
