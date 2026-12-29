extends RefCounted

# Golden dots follow the original walk. The return trace is offset by a
# few screen pixels so walking the same stretch twice remains legible.
const Ice=preload("res://icecraft.gd")
const GOLD=Ice.GOLD
const MINT=Ice.MINT
const SKY=Ice.SKY
const FIRE=Ice.FIRE
const DIM=Ice.DIM
const INK=Ice.INK
const TITLES=["斧头弹了回来","先去别处找吃的","五小时，一口没吃","他转回来了","熟悉的冰面","第一道裂缝","最后一击","空腹之后","又一尾","第一条路的尽头","冬夜将尽","春天的第一顿饭","开春两天后"]
const FORWARD=["看他怎么选","走完这五小时","看下一步","回到冰湾","再敲一下","看最后一击","看他试捕","三小时以后","跳到冬末","冬夜最后一刻","开春以后","再过 42 小时","从头再看"]
const STORY=[
	"同一片芦洲。阿白拿着那把旧木斧，第一下平击还是没能凿动。这回，他也可以改掉自己收手的规矩。",
	"再敲一斧，接着试捕，阿白估计得花五小时。肚里这点东西撑不住。他留下两次挥斧的机会，往北找吃的。",
	"他走了一圈，什么也没吃到。刚才那条让他离开冰面的规矩，被他亲手划掉了。",
	"两条路上的阿白都在歇脚。下一步往哪走？改了主意的阿白打算折回冰湾，另一个他还想往外找。",
	"走回第一斧的地方，生命只剩 64。他放下的是收手的规矩，没忘记试试斧刃。",
	"这一回他用刃刻槽。冰面裂开，还没有水。木斧只够再用一次。",
	"斧头坏了，冰也开了。冰下有没有鱼，还得亲手试一试。",
	"他亲手捕到一尾鱼，吃了下去。生命不再往下掉了。",
	"趁冰口还没封住，阿白又得了一尾。现在他能离开岸边了。",
	"如果第一斧没凿动还接着敲，阿白已经在这一刻饿死了。只知道收手的他也快撑不住了。",
	"只收手、不再检验那条规矩，阿白只多撑了一小时。愿意改口的他还有力气走。",
	"第 672 时开春。五小时后，阿白吃下随身带的一份口粮。现在行囊空了。",
	"他还活着，正出门换粮。三条路有了结果，仍有一个疑问。如果早一点回头呢？"
]

static func link(ui):
	if not ui.guide.has("returning") or ui.g.page!="凿冰":return
	if Ice.locate(ui).x==1 and ui.g.state.t>=670:
		ui.small(ui.g.body,"他还能改主意吗？　›　回到第一斧",func():go(ui,0),0,2)

static func where(ui):
	var data=ui.guide.get("returning",{})
	if data.is_empty() or int(data.world)!=int(ui.g.world):return -1
	return data.stops.find_custom(func(t):return int(t)==int(ui.g.state.t))

static func go(ui,i):
	var d=ui.guide.returning
	var f=d.frames[i]
	# Keep the bank in the same place for the entire trip out and back.
	var aim=d.frames[0].p if f.t<=661 else f.p
	ui.gallery.open({"page":"再试","world":d.world,"t":int(f.t),"p":int(aim),"zoom":4.5})

static func line_for(g,row,k):
	var result=row.act
	if row.get("died"):result="第 %d 时饿死"%row.died
	elif row.get("shore") and row.act=="跋涉":result="准备折返"
	elif row.act=="探索":result="继续探路"
	var pair=g.row(g.body,5)
	g.label(pair,["从不收手","只学会收手"][k],15,[GOLD,SKY][k]).custom_minimum_size.x=92
	g.label(pair,"阿白",15,DIM).custom_minimum_size.x=42
	g.label(pair,result,15,FIRE if row.get("died") else DIM).custom_minimum_size.x=110
	g.label(pair,"生命 %d"%row.hp,15,FIRE if row.hp<10 else DIM)

