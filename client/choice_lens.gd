extends RefCounted
# Two isolated continuations from the hour preceding the recorded choice.
# Scrubbing here has no effect on the game clock or on a resident.
const P=preload("res://path_signs.gd")
const Board=preload("res://letter_field.gd")
const Intent=preload("res://intentions.gd")
const LABELS=["遮住这几次结果","照常看自己的记录"]
const TONES=[P.BLUE,P.GOLD]
var board=Board.new()
var request=0
var running=false
var answer={}
var sample={}
var reason=""
var hour=0
var playing=false
var peek=false
var memories=preload("res://memory_cards.gd").new()
var timer=0.0
var caption
var slider
var toggle
var now
var stats
var trace
var more=false
var auto_visit=false

func reset():
	request+=1
	running=false
	playing=false
	answer={}
	sample={}
	reason=""
	hour=0
	board.reset()

func ready(g):
	return g.card.visible and g.page=="学法" and g.lessons.view=="choice"

func start(g,e,first=false,extend=false,movie=false):
	if running:
		g.toast("上一段路还没走完，稍等片刻。")
		return
	reset()
	sample=e
	peek=first
	more=extend
	auto_visit=movie
	running=true
	g.lessons.switch(g,"choice")
	g.send("choiceStudy",{"request":request,"sample":int(e.id),"t":int(e.t),"meeting":e.get("meeting",false),"hours":72 if extend else 24})

func receive(g,m):
	if int(m.world)!=int(g.world) or request!=int(m.request):return
	if m.has("running"):return
	if m.has("elapsed"):
		if ready(g) and is_instance_valid(caption):caption.text="两边都走过了 %d 小时……"%m.elapsed
		return
	running=false
	if m.has("result"):
		answer=m.result
		board.prepare(self,answer.who)
		hour=48 if more else 1
		if sample.get("meeting"):
			sample.name=answer.who.name
			if not more:hour=int(answer.first) if answer.first else length()
	else:reason=m.get("error","已停止推演。")
	if ready(g):
		if auto_visit and answer and answer.get("lessons"):g.daily.begin(g)
		elif peek and answer.get("lessons"):memories.begin(g)
		else:g.lessons.switch(g,"choice")
	peek=false

func play(g,enabled):
	playing=enabled
	timer=0.0
	if playing and hour>=length():move(g,0)
	toggle.text="暂停" if playing else "再走一遍" if hour>=length() else "往后走"

func move(g,t):
	hour=clampi(t,0,length())
	slider.set_value_no_signal(hour)
	caption.text="起点   ·   "+g.book.stamp(answer.origin.t) if hour==0 else "过去 %d 小时   ·   "%hour+g.book.stamp(int(answer.origin.t)+hour)
	now.text=describe(g,hour)
	stats.text=changed(hour)
	if hour==length() and answer.track[hour].total:stats.text+=" 出发时另外 %d 人里，有 %d 人至少一个小时过得不同。"%[answer.others,answer.track[hour].total]
	if is_instance_valid(trace):trace.queue_redraw()
	g.queue_redraw()

func seek(g,t):
	move(g,t)
	play(g,false)

func advance(g,dt):
	if not playing or not ready(g) or not answer:return
	timer+=dt
	if timer>=0.55:
		timer=fmod(timer,0.55)
		move(g,hour+1)
		if hour>=length():play(g,false)

func length():
	return answer.track.size()-1 if answer else 24

func meal(g,i,t):
	var taken=[]
	for m in answer.meals[i]:
		if int(m.hour)==t:taken.append(g.day_rain.meal_words(m))
	return "、".join(taken)

func next_food():
	var before=1000
	var next=1000
	for side in answer.meals:
		for q in side:
			var t=int(q.hour)
			before=mini(before,t)
			if t>hour:next=mini(next,t)
	return next if next<1000 else before if before<1000 else -1

func deadline():
	if not answer or not answer.goals[0] or not answer.goals[1]:return 0
	return maxi(int(answer.goals[0].t),int(answer.goals[1].t))

func first_action(i):
	var pick=answer.decisions[i]
	if sample.get("meeting") and pick.action=="前往" and pick.get("plan") and pick.plan.check=="walk" and pick.plan.act=="前往":return "出门探路"
	return pick.action

func outcome(g,x):
	if x.after==null:return "没能等到结果"
	if x.check=="walk":return "打算离开起点 %s，%d 小时后相距 %s"%[g.intentions.value(x.check,x.goal),x.hours,g.intentions.value(x.check,x.after)]
	if x.check in ["wood","stone","bag"]:return "想攒 %s%s，%d 小时后有 %s"%[g.intentions.value(x.check,x.goal),Intent.TERMS[x.check],x.hours,g.intentions.value(x.check,x.after)]
	return "%s目标 %s，过了 %d 小时是 %s"%[Intent.TERMS[x.check],g.intentions.value(x.check,x.goal),x.hours,g.intentions.value(x.check,x.after)]

