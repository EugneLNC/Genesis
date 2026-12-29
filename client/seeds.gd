extends RefCounted
# Clickable field notebook. All clock changes use the game's own archived
# frames. A replay row never issues orders, installs rules or spends power.

const HEADINGS=["一袋粮，四次空跑","原来还能改送","从鸡舍到东田","有人先到了","这次，他自己用上了","一次空跑够不够"]
const COLORS={"actual":Color("95edc7"),"old":Color("ffb395"),"back":Color("ffc976"),"again":Color("9fd3ff"),"ahead":Color("9fd3ff"),"learned":Color("95edc7"),"previous":Color("ffc976"),"pupil":Color("93e2ce")}
const INK=Color("162e42")

# Two rows show the same hours. The amber row is the first run and mint
# the second. Clicking a column only selects a line of the frozen notebook.
class MealHistory extends Control:
	signal picked(index)
	var rows=[]
	var cursor=0
	func _init():
		name="MealHistory"
		custom_minimum_size=Vector2(100,70)
		size_flags_horizontal=Control.SIZE_EXPAND_FILL
		mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
		mouse_filter=Control.MOUSE_FILTER_PASS
	func at_x(x):
		return clampi(floori((x-3)*rows.size()/maxf(1.0,size.x-6)),0,maxi(0,rows.size()-1))
	func _gui_input(event):
		if not rows:return
		if event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT:
			picked.emit(at_x(event.position.x))
			accept_event()
	func load_rows(data,i):
		rows=data
		cursor=i
		queue_redraw()
	func _draw():
		if not rows:return
		var step=maxf(1.0,size.x-6)/rows.size()
		draw_rect(Rect2(Vector2.ZERO,size),Color("0d2030"))
		for lane in [0,1]:
			var foot=32+lane*33
			var tone=Color("ffc976") if lane==0 else Color("95edc7")
			draw_rect(Rect2(3,foot-6,size.x-6,6),Color("542f35"))
			for i in rows.size():
				var point=rows[i].prior if lane==0 else rows[i].revised
				var left=3+floori(step*i)
				var w=maxi(1,floori(step*(i+1))-floori(step*i)-1)
				var height=clampi(roundi(point.food*.28),2,28)
				var tint=tone if point.food>0 else Color("f08074")
				draw_rect(Rect2(left,foot-height,w,height),tint)
				if point.hp<=0:
					draw_line(Vector2(left,foot-12),Vector2(left+w,foot-3),Color("ffc4b9"),2)
					draw_line(Vector2(left,foot-3),Vector2(left+w,foot-12),Color("ffc4b9"),2)
		draw_rect(Rect2(2+floori(step*cursor),1,ceilf(step)+1,68),Color("fff3dc"),false,1)

static func locate(ui):
	var d=ui.guide.get("seeds")
	if not d:return []
	var t=int(ui.g.state.t)
	for k in d.worlds:
		if d.worlds[k]!=ui.g.world or not d.views[k].has(str(t)):continue
		for i in d.stages.size():
			var stage=d.stages[i]
			if k in stage["keys"] and stage.times.any(func(h):return int(h)==t):return [d,i,k,t]
	return []

static func jump(ui,i,k,t):
	var d=ui.guide.seeds
	ui.gallery.open({"page":"种粮","t":int(t),"world":d.worlds[k],"p":d.stages[i].center,"zoom":4.75})

static func link(ui):
	if locate(ui):ui.small(ui.g.body,"‹  回到一份粮",func():ui.show("种粮"),0,0)

