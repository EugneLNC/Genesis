extends RefCounted

const TAB=["折返","试路","改判","回乡"]
const CASES=[0,2,3,4]
const INK=[Color("ffdb88"),Color("83ebc4")]

static func locate(ui):
	var d=ui.guide.retrace
	for k in d.worlds.size():
		if int(d.worlds[k])==int(ui.g.world):return k
	return -1

static func seek(ui,k,i):
	var d=ui.guide.retrace
	var v=d.steps[k]
	ui.gallery.open({"page":"回声","world":d.worlds[k],"t":int(v.at)+i,"p":v.frames[i].p,"zoom":3.1})

static func story(ui):
	var g=ui.g
	var d=ui.guide.retrace
	var k=locate(ui)
	var s=d.steps[k] if k>=0 else null
	var i=int(g.state.t)-int(s.at) if s else -1
	if i<0 or i>=s.frames.size():
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var tab=maxi(0,k-1)
	g.line("阿月　·　"+s.title,ui.GOLD,20)
	var row=g.row(g.body,3)
	for j in TAB.size():
		ui.small(row,TAB[j],func():seek(ui,CASES[j],0),75,2 if tab==j else 0)
	if tab==0:
		row=g.row(g.body,3)
		ui.small(row,"V7　亲历",func():seek(ui,0,i),154,2 if k==0 else 0)
		ui.small(row,"V10　假如当时",func():seek(ui,1,i),166,2 if k==1 else 0)
	g.line("第 %d 时　%s　·　%s"%[int(s.at)+i,s.kind,s.frames[i].act],ui.MINT,16)
	row=g.row(g.body,3)
	ui.small(row,"‹ 上一步",func():seek(ui,k,i-1),93).disabled=i==0
	var end=s.frames.size()-1
	ui.small(row,"看结果" if i<end else "重走一遍",func():seek(ui,k,0 if i==end else end),118,1)
	ui.small(row,"下一步 ›",func():seek(ui,k,i+1),93).disabled=i==end
	if tab==0:
		for j in 2:
			var q=d.steps[j].frames[i]
			g.line("%s    饱食 %d    %s"%["V7" if j==0 else "V10",q.food,q.act],INK[j],16)
			ui.bar_chart(q.food,100,INK[j].to_html(false))
		if i==0:
			g.note("阿月听说粮仓还有余粮，赶到才发现已经空了。第 293 时，他给自己定了规矩，八小时以前的消息不能作数。")
			g.note("第一次，他折返了两次，最后还是交了粮。眼前是第二次，从造船的地方出发。")
		elif i<5:
			g.note("原来的阿月放下了造船的活去取粮。后来想出的 V10 会把决定交还给本能，先留在渡口。")
		else:
			g.note("十二小时里，阿月又走了两次回头路。这回没交上粮。他在第 343 时要求重想。")
			g.note("换上后来写出的 V10，折返两次变成零次。两边都没有挨饿，也都没交粮。这次对照只能证明路线变了。")
		ui.small(g.body,"接着看他试路",func():seek(ui,2,0),0,1)
	elif tab==1:
		g.note("第 392 时，阿月动笔改写。第 472 时，新方案送到了。他还会考虑背包有没有空位，再决定要不要出发。")
		g.note("第 618 时才第一次真的用上。消息新、路又远，就先探一格。近在四格内，再直接取粮。")
		g.line("这十二小时　落实 5 次　折返 0 次",ui.GOLD,16)
		g.note("这是另一天的亲历。要排除天气、同伴和库存的影响，请回到“折返”看同一起点。")
		ui.small(g.body,"再看第 835 时的判断",func():seek(ui,3,0),0,1)
	elif tab==2:
		var x=d.audit.edit
		g.note("第 823 时，阿月又开始试新走法。接下来十二小时，他虽折返两次，却吃到了东西，也没受伤。")
		g.line("遇到这样一段经历",ui.GOLD,17)
		g.line("当时　"+x.before.action+"　　　　以后　"+x.after.action,ui.MINT,19)
		g.note("他想起第 343 时也遇到过一样的事。两次都吃上了饭，值得再观察一下。只有这一种处境改判，另外 255 种照旧。")
		g.note("这是他在第 835 时自己改写的判断，未再调用模型。还得等下一次相似经历，才知道改得对不对。")
		ui.small(g.body,"看看旧办法传到了哪",func():seek(ui,4,0),0,1)
	else:
		g.note("第 720 时，仍在世的居民里，有 %d 人正在使用阿月原来的 V7，并且都亲自试过。"%d.adopters)
		g.note("到了第 859 时，%s又把 V7 讲给阿月听。那时阿月竟把自己的旧办法当成新知识，放下了 V10。"%d.echo.teacher)
		g.line("只重做这一次交谈",ui.GOLD,17)
		g.note("用新规则核对最初的传授者和生平，阿月认出了这是自己的旧主意，保留了 V10。地图留在原来的记录。")
	ui.small(g.body,"他具体改了哪几行",func():rules(ui),0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back)
	g.queue_redraw()

