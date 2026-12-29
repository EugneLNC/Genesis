extends RefCounted
# The story begins with a real, verified valley. No fixed ending.
const Chapters=[
	["grain","三份口粮","铜岭山口   ·   第六天清晨","天还没亮，粮仓那头就有人饿得走不动了。山路太长，赶在人之前飞到的，只有一群雁。","让雁群捎上三份粮。你能让谁在天黑前吃上饭？",11,"鸿雁送粮"],
	["rain","雨落谁家","山谷的田垄   ·   第十五天","有人守着田，有人出门觅食。山风带来一朵雨云，你可以把它留在村边，或让它飘向远处的荒地。","把雨落在田里或人身边，看看明天谁还在挨饿。",7,"唤来一场雨"],
	["letter","一封信，两座村","河湾渡口   ·   第八天傍晚","有人去山上采木，六小时后两手空空地回来。几个人把这段经历写了下来。传到陶山光手里，纸上已有了新办法。","选个村子送去手稿。一天后，有谁会试？三天后，还有谁接着写？",3,"借风传书"]
]
var showing=preload("res://chapter_stage.gd").new()
var roaming=false
var current={}
var position=0
var ending={}

func icon(f,i):
	match i:
		0:return f.g.omens.stamp("flock")
		1:return f.g.omens.stamp("rain")
		_:return f.g.wind.art.icon()

func choose(f,index=-1):
	if index>=0:position=index
	f.view("stories")
	var panel=f.box(1050,685)
	f.head(panel,3,"河谷故事","从一个选择开始",f.back_from_browser)
	var sides=f.g.row(panel,32)
	sides.size_flags_vertical=Control.SIZE_EXPAND_FILL
	var left=f.g.col(sides,12)
	left.custom_minimum_size.x=354
	f.gap(left,9)
	for i in Chapters.size():
		var c=Chapters[i]
		var topic=["送粮","降雨","自主学习"][i]
		var caption=c[1]+"    ·    "+topic+("   ✓" if f.complete.get(c[0]) else "")
		var row=f.action(left,caption,func():choose(f,i),2 if i==position else 0,0,76,18)
		row.icon=icon(f,i)
		row.expand_icon=true
		row.add_theme_constant_override("icon_max_width",45)
		row.add_theme_constant_override("h_separation",20)
		row.alignment=HORIZONTAL_ALIGNMENT_LEFT
		row.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	var r=Chapters[position]
	f.gap(left,8)
	f.words(left,"各篇可以单独玩。每次开篇都留下一份新存档，结局由你和这里的居民一起决定。",16,f.Soft,true)
	f.gap(left,2,true)
	f.words(left,"全程本地推演    ·    无需联网",16,f.Green)
	var right=f.g.col(sides,12)
	right.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	var tex=f.artbox(right,0,98)
	tex.texture=icon(f,position)
	f.title_font(f.middle(right,r[1],36,f.Gold),f.song)
	f.middle(right,r[2],17,f.Green)
	f.line(right)
	f.words(right,r[3],20,f.White,true)
	f.words(right,r[4],18,f.Gold,true)
	f.gap(right,2,true)
	var prior=int(f.seen.get(r[0],0))
	if prior:
		f.action(right,"回到上次的世界     ·     %03d"%prior,func():
			if f.g.world==prior:f.enter_current()
			else:f.begin("open",{"id":prior},"正在回到"+r[1]),0,0,46,18)
	f.action(right,"从这里开始     ›" if not prior else "另开一局，从这里开始     ›",func():start(f,position),2,0,57,22)

func start(f,index):
	var r=Chapters[index]
	position=index
	f.begin("storyStart",{"tale":r[0]},"正前往"+r[2].split(" ")[0])

func remember(tale):
	current=tale if tale else {}
	roaming=false
	ending={}
	if current:
		for i in Chapters.size():
			if Chapters[i][0]==current.id:position=i;return
		current={}

func restore(f,record):
	var g=f.g
	if not current or not record.get("plan"):return
	var q=record.plan
	var live=record.get("watching",{})
	var result=record.get("last",{})
	var watch=live if live else result
	if not watch or watch.world!=g.world or watch.t!=current.start:return
	var x=g.futures
	x.reset()
	x.ticket=int(watch.request)
	x.selected=0
	x.anchor=int(g.live.fid)
	x.delay=int(q.hours)
	x.reads=q
	x.asked={"kind":q.kind,"p":int(q.p),"radius":int(q.radius)}
	for k in ["edition","store","owner","bundles"]:
		if q.has(k):x.asked[k]=int(q[k])
	x.watching=live
	x.last=result
	g.point=int(q.p)
	if q.has("care"):
		var day=g.day_rain
		x.asked.care=int(q.care.selected)
		day.birds=q.kind=="flock"
		day.watching=0
		for i in q.care.day.list.size():
			if q.care.day.list[i].who.id==q.care.selected:day.watching=i
	elif q.kind=="wind":
		g.wind.target=int(q.p)
		g.wind.radius=int(q.radius)
		g.wind.edition=int(q.edition)
		g.wind.mode="compare"
	if result:
		ending=result
		f.complete[current.id]=true
	if live:
		g.dawn.focus(g,int(q.p),2.45,-28)

func select_current():
	# Browsing another chapter on the title screen must not rename a live one.
	if current:
		for i in Chapters.size():
			if Chapters[i][0]==current.id:position=i;break

func arrive(f,first):
	var g=f.g
	select_current()
	if roaming and current and not g.futures.watching:return
	if current and (g.futures.watching or g.futures.running):
		if g.futures.watching:g.dawn.focus(g,int(g.futures.asked.p),2.45,-28)
		return
	if showing.ready(f):showing.recap(f)
	elif current and int(g.state.t)==int(current.start):
		opening(f)
	elif current and int(g.state.t)<int(current.start)+24:
		roaming=true
		g.toast("这份进度没有正在跟看的选择。按空格，从这里自由演化。")
	else:entrance(f,first)

func opening(f):
	var g=f.g
	g.point=34938 if current.id=="letter" else 32896
	if current.id=="letter":g.wind.open(g,78)
	else:g.day_rain.ask(g,current.id=="grain")

func entrance(f,first):
	var g=f.g
	if not first or not g.rivers.active():return
	if g.live.t>0:g.toast("按空格让时间流动。点右上角的「看一天再停」可以观察 24 小时。")

func receive(f,m):
	if current and m.has("omenOutcome") and m.omenOutcome.t==current.start and f.g.futures.asked.get("kind")=={"rain":"rain","letter":"wind","grain":"flock"}[current.id]:
		var answer=m.omenOutcome
		if answer.world==f.g.world and answer.t>=current.start and answer.end>answer.t:
			f.complete[current.id]=true
			ending=answer
			f.write_prefs()
