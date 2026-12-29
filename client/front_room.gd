extends Control
# Single play session. The same world powers the title, save shelf, pause
# screen and map. Input to the map stays blocked until the chosen world arrives.
const Dawn=preload("res://front_scenery.gd")
const Setup=preload("res://front_world.gd")
const Chapters=preload("res://front_chapters.gd")
const Gold=Color("ffda8a")
const White=Color("fff4d8")
const Soft=Color("becfda")
const Green=Color("97ebc3")
const Peach=Color("ffb391")
const Ink=Color("112438")
const Edge=Color("577483")
var g
var landscape
var sheet
var page=""
var serif
var song
var from_map=false
var world_setup=Setup.new()
var notes=preload("res://play_notes.gd").new()
var turn=preload("res://valley_watch.gd").new()
var stories=Chapters.new()
var book={}
var load_to=""
var start_clock=0
var stage=""
var minimum=0
var ready_for_play=false
var ready_at=0
var label_line
var black
var motion
var volume=60
var effect=75
var calm=false
var save_index=0
var showing_snapshots=false
var recent=0
var on_stage=false
var selected=0
var menu=[]
var note
var first_title=true
var seen={}
var back_page=""
var return_to_note=false
var manual_from_options=false
var task=""
var as_you_were=false
var complete={}
var play_test=false
var prefs=ConfigFile.new()
const SETTINGS="user://river.cfg"

func mount(host,testing):
	g=host
	play_test=testing
	if DisplayServer.get_name()!="headless" and FileAccess.file_exists("res://island.png"):
		DisplayServer.set_icon(Image.load_from_file("res://island.png"))
	name="Front"
	var layer=CanvasLayer.new()
	layer.layer=20
	g.add_child(layer)
	layer.add_child(self)
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	theme=g.hud.theme
	serif=SystemFont.new()
	serif.font_names=PackedStringArray(["Georgia","Cambria","Times New Roman","Noto Serif"])
	serif.font_weight=700
	song=SystemFont.new()
	song.font_names=PackedStringArray(["STZhongsong","SimSun","Noto Serif CJK SC","Microsoft YaHei UI"])
	song.font_weight=700
	landscape=g.put(self,Dawn.new())
	sheet=g.put(self,Control.new())
	sheet.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	sheet.mouse_filter=Control.MOUSE_FILTER_IGNORE
	black=g.put(self,ColorRect.new())
	black.color=Color("0b1c31")
	black.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	black.mouse_filter=Control.MOUSE_FILTER_IGNORE
	black.hide()
	g.hud.hide()
	if not play_test:
		prefs.load(SETTINGS)
		volume=clampi(int(prefs.get_value("audio","music",volume)),0,100)
		effect=clampi(int(prefs.get_value("audio","fx",effect)),0,100)
		calm=prefs.get_value("video","still",false)==true
		if prefs.get_value("video","full",false):g.get_window().mode=Window.MODE_FULLSCREEN
		recent=int(prefs.get_value("player","recent",0))
		complete=prefs.get_value("player","finished",{})
		seen=prefs.get_value("player","seen",{})
	if not complete is Dictionary:complete={}
	if not seen is Dictionary:seen={}
	set_sound()
	landscape.calm=calm
	wait_for("boot","正在展开河谷的地图")
	fade(.45)

func set_sound():
	g.music.volume_db=-8.0+linear_to_db(maxf(.000002,volume/100.0))
	g.fx.volume_db=-6.0+linear_to_db(maxf(.000002,effect/100.0))

func write_prefs():
	if play_test:return
	prefs.set_value("audio","music",volume)
	prefs.set_value("audio","fx",effect)
	prefs.set_value("video","still",calm)
	prefs.set_value("video","full",g.get_window().mode==Window.MODE_FULLSCREEN)
	prefs.set_value("player","recent",recent)
	prefs.set_value("player","finished",complete)
	prefs.set_value("player","seen",seen)
	if prefs.save(SETTINGS)!=OK:g.toast("没有写入显示偏好。世界仍保存在本地。",true)

func fade(duration):
	if motion and motion.is_valid():motion.kill()
	if calm:
		black.hide()
		return
	black.show()
	black.modulate.a=1.0
	motion=create_tween()
	motion.tween_property(black,"modulate:a",0,.001+duration)
	motion.tween_callback(black.hide)