func describe(g,t):
	var a=answer.who.tracks[0][t]
	var b=answer.who.tracks[1][t]
	if not t:return "两边在同一地点出发，处境与其余记忆完全相同。"
	if a[0]<0 or b[0]<0:return changed(t)
	if sample.get("meeting") and deadline()==t:
		var goals=answer.goals
		var words="左边"+outcome(g,goals[0])+"。右边"+outcome(g,goals[1])+"。"
		var l=goals[0].get("spent")
		var r=goals[1].get("spent")
		if l and r and l.other and l.other==r.other and l.otherHours==r.otherHours:words+="两边都有 %d 小时在%s。"%[l.otherHours,l.other]
		return words
	var l=meal(g,0,t)
	var r=meal(g,1,t)
	if l or r:
		if l==r:return "这时两边都"+l+"。"
		return "左边"+(l if l else "在"+a[1])+"。右边"+(r if r else "在"+b[1])+"。"
	if answer.ripple and int(answer.ripple.t)==t:
		var q=answer.ripple
		if q.left[1]!=q.right[1]:return q.name+"也走了不同的路。左边在"+q.left[1]+"，右边在"+q.right[1]+"。"
		return q.name+"是最早出现差别的邻人之一。"+("所在的位置不同。" if q.left[0]!=q.right[0] else "体力、饮食或携带的东西出现了差别。")
	if sample.get("meeting"):
		if answer.first!=null and t==int(answer.first):
			return sample.name+"是最早改主意的人之一。左边"+first_action(0)+"，右边"+first_action(1)+"。" if a[1]!=b[1] else sample.name+"的位置、储备或身体状况开始有了差别。"
		if t==1:return "两边写出的代码一样。" if answer.meeting.sameWriting else "两边写出的代码已有不同。" if answer.meeting.offered else "只有右边的村民拿到了这一份新稿。"
	if t==1:return "只在这次思考遮住左边的记录。下一次想办法时，两边都能看自己的记录。"
	if answer.goals[0] and answer.goals[1] and t==maxi(int(answer.goals[0].t),int(answer.goals[1].t)):
		var both=answer.goals
		if both[0].after!=null and both[1].after!=null:
			if both[0].ok and both[1].ok:return "两边各自定的目标都做到了。"
			if not both[0].ok and not both[1].ok:return "尽管选了不同的路，两边都没能按时完成各自的打算。"
			return "到约定的时限，只有"+("左边" if both[0].ok else "右边")+"做到了。"
	var count=int(answer.track[t].count)
	if count:return "这一刻，另有 %d 人的行动、位置、储备或身体状况有了差别。"%count
	if not answer.first or t<answer.first:return "这时还看不出位置、行动、身体或储备的差别。"
	return "这一刻，其他原有居民的处境相同。"

func changed(t=24):
	var a=answer.who.tracks[0][t]
	var b=answer.who.tracks[1][t]
	var when="一天后" if t==24 else "两天后" if t==48 else "三天后" if t==72 else "此刻"
	if b[0]<0 or a[0]<0:
		if b[0]==a[0]:return "两条路上的"+sample.name+"都没能活下来。"
		return "只有"+("左边" if b[0]<0 else "右边")+"的"+sample.name+"还活着。"
	var lines=[]
	for k in [2,3,4,5,6,7]:
		var diff=int(b[k]-a[k])
		if diff==0:continue
		lines.append(("多" if diff>0 else "少")+"了 %d "%absi(diff)+["","","点饱食","点水分","点体力","份随身粮","份木料","份石料"][k])
	if lines:return when+"，右边的"+sample.name+"比左边"+"，".join(lines.slice(0,2))+"。"
	if b[0]!=a[0]:return when+"两边带的东西和身体读数相同，人走到了不同的地方。"
	if b[1]!=a[1]:return when+"身体和储备读数相同，手头在干的活有了不同。"
	return when+"两边的位置、行动、身体和储备一样。"

