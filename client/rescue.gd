extends RefCounted

# Every coloured trail ends at the hour the player is looking at.
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ff9f87")
const INK=Color("142938")
const KEYS=["old","local","model"]
const TONES={"old":CORAL,"local":GOLD,"model":MINT}

static func current(ui):
	var d=ui.guide.get("rescue")
	if d:
		for k in KEYS:
			if d.runs[k].world==ui.g.world:return k
	return ""

static func link(ui):
	if current(ui)!="":ui.small(ui.g.body,"‹  回到阿棠的三条路",func():ui.show("扑空之后"),0,0)

static func focus(ui,t):
	if t>458:return 2.5
	return clampf((ui.g.get_viewport_rect().size.y-311.0)/(26.0*16.0),.8,2.4)

static func move(ui,k,t):
	var run=ui.guide.rescue.runs[k]
	var p=run.frames[str(t)].p if t>458 else 118+124*256
	ui.gallery.open({"page":"扑空之后","world":run.world,"p":p,"zoom":focus(ui,t),"t":t})

static func personal(ui,d):
	var g=ui.g
	if d.get("glean"):
		var h=d.glean
		g.line("荒地里的收获    ·    %d 份口粮"%h.portions,GOLD,17)
		g.line("循着记忆再次找到 %d 次，扑空 %d 次。"%[h.returns,h.misses],LIGHT,15)
		for e in h.sites.slice(-2):
			ui.step_button(e.t,e.p,e.land+"  ·  曾拾穗")
	if not d.get("refuge"):return
	var s=d.refuge
	g.line("空仓之后    ·    %d 次扑空，%d 次找到了补给"%[s.count,s.meals],GOLD,17)
	for a in s.attempts.slice(-2):
		g.line("第 %d 时    %d 小时前听说有 %d 份粮，到场时已经空了。"%[a.t,a.t-a.seen,a.known] if a.source else "第 %d 时    上次亲眼看到 %d 份粮。%d 小时后再去，仓里已经空了。"%[a.t,a.known,a.t-a.seen],LIGHT,16)
		for c in a.choices:
			var note="向"+ui.actor_name(c.id)+"求助" if c.get("id") else c.how
			if c.get("v"):note+="   ·   #"+str(int(c.v))
			if c.get("closed"):note+="   ·   "+c.closed
			g.line("%d 时   %s"%[c.t,note],MINT if c.get("v") else DIM,15)
		if a.has("end"):
			g.line("%d 时    %s    ·    饱腹 %d"%[a.end,a.outcome,a.left],MINT if a.outcome=="得到食物" else CORAL,16)
		else:g.line("还在寻找补给。",DIM,15)
		ui.step_button(a.t,a.p,"当时的粮仓")
	if s.v:ui.small(g.body,"对照退路程序  #%d  ›"%s.v,func():ui.show("学法",ui.actor,"个人",s.v),0,0)

static func page(ui):
	var g=ui.g
	var d=ui.guide.rescue
	var k=current(ui)
	var t=int(g.state.t)
	if k=="" or not d.runs[k].frames.has(str(t)):
		g.button(g.body,"从空仓前开始",func():move(ui,"model",427))
		return
	var run=d.runs[k]
	g.line("阿棠    ·    第 %d 时    ·    %s"%[t,run.title],GOLD,20)
	var bar=g.row(g.body,5)
	for option in KEYS:
		ui.small(bar,d.runs[option].title,func():move(ui,option,t),100,2 if k==option else 0)
	var clock=g.row(g.body,4)
	var prev=ui.small(clock,"‹  1 时",func():move(ui,k,t-1),74,0)
	prev.disabled=t<=426 or t>458
	var next=ui.small(clock,"1 时  ›",func():move(ui,k,t+1),74,0)
	next.disabled=t>=458
	ui.small(clock,"回到扑空时",func():move(ui,k,427),133,0)
	for i in range(2):
		var row=g.row(g.body,4)
		for j in range(4):
			var step=[429,430,435,438,440,458,474,762][i*4+j]
			ui.small(row,"%d 时"%step,func():move(ui,k,step),74,2 if t==step else 0)
	g.line("她扑空了。四十九小时前，邻村的仓里还有一份粮。" if t>=427 else "阿棠正往邻村走。她记得那儿还有一份粮。",LIGHT,17)
	if t>=429:
		g.line("两条应急路线中，阿草都在第 429 时拒绝了她。",DIM,15)
	if t==430:
		g.line("AI 的回答这时才到。发出请求时她刚去求助，尚不知道结果。模型把求助写成已经落空，这是推测。",GOLD,16)
	elif t>=431:
		g.line("旧习让她向北探索。求助无果后，应急办法让她折回本村粮仓，AI 建议直接回营。",LIGHT,16)
	if t>=438:
		g.line("回营途中，第 438 时觅食成功。" if t<440 else "回营途中第 438 时找到食物，回仓途中第 440 时也找到了。",MINT,16)
	for b in KEYS:
		var x=d.runs[b].frames[str(t)]
		var state="第 458 时死于饥饿" if x.dead else "%s    饱腹 %d    体力 %d"%[x.act,x.food,x.hp]
		g.line("%s  %s    %s"%["◆" if k==b else "·",d.runs[b].title,state],TONES[b],16)
	if t<=458:g.line("彩线为三条路线，地图显示所选分支。切换分支保持同一时刻。",DIM,14)
	if t>=458:g.line("这是同一人的一次险情。两条应急路线都留住了她的性命，尚不能据此判断哪一种更长寿。",DIM,15)
	if k=="model" and t>=430 and t<=474:
		g.button(g.body,"看第 %d 版改写  ·  回仓还是回营"%d.v,func():ui.show("学法",d.id,"个人",d.v),0,2)
	if t>=427 and t<=474:
		if k!="old":ui.small(g.body,"查看阿棠的亲历记录  ›",func():ui.show("学法",d.id,"个人"),0,0)
		g.line("第 427～474 时的观察副本已用神力洞察，原试验未开启洞察。",DIM,14)
	if t>474:g.button(g.body,"回到新办法生效时",func():move(ui,"model",430))
	g.line("第 427 时发出一次请求，%.2f 秒后回复。估计 ¥%.6f，回看不计费。"%[d.elapsed/1000.0,d.price],DIM,14)
	g.button(g.body,"‹  返回观察指南",ui.gallery.back)

static func draw(ui):
	var k=current(ui)
	if k=="":return
	var g=ui.g
	var t=int(g.state.t)
	var runs=ui.guide.rescue.runs
	if not runs[k].frames.has(str(t)):return
	var frame=runs[k].frames[str(t)]
	var at=g.screen(int(frame.p))
	var radius=clampf(9*g.zoom,11,36)
	if t<=458:
		var order=KEYS.duplicate()
		order.erase(k)
		order.append(k)
		for b in order:
			var path=runs[b].track
			var last=g.screen(int(path[0]))
			for i in range(1,t-425):
				var v=g.screen(int(path[i]))
				if last!=v:
					g.draw_line(last,v,INK,7 if k==b else 5)
					g.draw_line(last,v,TONES[b],4 if k==b else 3)
				last=v
			if b!=k:
				g.draw_circle(last,7,INK)
				g.draw_circle(last,5,TONES[b])
	g.draw_arc(at,radius,0,TAU,32,INK,7)
	g.draw_arc(at,radius,0,TAU,32,TONES[k],3)
	ui.trial.pin(at-Vector2(0,radius+20),"阿棠 · "+runs[k].title,TONES[k])
