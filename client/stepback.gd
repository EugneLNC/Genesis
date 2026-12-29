extends RefCounted

const INK=[Color("ffdb88"),Color("83ebc4"),Color("ffa987"),Color("b6d9fc")]
const NAMES=["V3 原路","V8 改写","弃案","凭本能","照学 V3","照学 V8","自己走"]

static func locate(ui):
	var d=ui.guide.stepback
	for k in d.worlds.size():
		if int(d.worlds[k])==int(ui.g.world):return k
	return -1

static func seek(ui,k,i):
	var d=ui.guide.stepback
	var v=d.steps[k]
	ui.gallery.open({"page":"回身","world":d.worlds[k],"t":int(v.at)+i,"p":v.frames[i].p,"zoom":3.3})

static func story(ui):
	var g=ui.g
	var d=ui.guide.stepback
	var k=locate(ui)
	var s=d.steps[k] if k>=0 else null
	var i=int(g.state.t)-int(s.at) if s else -1
	if i<0 or i>=s.frames.size():
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var home=k<4
	var end=s.frames.size()-1
	var first=2 if home else 7
	var at=0 if home else 4
	g.line("阿枫　·　铜岭山口" if home else "阿栗　·　赤土泉谷",ui.GOLD,20)
	var row=g.row(g.body,4)
	for n in (4 if home else 3):
		var j=n+at
		ui.small(row,NAMES[j],func():seek(ui,j,i),84 if home else 105,2 if k==j else 0)
	g.line("第 %d 时　%s　·　%s"%[int(s.at)+i,"亲历" if k==0 else "试走",s.frames[i].act],ui.MINT,16)
	row=g.row(g.body,4)
	ui.small(row,"‹ 前一步",func():seek(ui,k,i-1),83).disabled=i==0
	ui.small(row,"看分岔" if i<first else ("看结果" if i<end else "再走一遍"),func():seek(ui,k,first if i<first else (end if i<end else 0)),109,1)
	ui.small(row,"下一步 ›",func():seek(ui,k,i+1),84).disabled=i==end
	var pair=[0,1] if home else [4,5]
	if k not in pair:pair=[k,1 if home else 5]
	for j in pair:
		var q=d.steps[j].frames[i]
		var c=INK[j-at]
		g.line("%s   生命 %d    %s"%[NAMES[j],q.hp,q.act],c,16)
		ui.bar_chart(q.hp,100,c.to_html(false))
	if home:
		if k==2:
			g.note("第一份改法把粮仓当线索。受伤又没带粮，只要知道去哪取粮，就不再催自己探路。试到最后只剩 84 点生命，比原来还少一点。")
		elif k==3:
			g.note("若索性丢掉整套旧策略，他会先去运粮。十二小时过后只剩 69 点生命。旧办法仍有值得保留的部分。")
		elif i<first:
			g.note("阿枫刚和阿灯起了冲突，手上有吃的。过去他一受伤就想找条路躲开。先看他吃完东西往哪走。")
		elif i<4:
			g.note("第 393 时，原来的阿枫往北探路。若刚吃过饭就先放下这条规矩，他会往西走，帮忙给田里覆土。")
			ui.small(g.body,"跳到受伤那一刻",func():seek(ui,k,4),0,0)
		else:
			g.note("第 395 时，原路上的阿枫掉了 13 点生命。改过后他仍去找阿灯，却错开了这次伤害。")
		g.note("事后他发现，能吃上饭也会受伤。只改一次选择，重走七遍，他试出了一个例外。")
		ui.small(g.body,"他怎样改写了自己的学法",func():rules(ui,k),0,0)
		ui.small(g.body,"换个人试试　›　阿栗",func():seek(ui,4,0),0,1)
	else:
		g.note("换一片土地。阿栗也刚受了伤，正在重做石斧。三次都从第 657 时出发，只给她不同的程序，阿枫的记忆和地图都没带过来。")
		if i>=first:g.note("吃完东西后，旧策略让她探路，新策略让她自己选。阿栗去找吃的了。")
		if i==end:
			g.line("四十八小时内累计掉血",ui.GOLD,16)
			g.note("照学旧法 42 点，改过后 28 点。凭自己的经验只掉 14 点。这一回，阿栗有理由不学。")
		ui.small(g.body,"回到铜岭看阿枫",func():seek(ui,0,0))
	ui.small(g.body,"返回亲历河谷",ui.gallery.back)
	g.queue_redraw()

