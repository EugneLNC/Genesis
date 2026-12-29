extends RefCounted
# One optional day at a time. Everything here comes from the visible map and
# counters already sent to players. No hidden plans or resident memories.
var card
var title
var words
var image
var action
var replay
var corner
var go
var done
var guide
var world=-1
var unrolled=false
var first={}
var result={}
var next_end=-1
var pending=false
var last_face=""

func attach(f):
	var g=f.g
	card=g.panel(Vector2(.5,1),-426,-277,852,133,14)
	card.hide()
	var dark=g.style("102639fa","af9869",12,16)
	dark.shadow_size=9
	dark.shadow_color=Color("0c233972")
	card.add_theme_stylebox_override("panel",dark)
	var row=g.row(card,16)
	image=f.artbox(row,0,57)
	var text=g.col(row,4)
	text.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	title=f.words(text,"",21,f.Gold)
	title.clip_text=true
	words=f.words(text,"",17,f.White,true)
	var actions=g.col(row,7)
	actions.custom_minimum_size.x=153
	go=f.action(actions,"看完第一天",func():begin(f),2,153,46,18)
	replay=f.action(actions,"看村民的足迹",func():
		unrolled=false
		if g.live.river.map=="origin" and result.get("sprout"):g.select_person(int(result.sprout[0]))
		elif g.live.river.map=="empty" and not g.state.population.human:g.open_panel("生命")
		else:g.daybook.request(g),0,153,40,16)
	guide=f.action(actions,"操作手册",func():
		f.pause_game()
		f.manual("pause"),0,153,40,16)
	done=g.rivers.small(row,"×",func():unrolled=false,34,0)
	done.size_flags_vertical=Control.SIZE_SHRINK_BEGIN
	done.tooltip_text="收起。右上角可以再打开。"
	corner=g.panel(Vector2(1,0),-228,107,206,50,5)
	corner.hide()
	action=g.button(corner,"",func():choose(f),0,1,10)
	action.icon_alignment=HORIZONTAL_ALIGNMENT_LEFT
	action.add_theme_constant_override("icon_max_width",29)
	action.add_theme_font_size_override("font_size",16)
	action.add_theme_color_override("font_color",f.Gold)
	action.tooltip_text="看一天，或让世界连续运转"

func fit(g):
	var dim=g.get_viewport_rect().size
	var room=Rect2(304,204,dim.x-408,dim.y-518)
	if g.state.stores.size()<2:
		var single=int(g.state.stores[0]) if g.state.stores else (int(g.state.bulletin.p) if g.state.get("bulletin") else 32896)
		g.focus_pt=g.pos_of(single)
		g.zoom=2.18 if g.state.stores else 2.52
		if g.state.river.map=="origin":
			g.zoom=3.48
			if g.state.people:g.focus_pt=g.pos_of(g.state.people[0][1])
		g.focus_pt+=(dim*.5-Vector2(dim.x*.5,room.get_center().y))/(g.zoom*16)
	else:
		var lo=Vector2(256,256)
		var hi=Vector2.ZERO
		for p in g.state.stores:
			var a=g.pos_of(p)
			lo=lo.min(a)
			hi=hi.max(a)
		var span=hi-lo+Vector2(7,4)
		g.zoom=clampf(minf(room.size.x/span.x,room.size.y/span.y)/16.,.55,2.5)
		g.focus_pt=(lo+hi)*.5+(dim*.5-room.get_center())/(g.zoom*16)
	g.follow=false
	g.render()

func arrive(f,opening):
	var g=f.g
	if not card:attach(f)
	corner.hide()
	card.hide()
	if world!=g.world:
		world=g.world
		next_end=-1
		pending=false
		first={}
		result={}
		last_face=""
		unrolled=g.live.t==0 and not f.stories.current
	if opening and not f.stories.current and not g.past and g.rivers.active() and g.state.t==0:fit(g)

func remark(g):
	var s=g.live
	var pop=s.get("population",{})
	var groups={}
	var sprout=[]
	if s.river.map=="origin":
		for p in s.people:
			if p[2]=="sprout":
				sprout=p.duplicate()
				break
	for v in (s.society.get("groups",[]) if s.get("society") else []):
		groups[str(v.id)]={"name":v.name,"stock":int(v.stock),"p":v.p}
	return {"n":int(pop.get("human",0)),"food":int(pop.get("stock",0)),"hungry":int(pop.get("hungry",0)),
		"writes":int(s.river.get("schools",0)),"tried":int(s.river.get("tried",0)),"t":int(s.t),"groups":groups,"sprout":sprout}

func begin(f):
	var g=f.g
	if pending or not g.online:return
	if not g.status.paused:return
	if g.status.get("dayEnd"):
		unrolled=false
		g.send("pause")
		return
	first=remark(g)
	next_end=first.t+24
	pending=true
	result={}
	last_face=""
	g.send("watchDay",{"fid":int(g.live.fid)})

func choose(f):
	var g=f.g
	if not g.status.paused:
		if g.status.get("dayEnd"):g.send("freeTime")
		return
	if g.status.get("dayEnd"):begin(f)
	else:
		unrolled=true
		last_face=""