func chart(g):
	var node=g.put(g.body,Control.new())
	trace=node
	node.custom_minimum_size.y=58
	node.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	node.tooltip_text="点击跳到这一小时查看"
	node.gui_input.connect(func(e):
		if not ready(g):return
		if (e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT and e.pressed) or (e is InputEventMouseMotion and e.button_mask&MOUSE_BUTTON_MASK_LEFT):
			if e.position.x>48:
				seek(g,roundi((e.position.x-52)*length()/(node.size.x-58)))
				node.accept_event()
	)
	node.draw.connect(func():
		if not answer:return
		var dx=(node.size.x-58)/float(length())
		node.draw_string(g.ui_font,Vector2(0,20),"饱食",HORIZONTAL_ALIGNMENT_CENTER,48,15,P.IVORY)
		node.draw_string(g.ui_font,Vector2(0,45),"0–100",HORIZONTAL_ALIGNMENT_CENTER,48,14,P.FADE)
		node.draw_rect(Rect2(52,3,node.size.x-58,51),Color("0e2031"))
		for i in range(0,length()+1,24):
			node.draw_line(Vector2(52+i*dx,2),Vector2(52+i*dx,53),Color("5a7485"))
		var end=mini(length(),hour)
		for side in 2:
			var points=PackedVector2Array()
			for i in range(end+1):
				var v=answer.who.tracks[side][i]
				if v[0]<0:break
				points.append(Vector2(52+i*dx,52-v[2]*0.46+side))
			if points.size()>1:node.draw_polyline(points,TONES[side],2.5,true)
			if points and points.size()==end+1:node.draw_circle(points[-1],3.3,TONES[side])
		node.draw_line(Vector2(52+hour*dx,2),Vector2(52+hour*dx,53),P.IVORY,1.0)
	)

func page(g):
	if not sample:return
	var r=g.rivers
	var group=sample.get("meeting",false)
	if group:
		g.line("那次讨论，改变了谁？",P.GOLD,20)
		g.line("第 %d 稿。两边都知道成败，右边改写时还知道时间花在了哪儿。每个人都能自己决定试不试。"%sample.id,P.IVORY,16)
		if answer:
			var words="写出的代码一样。" if answer.meeting.sameWriting else "写出了不同的代码。" if answer.meeting.offered else "只有右边写出这一稿。"
			if not answer.first:words+="期间没看到谁的行动或处境改变。"
			else:words+="过了 %d 小时开始走上不同的路。"%answer.first
			g.line(words,P.MINT,15)
	else:
		g.line(sample.name+"改了主意，后来呢？",P.GOLD,20)
		g.line("从"+g.book.stamp(int(sample.t)-1)+"分成两条路。只有下一次思考，一边看不到最近 %d 次打算的结果。"%sample.previous.size(),P.IVORY,16)
	if not answer:
		if running:
			caption=g.line("两条路都在往前走……",P.MINT,17)
			r.small(g.body,"停止试算",func():g.send("stopStudy",{"request":request,"target":"choiceStudy"}))
		else:
			g.line(reason,P.RED,16)
			if group:return_button(g)
			else:r.small(g.body,"‹  看其他居民",func():g.lessons.switch(g,"intentions"))
		return
	if answer.get("lessons"):r.small(g.body,"哪几次经历改变了这一步？   ›",func():memories.begin(g),0,1)
	caption=g.line("",P.MINT,17)
	chart(g)
	slider=HSlider.new()
	slider.min_value=0
	slider.max_value=length()
	slider.step=1
	slider.custom_minimum_size=Vector2(0,31)
	g.body.add_child(slider)
	slider.value_changed.connect(func(v):seek(g,v))
	var bar=g.row(g.body,5)
	g.dawn.wide(r.small(bar,"‹ 一小时",func():seek(g,hour-1),82))
	toggle=r.small(bar,"往后走",func():play(g,not playing),95,2)
	g.dawn.wide(toggle)
	g.dawn.wide(r.small(bar,"一小时 ›",func():seek(g,hour+1),82))
	now=g.line("",P.FADE,16)
	var nav=g.row(g.body,5)
	g.dawn.wide(r.small(nav,"最初",func():seek(g,0),72))
	if group and answer.first:g.dawn.wide(r.small(nav,"开始不同",func():seek(g,int(answer.first)),96))
	elif next_food()>0:g.dawn.wide(r.small(nav,"下一顿",func():seek(g,next_food()),88))
	elif answer.get("first"):g.dawn.wide(r.small(nav,"开始不同",func():seek(g,int(answer.first)),96))
	if answer.get("ripple"):g.dawn.wide(r.small(nav,"看邻居",func():seek(g,int(answer.ripple.t)),88))
	g.dawn.wide(r.small(nav,"一天后",func():seek(g,24),82,1))
	stats=g.line("",P.IVORY,16)
	var future=g.row(g.body,5)
	if group and deadline()>0:g.dawn.wide(r.small(future,"如愿了吗",func():seek(g,deadline()),92,2))
	if length()==72:
		g.dawn.wide(r.small(future,"两天后",func():seek(g,48),104,1))
		g.dawn.wide(r.small(future,"三天后",func():seek(g,72),104,1))
	else:g.dawn.wide(r.small(future,"再看两天  ·  同一起点试算   ›",func():start(g,sample,false,true),180,1))
	move(g,hour)
	play(g,false)
	if group:
		return_button(g)
		g.line("两边都是在本机重跑，后来没有收到别的外部回信。",P.FADE,15)
		return
	if g.notes_book.cases_here(g):g.rivers.small(g.body,"‹  回到全部对照",func():g.notes_book.catalog(g),0,0)
	g.button(g.body,"‹  换一段经历",func():g.lessons.switch(g,"intentions"),0,1)
	g.line("两边都是本机推演。没有后续神谕、外来回信或额外花费。一次比较不能断定下次也会如此。",P.FADE,15)