static func story(ui):
	var g=ui.g
	var i=where(ui)
	if i<0:
		ui.small(g.body,"返回图集",ui.gallery.back,0,0)
		return
	var d=ui.guide.returning
	var f=d.frames[i]
	var t=int(f.t)
	var tabs=g.row(g.body,4)
	for k in 3:
		var chosen=0 if i<3 else 1 if i<9 else 2
		ui.small(tabs,["第一斧","改主意","冬末以后"][k],func():go(ui,[0,3,9][k]),110,2 if k==chosen else 0)
	g.line("第 %d 时　·　%s"%[t,TITLES[i]],GOLD,19)
	g.note(STORY[i])
	var controls=g.row(g.body,4)
	ui.small(controls,"‹ 上一幕",func():go(ui,i-1),86,0).disabled=i==0
	ui.small(controls,FORWARD[i]+"  ›",func():go(ui,(i+1)%TITLES.size()),152,2)
	ui.small(controls,"看现场",func():go(ui,i),92,0)
	var tool="　斧还可用 %d 次"%f.wear if f.has("wear") else ""
	g.line("阿白　生命 %d　饱食 %.1f%s"%[f.hp,f.food,tool],FIRE if f.food==0 else MINT,16)
	g.line("同一时刻　·　另两条路",DIM,15)
	for k in 2:line_for(g,d.others[k][i],k)
	var tools=g.row(g.body,4)
	ui.small(tools,"两次改口" if t>=649 else "停手条件",func():evidence(ui,t),108,0).disabled=t<645
	ui.small(tools,"早一小时呢",func():luck(ui),118,0).disabled=t<719
	ui.small(tools,"返回图集",ui.gallery.back,104,0)
	if t>=670 and ui.guide.has("icecraft"):
		ui.small(g.body,"回看那把木斧　›　原来的冬天",func():Ice.go(ui,1,0,0),0,0)
	g.queue_redraw()

static func evidence(ui,t):
	var g=ui.g
	var s=ui.guide.returning.proof
	var v=s.note.view
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到冰湾",func():ui.show("再试"),0,0)
	g.line("什么时候先收手？",GOLD,20)
	g.note("第 %d 时，回想过去能用手头渔具做的 %d 次尝试，阿白得手 %d 次。他给自己留了 %d 次试捕，再加一次挥斧。"%[s.first.t,v.n,v.landed,v.attempts])
	g.line("动身前饱食 %.1f　预计要用 %.1f"%[s.note.food,v.budget],FIRE,16)
	g.line("起初　·　没有这条规矩",DIM,15)
	g.line(s.first.old,GOLD,16)
	g.line("没凿动，又撑不到吃饭，就先停手。",DIM,15)
	g.line(s.first.code,MINT,16)
	if t>=s.last.t:
		g.line("第 %d 时　·　另找食物也没有用"%s.last.t,DIM,15)
		g.line(s.last.code,GOLD,16)
		g.note("false 撤回了这条限制。阿白又可以去试冰。要不要回头，还得看他当时能看见什么、记得什么。")
	else:
		g.line("两个条件同时成立才收手。冰有多厚、水下有没有鱼，他都不知道。",DIM,15)

static func luck(ui):
	var g=ui.g
	var d=ui.guide.returning
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到冰湾",func():ui.show("再试"),0,0)
	g.line("如果早一小时回头",GOLD,19)
	g.note("在同一起点，把阿白给自己的期限缩短一小时。他更早回到岸边，两斧都只凿出裂痕。第 671 时，他还是饿死了。")
	g.line("提前复盘　·　第 648 时　没能开口",FIRE,16)
	g.line("自己估计　·　第 649 时　开口得鱼",MINT,16)
	g.line("晚一小时　·　第 650 时　也得了鱼",MINT,16)
	g.note("改口让阿白多了一次机会，能否凿开还看当时的冰。和从不收手相比，两条路都活着的那些时刻，他少空腹 %d 小时。到记录结束，多活了 %d 小时。"%[d.emptySaved,d.gain])
	g.line("这是一次本地推演。另取 8 个新世界，没人遇到需要收手的情形，尚不能据此推断普遍效果。",DIM,15)

static func route(g,d,t):
	var until=mini(d.path.size()-1,t-int(d.stops[0]))
	for i in range(1,until+1):
		var a=g.screen(int(d.path[i-1]))
		var b=g.screen(int(d.path[i]))
		if a==b:continue
		var shift=Vector2(3,3) if i>5 else Vector2(-3,-3)
		var ink=MINT if i>5 else GOLD
		g.draw_line(a+shift,b+shift,INK,5)
		g.draw_line(a+shift,b+shift,ink,3)
		g.draw_circle(a+shift,3,ink)

