extends RefCounted

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const INK=Color("13293b")
const SIDES={"kept":"记得连败","clear":"次数清零"}

static func position(ui):
	var data=ui.guide.get("tides")
	if not data:return []
	var t=str(int(ui.g.state.t))
	for key in data.order:
		var s=data.scenes[key]
		for side in SIDES:
			if s.worlds[side]==ui.g.world and s.views[side].has(t):return [s,side,s.views[side][t]]
	return []

static func jump(ui,s,side,t):
	var row=s.views[side][str(int(t))]
	ui.gallery.open({"page":"收竿","world":s.worlds[side],"p":row.p,"zoom":3.5,"t":int(t)})

static func note(s,t):
	if s.key=="grain":
		if t==s.start:return "深湾里还有鱼。阿木已经扑空两次，记得岸那头有座粮仓。还值得再试吗？"
		if t<28:return "一边的阿木已经往粮仓走，另一边又扑了个空。天黑以后，两人都要歇脚。"
		if t<31:return "天亮了。留在岸边的阿木又试了一次，还是没捉到。先走的阿木离粮仓更近。"
		return "先走的阿木领到粮，还多背了一份。另一边还在路上。这一刻，两边的饱食相差 45 点。"
	if s.key=="catch":
		if t==s.start:return "还是阿木，还是两回失手。换一片水湾，收手还会更快吃上饭吗？"
		if t==20:return "这次，留下来再试的阿木捉到了鱼，先装进了行囊。两边的饱食暂时一样。"
		if t<23:return "阿木把刚捉到的鱼吃了。另一边的阿木还在去粮仓的路上。"
		return "去粮仓的阿木也吃上了饭，却比留在岸边多等两小时。两回失手，猜不中下一网。"
	if t<119:return "阿夏一连扑空三次，手里一根木头也没有。离开水湾以后，她看到了什么？"
	if t<121:return "一边的阿夏找了棵树，先走过去采木。另一边的阿夏继续探索。"
	if t<125:return "采木花了三小时，阿夏有了两份木料。她还得背着木头走回岸边。"
	if t==125:return "两边都到了岸边。阿夏花一小时和一份木料做了木叉。另一边的阿夏徒手去捉，又让鱼跑了。"
	return "木叉第一次派上用场，耐久少了一次，水湾也少了一尾鱼。这时的阿夏多了 38 点饱食。"

