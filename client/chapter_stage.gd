extends RefCounted
# Keep the village in view during the opening choice. Returning to the normal
# HUD is always available, with the original pan, clock and save.
const Signs=preload("res://path_signs.gd")
var ink_track=[]
var ink_caption=""
var joined=false
var elements=[]
var hints
var controls
var top
var bottom
var label
var clock
var foot
var pin
var checkpoint
var pause_button
var onward
var story
var badge
var lead
var ribbon
var detail
var art
var time=-1
var previous=""
var shadow
var tip
var original_card
var fader
var elapsed=0.0

func attach(f):
	var g=f.g
	var parent=g.hud
	for widget in [g.title_btn,g.time_label,g.count_btn,g.map_widget,g.map_view.display_buttons[0]]:
		var layer=widget
		while layer.get_parent()!=parent:layer=layer.get_parent()
		elements.append(layer)
	original_card=g.card.get_theme_stylebox("panel")
	top=g.panel(Vector2.ZERO,29,28,343,85,13)
	var row=g.row(top,12)
	badge=f.artbox(row,0,50)
	var l=g.col(row,0)
	l.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	label=f.title_font(f.words(l,"",25,f.Gold),f.song)
	clock=f.words(l,"",16,f.Soft)
	top.hide()
	bottom=g.panel(Vector2(.5,1),-571,-130,676,98,15)
	var a=g.row(bottom,15)
	art=f.artbox(a,2,49)
	var t=g.col(a,5)
	t.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	lead=f.words(t,"",19,f.Gold,true)
	foot=f.words(t,"",16,f.White,true)
	bottom.hide()
	pin=g.panel(Vector2(0,1),28,-85,252,59,6)
	var n=g.row(pin,6)
	pause_button=g.rivers.small(n,"暂停  Esc",func():f.pause_game(),104,0)
	checkpoint=g.rivers.small(n,"自由演化   ›",func():release(f),120,1)
	onward=g.rivers.small(n,"继续这一天",func():resume_tale(f),120,2)
	onward.hide()
	pin.hide()
	tip=g.panel(Vector2(1,0),-310,112,288,54,6)
	hints=g.rivers.small(tip,"",func():resume_tale(f),0,1)
	tip.hide()
	joined=true

func resume_tale(f):
	var g=f.g
	f.stories.roaming=false
	if g.futures.last:recap(f)
	elif g.futures.watching:
		if g.status.paused:g.send("pause")
	elif f.stories.current and g.live.t==f.stories.current.start:f.stories.opening(f)
	else:g.daybook.request(g)

func release(f):
	var g=f.g
	if g.futures.running:g.futures.stop(g)
	g.close_panel()
	f.stories.roaming=true
	hide(f)
	g.toast("可以自由干预这个世界。按 Esc 保存或回到标题。")

func hide(f):
	if not joined:return
	var g=f.g
	top.hide();bottom.hide();pin.hide();tip.hide()
	if previous=="":return
	previous=""
	for n in elements:n.show()
	g.dock.visible=not g.past
	g.card.offset_top=110;g.card.offset_left=-433;g.card.offset_bottom=-139
	g.card.add_theme_stylebox_override("panel",original_card)
	g.rivers.update()
	g.book.visible_now(g)
	g.render()

func active(f):
	var g=f.g
	if not f.stories.current or f.stories.roaming or g.past:return ""
	var x=g.futures
	if f.stories.current.id=="letter" and g.state.t<=f.stories.current.start+72:
		if g.status.get("letterEnd") and g.page=="":return "third"
		if g.page==g.wind.PAGE and g.wind.mode=="study":return "letter-book"
	if g.state.t>f.stories.current.start+24:return ""
	if x.watching and x.watching.t==f.stories.current.start:return "flying"
	if g.page==x.PAGE:
		if x.running or x.choosing:return "wait"
		if x.last:return "details"
	if g.page=="翌日":return "answer"
	if g.page==g.day_rain.PAGE and g.day_rain.data and not g.day_rain.framed:return "choice"
	if g.page==g.wind.PAGE and g.wind.mode=="setup":return "choice"
	return ""