func view(kind):
	show()
	page=kind
	landscape.visible=kind!="pause" and not (kind=="note" or kind in ["settings","manual","leave"] and back_page=="pause")
	if kind=="note" and notes.parent in notes.Pages:landscape.visible=true
	landscape.dim=kind not in ["home","loading"]
	landscape.queue_redraw()
	if landscape.visible:g.hud.hide()
	for item in sheet.get_children():
		sheet.remove_child(item)
		item.queue_free()
	if not landscape.visible:
		var veil=g.put(sheet,ColorRect.new())
		veil.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
		veil.color=Color("05111ea9")
	menu=[]
	selected=0
	note=null
	g.dragging=false

func at(parent,n,anchor,x,y,w,h):
	parent.add_child(n)
	n.anchor_left=anchor.x;n.anchor_right=anchor.x
	n.anchor_top=anchor.y;n.anchor_bottom=anchor.y
	n.offset_left=x;n.offset_right=x+w
	n.offset_top=y;n.offset_bottom=y+h
	return n

func artbox(n,i,scale=32):
	var tex=g.put(n,TextureRect.new())
	tex.texture=g.icon(i)
	tex.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	tex.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tex.custom_minimum_size=Vector2(scale,scale)
	tex.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	tex.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return tex

func title_font(l,font):
	l.add_theme_font_override("font",font)
	l.add_theme_color_override("font_shadow_color",Color("051123ec"))
	l.add_theme_constant_override("shadow_offset_x",2)
	l.add_theme_constant_override("shadow_offset_y",3)
	return l

func words(parent,s,sz=18,hue=White,multi=false):
	var l=g.label(parent,str(s),sz,hue,multi)
	l.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return l

func middle(parent,s,sz=18,hue=White):
	var l=words(parent,s,sz,hue)
	l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	return l

func line(parent):
	var d=g.put(parent,Control.new())
	d.custom_minimum_size.y=16
	d.draw.connect(func():Dawn.rule(d,Vector2(0,8),d.size.x,Color("d1ae68")))
	return d

func gap(parent,h,expand=false):
	var d=g.put(parent,Control.new())
	d.custom_minimum_size.y=h
	if expand:d.size_flags_vertical=SIZE_EXPAND_FILL
	d.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return d

func action(parent,text,callback,variant=0,w=0,h=48,sz=18):
	var b=g.button(parent,text,callback,w,variant)
	b.custom_minimum_size=Vector2(w,h)
	if w==0:b.size_flags_horizontal=SIZE_EXPAND_FILL
	b.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	b.add_theme_font_size_override("font_size",sz)
	b.add_theme_color_override("font_color",Ink if variant==2 else (Gold if variant==1 else White))
	b.add_theme_color_override("font_hover_color",Ink if variant==2 else Gold)
	b.add_theme_color_override("font_pressed_color",White)
	var styles=[["233d50","47687a"],["132c3d78","978556"],["ffd57f","fff0b8"],["563544","cc8064"]][variant]
	var sb=g.style(styles[0],styles[1],6,7)
	if variant==2:
		sb.shadow_color=Color("804527")
		sb.shadow_size=2
		sb.shadow_offset=Vector2(0,3)
	b.add_theme_stylebox_override("normal",sb)
	b.add_theme_stylebox_override("hover",g.style("ffe6a5" if variant==2 else "365268","ffe89d",6,7))
	b.add_theme_stylebox_override("pressed",g.style("20435b","ffd990",6,7))
	return b

func box(w,h,x=0,y=0):
	var outer=at(sheet,PanelContainer.new(),Vector2(.5,.5),x-w/2.,y-h/2.,w,h)
	var panel=g.style("10263af9","98835b",6,28)
	panel.shadow_size=18
	panel.shadow_color=Color("04142c80")
	panel.set_border_width_all(2)
	outer.add_theme_stylebox_override("panel",panel)
	outer.draw.connect(func():
		outer.draw_rect(Rect2(Vector2(7,7),outer.size-Vector2(14,14)),Color("456070"),false,1)
		Dawn.brackets(outer,Rect2(Vector2(7,7),outer.size-Vector2(14,14)),Gold))
	return g.col(outer,11)

