extends RefCounted

# Both pages read the same dated receipts. A comparison always seeks to the
# same hour, even after the two villages have chosen different travellers.
const TITLE="阿青给自己开不了粮单"
const GOLD=Color("ffdb89")
const MINT=Color("8eeac6")
const FIRE=Color("ffa98a")
const SKY=Color("9ad6f8")
const DIM=Color("b6cad5")
const INK=Color("132a3d")
const NEXT=["去主仓","去分仓","谁去探路","看头一车","看下一趟","查入仓","看两种收成","从头再看"]
const HEAD=["两位乡亲点了头","只剩种粮","仓里还有 33 粮","同一趟探路","木料全退了回来","谁留下批粮","粮有没有到","后来换到了什么"]
const GOODS={"stock":"粮","wood":"木","stone":"石"}

static func locate(ui):
	var d=ui.guide.get("counters",{})
	if not d:return Vector2i(-1,-1)
	var side=d.runs.find_custom(func(r):return int(r.world)==int(ui.g.world))
	var i=d.at.find_custom(func(t):return int(t)==int(ui.g.state.t))
	return Vector2i(side,i)

static func seek(ui,k,i):
	var run=ui.guide.counters.runs[k]
	var f=run.frames[i]
	ui.gallery.open({"page":"批粮","world":run.world,"t":int(f.t),"p":int(f.p),"zoom":2.25})

static func prose(i,held):
	match i:
		0:return "苍松缺木头。阿青提议拿一份粮去换，阿冬和阿草都赞成。他们同意的是这趟买卖。领粮还得请掌仓人签字。"
		1:return "阿青走到主仓，五份粮全要留种。阿冬刚从南边带回一条消息，分仓还有余粮。阿青赶过去，还来得及吗？"
		2:
			if held:return "阿青自己就是掌仓人，一份也没领到。这份记录漏掉了谁来签字。商队只记住路远，决定带上干粮。"
			return "跑了十三个工时，一份也没领到。掌仓人正是阿青，不能给自己签字。商队改了分工，下回让掌仓人留下。"
		3:
			if held:return "阿青出门探路。这份安排提醒他路远要带粮，没给新掌仓人阿草留出专门的差事。"
			return "掌仓人已换成阿草。阿青出门打探，阿草按新分工留在村里。两份记录中，阿青都还没带货。"
		4:
			if held:return "那边的粮只够自己吃。阿青带去两份木头，全退了回来。这一边又学了一条，后方缺粮就先缓一缓。"
			return "阿青带了三份木头，对岸的粮却只够自己吃。三份木头原样退回。商队留下原来的分工，又学会远行带粮。"
		5:
			if held:return "这一边，阿草自己出门探路。此刻还没有商队带货出村。切到另一份记录，看看阿青走到哪儿了。"
			return "这次阿夏支持阿青，另一位乡亲没有同行。阿夏留下掌仓，阿青领了两份木头。木料出仓，还得等他把粮运回来。"
		6:
			if held:return "这边才刚出发。阿冬带出的是两份粮，村里想要石头。同一时刻，另一边的粮单已经结清。"
			return "阿青把两份粮送进了主仓。来回用了四十四个工时。村里今天多了粮，这批粮最后给谁吃，还要另查领用凭据。"
		_:return "记住签字冲突的村子换回了粮，另一边用粮换了石头。两村后来缺的东西也变了。这一次分岔还看不出哪条路总会赢。"

static func short_result(x,i,held):
	match i:
		0:return "提议换木  ·  %d 人支持"%x.trip.yes.size()
		1:return "主仓留种 %d  ·  领出 0"%x.kept
		2:return "学会带干粮" if held else "学会留掌仓人"
		3:return "阿青探路，没定留守人" if held else "阿青探路，阿草留守"
		4:return "退回 %d 木  ·  %d 人时"%[x.bill.back,x.bill.hours]
		5:return "阿草探路" if held else "阿夏留下，阿青运木"
		6:return "带 2 粮在路上" if held else "2 粮已入仓"
		_:return "%d %s 换回 %d %s  ·  %d 人时"%[x.bill.paid,GOODS[x.bill.give],x.bill.bought,GOODS[x.bill["get"]],x.bill.hours]

static func story(ui):
	var z=locate(ui)
	var g=ui.g
	if z.x<0 or z.y<0:
		ui.small(g.body,"返回图集",ui.gallery.back,0,0)
		return
	var s=ui.guide.counters
	var run=s.runs[z.x]
	var q=run.frames[z.y]
	g.busy_label.text=TITLE
	var parts=g.row(g.body,4)
	for n in 3:
		var index=[0,2,5][n]
		var section=0 if z.y<2 else (1 if z.y<5 else 2)
		ui.small(parts,["去领粮","改分工","看收货"][n],func():seek(ui,z.x,index),108,2 if section==n else 0)
	g.line("第 %d 时　·　%s"%[q.t,HEAD[z.y]],GOLD,19)
	g.note(prose(z.y,run.held))
	var controls=g.row(g.body,4)
	ui.small(controls,"‹ 上一幕",func():seek(ui,z.x,z.y-1),90,0).disabled=z.y==0
	ui.small(controls,NEXT[z.y]+"  ›",func():seek(ui,z.x,(z.y+1)%s.at.size()),132,2)
	ui.small(controls,"再看现场",func():seek(ui,z.x,z.y),98,0)
	if z.y<2:
		g.line("阿冬在第 1143 时见到 33 粮，第 1146 时回报。",DIM,14)
	elif z.y==2:
		g.line("分仓有 %d 粮　·　领出 0　·　留种 %d"%[q.south,q.kept],FIRE,15)
	else:
		g.line("主仓 %d 粮　·　分仓 %d 粮　·　村里 %d 人"%[q.grain,q.south,q.people],SKY,15)
	var choice=g.row(g.body,4)
	for k in 2:
		ui.small(choice,s.runs[k].label,func():seek(ui,k,z.y),165,2 if k==z.x else 0)
	for k in 2:
		var r=s.runs[k]
		g.line(r.label+"　"+short_result(r.frames[z.y],z.y,r.held),MINT if k==z.x else DIM,15)
	var last=g.row(g.body,4)
	ui.small(last,"看分工程序",func():lesson(ui,z),160,0).disabled=z.y<2
	ui.small(last,"返回图集",ui.gallery.back,165,0)
	g.queue_redraw()