static func mark(ui):
	var i=where(ui)
	if i<0:return
	var g=ui.g
	var d=ui.guide.returning
	var q=d.frames[i]
	var t=int(q.t)
	var at=g.screen(int(q.p))
	var bank=g.screen(int(d.bay))
	if t>=645 and t<=655:route(g,d,t)
	if t<=661:
		if q.get("shore") and q.p==d.frames[0].p:
			Ice.ice(g,bank,q)
			var ice_text="冰面还没开"
			if q.open:ice_text="冰口打开了"
			if q.get("meal"):ice_text="得鱼一尾"
			Ice.callout(ui,bank,ice_text,SKY,Vector2(-94,-72),false)
		else:
			Ice.callout(ui,bank,"先前的岸边",SKY,Vector2(-97,60),true)
	var words=["没凿动","收起木斧","还是饿","打算回去","回到岸边","用刃刻槽","木斧坏了","吃上了鱼","又得一尾","探路","在路上","吃下口粮","去换粮"]
	Ice.callout(ui,at,"阿白 · "+words[i],FIRE if q.food==0 else MINT,Vector2(87,-66),true)

static func frame(test,i):
	var g=test.g
	var ui=g.rivers
	var d=ui.guide.returning
	var q=d.frames[i]
	await test.until(func():return g.page=="再试" and where(ui)==i,"return "+str(i))
	var aim=d.frames[0].p if i<=8 else q.p
	test.expect(int(g.point)==int(aim),"steady view at "+str(q.t))
	test.expect(g.origin.has(int(d.id)) and int(g.origin[int(d.id)][0][1])==int(q.p),"Abai in his own frame")
	var at=g.screen(int(q.p))
	test.expect(at.x>145 and at.x<g.card.position.x-125 and at.y>128 and at.y<g.get_viewport_rect().size.y-142,"return callout in bounds")
	var b=test.find_button(g.body,"返回图集")
	test.expect(b!=null and b.get_global_rect().end.y<=g.scroll.get_global_rect().end.y+2 and b.get_global_rect().end.x<=g.scroll.get_global_rect().end.x+2,"return controls fit")
	test.expect(test.find_button(g.body,"早一小时呢").disabled==(i<12),"do not give away the final result")
	var rows=g.body.get_children().filter(func(c):return c is HBoxContainer and c.get_child_count()==4 and c.get_child(1) is Label)
	test.expect(rows.size()==2 and rows[0].get_child(1).text=="阿白" and rows[1].get_child(1).text=="阿白" and rows[0].get_child(1).position.x==rows[1].get_child(1).position.x,"Abai across timelines")

static func check(test):
	var g=test.g
	var d=g.rivers.guide.returning
	await test.browse(test.chapter("阿白又回到了冰湾"))
	for i in TITLES.size():
		if i:test.press(FORWARD[i-1])
		await frame(test,i)
		if i==2:await g.capture("return-rethink")
		if i==4:await g.capture("return-bank")
		if i==7:await g.capture("return-fish")
		if i in [1,2]:
			test.press("停手条件" if i==1 else "两次改口")
			await test.delay()
			var lines=g.body.get_children().filter(func(c):return c is Label).map(func(c):return c.text)
			test.expect(d.proof.first.code in lines and (lines.count(d.proof.last.code)==i),"live clauses and withdrawal")
			test.press("‹ 回到冰湾")
			await frame(test,i)
	test.press("早一小时呢")
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is Label and c.text.contains("提前复盘")),"alternate timing")
	test.press("‹ 回到冰湾")
	await frame(test,12)
	# Reuse the exact journal that drives the real resident sheet.
	g.clear_body()
	preload("res://fishing.gd").winter_pause(g.rivers,d.proof)
	test.press("展开或收起停手条件")
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is TextEdit and c.visible and not c.editable and c.text.contains(d.proof.first.code) and c.text.ends_with(d.proof.last.code)),"resident journal")
	g.rivers.show("再试")
	await frame(test,12)
	test.press("第一斧")
	await frame(test,0)