func receive(m):
	if m.has("dayEnd"):
		pending=false
		unrolled=false
	if pending and m.has("error"):
		pending=false
		next_end=-1
		first={}

func ending(f):
	var g=f.g
	go.text="再看一天"
	replay.text="看村民的足迹"
	if g.live.river.map=="origin" and first.sprout and not result.n:
		var old=first.sprout
		var now=result.sprout
		image.texture=g.icon(7)
		var same=now and old[0]==now[0] and old[6]==now[6]
		title.text=old[3]+"的一天"
		if same:
			var distance=roundi(g.pos_of(old[1]).distance_to(g.pos_of(now[1])))
			words.text=("此刻，它在出发的那一格，" if not distance else "它现在离出发的地方约 %d 格，"%distance)+"正在"+str(now[5])+"。"
		else:words.text="这一天结束时，已经看不到它的身影了。时间仍会往前走。"
		replay.text="去看"+str(old[3]).left(5)
		replay.visible=same
		guide.visible=not same
		return
	if not first.n and not result.n and g.live.river.map=="empty":
		image.texture=g.icon(0)
		title.text="荒野又过了一天"
		words.text="还没有人在这里定居。可以让各种生命先来试一试，也可以换一个位置，看那里的土地适合谁。"
		replay.text="带来生命"
		replay.show()
		guide.hide()
		return
	var count=result.n-first.n
	title.text="一天过去，人口从 %d 人变成了 %d 人"%[first.n,result.n] if count else "一天过去了    ·    村民 %d 人"%result.n
	var note=""
	var town=""
	var shift=0
	for key in first.groups:
		var before=first.groups[key]
		var after=result.groups.get(key)
		if not after or before.name!=after.name:continue
		var change=after.stock-before.stock
		if absi(change)>absi(shift):
			shift=change
			town="%s的粮仓从 %d 份变成了 %d 份。"%[after.name,before.stock,after.stock]
	if town:note=town
	elif first.food!=result.food:note="仓里的粮从 %d 份变成了 %d 份。"%[first.food,result.food]
	elif first.food:note="粮仓里仍有 %d 份粮。"%result.food
	if result.n:note+=("眼下有 %d 人挨饿。"%result.hungry if result.hungry else "眼下没有人挨饿。")
	if result.writes>first.writes:
		note+="他们写下了 %d 份新手稿，点「演化」可以翻阅。"%(result.writes-first.writes)
	elif result.tried>first.tried:note+="这一天，村民试了 %d 次手稿里的办法。"%(result.tried-first.tried)
	elif not note:note="还没有人在这里定居。打开「生命」可以为这片土地带来新居民。"
	words.text=note
	image.texture=g.icon(3)
	replay.visible=first.n+result.n>0
	guide.visible=not replay.visible

func invitation(f):
	var g=f.g
	var b=g.live.get("bulletin")
	title.text=str(b.title) if b else "河谷的一天"
	words.text=str(b.body).left(84) if b else "按空格让时间流动，点居民看他在忙什么，按 Esc 暂停或存档。"
	if g.rivers.competitive():
		var chosen=g.state.river.guard
		if chosen:title.text="守护"+g.clan_name(chosen)+"    ·    "+g.rivers.mode()
	elif g.live.river.map=="origin":words.text+=" 先看看它怎么找吃的。"
	if g.live.river.map=="empty":words.text+=" 点「生命」让这里热闹起来。"
	go.text="看完第一天" if not g.live.t else "看一天再停"
	image.texture=g.icon(0)
	replay.text="看村民的足迹"
	replay.visible=g.live.t>0 and g.state.population.human>0
	guide.visible=not replay.visible

func update(f):
	if not card:return
	var pane=content(f)
	card.visible=pane==1
	corner.visible=pane==2

func content(f):
	var g=f.g
	if world!=g.world or not g.rivers.active() or g.past:return 0
	var clock=g.status.get("dayEnd")
	var t=int(g.live.t)
	if first and not pending and not clock:
		if t==next_end and g.status.paused and not result:
			result=remark(g)
			unrolled=true
			last_face=""
		elif t!=next_end:
			first={}
			result={}
			unrolled=false
	if f.stories.current and t<=f.stories.current.start+24:return 0
	if g.page or g.story_banner.visible or g.futures.watching or g.futures.running or g.status.get("idle") or g.status.get("rainEnd") or g.status.get("letterEnd") or g.state.river.choice:return 0
	if not g.status.paused:unrolled=false
	if clock:
		action.text=("继续观察" if g.status.paused else "改为连续")+"   ·   余 %d 时"%int(clock-t)
		action.tooltip_text="接着看到约定的时刻" if g.status.paused else "不再自动暂停，让时间一直走"
		return 2
	if not g.status.paused:return 0
	if unrolled and not g.notice.visible:
		var face=str(t)+("result" if result else "opening")
		if face!=last_face:
			last_face=face
			if result:ending(f)
			else:invitation(f)
		go.disabled=pending
		return 1
	else:
		action.text="重读今天" if result else "看一天再停" if t else "第一天"
		action.tooltip_text="从这里开始，观察 24 小时"
		return 2