static func explain(t,k):
	if t<866:return "阿禾站在芦苇的粮仓旁。鸡舍缺料，田里缺种。接下来八小时，看看他到底走出仓门几次。"
	if t<=874:
		if k=="old":return "领了一份粮，转身就被当成余粮交了回去。第 866 至 873 时共发生四次，仓里没有多出一份粮。"
		if t<871:return "阿禾先去收割，带回三份收成。再领种子时，他会记住欠种的那块田，赶路时也能留着这一份。"
		if t<874:return "第 871 时，阿禾领走一份种粮。路上虽然绕了几步，原定的田还在心里。"
		return "这份种粮已经下地。仓里进过的三份是收成，播下的这一份是种子。"
	if t<974:return "这回是鸡舍缺料。等阿禾走到圈边，饲料已经够了。"
	if t<976:return "附近还有田缺种。阿禾没想到改送，转身就往粮仓走。"
	if t<1213:return "退了粮，阿禾想出一条新办法。下一次如果还看得见缺种的田，就把这份粮带到田里试试。"
	if t<1351:return "几次拿粮到场才发现已补足。阿禾开始想，离仓远、鸡舍缺料时，能不能先忙别的，再看一眼？"
	if t<1352:return "他先去采木，等了一小时。忙完回头，鸡舍仍然缺料。"
	if t<1359:return "自己也不太饱，还要多跑一趟。阿禾改了等候的条件，决定这次马上去领。"
	if t<1380:
		if k=="back":return "这个分支只让阿禾在第 1360 时按原先的习惯退料。那份粮回了仓，东田到第 1363 时仍然没播。"
		if k=="again":return "带回第 1384 时的新判断，重走这一趟。没人正往东田逼近，阿禾照样改送，没有白白错过这次播种。"
		if t==1359:return "本来给鸡舍的粮还在身上。鸡舍已满，东田还空。阿禾会用上第 976 时学到的办法吗？"
		if t<1363:return "他走向东田。切换「先退料」，可以看到同一时刻如果没用这个办法，阿禾会到哪里。"
		return "第 1363 时，原本给鸡舍的粮在东田播下了。退料的分支里，这块田仍然空着。"
	if k=="ahead":return "把第 1384 时才学到的新判断拿回来重试。阿禾注意到旁人正走近西田，提前两小时把粮退回。到仓时，他亲眼看见西田已经播好。这里用的仍是当时的地图和见闻。"
	if t<1381:return "鸡舍又满了。上回能改送，这回呢？看西田边那个人，刚刚又靠近了一步。"
	if t<1384:return "阿禾改送的同一个小时，西田已经播好了。他不得不再绕回粮仓。"
	return "同是手边有空田，上次成功，这次却折返。阿禾对照两趟经历，第一次把别人的脚步也写进判断。"

static func story(ui):
	var g=ui.g
	var c=locate(ui)
	if not c:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var d=c[0]
	var i=c[1]
	var k=c[2]
	var t=c[3]
	var stage=d.stages[i]
	var a=d.views[k][str(t)]
	g.line(HEADINGS[i],ui.GOLD,22)
	var pupil="芦苇 · 阿禾 #33"
	if stage.get("learner"):
		pupil="%s #%d"%[d.learner.name,d.learner.id]
	elif stage.has("initial"):
		pupil="%s · %s #%d"%[d.continuation.tribe,d.continuation.name,d.continuation.id]
	g.line("%s    第 %d 时    负粮 %d 份"%[pupil,t,a.bag],COLORS[k],16)
	var r
	for j in d.stages.size():
		if j%2==0:r=g.row(g.body,5)
		var s=d.stages[j]
		ui.small(r,str(j+1)+"  "+s.name,func():jump(ui,j,s.get("initial","actual"),s.start),158,2 if i==j else 0)
	if stage["keys"].size()>1:
		r=g.row(g.body,4)
		for opt in stage["keys"]:ui.small(r,d.names[opt],func():jump(ui,i,opt,t),106,2 if opt==k else 0)
	for n in stage.times.size():
		if n%4==0:r=g.row(g.body,3)
		var h=int(stage.times[n])
		ui.small(r,"%d 时"%h,func():jump(ui,i,k,h),78,2 if h==t else 0)
	if stage.get("learner"):
		learner(ui,d,i,t,a)
		return
	if stage.has("initial"):
		practice(ui,d,k,i,t)
		return
	g.note(explain(t,k))
	for opt in stage["keys"]:
		var x=d.views[opt][str(t)]
		var mark=x.get("outcome",x.act)
		var status="仓存 %d"%x.grain
		if i==2:status="东田已播" if x.get("east",false) else "东田空着"
		if i==3:status="西田已播" if x.get("west",false) else "西田空着"
		g.line("%s    %s    %s"%[d.names[opt],mark,status],COLORS[opt],16)
	if a.get("change") and k=="actual":
		var q=a.change
		g.line("第 %d 版    %s → %s"%[q.v,q.from,q.to],ui.GOLD,16)
		if q.get("evidence"):
			var e=q.evidence
			g.note("第 %d 时%s。第 %d 时%s。这里只看得见脚步，猜不到对方的打算。"%[e.priorAt,e.before,q.cause,e.after])
		g.entry(q.code,82,func(_v):pass).editable=false
	if k=="actual" and t>=874:
		ui.small(g.body,"翻看阿禾的调粮记录  ›",func():ui.show("学法",33,"个人"),0,2)
	r=g.row(g.body,5)
	ui.small(r,"阿禾",func():ui.visit(a.p),96,0)
	ui.small(r,"粮仓",func():ui.visit(d.town),96,0)
	ui.small(r,"鸡舍",func():ui.visit(d.coop),96,0)
	if i==0:g.note("同一场旧存档，从第 865 时分支。第一段对比两版规则，后面追踪居民自己的改变。")
	else:g.note("铜岭山口 947 · 本地推演。先退料只撤去这一次改送。新法重试只借用后来的判断，重试过的两趟不算新经历。")
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func marker(ui,p,title,tone,offset):
	var point=ui.g.screen(int(p))
	ui.g.draw_circle(point,ui.g.zoom*4.5,INK,false,4.)
	ui.g.draw_circle(point,ui.g.zoom*4.5,tone,false,2.)
	ui.g.draw_line(point+offset.normalized()*22,point+offset,INK,2.)
	ui.trial.pin(point+offset,title,tone)

