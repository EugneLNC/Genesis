extends RefCounted

const INK=[Color("ffdb88"),Color("83ebc4"),Color("a9cdfc")]
const TITLES=["阿安","阿夏","阿鹿","阿灯","阿禾"]

static func locate(ui):
	var rows=ui.guide.journeyman.rows
	for i in rows.size():
		for k in rows[i].runs.size():
			if int(rows[i].runs[k].world)==int(ui.g.world):return Vector2i(i,k)
	return Vector2i(-1,-1)

static func seek(ui,col,k,i):
	var r=ui.guide.journeyman.rows[col].runs[k]
	ui.gallery.open({"page":"远足","world":r.world,"t":int(r.at)+i,"p":r.frames[i].p,"zoom":3.5})

static func story(ui):
	var g=ui.g
	var d=ui.guide.journeyman
	var z=locate(ui)
	if z.x<0:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var s=d.rows[z.x]
	var v=s.runs[z.y]
	var i=int(g.state.t)-int(v.at)
	if i<0 or i>=v.frames.size():
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var end=int(s.span)
	var strip=g.row(g.body,3)
	for n in TITLES.size():ui.small(strip,TITLES[n],func():seek(ui,n,0,0),65,2 if n==z.x else 0)
	g.line(["阿安怎样换了条路","同一条路　·　阿夏","同一条路　·　阿鹿","阿灯学会了躲开","阿禾没能熬过冬天"][z.x],ui.GOLD,20)
	g.line("第 %d 时　%s　·　%s"%[int(g.state.t),v.title,v.frames[i].act],ui.LIGHT,16)
	if s.runs.size()>1:
		var row=g.row(g.body,4)
		for n in s.runs.size():ui.small(row,s.runs[n].title,func():seek(ui,z.x,n,i),108,2 if n==z.y else 0)
	var controls=g.row(g.body,3)
	ui.small(controls,"‹ 前一步",func():seek(ui,z.x,z.y,i-1),90,0).disabled=i==0
	var pos=s.keys.find_custom(func(t):return t>i)
	var target=int(s.keys[pos]) if pos>=0 else 0
	var label="再走一遍" if not target else ("看结局" if target==end else "到 %d 时"%[int(v.at)+target])
	ui.small(controls,label,func():seek(ui,z.x,z.y,target),128,1)
	ui.small(controls,"下一步 ›",func():seek(ui,z.x,z.y,i+1),90,0).disabled=i==end
	ui.small(g.body,"回到开头",func():seek(ui,z.x,z.y,0),0,0).disabled=i==0
	var pair=[0,1] if s.runs.size()>1 else [0]
	if z.y==2:pair=[2,1]
	for k in pair:
		var r=s.runs[k]
		var x=r.frames[i]
		var action="已于 %d 时离世"%[r.at+r.death] if x.dead else x.act
		g.line("%s   生命 %d   饱食 %d   %s"%[r.title,x.hp,x.food,action],INK[k],15)
		ui.bar_chart(x.hp,100,INK[k].to_html(false))
	narrate(ui,z,i)
	ui.small(g.body,["三份草稿与学法","看六十个世界的结果","看六十个世界的结果","阿灯自己改了哪一条","她试了哪些办法"][z.x],func():evidence(ui,z),0,0)
	if z.x<4:ui.small(g.body,"接着看　›　"+TITLES[z.x+1],func():seek(ui,z.x+1,0,0),0,1)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back)
	g.queue_redraw()