static func lesson(ui,z):
	var g=ui.g
	var r=ui.guide.counters.runs[z.x]
	var e=r.frames[2].change
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到这一刻",func():seek(ui,z.x,z.y),0,0)
	g.line("第 55 趟　·　"+r.label,GOLD,18)
	g.note("两边的粮法、货源和同一趟拒签都保留。只让一边在复盘时漏掉掌仓人随队这条原因。程序由本地商队根据真实失败修订。")
	g.line("原先　消息过时先探路",DIM,16)
	g.line(e.old,DIM,15)
	g.line("改后　"+("路远就带干粮" if r.held else "掌仓人愿同行时留他在村里"),MINT,16)
	g.line(e.code,MINT,15)
	if z.y>=4:
		var a=r.frames[4].follow
		g.line("第 %d 时木头退回后，商队又改了一次。"%a.t,SKY,15)
		g.line(a.code,SKY,15)
	g.line("stale 是消息过时，office 是掌仓人也能出发，far 是路远，short 是后方存粮紧张。",DIM,14)

static func pin(ui,p,label,tone,offset):
	var g=ui.g
	var pt=g.screen(int(p))
	var bounds=g.get_viewport_rect()
	var edge=g.card.position.x if g.card.visible else bounds.end.x
	if pt.x<4 or pt.x>edge or pt.y<84 or pt.y>bounds.end.y-118:return
	var pos=pt+offset
	var pad=g.ui_font.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x*.5+14
	pos.x=clampf(pos.x,pad,edge-pad-10)
	pos.y=clampf(pos.y,115,bounds.end.y-142)
	var radius=g.zoom*7
	g.draw_arc(pt,radius,0,TAU,32,INK,5)
	g.draw_arc(pt,radius,0,TAU,32,tone,2)
	var start=pt+(pos-pt).normalized()*radius
	g.draw_line(start,pos,INK,5)
	g.draw_line(start,pos,tone,2)
	ui.trial.pin(pos,label,tone)

static func mark(ui):
	var z=locate(ui)
	if z.x<0 or z.y<0:return
	var r=ui.guide.counters.runs[z.x]
	var q=r.frames[z.y]
	var label="阿青 · 提议换木"
	var tone=SKY if r.held else MINT
	match z.y:
		1:label="主仓 · 5 粮留种"
		2:
			label="分仓 · 拒绝自批"
			tone=FIRE
		3:label="阿青 · 探路"
		4:
			label="阿青 · 原货退回"
			tone=FIRE
		5:label="阿草 · 探路" if r.held else "阿青 · 领 2 木"
		6:label="阿冬 · 运粮" if r.held else "阿青 · 入仓 2 粮"
		7:label="主仓 · 收到 1 石" if r.held else "主仓 · 先前收到 2 粮"
	if z.y in [3,5] and not r.held:
		pin(ui,q.clerkAt,q.clerk+" · 留守",GOLD,Vector2(-116,-64))
	pin(ui,q.p,label,tone,Vector2(110 if z.y in [3,5] else 24,-76))

static func frame_check(test,k,i):
	var g=test.g
	var ui=g.rivers
	var q=ui.guide.counters.runs[k].frames[i]
	await test.until(func():return g.page=="批粮" and locate(ui)==Vector2i(k,i),"counters "+str([k,i]))
	test.expect(int(g.point)==int(q.p) and int(g.state.t)==int(q.t),"counter date and place")
	test.expect(g.busy_label.text==TITLE,"clerk heading")
	if q.who:
		test.expect(g.origin.has(int(q.who)) and int(g.origin[int(q.who)][0][1])==int(q.p),"actual merchant location")
	var ret=test.find_button(g.body,"返回图集")
	test.expect(ret!=null and ret.get_global_rect().end.y<=g.scroll.get_global_rect().end.y+2 and ret.get_global_rect().end.x<=g.scroll.get_global_rect().end.x+2,"counter controls fit")

static func check(test):
	var g=test.g
	await test.browse(test.chapter(TITLE))
	await frame_check(test,0,0)
	for jump in [["去主仓",0,1],["去分仓",0,2],["漏记冲突",1,2],["记住冲突",0,2]]:
		test.press(jump[0])
		await frame_check(test,jump[1],jump[2])
	await g.capture("clerk-blocked")
	test.press("看分工程序")
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is Label and c.text.contains("x.office")),"clerk lesson shows real program")
	test.press("‹ 回到这一刻")
	await frame_check(test,0,2)
	for jump in [["谁去探路",0,3],["看头一车",0,4],["看下一趟",0,5],["漏记冲突",1,5],["记住冲突",0,5],["查入仓",0,6],["漏记冲突",1,6],["看两种收成",1,7],["记住冲突",0,7],["‹ 上一幕",0,6],["去领粮",0,0]]:
		test.press(jump[0])
		await frame_check(test,jump[1],jump[2])
		if jump[0]=="看头一车":await g.capture("clerk-second")
		if jump[0]=="看两种收成":await g.capture("clerk-both")