static func mark(ui):
	var c=locate(ui)
	if not c:return
	var g=ui.g
	var d=c[0]
	var i=c[1]
	var k=c[2]
	var t=c[3]
	for opt in d.stages[i]["keys"]:
		var rows=d.views[opt]
		var path=PackedVector2Array()
		var last=-1
		for hour in d.stages[i].times:
			var h=int(hour)
			if h>t:break
			if h>last+1:
				if path.size()>1:
					g.draw_polyline(path,INK,5.,true)
					g.draw_polyline(path,COLORS[opt],3.,true)
				path.clear()
			if not rows.has(str(h)):continue
			last=h
			var pos=g.screen(int(rows[str(h)].p))
			if path.is_empty() or path[-1]!=pos:path.append(pos)
		if path.size()>1:
			g.draw_polyline(path,INK,5.,true)
			g.draw_polyline(path,COLORS[opt],3.,true)
	var a=d.views[k][str(t)]
	if d.stages[i].get("learner"):
		marker(ui,a.town,"粮仓",ui.GOLD,Vector2(-78,8))
		marker(ui,a.site,a.kind,ui.GOLD,Vector2(76,25))
		marker(ui,a.p,d.learner.name,COLORS.pupil,Vector2(10,-56))
		return
	if d.stages[i].has("initial"):
		var v=d.continuation
		marker(ui,v.town,"粮仓",ui.GOLD,Vector2(-77,6))
		marker(ui,v.first,"原定"+v.firstName,ui.GOLD,Vector2(-36,54))
		marker(ui,v.p,"备用"+v.nextName,ui.GOLD,Vector2(78,34))
		marker(ui,a.p,v.name,COLORS[k],Vector2(8,-59))
		return
	marker(ui,d.town,"粮仓",ui.GOLD,Vector2(-80,8))
	marker(ui,d.coop,"鸡舍",ui.GOLD,Vector2(69,-21))
	if i==2:marker(ui,35198,"东田",ui.GOLD,Vector2(70,41))
	if i==3:
		marker(ui,35196,"西田",ui.GOLD,Vector2(72,41))
		if t<=1381 and a.get("witness"):marker(ui,a.witness,"#49",COLORS.old,Vector2(-34,55))
	marker(ui,a.p,"阿禾",COLORS[k],Vector2(-12,-52))

