extends RefCounted

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")
const INK=Color("153247")
const NAMES={"learn":"保留新约","old":"撤回一次"}
const SUPPLY={"rich":"暮石有余","thin":"暮石缺石"}
const GOODS={"stock":"粮","wood":"木","stone":"石"}
const STEPS=["提议","拒售","归仓","再议","分路","装车","仓前","早到","后来"]

static func current(ui):
	var d=ui.guide.get("caravans")
	if not d:return []
	var t=str(int(ui.g.state.t))
	for supply in SUPPLY:
		for side in NAMES:
			var k=supply+"_"+side
			if ui.g.world==d.worlds[k] and d.views[k].has(t):return [d,supply,side,d.views[k][t]]
	return []

static func move(ui,supply,side,t):
	var d=ui.guide.caravans
	ui.gallery.open({"page":"行商","t":int(t),"p":d.home,"world":d.worlds[supply+"_"+side],"zoom":2.65})

static func account(a):
	if a.received:return "付 %d%s，实收 %d 石"%[a.cost,GOODS[a.paidWith],a.received]
	if a.cargo.get("stone"):return "车上 %d 石，家里未收到"%a.cargo.stone
	if a.kind=="探路":return "探路中，未收石料"
	if a.stage=="退货":return "原货退回，未收石料"
	return "尚未收到石料"

static func tale(t,rich,learn):
	match t:
		30:return "苍松的仓里没有石料。阿枫想带木头去东边的芦苇换一块石头。西边的暮石也有人去过，带回的消息已经旧了。"
		38:return "芦苇只剩一块石头，要留给本地。阿枫只好原路返回。消息还在路上，苍松的换货办法还没变。"
		44:return "阿枫退回一份木料。乡亲议定，下次再向芦苇求石，先试一份，优先找别家。这是两段经历唯一的分岔。"
		48:return "阿栗转向西边。旧消息还没核实，商队决定先派她去看看。" if learn else "只撤掉苍松刚议定的探价条款。阿栗接到的委托又是去东边的芦苇，其他出行办法都还在。"
		52:return "阿栗空手往西探路。切换到同一时刻的另一边，看她会往哪里走。" if learn else "同一位阿栗带着一份木料往东。芦苇仍没有余石，这趟又要白跑。之后乡亲们还会重新商量。"
		66:
			if not learn:return "第二次退货后，苍松决定先等芦苇的消息。阿冬这会儿才准备往西探路。"
			return "从暮石回来，阿栗换了主意。她和同伴带上三份木料，再去换石头。" if rich else "阿栗见过暮石那块石头，仍带上一份粮去试换。看见石头不等于对方愿意出让。"
		81:
			if not learn:return "阿冬正带着探访的消息往回走。点「保留新约」，看看另一边的阿栗是否已经拿到石头。"
			return "阿栗交出三份木料，换到两块石头。石头还在车上，苍松的粮仓还没入账。" if rich else "暮石也只剩一块石头。阿栗带来的粮还在车上，接下来还得把原货运回去。"
		90:
			if not rich:return "早一步到西边也没用。阿栗连同车上的粮一道回来，另一边的阿冬才动身。"
			return "苍松已经收下两块石头。另一边的阿冬也动身了，带的却是三份粮。再看第 106 时，这份时间差值不值得？"
		_:return "阿栗早了 16 小时，三份木料换回两石。阿冬晚到，三份粮换回三石。要看当时更缺什么，也要算赶路的时间。" if rich else "两边都没带回石料。改走另一条路，也得有人愿意交货。"