func return_button(g):
	if sample.get("demo"):
		g.button(g.body,"‹   回到六小时的路",func():g.dawn.Road.return_here(g),0,1)
	else:g.button(g.body,"‹   换一次讨论",func():g.intentions.workshops(g),0,1)

func draw(g):
	memories.draw(g)
	if not ready(g) or not answer:return
	draw_fork(g)

func draw_fork(g):
	board.seek(answer,hour)
	var top=Vector2(maxf(291,floorf((g.get_viewport_rect().size.x-406-726)/2)),178)
	var stamp="出发前" if not hour else "第 %d 小时"%hour
	P.slab(g,Rect2(top+Vector2(84,-50),Vector2(558,41)),P.GOLD)
	P.caption(g,top+Vector2(85,-22),556,"%s 的两条路    ·    %s    ·    两边均为试算"%[sample.name,stamp],19,P.IVORY)
	for i in 2:
		var start=top+Vector2(i*372,0)
		var ink=TONES[i]
		var pick=answer.decisions[i]
		var action=first_action(i)
		var group=sample.get("meeting",false)
		if sample.get("retargeted"):
			if pick.get("peer"):action+="  ·  找 %d 号"%pick.peer
			elif pick.get("target")!=null:action+="  ·  %d, %d"%[int(pick.target)&255,int(pick.target)>>8]
		P.slab(g,Rect2(start,Vector2(354,545)),ink,"0e2437fd")
		P.caption(g,start+Vector2(0,34),354,["不提时间花在哪","讲清过程"][i] if group else LABELS[i],20,ink)
		var top_line="起初选了「"+action+"」" if hour else "还没做选择"
		if group:
			top_line="同一次讨论" if not hour else "第 %d 小时  ·  %s"%[answer.first,action] if answer.first and hour>=answer.first else "还没看到区别"
		P.caption(g,start+Vector2(0,64),354,top_line,17,P.IVORY)
		var frame=start+Vector2(34,79)
		board.landscape(g,i,frame,self)
		var v=board.crowd(g,i,frame,self,answer.who)
		var a=v.entry
		var what=meal(g,i,hour)
		if not what:what=action if group and hour==answer.first else a[1]
		if v.pos.x<0 and a[0]>=0:what+="  ·  已走出画面"
		P.caption(g,start+Vector2(0,397),354,what.left(21),20 if what.length()<15 else 15,P.IVORY)
		if a[0]>=0:
			P.caption(g,start+Vector2(0,428),354,"饱食 %d   水分 %d   体力 %d"%[a[2],a[3],a[4]],17,ink)
			P.caption(g,start+Vector2(0,455),354,"随身粮 %d     木料 %d     石料 %d"%[a[5],a[6],a[7]],17,P.IVORY)
		g.draw_rect(Rect2(start+Vector2(18,468),Vector2(318,1)),Color("416075"))
		var goal=pick.get("plan")
		var result=answer.goals[i]
		var line="这一步没有新打算"
		var c=P.FADE
		if group:
			line="此时手里的办法    ·    第 %d 稿"%a[8] if a[0]>=0 else "这一生已经结束"
			if a[0]>=0 and a[8]==sample.id and (i==1 or answer.meeting.offered):line="正在用讨论后的办法" if i==1 else "正在用另一边的稿子" if not answer.meeting.sameWriting else "正在用讨论后的办法"
		if goal and hour and (not group or (answer.first and hour>=answer.first)):
			var label="离起点" if goal.check=="walk" else Intent.TERMS[goal.check]
			line="%s目标 %s"%[label,g.intentions.value(goal.check,goal.goal)]
			if result and hour>=result.t:
				c=P.FADE if result.after==null else P.MINT if result.ok else P.RED
				line+="  ·  "+("无结果" if result.after==null else "到期 "+g.intentions.value(goal.check,result.after))
			else:line+="  ·  等待结果"
		P.caption(g,start+Vector2(0,498),354,line if hour else "同一地点，同时出发",16,c)
		P.caption(g,start+Vector2(0,525),354,"河谷仓粮  %d 份"%answer.track[hour].stored[i],16,P.IVORY)
