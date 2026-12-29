extends RefCounted

const TITLE="等到下一顿再下结论"
const TINT=[Color("ffd17d"),Color("7cf0d1"),Color("ffa98e")]
const INK=Color("152b3cdb")
const TAGS=["原路","重写后","往南试"]
const NEXT=["到路口","看这一步","十二小时后","谁先吃到","再走九时","往南如何","看两天后","怎么改的"]

static func place(ui):
	var d=ui.guide.get("forkmeal")
	if not d:return Vector2i(-1,-1)
	for k in 3:
		var r=d.scene.runs[k]
		if int(r.world)!=int(ui.g.world):continue
		for n in d.scene.keys.size():
			if int(r.at+d.scene.keys[n])==int(ui.g.state.t):return Vector2i(k,n)
	return Vector2i(-1,-1)

static func go(ui,k,n):
	var s=ui.guide.forkmeal.scene
	var i=int(s.keys[n])
	var r=s.runs[k]
	ui.gallery.open({"page":"岔路","world":r.world,"t":int(r.at)+i,"p":r.frames[i].p,"zoom":3.45})

static func passage(n,s):
	return [
		"阿白空着手站在岩丘上。上回，他把往没去过的地方走写成了 V8。从这一步开始，拿它和他后来写的办法比一比。",
		"正前方能多看到一些地方，却要翻过岩丘。两边都是更省力的旱原。现在他还没见到吃的。",
		"原路往东翻过山丘，改后先往北。南边的地看起来一样好走。让他只在这一刻往南拐，其他照旧。",
		"都只剩 8 点饱食，生命都是 97。那时阿白放下了这套办法，第一次复盘也没选出新路。",
		"往北的阿白先找到了吃的。试用早已结束，这一顿却和十几个小时前走过的路有关。",
		"原路上的阿白终于吃上饭，比往北晚了 9 个小时。南边的他仍在赶路。",
		"只改那一个路口，往南的阿白在第 %d 时没能活下来。光凭路好走，还猜不出哪里有饭。"%int(s.runs[2].at+s.runs[2].death),
		"头 12 小时打成平手。看满两天，原路掉了 48 点血，改后只掉了 12 点。他终于有理由翻回那份旧草稿。"
	][n]

# Same camera for all three decisions at a given hour. Keep all the
# tracks between the world controls and the history strip at 720p.
static func frame_routes(g,s,i):
	var last=7 if i<=7 else 12 if i<=12 else 48
	var region=Rect2(g.pos_of(s.runs[0].frames[0].p),Vector2.ZERO)
	for route in s.runs:
		for n in range(last+1):region=region.expand(g.pos_of(route.frames[n].p))
	var screen=g.get_viewport_rect().size
	var ky=(screen.y-358.0)/(16.0*maxf(region.size.y,1))
	var kx=(screen.x-714.0)/(16.0*maxf(region.size.x,1))
	g.zoom=clampf(minf(kx,ky),0.42,3.45)
	g.focus_pt=region.get_center()+Vector2(141,0)/(16.0*g.zoom)
	g.render()

static func story(ui):
	var z=place(ui)
	var g=ui.g
	if z.x<0:
		ui.small(g.body,"打开第一幕",func():go(ui,0,0))
		return
	var s=ui.guide.forkmeal.scene
	var n=z.y
	var i=int(s.keys[n])
	frame_routes(g,s,i)
	g.busy_label.text=TITLE
	g.line("第 %d 时　·　%s"%[g.state.t,["空着手","走哪条路","同一个岔口","三份草稿","第一顿饭","晚到的饭","另一条旱原","复盘"][n]],ui.GOLD,19)
	g.note(passage(n,s))
	var bar=g.row(g.body,4)
	ui.small(bar,"‹ 上一幕",func():go(ui,z.x,n-1),94,0).disabled=not n
	var f=func():
		if n==7:lesson(ui)
		else:go(ui,z.x,n+1)
	ui.small(bar,NEXT[n]+"  ›",f,146,2)
	ui.small(bar,"从头看",func():go(ui,0,0),86,0)
	var tabs=g.row(g.body,5)
	for k in 3:ui.small(tabs,TAGS[k],func():go(ui,k,n),108,2 if z.x==k else 0)
	for k in 3:
		var r=s.runs[k]
		var q=r.frames[i]
		var row=g.row(g.body,4)
		g.label(row,TAGS[k],16,TINT[k]).custom_minimum_size.x=66
		g.label(row,"已离世" if q.dead else q.act,16,TINT[k]).custom_minimum_size.x=84
		g.label(row,"第 %d 时"%int(r.at+r.death) if q.dead else "生命 %d　饱食 %d"%[q.hp,q.food],15,ui.LIGHT)
		ui.bar_chart(0 if q.dead else q.hp,100,TINT[k].to_html(false))
	var foot=g.row(g.body,4)
	ui.small(foot,"看改写",func():lesson(ui),101,0)
	ui.small(foot,"后来用了吗",func():follow(ui),129,0)
	ui.small(foot,"回图集",ui.gallery.back,96,0)
	g.queue_redraw()

static func sub(ui):
	var g=ui.g
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回岔路",func():ui.show("岔路"))
	return g

