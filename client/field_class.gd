extends RefCounted

# All decisions on this page are made by the same offline simulation as in
# the normal game. The UI only follows what was actually committed.
var stage=""
var clock_line
var condition
var trail
var play
var launched=false
var pin=false

func index(ui):
	var g=ui.g
	if not ui.guide.get("liveClass"):return
	ui.small(g.body,"继续阿白这一局  ›" if launched else "让阿白自己试  ·  从一次饥饿开始",func():
		if launched:g.send("fieldClass")
		else:ui.show("跟着阿白"),0,2)

func intro(ui):
	var g=ui.g
	g.busy_label.text="让阿白自己试"
	g.line("离下一顿饭，还有多远？",ui.GOLD,20)
	g.note("阿白写下了一条办法。饿了就往没见过的地方走，能找到吃的吗？")
	g.line("从第 323 时接过这个世界。保留此前的 AI 程序，之后小人自己走、自己试着改。",ui.LIGHT,16)
	g.line("你可以在途中降下神迹，也可以什么都不做。干预会改变后面的经历。",ui.MINT,16)
	ui.small(g.body,"进入并洞察 48 小时  ·  5 神力",func():g.send("fieldClass",{"discern":true,"experiment":86}),0,2)
	ui.small(g.body,"只观察他的行动",func():g.send("fieldClass",{"experiment":86}),0,0)
	ui.small(g.body,"用上次的学法对照  ·  5 神力",func():g.send("fieldClass",{"discern":true}),0,0)
	g.line("新学法会分辨岔路，还会试着判断什么时候该放手。神力从这场试局扣除。全程离线，退出观察版后试局还原。",ui.DIM,15)
	ui.small(g.body,"‹ 回到图集",func():ui.show("示例"),0,0)

func receive(ui,m):
	var g=ui.g
	if m.has("enterClass"):
		launched=true
		g.selected=int(m.classroom.person)
		g.zoom=3.2
		ui.visit(m.classroom.p)
		g.follow=true
		ui.show("阿白实况")
		return
	if not m.has("classroom") or g.past:return
	var d=m.classroom
	if pin and (d.ended or not d.get("visible") or d.t>d.until):
		pin=false
		if not g.status.paused:g.send("pause")
	if pin and d.get("attempts",0)>start_attempts and not g.status.busy:
		pin=false
		if not g.status.paused:g.send("pause")
	if g.page!="阿白实况":return
	if g.follow:g.point=int(d.p)
	if key(d)!=stage:
		ui.show("阿白实况")
		return
	update(ui,d)

var start_attempts=0
func key(d):
	return str([d.ended,d.get("visible",false),d.get("attempts",0),d.get("withdrawn",0),d.has("adopted")])

func panel(ui):
	var g=ui.g
	var d=g.status.get("classroom")
	if not d:ui.show("示例");return
	stage=key(d)
	g.busy_label.text="跟着阿白  ·  实况"
	var nav=g.row(g.body)
	play=ui.small(nav,"继续演化",func():
		pin=false
		g.send("pause"),108,2)
	ui.small(nav,"跟随",func():
		g.selected=int(g.status.classroom.person)
		ui.visit(g.status.classroom.p)
		g.follow=true,72,0)
	ui.small(nav,"图集",func():
		pin=false
		ui.gallery.back(),72,0)
	clock_line=g.line("",ui.GOLD,18)
	condition=g.line("",ui.MINT,16)
	trail=g.line("",ui.LIGHT,16)
	if not d.get("visible"):
		ui.small(g.body,"洞察 48 小时  ·  5 神力",func():g.invoke("insight",{"id":int(d.person)}),0,2)
		g.line("没有洞察时，只能看到公开行动。洞察期间可以对照这一世的策略和代码。",ui.DIM,15)
	else:
		if d.get("adopted") and d.adopted.get("course") and d.get("startSeen"):
			var c=d.adopted.course
			ui.small(g.body,"回到第 %d 时  ·  亲自选路"%c.at,func():g.lifeline.at_fork(g,d),0,2)
		ui.small(g.body,"进化记录  ·  重走这段路",func():g.lifeline.open(g,int(d.person),int(d.life)),0,2)
		if not d.ended:
			ui.small(g.body,"下一次本人自修后暂停",func():
				pin=true
				start_attempts=g.status.classroom.get("attempts",0)
				if g.status.paused:g.send("pause")
				g.toast("自修、离世或洞察结束时暂停。"),0,0)
		ui.small(g.body,"看这次改写的程序  ›",func():
			var q=g.status.classroom
			if q and q.get("visible"):
				g.send("version",{"version":q.last.v if q.has("last") else "V8"}),0,0)
	ui.small(g.body,"查看阿白",func():g.select_person(int(d.person)),0,0)
	g.line("点地图选位置，用「创世」改变环境。这里不会调用外部模型。",ui.DIM,15)
	update(ui,d)

func update(ui,d):
	var g=ui.g
	if not is_instance_valid(play) or not play.is_inside_tree():return
	play.text="继续演化" if g.status.paused else "暂停"
	clock_line.text="第 %d 时    ·    从饥饿开始  +%d 时"%[d.t,d.t-323]
	if not d.get("visible"):
		condition.text="这次生命已结束。" if d.ended else "第 323 时，阿白身边的粮食已经快吃光了。"
		trail.text="世界仍会继续。" if d.ended else "想知道他后来怎么想，可以花神力洞察。"
		return
	condition.text=("这次生命已结束。" if d.ended else "%s    生命 %d    饱食 %d"%[d.act,d.hp,d.food])+"\n"+"洞察持续到第 %d 时"%d.until
	var story=[]
	if not d.prior:story.append("阿白的 V8 主张饿了去探陌生路。他还没有实践过这条办法。")
	else:story.append("饥饿时试着走陌生路，V8 已经实际用过 %d 次。"%d.prior)
	if d.get("withdrawn"):story.append("第 %d 时他放弃了 V8。"%d.withdrawn)
	if d.get("later"):
		var h=d.later
		story.append(("第 %d 时终于吃上饭。"%h.meal if h.get("meal") else "还没吃上饭。")+"后续观察里低饱食 %d 时，累计损失 %d 点生命。"%[h.low,h.hurt])
	if d.get("thinking"):story.append("他正在用自己的经历试走其他办法。")
	if d.has("last"):
		var r=d.last
		story.append("第 %d 时   %s → %s   ·   %s"%[r.t,r.from,r.v,r.status])
		if r.get("why"):story.append(str(r.why).left(66))
	if d.has("adopted"):
		var v=d.adopted
		story.append("%s 已采用，%s"%( [v.v,"又用过 %d 次。"%v.used if v.used else "还没用上。"]))
		if v.get("course"):
			var c=v.course
			story.append("重走第 %d 时的岔路，两天后生命 %d → %d。%s"%[c.at,c.old,c.hp,"选另一条相似的路却没活下来。" if c.other else ""])
			if c.has("span"):story.append("再探 %d 小时后就放手。试走时新办法只需接管 %d 次，原来要 %d 次。"%[c.span,c.now,c.prior])
			if c.get("principle"):
				var k=c.principle
				story.append("换了 %d 种排列，他都认出了同一条路。遮掉路况，他会交还本能。"%k.orders)
				story.append("这只证明他能认出当时的岔路。换个地方还得再试。")
		if not v.get("course") and v.get("summary"):story.append(v.summary.left(96))
	elif not d.ended and d.current!="V8":story.append("现在用的是"+str(d.current)+"。")
	if pin:story.append("已选择在下次自修、洞察结束或离世时暂停。")
	trail.text="\n".join(story)