func update(f,dt):
	var g=f.g
	if not joined:attach(f)
	var mode=active(f)
	if not mode:
		if previous:hide(f)
		tip.visible=g.page=="" and not g.past and not f.stories.current.is_empty() and not (g.futures.watching and not g.status.paused) and ((ready(f) and g.state.t==g.futures.last.end) or (g.futures.watching and g.futures.watching.t==f.stories.current.start) or f.stories.current.start==g.state.t)
		if tip.visible:hints.text="再读这篇故事的结局    ›" if g.futures.last else "回到故事   ·   "+g.state.title+"    ›"
		return
	tip.hide()
	var scene=f.stories.Chapters[f.stories.position]
	if mode!=previous:
		for n in elements:n.hide()
		previous=mode
		elapsed=0
		var seeing=mode in ["flying","third"]
		top.show()
		time=-1
		label.text=scene[1]
		badge.texture=f.stories.icon(f,f.stories.position)
		pause_button.text="暂停  Esc" if seeing else "暂停"
		checkpoint.visible=mode in ["choice","letter-book"]
		onward.hide()
		pin.visible=checkpoint.visible
		pin.offset_top=-214;pin.offset_bottom=-155;pin.offset_right=280
		bottom.visible=mode in ["choice","wait","flying","third"]
		# Let the scene breathe. The player still has the full map and can
		# choose a location manually or leave the story at any time.
		bottom.offset_left=-360 if seeing else -576
		bottom.offset_right=360 if seeing else 90
		bottom.offset_top=-139
		bottom.offset_bottom=-32
		if mode!="details":
			g.card.offset_top=32;g.card.offset_left=-461;g.card.offset_bottom=-32
			var box=g.style("10263afa","af996b",12,20)
			box.set_border_width_all(2)
			box.shadow_size=10;box.shadow_color=Color("0c233990")
			g.card.add_theme_stylebox_override("panel",box)
		else:
			g.card.offset_top=88
			g.card.offset_left=-445
			g.card.offset_bottom=-106
			g.card.add_theme_stylebox_override("panel",original_card)
		g.render()
	g.book.ribbon.hide()
	g.rivers.hud.hide()
	g.dock.hide()
	elapsed+=dt
	if not g.notice.get_meta("urgent",false):g.notice.hide()
	if time!=int(g.state.t):
		time=int(g.state.t)
		clock.text=g.book.stamp(time)+"    ·    "+str(g.state.season)+"季"
	if mode=="choice":
		var i=f.stories.position
		art.texture=g.icon(2) if i!=2 else g.icon(3)
		if i==2:
			lead.text="陶山光的手稿"
			foot.text="你可以把它送过河。拿到手的人愿不愿意照做，就看他们自己。"
		elif g.day_rain.data.get("list"):
			var x=g.day_rain.data.list[g.day_rain.chosen]
			lead.text=x.who.name+"     ·     "+x.title
			foot.text=g.day_rain.observation(x)
	elif mode=="wait":
		art.texture=badge.texture
		lead.text="正在推演两种选择"+"·".repeat(1+int(elapsed*2.5)%3)
		foot.text="先记住这个时刻，看看如果你做了另一个选择，谁的生活会不同。"
	elif mode=="third":
		art.texture=badge.texture
		pin.visible=true
		pin.offset_right=146
		lead.text="等待回信     ·     寄出后第 %d 小时"%[time-f.stories.current.start]
		foot.text="他们拿到新稿了。再过 %d 小时，看看有没有人用它做事。"%maxi(0,int(g.status.letterEnd)-time)
	elif mode=="flying":
		art.texture=badge.texture
		var x=g.futures.watching
		pin.visible=true
		onward.visible=g.status.paused
		pin.offset_right=280 if g.status.paused else 146
		lead.text=("出手以后" if x.cast else "静静旁观")+"     ·     已过 %d / %d 小时"%[g.state.t-x.t,x.hours]
		foot.text="时间暂停了。按空格让故事继续。" if g.status.paused else "居民正在做自己的选择。一天结束时，时间会自动停下。"
		if not g.notice.get_meta("urgent",false):g.notice.hide()

func heading(f,title,sub):
	var g=f.g
	g.line(title,f.Gold,21)
	g.line(sub,f.White,17)

func people(f,d):
	var g=f.g
	if not d.data.get("list"):return false
	var grain=d.birds
	g.busy_label.text="雁群该飞向谁？" if grain else "把雨留在哪里？"
	g.line("雁群把粮放在地上，谁先发现谁就能拿。一天后，剩下的留给飞鸟。" if grain else "雨能催熟田地，也能让野果冒芽。人会往哪儿走，得看他们自己。",f.White,17)
	var x=d.data.list[d.chosen]
	for i in d.data.list.size():
		var person=d.data.list[i]
		var n=person.who
		var selected=d.chosen==i
		var food=n.food<=n.water
		var hint=("饱食 %d"%n.food) if food else ("水分 %d"%n.water)
		var b=f.action(g.body,("◆  " if selected else "     ")+n.name+"     ·     "+person.title+"      "+hint,func():d.select(g,i),2 if selected else 0,0,51,18)
		b.tooltip_text=d.observation(person)
	f.line(g.body)
	g.line("点选姓名跟着人走，也可以在地图上改落点。",f.Soft,16)
	if grain:
		g.omens.flock.on_day(g)
		return true
	return false

