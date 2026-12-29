extends RefCounted

const NAMES=["原路","改道"]
const INK=[Color("ffda85"),Color("87e7bd")]
static func branch(ui):
	var worlds=ui.guide.aftermath.worlds
	for j in 4:
		if int(worlds[j])==int(ui.g.world):return j
	return -1

static func seek(ui,index,elapsed):
	var d=ui.guide.aftermath
	var v=d.views[index]
	ui.gallery.open({"page":"余波","world":d.worlds[index],"t":int(v.at)+elapsed,"p":v.steps[elapsed].p,"zoom":2.5})

static func story(ui):
	var g=ui.g
	var d=ui.guide.aftermath
	var k=branch(ui)
	var i=int(g.state.t)-int(d.views[k].at) if k>=0 else -1
	if i<0 or i>48:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var first=k&2
	var later=first==2
	g.line("阿鹿　·　离开后的第 %d 小时"%i if i else "阿鹿　·　从这里出发",ui.GOLD,19)
	var row=g.row(g.body,4)
	ui.small(row,"第 640 时出发",func():seek(ui,k%2,i),162,0 if later else 2)
	ui.small(row,"晚一小时",func():seek(ui,2+k%2,i),140,2 if later else 0)
	row=g.row(g.body,4)
	for j in 2:
		var z=first+j
		ui.small(row,"跟着"+NAMES[j]+"走",func():seek(ui,z,i),155,2 if z==k else 0)
	row=g.row(g.body,4)
	if i:ui.small(row,"‹ 上一步",func():seek(ui,k,i-1),93)
	var goal=12 if i<12 else 37 if i<37 else 48 if i<48 else 0
	var label="看十二小时" if goal==12 else "追到水湾" if goal==37 else "看结果" if goal==48 else "再走一遍"
	ui.small(row,label,func():seek(ui,k,goal),131,1)
	if i<48:ui.small(row,"下一步 ›",func():seek(ui,k,i+1),93)
	for j in 2:
		var a=d.views[first+j].steps[i]
		g.line("%s    生命 %d    饱食 %d    %s"%[NAMES[j],a.hp,a.food,a.act],INK[j],16)
		ui.bar_chart(a.hp,100,INK[j].to_html(false))
	if i==0:
		g.note("阿鹿一路探路，肚子却越来越空。第 709 时复盘时，本地程序想出三条路。先把他放回第 640 时，试试往旧仓方向走。")
	elif i<=12:
		g.note("这条新路只走十二小时。第 640 时出发的话，旧路和改道都得挨七小时饿。只看到这里，几乎分不出高下。")
	elif i<37:
		g.note("试走已经结束。两边的阿鹿都开始自己找饭，脚下的位置已经不同。继续看他走到哪片水湾。")
	elif later:
		g.note("换晚一小时出发，原路第 43 小时捕到鱼，改道到第 48 小时才吃上。阿鹿只剩 9 点生命，这个办法没能通过复试。")
	else:
		g.note("改道的人先捕到了鱼，原路还要等七小时。现在点上方的“晚一小时”，看看同一条建议能不能再救他一次。")
	if i>=12:
		g.line("走完两天以后",ui.GOLD,18)
		for j in 2:
			var p=d.views[first+j]
			g.line("%s    %d 小时后吃上饭    危险 %d 小时"%[NAMES[j],p.meal,p.danger],INK[j],15)
	ui.small(g.body,"另两条路怎么样了？",func():compare_all(ui),0,0)
	g.note("第 640 时起，原路前十二小时与阿鹿的亲历逐时吻合。其余是事后推演，未改动他的世界。")
	ui.small(g.body,"返回亲历河谷",ui.gallery.back)
	g.queue_redraw()

static func compare_all(ui):
	var g=ui.g
	var d=ui.guide.aftermath
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到水湾",func():ui.show("余波"))
	g.line("第一次试走　·　第 640 时",ui.GOLD,18)
	g.note("那时按原路走，44 小时后才能吃上饭，最后剩 33 点生命。")
	for x in d.attempts:
		g.line(x[0],ui.MINT,17)
		var ate="第 %d 小时吃上饭"%x[1] if x[1]!=null else "两天都没吃上"
		g.note("%s，危险 %d 小时，最后剩 %d 点生命。"%[ate,x[2],x[3]])
	g.line("第二次只试已经选定的办法",ui.GOLD,17)
	g.note("两人先按原样走一小时，再让其中一人改道。改道的人最终比原路少了 25 点生命。阿鹿没有采用这条新路。")

static func mark(ui):
	var k=branch(ui)
	if k<0:return
	var g=ui.g
	var d=ui.guide.aftermath
	var i=int(g.state.t)-int(d.views[k].at)
	if i<0 or i>48:return
	for z in [k^1,k]:
		var steps=d.views[z].steps
		var pen=INK[z%2]
		for j in range(maxi(1,i-16),i+1):
			var a=g.screen(int(steps[j-1].p))
			var b=g.screen(int(steps[j].p))
			if a!=b:g.draw_line(a,b,Color(pen,0.8 if z==k else 0.45),2)
		var pos=g.screen(int(steps[i].p))
		g.draw_arc(pos,g.zoom*5+4,0,TAU,36,pen,2.1)
		if z==k:ui.trial.pin(pos+Vector2(0,-47),"阿鹿 · "+steps[i].act,pen)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("阿鹿的一小时之差"))
	test.press("看十二小时")
	await test.until(func():return g.page=="余波" and g.state.t==652,"replayed first twelve hours")
	test.press("跟着改道")
	await test.until(func():return g.page=="余波" and branch(ui)==1 and g.state.t==652,"alternative at 12")
	test.press("追到水湾")
	await test.until(func():return g.page=="余波" and g.state.t==677,"early catch")
	test.press("晚一小时")
	await test.until(func():return g.page=="余波" and branch(ui)==3 and g.state.t==678,"late arrival")
	test.press("看结果")
	await test.until(func():return g.page=="余波" and g.state.t==689,"late catch")
	test.press("另两条路")
	test.press("‹ 回到水湾")
	test.press("跟着原路")
	await test.until(func():return g.page=="余波" and branch(ui)==2 and g.state.t==689,"late baseline")
