extends RefCounted

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")
const INK=Color("153247")
const NAMES={"learn":"请乡亲会签","old":"沿用旧令"}
const STEPS=["集结","空手","分岔","重聚","领粮","交锋","音讯","再选","孤守","否决","重整","驻扎","两处据守"]

static func ballot(vote):
	return "%d 人赞成，%d 人反对。"%[vote.yes.size(),vote.no.size()]

static func receipt(ui,e):
	var g=ui.g
	var s=e.supply
	g.line("%d 时到仓    存粮 %d    留种 %d"%[s.asked,s.at,s.reserve],DIM,15)
	if s.get("wait"):g.line("在仓前等了 %d 小时。%s"%[s.wait,s.get("pending","")],LIGHT,15)
	if s.has("vote"):
		var vote=s.vote
		var decision=ui.actor_name(vote.next)+"接替"+ui.actor_name(vote.old)+"掌仓。" if vote.next else "没能改派。"
		g.line("乡亲会签    "+ballot(vote)+decision,MINT if vote.next else CORAL,15)
	if s.get("signed"):
		g.line("%s签批    拨粮 %d    限额 %d    留种 %d"%[ui.actor_name(s.signed),s.get("qty",0),s.limit,s.leftForSeed],LIGHT,15)
	elif s.has("cause"):g.line("未领到粮食    "+s.reason,CORAL,15)

static func find_case(ui):
	var d=ui.guide.get("clerk")
	if d:
		for k in NAMES:
			var t=str(int(ui.g.state.t))
			if ui.g.world==d.worlds[k] and d.views[k].has(t):return [d,k,d.views[k][t]]
	return []

static func move(ui,k,t):
	var d=ui.guide.clerk
	if not d.views[k].has(str(int(t))):k="learn"
	var a=d.views[k][str(int(t))]
	var p=a.home
	if t in [606,613]:p=a.state
	elif t in [789,1220,1244]:p=a.to if t==789 else int((a.home+a.to)/2)
	ui.gallery.open({"page":"仓钥","world":d.worlds[k],"p":p,"zoom":3.2 if t!=1244 else 2.4,"t":int(t)})

static func story(k,a):
	var t=int(a.t)
	if k=="old":
		if t==587:return "在同一座仓前，把出行办法退回旧令。仓里有几份粮、谁在村里、前一次的挫折都没变。"
		if t==588:return "阿月带着同样两名同伴回来。其中一人是掌仓的阿木。他跟着出征，就没人给这支队伍签批。"
		if t==589:return "阿木已经入队。仓里有粮，却无人能开仓。队伍就地解散，随后写下第 41 版，下一次要把掌仓人留下。"
		return "这支队伍没能成行。阿月改去探路，身体无恙。旧令下的人也在吸取教训，他们想到的是让掌仓人留守。"
	match t:
		570:return "阿月奉命出征，伙伴们往粮仓赶。村里的约定是只有掌仓人到场，大家才能领走口粮。"
		571:return "五份粮就在眼前，阿木却没来。出征作罢。队伍写下第 38 版，遇到这种事，可以请留在村里的人另选掌仓人。"
		587:return "从这里分成两条路。保留第 38 版，或只撤回这一次改法。接下来两边的村民都可以继续学习。"
		588:return "阿月、阿木和另一名同伴齐聚。阿木自己也要上路，愿意出征的人不能给自己签批。"
		589:return "留下的乡亲让阿舟接过仓钥匙。按原来的村约，阿月一行领走两份军粮。"
		606:return "阿月到了前线。队伍解决了出门的难题，却在交锋中受了伤。"
		613:return "阿月还在前线，体力仅剩 16。家乡迟迟没收到回报，队伍又写下轻装的办法。领到军粮和打赢这一仗是两回事。"
		743:return "后来阿石领队，两位乡亲选出了阿禾33。阿月在另一处负伤撤离。"
		789:return "阿石一行守满了一天。远处的阵地有人，粮道却还缺一道守卫。"
		1021:return "又一次集结。只一人愿意换掌仓人，两人反对。乡亲们守住了自己的决定，这一次无人领粮。"
		1207:return "这一次轮到阿月掌仓。阿鱼带着一份军粮启程，后方也要派人看守粮道。"
		1220:return "阿鱼刚刚驻扎，后方的守卫已经站了九个小时。两处都守住，才有机会赢。"
		_:return "前线守了整整一天，后方已守了三十三小时。芦苇赢得本时代的军事胜利。这一段只追踪后来发生的事，无法单凭它断言哪套办法更好。"