static func rules(ui,k):
	var d=ui.guide.stepback
	var g=ui.g
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到脚下",func():ui.show("回身"))
	g.line("吃饱了，也得看伤口",ui.GOLD,20)
	g.note("第 403 时，他原本判断应该保留这套策略。可整整十二小时里，他吃上了饭，也受过伤。旧学法只教他在挨打又没吃上饭时怎么办。")
	g.line("如果那一次不急着探路",ui.MINT,17)
	for q in d.checks:
		g.line("第 %d 时   改去%s   最后生命 %d"%[int(q[0]),q[2],q[3]],ui.MINT if q[4] else ui.DIM,15)
	g.note("七个副本各自只取消一步。前两次有效。他再试了三种条件，放弃粮仓线索，保留了刚吃过饭这一条。")
	ui.small(g.body,"看被放弃的第一份草稿",func():seek(ui,2,12),0,0)
	g.line("下次怎样从经历里学习",ui.GOLD,17)
	g.note("第 %d 时，阿枫写进新学法。以后再遇到吃到了东西却受了伤的经历，可以试着让出饭后那一步。%d 种经历有了新改法，另外 %d 种照旧。"%( [d.at,d.shift,256-int(d.shift)] ))
	g.note("具体走法仍看当下。要刚受过伤、刚吃过东西、手里没粮、水分够，也没有约战或交易，他才会先自己拿主意。")
	for item in [["V3 的学法",d.prior],["阿枫重写的学法",d.revised],["改过的行动",d.child],["原来的行动",d.old]]:
		g.line(item[0],ui.MINT,16)
		g.entry(item[1],101,func(_s):pass).editable=false
	g.note("V3 来自一次真实模型调用。新规则从第 391 时接续这段存档。此后阿枫在本地重写，没有额外调用模型。另一次让世界照跑，第 %d 时开始思考，到第 %d 时仍采纳了同一条改法。"%[int(d.delayed[0]),int(d.delayed[1])])
	ui.small(g.body,"‹ 返回原先的时刻",func():ui.show("回身"))
	ui.small(g.body,"重看结局",func():seek(ui,k,12))

static func mark(ui):
	var k=locate(ui)
	if k<0:return
	var g=ui.g
	var v=ui.guide.stepback.steps
	var i=int(g.state.t)-int(v[k].at)
	if i<0 or i>=v[k].frames.size():return
	var base=0 if k<4 else 4
	var alt=base if k==base+1 else base+1
	for j in [alt,k]:
		var c=INK[j-base]
		var p=v[j].frames
		for n in range(1,i+1):
			var a=g.screen(int(p[n-1].p))
			var b=g.screen(int(p[n].p))
			if a!=b:g.draw_line(a,b,Color(c,0.94 if k==j else 0.58),3 if k==j else 2)
		var pos=g.screen(int(p[i].p))
		g.draw_arc(pos,g.zoom*4+5 if k==j else g.zoom*5+7,0,TAU,28,c,2)
		if k==j:ui.trial.pin(pos+Vector2(0,-47),v[j].name+" · "+p[i].act,c)
		elif pos.distance_to(g.screen(int(v[k].frames[i].p)))>30:
			ui.trial.pin(pos+Vector2(0,36),NAMES[j],c)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("阿枫少走的一步"))
	for move in [["看分岔",0,393],["V8 改写",1,393],["跳到受伤",1,395],["下一步 ›",1,396],["看结果",1,403]]:
		test.press(move[0])
		await test.until(func():return g.page=="回身" and locate(ui)==move[1] and g.state.t==move[2],"turn "+move[0])
		if move[0]=="跳到受伤":await g.capture("afeng-injury")
	await g.capture("afeng-end")
	test.press("他怎样改写")
	await test.delay()
	await g.capture("afeng-revision")
	for move in [["看被放弃",2,403],["凭本能",3,403],["换个人",4,657],["看分岔",4,664],["照学 V8",5,664],["自己走",6,664],["看结果",6,705],["回到铜岭",0,391]]:
		test.press(move[0])
		await test.until(func():return g.page=="回身" and locate(ui)==move[1] and g.state.t==move[2],"turn "+move[0])
