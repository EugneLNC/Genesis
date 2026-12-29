extends RefCounted

# Both stories use real game frames. The branch starts one hour before the
# second vote, so its two earlier landmarks open the common source world.
const TITLE="谁用上了苍松的新路"
const GOLD=Color("ffdb89")
const MINT=Color("8eeac6")
const DIM=Color("b6cad5")
const SKY=Color("9ad6f8")
const FIRE=Color("ffa98a")
const INK=Color("132a3d")
const HEAD=["阿苔提议修路","路上有人，货没到","议事前一小时","七票赞成，一票反对","同一拨人，两处工地","邻村来请粮","阿月回村","两份粮到了","投反对票的人","木头送到了吗","又得选路了","村里后来怎样了"]
const NEXT=["翻货单","去议事","看投票","看工地","谁来领粮","跟阿月走","查入仓","看反对者","去看木料","看下一票","看后来","从头再看"]

static func locate(ui):
	var s=ui.guide.get("crossingvote",{})
	if not s:return Vector2i(-1,-1)
	return Vector2i(s.runs.find_custom(func(x):return int(x.world)==int(ui.g.world)),s.at.find_custom(func(t):return int(ui.g.state.t)==int(t)))

static func seek(ui,k,i):
	var s=ui.guide.crossingvote
	var r=s.runs[0 if i<2 else k]
	var f=r.frames[i]
	ui.gallery.open({"page":"修路","world":r.world,"t":int(f.t),"p":int(f.p),"zoom":2.6})

static func words(i,held):
	match i:
		0:return "阿苔提议在苍松村口铺路。乡亲们看准了脚印多的地方。过两天，去主仓翻翻交货单。"
		1:return "这条路确实有人走。可修好后两天，本村没有一趟入仓货物走这里，旁路倒有两趟。村里决定换个选法。"
		2:return "从此刻分出两份记录。只改下一次表决的选址次序，一边照旧看人流，一边用交货单给同级路段排先后。"
		3:
			if held:return "西路人多，阿栗提议先铺这里。阿栗35不愿耽误手头的活，投了反对票。切换到另一边，看看他改主意了吗？"
			return "东路有两趟交货，西路只有一趟。阿栗提议先铺东路。阿栗35不愿耽误手头的活，投了反对票。"
		4:return "同样的三位乡亲，各用了两份木头、一份口粮和五个工时。两村刚迎来道路时代，算的都是此前铺好的路。"
		5:return "芦苇的阿月来请粮，苍松仓里实实在在拨出了两份。看他回村时，会不会用上刚修好的路。"
		6:
			if held:return "阿月带着粮从村东离开。村民铺的路在西边，他走的是土路。"
			return "阿月带着两份粮经过东路。货还在他身上，芦苇的仓里一份也没收到。"
		7:return "两边的阿月在同一小时把两份粮送回芦苇。东路派上了用场，可他没更早到。这是邻村互助，不能算买卖收入。"
		8:
			if held:return "投反对票的阿栗35背着木头回来，正好走上了他反对修的西路。他能把多少木料交到仓里？"
			return "阿栗35还在林子边，木头尚未进仓。切到沿用人流的那边，看看这位反对者此时走在哪里。"
		9:
			if held:return "阿栗35把两份木料交进了苍松主仓。距完工已过去 58 小时，超过了议事者最先核对的两天。"
			return "这一边，阿栗35还没有来交木头。刚修好的路倒是帮芦苇运过一次粮。"
		10:
			if held:return "这回也用货单。西路已经铺好，六人支持往西北再铺一段，四人反对。"
			return "东路头两天没接到本村货物，邻村请粮另计。村民再次翻看货单，六人赞成回头修西路，四人反对。"
		_:return "先铺西路的村子余粮多，先铺东路的村子多一位居民。后来两村还有各自的买卖和生计，余粮差额不能全记在一条路上。"