func head(panel,which,title,tag,back):
	var row=g.row(panel,15)
	artbox(row,which,42)
	title_font(words(row,title,30,Gold),song)
	var info=words(row,tag,16,Soft)
	info.size_flags_horizontal=SIZE_EXPAND_FILL
	action(row,"‹   返回",back,0,108,40,16)
	line(panel)

func crest(parent):
	var ornament=g.put(parent,Control.new())
	ornament.custom_minimum_size.y=65
	ornament.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ornament.draw.connect(func():
		var x=roundf(ornament.size.x*.5)
		ornament.draw_texture_rect(g.icon(0),Rect2(x-32,0,64,64),false)
		for d in [-1,1]:
			Dawn.knot(ornament,Vector2(x+45*d,31),5,Gold)
			ornament.draw_line(Vector2(x+57*d,31),Vector2(x+145*d,31),Color("ddb473"),1)
			Dawn.knot(ornament,Vector2(x+148*d,31),3,Gold))
	var nameplate=title_font(middle(parent,"GENESIS",78,Gold),serif)
	nameplate.add_theme_color_override("font_outline_color",Color("3a2934"))
	nameplate.add_theme_constant_override("outline_size",4)
	nameplate.add_theme_color_override("font_shadow_color",Color("060f23"))
	nameplate.add_theme_constant_override("shadow_offset_y",5)
	var by=title_font(middle(parent,"河  谷  纪  元",32,White),song)
	by.add_theme_constant_override("outline_size",4)
	by.add_theme_color_override("font_outline_color",Color("102138"))

func hover(i):
	if i<0 or i>=menu.size():return
	selected=i
	for n in menu:
		n[0].add_theme_color_override("font_color",Gold if n==menu[i] else White)
		n[0].queue_redraw()
	if note:note.text=menu[i][1]

func entry(panel,text,hint,callback):
	var i=menu.size()
	var b=g.button(panel,text,callback)
	menu.append([b,hint,callback])
	b.name="Option"+str(i)
	b.custom_minimum_size.y=54
	b.add_theme_font_size_override("font_size",24)
	b.add_theme_color_override("font_hover_color",Gold)
	b.add_theme_color_override("font_pressed_color",Green)
	b.add_theme_constant_override("outline_size",5)
	b.add_theme_color_override("font_outline_color",Color("071827d9"))
	for style in ["normal","hover","pressed"]:b.add_theme_stylebox_override(style,StyleBoxEmpty.new())
	b.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	b.mouse_entered.connect(func():hover(i))
	var plume=g.put(b,Control.new())
	plume.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	plume.mouse_filter=Control.MOUSE_FILTER_IGNORE
	b.draw.connect(plume.queue_redraw)
	# Render the panel behind the letters, not over the text.
	plume.show_behind_parent=true
	plume.draw.connect(func():
		if selected!=i:return
		var mid=plume.size/2
		var inside=Rect2(40,1,plume.size.x-80,plume.size.y-2)
		plume.draw_style_box(g.style("11273fe1","b69a61",4,0),inside)
		Dawn.brackets(plume,inside,Color("e3b872"))
		for side in [-1,1]:
			var p=mid+Vector2(side*114,0)
			Dawn.knot(plume,p,7,Gold)
			Dawn.knot(plume,p,4,Ink)
			Dawn.knot(plume,p,2,Gold))
	return b

func wild_start():
	return not g.past and g.rivers.active() and g.state.river.play=="sandbox" and g.state.river.map in ["origin","empty"] and g.state.get("population",{}).get("human",0)==0

func seek_life():
	if g.state.people:g.select_person(int(g.state.people[0][0]))
	else:g.open_panel("生命")

