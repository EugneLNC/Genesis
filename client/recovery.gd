extends RefCounted
# Only mark people at the positions recorded in the replay.
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ff9f87")

static func seek(ui,t):
	var d=ui.guide.recovery
	ui.gallery.open({"page":"散村","world":d.world,"t":t,"p":d.p,"zoom":3.6})

static func link(ui):
	if ui.guide.get("recovery",{}).get("world")==ui.g.world:
		ui.small(ui.g.body,"‹  回到阿白拾穗的田地",func():seek(ui,18402),0,0)

static func page(ui):
	var d=ui.guide.recovery
	var g=ui.g
	var t=int(g.state.t)
	if g.world!=d.world or not d.frames.has(str(t)):
		ui.small(g.body,"回到最后一份豆子",func():seek(ui,18402))
		return
	var f=d.frames[str(t)]
	var a=f.person
	g.line("最后一份豆子",GOLD,23)
	g.line("第 %d 时   ·   荒村的%s"%[t,f.land],MINT,16)
	var r=g.row(g.body,4)
	for k in [18400,18402,18403,18433,18476]:
		var label={18400:"靠近",18402:"拾穗",18403:"进食",18433:"分岔",18476:"复耕"}[k]
		ui.small(r,label,func():seek(ui,k),64,2 if t==k else 0)
	if t<18402:
		g.note("耕作的人已经散去。阿溪和阿舟各带走一份豆子。田里还剩 %d 份。"%f.stock)
	elif t==18402:
		g.note("阿安刚刚离开。阿白赶到这里，捡起了最后一份豆子。现在粮食还在袋里。")
	elif t==18403:
		g.note("吃过这顿饭，阿白的饱腹从 3 回升到 %d。此时还没有人重新栽种。"%a.food)
	elif t<18476:
		g.note("不允许拾穗和复耕的分支中，阿白在第 18433 时死于饥饿。这里的阿白仍在路上。")
	else:
		g.note("74 小时过去，阿芽带来一份木料和一份粮食，在这里种下了%s。"%("豆子" if f.crop=="bean" else "小麦"))
	g.line("阿白   ·   %s     饱腹 %d     随身 %d 份"%[a.act,a.food,a.bag],LIGHT,16)
	ui.bar_chart(a.food,100,"dbb565")
	var where=g.row(g.body,5)
	ui.small(where,"找到阿白",func():ui.visit(int(a.p)),104,1)
	ui.small(where,"回到田地",func():ui.visit(int(d.p)),102,0)
	ui.small(where,"看荒田",func():ui.show("营造",0,"荒田"),100,0)
	g.line("同一场饥荒，两条路",GOLD,19)
	g.line("从第 %d 时的 %d 人出发。人数包括其间出生的孩子，死亡只计这段时间内的饥饿。"%[d.from.t,d.from.alive],DIM,15)
	for pair in [d.short,d.later]:
		var end=pair[0]
		var alt=pair[1]
		g.line("%d 天后    ·    第 %d 时"%[(end.t-d.from.t)/24,end.t],LIGHT,16)
		g.line("旧习            %d 人在世     %d 人饿死"%[end.alive,end.starved-d.from.starved],DIM,15)
		g.line("拾穗复耕    %d 人在世     %d 人饿死"%[alt.alive,alt.starved-d.from.starved],MINT if alt.starved<end.starved else CORAL,15)
	g.line("前 12 天多了 1 人饿死，到第 80 天共少了 73 人。这里只比较同一种子下的这次饥荒。",LIGHT,15)
	g.line("地图可回看这一块田的 77 个小时。两组后续数字来自各自继续运行的记录。",DIM,14)
	ui.small(g.body,"回到亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func draw(ui):
	var d=ui.guide.recovery
	var g=ui.g
	var f=d.frames.get(str(int(g.state.t)))
	if not f or g.world!=d.world:return
	var here=g.screen(int(d.p))
	var box=Rect2(here-Vector2.ONE*g.zoom*8,Vector2.ONE*g.zoom*16)
	g.draw_rect(box,Color("172b36"),false,6)
	g.draw_rect(box,GOLD,false,3)
	var a=g.screen(int(f.person.p))
	if a.distance_to(here)>g.zoom*18:
		ui.trial.pin(a-Vector2(0,47),"阿白",MINT)
	var label="阿芽  ·  复耕" if f.get("event") else "阿白  ·  拾穗" if f.t==18402 else "豆田  ·  剩 %d 份"%f.stock
	ui.trial.pin(here-Vector2(0,57),label,GOLD)