static func caption(v,i):
	var q=v.frames[i]
	match i:
		0:return "苍松村南 · 已完工"
		1:return "村南 0 趟 · 旁路 2 趟"
		2:return "同一小时 · 主仓 %d 粮"%q.grain
		3:return ("西路" if v.held else "东路")+" · 7 赞成 1 反对"
		4:return "第 %d 时完工 · 2 木 1 粮"%q.project.end
		5:return "苍松拨出 2 粮"
		6:return "走土路" if v.held else "走新铺的东路"
		7:return "芦苇入库 2 粮"
		8:return "阿栗35走西路" if v.held else "阿栗35在林边"
		9:return "阿栗35交了 2 木" if v.held else "没有他的交货单"
		10:return ("西北" if v.held else "西路")+" · 6 赞成 4 反对"
		_:return "%d 人 · %d 粮 · %d 木"%[q.n,q.grain,q.wood]

static func plan(ui,z):
	var g=ui.g
	var s=ui.guide.crossingvote
	var f=s.runs[0].frames
	var change=f[1].lesson.change
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到这一刻",func():seek(ui,z.x,z.y),0,0)
	g.line("从人流到货单",GOLD,19)
	g.note("乡亲们先决定做什么工程。要是几条路同样要紧，以前按脚印多少排先后。第一次复盘后，村民试着参考主仓的交货单。")
	g.line("原先　"+change.prior,DIM,16)
	g.line("复盘后　"+change.code,MINT,16)
	g.line("trips 是近三天经这里向主仓交货的趟数。同分再看脚印。只看本村亲自带回的消息。",SKY,15)
	g.line("复盘只参考过 %d 次工程。旧路口没有货，另一路口有 %d 趟。下回还得等村民投票，修好后再查两天。"%[change.n,change.bypassed],DIM,15)
	if z.y<3:return
	g.line("道路时代从哪一天开始？",GOLD,18)
	for u in f[3].era.proof:
		g.line("第 %d 时  苍松 %d 趟 · 芦苇 %d 趟"%[u[0],u[1][1],u[2][1]],MINT,15)
	g.line("两地连续三期达标。第 480 时投票的路还没动工，不能把换代归功于它。",SKY,15)

static func story(ui):
	var g=ui.g
	var z=locate(ui)
	if z.x<0 or z.y<0:
		ui.small(g.body,"返回图集",ui.gallery.back,0,0)
		return
	var s=ui.guide.crossingvote
	var r=s.runs[z.x]
	var f=r.frames[z.y]
	g.busy_label.text=TITLE
	var nav=g.row(g.body,4)
	for n in 4:
		var at=[0,3,6,10][n]
		var chapter=0 if z.y<3 else (1 if z.y<6 else (2 if z.y<10 else 3))
		ui.small(nav,["上回","投票","送货","后来"][n],func():seek(ui,z.x,at),80,2 if chapter==n else 0)
	g.line("第 %d 时 · %s"%[f.t,HEAD[z.y]],GOLD,19)
	g.note(words(z.y,r.held))
	var row=g.row(g.body,4)
	ui.small(row,"‹ 上一幕",func():seek(ui,z.x,z.y-1),90,0).disabled=z.y==0
	ui.small(row,NEXT[z.y]+"  ›",func():seek(ui,z.x,(z.y+1)%s.at.size()),139,2)
	ui.small(row,"再看现场",func():seek(ui,z.x,z.y),98,0)
	if z.y<2:
		g.line("两边共同的经历",SKY,15)
		g.line(caption(r,z.y),MINT,16)
	else:
		var toggle=g.row(g.body,4)
		for k in 2:
			ui.small(toggle,s.runs[k].label,func():seek(ui,k,z.y),165,2 if k==z.x else 0)
		for k in 2:
			g.line(s.runs[k].label+"　"+caption(s.runs[k],z.y),MINT if k==z.x else DIM,15)
	var last=g.row(g.body,4)
	ui.small(last,"看选路程序",func():plan(ui,z),165,0).disabled=z.y==0
	ui.small(last,"返回图集",ui.gallery.back,165,0)
	g.queue_redraw()