func directory():
	var s=g.state
	g.busy_label.text="我的世界"
	g.line(str(s.title),Gold,22)
	var mode="河谷故事" if stories.current else (g.rivers.mode() if g.rivers.active() else "经典开局")
	g.line("世界 %03d    ·    %s    ·    种子 %d"%[int(g.world),mode,int(s.seed)],Soft,16)
	if s.get("origin") and s.origin.source.get("world"):
		g.line("从世界 %03d 的%s分出来。" % [s.origin.source.world,g.book.stamp(s.origin.source.t)],Green,16)
	action(g.body,"保存这一刻的快照",func():g.invoke("save");g.close_panel(),2)
	action(g.body,"存档与快照    ›",func():browse("files"))
	if wild_start():
		action(g.body,"找到身边的生命    ›" if s.people else "带来第一批生命    ›",seek_life)
	elif g.rivers.active():
		var b=action(g.body,("时代之争" if g.rivers.competitive() else "居民学会了什么？")+"    ›",g.rivers.summary_open)
		b.tooltip_text="查看文明竞争" if g.rivers.competitive() else "打开演化手记"
	line(g.body)
	g.line("开始另一段旅程",Gold,18)
	var bar=g.row(g.body,10)
	action(bar,"开辟世界",func():browse("new"),0,0,46,17)
	action(bar,"河谷故事",func():browse("tales"),0,0,46,17)
	action(g.body,"故事工坊   ·   导入剧本",func():g.open_panel("故事"),0,0,44,17)
	g.dawn.launcher(g)
	action(g.body,"经典开局与更多选项    ›",func():g.open_panel("经典开局"),1,0,44,16)

func browse(route):
	if visible or g.past or not g.online:return
	g.close_panel()
	pause_game()
	from_map=true
	task=route

func back_from_browser():
	if not from_map:
		home()
		return
	from_map=false
	if stories.current:stories.select_current()
	resume_game()

func home():
	if g.online and not g.status.get("paused",true) and not g.status.get("idle"):g.send("stopAtMenu")
	from_map=false
	load_to=""
	back_page=""
	on_stage=false
	view("home")
	var stack=at(sheet,VBoxContainer.new(),Vector2(.207,.5),-209,-345,418,690)
	stack.add_theme_constant_override("separation",0)
	stack.alignment=BoxContainer.ALIGNMENT_CENTER
	crest(stack)
	gap(stack,36)
	var menu_labels=g.col(stack,3)
	var cont=str(g.live.title)+"    ·    "+g.book.stamp(g.live.t)
	var choice=(recent==g.world or int(g.live.t)>0) and not g.live.is_empty()
	if choice:entry(menu_labels,"继续旅程",cont,func():enter_current())
	entry(menu_labels,"河谷故事","初次来访，建议从「三份口粮」开始",func():stories.choose(self))
	entry(menu_labels,"开辟世界","选择河川、气候和你要守护的文明",func():world_setup.open(self))
	entry(menu_labels,"载入世界","翻一翻过去的世界和留下的足迹",func():shelf())
	entry(menu_labels,"游戏设置","画面、音乐、音效和操作说明",func():settings("home"))
	entry(menu_labels,"退出游戏","进度留在本机，随时可以回来",func():leave("home"))
	gap(stack,18)
	note=title_font(middle(stack,"",16,White),g.ui_font)
	note.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	hover(0)
	var aux=at(sheet,HBoxContainer.new(),Vector2(1,1),-448,-65,418,37)
	aux.alignment=BoxContainer.ALIGNMENT_END
	var key=words(aux,"F8   试玩笔记     ·     F11   全屏     ·     方向键选择    回车确认",14,Color("dae1d9"))
	title_font(key,g.ui_font)
	var badge=at(sheet,HBoxContainer.new(),Vector2(0,1),30,-65,376,37)
	title_font(words(badge,"GENESIS    /    河谷纪元     ·     试玩版 2.1",14,Color("e1d9bb")),g.ui_font)
	if first_title:
		first_title=false
		if not calm:
			stack.modulate.a=0
			create_tween().tween_property(stack,"modulate:a",1.0,.44)

func wait_for(to,display):
	load_to=to
	start_clock=Time.get_ticks_msec()
	minimum=start_clock+(250 if calm else 760)
	ready_for_play=false
	stage=display
	view("loading")
	var panel=at(sheet,VBoxContainer.new(),Vector2(.207,.5),-220,-214,440,428)
	panel.alignment=BoxContainer.ALIGNMENT_CENTER
	panel.add_theme_constant_override("separation",1)
	crest(panel)
	gap(panel,48)
	label_line=title_font(middle(panel,stage,21),g.ui_font)
	gap(panel,18)
	var hour=g.put(panel,Control.new())
	hour.custom_minimum_size.y=20
	hour.draw.connect(func():
		var pos=hour.size*.5
		var t=Time.get_ticks_msec()/1000.0
		for i in range(-4,5):
			var progress=1 if ready_for_play else (.5+.5*sin(i*.76-t*6.))
			Dawn.knot(hour,pos+Vector2(23*i,0),5 if progress>.74 else 3,Color(Gold,.28+.72*progress))
			if progress>.75:Dawn.knot(hour,pos+Vector2(23*i,0),2,Ink))