static func check(test):
	var g=test.g
	var ui=g.rivers
	var d=ui.guide.seeds
	await test.browse(test.chapter("阿禾的一份粮"))
	test.expect(g.page=="种粮" and g.state.t==865,"the earlier depot")
	test.press("旧时粮仓")
	await test.until(func():return g.world==d.worlds.old and g.page=="种粮","old withdrawal")
	test.press("873 时")
	await test.until(func():return g.state.t==873 and g.page=="种粮","four paper deliveries")
	test.press("2  空跑以后")
	await test.until(func():return g.state.t==976 and g.page=="种粮" and g.world==d.worlds.actual,"first lesson")
	test.press("翻看阿禾的调粮记录")
	await test.until(func():return g.page=="学法" and ui.cache.get("seedTrips",{}).get("version")==1,"individual field record")
	test.press("对照上一次改写")
	test.expect(test.find_button(g.body,"收起旧办法")!=null,"actual learning program compared")
	test.press("‹  回到一份粮")
	test.press("3  改送成功")
	await test.until(func():return g.state.t==1363 and g.page=="种粮","reassigned grain")
	test.press("先退料")
	await test.until(func():return g.state.t==1363 and g.world==d.worlds.back and g.page=="种粮","same packet returned")
	test.press("新法重试")
	await test.until(func():return g.world==d.worlds.again and g.page=="种粮" and g.state.t==1363,"old success retained")
	test.press("4  有人先到")
	await test.until(func():return g.state.t==1384 and g.page=="种粮" and g.world==d.worlds.actual,"new clue from two opposite results")
	test.press("新法重试")
	await test.until(func():return g.world==d.worlds.ahead and g.page=="种粮" and g.state.t==1384,"rehearsed in the field")
	test.press("1382 时")
	await test.until(func():return g.state.t==1382 and g.page=="种粮","early return")
	if d.has("continuation"):
		test.press("5  后来呢")
		await test.until(func():return g.state.t==d.continuation.t and g.world==d.worlds.learned and g.page=="种粮","later use in a different valley")
		test.press("换回旧法")
		await test.until(func():return g.state.t==d.continuation.t and g.world==d.worlds.previous and g.page=="种粮","only this resident's earlier transfer rule")
		test.press("看两趟结果")
		await test.until(func():return g.state.t==max(d.continuation.finished,d.continuation.former) and g.page=="种粮","both journeys have ended")

	if d.has("learner"):
		test.press("6  改学法")
		await test.until(func():return g.state.t==d.learner.first and g.world==d.worlds.pupil and g.page=="种粮","learner rules at the earlier return")
		test.press("只有这趟")
		test.press("恢复当时的条件")
		if d.learner.get("forks"):
			test.press("附页  ·  后来真的改了行动吗")
			test.press("看结果")
			test.press("阿川的三天")
			test.press("前一时")
			test.press("收起行动附页")
			test.expect(g.state.t==d.learner.first and g.world==d.worlds.pupil,"notes keep map and time unchanged")
		if d.learner.get("meals"):
			if d.learner.meals[0].get("lesson"):
				test.press("控制练习  ·  扑空之后怎么办")
				test.press("近仓扑空")
				test.press("远仓领饭")
				test.press("收起控制练习")
			test.press("附页  ·  阿夏那顿饭从哪来")
			test.press("第一顿饭")
			if d.learner.meals[0].get("questions"):
				test.press("假如再走一次呢")
				test.press("家人说过")
				test.press("更饿了")
				test.press("收起假设")
			test.press("河岸的旧票")
			test.press("旧路的结果")
			if d.learner.meals.size()>2:
				test.press("最后一份")
				test.press("收到饭的那刻")
				test.press("有收成的田")
				test.press("看当时的结局")
				test.press("值得回头")
				test.press("收到饭的那刻")
			if d.learner.meals.size()>=8:
				test.press("余三小时")
				test.press("最先吃上")
				test.press("看当时的结局")
				test.press("余一小时")
				test.press("最先吃上")
				test.press("看当时的结局")
				test.press("两路皆空")
				test.press("走到空仓附近")
				test.press("看当时的结局")
			test.press("收起返程附页")
			test.expect(g.state.t==d.learner.first and g.world==d.worlds.pupil,"receipt history leaves the live map alone")
		test.press("第二次印证")
		await test.until(func():return g.state.t==d.learner.last and g.page=="种粮","learner rules led to a later choice")
		test.press("看阿棠的调粮手记")
		await test.until(func():return g.page=="学法" and ui.cache.get("seedTrips",{}).get("version")==2,"second-order journal")
		test.press("‹  回到一份粮")

