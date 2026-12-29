extends RefCounted

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")
const INK=Color("153247")

static func summary(ui,d):
	var g=ui.g
	var h=d.homes
	var c=h.last
	var story_open=match_story(ui)
	if story_open:ui.small(g.body,"‹  回到旧瓦新居",func():ui.show("旧瓦"),0,0)
	g.line("这些屋里住着谁",GOLD,21)
	g.line("第 %d 时登记   ·   %d 栋民居，%d 人入住"%[c.t,c.total,c.lived],LIGHT,16)
	ui.bar_chart(c.total-c.empty,c.total,"71d5ae")
	g.line("空屋 %d    可修 %d    超过五人的住处 %d"%[c.empty,c.available,c.crowded],DIM,15)
	g.line("累计修好 %d 次    用木 %d"%[h.repairs,h.spent],MINT,16)
	g.note("村里每半天清点一回。有人外出，家还给他留着。全家都离开两天后，过路人看见空屋，才可能动手修缮。")
	if h.history.size()>1:
		g.line("最近几季",GOLD,17)
		for e in h.history.slice(-4):
			g.line("%d 时    空屋 %d / %d    累计修好 %d"%[e.t,e.empty,e.total,e.repairs],DIM,15)
	g.line("在地图上找",GOLD,18)
	g.line("金色是可修空屋，珊瑚色是住了六人以上的民居，绿色是修好后有人住的旧屋。",DIM,15)
	for label in ["拥挤","可修","旧屋"]:
		var q=h.pins.filter(func(b):return b[1]==label)
		if q.is_empty():continue
		var entry=q[0]
		var p=int(entry[0])
		ui.small(g.body,label+"  ·  "+ui.address(p)+"   现在住着 %d 人  ›"%entry[2],func():ui.visit(p);ui.show("地块"),0,0)
	g.line("迁入记",GOLD,18)
	if h.entries.is_empty():g.line("还没有人接手旧屋。",DIM,16)
	for e in h.entries:
		g.line("%d 时    %s搬进了旧屋"%[e.t,e.name],LIGHT,16)
		g.line("空了 %d 小时    ·    %d 时开始检查    ·    用木 1"%[e.empty,e.began],DIM,15)
		if story_open:ui.small(g.body,"在地图上看  "+ui.address(e.p),func():ui.visit(e.p),0,0)
		else:ui.step_button(e.t,e.p)
	g.queue_redraw()

static func site(ui,s,t):
	if not s:return
	var g=ui.g
	g.line("民居    ·    %d 人在此安家"%s.people.size(),GOLD,18)
	if s.people:
		var who=[]
		for id in s.people.slice(0,8):who.append(ui.actor_name(id))
		g.line("、".join(who)+(" 等" if s.people.size()>8 else ""),LIGHT,15)
	elif s.get("quiet")!=null:
		var hours=int(t-s.quiet)
		g.line("空置 %d 小时    ·    %s"%[hours,"可以修缮" if s.available else "暂未开放"],MINT,15)
	if s.get("repair"):g.line(ui.actor_name(s.repair.id)+"检查过这里的梁柱。",DIM,15)
	if match_story(ui):ui.small(g.body,"‹  回到旧瓦新居",func():ui.show("旧瓦"),0,0)
	if s.get("entry"):g.line("%d 时，%s花一份木料修好这里。"%[s.entry.t,s.entry.name],MINT,15)
	ui.small(g.body,"查看全境民居  ›",func():ui.show("营造",0,"民居"),0,0)

static func draw(ui):
	var g=ui.g
	var h=ui.cache.get("homes")
	if not h or ui.cache.page!="营造" or ui.cache.get("world",g.world)!=g.world:return
	var rect=g.get_viewport_rect()
	var r=clampf(g.zoom*4,3,11)
	for entry in h.pins:
		var pt=g.screen(int(entry[0]))-Vector2(0,9*g.zoom)
		if not rect.has_point(pt):continue
		var tone=GOLD if entry[1]=="可修" else CORAL if entry[1]=="拥挤" else MINT
		g.draw_circle(pt,r+1.5,INK)
		g.draw_circle(pt,r,tone)
		if int(entry[0])==int(g.point) and g.zoom>=1.6:ui.trial.pin(pt-Vector2(0,24),entry[1]+" · %d"%entry[2],tone)

