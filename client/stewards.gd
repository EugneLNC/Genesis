extends RefCounted

const TITLE="阿木投了反对票"
const MapPin=preload("res://crossingvote.gd")
const GOLD=Color("ffdb89")
const MINT=Color("8eeac6")
const SKY=Color("9ad6f8")
const DIM=Color("bfced6")
const HEAD=["阿月又接了一趟差","三次空班","谁来押木料","同一人，两张票","船造好了吗","核对工料","第一位乘客","谁用上了渡船"]
const NEXT=["等阿月回村","去看新工地","看两次投票","九小时后","对工料","等人过河","再看后来","从头再看"]

static func place(ui):
	var s=ui.guide.get("stewards")
	if not s:return Vector2i(-1,-1)
	return Vector2i(s.runs.find_custom(func(r):return int(r.world)==int(ui.g.world)),s.at.find_custom(func(t):return int(t)==int(ui.g.state.t)))

static func seek(ui,k,i):
	var r=ui.guide.stewards.runs[0 if i<2 else k]
	var f=r.frames[i]
	ui.gallery.open({"page":"押料","world":r.world,"t":int(f.t),"p":int(f.p),"zoom":2.75})

static func story_text(i,held):
	match i:
		0:return "阿月接下了铺路的活。刚从公仓领了料，又被村民推去邻村换石头。工地上还有两个帮手，谁能把料送过去？"
		1:return "邻村不肯出石头，阿月带回一份粮。工地已点过三次工，料还在阿月手上。芦苇村决定，下次可以再投一票，请人代领。"
		2:return "这回要在浅滩造船。阿木还在路上，阿月就在仓边。从这一刻分开看，一边允许多投一票，另一边只在这次沿用原办法。"
		3:
			if held:return "五人赞成造船，只有阿石反对。按原办法，只许排在工单第一位的阿木领料。仓里还剩四份木料，一份没动。"
			return "阿木赞成造船，却说不愿耽误手头的活，反对请人代领。阿月自己投了赞成票。四人赞成、两人反对，阿月领了料。"
		4:
			if held:return "阿木在第 206 时领到了料，还在往渡口赶。切到联名代领那边，看看同一处浅滩。"
			return "阿月在第 210 时把料送到。大伙干完九个工时，渡船已经下水。河岸边还没有人过来。"
		5:return "两边都造好了。各从主仓领走四份木头、一份工粮，各花九个工时。阿月押料这边早四小时完工，谁先送人过河？"
		6:return "先载人的是晚造好的船。第 269 时，唯一反对造船的阿石带着货过了河。另一边的船还在等第一位乘客。"
		_:return "两边后来都修了三次船。早完工的一边过河的人次更少，村里存粮却更多。乡亲们还在种地、做买卖，余粮不能全算在这艘船头上。"

static func caption(r,i):
	var q=r.frames[i]
	match i:
		2:return "%d 木 · %d 粮 · 同一座主仓"%[q.wood,q.grain]
		3:return "等阿木领料" if r.held else "阿月领了 4 木 1 粮"
		4:return "还在运料" if r.held else "造船完成 · 9 工时"
		5:return "第 %d 时送达 · 第 %d 时造好"%[q.ferry.delivered,q.ferry.end]
		6:return "阿石先过河 · 带着货" if r.held else "还没人过河"
		_:return "%d 趟 · 带货 %d 趟 · %d 粮"%[q.ferry.uses,q.ferry.cargo,q.grain]

static func book(ui,z):
	var g=ui.g
	var s=ui.guide.stewards
	var a=s.runs[0].frames
	var change=a[1].revision
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到渡口",func():seek(ui,z.x,z.y),0,0)
	g.line("芦苇村的点工簿",GOLD,19)
	g.line("第 107 时领料，108 时出使。村里直到第 153 时听到本人回报，才改了规矩。",DIM,16)
	for t in a[1].report.missed:g.line("第 %d 时　点工缺料 · 押料人还没回村"%t,SKY,15)
	if z.y>=3:
		var v=a[3].second
		g.line("第 204 时 · 联名代领这一边",GOLD,17)
		for x in v.reasons:
			if int(x[0])==9:g.line("阿木反对　"+x[2],SKY,16)
			if int(x[0])==11:g.line("阿月赞成　"+x[2],MINT,16)
		g.line("只到第 %d 时点工前有效。原先的人仍能取料，谁先领到谁送。"%v.until,DIM,15)
	if z.y==7:
		for r in s.runs:
			var q=r.frames[-1]
			g.line("%s　首渡 %d 时 · %s · 村里 %d 人"%[r.label,r.first.t,r.first.by,q.n],MINT,15)
	g.line("村民改写的办法",GOLD,17)
	g.line("原来　"+change.before,DIM,15)
	g.line("备料时先看有没有人刚误了工又被派过差，再问在仓边的工人。救急或已有约定的商差不能随意推迟。",DIM,15)
	g.entry(change.after,130,func(_s):pass).editable=false