func done():
	if page!="loading":return
	ready_for_play=true
	ready_at=Time.get_ticks_msec()
	if is_instance_valid(label_line) and load_to!="boot":label_line.text="河谷已苏醒"

func _process(_dt):
	if not visible and on_stage and is_instance_valid(g) and not g.state.is_empty():
		stories.showing.update(self,_dt)
		turn.update(self)
	if page=="loading":
		var now=Time.get_ticks_msec()
		if ready_for_play and now>=minimum:
			if load_to=="boot":home()
			else:play()
			return
		if now-start_clock>16000 and not ready_for_play and not sheet.has_node("Retry"):
			label_line.text="仍在等候河谷的消息"
			var retry=at(sheet,HBoxContainer.new(),Vector2(.207,.5),-141,177,282,46)
			retry.name="Retry"
			action(retry,"重新同步",func():
				if g.online:g.send("sync")
				else:g.connect_core(),0)
			action(retry,"退出",func():g.shutdown(),0)
		if is_instance_valid(label_line):label_line.get_parent().get_child(-1).queue_redraw()

func enter_current():
	wait_for("continue","正在回到"+str(g.live.title).left(11))
	if g.status.get("idle",0):
		g.send("stopAtMenu")
	else:done()

func begin(command,params,display):
	if g.status.get("busy",false):
		return problem("还有一封回信在路上","等居民收到答复后，再切换世界。")
	if not g.online:return problem("还没有接上世界","稍后重新打开这份存档。")
	wait_for("world",display)
	g.send(command,params)

func play():
	from_map=false
	if g.futures.held:g.futures.stop(g)
	var first=load_to=="world" or recent!=g.world
	load_to=""
	ready_for_play=false
	recent=g.world
	if stories.current:seen[stories.current.id]=g.world
	write_prefs()
	page=""
	landscape.hide()
	g.notice.hide()
	g.notice_time=0.0
	g.hud.show()
	g.close_panel()
	g.update_clock()
	g.render()
	on_stage=true
	hide()
	# Map and controls are live as soon as they become visible.
	if first:g.follow=false
	turn.arrive(self,first)
	stories.arrive(self,first)

func problem(title,reason):
	task=""
	load_to=""
	view("error")
	var panel=box(600,330)
	middle(panel,title,25,Gold)
	line(panel)
	words(panel,reason,18,White,true)
	gap(panel,8,true)
	if not g.live.is_empty():action(panel,"回到标题",home,2)
	else:action(panel,"退出并检查启动器",func():g.shutdown(1),2)

func receive(m):
	turn.receive(m)
	if m.get("info","")=="快照已保存" and task=="snapshot":
		task=""
		label_line.text="快照已保存    ·    "+g.book.stamp(g.live.t)
	if m.has("harbor") and page=="loading" and load_to=="continue":done()
	if m.has("library") and page=="library":
		book=m.library
		print_library()
	if m.has("startingValley") and page=="world":world_setup.receive(self,m.startingValley)
	if m.has("error") and visible and page in ["world","loading","library","pause","leave","note","settings","manual"]:problem("这一步没能完成",m.error)
	if m.has("harbor") and page in ["pause","leave","settings","manual","note"]:
		var target=task
		task=""
		if target=="title":home()
		elif target=="exit":g.shutdown()
		elif target=="pause":
			if is_instance_valid(label_line):label_line.text="已自动保存    ·    "+g.book.stamp(g.live.t)
		elif target=="resume":resume_game()
		elif target=="files":shelf()
		elif target=="new":world_setup.open(self)
		elif target=="tales":stories.choose(self)
	if page=="loading" and m.has("base"):
		if load_to in ["boot","world","continue"]:done()
	if m.has("omenOutcome"):stories.receive(self,m)

func shelf():
	save_index=0
	view("library")
	middle(box(430,110),"正在翻开世界年表……",22,Gold)
	g.send("list")