static func rules(ui):
	var d=ui.guide.retrace
	var g=ui.g
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到阿月",func():ui.show("回声"))
	g.line("阿月自己的办法",ui.GOLD,20)
	for x in d.methods:
		g.line("第 %d 时　%s　%s"%[x.at,x.v,x.name],ui.MINT,16)
		if x.v=="V7":
			g.note("仓里有粮，消息不超过八小时，饱食不到 70。若饱食已到 40，水分还需高于 30。")
		else:
			g.note("饱食门槛改为 50，背包须有空位。离仓四格以上，先选没走过、能看得更远的邻格。")
		g.entry(x.code,117,func(_s):pass).editable=false
		g.line("那时怎样判断成败",ui.DIM,15)
		g.entry(x.source,78,func(_s):pass).editable=false
	g.line("第 835 时　自己重写的判断",ui.GOLD,17)
	g.entry(d.audit.after,148,func(_s):pass).editable=false
	g.note("V10 另附的学法草稿用到了当时没提供的折返次数，未采用。阿月保留了原来的学法。新版已能按最近六步计算折返。")
	ui.small(g.body,"‹ 回到阿月的路上",func():ui.show("回声"))

static func mark(ui):
	var k=locate(ui)
	if k<0:return
	var g=ui.g
	var v=ui.guide.retrace.steps
	var i=int(g.state.t)-int(v[k].at)
	if i<0 or i>=v[k].frames.size():return
	for j in [1-k,k] if k<2 else [k]:
		var c=INK[0 if j==0 else 1]
		var p=v[j].frames
		for n in range(1,i+1):
			var a=g.screen(int(p[n-1].p))
			var b=g.screen(int(p[n].p))
			if a!=b:g.draw_line(a,b,Color(c,0.9 if k==j else 0.5),2.4)
		var pos=g.screen(int(p[i].p))
		g.draw_arc(pos,g.zoom*4+5 if k==j else g.zoom*5+7,0,TAU,28,c,2)
		if k==j:ui.trial.pin(pos+Vector2(0,-49),"阿月 · "+p[i].act,c)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("阿月为什么又折返"))
	test.press("下一步")
	await test.until(func():return g.page=="回声" and g.state.t==332,"moon 332")
	test.press("V10")
	await test.until(func():return g.page=="回声" and locate(ui)==1 and g.state.t==332,"moon counterfactual")
	test.press("看结果")
	await test.until(func():return g.page=="回声" and g.state.t==343,"moon trial")
	test.press("接着看")
	await test.until(func():return g.page=="回声" and g.state.t==617,"moon new use")
	test.press("再看第")
	await test.until(func():return g.page=="回声" and g.state.t==823,"moon new assessment")
	test.press("看结果")
	await test.until(func():return g.page=="回声" and g.state.t==835,"moon audit")
	test.press("他具体")
	test.press("‹ 回到阿月")
	test.press("看看旧办法")
	await test.until(func():return g.page=="回声" and g.state.t==858,"moon origin")
	test.press("下一步")
	await test.until(func():return g.page=="回声" and g.state.t==859,"moon echo")
