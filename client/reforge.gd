extends RefCounted

const KEYS=["V3","V8","V9"]
const NAMES=["当时","初稿","新法"]
const PENS=[Color("ffda85"),Color("f0a492"),Color("87e7bd")]
const MEMORY=["挨饿","口渴","受伤","折返","等候","吃过","送过粮","干过活"]
const TALE=[
	"阿枫正在追究阿灯，身上还有吃的。真正走过的是金色这条路。另两条是他后来学着改法子时，在同一个起点试走的。",
	"当时他先吃了一顿。初稿一心找空地，连饭都没吃。新法决定，除非正在交手，先给自己留一顿饭的机会。",
	"新法开始后撤。他只知道视野里有谁、自己和谁动过手。选择退路时先看能拉开多远。",
	"三条路走到不同的地方。点上方的初稿，看看不管敌我、一味找空地会遇到谁。",
	"当时阿枫又追上了阿灯，生命跌到 77。初稿这时转去追究阿棠。新法仍在拉开距离。",
	"新法还会尽量少走回头路。另一条路上，阿枫和阿棠的冲突还在继续。",
	"这是新法最后一次避战。视野里的对手离远了，他可以再做别的事。",
	"新法开始采木。初稿在送粮途中。点开下面的对照，能看到这趟差事有没有送到。",
	"当时阿枫又去追阿灯。看位置和行动就能分辨这件事有没有打断他的工作。",
	"新法接着探索。只要附近没有旧敌，这条学来的退路就不必接手。",
	"阿枫仍会遇到难走的路。初稿又去追阿棠，没能补上起初错过的一餐。",
	"离这段回忆结束还有一个小时。试着在下方改一改经历，看他会不会提出同一个主意。",
	"新法留住了那顿饭，也采到两份木料。第 510 时起又对照了两周，两边没再遇上这场追击。"
]

static func branch(ui):
	for key in KEYS:
		if int(ui.guide.reforge.worlds[key])==int(ui.g.world):return key
	return ""

static func jump(ui,key,t):
	var d=ui.guide.reforge
	ui.gallery.open({"page":"重写","t":int(t),"world":d.worlds[key],"p":d.views[key][str(int(t))].p,"zoom":3.1})

static func story(ui):
	var g=ui.g
	var d=ui.guide.reforge
	var key=branch(ui)
	var t=int(g.state.t)
	var i=t-391
	if not key or i<0 or i>=TALE.size():
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	g.line("第 %d 时　·　阿枫的十二小时"%t,ui.GOLD,20)
	var row=g.row(g.body,4)
	for j in 3:
		var k=KEYS[j]
		ui.small(row,NAMES[j]+" "+k,func():jump(ui,k,t),108,2 if k==key else 0)
	row=g.row(g.body,4)
	if i>0:ui.small(row,"‹ 上一刻",func():jump(ui,key,t-1),100)
	if t<395:ui.small(row,"看交锋",func():jump(ui,key,395),106,1)
	elif t<403:ui.small(row,"看结局",func():jump(ui,key,403),106,1)
	else:ui.small(row,"回开头",func():jump(ui,key,391),106,1)
	if i<12:ui.small(row,"下一刻 ›",func():jump(ui,key,t+1),100,2)
	for j in 3:
		var a=d.views[KEYS[j]][str(t)]
		g.line("%s    生命 %d   饱食 %d    %s"%[NAMES[j],a.hp,a.food,a.act],PENS[j],16)
		ui.bar_chart(a.hp,100,PENS[j].to_html(false))
	g.note(TALE[i])
	ui.small(g.body,"换一种经历，让阿枫再想想",func():experiment(ui,4),0,2)
	ui.small(g.body,"V8 · 初稿为何落选",func():g.compare_version(d.versions[1],false,false,false,true))
	ui.small(g.body,"V9 · 三条退路怎样选",func():g.compare_version(d.versions[2],false,false,false,true))
	g.note("此后 %d 小时，两路各有 %d 小时处于危险，累计掉血各 %d。新退路没有再用上。"%[d.follow.hours,d.follow.danger,d.follow.damage])
	g.note("铜岭山口 756   ·   复用一次真实的 V3 回话，原费用约 ¥%.5f。两次改写均由本地程序完成。"%d.cost)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back)
	g.queue_redraw()

static func experiment(ui,bits):
	var g=ui.g
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到阿枫身边",func():ui.show("重写"))
	g.line("假如这一次……",ui.GOLD,22)
	g.note("选几项他经历过的事。亲自受挫后，他会据此提出下次要试的办法。这里只试想法，不改眼前的历史。")
	for j in 2:
		var row=g.row(g.body,4)
		for k in 4:
			var idx=j*4+k
			var bit=1<<idx
			ui.small(row,MEMORY[idx],func():experiment(ui,bits^bit),80,2 if bits&bit else 0)
	var answers=ui.guide.reforge.answers
	for j in 2:
		g.line("最初的学法　V3" if j==0 else "改写的学法　V9",PENS[j*2],18)
		match answers[j][bits]:
			"-":g.note("没有新提议。保留当前办法。")
			"p":g.note("试试往空地走。哪块地没人，也没刚走过，就先试哪块。")
			"r":g.note("看见旧敌时试着避战。有吃的且还没交手，先让本来的行动作主。选路时优先拉开距离，再少走回头路。")
	g.note("两份程序各试了 256 种经历，有 128 种提出了不同的办法。实际怎么走还取决于他当下能看见什么。")

static func mark(ui):
	var g=ui.g
	var d=ui.guide.reforge
	var key=branch(ui)
	var t=str(int(g.state.t))
	if not key or not d.views[key].has(t):return
	var a=d.views[key][t]
	var pos=g.screen(int(a.p))
	var ink=PENS[KEYS.find(key)]
	var used=[a.p]
	for j in 3:
		var p=d.views[KEYS[j]][t].p
		if p in used:continue
		used.append(p)
		var sec=g.screen(int(p))
		if g.get_viewport_rect().has_point(sec):
			g.draw_arc(sec,g.zoom*4+1,0,TAU,28,PENS[j],1.5)
			g.draw_dashed_line(pos,sec,Color(PENS[j],0.86),1.5,6)
	g.draw_arc(pos,g.zoom*5+4,0,TAU,36,ink,2.2)
	ui.trial.pin(pos+Vector2(0,-47),"阿枫 · "+a.act,ink)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("阿枫改了自己的学法"))
	test.expect(g.page=="重写" and g.state.t==391,"recorded observation begins")
	test.press("看交锋")
	await test.until(func():return g.page=="重写" and g.state.t==395,"actual attack")
	test.press("初稿 V8")
	await test.until(func():return g.page=="重写" and branch(ui)=="V8","failed retreat")
	test.press("新法 V9")
	await test.until(func():return g.page=="重写" and branch(ui)=="V9","take care")
	test.press("换一种经历")
	test.press("吃过")
	test.press("受伤")
	test.press("‹ 回到阿枫")
	test.press("V9 · 三条退路")
	test.expect(g.page=="策略对照" and g.contrast_version=="V9","review strategy for strategies")
	test.press("‹ 回到重写")
	test.press("看结局")
	await test.until(func():return g.page=="重写" and g.state.t==403,"end of lesson")