static func lesson(ui):
	var d=ui.guide.forkmeal
	var g=sub(ui)
	g.line("第二次翻开草稿",ui.GOLD,19)
	g.note("V8 来自一次真实的 DeepSeek 建议。第 335 时，阿白已经照着探了 9 次路。没吃到东西，他停了下来。")
	g.line("第 351 时　V11　放下三份草稿",ui.MINT,16)
	g.note("有一份草稿想少翻山。走完 12 小时，照样挨饿。又过了一天半，他才有够长的经历来检验它。")
	g.line("第 376 时　V14　给新办法加上限",ui.MINT,16)
	g.note("空手又快断粮时，宁可晚些看见新地方，也试试少翻山。南边那条路害他丢了命，所以两天只按这条线索试一次。")
	g.note("这是用原来的模型答复在新版续演的结果。阿白自己写出行动和学习程序，256 种经历中有 %d 种会改变下次的改法。"%d.tally)
	for item in [["当初的 V8",d.old],["改写后的行动",d.change],["下次如何重想",d.writer]]:
		g.line(item[0],ui.GOLD,16)
		g.entry(item[1],114,func(_s):pass).editable=false

static func follow(ui):
	var d=ui.guide.forkmeal
	var g=sub(ui)
	g.line("先试走，再看往后",ui.GOLD,19)
	g.note("让他晚一小时出发。只比较没有用来写策略的那次试走，老路用了 %d 小时才吃到饭，新路用了 %d 小时。"%[d.shift.before.meal,d.shift.after.meal])
	g.line("从第 %d 时接着生活"%d.decision,ui.MINT,17)
	g.note("此后两边都关闭模型请求。让他自己过日子，看看他还有没有机会用上新招。")
	for i in [0,1,4,6]:
		var f=d.record[i]
		g.line("第 %d 时　%s　生命 %d　饱食 %d"%[f[0],f[2],f[4],f[5]],ui.LIGHT,15)
	g.line("到第 %d 时，实际用上 %d 次"%[d.through,d.seen],ui.GOLD,17)
	g.note("这段时间没再遇到相同困境。两条路的生活记录相同。等到再遇饥荒，才知道新办法能不能帮上忙。")

static func mark(ui):
	var z=place(ui)
	if z.x<0:return
	var g=ui.g
	var s=ui.guide.forkmeal.scene
	var i=int(s.keys[z.y])
	var seen=g.screen(int(s.runs[z.x].frames[i].p))
	for k in [(z.x+1)%3,(z.x+2)%3,z.x]:
		var r=s.runs[k]
		var pin=g.screen(int(r.frames[i].p))
		var active=k==z.x
		for n in range(1,i+1):
			if r.frames[n-1].dead:break
			var a=g.screen(int(r.frames[n-1].p))
			var b=g.screen(int(r.frames[n].p))
			if a!=b:
				g.draw_line(a,b,INK,6.5 if active else 5)
				g.draw_line(a,b,Color(TINT[k],1.0 if active else 0.82),3.5 if active else 2.8)
		if active or pin.distance_to(seen)>31:
			g.draw_arc(pin,18,0,TAU,24,INK,5)
			g.draw_arc(pin,18,0,TAU,24,TINT[k],2.5)
			var offset=Vector2(91,3) if k==0 else Vector2(0,-47 if k==1 else 47)
			if i<7:offset=Vector2(0,-55)
			var status="离世" if r.frames[i].dead else r.frames[i].act
			ui.trial.pin(pin+offset,("阿白" if i<7 else TAGS[k])+" · "+status,TINT[k])

static func check(test):
	var g=test.g
	var ui=g.rivers
	var s=ui.guide.forkmeal.scene
	await test.browse(test.chapter(TITLE))
	for n in 8:
		if n>0:test.press(NEXT[n-1])
		var first=true
		for k in [0,1,2,0]:
			if not first:test.press(TAGS[k])
			first=false
			await test.until(func():return g.page=="岔路" and place(ui)==Vector2i(k,n),"阿白路口 "+str([n,k]))
			var i=int(s.keys[n])
			test.expect(int(g.point)==int(s.runs[k].frames[i].p),"正确的阿白位置")
			if g.get_viewport_rect().size.x>=1280:
				for path in s.runs:
					var located=g.screen(int(path.frames[i].p))
					test.expect(located.x>120 and located.x<g.get_viewport_rect().size.x-380 and located.y>96 and located.y<g.get_viewport_rect().size.y-110,"三条路同屏")
			if k==1 and n==2:await g.capture("fork-turn")
			if k==1 and n==4:await g.capture("fork-early")
			if k==2 and n==6:await g.capture("fork-fatal")
	test.press(NEXT[7])
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is TextEdit and not c.editable and c.text==ui.guide.forkmeal.writer),"下次如何改写")
	await g.capture("fork-code")
	test.press("‹ 回岔路")
	await test.delay()
	test.press("后来用了吗")
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is Label and c.text.contains("实际用上 0 次")),"试走和后续实践分开")
	await g.capture("fork-after")
	test.press("‹ 回岔路")
	await test.delay()
	test.press("从头看")
	await test.until(func():return place(ui)==Vector2i(0,0),"阿白回到岩丘")