func print_library(snap=false):
	showing_snapshots=snap
	view("library")
	var holder=box(904,742)
	head(holder,3,"载入世界","每一局都会单独保存",back_from_browser)
	var tabs=g.row(holder,8)
	action(tabs,"所有世界   "+str(book.worlds.size()),func():save_index=0;print_library(),0 if snap else 2)
	action(tabs,"当前世界的快照   "+str(book.saves.size()),func():save_index=0;print_library(true),2 if snap else 0)
	var all=book.saves if snap else book.worlds.duplicate()
	if not snap:
		for i in all.size():
			if all[i].id==g.world:
				all.push_front(all.pop_at(i))
				break
	words(holder,"快照会另开分支，原世界保留。故事分支从这一刻开始自由演化。" if snap else "浅金色标出上次停留的世界。打开后时间暂停。",16,Soft)
	var per=6
	var first=save_index*per
	if not all:middle(holder,"还没留下手动快照。游玩时按 Esc 就能留下一份。",18,White)
	for i in range(first,mini(first+per,all.size())):
		var item=all[i]
		var row=g.row(holder,17)
		var t=item.t if snap else item.hour
		var current=not snap and item.id==g.world
		var art=artbox(row,3 if snap else (0 if current else 8),45)
		var path=""
		if item.get("ribbon"):
			var ribbon=item.ribbon
			var ix=["flock","rain","wind"].find(ribbon.get("kind"))
			if ix>=0:
				art.texture=stories.icon(self,ix)
				path=(["送了粮","下了雨","寄了信"][ix] if ribbon.cast else "选择旁观")
				if ribbon.get("name"):path+=" · "+str(ribbon.name)
				var dt=int(t-ribbon.start)
				if dt>=0 and dt<24:path+="   %d / 24 小时"%dt
				elif dt==24:path+="   已到翌日"
		var group=g.col(row,2)
		group.size_flags_horizontal=SIZE_EXPAND_FILL
		var v=words(group,item.title+("     ·     "+path if path else ""),20,Gold if current else White)
		v.clip_text=true
		v.tooltip_text=v.text
		words(group,("第 %d 份快照"%item.id if snap else "世界 %03d"%item.id)+"     ·     "+g.book.stamp(t)+("    ·    上次停留" if current else ""),15,Soft)
		action(row,"从这里分支" if snap else ("继续" if current else "载入"),func():
			if current:enter_current()
			else:begin("restore" if snap else "open",{"id":int(item.id)},"正在展开"+item.title.left(11)),2 if current else 0,142,52,17)
		if i!=mini(first+per,all.size())-1:
			var ribbon=g.put(holder,ColorRect.new())
			ribbon.custom_minimum_size.y=1
			ribbon.color=Color("334a59")
	gap(holder,1,true)
	var foot=g.row(holder,20)
	var pages=maxi(1,ceili(all.size()/float(per)))
	action(foot,"‹   上一页",func():save_index-=1;print_library(snap),0,135,43,16).disabled=save_index==0
	middle(foot,"%d    /    %d"%[save_index+1,pages],17,Soft).size_flags_horizontal=SIZE_EXPAND_FILL
	action(foot,"下一页   ›",func():save_index+=1;print_library(snap),0,135,43,16).disabled=save_index>=pages-1

func pause_game():
	if g.state.is_empty():return
	if visible and page=="pause":resume_game();return
	if visible:return
	as_you_were=not g.status.paused
	task="pause"
	g.send("stopAtMenu")
	pause_view()

func pause_view():
	view("pause")
	var panel=box(498,732)
	gap(panel,1)
	title_font(middle(panel,g.live.title.left(14),30,Gold),song)
	middle(panel,"%s   ·   %s季   ·   %d 人"%[g.book.stamp(g.live.t),g.live.season,g.live.get("population",{}).get("human",g.live.people.size())],17)
	line(panel)
	action(panel,"返回河谷",resume_game,2,0,53,20)
	action(panel,"留下快照",func():
		if task or not g.online:return
		task="snapshot"
		label_line.text="正在将此刻单独记下……"
		g.send("save"))
	var pair=g.row(panel,10)
	action(pair,"操作手册    F1",func():manual("pause"))
	action(pair,"试玩笔记    F8" if not notes.draft.strip_edges() else "继续写笔记    F8",func():notes.open(self),1)
	action(panel,"游戏设置",func():settings("pause"))
	action(panel,"世界规则与 AI 预算",func():
		as_you_were=false
		task=""
		uncover()
		g.open_panel("设置"))
	line(panel)
	action(panel,"保存并回到标题",func():depart("title"))
	action(panel,"保存并退出",func():leave("pause"),1)
	label_line=middle(panel,("正在保存进度……" if task else "已自动保存    ·    "+g.book.stamp(g.live.t)),16,Green)
	if g.status.busy:words(panel,"仍在等待 AI 回信。",15,Peach)