static func story(ui):
	var v=current(ui)
	var g=ui.g
	if not v:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=v[0]
	var supply=v[1]
	var side=v[2]
	var a=v[3]
	var t=int(a.t)
	g.line("阿栗换石",GOLD,22)
	g.line("第 %d 时    ·    %s    ·    %s"%[t,SUPPLY[supply],NAMES[side]],MINT,16)
	var bar=g.row(g.body,4)
	for key in SUPPLY:
		ui.small(bar,SUPPLY[key],func():move(ui,key,side,t),158,2 if key==supply else 0)
	bar=g.row(g.body,4)
	for key in NAMES:
		ui.small(bar,NAMES[key],func():move(ui,supply,key,t),158,2 if key==side else 0)
	for j in d.ticks.size():
		if j%3==0:bar=g.row(g.body,4)
		var slot=int(d.ticks[j])
		ui.small(bar,"%s %d"%[STEPS[j],slot],func():move(ui,supply,side,slot),104,2 if slot==t else 0)
	g.note(tale(t,supply=="rich",side=="learn"))
	for key in NAMES:
		var row=d.views[supply+"_"+key][str(t)]
		g.line(NAMES[key]+"    "+account(row),MINT if key==side else DIM,15)
	g.line("苍松主仓    粮 %d    木 %d    石 %d"%[a.stock,a.wood,a.stone],LIGHT,16)
	bar=g.row(g.body,4)
	ui.small(bar,"定位"+a.name,func():ui.visit(a.at),104,0)
	ui.small(bar,"回到主仓",func():ui.visit(d.home),104,0)
	ui.small(bar,"商路账本",func():ui.show("营造",0,"商路"),104,0)
	g.line("种子 %d，第 24 时起的设定场景。三仓位置、周边草地、初始物资、居民状态和两份旧消息已安排。本段只让苍松主动派队。"%d.seed,DIM,14)
	g.line("「暮石有余」开局有 9 石，「暮石缺石」有 1 石。每组都在第 44 时分开，只撤回一次新约。两边之后都可以再学。",DIM,14)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func mark(ui):
	var v=current(ui)
	if not v:return
	var g=ui.g
	var d=v[0]
	var a=v[3]
	var tone=MINT if v[2]=="learn" else GOLD
	for i in range(1,a.path.size()):
		var prior=g.screen(int(a.path[i-1]))
		var next=g.screen(int(a.path[i]))
		if prior.distance_to(next)>17*g.zoom:continue
		g.draw_line(prior,next,INK,6)
		g.draw_line(prior,next,tone,3)
	var taken=[]
	for pair in [[d.west,"暮石",a.west],[d.home,"苍松",a.stone],[d.east,"芦苇",a.east]]:
		var at=g.screen(int(pair[0]))
		var color=GOLD if pair[0]==d.home else MINT if pair[2]>1 else CORAL
		g.draw_arc(at,7*g.zoom,0,TAU,30,INK,5)
		g.draw_arc(at,7*g.zoom,0,TAU,30,color,2)
		g.map_tag(at-Vector2(0,52),"%s  ·  %d 石"%[pair[1],pair[2]],color,taken)
	var pos=g.screen(int(a.at))
	g.draw_arc(pos,10*g.zoom,0,TAU,36,INK,6)
	g.draw_arc(pos,10*g.zoom,0,TAU,36,tone,3)
	g.map_tag(pos+Vector2(0,55),a.name+"  ·  "+a.kind+a.stage,tone,taken)

static func check(t):
	var g=t.g
	var ui=g.rivers
	var d=ui.guide.caravans
	await t.browse(t.chapter("阿栗换石"))
	t.expect(g.past and g.state.t==52 and current(ui)[3].at<d.home,"caravan looks west")
	await g.capture("caravan-west")
	t.press("撤回一次")
	await t.until(func():return g.page=="行商" and g.world==d.worlds.rich_old and g.state.t==52,"caravan old proposal")
	t.expect(current(ui)[3].at>d.home,"same leader goes east")
	await g.capture("caravan-east")
	t.press("保留新约")
	await t.until(func():return g.page=="行商" and g.world==d.worlds.rich_learn,"caravan learned clause")
	t.press("仓前")
	await t.until(func():return g.page=="行商" and g.state.t==81,"caravan at seller")
	t.expect(current(ui)[3].received==0 and current(ui)[3].cargo.stone==2,"no credit in transit")
	t.press("早到")
	await t.until(func():return g.page=="行商" and g.state.t==90,"caravan arrival")
	t.expect(current(ui)[3].received==2,"first receipt")
	t.press("后来")
	await t.until(func():return g.page=="行商" and g.state.t==106,"both receipts")
	await g.capture("caravan-results")
	t.press("暮石缺石")
	await t.until(func():return g.page=="行商" and g.world==d.worlds.thin_learn and g.state.t==106,"short supply")
	t.expect(current(ui)[3].received==0,"no stock means no trade")
	t.press("商路账本")
	await t.until(func():return g.page=="营造" and ui.cache.get("markets") and t.find_button(g.body,"看路径")!=null,"caravan ledger")
	t.press("看路径")
	await g.capture("caravan-routes")
	t.press("各仓")
	await t.until(func():return t.find_button(g.body,"定位苍松粮仓")!=null,"local inventory")
	t.press("复盘")
	await t.until(func():return t.find_button(g.body,"看议事地点")!=null,"barter decisions")
	await g.capture("caravan-revision")
	t.press("‹  回到阿栗")
	await t.until(func():return g.page=="行商" and g.state.t==106,"back to caravans")