static func practice(ui,d,k,i,t):
	var g=ui.g
	var v=d.continuation
	var end=max(v.finished,v.former)
	g.line("%s %d  ·  另一个人的经历"%[v.spot,v.seed],ui.GOLD,16)
	g.note("第 %d 时的一次改送，和后来另一趟的结果正相反。%s 在第 %d 时开始留意身边人的脚步。"%[v.earlier,v.name,v.learned])
	if t<v.t:
		g.line("过了 %d 小时，原定的%s已经补足。%s还缺粮。"%[v.t-v.learned,v.firstName,v.nextName],ui.LIGHT,16)
	else:
		g.line("第 %d 时，%s。%s选择%s。"%[v.t,v.saw,v.name,v.choice],COLORS.learned,16)
	for opt in ["learned","previous"]:
		var finish=v.finished if opt=="learned" else v.former
		var then=mini(t,int(finish))
		var y=d.views[opt][str(then)]
		var text=y.act
		if y.outcome!="":text=y.outcome+" · "+y.reason
		g.line("%s    %d 时    %s"%[d.names[opt],then,text],COLORS[opt],15)
	var r=g.row(g.body,5)
	ui.small(r,"看两趟结果",func():jump(ui,i,k,end),156,2)
	ui.small(r,"看备用"+v.nextName,func():ui.visit(v.p),156,0)
	if k=="learned":ui.small(g.body,"翻看这个人的调粮记录  ›",func():ui.show("学法",int(v.id),"个人"),0,0)
	g.line("只替换这一人的改送判断，地图、见闻和其他人都从同一刻出发。",ui.DIM,15)
	var code=v.code if k=="learned" else v.prior
	g.entry(code,98,func(_v):pass).editable=false
	if v.get("opposite"):
		g.note("同样看到有人走近，阿禾学会退料，%s 却会改送。两人从不同的成败里得出了相反的经验。"%v.name)
	if t==end and d.views.learned[str(int(v.finished))].outcome=="退料" and d.views.previous[str(int(v.former))].outcome=="自救":
		g.line("一边把粮退回了仓，一边在途中用来充饥。不能只凭到仓早，就认定自己也过得更好。",ui.GOLD,15)
	g.line("本人用的是当时已经学会的办法。没有带回未来的经验。",ui.DIM,15)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func learner(ui,d,i,t,a):
	var l=d.learner
	var g=ui.g
	var r=g.row(g.body,6)
	ui.small(r,"第一次退料",func():jump(ui,i,"pupil",l.first),153,2 if t==l.first else 0)
	ui.small(r,"第二次印证",func():jump(ui,i,"pupil",l.last),153,2 if t==l.last else 0)
	g.line("%s %d · %s"%[l.place,l.seed,l.tribe],ui.DIM,15)
	if t<l.first:
		g.note("阿棠正在送粮。到时才发现别人已经补上，能说明以后都该等一小时再走吗？")
	elif t==l.first:
		var c=l.changed
		g.note("阿棠把没用上的粮退回去。过去，跑空一次就可能学着等候。这回，阿棠先想了想前几趟的结果。")
		g.line("按原计划送到 %d 次  ·  有别的活打断又没送到 %d 次"%[c.used,c.busy],ui.GOLD,15)
		g.line("“只看到一次还不够。我还得再碰上一回，而且中途不能被别的活打断。”",ui.LIGHT,16)
		ui.SeedTrips.practice(ui,l.exercise)
		g.line("这时改的是该信什么。阿棠还没决定以后要等。",ui.DIM,15)
	elif t<l.last:
		g.note("从上一次复盘起，已经过去 %d 小时。阿棠又遇上同样的差事。这次有新的证据吗？"%[t-l.first])
	else:
		g.note("距上次复盘 %d 小时，阿棠又亲眼看到刚要补的地方已经补足。等到第二趟印证，才把调粮办法改到第 %d 版。"%[l.last-l.first,l.lastVersion])
		g.line("“以后%s，我会%s。”"%[l.decision.when,l.decision.to],ui.GOLD,16)
		g.line("第 %d 时 · 改了怎样看待一次空跑"%l.first,ui.DIM,15)
		g.entry(l.changed.code,80,func(_v):pass).editable=false
		g.line("第 %d 时 · 改了什么时候等候"%l.last,ui.DIM,15)
		g.entry(l.program,95,func(_v):pass).editable=false
		if l.usedLater:
			g.line("继续观察到第 1250 时，这一版第一次主动等候是在第 %d 时。"%l.usedLater[0],COLORS.pupil,15)
		else:
			g.line("继续观察到第 1250 时，还没看到阿棠按这一版等候。",ui.DIM,15)
	if t>=l.first:ui.small(g.body,"看阿棠的调粮手记  ›",func():ui.show("学法",int(l.id),"个人"),0,2)
	if l.get("forks") and t>=l.first:compare_returns(ui,l.forks)
	if l.get("meals") and t>=l.first:
		if l.meals[0].get("lesson"):meal_exercise(ui,l.meals[0].lesson)
		food_journal(ui,l.meals)
	var nav=g.row(g.body,5)
	ui.small(nav,"阿棠",func():ui.visit(a.p),96,0)
	ui.small(nav,"粮仓",func():ui.visit(a.town),96,0)
	ui.small(nav,a.kind,func():ui.visit(a.site),96,0)
	g.line("同一个人的两次经历。这里只保留了两趟退料前后的时刻。",ui.DIM,15)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