func ready(f):
	var g=f.g
	var current=f.stories.current
	if not current or g.past or not g.futures.last:return false
	var last=g.futures.last
	return last.world==g.world and last.end==g.live.t and last.t==current.start and g.futures.asked.kind=={"grain":"flock","rain":"rain","letter":"wind"}[current.id]

func recap(f):
	if not ready(f):
		if f.g.futures.last:f.g.futures.done(f.g)
		return
	var g=f.g
	var x=g.futures
	var real=x.last
	ink_track=[]
	ink_caption=""
	g.page="翌日"
	g.busy_label.text="一天以后"
	g.card.show()
	g.clear_body()
	g.scroll.scroll_vertical=0
	g.repaint_tabs()
	g.render()
	var banner=g.row(g.body,14)
	f.artbox(banner,0,62).texture=f.stories.icon(f,f.stories.position)
	var moment=g.col(banner,3)
	var caption=["鸿雁归来","雨过之后","回信到了"][f.stories.position] if real.cast else "没有出手的一天"
	g.label(moment,caption,24,f.Gold)
	g.label(moment,g.book.stamp(real.end),16,f.Soft)
	f.line(g.body)
	if real.get("lives"):
		bites(f,x,real)
	elif x.reads.get("wind"):
		letter(f,x,real)
	f.line(g.body)
	var pos=f.stories.position
	if pos<f.stories.Chapters.size()-1:
		f.action(g.body,"下一篇   ·   "+f.stories.Chapters[pos+1][1]+"    ›",func():f.stories.choose(f,pos+1),2)
	var pair=g.row(g.body,8)
	f.action(pair,"再选一次",func():f.stories.choose(f,pos),0,0,44,17)
	f.action(pair,"自由演化",func():release(f),0,0,44,17)
	f.action(g.body,"存好这一局，回到标题",func():f.home(),1,0,44,16)
	g.line("这一局已自动保存。回到故事开头会另开一份存档。",f.Soft,15)

func bites(f,x,end):
	var g=f.g
	var d=g.day_rain
	var care=x.reads.care
	var i=clampi(d.watching,0,end.lives.size()-1)
	var seen=end.lives[i]
	var other=(care.without if end.cast else care.with)[i]
	var who=care.day.list[i].who
	var grain=x.asked.kind=="flock"
	var then="没送粮" if grain else "没下雨"
	var instead="送了粮" if grain else "下了雨"
	var unit="挨饿" if grain else "饥渴"
	var hours=seen.hungry if grain else seen.low
	var reference=other.hungry if grain else other.low
	var result=who.name
	if not seen.alive or not other.alive:result=d.verdict(who.name,seen,other)
	elif reference==hours:
		result+="没有再挨饿" if hours==0 and grain else "一整天都没有挨饿或口渴" if hours==0 else "仍有 %d 个小时%s"%[hours,unit]
	elif grain:
		result+=("少挨了 %d 小时的饿"%(reference-hours) if hours<reference else "反而多饿了 %d 小时"%(hours-reference))
	else:result+=("饥渴的时间少了 %d 小时"%(reference-hours) if hours<reference else "饥渴的时间多了 %d 小时"%(hours-reference))
	g.line(result,f.Gold,22)
	var sentence=""
	var bite=d.first_meal(seen)
	if bite:
		sentence="第 %d 小时，%s%s。"%[bite.hour,who.name,d.meal_words(bite)]
	else:sentence=who.name+"这一天，"+d.lesson(seen)
	if grain and end.cast and end.get("air") and end.air.get("trip"):
		var trip=end.air.trip
		var eaten=[]
		var saved=[]
		for item in trip.claimed:
			var group=saved if item.packed else eaten
			if item.name not in group:group.append(item.name)
		var had=bite and bite.what=="雁粮"
		if had:eaten.erase(who.name)
		if eaten:sentence+="、".join(eaten)+("也分到了一口。" if had else "吃到了雁群送的粮。")
		if saved:sentence+="、".join(saved)+"把粮留在了身上。"
		if not trip.claimed:sentence+="雁群送来的粮，没人领走。"
	if not grain and seen.stock!=null and care.day.list[i].stock!=null:
		sentence+="村里从 %d 份存粮变成了 %d 份。"%[care.day.list[i].stock,seen.stock]
	g.line(sentence,f.White,18)
	if seen.alive and other.alive:
		stripe(f,"实际"+(instead if end.cast else then),seen,grain,Color("efc278"))
		stripe(f,"假如"+(then if end.cast else instead),other,grain,Color("84ccee"))
		g.line("从左到右每格一小时。亮起时"+("饱食低于 30。" if grain else "饱食或水分低于 30。"),f.Soft,15)
	else:g.line("没有活到一天结束的情况不按少挨饿计算。",f.Soft,15)
	var neighbors=[]
	for j in care.day.list.size():
		var person=care.day.list[j].who
		if i==j:continue
		var a=end.lives[j]
		neighbors.append(person.name+("挨饿 %d 小时"%a.hungry if grain else "饥渴 %d 小时"%a.low) if a.alive else person.name+"离世了")
	if neighbors:g.line("其他人呢？  "+"，".join(neighbors)+"。",f.Green,16)
	f.action(g.body,"看看每个人的两条路    ›",func():d.ending(g),2,0,48,18)
	d.slice_hour=24
	var seen_path=d.trace(seen)
	ink_track=seen_path.path
	ink_caption=who.name+("   ·   饱食 %d"%seen.food if seen.alive else "   ·   最后的足迹")
	d.focus_pair(g,[seen])