static func page(ui):
	var g=ui.g
	var v=find_case(ui)
	if not v:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=v[0]
	var k=v[1]
	var a=v[2]
	var t=int(a.t)
	g.line("谁拿着仓钥匙",GOLD,22)
	g.line("第 %d 时    ·    %s    ·    芦苇"%[t,a.age],MINT,16)
	var pair=d.views.old.has(str(t))
	if pair:
		var bar=g.row(g.body,4)
		for side in NAMES:
			ui.small(bar,NAMES[side],func():move(ui,side,t),157,2 if k==side else 0)
	else:
		ui.small(g.body,"比较第 589 时的两支队伍  ›",func():move(ui,"learn",589),0,0)
	var r
	for j in d.ticks.size():
		if j%3==0:r=g.row(g.body,4)
		var hour=int(d.ticks[j])
		var label=STEPS[j]+"  "+str(hour)
		ui.small(r,label,func():move(ui,k,hour),104 if j<12 else 0,2 if t==hour else 0)
	g.note(story(k,a))
	if pair:
		for side in NAMES:
			var row=d.views[side][str(t)]
			g.line("%s   领粮 %d   余粮 %d   阿月体力 %d"%[NAMES[side],row.qty,row.food,row.hp],MINT if side==k else DIM,15)
	elif t>613:g.line("只沿会签这一支往后看。",DIM,15)
	var head=g.row(g.body,4)
	ui.small(head,"掌仓  %s    ·    存粮 %d  ›"%[a.clerk,a.food],func():ui.visit(a.home),0,0)
	g.line("第 %d 号委托    ·    %s"%[a.n,a.phase],LIGHT,16)
	if a.has("vote"):
		g.line("会签    "+ballot(a.vote)+("通过" if a.vote.next else "未通过"),MINT if a.vote.next else CORAL,15)
	if a.has("span"):g.line("阵地 %d 小时    粮道 %d 小时"%[a.span,a.get("hours",0)],GOLD,16)
	if a.awarded:g.line("芦苇    ·    军事胜利",GOLD,18)
	ui.small(g.body,"%s    ·    %s    体力 %d   ›"%[a.name,a.activity,a.hp],func():ui.visit(a.state),0,0)
	if a.v:
		g.line("此刻的出行办法    "+"、".join(a.changes),MINT,15)
		ui.small(g.body,"读第 %d 版的改写记录  ›"%a.v,func():ui.show("学法",0,"队伍",a.v),0,0)
	else:g.line("尚未修订出行办法。",DIM,15)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.line("种子 %d。第 %d 时只切换芦苇军队采用的策略版本。两边比较到第 613 时。"%[d.seed,d.fork],DIM,14)
	g.queue_redraw()

static func draw(ui):
	var g=ui.g
	var v=find_case(ui)
	if not v:return
	var a=v[2]
	var pins=[[a.home,"粮仓 · "+a.clerk,GOLD]]
	if a.t<=613:pins.append([a.state,a.name+" · "+str(int(a.hp)),MINT if a.hp>=40 else CORAL])
	elif a.has("at"):pins.append([a.at,a.lead+" · "+a.phase,MINT])
	var bounds=g.get_viewport_rect().size
	for j in pins.size():
		var p=pins[j]
		var at=g.screen(int(p[0]))
		if not Rect2(Vector2.ZERO,bounds).has_point(at):continue
		var color=p[2]
		var offset=Vector2(75,-50) if not j else Vector2(-75,50)
		var pin=(at+offset).clamp(Vector2(82,26),bounds-Vector2(82,26))
		var radius=6*g.zoom+j*5
		g.draw_arc(at,radius,0,TAU,32,INK,4)
		g.draw_arc(at,radius,0,TAU,32,color,2)
		g.draw_line(at+(pin-at).normalized()*radius,pin,color,2)
		ui.trial.pin(pin,p[1],color)