# A local page in this notebook, separate from the current map and clock.
# This is a read-only excerpt from two genuine matched simulations.
static func compare_returns(ui,forks):
	var g=ui.g
	var toggle=ui.small(g.body,"附页  ·  后来真的改了行动吗",func():pass,0,0)
	var state={"who":0,"index":int(forks[0].first-forks[0].t)}
	var about=g.line("退料那一小时，副本会接受这次猜想。其余条件相同。往后放手看三天。附页只翻记录，地图不动。",ui.DIM,15)
	var examples=g.row(g.body,5)
	var title=g.line("",ui.GOLD,16)
	var left=g.line("",COLORS.learned,16)
	var right=g.line("",COLORS.previous,16)
	var navigation=g.row(g.body,4)
	var caption=g.line("写着播种、喂养或觅食时，可能还在路上。标有「已」才是实际结果。",ui.DIM,15)
	var summary=g.note("")
	var minimum=g.line("",ui.LIGHT,15)
	var pages=[about,examples,title,left,right,navigation,caption,summary,minimum]
	for control in pages:control.visible=false
	var status=func(side,e):
		var action="已"+e.result if e.result else e.action
		return "%s   %s  ·  带粮 %d  ·  饱腹 %.1f"%[side,action,e.bag,e.food]
	var redraw=func():
		var c=forks[state.who]
		state.index=clampi(state.index,0,c.times.size()-1)
		var item=c.times[state.index]
		var hint="行动首次不同" if item.t==c.first else ("行动相同" if item.t<c.first else "各自继续")
		title.text="%s %d · %s · %d 时  %s"%[c.map,c.seed,c.name,item.t,hint]
		left.text=status.call("本人",item.actual)
		right.text=status.call("副本",item.control)
		minimum.text="三天最低饱腹    本人 %.1f    副本 %.1f"%[c.mine.minimum,c.other.minimum]
		if c.id==14:
			summary.text="阿棠领了种粮，第 %d 时又退了回去。副本这三天没再领过。两边都没用仓粮播成，这回谨慎反倒多跑一趟。"%c.last
		else:
			summary.text="阿川第 %d 时把饲料送到了。三天里两边都把一份粮用在农牧上。本人领了 %d 份，副本领了 %d 份，另有一份退回，一份用来充饥。"%[c.last,c.mine.issued,c.other.issued]
	for n in forks.size():
		var example=ui.small(examples,forks[n].name+"的三天",func():pass,150,0)
		example.pressed.connect(func():
			state.who=n
			state.index=int(forks[n].first-forks[n].t)
			redraw.call()
		)
	ui.small(navigation,"前一时",func():state.index-=1;redraw.call(),72,0)
	ui.small(navigation,"分开走",func():state.index=int(forks[state.who].first-forks[state.who].t);redraw.call(),72,0)
	ui.small(navigation,"后一时",func():state.index+=1;redraw.call(),72,0)
	ui.small(navigation,"看结果",func():state.index=forks[state.who].times.size()-1;redraw.call(),72,0)
	toggle.pressed.connect(func():
		var show=not about.visible
		for control in pages:control.visible=show
		toggle.text="收起行动附页" if show else "附页  ·  后来真的改了行动吗"
		if show:redraw.call()
	)