static func narrate(ui,z,i):
	var g=ui.g
	match z.x:
		0:
			if i==0:g.note("阿安手里没粮，饱食只剩一点。一连十二小时，他没吃上一口。这是当时的路和后来重走的路。")
			elif i<8:g.note("看第 658 时，两边都在探路。原路往北，改写后先向南。新办法专门挑没走过、走起来又省力的地方。")
			else:g.note("第 665 时，阿冬给了阿安一份干粮。阿冬的行囊空了，阿安的饱食回到 43。点「晚开口」，看看这一次不求助会怎样。" if z.y!=2 else "只略去第 665 时那一次求助。两人走了一段，下一小时再次相遇，阿冬还是给了他一份干粮。")
			g.line("原路有当时的记录。改写路线是事后重演。",ui.DIM,15)
		1,2:
			if i<2:
				g.note("从饱食见底前出发。只传行动程序，没告诉他们阿安去了哪里。各人照常挑选，觉得不对也能放弃。")
			elif i<12:
				g.note("第一步就分开了。阿夏原本要往南，学了新办法往西走。" if z.x==1 else "阿鹿原先向南。新的办法让阿鹿朝东走。")
			elif z.x==1:
				g.note("第 66 时，两种外来的办法都被阿夏放下了。可她已经走到了两个不同的地方。")
				if i>=19:g.note("改道后，第 73 时阿夏吃上了东西。照学旧法的阿夏到第 95 时饿死。")
			else:
				g.note("第 69 时阿鹿放下了学来的办法。旧路线刚好能吃上东西，新路线却还在找。")
				if i>=40:g.note("第 97 时，改道的阿鹿饿死了。她原来那条路，以及她凭本能走的路，都能让她活下来。")
			g.line("平行试验　·　饱食低于 18 的空手居民",ui.DIM,15)
		3:
			if i<12:g.note("把阿枫改过的 V8 交给阿灯。第三条路让他凭自己判断。这里安排了授课条件，没有安排他接下来做什么。")
			elif i<17:g.note("阿灯照着试了 4 次，吃上了饭，也受了 46 点伤。他重新想该怎么避敌，亲自试了三种退路。")
			elif i<28:g.note("第 577 时。照学的话，他会向北探路。自己修改后，他转向东边，躲开了冲突。")
			elif i<60:g.note("照学的阿灯从第 588 时起，有 18 个小时生命不足 40。改过以后，最低还有 45。")
			else:g.note("最后两人都还剩 54 点生命，改过的阿灯吃得更饱。自己走的阿灯没能撑过第 581 时。")
			g.line("对照授课　·　山脊上三种学法",ui.DIM,15)
		4:
			if i<3:g.note("阿禾和阿枫还没说上话。她的上一次捕鱼已是百余小时前。冬天来了，鱼湾结了冰。")
			elif i<15:g.note("第 513 时，两人相遇。她相信阿枫，接过他躲避袭击、寻找补给的办法。")
			elif i<39:g.note("连问十二次，学来的办法都让她自己拿主意。八次问的时候她已经饿了。她试走了三条路，还是没能吃上饭。")
			elif i<51:g.note("后来亲自用上了八次，她还是空着肚子。又试了三条路，依旧没有一个能让她在这段遭遇里好过一点。")
			else:g.note("第 561 时，她饿死了。提前二十四小时开始反思仍不够。保留这次失败，是为了弄清她还缺哪样本领。")
			g.line("自然相遇　·　两轮试走都被否决",ui.DIM,15)

static func evidence(ui,z):
	var g=ui.g
	var d=ui.guide.journeyman
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到脚下",func():ui.show("远足"))
	if z.x==4:
		g.line("学来的办法没能救她",ui.GOLD,20)
		for r in d.he.attempts:
			g.line("第 %d 时　·　%s"%[r.t,r.v],ui.MINT,16)
			g.note(r.info)
			for a in r.trials:
				g.note(a[0])
				g.line("结束生命 %d　挨饿 %d 小时"%[a[1],a[2]],ui.DIM,15)
			g.note(r.why)
		g.note("接续自第 510 时的旧世界。没有人为安排相遇。另一个分支关闭了自动改写，阿禾走过的路线与结局完全相同。")
		return
	if z.x==1 or z.x==2:
		g.line("新办法能帮到别人吗？",ui.GOLD,20)
		g.note("把同一份程序带去六十个新世界。河岸、山脊、河口、草原各十五个。每个世界在稍饿和很饿时各取一个起点，分别往后走四十八小时。")
		g.line("同一起点三条路　·　共 120 组",ui.MINT,16)
		g.line("　　　　　　危险小时　　死亡次数",ui.DIM,15)
		for i in 3:
			var a=d.all.total[i]
			g.line("%s　　%d　　　　　%d"%[["凭自己　","照学 V14","照学 V17"][i],a[1],a[7]],INK[i],16)
		g.note("危险指活着却有生命不足 40、饱食或水分低于 22 的时刻。死后的时间没有计入，所以要连同死亡一起看。")
		g.note("相比 V14，换成 V17 后 24 组危险时间变短，14 组变长，82 组相同。总危险时间少了 157 小时，却多一次死亡。")
		g.note("两位居民特意选自生死结果反转的试验。每对都从同一时刻出发，手中没有余粮。前后两次可能是同一个人。")
		ui.small(g.body,"看相反的那一例",func():seek(ui,2 if z.x==1 else 1,0,0))
		return
	var q=d.an if z.x==0 else d.lamp
	var texts=[]
	if z.x==0:
		g.line("阿安到底改了什么",ui.GOLD,20)
		g.note("V14 由 DeepSeek 写出。第 669 时，阿安已经饿了十二小时，生命从 100 跌到 52。他按自己学来的办法改写，第一稿没能通过。")
		for i in q.fragments.size():
			var item=q.fragments[i]
			g.line("第 %d 份　生命 %d　挨饿 %d 时"%[i+1,item[1],item[2]],ui.MINT if i==1 else ui.LIGHT,16)
			g.note(item[0])
		g.note("第二份通过了复试。第 %d 时，阿安写下 V17。下次挨饿又没吃到饭时，他可以试着写出这条新路。256 种经历中，64 种有了新应对。"%q.when)
		g.note("在副本里，他正好遇见阿冬。另一次从第 720 时继续 %d 小时，他没再实际用上 V17。这里不能据此断定他后来活得更久。"%q.after)
		texts=[["旧学法",q.learn],["新学法",q.writer],["旧行动",q.old],["新行动",q.now]]
	else:
		g.line("动作能学，判断还得靠自己",ui.GOLD,19)
		g.note("给阿灯的只有一份行动程序。阿枫怎样学习、以前在哪儿受过伤，都没有传过来。阿灯用自己的十二小时重走，试了三种避战方式。")
		for i in q.tried.size():
			var item=q.tried[i]
			g.line("第 %d 种　结束生命 %d"%[i+1,item[1]],ui.MINT if i==int(q.picked) else ui.LIGHT,16)
			g.note(item[0])
		g.note("第 574 时他选定第三种。后来再挨打，可以按自己的经历重写动作。另一半没受伤的情况仍保留原样。")
		g.note("对照只设定了一次外地授课。战斗、撤退、伤势和之后的自修都由游戏结算。阿禾那一段记录了真正发生的师徒相遇。")
		texts=[["从阿枫处带来的行动",q.old],["阿灯写下的学法",q.writer],["亲自改过的行动",q.now]]
	for item in texts:
		g.line(item[0],ui.MINT,16)
		g.entry(item[1],96,func(_s):pass).editable=false
	ui.small(g.body,"‹ 返回这一刻",func():ui.show("远足"))