func uncover():
	page=""
	g.hud.show()
	hide()
	g.dragging=false
	g.render()

func resume_game():
	if task=="pause":
		task="resume"
		return
	if task:return
	uncover()
	if as_you_were and g.status.paused:g.send("pause")

func depart(what):
	if task in ["snapshot","exit","title","new","files","tales"]:return
	task=what
	if is_instance_valid(label_line):label_line.text="正在保存进度……"
	if not g.online:
		task=""
		problem("暂时无法保存","连接已断开。最近一次写入的进度仍在，重新连接后再试。")
		return
	g.send("stopAtMenu")

func protect_draft():
	if not notes.draft.strip_edges():return false
	if page in ["loading","leave"] or task in ["title","exit","snapshot","new","tales","files","resume"]:return true
	var editing=page=="note"
	if not visible:pause_game()
	leave("pause" if on_stage and not g.status.get("idle",0) else "home",editing)
	return true

func leave(from,editing=false):
	return_to_note=editing
	back_page=from
	view("leave")
	var pending=not notes.draft.strip_edges().is_empty()
	var panel=box(613,376) if pending else box(524,322)
	title_font(middle(panel,"要离开河谷吗？",29,Gold),song)
	line(panel)
	var text="下次回来，可以从上次停下的地方继续。"
	if pending:text=("这条笔记和附图尚未保存。\n「" if notes.attached else "还有一条试玩笔记没有保存。\n「")+notes.draft.strip_edges().replace("\n"," ").left(33)+("…" if notes.draft.strip_edges().length()>33 else "")+"」"
	elif g.status.get("idle",0) and from=="home":text="你设定的挂机计划会继续运行。"
	elif g.status.busy:text="回信还在路上。当前进度会保留，回信可能稍后到达。"
	var info=words(panel,text,18,White,true)
	info.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	gap(panel,1,true)
	label_line=middle(panel,"",15,Soft)
	var row=g.row(panel,12)
	action(row,"返回笔记" if editing else "再待一会儿",go_back)
	if pending:
		action(row,"放弃笔记并退出",func():finish_leave(from),1)
		action(row,"保存笔记并退出",func():
			if not notes.append():
				label_line.text="笔记写入失败，草稿仍在。请返回复制文字或重试。"
				label_line.add_theme_color_override("font_color",Peach)
				return
			notes.draft=""
			finish_leave(from),2)
	else:action(row,"退出游戏",func():finish_leave(from),2)

func finish_leave(from):
	write_prefs()
	if from=="home" or not g.online:g.shutdown()
	else:depart("exit")

func volume_row(panel,title,v,track):
	var row=g.row(panel,20)
	words(row,title,19,White).custom_minimum_size.x=133
	var dial=g.put(row,HSlider.new())
	dial.min_value=0;dial.max_value=100
	dial.value=v
	dial.size_flags_horizontal=SIZE_EXPAND_FILL
	dial.custom_minimum_size.y=48
	var readout=middle(row,"%d%%"%v,18,Gold)
	readout.custom_minimum_size.x=66
	dial.value_changed.connect(func(z):
		if track:volume=int(z)
		else:effect=int(z)
		readout.text="%d%%"%z
		set_sound())
	dial.drag_ended.connect(func(changed):
		if changed:
			write_prefs()
			if not track:g.sound("click"))