const METHODS={"new":"接手旧屋","old":"只会新建"}
const TIMES=["五百人","门外","看梁柱","搬家","一年后"]

static func match_story(ui):
	var d=ui.guide.get("porch")
	if d:
		for k in METHODS:
			var t=str(int(ui.g.state.t))
			if ui.g.world==d.worlds[k] and d.views[k].has(t):return [d,k,d.views[k][t]]
	return []

static func jump(ui,k,t):
	var d=ui.guide.porch
	ui.gallery.open({"page":"旧瓦","world":d.worlds[k],"p":d.p,"zoom":3.4 if int(t)!=9345 else 1.8,"t":int(t)})

static func story(ui):
	var g=ui.g
	var v=match_story(ui)
	if not v:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=v[0]
	var k=v[1]
	var a=v[2]
	var t=int(a.t)
	g.line("旧瓦新居",GOLD,22)
	g.line("第 %d 时    ·    旧屋在 %s"%[t,ui.address(d.p)],MINT,16)
	var bar=g.row(g.body,4)
	for key in METHODS:
		ui.small(bar,METHODS[key],func():jump(ui,key,t),157,2 if key==k else 0)
	var r
	for j in d.ticks.size():
		if j%3==0:r=g.row(g.body,4)
		var hour=int(d.ticks[j])
		ui.small(r,TIMES[j]+"  "+str(hour),func():jump(ui,k,hour),104 if j<3 else 157,2 if t==hour else 0)
	var line="阿川87建的房子空着。阿海635攒了四份木料，恰好就在这间房的门口。"
	if t==8724:line="这户人家一直没有回来。两边的阿海都在尝试建房，手里的木料一样多。"
	if t==8725:line="听不到屋里有人，不代表就能搬进去。确认房子已经空了两天，阿海先查了一遍梁柱。" if k=="new" else "阿海依旧在找地方建房。眼前这间旧屋没有住户，也没有人打算修它。"
	if t==8726:line="阿海花了一份木料，修好了阿川留下的房子。梁柱还是原来的，门前多了一户人家。" if k=="new" else "阿海没有搬进来，四份木料都还在身上。"
	if t==9345:line="距分岔已经整整四季。修屋的那一边有更多旧房重新住进了人，两边人口却相差无几。"
	g.note(line)
	g.line("%s    ·    %s    ·    木料 %d"%[a.who,a.act,a.wood],LIGHT,16)
	g.line("登记住址   %s     原屋住户 %d"%[ui.address(a.home),a.here],MINT,15)
	g.line("整片河谷",GOLD,18)
	for side in METHODS:
		var b=d.views[side][str(t)]
		g.line("%s    %d 人    %d 栋    空屋 %d"%[METHODS[side],b.pop,b.homes,b.empty],MINT if k==side else LIGHT,16)
		g.line("住户超过五人的有 %d 栋    ·    修好 %d 次"%[b.crowded,b.repairs],DIM,15)
	ui.small(g.body,"去看"+a.who+"现在在哪里",func():ui.visit(a.where),0,0)
	if k=="new":
		ui.small(g.body,"去门前看民居分布  ›",func():ui.visit(d.p);ui.show("营造",0,"民居"),0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.line("种子 750。两次从同一份五百人存档出发，只改变能否修缮旧屋。这里保存了五个时刻。",DIM,14)
	g.queue_redraw()

static func mark(ui):
	var v=match_story(ui)
	if not v:return
	var d=v[0]
	var a=v[2]
	for pair in [[d.p,"阿川的旧屋",GOLD],[a.where,a.who,MINT]]:
		var g=ui.g
		var at=g.screen(int(pair[0]))
		if not g.get_viewport_rect().has_point(at):continue
		var dest=at+Vector2(83,52) if pair[0]==d.p else at-Vector2(83,54)
		g.draw_arc(at,6*g.zoom,0,TAU,32,INK,4)
		g.draw_arc(at,6*g.zoom,0,TAU,32,pair[2],2)
		g.draw_line(at+(dest-at).normalized()*6*g.zoom,dest,pair[2],2)
		ui.trial.pin(dest,pair[1],pair[2])