func stripe(f,title,row,grain,tint):
	var value=row.hungry if grain else row.low
	var unit="挨饿" if grain else "饥渴"
	var g=f.g
	var bar=g.row(g.body,7)
	g.label(bar,title,16,tint).custom_minimum_size.x=90
	var ticks=g.put(bar,Control.new())
	ticks.custom_minimum_size=Vector2(130,29)
	ticks.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	ticks.draw.connect(func():
		var k=ticks.size.x/24.
		for i in 24:
			var read=row.readings[i+1]
			var hungry=read and (read[0]<30 or (not grain and read[1]<30))
			ticks.draw_rect(Rect2(roundf(i*k),6,maxf(2.,floorf(k)-2),17),tint if hungry else Color("344f60")))
	var count=g.label(bar,"%s %d 小时"%[unit,value],15,f.White)
	count.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	count.custom_minimum_size.x=94

func letter(f,x,end):
	var g=f.g
	var q=end.get("wind") if end.cast else x.reads.wind
	if q:
		var text=""
		if end.cast:
			text="%d 人试了新办法"%q.readers if q.readers else "还没有人拿这份手稿做事"
			if q.get("changed"):text="有人接着写了下去"
			elif q.passed:text="手稿又传了出去"
		else:text="这一天，手稿没有寄出"
		g.line(text,f.Gold,22)
		if not end.cast:g.line("如果你寄出了手稿，试算中会发生这些事。",f.Soft,16)
		g.wind.summary(g,q)
		var cases=[]
		for i in x.reads.cases.size():cases.append(g.wind.find_case(g,i))
		cases.sort_custom(func(a,b):return g.wind.rank_case(a)<g.wind.rank_case(b))
		if cases:
			var hero=cases[0]
			var route=hero.right if end.cast else hero.left
			for pt in route:
				if pt[0]>=0 and (not ink_track or ink_track[-1]!=pt[0]):ink_track.append(pt[0])
			ink_caption=hero.name+"   ·   这一天的足迹"
			g.wind.art.fit(g,hero)
		if cases and cases[0].split>0:
			var c=cases[0]
			var a=c.right[c.split]
			var b=c.left[c.split]
			if a[1]!=b[1]:
				g.line("第 %d 小时，%s的选择有了分歧"%[c.split,c.name],f.Green,17)
				var row=g.row(g.body,8)
				for sent in [false,true]:
					var live=sent==end.cast
					var bar=g.put(row,PanelContainer.new())
					bar.size_flags_horizontal=Control.SIZE_EXPAND_FILL
					bar.add_theme_stylebox_override("panel",g.style("344435" if live else "203a50","9c8a57" if live else "48657e",8,9))
					var col=g.col(bar,2)
					f.middle(col,("寄出" if sent else "没有寄")+"  ·  "+("实况" if live else "预演"),15,f.Soft)
					f.middle(col,a[1] if sent else b[1],21,f.Gold if live else Color("97cff8")).clip_text=true
		if end.cast:g.wind.after.link(g,q)
	else:g.line("信件收据没有保存下来。",f.Peach)
	f.action(g.body,"看收信人走过的两条路    ›",func():x.done(g),0,0,48,17)

func trace(g):
	if not ink_track or g.past:return
	g.futures.route(g,{"path":ink_track},Signs.GOLD,Vector2.ZERO,false)
	Signs.mark(g,int(ink_track[-1]),ink_caption,Signs.GOLD,0,25)