func settings(from):
	back_page=from
	view("settings")
	var panel=box(740,631)
	head(panel,4,"游戏设置","",go_back)
	words(panel,"画面",18,Gold)
	var row=g.row(panel,10)
	action(row,"窗口" if g.get_window().mode==Window.MODE_FULLSCREEN else "全屏   F11",func():g.fullscreen();settings(from))
	action(row,"标题动效    "+("关" if calm else "开"),func():
		calm=not calm
		landscape.calm=calm
		write_prefs()
		settings(from))
	gap(panel,6)
	words(panel,"声音",18,Gold)
	volume_row(panel,"背景音乐",volume,true)
	volume_row(panel,"游戏音效",effect,false)
	line(panel)
	words(panel,"每小时自动保存。开新局时可以单独选择是否联网。AI 费用和可用额度可在局内的「世界规则与 AI 预算」查看。",17,Soft,true)
	gap(panel,2,true)
	var lower=g.row(panel,12)
	action(lower,"操作手册",func():manual(from,true))
	action(lower,"完成",go_back,2)

func manual(from,via_settings=false):
	manual_from_options=via_settings
	back_page=from
	view("manual")
	var panel=box(842,738)
	head(panel,3,"河谷手册","",go_back)
	for row in [
		[5,"看一看","按住鼠标左键拖动，滚轮缩放。点居民看他正做什么，点小地图可以去远处。"],
		[1,"让一天过去","空格暂停或继续。点上方倍速加快时间，旁边的按钮只走一小时。"],
		[6,"施展神迹","从「创世」选神迹，在地图选择落点。可以先预演，决定要不要让它发生。"],
		[9,"看看他们学会了什么","在「演化」点开手稿。居民会交流，也会拒绝一份新提议。写下来的办法未必有用。"],
		[3,"回头看看","点「编年史」看粮从哪里来、谁还饿着。回放时点「返回实况」就能回到当下。"],
		[4,"停在这里","Esc 先收起面板，再按一次暂停游戏。F11 全屏。想记下此时发生的事，可以按 F8。"]
	]:
		var strip=g.row(panel,18)
		artbox(strip,row[0],48)
		var copy=g.col(strip,3)
		copy.size_flags_horizontal=SIZE_EXPAND_FILL
		words(copy,row[1],19,Gold)
		words(copy,row[2],17,White,true)
	gap(panel,1,true)
	action(panel,"记住了",go_back,2)

func go_back():
	if task in ["exit","title","snapshot"]:return
	if page=="home":
		leave("home")
		return
	if page=="leave" and return_to_note:notes.show_pad(self);return
	if page=="manual" and manual_from_options:settings(back_page);return
	if page=="note":notes.back(self);return
	if page=="pause":
		resume_game()
		return
	if page=="loading":return
	if page in ["stories","world","library"]:back_from_browser();return
	if page in ["leave","settings","manual"] and back_page=="pause":pause_view()
	else:home()

func input(e):
	if e is InputEventKey and e.pressed and not e.echo and (not visible or page=="pause" or (e.keycode==KEY_F8 and page in notes.Pages)) and e.keycode in [KEY_F1,KEY_F8] and not g.state.is_empty():
		if e.keycode==KEY_F1:
			g.get_viewport().set_input_as_handled()
			if not visible:pause_game()
			if task=="" or task=="pause":manual("pause")
			return true
		g.get_viewport().set_input_as_handled()
		notes.open(self)
		return true
	if not visible:return false
	if not e is InputEventKey or not e.pressed:return true
	if not e.echo:
		if page=="note" and e.keycode in [KEY_ENTER,KEY_KP_ENTER] and e.ctrl_pressed:
			notes.save(self)
		elif e.keycode==KEY_F11:
			g.fullscreen()
			if page=="settings":settings(back_page)
		elif e.keycode==KEY_ESCAPE:go_back()
		elif page=="home":
			if e.keycode in [KEY_W,KEY_UP]:hover(posmod(selected-1,menu.size()))
			elif e.keycode in [KEY_S,KEY_DOWN]:hover((selected+1)%menu.size())
			elif e.keycode in [KEY_ENTER,KEY_KP_ENTER,KEY_SPACE]:
				g.sound("click")
				menu[selected][2].call()
		elif e.keycode in [KEY_ENTER,KEY_SPACE] and page=="pause":resume_game()
		elif e.keycode in [KEY_ENTER,KEY_KP_ENTER] and page=="world" and not g.get_viewport().gui_get_focus_owner() is LineEdit:world_setup.go(self)
		else:return true
		g.get_viewport().set_input_as_handled()
	return true