# A record from two other worlds. The archive controls change only these
# four labels and the notes. They do not move time, camera, or residents.
static func food_journal(ui,cases):
	var g=ui.g
	var toggle=ui.small(g.body,"附页  ·  阿夏那顿饭从哪来",func():pass,0,0)
	var model={"which":0,"i":0}
	var tabs=g.row(g.body,5)
	var later=g.row(g.body,4) if cases.size()>2 else null
	var trial=g.line("离线对照  ·  要不要多找一步",ui.GOLD,15) if cases.size()>5 else null
	var timing=g.row(g.body,4) if trial else null
	var title=g.line("",ui.GOLD,16)
	var history=g.note("")
	var first=g.line("",COLORS.previous,16)
	var second=g.line("",COLORS.learned,16)
	var positions=g.line("",ui.DIM,14)
	var graph=MealHistory.new()
	g.body.add_child(graph)
	var guide=g.line("上下两排按同一时刻显示饱腹。红点表示空腹，点任一列能看当时的行动。",ui.DIM,14)
	var move=g.row(g.body,4)
	var chapters=g.row(g.body,4)
	var note=g.note("")
	var exercise=ui.small(g.body,"假如再走一次呢",func():pass,0,0)
	var premise=g.line("假设附近没吃的，赶路来得及，消息仍可信。这里只测试出发想法，不改变实测记录。",ui.DIM,15)
	var prompts=g.row(g.body,3)
	var answer=g.note("")
	var guesses=[premise,prompts,answer]
	var question=func(q):
		var old="愿意折返" if q.before else "先在附近找"
		var current="愿意折返" if q.after else "先在附近找"
		answer.text="假设饱腹 %d，线索来自%s。\n上一次  ·  %s\n学会后  ·  %s"%[q.food,q.source,old,current]
	for q in cases[0].get("questions",[]):ui.small(prompts,q.caption,func():question.call(q),97,0)
	var reveal=func(show):
		for control in guesses:control.visible=show
		exercise.text="收起假设" if show else "假如再走一次呢"
		if show:question.call(cases[0].questions[0])
	exercise.visible=false
	reveal.call(false)
	exercise.pressed.connect(func():reveal.call(not answer.visible))
	var more=ui.small(g.body,"看改过的条件",func():pass,0,0)
	var code=g.entry("",122,func(_v):pass)
	code.editable=false
	var caption=g.line("取自不同世界的历史记录。这里只翻阅当时的选择和结果，阿棠所在的地图不动。",ui.DIM,15)
	var widgets=[tabs,title,history,first,second,positions,graph,guide,move,chapters,note,more,caption]
	if later:widgets.append(later)
	if timing:widgets.append_array([trial,timing])
	for part in widgets:part.visible=false
	code.visible=false
	var label=func(side,e):
		return "%s    %s    饱腹 %.1f  ·  生命 %d"%[side,e.what,e.food,e.hp]
	var refresh=func():
		var sample=cases[model.which]
		model.i=clampi(model.i,0,sample.times.size()-1)
		var item=sample.times[model.i]
		title.text="%s %d  ·  第 %d 时  ·  %s"%[sample.name,sample.seed,item.t,sample.title]
		history.text=sample.detail
		first.text=label.call(sample.before,item.prior)
		second.text=label.call(sample.after,item.revised)
		positions.visible=item.prior.has("p") and item.revised.has("p")
		if positions.visible:
			positions.text="上排位置  %s    ·    下排位置  %s"%[ui.address(item.prior.p),ui.address(item.revised.p)]
		graph.load_rows(sample.times,model.i)
		code.text=("出发前\n"+sample.prior+"\n学会后\n" if sample.get("prior") else "本次修订\n")+sample.get("change","")
		more.visible=sample.has("change") and (model.which==1 or item.t>=104)
		if not more.visible:
			code.visible=false
			more.text="看改过的条件"
		exercise.visible=model.which==0 and item.t>=104 and sample.has("questions")
		if not exercise.visible:reveal.call(false)
		if model.which>=2:
			note.text=sample.thought if item.t<sample.mealAt else sample.middle if item.t<sample.marks[-1] else sample.conclusion
		elif model.which==0:
			if item.t<104:
				note.text="两边都在挨饿。想起旧仓的位置，还得走过去看那里有没有饭。"
			elif item.t==104:
				note.text="阿夏正在去粮仓的路上。家人阿云走过来，交出一份随身口粮。此时没有粮仓取粮回执。"
			elif item.t==105:
				note.text="原仓这才扣去 2 份粮。阿夏已经吃过阿云的饭，不能把前一小时脱险归功于取粮。"
			else:
				note.text=sample.conclusion
		else:
			if item.t<111:
				note.text="旧办法相信一张旧粮票。修订后，阿夏只知道上次亲眼看到空仓，现在的库存仍是未知。"
			elif item.t==111:
				note.text="旧路走到这里，没有发现能吃的东西，只好继续探索。另一边已在往别处的粮仓走。"
			elif item.t<128:
				note.text="第 112 时，阿棠在路上分了一份干粮。阿夏收到饭时，还没有自己到仓里取。"
			else:
				note.text=sample.conclusion
	graph.picked.connect(func(index):
		model.i=index
		refresh.call()
	)
	var select=func(which):
		model.which=which
		model.i=0
		refresh.call()
	var mountain=ui.small(tabs,"山口的家人",func():select.call(0),152,0)
	var valley=ui.small(tabs,"河岸的旧票",func():select.call(1),152,0)
	ui.small(move,"‹  前一小时",func():model.i-=1;refresh.call(),148,0)
	ui.small(move,"后一小时  ›",func():model.i+=1;refresh.call(),148,0)
	var jump_to=func(mark):
		var sample=cases[model.which]
		model.i=int(sample.marks[mark]-sample.start)
		refresh.call()
	var center=ui.small(chapters,"第一顿饭",func():
		var sample=cases[model.which]
		if model.which<2:jump_to.call(1 if model.which==0 else 2)
		else:
			model.i=int(sample.mealAt-sample.start)
			refresh.call()
	,144,2)
	var end=ui.small(chapters,"看两条归路",func():jump_to.call(3),154,0)
	for tab in [mountain,valley]:
		tab.pressed.connect(func():
			center.text="第一顿饭" if model.which==0 else "路上分粮"
			end.text="看两条归路" if model.which==0 else "旧路的结果"
		)
	for n in range(2,cases.size()):
		ui.small(timing if n>=5 else later,cases[n].button,func():
			select.call(n)
			center.text=cases[n].get("jump","最先吃上") if n>=5 else "收到饭的那刻"
			end.text="看当时的结局"
		,100,0)
	more.pressed.connect(func():
		code.visible=not code.visible
		more.text="收起这条条件" if code.visible else "看改过的条件"
	)
	toggle.pressed.connect(func():
		var show=not title.visible
		for part in widgets:part.visible=show
		code.visible=false
		more.text="看改过的条件"
		toggle.text="收起返程附页" if show else "附页  ·  阿夏那顿饭从哪来"
		if show:refresh.call()
		else:
			exercise.visible=false
			reveal.call(false)
	)