static func mark(ui):
	var z=locate(ui)
	if z.x<0:return
	var g=ui.g
	var s=ui.guide.journeyman.rows[z.x]
	var i=int(g.state.t)-int(s.runs[0].at)
	if i<0 or i>int(s.span):return
	var order=[0] if z.x==4 else [0 if z.y==1 else 1,z.y]
	for k in order:
		var tint=INK[k]
		var track=s.runs[k]
		var pts=track.frames
		var now=pts[i]
		for t in range(1,i+1):
			var a=g.screen(int(pts[t-1].p))
			var b=g.screen(int(pts[t].p))
			if not pts[t-1].dead and a!=b:
				g.draw_line(a,b,Color(tint,0.93 if k==z.y else 0.55),3 if k==z.y else 2)
		var pos=g.screen(int(now.p))
		g.draw_arc(pos,g.zoom*4+6 if k==z.y else g.zoom*5+8,0,TAU,24,tint,2)
		if k==z.y:
			var together=z.x==0 and i in [7,8,9]
			var under=together and g.screen(int(now.donor.p)).y<=pos.y
			ui.trial.pin(pos+Vector2(0,58 if under else -54),track.name+" · "+now.act,tint)
			if together:
				var other=g.screen(int(now.donor.p))
				if now.gift:g.draw_line(other,pos,ui.MINT,3)
				g.draw_arc(other,17,0,TAU,22,INK[2],2)
				ui.trial.pin(other+Vector2(0,-46 if under else 53),"阿冬 · 余粮 %d"%now.donor.bag,INK[2])
		elif pos.distance_to(g.screen(int(s.runs[z.y].frames[i].p)))>34:
			ui.trial.pin(pos+Vector2(0,37),track.title,tint)

static func walk(test,moves):
	var g=test.g
	for r in moves:
		test.press(r[0])
		await test.until(func():return g.page=="远足" and locate(g.rivers)==Vector2i(r[1],r[2]) and g.state.t==r[3],"journey "+r[0])
		if r.size()>4:await g.capture(r[4])

static func check(test):
	var g=test.g
	await test.browse(test.chapter("阿安的两条路"))
	await walk(test,[["到 658",0,0,658],["V17",0,1,658],["到 665",0,1,665,"an-gift"],["晚开口",0,2,665],["下一步",0,2,666],["看结局",0,2,669]])
	test.press("三份草稿")
	await test.delay()
	test.press("‹ 回到脚下")
	await test.delay()
	await walk(test,[["阿夏",1,0,54],["到 56",1,0,56],["照学 V17",1,1,56],["到 66",1,1,66],["到 73",1,1,73],["自己走",1,2,73],["照学 V17",1,1,73],["到 95",1,1,95,"xia-road"]])
	test.press("看六十")
	await test.delay()
	await g.capture("an-compare")
	await walk(test,[["看相反",2,0,57],["到 59",2,0,59],["到 69",2,0,69],["照学 V17",2,1,69],["到 97",2,1,97,"lu-road"],["看结局",2,1,105],["自己走",2,2,105]])
	await test.browse(test.chapter("阿灯和阿禾"))
	await walk(test,[["到 572",3,0,572],["到 574",3,0,574],["改写",3,1,574],["到 577",3,1,577,"lamp-turn"],["到 581",3,1,581],["自己走",3,2,581],["改写",3,1,581],["到 589",3,1,589],["到 605",3,1,605,"lamp-saved"],["看结局",3,1,620]])
	test.press("阿灯自己")
	await test.delay()
	test.press("‹ 回到脚下")
	await test.delay()
	await walk(test,[["阿禾",4,0,510],["到 513",4,0,513],["到 525",4,0,525],["到 527",4,0,527],["到 549",4,0,549],["到 551",4,0,551],["看结局",4,0,561,"he-tried"]])
	test.press("她试了")
	await test.delay()
	test.press("‹ 回到脚下")
	await test.delay()