static func pin(ui,p,text,tone,offset):
	var g=ui.g
	var pt=g.screen(int(p))
	var rect=g.get_viewport_rect()
	var edge=g.card.position.x if g.card.visible else rect.end.x
	if pt.x<4 or pt.x>edge or pt.y<84 or pt.y>rect.end.y-118:return
	var pos=pt+offset
	var pad=g.ui_font.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x*.5+15
	pos.x=clampf(pos.x,pad,edge-pad-10)
	pos.y=clampf(pos.y,115,rect.end.y-142)
	var radius=g.zoom*7
	g.draw_arc(pt,radius,0,TAU,32,INK,5)
	g.draw_arc(pt,radius,0,TAU,32,tone,2)
	var start=pt+(pos-pt).normalized()*radius
	g.draw_line(start,pos,INK,5)
	g.draw_line(start,pos,tone,2)
	ui.trial.pin(pos,text,tone)

static func mark(ui):
	var z=locate(ui)
	if z.x<0 or z.y<0:return
	var s=ui.guide.crossingvote
	var r=s.runs[z.x]
	var q=r.frames[z.y]
	var tone=SKY if r.held else MINT
	var label=""
	if z.y==1:
		pin(ui,q.lesson.other,"旁路 · 2 趟",MINT,Vector2(90,-65))
		pin(ui,q.p,"村南 · 0 趟",FIRE,Vector2(-98,65))
		return
	if z.y==2:
		pin(ui,s.home,"苍松主仓 · %d 粮"%q.grain,GOLD,Vector2(-10,78))
		return
	if z.y in [3,4]:
		for k in 2:
			var route=s.runs[k].frames[3].project
			var active=z.x==k
			var title="西路 · 1 趟" if k else "东路 · 2 趟"
			if active and z.y==3:title="西路 · 7 票" if k else "东路 · 7 票"
			if active and z.y==4:title="西路 · 5 工时" if k else "东路 · 5 工时"
			pin(ui,route.p,title,tone if active else DIM,Vector2(-102 if k else 102,-72))
		pin(ui,s.home,"苍松主仓" if z.y<4 else "支出 2 木 1 粮",GOLD,Vector2(-10,78))
		return
	match z.y:
		0:label="阿苔提议 · 已完工"
		5:label="苍松 · 拨出 2 粮"
		6:label="阿月 · 土路" if r.held else "阿月 · 东路"
		7:label="芦苇 · 入库 2 粮"
		8:label="阿栗35 · 西路" if r.held else "阿栗35 · 林边"
		9:label="苍松 · 收到 2 木" if r.held else "苍松 · 还没交木"
		10:label="下一条路 · 6 票"
		_:label="苍松 · %d 人 %d 粮"%[q.n,q.grain]
	pin(ui,q.p,label,tone,Vector2(60,-78))

static func checked(test,k,i):
	var g=test.g
	var ui=g.rivers
	var f=ui.guide.crossingvote.runs[k].frames[i]
	await test.until(func():return g.page=="修路" and locate(ui)==Vector2i(k,i),"road vote "+str([k,i]))
	test.expect(int(g.point)==int(f.p) and int(g.state.t)==int(f.t),"road vote time and place")
	test.expect(g.busy_label.text==TITLE,"road vote title")
	if f.who:
		test.expect(g.origin.has(int(f.who)) and int(g.origin[int(f.who)][0][1])==int(f.p),"carrier on map")
	var ret=test.find_button(g.body,"返回图集")
	test.expect(ret!=null and ret.get_global_rect().end.y<=g.scroll.get_global_rect().end.y+2 and ret.get_global_rect().end.x<=g.scroll.get_global_rect().end.x+2,"road vote controls fit")

static func check(test):
	var g=test.g
	await test.browse(test.chapter(TITLE))
	await checked(test,0,0)
	for i in range(1,NEXT.size()):
		test.press(NEXT[i-1])
		await checked(test,0,i)
		if i==3:
			await g.capture("road-ballot")
			test.press("看选路程序")
			await test.delay()
			test.expect(g.body.get_children().any(func(c):return c is Label and c.text.contains("x.trips")),"road program shown")
			test.press("‹ 回到这一刻")
			await checked(test,0,i)
		if i==6:await g.capture("road-grain")
		if i<2:continue
		test.press("沿用人流")
		await checked(test,1,i)
		if i==8:await g.capture("road-wood")
		test.press("参考货单")
		await checked(test,0,i)
	test.press("投票")
	await checked(test,0,3)
	test.press("上回")
	await checked(test,0,0)