# Unlike the two historical appendices, this page is an arranged exercise.
# Read-only: no live turn, external model or intervention in the active world.
static func meal_exercise(ui,versions):
	var g=ui.g
	var toggle=ui.small(g.body,"控制练习  ·  扑空之后怎么办",func():pass,0,0)
	var setup=g.line("练习场里，我们安排了道路、仓粮、距离和饥饿程度。走路、领饭和改写判断由游戏结算。这些记录不算自然演化的成绩。",ui.DIM,15)
	var controls=g.row(g.body,4)
	var event=g.note("")
	var caption=g.line("把同样两道题交给这版程序",ui.DIM,15)
	var near=g.line("",COLORS.previous,16)
	var far=g.line("",COLORS.learned,16)
	var applied=g.note("")
	var code=g.entry("",86,func(_v):pass)
	code.editable=false
	var parts=[setup,controls,event,caption,near,far,applied,code]
	for c in parts:c.visible=false
	var choose=func(i):
		var v=versions[i]
		event.text=[
			"最初，只要赶得及，一饿就回头。",
			"第一次改写  ·  赶回去才发现仓里没吃的。下回先在附近找，快来不及了才回头。",
			"第二次改写  ·  后来一次走了 16 格，空着肚子才领到粮。以后去远仓早点走，近处仍照上回的教训来。"
		][i]
		near.text="8 格  ·  饱腹 11    →    "+("折返" if v.near else "先在附近找")
		far.text="16 格  ·  饱腹 25    →    "+("折返" if v.far else "先在附近找")
		applied.text=[
			"练习记录  ·  第 42 时动身，第 45 时看空。",
			"练习记录  ·  第 87 时，离仓 8 格，饱腹 11。这次推迟了返程。",
			"练习记录  ·  第 135 时才从仓里领到饭。第 200 时再遇远路，饱腹还有 25 就动身了。"
		][i]
		code.text=v.code
	var labels=["起初","近仓扑空","远仓领饭"]
	for i in 3:ui.small(controls,labels[i],func():choose.call(i),100,0)
	toggle.pressed.connect(func():
		var show=not setup.visible
		for part in parts:part.visible=show
		toggle.text="收起控制练习" if show else "控制练习  ·  扑空之后怎么办"
		if show:choose.call(0)
	)