static func story(ui):
	var g=ui.g
	var z=place(ui)
	if z.x<0 or z.y<0:
		ui.small(g.body,"返回图集",ui.gallery.back,0,0)
		return
	var s=ui.guide.stewards
	var r=s.runs[z.x]
	var i=z.y
	g.busy_label.text=TITLE
	g.line("第 %d 时 · %s"%[s.at[i],HEAD[i]],GOLD,19)
	g.note(story_text(i,r.held))
	var nav=g.row(g.body,4)
	ui.small(nav,"‹ 上一幕",func():seek(ui,z.x,i-1),90,0).disabled=i==0
	ui.small(nav,NEXT[i]+"  ›",func():seek(ui,z.x,(i+1)%s.at.size()),140,2)
	ui.small(nav,"再看现场",func():seek(ui,z.x,i),98,0)
	if i<2:
		g.line("两边共同的经历",SKY,16)
		g.line("点工时辰　120、132、144" if i==1 else "阿月领料 · 第 107 时",MINT,16)
	else:
		var row=g.row(g.body,4)
		for k in 2:ui.small(row,s.runs[k].label,func():seek(ui,k,i),165,2 if k==z.x else 0)
		for k in 2:g.line(s.runs[k].label+"　"+caption(s.runs[k],i),MINT if k==z.x else DIM,15)
	var last=g.row(g.body,4)
	ui.small(last,"翻点工簿",func():book(ui,z),165,0).disabled=i==0
	ui.small(last,"返回图集",ui.gallery.back,165,0)
	g.queue_redraw()

static func mark(ui):
	var z=place(ui)
	if z.x<0 or z.y<0:return
	var s=ui.guide.stewards
	var r=s.runs[z.x]
	var q=r.frames[z.y]
	var tone=SKY if r.held else MINT
	if z.y<2:
		MapPin.pin(ui,q.moon,"阿月 · 出使" if z.y==0 else "阿月回来了",GOLD,Vector2(-62,-67))
	elif z.y<4:
		var tag="主仓 · 4 木" if z.y==2 or r.held else "阿月 · 已领料"
		MapPin.pin(ui,s.home,tag,GOLD,Vector2(-96,-55))
		MapPin.pin(ui,q.mu,"阿木 · 反对代领" if z.y==3 and not r.held else "阿木 · 在路上",tone,Vector2(98,64))
	else:
		var text="带货过河 %d 趟"%q.ferry.cargo
		if z.y==4:text="等阿木送料" if r.held else "渡船下水"
		if z.y==5:text="第 %d 时造好"%q.ferry.end
		if z.y==6:text="阿石先过河" if r.held else "还没有乘客"
		MapPin.pin(ui,s.site,text,tone,Vector2(65,73))
		if z.y==7:MapPin.pin(ui,s.home,"芦苇 · %d 粮"%q.grain,GOLD,Vector2(-80,-49))

static func checked(test,k,i):
	var g=test.g
	await test.until(func():return g.page=="押料" and place(g.rivers)==Vector2i(k,i),"ferry vote "+str([k,i]))
	var f=g.rivers.guide.stewards.runs[k].frames[i]
	test.expect(int(g.point)==int(f.p) and g.busy_label.text==TITLE,"ferry focus and title")
	var b=test.find_button(g.body,"返回图集")
	test.expect(b!=null and b.get_global_rect().end.y<=g.scroll.get_global_rect().end.y+2 and b.get_global_rect().end.x<=g.scroll.get_global_rect().end.x+2,"ferry buttons visible")

static func check(test):
	var g=test.g
	await test.browse(test.chapter(TITLE))
	await checked(test,0,0)
	for i in range(1,NEXT.size()):
		test.press(NEXT[i-1])
		await checked(test,0,i)
		if i==3:
			await g.capture("stewards-vote")
			test.press("翻点工簿")
			await test.delay()
			test.expect(g.body.get_children().any(func(c):return c is TextEdit and c.text.contains("联名押料") and not c.editable),"ferry procedure")
			test.press("‹ 回到渡口")
			await checked(test,0,i)
		if i<2:continue
		test.press("原人押运")
		await checked(test,1,i)
		if i==6:await g.capture("stewards-passenger")
		test.press("联名代领")
		await checked(test,0,i)
	test.press("从头再看")
	await checked(test,0,0)