static func story(ui):
	var g=ui.g
	var v=position(ui)
	if not v:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var s=v[0]
	var side=v[1]
	var who=v[2]
	var t=int(who.t)
	g.line("该收竿了吗？",GOLD,22)
	g.line("%s   ·   %s   ·   种子 %d"%[s.name,s.basin,s.seed],MINT,16)
	var bar=g.row(g.body,4)
	for key in ui.guide.tides.order:
		var other=ui.guide.tides.scenes[key]
		ui.small(bar,other.title,func():jump(ui,other,side,other.start),104,2 if key==s.key else 0)
	bar=g.row(g.body,4)
	for k in SIDES:
		ui.small(bar,SIDES[k],func():jump(ui,s,k,t),158,2 if side==k else 0)
	bar=g.row(g.body,3)
	for tick in s.ticks:
		ui.small(bar,"%d 时"%tick,func():jump(ui,s,side,tick),62 if s.ticks.size()==5 else 78,2 if t==tick else 0)
	g.note(note(s,t))
	for k in SIDES:
		var row=s.views[k][str(t)]
		var tone=MINT if k=="kept" else GOLD
		g.line("%s   ·   %s   ·   饱食 %.1f"%[SIDES[k],row.act,row.food],tone if k==side else LIGHT,16)
		ui.bar_chart(row.food,100,"72c9bd" if k=="kept" else "e2ac65")
		if s.key=="wood":
			g.line("木料 %d    ·    木叉耐久 %d    ·    余鱼 %d 尾"%[row.wood,row.fork,row.fish],DIM,15)
		else:
			g.line("随身粮 %d    ·    余鱼 %d 尾"%[row.bag,row.fish],DIM,15)
	g.line("第 %d 时   ·   %s"%[t,SIDES[side]],MINT if side=="kept" else GOLD,17)
	if who.note:g.line(who.note+"。",LIGHT,15)
	bar=g.row(g.body,3)
	ui.small(bar,"找到"+s.name,func():ui.visit(who.p),104,0)
	ui.small(bar,"看水湾",func():ui.visit(s.p),104,0)
	ui.small(bar,"看采木处" if s.key=="wood" else "看粮仓",func():ui.visit(s.goal),104,0)
	bar=g.row(g.body,3)
	ui.small(bar,"‹  前一时",func():jump(ui,s,side,t-1),158,0).disabled=t<=s.start
	ui.small(bar,"后一时  ›",func():jump(ui,s,side,t+1),158,0).disabled=t>=s.end
	ui.small(g.body,"核对第 %d 时的鱼群  ›"%t,func():ui.atlas_view.mode="物产";ui.visit(s.p);ui.show("地块"),0,0)
	g.line("在第 %d 时分开。仅将一边记着的连续失手次数从 %d 改为 0。个人渔获记录、工具、存粮和地形都保留。"%[s.start,s.miss],DIM,14)
	ui.small(g.body,"回到亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func pin(ui,p,title,tone,delta):
	var g=ui.g
	var pt=g.screen(int(p))
	var bounds=g.get_viewport_rect()
	if not bounds.has_point(pt):return
	var spot=pt+delta
	spot.x=clampf(spot.x,75,bounds.end.x-75)
	spot.y=clampf(spot.y,50,bounds.end.y-45)
	g.draw_arc(pt,6*g.zoom,0,TAU,32,INK,5)
	g.draw_arc(pt,6*g.zoom,0,TAU,32,tone,2)
	g.draw_line(pt+(spot-pt).normalized()*6*g.zoom,spot,tone,2)
	ui.trial.pin(spot,title,tone)

static func mark(ui):
	var v=position(ui)
	if not v:return
	var g=ui.g
	var s=v[0]
	var side=v[1]
	var row=v[2]
	var tone=MINT if side=="kept" else GOLD
	var rows=s.views[side]
	for t in range(int(s.start)+1,int(row.t)+1):
		var p=g.screen(int(rows[str(t-1)].p))
		var q=g.screen(int(rows[str(t)].p))
		if p==q:continue
		g.draw_line(p,q,INK,6)
		g.draw_line(p,q,tone,3)
		g.draw_circle(p,4,tone)
	var goal="采木处" if s.key=="wood" else "粮仓"
	var towards=1 if int(row.p)%256>=int(s.p)%256 else -1
	if s.goal!=row.p:pin(ui,s.goal,goal,LIGHT,Vector2(86,68))
	pin(ui,s.p,"%s  %d 尾"%[s.pool,row.fish],GOLD,Vector2(-92*towards,-60))
	pin(ui,row.p,s.name+" · "+(goal if row.p==s.goal else row.act),tone,Vector2(102*towards,-60))

static func check(t):
	var g=t.g
	var ui=g.rivers
	var data=ui.guide.tides.scenes
	await t.browse(t.chapter("该收竿"))
	t.expect(g.page=="收竿" and g.state.t==22 and g.past,"empty-handed at the bay")
	t.press("31 时")
	await t.until(func():return g.page=="收竿" and g.state.t==31,"earlier ration")
	t.expect(position(ui)[2].bag==1,"extra ration collected")
	await g.capture("tides-grain")
	t.press("次数清零")
	await t.until(func():return g.page=="收竿" and g.world==data.grain.worlds.clear and g.state.t==31,"same hour on the other path")
	t.expect(position(ui)[2].bag==0,"the late fisher is still walking")
	t.press("再试一回")
	await t.until(func():return g.page=="收竿" and g.world==data["catch"].worlds.clear and g.state.t==19,"new bay")
	t.press("21 时")
	await t.until(func():return g.page=="收竿" and g.state.t==21,"the extra cast paid off")
	t.expect(position(ui)[2].act=="进食","ate before the depot trip ended")
	await g.capture("tides-catch")
	t.press("记得连败")
	await t.until(func():return g.page=="收竿" and g.world==data["catch"].worlds.kept and g.state.t==21,"reverse comparison")
	t.press("做把木叉")
	await t.until(func():return g.page=="收竿" and g.world==data.wood.worlds.kept and g.state.t==117,"new fisher")
	t.press("121 时")
	await t.until(func():return g.page=="收竿" and g.state.t==121,"timber collected")
	t.expect(position(ui)[2].wood==2,"timber first")
	t.press("125 时")
	await t.until(func():return g.page=="收竿" and g.state.t==125,"made fork")
	t.expect(position(ui)[2].fork==5,"fork still new")
	t.press("后一时")
	await t.until(func():return g.page=="收竿" and g.state.t==126,"first catch")
	t.expect(position(ui)[2].fork==4 and position(ui)[2].act=="捕到鱼","fork wear on first catch")
	t.press("找到阿夏")
	t.expect(int(g.origin[18][0][1])==int(position(ui)[2].p),"real fisher location")
	await g.capture("tides-wood")
	t.press("核对第 126 时")
	await t.until(func():return g.page=="地块" and t.find_button(g.body,"‹  回到收竿")!=null,"linked to the real shoal")
	t.expect(ui.cache.fish.places[0].n==data.wood.views.kept["126"].fish,"actual fish stock")
	t.press("‹  回到收竿")
	t.expect(g.page=="收竿" and g.state.t==126,"back to same hour")
