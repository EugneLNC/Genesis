extends RefCounted
# One appetite, three different ways to learn. Keep every comparison on the
# same clock. These controls only navigate stored moments, never a live world.
const KEYS=["keep","once","lock"]
const NAMES=["对照经历","只看本次","停在首版"]
const COLORS=[Color("80edcf"),Color("ffc96d"),Color("ffa18a")]
const INK=Color("182f40")

static func locate(ui):
	var d=ui.guide.get("forks")
	if d:
		for i in KEYS.size():
			var t=int(ui.g.state.t)
			if ui.g.world==d.worlds[KEYS[i]] and d.views[KEYS[i]].has(str(t)):return [d,i,t]
	return []

static func move(ui,i,t):
	var d=ui.guide.forks
	var k=KEYS[i]
	ui.gallery.open({"page":"折返","t":int(t),"world":d.worlds[k],"p":d.views[k][str(int(t))].p,"zoom":2.5})

static func link(ui):
	if locate(ui):ui.small(ui.g.body,"‹  回到两座仓",func():ui.show("折返"),0,0)

static func describe(t):
	if t<655:return "南北两座仓都传来消息。阿棠往南走了几步又折回。三条路上的阿棠刚学到同一件事，遇到这样的岔口可以换个仓试试。"
	if t<658:return "这回又绕回原地。对照两次错路后，阿棠决定下次把粮仓的消息新旧暂且放在一旁。能走出去吗？"
	if t<662:return "四次失手。前两条路上，阿棠都决定先按路程走。区别藏在下一步。等肚子更饿，还要不要换仓？"
	if t<672:return "饱食跌到 14 以下。旧办法把它当成全新的处境，阿棠又转向北仓。对照过成败的阿棠只看仓与消息的新旧，继续往南走。"
	if t<680:return "第 672 时，阿棠从南仓拿到了粮。另两条路上还没走到仓。试试切换，看他们的轨迹在哪里折返。"
	if t<683:return "一直用首版的阿棠没到粮仓。第 680 时，阿鱼在路上把干粮分给了阿棠。"
	return "只看本次的阿棠改了八次走法，最后也靠阿鱼分粮。改得最多的那一位，反而吃得最晚。"

static func story(ui):
	var g=ui.g
	var c=locate(ui)
	if not c:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var d=c[0]
	var i=c[1]
	var t=c[2]
	var now=d.views[KEYS[i]][str(t)]
	g.line("阿棠的两座粮仓",ui.GOLD,22)
	g.line("第 %d 时    %s    饱食 %d    生命 %d"%[t,now.act,now.food,now.hp],COLORS[i],16)
	var r=g.row(g.body,4)
	for j in 3:ui.small(r,NAMES[j],func():move(ui,j,t),104,2 if i==j else 0)
	for n in d.frames.size():
		if n%4==0:r=g.row(g.body,4)
		var at=int(d.frames[n])
		ui.small(r,"%d 时"%at,func():move(ui,i,at),78,2 if t==at else 0)
	g.note(describe(t))
	for j in 3:
		var k=KEYS[j]
		var a=d.views[k][str(t)]
		var x=d.meals[k]
		var line="仍未吃到" if t<x.t else "%d 时%s"%[x.t,"领到粮" if j==0 else "获赠粮"]
		g.line("%s    改%d次    %s"%[NAMES[j],a.moves,line],COLORS[j],16)
		ui.bar_chart(a.food,100,COLORS[j].to_html(false))
	g.line("已改选路 %d 次，其中 %d 次连学法也改了。"%[now.moves,now.changes],ui.LIGHT,15)
	ui.small(g.body,"看这时的走法和学法  ›",func():ui.show("学法",d.id,"个人",now.v),0,2)
	r=g.row(g.body,5)
	ui.small(r,"找阿棠",func():ui.visit(now.p),102,0)
	ui.small(r,"北仓",func():ui.visit(d.north),102,0)
	ui.small(r,"南仓",func():ui.visit(d.south),102,0)
	g.note("两岸 752，三路从同一时刻分开。第一路比较近期经历再改写归纳程序。第二路用原来的学法。第三路停在第 644 时学到的走法。只有阿棠的辨路学习不同，居民照常行动。")
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func mark(ui):
	var c=locate(ui)
	if not c:return
	var g=ui.g
	var d=c[0]
	for j in [2,1,0]:
		var path=PackedVector2Array()
		var rows=d.views[KEYS[j]]
		for h in range(644,c[2]+1):
			var pos=g.screen(int(rows[str(h)].p))+Vector2((j-1)*6,0)
			if path.is_empty() or path[-1]!=pos:path.append(pos)
		if path.size()>1:
			g.draw_polyline(path,INK,5,true)
			g.draw_polyline(path,COLORS[j],2.5,true)
		g.draw_arc(path[-1]-Vector2((j-1)*6,0),g.zoom*5+4*j,0,TAU,32,COLORS[j],3)
	ui.trial.pin(g.screen(int(d.views[KEYS[c[1]]][str(c[2])].p))+Vector2(-49,-42),"阿棠",COLORS[c[1]])
	ui.trial.pin(g.screen(int(d.north))+Vector2(59,-40),"北仓",ui.GOLD)
	ui.trial.pin(g.screen(int(d.south))+Vector2(62,40),"南仓",ui.GOLD)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("阿棠的两座粮仓"))
	test.expect(g.page=="折返" and g.state.t==644,"first lesson")
	test.press("662 时")
	await test.until(func():return g.page=="折返" and g.state.t==662,"weakness boundary")
	test.press("看这时的走法")
	await test.until(func():return g.page=="学法" and test.find_button(g.body,"‹  回到两座仓")!=null,"conditional learner")
	test.expect(ui.cache.chosen.inference.examined==4,"four losses went into this rule")
	test.press("‹  回到两座仓")
	test.press("只看本次")
	await test.until(func():return g.world==ui.guide.forks.worlds.once and g.state.t==662 and g.page=="折返","same clock")
	test.press("683 时")
	await test.until(func():return g.state.t==683 and g.page=="折返","gift after eight rewrites")
	test.press("停在首版")
	await test.until(func():return g.world==ui.guide.forks.worlds.lock and g.page=="折返" and g.state.t==683,"first program retained")
