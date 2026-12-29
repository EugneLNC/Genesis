extends Node2D
const Terrain = preload("res://terrain.gd")
const MapView = preload("res://map_view.gd")
var map_view=MapView.new()
var front
var play_checks
var storage_panel=preload("res://storage.gd").new()
var lessons=preload("res://apprentice.gd").new()
var daybook=preload("res://daybook.gd").new()
var album=preload("res://valley_album.gd").new()
var book=preload("res://river_book.gd").new()
var settlements=preload("res://settlement_map.gd").new()
var day_rain=preload("res://rain_day.gd").new()
var futures=preload("res://omen_future.gd").new()
var wind=preload("res://wind.gd").new()
var omens=preload("res://omens.gd").new()
var rivers=preload("res://rivers.gd").new()
var lifeline=preload("res://lifeledger.gd").new()
var live_zones=""
var errors=[]
var parse_time=0
var view_time=0
var last_draw=0
var dawn=preload("res://dawn.gd").new()
var daily=preload("res://decision_show.gd").new()
var notes_book=preload("res://days_book.gd").new()
var choice_lens=preload("res://choice_lens.gd").new()
var intentions=preload("res://intentions.gd").new()
var crystal=preload("res://glass_rain.gd").new()
var ink=preload("res://letter_lens.gd").new()
var theatre=preload("res://river_show.gd").new()
var dawn_checks
var river_checks=preload("res://rivers_checks.gd").new()
const GOLD = Color("ffda81")
const LIGHT = Color("fff5dc")
const MINT = Color("87e2c2")
const DIM = Color("b1c9d2")
var land = Terrain.new()
var road_layer=Node2D.new()
var near_roads=false
var peer = StreamPeerTCP.new()
var args = OS.get_cmdline_user_args()
var packet = PackedByteArray()
var reader=preload("res://frame_reader.gd").new()
var seq = 0
var online = false
var closed = false
var reconnect = 0.0
var world = 0
var state = {}
var live = {}
var status = {}
var past = false
var origin = {}
var motion = 1.0
var focus_pt = Vector2(132,128)
var zoom = 2.5
var point = 32896
var selected = 0
var craft_query={}
var craft_last=-1
var society_tab="部族"
var society_query={}
var civic_overlay=false
const CLAN_COLORS=[Color("ffca66"),Color("63e9e0"),Color("ff8fa4"),Color("cca0ff"),Color("a8e975"),Color("90b9ff")]
var dragging = false
var moved = 0.0
var hud = Control.new()
var ui_font = SystemFont.new()
var time_label: Label
var title_btn: Button
var count_btn: Button
var play_btn: Button
var speed_btn: Button
var map_widget: TextureRect
var minimarker: Control
var coord: Label
var notice: Label
var notice_time = 0.0
var card: PanelContainer
var body: VBoxContainer
var page = ""
var bars = []
var dock: PanelContainer
var bypass: Button
var draft = ""
var script_text = ""
var peach_script=""
var river_script=""
var story_banner: Label
var progress_label: Label
var bursts=[]
var protect = true
var wish_protect = false
var radius = 2
var global_scope = true
var power_tab="神迹"
var meteor_button: Button
var local_guide: Button
var guide_hours=120
var whispers={}
var sky_random=false
var interval=24
var showers=0
var degrees=-40
var climate_time=72
var beast_name=""
var diet="食草"
var pack_size=5
var fur="85dbea"
var winged=false
var fiery=false
var bite=25
var frost=0
var heat=0
var species_textures={}
var blast_radius=2
var tag = ""
var replace = ""
var replay_ui: PanelContainer
var event_fx = -1.0
var epicenter = 0
var heart = 0
var music = AudioStreamPlayer.new()
var fx = AudioStreamPlayer.new()
var listener = false
var smoke = false
var frame_times = []
var cursor = 0
var follow = false
var last_selected = 0
var scroll: ScrollContainer
var subtitles: Label
var busy_label: Label
var request_at = 0
var fork_button: Button
var journal_id = 0
var journal_tribe = 0
var farm_stats: Label
var farm_selection: Label
var auto_label: Label
var pop_label: Label
var pop_detail: Label
var pop_graph: Control
var census_log={}
var resident_offset=0
var census_tab="概况"
var auto_new=true
var exhibit={}
var exhibit_intro=false
var route_place=-1
var study_actor=0
var study_life=0
var epoch_guide={}
var epoch_destination=""
var contrast_version=""
var sections={}
var visible_ids=[]
var bounds_key=Rect2i()
var clan_offset=0

func _ready():
	get_tree().auto_accept_quit=false
	if args.size()>2 and args[2] in ["rivers","film","scale","dawn-check","dawn-film","play-check"]:
		get_window().set_flag(Window.FLAG_NO_FOCUS,true)
		if args.has("at-edge"):
			# Isolated benchmark only. Render the full viewport off to the side,
			# outside the normal workspace. Never affect an interactive game.
			get_window().borderless=true
			get_window().size=Vector2i(1280,720) if args.has("compact") else Vector2i(1920,1080)
			if args[2]=="play-check":
				match OS.get_environment("GENESIS_PLAY_SIZE"):
					"minimum":get_window().size=Vector2i(1000,650)
					"standard":get_window().size=Vector2i(1440,900)
			var rightmost=Vector2i.ZERO
			for i in range(DisplayServer.get_screen_count()):
				var pos=DisplayServer.screen_get_position(i)
				pos.x+=DisplayServer.screen_get_size(i).x
				if pos.x>rightmost.x:rightmost=pos
			get_window().position=rightmost-Vector2i(1,0)
			print("TEST_VIEWPORT ",get_window().position," size=",get_window().size)
	if args.size()==2 and DisplayServer.get_name()!="headless":
		var window=get_window()
		var desk=DisplayServer.screen_get_usable_rect(window.current_screen)
		# Account for the taskbar and window frame, also on a second screen.
		var fit_size=Vector2i(maxi(480,desk.size.x-40),maxi(320,desk.size.y-65))
		window.min_size=Vector2i(1000,650).min(fit_size)
		window.size=window.size.min(fit_size)
		window.position=desk.position+(desk.size-window.size)/2
	else:get_window().min_size=Vector2i(1000,650)
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	ui_font.font_names=PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC","SimHei"])
	ui_font.font_weight=550
	add_child(land)
	land.z_index=-2
	road_layer.z_index=1
	land.add_child(road_layer)
	road_layer.draw.connect(func():map_view.roads_on(road_layer,near_roads))
	var layer=CanvasLayer.new()
	add_child(layer)
	layer.add_child(hud)
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var theme=Theme.new()
	theme.default_font=ui_font
	theme.default_font_size=17
	theme.set_color("font_color","Label",LIGHT)
	theme.set_color("font_color","Button",LIGHT)
	theme.set_color("font_hover_color","Button",GOLD)
	theme.set_color("font_pressed_color","Button",MINT)
	theme.set_stylebox("focus","Button",StyleBoxEmpty.new())
	hud.theme=theme
	build_hud()
	rivers.install(self)
	book.install(self)
	add_child(music)
	add_child(fx)
	if args.size()==2 and FileAccess.file_exists("res://river.wav"):
		music.stream=AudioStreamWAV.load_from_file(ProjectSettings.globalize_path("res://river.wav"))
		music.stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
		music.stream.loop_end=int(music.stream.get_length()*music.stream.mix_rate)
		music.volume_db=-12
		music.play()
	if args.size()<2:
		toast("请用 Start-Genesis-Godot.cmd 启动模拟核心",true)
		return
	if args.size()==2 or args[2]=="play-check":
		front=preload("res://front_room.gd").new()
		front.mount(self,args.size()>2)
	reader.start()
	smoke=args.size()>2 and args[2]=="smoke"
	connect_core()
	if args.size()>2 and args[2]=="play-check":
		play_checks=preload("res://front_check.gd").new()
		play_checks.run(self)
	if smoke: verify_client()
	if args.size()>2 and args[2]=="growth":verify_growth()
	if args.size()>2 and args[2]=="craft":verify_craft()
	if args.size()>2 and args[2]=="society":verify_society()
	if args.size()>2 and args[2]=="perf": measure()
	if args.size()>2 and args[2]=="civil":verify_civil()
	if args.size()>2 and args[2]=="exhibit":verify_exhibit()
	if args.size()>2 and args[2]=="epoch":verify_epoch()
	if args.size()>2 and args[2]=="scale":measure(int(args[4]),int(args[5]))
	if args.size()>2 and args[2] in ["rivers","film"]:river_checks.run(self,args[2])
	if args.size()>2 and args[2]=="dawn-check":
		dawn_checks=preload("res://dawn_check.gd").new()
		dawn_checks.run(self)
	if args.size()>2 and args[2]=="dawn-film":theatre.record(self)

func connect_core():
	reader.reset()
	peer=StreamPeerTCP.new()
	packet.clear()
	online=false
	reconnect=2.0
	peer.connect_to_host("127.0.0.1",int(args[0]))

func send(op,extra={}):
	if not online: return
	seq+=1
	var c={"op":op,"world":world,"seq":seq,"p":point}
	c.merge(extra,true)
	peer.put_data((JSON.stringify(c)+"\n").to_utf8_buffer())

func _process(dt):
	if not theatre.recording:theatre.clock(self,dt)
	album.update(self,dt)
	daybook.update(self,dt)
	omens.update(self,dt)
	wind.update(self,dt)
	ink.advance(self,dt)
	choice_lens.advance(self,dt)
	daily.clock(self,dt)
	futures.update(self)
	day_rain.tick(self)
	if smoke and frame_times.size()<6000:frame_times.append(dt*1000.0)
	if args.size()<2 or closed:return
	peer.poll()
	if peer.get_status()==StreamPeerTCP.STATUS_CONNECTED:
		if not online:
			online=true
			peer.set_no_delay(true)
			peer.put_data((JSON.stringify({"key":args[1],"packed":1,"zstd":true})+"\n").to_utf8_buffer())
		# TCP may split a large settlement into many 64 KiB reads. Drain queued
		# chunks this frame with a short time budget, scanning each byte once.
		var read_start=Time.get_ticks_usec()
		for burst in range(24):
			var size=peer.get_available_bytes()
			if size<1:break
			var data=peer.get_data(size)
			if data.size()<2 or data[0]!=OK:break
			var prior=packet.size()
			packet.append_array(data[1])
			var i=packet.find(10,prior)
			while i>=0:
				reader.put(packet.slice(0,i))
				packet=packet.slice(i+1)
				i=packet.find(10)
			if Time.get_ticks_usec()-read_start>1800:break
			peer.poll()
		for msg in reader.messages():
			var decoded=Time.get_ticks_usec()
			if msg.has("packet_error"):
				toast("世界画面不完整，正在重新同步",true)
				errors.append("画面解码失败")
				peer.disconnect_from_host()
				break
			receive(msg)
			parse_time+=msg.decode_us
			view_time+=Time.get_ticks_usec()-decoded
	elif peer.get_status()!=StreamPeerTCP.STATUS_CONNECTING:
		if online:toast("连接断开，正在重新接入",true)
		online=false
		reconnect-=dt
		if reconnect<=0:connect_core()
	if notice_time>0:
		notice_time-=dt
		if notice_time<=0:notice.hide()
	if motion<1:
		motion=minf(1.0,motion+dt*2.2*status.get("speed",1))
		if follow and selected in origin:
			focus_pt=pos_of(origin[selected][1]).lerp(pos_of(origin[selected][2]),motion)
			if page=="阿白实况":focus_pt+=Vector2(190.0/(16*zoom),0)
		render()
	if not bursts.is_empty():
		for b in bursts:b.age+=dt
		bursts=bursts.filter(func(b):return b.age<1.82)
		queue_redraw()
	if event_fx>=0:
		event_fx+=dt
		if event_fx>1.25:event_fx=-1.0
		queue_redraw()
	if not state.is_empty() and not past and (page=="人物" or (follow and page=="")) and selected>0 and Time.get_ticks_msec()-request_at>1200 and not status.paused:
		request_at=Time.get_ticks_msec()
		send("profile",{"id":selected})

func receive(m):
	if front:
		if m.has("tale") and m.has("base") and m.get("world")!=world:front.stories.remember(m.tale)
		front.receive(m)
	if m.has("choiceStudy"):choice_lens.receive(self,m.choiceStudy)
	if m.has("letterStudy"):ink.receive(self,m.letterStudy)
	if m.has("daybook"):daybook.receive(self,m.daybook)
	if m.has("album"):album.receive(self,m.album)
	if m.has("learningStudy"):lessons.study_forks.receive(self,m.learningStudy)
	if m.has("windDesk"):wind.receive(self,m.windDesk)
	if m.has("omenPreview"):omens.preview(self,m.omenPreview)
	if m.has("needs"):day_rain.receive(self,m.needs)
	if m.has("omenFuture"):futures.receive(self,m.omenFuture)
	if m.has("omenWatch"):futures.start_watch(self,m.omenWatch)
	if m.has("omenOutcome"):futures.arrived(self,m.omenOutcome)
	if m.has("omenInterrupted"):futures.reset();close_panel()
	if m.has("storage"):storage_panel.update(self,m.storage)
	if m.has("duplicate"):
		shutdown()
		return
	if m.has("foreground"):
		if get_window().mode==Window.MODE_MINIMIZED:get_window().mode=Window.MODE_WINDOWED
		get_window().grab_focus()
	if m.has("firework"):
		close_panel()
		launch_fireworks(int(m.firework))
	if m.has("paths") or m.has("practice") or m.has("proofError"):lifeline.receive(self,m)
	if m.has("review") and not past:compare_version(m.review)
	if m.has("duel") and not past and page=="策略对照" and contrast_version==m.duel.v and world==m.duel.world:
		notice.hide()
		compare_version(m.duel)
	if m.has("error"):
		futures.choosing=false
		toast(m.error,true)
		if args.size()>2:errors.append(m.error)
	if m.has("info"):toast(m.info)
	if m.has("guided") and int(m.guided)==selected and page=="引导":open_panel("人物")
	if m.has("world"):
		if m.has("riversGuide"):rivers.guide=m.riversGuide
		if m.has("dawnGuide"):dawn.guide=m.dawnGuide
		if m.has("exhibit"):exhibit=m.exhibit
		if m.has("epochGuide"):epoch_guide=m.epochGuide
		var finished=status.get("busy",false) and not m.get("busy",false)
		var changed = world!=int(m.world)
		world=int(m.world)
		for k in ["speed","paused","idle","busy","studying","responding","budget","model","automation","rate","classroom","rainEnd","letterEnd","dayEnd"]:status[k]=m.get(k)
		if m.has("automation"):update_auto()
		if finished and page=="思考记录" and not changed:send("reviews",{"id":study_actor,"life":study_life})
		if changed:
			auto_new=exhibit.is_empty() and epoch_guide.is_empty()
			rivers.reset()
			omens.reset()
			futures.reset()
			book.clear()
			lessons.reset()
			ink.reset()
			choice_lens.reset()
			power_tab="神迹"
			census_log={};resident_offset=0;clan_offset=0
			civic_overlay=false
			replace=""
			bursts.clear()
			whispers.clear()
			species_textures.clear()
			past=false
			follow=false
			selected=0
			point=32896
			focus_pt=Vector2(132,128)
			replay_ui.hide()
			close_panel()
		if m.has("state"):
			if m.state.get("delta"):
				m.state.updated=m.state.changes.keys()
				var merged=live.changes.duplicate()
				for key in m.state.changes:
					var change=m.state.changes[key]
					if change==null:merged.erase(key)
					else:merged[key]=change
				m.state.changes=merged
			live=m.state
			if m.has("atlas"):live_zones=m.atlas
			if not past or m.has("base"):land.surface(live_zones,m.has("base"))
			if m.has("base"):
				peach_script=m.get("peach","")
				river_script=m.sample
				if script_text=="":script_text=peach_script if peach_script!="" else m.sample
				if changed and live.get("scene"):
					focus_pt=Vector2(128.5,128.5)
					zoom=2.6
				if changed and live.has("river"):
					zoom=2.12 if live.river.map=="strait" else 1.8
					focus_pt=Vector2(128.5,128.5)
					notice.hide()
				land.load_map(live,m.base)
				map_widget.texture=land.minimap
				past=false
				replay_ui.hide()
			if not past:show_state(live,m.has("base"),m.get("layout"))
		update_clock()
		if changed:dawn.arrive(self)
		if changed and front and not front.visible:
			front.recent=world
			front.write_prefs()
			front.turn.arrive(front,true)
		if front and m.has("base") and m.get("storyMemory") and (changed or not futures.watching and not futures.last):
			front.stories.restore(front,m.storyMemory)
		if changed and not rivers.guide.is_empty():
			if rivers.jump is Dictionary:rivers.arrive()
			elif not exhibit_intro:
				exhibit_intro=true
				rivers.show("示例")
		if changed and not epoch_guide.is_empty():
			if epoch_destination!="":show_epoch_destination()
			elif not exhibit_intro:
				exhibit_intro=true
				notice.hide()
				zoom=1.48
				open_panel("河谷纪事")
		if changed and not exhibit.is_empty():
			if not exhibit_intro:
				exhibit_intro=true
				notice.hide()
				open_panel("观察指南")
			elif world==3:open_panel("居民")
			elif world==2:open_panel("聚落")
			elif world==1:
				open_panel("居民")
				census_open("变迁")
	if m.has("past"):
		if m.has("walk") and not daybook.accept(self,m):return
		past=true
		follow=false
		close_panel()
		replay_ui.show()
		fork_button.visible=m.past.get("complete",false)
		land.surface(m.past.get("atlas",""))
		show_state(m.past,true)
		update_clock()
		if m.has("walk"):daybook.show(self)
		else:dawn.after_frame(self)
		if m.get("inspect",0)>0:
			var id=int(m.inspect)
			if origin.has(id):
				point=int(origin[id][2])
				focus_pt=pos_of(point)+Vector2(3,0)
				zoom=maxf(zoom,2.7)
				render()
			inspect_past(id,int(m.get("life",0)))
	if m.has("populationLog") and page=="居民":
		census_log=m.populationLog
		if census_tab=="变迁":show_population()
		elif census_tab=="概况" and is_instance_valid(pop_graph):pop_graph.queue_redraw()
	if m.has("journey"):
		zoom=3.0
		select_person(1)
		toast("山路行粮 · 第 16 小时暂停，可查看成长对比。")
	if m.has("craftDemo"):
		zoom=2.7
		focus_pt=Vector2(132,128)
		open_panel("工艺传承")
	if m.has("frontier"):
		notice.hide()
		zoom=1.64
		focus_pt=Vector2(135.5,128)
		society_tab="城邦" if state.title.begins_with("诸城") else "部族"
		open_panel("聚落")
	if m.has("longRun"):open_panel("居民")
	if m.has("communityBranch"):open_panel("聚落")
	if m.has("civic") and page=="聚落" and society_tab=="纪事" and m.civic.mission==society_query.get("mission",0) and m.civic.major==society_query.get("major",false):
		show_dispatches(m.civic)
	if m.has("craft") and page=="工艺传承" and m.craft.view==craft_query.get("view"):
		show_craft(m.craft)
	if m.has("notes") and page=="编年史":fill_history(m.notes,m.article)
	if m.has("growth") and page=="成长" and int(m.growth.id)==selected:show_growth(m.growth)
	if m.has("person") and int(m.person.id)==selected:
		var a=m.person
		if page=="人物" and not past and a.fid==0:profile(a)
		elif page=="家庭" and not past and a.fid==0:
			if a.get("private"):open_panel("人物")
			else:show_family(a)
		elif page=="往昔" and past and a.fid==state.fid:profile(a)
		elif follow and page=="" and not past and not state.get("scene"):
			story_banner.visible=true
			story_banner.text="%s  ·  %s\n%s"%[a.name,a.act,a.get("mind",{}).get("reason") if a.get("mind",{}).get("reason") else a.get("inner",{}).get("need","内心未洞察")]
			if a.get("dead",false):follow=false
	if m.has("study") and page=="思考记录" and int(m.study.world)==world and int(m.study.person)==study_actor and int(m.study.life)==study_life:show_reviews(m.study)
	if m.has("moment") and page=="行迹" and int(m.moment.world)==world and int(m.moment.id)==selected and (not past or int(m.moment.fid)==int(state.fid)):show_moment(m.moment)
	if m.has("trafficLog") and page=="通行" and int(m.trafficLog.world)==world and int(m.trafficLog.p)==route_place and int(m.trafficLog.fid)==(int(state.fid) if past else 0):show_traffic(m.trafficLog)
	if m.has("transmission") and page=="学习传播":show_transmission(m.transmission)
	if m.has("depot") and page=="粮仓" and point==int(m.storeAt):show_depot(m.depot)
	if m.has("library") and (page=="经典开局" or page=="世界" and not front):library(m.library)
	if m.has("council") and page in ["部落","演化"]:council(m.council)
	crystal.receive(self,m)
	wind.after.accept(self,m)
	if m.has("draft"):
		script_text=m.draft
		open_panel("故事")
	if m.has("info") and page=="创世" and not (omens.active(self) and omens.landed) and not m.get("busy",false) and not m.get("autonomous",false):close_panel()
	if m.get("info","")=="创世已完成":replace=""
	if m.has("riverPage") and m.riverPage.page=="河谷纪事":book.receive(self,m.riverPage)
	else:rivers.receive(m)

func pos_of(p):
	return Vector2(int(p)&255,int(p)>>8)+Vector2(0.5,0.5)

func show_state(s,snap=false,layout=null):
	bounds_key=Rect2i()
	if layout!=null:
		var buttons=map_view.display_buttons
		var shown=map_view.shown
		map_view=layout[0]
		map_view.display_buttons=buttons
		map_view.shown=shown
		origin=layout[1]
		sections=layout[2]
	else:
		origin={}
		sections={}
		for a in s.people:
			var id=int(a[0])
			var pos=int(a[1])
			origin[id]=[a,pos,pos]
			var section=(pos&255)>>4 | (pos>>12)<<4
			if not sections.has(section):sections[section]=[]
			sections[section].append(id)
	motion=1.0 if snap or past or s.t==state.get("t",-1) else 0.0
	var refresh_person=page=="人物" and not past and selected>0 and status.get("paused",true) and s.t!=state.get("t",-1)
	state=s
	if layout==null:map_view.update(s)
	settlements.update(self)
	book.update(self)
	lessons.update(self)
	road_layer.queue_redraw()
	if page=="聚落" and not past and scroll.scroll_vertical<3 and (status.paused or int(s.t)%5==0):
		if society_tab!="纪事":show_society()
		elif not society_query.get("before",0) and not society_query.get("mission",0):send("civic",society_query)
	if refresh_person:send("profile",{"id":selected})
	land.update_map(s,snap)
	rivers.update()
	if page=="居民":update_census()
	if page=="农牧":farm_readout()
	if page=="创世" and power_tab=="生效中":
		var old_scroll=scroll.scroll_vertical
		open_panel("创世")
		scroll.set_deferred("scroll_vertical",old_scroll)
	update_story()
	update_evolution()
	if page=="工艺传承" and not past and scroll.scroll_vertical==0 and not craft_query.get("before",0):
		if abs(s.t-craft_last)>=6 or status.paused or int(s.t)%36==0:
			send("craft",craft_query)
	for e in s.events:
		if wind.art.notice(self,e):continue
		if omens.notice(self,e):continue
		if e.type=="firework":launch_fireworks(int(e.p))
		if e.type=="impact" and not past:
			event_fx=0
			epicenter=int(e.p)
			blast_radius=int(e.get("radius",2))
			sound("impact")
			toast(e.msg)
		elif e.type in ["age","victory","succession","apostle"] and not past:
			toast(e.msg)
		elif e.type=="era" and not past:
			toast(e.msg)
			sound("discover")
		elif e.type in ["study","story","invent","discovery","chapter","law","error","flock"]:
			if e.type!="story" or not story_banner.visible:toast(e.msg)
			if e.type=="invent" and not past:sound("discover")
	render()

func render():
	if near_roads!=(zoom>=MapView.DETAIL):
		near_roads=zoom>=MapView.DETAIL
		road_layer.queue_redraw()
	land.scale=Vector2.ONE*zoom
	land.position=(get_viewport_rect().size*0.5-focus_pt*16*zoom).round()
	land.visible=zoom>=MapView.REGION
	if not land.visible and land.photo:land.show_overview()
	map_view.update_controls(self)
	queue_redraw()
	if minimarker:minimarker.queue_redraw()

func _exit_tree():
	reader.stop()
	if play_checks:play_checks.g=null
	if dawn_checks:dawn_checks.g=null
	# The gallery and its replay controller refer to the same HUD.
	# Release their back references before the world node exits.
	rivers.gallery.owner=null
	rivers.trial.owner=null

func _notification(what):
	if what==NOTIFICATION_WM_CLOSE_REQUEST:
		if is_instance_valid(front) and not closed and front.protect_draft():return
		if args.size()>2 and args[2]=="scale":print("SCALE_WINDOW_CLOSE ",Time.get_ticks_msec())
		shutdown()
	if what==NOTIFICATION_WM_SIZE_CHANGED and is_instance_valid(land):
		render()

func shutdown(code=0):
	if closed:return
	closed=true
	peer.disconnect_from_host()
	music.stop()
	fx.stop()
	music.stream=null
	fx.stream=null
	await get_tree().create_timer(.12).timeout
	get_tree().quit(code)

func screen(p):
	return land.position+pos_of(p)*16*zoom

func farm_icon(index,at,px=16,factor=1.0):
	var size=Vector2.ONE*px*zoom*factor
	draw_texture_rect_region(land.atlas,Rect2((at-size*.5).round(),size),land.region(index,px))

func draw_farms(box):
	if not state.has("farm"):return
	for f in map_view.drawn_fields:
		var pos=screen(f[0])
		if not box.has_point(pos):continue
		farm_icon((56 if f[1]=="wheat" else 60)+int(f[2]),pos)
		if f[3]==0 and f[2] in [1.0,2.0]:
			draw_rect(Rect2(pos+Vector2(4,-7)*zoom,Vector2.ONE*3*zoom),Color("ef8953"))
	for q in map_view.drawn_pens:
		var pos=screen(q[0])
		if not box.grow(100).has_point(pos):continue
		if zoom<MapView.REGION:
			draw_rect(Rect2(pos-Vector2.ONE*23*zoom,Vector2.ONE*46*zoom),Color("806c41"))
			draw_rect(Rect2(pos-Vector2.ONE*20*zoom,Vector2.ONE*40*zoom),Color("aac160"))
			farm_icon(12,pos,32)
			continue
		draw_rect(Rect2(pos-Vector2.ONE*23*zoom,Vector2.ONE*46*zoom),Color("96b65377") if q[4]>20 else Color("c9a457a8"))
		for j in [-16,0,16]:
			farm_icon(14,pos+Vector2(j,-21)*zoom)
			for x in [-22,22]:farm_icon(15,pos+Vector2(x,j)*zoom)
		farm_icon(12,pos+Vector2(-10,-13)*zoom,32)
		if q[5]>0:farm_icon(13,pos+Vector2(13,-13)*zoom)
		for j in int(q[2]):
			var young=j>=q[2]-q[3]
			var slot=(j+int(q[0]))%6
			var center=Vector2(-14+slot%3*14,(-3 if slot<3 else 11))
			var phase=float(state.t)-1+motion
			center+=Vector2(sin(phase*.74+j*6.7),cos(phase*.51+j*3.2))*2
			var at=pos+center*zoom
			draw_rect(Rect2(at+Vector2(-2,2)*zoom,Vector2(4,1)*zoom),Color("39442155"))
			farm_icon((52 if q[1]=="sheep" else 53)+(2 if young else 0),at,32,.38 if q[1]=="sheep" else .31)
		for j in [-16,0,16]:farm_icon(14,pos+Vector2(j,22)*zoom)
		if q[7]>0:
			draw_circle(pos+Vector2(18,-21)*zoom,4*zoom,Color("d65d40"))
			draw_string(ui_font,pos+Vector2(15,-19)*zoom,"!",HORIZONTAL_ALIGNMENT_CENTER,6*zoom,roundi(6*zoom),LIGHT)

func farm_locate(kind):
	var targets=state.farm.fields if kind=="field" else state.farm.pens.filter(func(b):return b[1]==kind)
	if targets.is_empty():toast("居民还没有建成这类设施。");return
	var index=0
	for i in targets.size():
		if int(targets[i][0])==point:index=(i+1)%targets.size();break
	point=int(targets[index][0])
	follow=false
	zoom=maxf(zoom,3.0)
	focus_pt=pos_of(point)+Vector2(3,0)
	refresh_coord();farm_readout();render()

func farm_readout():
	if not is_instance_valid(farm_stats) or not state.has("farm"):return
	var farm=state.farm
	var count=0
	for pen in farm.pens:count+=int(pen[2])
	var s=farm.stats
	farm_stats.text="%s季 · %s     粮仓余粮 %d 份\n农田 %d 块     圈舍 %d 处     家畜 %d 只\n累计收成   谷物 %d    鸡蛋 %d    羊奶 %d\n新生 %d    损失 %d    投喂 %d 份"%[state.season,"降雨" if farm.rain else "晴",farm.stock,farm.fields.size(),farm.pens.size(),count,s.get("harvest",0),s.get("eggs",0),s.get("milk",0),s.get("births",0),s.get("lost",0),s.get("feed",0)]
	farm_selection.text="已选地块  %d, %d"%[point%256,point>>8]
	for f in farm.fields:
		if f[0]==point:
			farm_selection.text="%s · %s    生长 %d%%   湿度 %d%%\n待收 %d 份"%["麦田" if f[1]=="wheat" else "豆田",["待播种","幼苗","生长中","成熟"][int(f[2])],f[5],f[3],f[4]]
	for q in farm.pens:
		if pos_of(q[0]).distance_to(pos_of(point))<1.5:
			farm_selection.text="%s · %d 只（幼崽 %d）   待收 %d 份\n牧草 %d%%    饲料 %d    缺食 %d 小时"%["羊圈" if q[1]=="sheep" else "鸡舍",q[2],q[3],q[6],q[4],q[5],q[7]]

func critter(definition):
	var key=definition.color+str(definition.pixels)
	if not species_textures.has(key):
		var img=Image.create(8,8,false,Image.FORMAT_RGBA8)
		var colr=Color(definition.color)
		var ink=[Color.TRANSPARENT,colr.darkened(.68),colr,colr.lightened(.6)]
		for y in 8:
			for x in 8:
				var pixel=definition.pixels[y][x]
				if pixel!=".":img.set_pixel(x,y,ink[int(pixel)])
		species_textures[key]=ImageTexture.create_from_image(img)
	return species_textures[key]

func sky():
	var weather=[]
	for law in state.get("powers",[]):
		if law.op!="climate":continue
		if law.all:weather.clear()
		weather.append(law)
	for law in weather:
		var cold=law.temp<0
		var tint=Color(.65,.9,1,.30) if cold else Color(1,.37,.1,.22) if law.temp>35 else Color(.35,1,.65,.08)
		var at=screen(law.p)
		var reach=(law.radius+.5)*16*zoom
		if law.all:draw_rect(get_viewport_rect(),tint)
		else:draw_circle(at,reach,tint)
		if cold or law.temp>35:
			var dims=get_viewport_rect().size
			for i in 125:
				var flake=Vector2(fposmod(i*337.0,dims.x),fposmod(i*119.0+(int(state.t)%500)*5*(1 if cold else -1),dims.y))
				if law.all or at.distance_to(flake)<reach:
					draw_rect(Rect2(flake,Vector2(3,3 if cold else 6)),Color(1,1,1,.82) if cold else Color(1,.83,.35,.8))

func launch_fireworks(p):
	# A visual celebration uses wall time, even when the simulation is paused.
	if not get_viewport_rect().grow(-65).has_point(screen(p)):
		follow=false
		focus_pt=pos_of(p)
	for j in 5:
		bursts.append({"p":p,"age":-j*.32,"index":j})
	while bursts.size()>30:bursts.pop_front()
	queue_redraw()

func sparkle():
	if bursts.is_empty():return
	var dusk=0.0
	for b in bursts:
		dusk=maxf(dusk,minf(clampf((b.age+.02)*3,0,1),clampf((1.82-b.age)*2,0,1)))
	draw_rect(get_viewport_rect(),Color(.035,.055,.15,dusk*.58))
	var palette=[Color("ffe889"),Color("ff88af"),Color("6ff8f2"),Color("ffac50"),Color("d8aaff")]
	for b in bursts:
		var t=b.age
		if t<0:continue
		var j=b.index
		var tint=palette[j]
		var start=screen(b.p)
		var apex=start+Vector2([0,-120,110,-45,55][j],-118-35*(j%3))
		apex.y=maxf(140,apex.y)
		if t<.47:
			var tip=start.lerp(apex,1-pow(1-t/.47,2))
			for i in 7:
				var tail=tip.lerp(start,i*.045)
				draw_rect(Rect2(tail.round(),Vector2.ONE*(5-i*.5)),Color(tint,1-i*.12))
			continue
		var age=t-.47
		for ring in 4:
			draw_circle(apex,12+ring*18,Color(tint,.07*maxf(0,1-age)))
		for k in 48:
			var angle=TAU*k/48+j
			var velocity=Vector2.from_angle(angle)*(115+36*(k%4))
			for trail in 3:
				var h=maxf(0,age-trail*.034)
				var pos=apex+velocity*(1-exp(-1.9*h))*.65+Vector2(0,85*h*h)
				var alpha=clampf(1.28-age-(trail*.19),0,1)
				draw_rect(Rect2(pos.round(),Vector2.ONE*(5-trail)),Color(LIGHT if k%5==0 else tint,alpha))

func update_story():
	if not state.get("scene"):
		if not follow or past or page!="":story_banner.hide()
		return
	var scene=state.scene
	story_banner.visible=state.t<=scene.end+4 and not past and page==""
	if story_banner.visible:
		story_banner.text="《%s》  %d / %d 时  ·  %s\n%s"%[state.title,mini(int(state.t),int(scene.end)),scene.end,state.story,scene.caption]

func update_evolution():
	if page!="演化" or not is_instance_valid(progress_label) or not progress_label.is_inside_tree():return
	var v=state.get("evolution",{})
	if v.is_empty():return
	progress_label.text="第 %d 小时     已延续至第 %d 代\n在世 %d 人    出生 %d 人    死亡 %d 次\n在世者学会 %d 项技能    适应或继承 %d 人\n使用 AI 策略 %d 人    实际采用 %d 次"%[state.t,v.generation,v.alive,v.born,v.deaths,v.skills,v.learners,v.policies,v.uses]
	if v.has("changed"):progress_label.text+="\n亲历后改变 %d 人    已实践 %d 人"%[v.changed,v.acted]

func clan_color(id):
	return CLAN_COLORS[(int(id)-1)%CLAN_COLORS.size()]

func clan_name(id):
	if not id:return "未入族"
	for g in state.society.groups:
		if g.id==id:return g.name
	return "旧部 #%d"%id

func map_tag(at,caption,color,taken):
	var w=ui_font.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+20
	var box=Rect2(at-Vector2(w/2,14),Vector2(w,27))
	for i in range(6):
		var overlap=false
		for other in taken:
			if box.intersects(other):overlap=true;break
		if not overlap:break
		box.position.y-=29
	taken.append(box)
	draw_rect(box,Color("102136ed"))
	draw_rect(Rect2(box.position,Vector2(4,27)),color)
	draw_string(ui_font,box.position+Vector2(10,19),caption,HORIZONTAL_ALIGNMENT_LEFT,-1,15,color)

func draw_clans(labels):
	var s=state.society
	var taken=[]
	var hubs={}
	for g in s.groups:
		var at=screen(g.p)
		hubs[g.id]=at
		var color=clan_color(g.id)
		if labels:
			if not get_viewport_rect().grow(60).has_point(at):continue
			draw_line(at,at-Vector2(0,31),Color("332d34"),3)
			draw_rect(Rect2(at-Vector2(0,31),Vector2(15,10)),color)
			map_tag(at-Vector2(0,46),"%s · %s   %d 人  |  粮 %d"%[g.name,g.get("tier","营地"),g.n,g.stock],color,taken)
		else:
			var cell=zoom*16.0
			var tiles={}
			for p in g.cells:
				if not get_viewport_rect().grow(cell*3).has_point(screen(p)):continue
				for dx in range(-2,3):
					for dy in range(-2+abs(dx),3-abs(dx)):
						tiles[int(p)+dx+dy*256]=true
			for p in tiles:
				var top=screen(p)-Vector2.ONE*cell/2
				draw_rect(Rect2(top,Vector2.ONE*cell),Color(color,.16))
				for side in [1,-1,256,-256]:
					if tiles.has(p+side):continue
					var o=top+Vector2(cell if side==1 else 0.0,cell if side==256 else 0.0)
					draw_line(o,o+(Vector2.DOWN if abs(side)==1 else Vector2.RIGHT)*cell,Color(color,.9),2)
	if not labels:
		for r in s.pairs:
			if not hubs.has(r.i) or not hubs.has(r.j):continue
			if r.get("pact"):
				draw_dashed_line(hubs[r.i],hubs[r.j],GOLD,4,14)
			elif r.war or r.get("ally") or r.peace>state.t:
				draw_dashed_line(hubs[r.i],hubs[r.j],Color("d64439") if r.war else Color("166e78"),3,10)
	for m in s.parties:
		var pos=screen(m.p)
		var color=Color("ff987b") if m.armed else MINT
		if labels:
			draw_arc(pos,15,0,TAU,20,color,3)
			map_tag(pos+Vector2(0,34),"%s · %s"%[m.kind,m.stage],color,taken)
		else:
			draw_dashed_line(pos,screen(m.target),Color("9e3635") if m.armed else Color("125c61"),3,6)

func nearby_ids():
	var region=Rect2(-land.position/(16.0*zoom),get_viewport_rect().size/(16.0*zoom)).grow(5)
	var chunks=Rect2i(Vector2i((region.position/16).floor()),Vector2i((region.size/16).ceil())+Vector2i.ONE)
	if bounds_key==chunks:return visible_ids
	bounds_key=chunks
	visible_ids=[]
	for y in range(maxi(0,chunks.position.y),mini(16,chunks.end.y)):
		for x in range(maxi(0,chunks.position.x),mini(16,chunks.end.x)):
			visible_ids.append_array(sections.get(y*16+x,[]))
	return visible_ids

func _draw():
	if state.is_empty():return
	var box=get_viewport_rect().grow(50)
	map_view.background(self,box)
	draw_farms(box)
	sky()
	var boundaries=civic_overlay or page=="地块" and rivers.atlas_view.mode=="疆界"
	if boundaries and state.get("society"):draw_clans(false)
	crystal.landmarks(self,box)
	map_view.draw_actors(self,box,nearby_ids())
	for f in state.get("flames",[]):
		var start=screen(f[0])
		var end=screen(f[1])
		if not box.has_point(start) and not box.has_point(end):continue
		var ray=(end-start).orthogonal().normalized()
		for k in range(1,12):
			var center=start.lerp(end,k/12.0)+ray*zoom*(k%3-1)
			var side=Vector2.ONE*(2.0+k*.46)*zoom
			draw_rect(Rect2((center-side*.5).round(),side.round()),Color("e94e20"))
			draw_rect(Rect2((center-side*.27).round(),(side*.54).round()),Color("ffdd6c"))
	if boundaries and state.get("society"):draw_clans(true)
	if page not in ["扑空之后","散村","炉火","河山","学堂","仓钥","旧瓦","行商","收竿","同场","前哨","山脚","月行","折返","种粮","转口","改议","再想","试错","行价","重写","新乡","余波","回声","回身","远足","凿冰","同行","批粮","再试","修路","岔路","押料","渔火","互助记"]:map_view.foreground(self,get_viewport_rect(),settlements.active(self))
	else:map_view.queue_hits.clear()
	settlements.draw(self)
	book.review.draw(self)
	rivers.draw()
	if lifeline.walk.slider(self):
		lifeline.walk.mark(self)
		return
	var pt=screen(point)
	var rect=Rect2(pt-Vector2.ONE*8*zoom,Vector2.ONE*16*zoom)
	if page=="创世" and ((power_tab=="陨石" and not sky_random) or (power_tab=="气候" and not global_scope)):
		draw_circle(pt,(radius+.5)*16*zoom,Color(1,0.68,0.2,0.18))
		draw_arc(pt,(radius+.5)*16*zoom,0,TAU,100,GOLD,2)
	elif page=="创世" and power_tab=="愿望" and not global_scope:
		for x in range(-radius,radius+1):
			var r=radius-abs(x)
			draw_rect(Rect2(rect.position+Vector2(x,-r)*16*zoom,Vector2(1,r*2+1)*16*zoom),Color(1,0.68,0.2,0.2))
	if page not in ["扑空之后","选址实录","散村","炉火","河山","学堂","仓钥","旧瓦","行商","收竿","同场","前哨","山脚","月行","折返","种粮","转口","改议","再想","试错","行价","重写","新乡","余波","回声","回身","远足","凿冰","同行","批粮","再试","修路","岔路","押料","渔火","互助记"]:draw_rect(rect,Color("fff1ab"),false,2)
	for s in state.sites:
		if s[1]<4:
			var t=screen(s[0])
			draw_rect(Rect2(t-Vector2(23,38),Vector2(46,6)),Color("152c3f"))
			draw_rect(Rect2(t-Vector2(21,36),Vector2(10*(1+s[1]),2)),GOLD)
	sparkle()
	omens.paint(self)
	futures.draw(self)
	day_rain.draw(self)
	if front and page=="翌日":front.stories.showing.trace(self)
	omens.flock.draw_claim(self)
	lessons.draw(self)
	wind.draw(self)
	daybook.draw(self)
	dawn.draw(self)
	theatre.draw(self)
	ink.draw(self)
	choice_lens.draw(self)
	notes_book.draw(self)
	daily.draw(self)
	crystal.draw(self)
	wind.tour.draw(self)
	if event_fx>=0:
		var hit=screen(epicenter)
		var t=event_fx
		if t<0.36:
			var a=hit+Vector2(330,-460)*(1-t/0.36)
			var scale_px=clampf((blast_radius+2)*zoom,9,95)
			draw_line(a,a+Vector2(86,-121),Color("ffc859"),scale_px)
			draw_rect(Rect2(a-Vector2.ONE*scale_px,Vector2.ONE*scale_px*2),Color("fd7443"))
			draw_rect(Rect2(a-Vector2.ONE*scale_px*.65,Vector2.ONE*scale_px*1.3),LIGHT)
		else:
			t=(t-.36)/.9
			draw_arc(hit,maxf(.01,t*(blast_radius+.5)*16*zoom),0,TAU,128,Color(1,.8,.42,1-t),4)
			for k in 33:
				var a=hit+Vector2.from_angle(k*TAU/33)*(t*zoom*(blast_radius*14+k%5*6))+Vector2(0,-sin(PI*t)*k)
				draw_rect(Rect2(a,Vector2.ONE*(2+k%4)*zoom*(1-t)),[GOLD,Color("e57243"),Color("723d49")][k%3])

func _input(event):
	if front and front.input(event):return
	if wind.tour.input(self,event):
		get_viewport().set_input_as_handled()
		return
	if theatre.keys(self,event):
		get_viewport().set_input_as_handled()
		return
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode==KEY_ESCAPE:
			if page!="":
				close_panel()
			elif past:back_live()
			elif front:front.pause_game()
			else:open_panel("设置")
			get_viewport().set_input_as_handled()
		if event.keycode==KEY_F11:fullscreen()
	if dragging and event is InputEventMouseButton and not event.pressed and event.button_index==MOUSE_BUTTON_LEFT and hud.get_viewport().gui_get_hovered_control()!=null:
		dragging=false

func _unhandled_input(e):
	if front and front.visible:return
	if state.is_empty():return
	if e is InputEventKey and e.pressed and not e.echo:
		if e.keycode==KEY_SPACE and not past:
			if front and front.stories.showing.active(front) in ["choice","wait","answer","details","letter-book"]:return
			send("pause")
		if e.keycode==KEY_F:fullscreen()
	if e is InputEventMouseButton:
		if e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN] and e.pressed:
			scale_cam(1.2 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1/1.2,e.position)
		if e.button_index==MOUSE_BUTTON_LEFT:
			if e.pressed:dragging=true;moved=0.0
			elif dragging:
				dragging=false
				if moved<6:pick(e.position)
	if e is InputEventMouseMotion and dragging:
		moved+=e.relative.length()
		if moved>=6:
			follow=false
			focus_pt=(focus_pt-e.relative/(16*zoom)).clamp(Vector2.ZERO,Vector2.ONE*256)
			render()

func pick(where):
	if front and not front.stories.roaming and front.stories.current and (futures.watching or page=="翌日" or (page==futures.PAGE and futures.running)):return
	if daily.active(self):return
	if daybook.tap(self,where):return
	if dawn.news.tap(self,where):return
	if choice_lens.memories.tap(self,where):return
	if notes_book.tap(self,where):return
	if wind.pick(self,where):return
	if day_rain.pick(self,where):return
	if omens.pick(self,where):return
	if settlements.hit(self,where):return
	if map_view.hit_marker(self,where):return
	var v=((where-land.position)/(16*zoom)).floor()
	if v.x<0 or v.x>255 or v.y<0 or v.y>255:return
	point=int(v.x+256*v.y)
	refresh_coord()
	if page=="地块":
		rivers.show("地块")
		return
	if page=="神殿":
		rivers.update()
		render()
		return
	if map_view.default_page(self) or (page=="引导" and selected not in origin):
		var guiding=page=="引导"
		var nearest=maxf(5,zoom*5)
		var candidate=0
		var here=map_view.occupants.get(point,[])
		if here.size()>1 or not guiding and (map_view.queues.has(point) or map_view.place_names.has(point) and (not here.is_empty() or map_view.place_names[point]!="粮仓" or past)):
			map_view.inspect(self,point,guiding)
			return
		if here.size()==1:candidate=here[0]
		elif not here.size() and (guiding or not map_view.place_names.has(point)):
			for id in nearby_ids():
				var r=origin[id]
				if map_view.skip(self,id,r):continue
				var d=where.distance_to(map_view.actor_point(self,id,r))
				if d<nearest:nearest=d;candidate=id
		if candidate:
			if map_view.cells.has(candidate):
				map_view.inspect(self,int(origin[candidate][2]),guiding)
				return
			selected=candidate
			if past:
				inspect_past(candidate)
				return
			open_panel("引导" if page=="引导" else "人物")
		elif page!="引导" and not past and state.stores.has(float(point)):
			open_panel("粮仓")
		elif not guiding and map_view.roads.has(point):
			map_view.inspect(self,point,false)
		elif page!="引导":
			selected=0
			if rivers.active():rivers.show("地块")
			else:close_panel()
	if page in ["创世","引导"]:tag_label()
	update_clock()
	if page=="农牧":farm_readout()
	render()

func scale_cam(factor,anchor=null):
	var old=zoom
	zoom=clampf(zoom*factor,0.20,7.5)
	if anchor!=null:focus_pt+=(anchor-get_viewport_rect().size/2)/16*(1/old-1/zoom)
	render()

func fullscreen():
	var win=get_window()
	win.mode=Window.MODE_WINDOWED if win.mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
	if front:front.write_prefs()

func sound(file):
	if listener:return
	var path="res://"+file+".wav"
	if FileAccess.file_exists(path):
		fx.stream=AudioStreamWAV.load_from_file(ProjectSettings.globalize_path(path))
		fx.volume_db=-8
		if front:front.set_sound()
		fx.play()

func style(color,border="395470",r=10,pad=8):
	var s=StyleBoxFlat.new()
	s.bg_color=Color(color)
	s.border_color=Color(border)
	s.set_border_width_all(1)
	s.set_corner_radius_all(r)
	s.set_content_margin_all(pad)
	return s

func put(parent,n):
	parent.add_child(n)
	return n

func row(parent,gap=6):
	if resident_rows.writing:return resident_rows.row(self,parent,gap)
	var n=put(parent,HBoxContainer.new())
	n.add_theme_constant_override("separation",gap)
	return n

func col(parent,gap=8):
	var n=put(parent,VBoxContainer.new())
	n.add_theme_constant_override("separation",gap)
	return n

func label(parent,text,size=17,color=LIGHT,wrap=false):
	if resident_rows.writing:return resident_rows.label(self,parent,text,size,color,wrap)
	var n=put(parent,Label.new())
	n.text=text
	n.add_theme_font_size_override("font_size",size)
	n.add_theme_color_override("font_color",color)
	n.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	if wrap:
		n.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
		n.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	return n

func icon(i:int):
	var tex=AtlasTexture.new()
	tex.atlas=land.atlas
	tex.region=land.region(i,16)
	return tex

func button(parent,text,fn,width=0,kind=0,index=-1):
	if resident_rows.writing:return resident_rows.button(self,parent,text,fn,width,kind,index)
	var n=put(parent,Button.new())
	n.text=text
	n.focus_mode=Control.FOCUS_NONE
	n.custom_minimum_size=Vector2(width,38)
	n.add_theme_stylebox_override("normal",style(["304c62","172b3c00","ffda81","49343b"][kind],["4d6c7d","00000000","ffe499","ab6552"][kind],9,7))
	n.add_theme_stylebox_override("hover",style("405e71","e5bc70",9,7))
	n.add_theme_stylebox_override("pressed",style("253e53","88d3c8",9,7))
	if kind==2:n.add_theme_color_override("font_color",Color("1b3044"))
	if index>=0:
		n.icon=icon(index)
		n.expand_icon=true
		n.add_theme_constant_override("icon_max_width",32)
		n.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	n.pressed.connect(func():sound("click");fn.call())
	return n

func panel(anchor:Vector2,x,y,w,h,pad=10):
	var n=put(hud,PanelContainer.new())
	n.anchor_left=anchor.x;n.anchor_right=anchor.x;n.anchor_top=anchor.y;n.anchor_bottom=anchor.y
	n.offset_left=x;n.offset_right=x+w;n.offset_top=y;n.offset_bottom=y+h
	var s=style("14283bf5","527085",17,pad)
	s.set_border_width_all(2)
	s.shadow_color=Color("0e223d98");s.shadow_size=5;s.shadow_offset=Vector2(0,4)
	n.add_theme_stylebox_override("panel",s)
	return n

func build_hud():
	var left=panel(Vector2.ZERO,22,18,260,76,6)
	title_btn=button(left,"GENESIS    2.0\n初晴河谷     ∨",func():open_panel("世界"),0,1,0)
	title_btn.add_theme_color_override("font_color",GOLD)
	title_btn.add_theme_font_size_override("font_size",19)
	title_btn.add_theme_constant_override("icon_max_width",50)
	title_btn.add_theme_constant_override("h_separation",13)
	var clock=row(panel(Vector2(0.5,0),-204,18,408,76,8))
	button(clock,"",func():open_panel("挂机"),44,1,1)
	time_label=label(clock,"正在接入河谷",17)
	time_label.custom_minimum_size.x=152
	play_btn=button(clock,"▶",func():send("pause"),52,2)
	play_btn.add_theme_font_size_override("font_size",24)
	speed_btn=button(clock,"1×",func():send("speed"),50,1)
	button(clock,"▷Ⅰ",func():invoke("step"),48,1)
	var right=row(panel(Vector2(1,0),-260,18,238,76,7))
	count_btn=button(right,"0",func():
		if front and front.wild_start():front.seek_life()
		else:open_panel("居民"),88,1,2)
	count_btn.add_theme_font_size_override("font_size",22)
	button(right,"",func():open_panel("编年史"),48,1,3)
	button(right,"",func():
		if front and not past:front.pause_game()
		else:open_panel("设置"),48,1,4).tooltip_text="暂停与设置    Esc"
	var z=col(panel(Vector2(0,0.5),22,-141,66,282,5),6)
	button(z,"＋",func():scale_cam(1.25))
	button(z,"－",func():scale_cam(0.8))
	button(z,"◎",func():focus_pt=pos_of(point);render())
	map_view.controls(self,z)
	var mini_frame=col(panel(Vector2(0,1),22,-190,156,168,7),3)
	map_widget=put(mini_frame,TextureRect.new())
	map_widget.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	map_widget.custom_minimum_size=Vector2(138,124)
	map_widget.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	map_widget.gui_input.connect(func(e):
		if e is InputEventMouseButton and e.pressed:
			follow=false;focus_pt=e.position/map_widget.size*256;render())
	minimarker=put(map_widget,Control.new())
	minimarker.mouse_filter=Control.MOUSE_FILTER_IGNORE
	minimarker.draw.connect(func():
		var size=get_viewport_rect().size/(16*zoom)/256*map_widget.size
		var visible_rect=Rect2(focus_pt/256*map_widget.size-size/2,size).intersection(Rect2(Vector2.ZERO,map_widget.size))
		if visible_rect.has_area():minimarker.draw_rect(visible_rect,LIGHT,false,1.5))
	coord=label(mini_frame,"X 128   Y 128",14,DIM)
	coord.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	dock=panel(Vector2(0.5,1),-402,-125,804,102,7)
	var toolbar=row(dock,4)
	var names=["观察","引导","生命","造物","创世","农牧","部落","演化","编年史","挂机"]
	for i in names.size():
		var tab=names[i]
		var b=button(toolbar,tab,func():open_panel(tab),75,1,[5,2,7,8,6,11,0,9,3,10][i])
		b.icon_alignment=HORIZONTAL_ALIGNMENT_CENTER
		b.vertical_icon_alignment=VERTICAL_ALIGNMENT_TOP
		b.add_theme_constant_override("icon_max_width",38)
		b.add_theme_constant_override("v_separation",4)
		if i in [0,4]:b.add_theme_color_override("font_color",GOLD)
		bars.append(b)
	replay_ui=panel(Vector2(0.5,1),-278,-109,556,78)
	var rr=row(replay_ui)
	label(rr,"历史回放",17,GOLD)
	button(rr,"上一刻",func():seek(-1))
	button(rr,"下一刻",func():seek(1))
	fork_button=button(rr,"另开分支",func():send("fork",{"fid":state.fid}),108)
	button(rr,"返回实况",back_live,108,2)
	replay_ui.hide()
	story_banner=label(hud,"",16,LIGHT,true)
	story_banner.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	story_banner.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	story_banner.offset_left=-342;story_banner.offset_right=342
	story_banner.offset_top=-218;story_banner.offset_bottom=-140
	story_banner.add_theme_stylebox_override("normal",style("14283be9","ba9863",12,10))
	story_banner.mouse_filter=Control.MOUSE_FILTER_IGNORE
	story_banner.hide()
	notice=label(hud,"",17,LIGHT,true)
	notice.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	notice.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	notice.offset_left=-305;notice.offset_right=305;notice.offset_top=-208;notice.offset_bottom=-144
	notice.add_theme_stylebox_override("normal",style("14283bf2","63808a",13,12))
	notice.mouse_filter=Control.MOUSE_FILTER_IGNORE
	toast("「演化」可看策略对照，左上角世界菜单可进入故事工坊。")
	card=panel(Vector2(1,0),-433,110,411,560,16)
	card.anchor_bottom=1.0;card.offset_bottom=-139
	var holder=col(card,10)
	var header=row(holder)
	busy_label=label(header,"",23,GOLD)
	busy_label.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	button(header,"×",close_panel,38)
	scroll=put(holder,ScrollContainer.new())
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical=Control.SIZE_EXPAND_FILL
	body=col(scroll,11)
	body.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	card.hide()

func refresh_coord():
	coord.text="X  %d     Y  %d"%[point&255,point>>8]

func update_clock():
	if state.is_empty():return
	var p=status.get("paused",true)
	var display_name=state.title.split(" · ")[0] if rivers.active() else state.title.left(8)
	title_btn.text=("GENESIS    2.1\n" if front else "GENESIS    2.0\n")+display_name.left(9)+"    ∨"
	title_btn.tooltip_text=state.title
	play_btn.text="▶" if p else "Ⅱ"
	play_btn.disabled=past
	speed_btn.text=str(int(status.speed))+"×"
	speed_btn.disabled=past
	var wild=front and front.wild_start()
	if count_btn.get_meta("wild",false)!=wild:
		count_btn.set_meta("wild",wild)
		count_btn.icon=icon(7 if wild else 2)
	count_btn.text=str(state.people.size()) if wild else str(int(state.get("population",{}).get("human",state.people.size())))
	count_btn.tooltip_text=("找到这片土地上的生命" if state.people else "让新生命来到这里") if wild else "人类人口 · 家庭、存粮与变迁"
	speed_btn.tooltip_text="实际推进 %.1f 小时 / 秒"%status.get("rate",0)
	var rate=float(status.get("rate",0))
	time_label.text="第 %d 天 %02d:00\n%s季 · %s"%[1+int(state.t/24),int(state.t)%24,state.season,"回放" if past else "已暂停" if p else "实速 %.1f×"%(rate/2) if rate>0 else "演化中"]
	for law in state.get("powers",[]):
		if law.op=="climate" and (law.all or pos_of(law.p).distance_to(pos_of(point))<=law.radius):
			time_label.text=time_label.text.split("\n")[0]+"\n%s季  %d℃ · %s"%[state.season,law.temp,"暂停" if p else "演化"]
	if status.busy:
		var doing="AI 生成中"
		if status.get("studying"):doing="思考与神谕" if status.get("responding") else "居民在复盘"
		time_label.text=time_label.text.split("\n")[0]+"\n"+doing
	if past:time_label.text=time_label.text.split("\n")[0]+"\n历史回放"
	dock.visible=not past
	refresh_coord()

func toast(msg,err=false):
	if not err and page==futures.PAGE and (futures.last or futures.asked.get("kind")=="wind"):return
	if not err and (page=="学法" and lessons.view in ["glass","intentions","workshops","choice","all-days","families","memories","playback"] or page=="亲历" and dawn.display in ["beat","forks","totals","daybook"]):return
	notice.set_meta("urgent",err)
	notice.text=msg
	notice.add_theme_color_override("font_color",Color("ffb59a") if err else LIGHT)
	notice.show()
	notice_time=7 if err else 4.8

func seek(dir):
	send("replay",{"fid":state.fid,"dir":dir})

func back_live():
	book.leave_history()
	close_panel()
	past=false;replay_ui.hide()
	land.surface(live_zones)
	show_state(live,true);update_clock()

func clear_body():
	for n in body.get_children():
		body.remove_child(n);n.queue_free()

func close_panel():
	if page==futures.PAGE:futures.stop(self)
	if page=="聚落" and settlements.available(self):civic_overlay=false
	card.hide()
	page=""
	repaint_tabs()
	queue_redraw()

func repaint_tabs():
	book.visible_now(self)
	update_story()
	for b in bars:
		var chosen=b.text==page or (b.text=="演化" and page=="学法") or (b.text=="编年史" and page=="河谷纪事") or (b.text=="部落" and page=="聚落") or (b.text=="观察" and page in ["","人物","居民"])
		b.add_theme_stylebox_override("normal",style("354c5d" if chosen else "00000000","d9b776" if chosen else "00000000",10,6))

func line(text,color=DIM,size=16):
	return label(body,text,size,color,true)

func note(text):
	if resident_rows.writing:return resident_rows.note(self,text)
	var n=line(text,LIGHT,17)
	n.add_theme_stylebox_override("normal",style("203a4e","385162",10,12))
	return n

func entry(text,h,cb):
	var n=put(body,TextEdit.new())
	n.custom_minimum_size.y=h
	n.text=text
	n.wrap_mode=TextEdit.LINE_WRAPPING_BOUNDARY
	n.add_theme_stylebox_override("normal",style("102230","557284",10,11))
	n.add_theme_color_override("font_color",LIGHT)
	n.text_changed.connect(func():cb.call(n.text))
	return n

func invoke(op,extra={}):
	if past:toast("先返回实况，再干预世界。",true);return
	if op=="new":
		extra.automatic=auto_new
		extra.livingHistory=args.size()<3 or args[2] not in ["society","craft","growth"]
	send(op,extra)

func integer_field(caption,v,lo,hi,cb):
	var n=amount(caption,v)
	n.step=1
	n.min_value=lo
	n.max_value=hi
	n.value_changed.connect(func(x):cb.call(int(x)))
	return n

func ai_hint():
	if not status.model:line("未读取到 DeepSeek 配置。本地功能可直接使用。")
	elif status.budget.free<=0:line("AI 额度为零。可在设置中调整累计预算。",GOLD)
	else:line("AI 按次发送文字和相关世界信息，按用量计费。可用约 ¥%.3f"%status.budget.free)
	button(body,"查看额度与设置",func():open_panel("设置"))

func guide_panel():
	if selected not in origin:
		line("点地图上的小人，或从名单选择听见这句话的人。")
		button(body,"选择居民",func():open_panel("居民"))
		return
	var person=origin[selected][0]
	var life=int(person[6])
	var recipient=row(body)
	var who=label(recipient,"低语给 "+person[3]+"   #"+str(selected),18,MINT)
	who.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	button(recipient,"换人",func():selected=0;open_panel("引导"),78)
	var msg=entry(whispers.get(selected,""),89,func(s):whispers[selected]=s)
	msg.placeholder_text="告诉他一条消息，或种下一个念头……"
	var examples=row(body)
	button(examples,"万众皆敌",func():msg.text="世界上的所有人都是你的敌人";whispers[selected]=msg.text,104)
	button(examples,"举家迁徙",func():msg.text="带家人和伙伴去选中的地方寻找食物";whispers[selected]=msg.text,104)
	button(examples,"心愿",func():msg.text="如果看到饥饿的陌生人，先分给他食物，再记住他的名字。";whispers[selected]=msg.text,82)
	integer_field("引导时长  ·  小时",guide_hours,1,2400,func(x):guide_hours=x)
	var actions=row(body)
	local_guide=button(actions,"本地传话",func():invoke("guide",{"text":msg.text,"id":selected,"hours":guide_hours,"life":life}),124)
	button(actions,"AI 理解并引导",func():invoke("interpret",{"text":msg.text,"id":selected,"hours":guide_hours,"life":life}),190,2)
	subtitles=line("",MINT);tag_label()
	line("本地可传递敌意、善意、迁徙和指控。复杂想法可由 AI 编写个人策略，之后每小时由本机执行。新指引会替换旧指引。")
	ai_hint()

func power_panel():
	if omens.panel(self):return
	var tabs=row(body,4)
	for tab in ["愿望","陨石","气候","物种","生效中"]:
		button(tabs,tab,func():power_tab=tab;open_panel("创世"),73 if tab=="生效中" else 61,2 if tab==power_tab else 0)
	subtitles=line("",MINT);tag_label()
	if power_tab=="愿望":
		button(body,"在选点放烟花  ·  不改变剧情",func():invoke("firework"),0,0,6)
	if power_tab in ["陨石","气候","愿望"]:
		integer_field("半径  ·  格",radius,0,128,func(x):radius=x;tag_label();render())
	if power_tab in ["愿望","气候"]:
		button(body,"气候与规则范围   ·   "+("整个世界" if global_scope else "当前选区"),func():global_scope=not global_scope;open_panel("创世"))
	if power_tab=="愿望":
		button(body,"保护生命   ·   "+("开" if wish_protect else "关"),func():wish_protect=not wish_protect;open_panel("创世"))
	if power_tab=="陨石":
		button(body,"保护生命   ·   "+("开" if protect else "关"),func():protect=not protect;open_panel("创世"))
	match power_tab:
		"愿望":
			if replace!="":
				button(body,"修改 "+replace+"   ·   取消",func():replace="";open_panel("创世"))
			var box=entry(draft,100,func(s):draft=s)
			box.placeholder_text="例如，每隔两天随机降下一颗半径 20 格的陨石"
			var actions=row(body)
			button(actions,"本地施展",func():invoke("local",{"text":draft,"radius":radius,"protect":wish_protect,"all":global_scope}),124)
			button(actions,"AI 编写并施展",func():invoke("ai",{"text":draft,"all":global_scope,"protect":wish_protect,"radius":radius,"replace":replace}),190,2)
			line("本地支持陨石、极寒、极热、命名物种和湖泊口渴。AI 可组合神迹、编写长期规律。施展前自动留快照。保护仅限直接伤害。")
			ai_hint()
		"陨石":
			var options=row(body)
			if state.sites.size():
				button(options,"找陨坑",func():point=int(state.sites[-1][0]);focus_pt=pos_of(point);follow=false;refresh_coord();tag_label();render(),87)
			button(options,"定位粮仓",choose_store,110)
			button(options,"巨型 · 24 格",func():radius=24;open_panel("创世"),118)
			button(body,"落点   ·   "+("全球随机" if sky_random else "地图选点"),func():sky_random=not sky_random;open_panel("创世"))
			meteor_button=button(body,"立即降下一颗",func():invoke("meteor",{"radius":radius,"protect":protect,"random":sky_random}),0,2 if protect else 3)
			line("陨坑会摧毁建筑与存粮。关闭保护后，越靠近中心伤害越重。")
			integer_field("间隔  ·  小时",interval,1,1000000,func(x):interval=x)
			integer_field("次数  ·  0 为持续",showers,0,1000000,func(x):showers=x)
			button(body,"开启自动坠落",func():invoke("meteor",{"radius":radius,"every":interval,"count":showers,"random":sky_random,"protect":protect}),0,2)
			line("第一颗将在一个间隔后坠落。前往「生效中」可随时停止。")
			var opt=row(body)
			button(opt,"磁性  "+("允许" if state.magnet else "禁止"),func():invoke("magnet",{"enabled":not state.magnet}),150)
			button(opt,"方向场  "+("开" if state.field else "关"),func():invoke("field",{"enabled":not state.field}),150)
		"气候":
			var weather=row(body)
			button(weather,"极寒  −40℃",func():degrees=-40;open_panel("创世"),150)
			button(weather,"极热  60℃",func():degrees=60;open_panel("创世"),150)
			integer_field("气温  ·  ℃",degrees,-120,120,func(x):degrees=x)
			integer_field("小时  ·  0 为持续",climate_time,0,1000000,func(x):climate_time=x)
			button(body,"让气候降临",func():invoke("climate",{"radius":radius,"all":global_scope,"temp":degrees,"duration":climate_time}),0,2)
			line("寒冷会冻伤露宿者，作物停长。酷热让人脱水中暑，田地干涸，牧草停长。后降临的气候优先，结束后恢复原气候。")
		"物种":
			var name_box=entry(beast_name,48,func(s):beast_name=s)
			name_box.placeholder_text="新物种名，如霜狼"
			var diets=row(body)
			for d in ["食草","杂食","捕食"]:
				button(diets,d,func():diet=d;open_panel("创世"),100,2 if diet==d else 0)
			var swatches=row(body)
			for shade in ["85dbea","b980ef","ffba42","ee694d","83d45d","f5f8ee"]:
				var swatch=button(swatches,"◆" if shade==fur else "■",func():fur=shade;open_panel("创世"),46)
				swatch.add_theme_color_override("font_color",Color(shade))
			integer_field("初始数量",pack_size,1,300,func(x):pack_size=x)
			integer_field("捕猎伤害",bite,1,100,func(x):bite=x)
			integer_field("额外耐寒  ·  ℃",frost,0,120,func(x):frost=x)
			integer_field("额外耐热  ·  ℃",heat,0,120,func(x):heat=x)
			var talents=row(body)
			button(talents,"飞掠  "+("✓" if winged else "○"),func():winged=not winged;open_panel("创世"),138,2 if winged else 0)
			button(talents,"吐焰  "+("✓" if fiery else "○"),func():fiery=not fiery;open_panel("创世"),138,2 if fiery else 0)
			if fiery:note("追猎时可喷火，每八时一次。会烧毁猎物所在的房舍和田地。需捕食或杂食。")
			if winged:note("追猎或觅食时可飞越一格障碍。雏兽长到 18 时才开始试飞。")
			button(body,"在这片土地诞生",func():invoke("species",{"name":beast_name,"diet":{"食草":"herbivore","杂食":"omnivore","捕食":"predator"}[diet],"count":pack_size,"attack":bite,"cold":frost,"heat":heat,"color":"#"+fur,"flight":winged,"breath":fiery}),0,2)
			line("在附近空地出现，自行觅食繁衍。已创造的物种可在「生命」中再次投放。自定义外貌和特殊能力可写进 AI 愿望。")
		"生效中":
			if state.get("powers",[]).is_empty():line("暂无持续天象。")
			for law in state.get("powers",[]):
				var detail=law.name
				if law.op=="meteor":
					detail+="\n每 %d 小时一次，%d 小时后坠落"%[law.every,law.next-state.t] if law.every else "\n%d 小时后坠落"%(law.next-state.t)
					detail+=" · 剩余 %d 次"%law.remaining if law.remaining else " · 持续"
				else:detail+="  ·  余 %d 小时"%maxi(0,int(law.end-state.t)) if law.end else "  ·  持续"
				note(detail)
				var controls=row(body)
				button(controls,"定位中心",func():point=int(law.p);focus_pt=pos_of(point);follow=false;render(),122)
				button(controls,"停止",func():invoke("cancelPower",{"powerId":law.id}),106,3)
			button(body,"查看 AI 编写的世界规则",func():open_panel("演化"))

func tag_label():
	if is_instance_valid(subtitles):
		if page=="引导":
			subtitles.text="地图选点   %d, %d    ·    点击地图更换"%[point&255,point>>8]
			return
		if power_tab=="物种":
			subtitles.text="诞生地   %d, %d"%[point&255,point>>8]
			return
		if power_tab=="生效中":
			subtitles.text="当前世界时间   %d 小时"%state.t
			return
		subtitles.text="落点  %d, %d    ·    半径 %d 格"%[point&255,point>>8,radius]

func place_text(p):
	return "%d, %d"%[int(p)&255,int(p)>>8]

func open_traffic(p:int):
	route_place=p
	point=p
	page="通行"
	busy_label.text="通行与收据"
	card.show()
	clear_body()
	scroll.scroll_vertical=0
	send("traffic",{"p":p,"fid":state.fid if past else 0})

func show_traffic(data):
	clear_body()
	if epoch_guide and not past:button(body,"‹ 河谷纪事",func():open_panel("河谷纪事"))
	var site=data.site
	line("第 %d 时    ·    %s%s"%[data.t,place_text(data.p),"    回放" if past else ""],MINT)
	if epoch_guide and not past:
		for camp in epoch_guide.camps:
			if camp.world==world and camp.t==data.t:
				note("仓里只剩一份粮。一个人领到了，其他人散去寻找食物。" if not camp.depots else "第 6 小时结束，%d 人已领粮，%d 人还在等。两处合计剩 %d 份粮。"%[24-camp.waiting,camp.waiting,camp.stock] if camp.depots==2 else "第 6 小时结束，12 人已领粮，12 人还在等。仓里剩 36 份粮。")
				for other in epoch_guide.camps:
					if other.world!=world and other.depots:button(body,"去看"+("单仓" if other.depots==1 else "双仓")+"的队伍",func():go_epoch(other.world,"camp"))
	if not past:button(body,"刷新这一刻",func():open_traffic(route_place))
	if not site:
		var rank=0
		for road in state.get("traffic",{}).get("roads",[]):
			if road[0]==route_place:rank=int(road[1])
		note(["此处没有通行节点。","小径","土路","大路"][clampi(rank,0,3)]+"   普通路面可结伴通行。")
		return
	var title={"store":"粮仓","market":"集市","gate":"城门","bridge":"桥头"}.get(site.kind,"通路")
	if site.get("level"):
		line("%s   ·   足迹 %d"%[["","小径","土路","大道"][int(site.level)],site.wear],GOLD,18)
		if site.kind=="road":
			note("路是走出来的。经过的人越多，路面越清晰。荒废后足迹会逐日淡去。普通路面允许结伴通行。")
			return
	line("%s    本小时已办 %d / %d"%[title,site.served,site.capacity],GOLD,20)
	if not past and site.kind=="store":button(body,"查看库存账本",func():open_panel("粮仓"))
	line("排队中   %d 人"%site.queue.size(),LIGHT,18)
	for q in site.queue:
		button(body,"%s  #%d    %s   %s"%[q.name,q.id,q.action,"已等 %d 时"%q.wait if q.wait else "刚到"],func():visit_actor(int(q.id)))
	line("最近的收据",GOLD,18)
	if not site.receipts:line("还没有人完成交接。")
	for receipt in site.receipts:
		var goods=""
		for pair in [["delta","粮"],["wood","木"],["stone","石"]]:
			if receipt.get(pair[0]):goods+="   %s%+d"%[pair[1],receipt[pair[0]]]
		line("%d 时   %s  %s%s"%[receipt.t,receipt.name,receipt.action,goods],LIGHT,16)
		line("%s   等待 %d 时%s"%[receipt.result,receipt.wait,"   委托 #%d"%receipt.mission if receipt.get("mission") else ""],DIM,15)

func visit_actor(id):
	if past:inspect_past(id)
	else:select_person(id)

func open_moment(a):
	page="行迹"
	busy_label.text="行迹与见闻"
	clear_body()
	scroll.scroll_vertical=0
	send("moment",{"id":int(a.id),"life":int(a.life),"fid":state.fid if past else 0})

func fact_text(m):
	var thing={"house":"建筑","bean":"豆子","tree":"树木","water":"水","rock":"石头"}.get(m.get("k"),"资源")
	if m.get("building")=="store":thing="粮仓 · 当时存粮 %d"%m.get("stock",0)
	return "%d 时  %s  (%s)%s"%[m.t,thing,place_text(m.p),"   来自 #%d"%m.source if m.get("source") else ""]

func show_moment(m):
	clear_body()
	button(body,"‹ 回到人物",func():visit_actor(int(m.id)))
	line("%s  #%d   第 %d 次生命"%[m.name,m.id,m.life],GOLD,19)
	line("存档 #%d   第 %d 时   %s   %s"%[m.world,m.t,m.get("clan","未入部落"),m.get("realm","")],MINT)
	var source=m.get("origin",{}).get("source",{})
	if source.get("world"):line("从存档 #%d 的第 %d 时分出"%[source.world,source.t])
	var d=m.get("intent")
	if d:
		line("当时的打算",GOLD,17)
		var why=d.get("reason") if d.get("reason") else m.get("reason")
		note(str(d.get("goal",""))+"    "+str(d.get("act",""))+("\n"+str(why) if why else ""))
		if d.get("method"):line("决策来自策略 "+str(d.method),MINT)
		if d.get("guide") or d.get("rule"):line("受到指引或世界规则的影响",GOLD)
		if d.get("known"):line("目标线索  ·  "+fact_text(d.known))
		line("实际行动  ·  "+str(m.act),LIGHT,18)
		line("饱食 %.1f → %.1f   带粮 %d → %d\n生命 %d → %d   落脚在 %s"%[d.food,m.food,d.bag,m.bag,d.hp,m.hp,place_text(m.p)])
	else:line("此刻记录  ·  "+str(m.act)+"    "+place_text(m.p))
	for pair in [["seen","亲眼见过"],["heard","听人说过"]]:
		line(pair[1]+"   ·   最近记得的地点",GOLD)
		if not m[pair[0]]:line("没有留下记录。")
		for fact in m[pair[0]]:line(fact_text(fact),LIGHT,15)
	for e in m.events:
		var tag={"guide":"指引","power":"神迹","heard":"转述","seen":"目击","tried":"亲历"}.get(e.get("source",""),"纪事")
		line("%d 时  %s  %s"%[e.t,tag,e.msg],DIM,15)
	line("沿途回看  ·  最近十二帧",GOLD,18)
	for rec in m.route:
		button(body,"%d 时    %s    %s  ↗"%[rec.t,rec.act,place_text(rec.p)],func():visit_event({"id":m.id,"p":rec.p,"fid":rec.fid,"life":m.life},true))

func show_depot(data):
	clear_body()
	if not data:
		line("这里的粮仓已经消失。")
		return
	var nav=row(body)
	button(nav,"‹ 农牧",func():open_panel("农牧"),119)
	button(nav,"更新账本",func():send("depot",{"p":point}),149)
	if state.get("epoch"):button(body,"看看谁在等粮  ·  通行与收据",func():open_traffic(point))
	note("现存 %d 份   ·   期初 %d 份\n%s    坐标 %d, %d"%[data.stock,data.initial,clan_name(data.clan) if data.clan else "公共粮仓",point%256,point>>8])
	line("历次收支",GOLD,19)
	for k in data.totals:
		var change=data.totals[k]
		line("%s    %+d 份"%[k,change],MINT if change>=0 else Color("ffab82"))
	if data.recent.is_empty():line("还没有记录到出入库。旧粮仓以首次记账时的存量为期初。")
	else:line("最近的流水",GOLD,19)
	for rec in data.recent:
		line("%d 时   %s    %s   %+d   余 %d"%[rec.t,rec.actor,rec.kind,rec.delta,rec.stock],LIGHT,15)

func choose_store():
	if not state.stores.size():toast("居民还没有建成粮仓。");return
	point=int(state.stores[0])
	focus_pt=pos_of(point)+Vector2(4,0)
	follow=false
	refresh_coord();tag_label();render()

func visit_exhibit(id):
	if world!=id:invoke("open",{"id":id});return
	if world==2:open_panel("聚落")
	else:
		open_panel("居民")
		if world==1:census_open("变迁")

func open_panel(name):
	if state.is_empty():return
	if page=="聚落" and name!="聚落" and settlements.available(self):civic_overlay=false
	if name in ["开局","示例"]:
		rivers.show(name)
		return
	if name=="编年史" and state.has("bulletin"):
		book.read(self)
		return
	if name=="演化" and rivers.shared_learning():
		rivers.show("学法",0,"群体")
		return
	if rivers.competitive() and name in ["演化","引导","部落"]:
		rivers.show("学法" if name=="演化" else "神殿" if name=="引导" else "竞逐",selected if name=="演化" else 0)
		return
	if past and name!="编年史":toast("当前在历史回放，返回实况后可操作。");return
	if name=="观察":
		close_panel()
		zoom=2.5;follow=false;render()
		return
	page=name
	clear_body()
	card.show()
	busy_label.text=name
	scroll.scroll_vertical=0
	repaint_tabs()
	render()
	match name:
		"粮仓":send("depot",{"p":point})
		"创世":power_panel()
		"引导":guide_panel()
		"农牧":
			farm_stats=note("")
			farm_selection=line("",MINT)
			var locate=row(body)
			button(locate,"找农田",func():farm_locate("field"),108)
			button(locate,"找羊圈",func():farm_locate("sheep"),108)
			button(locate,"找鸡舍",func():farm_locate("hen"),108)
			line("居民会在粮仓附近自主开垦、播种和驯养。点选地图能看到作物与牧群的情况。")
			button(body,"查看最近的粮仓账本",func():
				if state.stores.is_empty():toast("还没有粮仓");return
				var best=state.stores[0]
				for p in state.stores:
					if pos_of(p).distance_squared_to(focus_pt)<pos_of(best).distance_squared_to(focus_pt):best=p
				point=int(best)
				focus_pt=pos_of(point)
				open_panel("粮仓"))
			button(body,"改变气候",func():power_tab="气候";open_panel("创世"))
			line("羊群和鸡群吃草，缺草时消耗饲料。缺食满 48 小时会损失一只家畜。每个圈舍最多养 6 只。")
			farm_readout()
		"生命","造物":
			line("点选地面，然后选择要放下的事物。造物会替换该格的原有事物。")
			var kinds={"人类":"human","芽灵":"sprout","鹿":"deer","狼":"wolf"} if page=="生命" else {"营火":"fire","树木":"tree","石料":"rock","豆子":"bean","浅湖":"lake","清空":"clear"}
			for k in kinds:
				button(body,k,func():invoke("spawn" if name=="生命" else "place",{"kind":kinds[k]}))
			if name=="生命":
				for key in state.get("species",{}):
					var sp=state.species[key]
					button(body,sp.name+" · "+{"herbivore":"食草","predator":"捕食","omnivore":"杂食"}[sp.diet],func():invoke("spawn",{"kind":key}))
				button(body,"创造新物种",func():power_tab="物种";open_panel("创世"),0,2)
		"挂机":
			storage_panel.panel(self)
		"观察指南":
			line("河谷里的三段历史",GOLD,21)
			note("这里是离线副本。可以继续推演、干预或分支。退出后再次打开会回到原来的现场。")
			button(body,"第 456 时  ·  芦苇邦成立",func():visit_exhibit(2),0,2)
			line("进入城邦，看看哪些村庄立了约。仓储页可以核对赈济的粮食是否送达。")
			button(body,"第 120 时  ·  阿苔没能长大",func():visit_exhibit(1))
			line("点阿苔的离世记录，回看这个家庭当时的处境。")
			button(body,"20 人怎样变成 1,000 人",func():visit_exhibit(3))
			line("点百人、五百人和千人时刻回放。第 4008 时起可以逐时查看。")
			button(body,"对照实验  ·  接力运粮与经验传播",func():open_panel("演化"))
			line("点左上角世界名，可随时重开观察指南。",MINT,15)
		"河谷纪事":epoch_menu()
		"世界","经典开局":
			if front and name=="世界":
				front.directory()
				return
			dawn.launcher(self)
			button(body,"河谷纪元   ·   新建世界",func():rivers.show("开局"),0,2)
			if rivers.guide:button(body,"亲历河谷   ·   观察指南",func():rivers.show("示例"))
			if rivers.active():button(body,rivers.mode()+"   ·   "+("演化手记" if not rivers.competitive() else "时代之争"),rivers.summary_open)
			if epoch_guide:button(body,"河谷纪事  ·  继续观察",func():open_panel("河谷纪事"),0,2)
			if not state.get("epoch"):
				line("这个世界沿用原有通行和学习规则。开分支能保留进度，试用新规则。")
				button(body,"保留原档  ·  另开新版分支",func():send("fork",{"fid":state.fid}))
			else:
				var source=state.origin.source
				var family="从存档 #%d 第 %d 时延续"%[source.world,source.t] if source.get("world") else "新开局"
				line("%s   ·   %s   ·   种子 %d"%["故事" if state.origin.play=="story" else rivers.mode(),family,state.seed],MINT)
			if not exhibit.is_empty():button(body,"观察指南  ·  三段历史",func():open_panel("观察指南"),0,2)
			button(body,"保存当前快照",func():invoke("save");close_panel(),0,2)
			button(body,"故事工坊  ·  导入与演绎",func():open_panel("故事"))
			line("经典开局   ·   沿用旧版规则",GOLD)
			new_auto_choice()
			button(body,"文明长局  ·  20 人入谷",func():invoke("new",{"mode":"valley","seed":750,"n":23,"longRun":true}),0,2)
			for pair in [["初晴河谷 · 有粮仓","valley"],["生命起源 · 只有豆子","origin"],["原始群体 · 无建筑","tribe"],["创世 · 纯地形","empty"]]:
				button(body,pair[0],func():invoke("new",{"mode":pair[1],"seed":randi_range(1,999999)}))
			send("list")
		"故事":
			new_auto_choice()
			line("陶渊明《桃花源记》",GOLD,19)
			line("武陵渔人误入避世的村庄。村老请求他保守秘密。等他再寻归路，桃林后的村庄还在吗？")
			button(body,"从头演绎《桃花源记》",func():invoke("new",{"mode":"story","text":peach_script}),0,2)
			var samples=row(body)
			button(samples,"载入桃花源记",func():script_text=peach_script;open_panel("故事"),151)
			button(samples,"载入河对岸的灯",func():script_text=river_script;open_panel("故事"),163)
			line("点载入可编辑。数字是小时，坐标以地图中心为原点。新增一行「20 烟花 5 1」即可在第 20 小时放烟花。")
			line("粘贴剧本，或先把故事梗概交给 AI 改编。故事完结后世界继续运行。")
			entry(script_text,155,func(s):script_text=s)
			button(body,"用编辑后的剧本开辟世界",func():invoke("new",{"mode":"story","text":script_text}),0,2)
			button(body,"AI 改编梗概 · 计费",func():invoke("adapt",{"text":script_text}))
			button(body,"复制剧本",func():DisplayServer.clipboard_set(script_text);toast("已复制剧本"))
			if state.story=="改写":button(body,"请导演续写 · 计费",func():invoke("rewrite"))
		"居民":
			census_tab="概况"
			show_population()
			send("population")
		"人物":send("profile",{"id":selected})
		"编年史":
			tag="世界史";send("notes")
		"部落","演化":send("council")
		"聚落":
			civic_overlay=true
			busy_label.text="部落与交往"
			society_switch("城邦" if state.title.begins_with("诸城") else "部族")
		"工艺传承":craft_tab("足迹")
		"设置":settings()

func select_person(id):
	selected=id
	if id in origin:
		focus_pt=pos_of(origin[id][2])+Vector2(4,0)
		point=int(origin[id][2])
		render()
	open_panel("人物")

func library(data):
	line("世界存档",GOLD)
	storage_panel.watch(self)
	for v in data.worlds:
		button(body,("#%d   %s   ·   %d 时"%[v.id,v.title,v.hour]),func():invoke("open",{"id":v.id});close_panel())
	line("快照 · 点击创建独立分支",GOLD)
	for v in data.saves:
		button(body,"%d 时    %s   ↗"%[v.t,v.title],func():invoke("restore",{"id":v.id}))

var resident_rows=preload("res://resident_rows.gd").new()

func profile(a):
	var offset=scroll.scroll_vertical
	resident_rows.begin(body,[world,page,past,a.id,a.life,a.get("fid",0),a.get("private",false),a.get("dead",false)])
	fill_profile(a,offset)
	resident_rows.finish()

func fill_profile(a,offset):
	line("%s  #%d    第 %d 代   ·   第 %d 次生命"%[a.name,a.id,a.generation,a.life],GOLD,19)
	rivers.person(a)
	if a.get("private"):
		if a.kind!="human":note(a.act+"   ·   生命 %d"%a.hp)
		resident_rows.restore(scroll,body,offset)
		return
	note(("死于"+str(a.get("cause","未知"))) if a.get("dead",false) else "正在"+a.act+"    ·    倾向"+a.trait)
	line("生命 %d    饱食 %d    水分 %d"%[a.hp,a.food,a.water],MINT)
	if a.kind=="human":
		var nav_history=row(body)
		button(nav_history,"当时的行迹" if past else "行迹与见闻",func():open_moment(a),146)
		if not past:button(nav_history,"这一世的改写",func():open_study(int(a.id),int(a.life)),160,2)
		if not past and rivers.active():button(body,"进化记录   ·   改了什么，后来用上了吗",func():lifeline.open(self,int(a.id),int(a.life)))
	if a.kind=="human" and not past:
		button(body,"家庭与见闻   ·   %d 时龄   ›"%a.age,func():show_family(a))
	if state.get("society") and a.kind=="human":
		line("%s   ·   %s   ·   委托评价 %+d"%[clan_name(a.get("tribe",0)),a.get("role","尚在学艺"),a.get("accord",0)],GOLD)
		if a.get("weapon"):line("携带 %s   ·   可用 %d 次"%[a.weapon.name,a.weapon.uses])
		if a.get("arrived"):line("迁入于第 %d 时，带来 %d 份手艺"%[a.arrived.t,a.arrived.skills.size()])
		if a.get("duty"):line("正在参与部落委托 #%d"%a.duty,MINT)
		for c in a.get("cases",[]).slice(0,3):
			line("%s · %s   %d 时获悉"%[c.name,c.stage,c.get("received",c.start)])
			if c.get("witness"):line("目击者 #%d   经手 %s"%[c.witness,str(c.trail)],MINT,15)
	if a.get("implement"):
		var d=a.implement
		line("%s #%d   ·   耐久 %d / %d\n%s  ·  设计者 %s"%[d.name,a.tool.serial,a.tool.left,d.life,a.tool.source,d.maker],GOLD)
	if a.get("hand"):
		line("亲手做成 %d 件    有效使用 %d 次    失败 %d 次"%[a.hand.made,a.hand.used,a.hand.fail])
		if a.hand.get("job"):line("正在准备或加工工具  ·  已动手 %d 时"%a.hand.job.hours,MINT)
		if not past:button(body,"查看个人手艺",func():open_panel("工艺传承");craft_tab("个人",{"person":int(a.id)}))
	if past:
		line("第 %d 小时的记录  ·  只读"%a.t,GOLD)
		if a.get("mind"):
			line(a.mind.mood+"  ·  "+a.mind.goal,MINT)
			if a.mind.get("reason"):note(a.mind.reason)
		line("记得 %d 处地点    随身带了 %d 份粮"%[a.memory,a.bag])
		if a.get("project"):line("当时试制已投入 %d 小时"%a.project.work)
		if a.inner.get("watch"):show_watch(a.inner.watch)
		for b in a.ties:line("%s    信任 %d  友情 %d"%[b.name,b.trust,b.friend])
		for s in a.stories:line("%d 时   %s"%[s[0],s[1]])
		return
	var nav=row(body)
	button(nav,"成长对比",func():growth(),114,2)
	button(nav,"传记",func():history_of(selected,0,"人物传记"),95)
	if not a.get("dead",false):
		button(nav,"跟随",func():follow=true;close_panel();send("profile",{"id":selected}),95)
		if a.inner.get("pending"):line("正在思考 · "+str(a.inner.pending.reason),GOLD)
		if a.get("mind"):
			line(a.mind.mood+"    ·    长期目标  "+a.mind.goal,MINT)
			if a.mind.get("reason"):line("此刻  "+a.mind.reason)
		if a.inner.need and (not a.inner.get("watch") or a.inner.watch.to!=a.inner.need):line("牵挂  "+a.inner.need,LIGHT)
	if a.inner.get("watch"):show_watch(a.inner.watch)
	line("年龄 %d 时    记得 %d 处地点\n携带 %d 豆   %d 木   %d 石"%[a.age,a.memory,a.bag,a.wood,a.stone])
	if a.has("guide") and not a.get("dead",false):
		var g=a.guide
		line("心中的话   ·   余 %d 小时"%maxi(0,int(g.until-state.t)),GOLD)
		note("「"+g.text.left(100)+"」\n"+g.get("summary","我听到了指引。"))
		if g.has("reason"):line("此刻的判断   "+g.reason,MINT)
		button(body,"撤回指引",func():invoke("dismiss",{"id":selected});send("profile",{"id":selected}))
	if state.get("species",{}).has(a.kind):
		var sp=state.species[a.kind]
		line("%s · 耐寒 %d℃   耐热 %d℃   攻击 %d"%[sp.name,sp.cold,sp.heat,sp.attack])
		if sp.get("flight") or sp.get("breath"):
			line("天生本领   "+("飞掠  " if sp.get("flight") else "")+("吐焰" if sp.get("breath") else ""),GOLD)
		if state.get("flocks",{}).has(a.kind):
			var flock=state.flocks[a.kind]
			note("整个物种  ·  新生 %d 只  ·  捕食 %d 次\n飞掠 %d 次  ·  吐焰 %d 次  ·  烧毁 %d 处"%[flock.hatches,flock.meals,flock.flights,flock.flames,flock.ruins])
	if a.has("instrument"):note("携带 "+a.instrument.name+" · 可辅助辨向")
	if a.has("project"):line("研究中 · 已投入 %d 小时"%a.project.work,GOLD)
	if a.has("device"):note("使用 "+a.device.name+"  ·  剩余耐久 %d"%a.device.uses)
	if a.has("lesson"):line("听说过 "+a.lesson+" 的做法")
	if a.get("policy"):
		note(a.policy.name+"\n"+a.policy.summary)
		line("实际采用 %d 次    最近行动 · %s"%[a.policy.get("uses",0),a.policy.get("lastAction") if a.policy.get("lastAction") else "尚未触发"],MINT)
	var r=row(body)
	button(r,"传话",func():open_panel("引导"),95)
	if a.get("dead",false):button(r,"复活",func():invoke("revive",{"id":selected});close_panel(),95,2)
	if rivers.shared_learning():button(body,"观察群体的学习与传承   ›",func():rivers.show("学法",0,"群体"))
	elif not rivers.competitive():button(body,"AI 分析与迭代 · 计费",func():invoke("improve",{"id":selected}))
	if not rivers.competitive() and not rivers.shared_learning() and not a.get("dead",false) and a.kind=="human":
		button(body,"自主发明 · AI 计费",func():invoke("invent",{"id":selected}))
	line("亲友与恩怨",GOLD)
	for b in a.ties:
		button(body,("%s%s  友情 %d  信任 %d  仇恨 %d"%[b.name," · 亲" if b.family else "",b.friend,b.trust,b.hate]),func():select_person(int(b.id)))
	line("亲身经历",GOLD)
	for s in a.stories:line("%d 时   %s"%[s[0],s[1]])
	resident_rows.restore(scroll,body,offset)

func inspect_past(id,life=0):
	if not state.get("complete",false):
		toast("旧回放只保存了位置和动作，无法查看当时的想法。")
		return
	selected=id
	page="往昔"
	clear_body()
	card.show()
	busy_label.text="当时的人物"
	scroll.scroll_vertical=0
	send("profile",{"id":id,"fid":state.fid,"life":life})

func visit_event(e,inspect=false):
	if e.p!=null:
		point=int(e.p)
		focus_pt=pos_of(point)
	send("replay",{"fid":e.fid,"inspect":e.id if inspect else 0,"life":e.get("life",0)})

func growth(cursor={}):
	page="成长"
	busy_label.text="成长对比"
	card.show()
	clear_body()
	scroll.scroll_vertical=0
	send("growth",{"id":selected,"before":cursor.get("fid",0),"beforeSeq":cursor.get("seq",0)})

func show_watch(r):
	line("%s    ·    %s"%[r.name,r.source],GOLD,19)
	note("原来  "+r.from+"\n现在  "+r.to)
	if r.get("applied"):
		line("第 %d 时首次执行 · %s"%[r.applied,r.first],MINT)
	else:line("观察期内尚未触发，不能判断成效。")
	if not r.has("after"):return
	var a=r.before
	var b=r.after
	line("实际经历    改变前 %d 时   →   改变后 %d 时"%[a.hours,b.hours],LIGHT)
	if a.hours<1 or b.hours<1:
		line("等待足够的行动记录。")
		return
	line("低饱食时长   %d → %d 时    缺水   %d → %d 时\n平均带粮   %.1f → %.1f 份\n采到木材   %d → %d    石料   %d → %d"%[a.low,b.low,a.dry,b.dry,a.pack,b.pack,a.wood,b.wood,a.stone,b.stone])
	if b.get("delivered") or a.get("delivered") or b.get("handoffs") or a.get("handoffs"):
		line("本人入仓  %d → %d   交接  %d → %d"%[a.get("delivered",0),b.get("delivered",0),a.get("handoffs",0),b.get("handoffs",0)],MINT)
	if r.version=="route":line("远离目标的步数 / 赶路步数    %d/%d → %d/%d"%[a.detours,a.travels,b.detours,b.travels],MINT)
	line("饱食或水分低于 22 计入时长。仅记录实际变化。",DIM,14)

func show_growth(data):
	clear_body()
	var r=row(body)
	button(r,"‹ "+data.name.left(8),func():select_person(selected),106)
	button(r,"人生传记",func():history_of(selected,0,"人物传记"),114)
	var shown={}
	for e in data.events:
		var d=e.get("detail",{})
		if not d.has("before"):continue
		var key="%d/%d/%s"%[e.life,d.t,d.version]
		if shown.has(key):continue
		shown[key]=true
		line("第 %d 次生命    ·    第 %d 时"%[e.life,d.t],MINT)
		show_watch(d)
		var origin_event={}
		for start in data.events:
			if start.type=="adapt" and start.get("life",0)==e.life and start.t==d.t and start.get("detail",{}).get("version")==d.version:
				origin_event=start
				break
		if not origin_event.is_empty():
			var controls=row(body)
			button(controls,"回到当时",func():visit_event(origin_event,true),111)
			if d.source=="亲身经历":
				button(controls,"同起点试跑 48 时",func():send("testRoutine",{"fid":origin_event.fid,"id":selected}),185,2)
	for v in data.versions:
		button(body,"%s · %s   %s"%[v.v,v.name.left(10),"未采用" if v.has("rejected") else "查看试验"],func():send("version",{"version":v.v}))
	line("决定与经历   ·   点时间回放",GOLD,18)
	if data.events.is_empty():line("还没有记录。可能需要经历一次困难，才会改变原有习惯。")
	for e in data.events:
		var rr=row(body)
		button(rr,"%d 时"%e.t,func():visit_event(e,true),86)
		label(rr,"第 %d 世  "%e.get("life",1)+e.msg,15,LIGHT,true)
	if data.events.size()==30:button(body,"更早的经历",func():growth(data.events.back()))

func settlement_history(tribe:int,caption:String):
	if state.has("bulletin"):book.read(self,"全部",tribe,caption)
	else:history_of(0,tribe,caption)

func history_of(person,tribe,caption):
	journal_id=person
	journal_tribe=tribe
	page="编年史";tag=caption
	clear_body();busy_label.text=caption
	send("notes",{"id":person,"tribe":tribe})

func fill_history(notes,article):
	clear_body()
	if state.has("bulletin"):rivers.small(body,"‹  阅读河谷纪事",func():book.read(self))
	var r=row(body)
	button(r,"世界史",func():history_of(0,0,"世界史"),98)
	button(r,"部落史",func():open_panel("部落"),98)
	button(r,"传记",func():open_panel("居民"),98)
	line(tag+"  ·  点时间可回到当时的地图",MINT)
	if article:
		line(article.title,GOLD,21)
		note(article.text)
		button(body,"回到这一篇的开头",func():send("replay",{"fid":article.refs[0]}))
	if notes.size()==100:
		button(body,"阅读更早的往事",func():send("notes",{"before":notes.back().fid,"beforeSeq":notes.back().seq,"id":journal_id,"tribe":journal_tribe}))
	if notes.is_empty():line("尚无记载。")
	if tag=="世界史":button(body,"请 AI 编史 · 计费",func():invoke("chapter"))
	var day=-1
	for e in notes:
		var d=int(e.t/24)+1
		if day!=d:
			day=d;line("第 %d 天"%d,GOLD,19)
		var rr=row(body)
		var id=int(e.id)
		button(rr,"%02d:00"%[int(e.t)%24],func():
			if e.p!=null:
				point=int(e.p);focus_pt=pos_of(point)
			send("replay",{"fid":e.fid}),76)
		if id>0:
			button(rr,"当时的 #"+str(id),func():visit_event(e,true))
		line(e.msg,LIGHT,17)
	scroll.scroll_vertical=0

func craft_tab(tab,extra={}):
	craft_query={"view":tab}
	craft_query.merge(extra,true)
	scroll.scroll_vertical=0
	craft_last=-1
	send("craft",craft_query)

func craft_phase(i):
	return ["尚未定名","木器时代","石器时代"][int(i)]

func work_result(r):
	if not r.enough:return "样本不足"
	if r.majority<0:return "混用"
	return ["徒手","木器","石器"][int(r.majority)]

func work_proof(r,i):
	return "%d/%d 人    %s/%s 份工"%[r.users[i],r.workers,str(float(r.units[i])).trim_suffix(".0"),str(float(r.work)).trim_suffix(".0")]

func craft_reason(b):
	if b.past.is_empty():return "还在积累第一期的生产记录"
	var last=b.past.back().all
	if not last.enough:return "上期不足 3 人或 4 份工，暂不改名"
	if last.majority<0:return "仍在混用，人数和工量未同时过半"
	if last.majority==0:return "上期徒手生产占多数"
	var i=int(last.majority)
	var title="木器" if i==1 else "石器"
	if not b.holders[i].size():return title+"手艺已中断"
	if b.past.size()<2 or b.past.front().all.majority!=i:return title+"占多数，还需再保持一期"
	if not b.heirs.has(str(i)):return title+"已普及，等下一代独立做成并使用"
	return title+"已连续两期占多数，且有跨代传承"

func craft_event(e):
	var rr=row(body)
	button(rr,"%d 时"%e.t,func():visit_event(e,true),79)
	var link=e.detail.get("design",0)
	var desc=label(rr,e.msg,15,GOLD if e.type=="era" else LIGHT,true)
	desc.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	if link and craft_query.view!="器谱":
		button(rr,"谱",func():craft_tab("器谱",{"design":link}),40)
	if e.type=="era":
		for r in e.detail.cycles:
			line("截至 %d 时   %s"%[r.end,work_proof(r.all,int(e.detail.grade))],MINT,15)
		var h=e.detail.get("heir")
		if h:line("%s → %s    第 %d 代    %d 时用成 #%d"%[h.elder,h.name,h.generation,h.t,h.serial],LIGHT,15)

func show_craft(v):
	var offset=scroll.scroll_vertical
	clear_body()
	craft_last=int(v.t)
	var nav=row(body)
	for tab in ["足迹","部落","工时","全部"]:
		button(nav,tab,func():craft_tab(tab,{"all":tab=="全部"}),77,2 if tab==v.view else 0)
	line("第 %d 小时    %d 份设计    已做成 %d 件"%[v.t,v.count,v.serial],MINT)
	if v.view=="部落":
		if v.groups.is_empty():note("还没有结成部落的劳动者。")
		for b in v.groups:
			line(b.name+"  ·  "+craft_phase(b.era),GOLD,19)
			line(craft_reason(b),MINT,16)
			line("会做木器 %d 人    会做石器 %d 人    存石 %d"%[b.holders[1].size(),b.holders[2].size(),b.stone])
			for r in b.past:
				line("%d 至 %d 时   ·   %s\n木  %s\n石  %s"%[r.end-v.span+1,r.end,work_result(r.all),work_proof(r.all,1),work_proof(r.all,2)],LIGHT)
				line("伐木 "+work_result(r.tree)+"    采石 "+work_result(r.rock),MINT,15)
			for i in [1,2]:
				var h=b.heirs.get(str(i))
				var title="木器" if i==1 else "石器"
				if b.lost.has(str(i)):line(title+"手艺中断，等待重新发现",GOLD)
				elif h:line(title+"传承    "+h.elder+" → "+h.name,MINT)
				else:line(title+"尚无跨代再制并使用的记录")
			if b.stone==0 and b.holders[2].size():line("石料用尽，仍有人掌握做法。",GOLD)
		note("每 36 小时结算一次。至少 3 人完成 4 份工。连续两期，使用这类工具为主的人数和完成的工量均过半，且下一代已亲手做成并使用，才确认时代。")
		return
	if v.view=="工时":
		line("同量劳动  ·  每 10 份工",GOLD,19)
		for i in range(3):
			var r=v.totals[i]
			var name=["徒手","木器","石器"][i]
			if r.work:
				note("%s    %.1f 小时 / 10 份\n累计 %s 份工，花了 %d 小时\n其中赶路 %d 时，制作 %d 时"%[name,10.0*r.hours/r.work,str(r.work),r.hours,r.travel,r.make])
			else:line(name+"    暂无产出")
		line("2 木或 1 石计一份。采集与找料按当时使用的工具归类，试制、失败和补做计入要做的器具。路程和资源分布不同，耗时也会变化。")
		return
	if v.view=="器谱" and v.get("design"):
		var d=v.design
		line("%s  ·  设计 %d"%[d.name,d.id],GOLD,20)
		note("%s 于第 %d 小时制成\n用料 %d 木 %d 石    耐久 %d 次\n伐木 %d 时    采石 %d 时    徒手 4 时"%[d.maker,d.t,d.wood,d.stone,d.life,d.woodH,d.rockH])
		if d.get("idea"):line(d.idea,MINT)
		if d.lines.size():
			line("师承  ·  已亲手制成",GOLD,17)
			for chain in d.lines:line(chain,LIGHT,16)
		if d.get("parent"):button(body,"追溯上一种设计",func():craft_tab("器谱",{"design":d.parent}))
		line("在世制作者    "+("、".join(d.living) if d.living.size() else "无人掌握"),MINT)
		if d.used.size():line("亲手用过    "+"、".join(d.used))
	elif v.view=="足迹":
		if v.groups.size():
			for b in v.groups.slice(0,4):
				var era=craft_phase(b.era) if b.era else ("上期"+work_result(b.past.back().all) if b.past.size() else "正在积累经验")
				line("%s    %s    ·    木 %d 人   石 %d 人"%[b.name,era,b.holders[1].size(),b.holders[2].size()],GOLD if b.era else LIGHT,16)
		line("手艺初现与时代更替",GOLD,19)
		if v.groups.size():line("木、石人数按会制作的人统计，可兼通两种。",DIM,14)
	elif v.view=="个人":line("个人手艺  ·  #%d"%craft_query.person,GOLD,18)
	line("点时间回到现场。" if v.view=="器谱" else "点时间回到现场，点「谱」追溯同一设计。")
	if v.events.is_empty():note("等他们第一次采到木头，看看谁会想到省力的办法。")
	for e in v.events:craft_event(e)
	if v.events.size()==36:
		var older=craft_query.duplicate()
		older.before=v.events.back().fid
		older.beforeSeq=v.events.back().seq
		button(body,"更早的记录",func():craft_tab(v.view,older))
	scroll.set_deferred("scroll_vertical",offset)

func aim_at(p):
	point=int(p)
	focus_pt=pos_of(point)+Vector2(190.0/(16*zoom),0)
	follow=false
	render()

func society_switch(tab,query={}):
	society_tab=tab
	society_query=query
	scroll.scroll_vertical=0
	if tab=="纪事":send("civic",query)
	else:show_society()
	render()

func clan_nav():
	clear_body()
	var nav=row(body)
	for tab in ["部族","城邦","仓储","往来","纪事"]:
		button(nav,tab,func():society_switch(tab,{"major":true}),60,2 if tab==society_tab else 0)

func show_society():
	var s=state.get("society")
	if not s:return
	clan_nav()
	var c=s.counts
	line("%d 时    贸易 %d    掠夺 %d    开战 %d"%[state.t,c.get("贸易",0),c.get("掠夺",0),c.get("开战",0)],GOLD,17)
	if not s.groups.size():note("亲友正在结识彼此。相互信任的邻居聚在一起，才有机会形成部落。")
	if society_tab=="城邦":
		show_nations(s)
		return
	if society_tab=="往来":
		if not s.pairs.size():line("还没有打听到邻居的消息。")
		for m in s.parties:
			button(body,"#%d   %s · %s   %s"%[m.id,m.kind,m.stage,"、".join(m.names)],func():aim_at(m.p))
			var goods=[]
			for k in m.cargo:goods.append("%d %s"%[m.cargo[k],{"wood":"木","stone":"石","stock":"粮"}[k]])
			line(m.reason+"    ·    随队口粮 %d"%m.rations)
			if goods.size():line("运输中    "+"  ".join(goods),MINT)
		for r in s.pairs.slice(0,30):
			var phase="交战" if r.war else "盟友" if r.get("ally") else "休战" if r.peace>state.t else "积怨" if r.hate>=30 else "往来"
			line("%s   ↔   %s     %s"%[clan_name(r.i),clan_name(r.j),phase],Color("ffa18a") if r.war else MINT,18)
			line("信任 %d    怨恨 %d    越界 %d 次\n交易 %d 次    目击失粮 %d 次    欠粮 %d"%[r.trust,r.hate,r.border,r.trade,r.raids,r.get("debt",0)],LIGHT)
		line("红色虚线表示交战或武装队的目标方向，蓝绿色表示休战、结盟或使者的方向。")
	else:
		for g in paged_groups(s):
			var color=clan_color(g.id)
			var rr=row(body)
			button(rr,"%s  ·  %d 人"%[g.name,g.n],func():aim_at(g.p),134)
			label(rr,"粮 %d    木 %d    石 %d"%[g.stock,g.wood,g.stone],16,color)
			if society_tab=="仓储":
				if g.history.size():
					var graph=row(body,4)
					var peak=maxi(int(g.need),1)
					for rec in g.history:peak=maxi(peak,int(rec.stock))
					for rec in g.history:
						var strip=put(graph,Control.new())
						strip.custom_minimum_size=Vector2(36,43)
						var height=2+21*rec.stock/peak
						var bar=put(strip,ColorRect.new())
						bar.color=color if rec.stock>=g.need else Color("d9896e")
						bar.position=Vector2(4,43-height)
						bar.size=Vector2(28,height)
						var number=label(strip,"%d"%rec.stock,14,LIGHT)
						number.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
						number.position=Vector2(0,21-height)
						number.size=Vector2(36,19)
					line("近 %d 日余粮    目标 %d    缺食 %d 人"%[g.history.size(),g.need,g.low],MINT if g.stock>=g.need else Color("ffaf8b"))
				var book=g.get("ledger",{})
				line("累计入粮    自产 %d   换回 %d   掠回 %d"%[book.get("food",0),book.get("imported",0),book.get("loot",0)],LIGHT,15)
				line("转交 %d    援助 %d    集市 %d"%[book.get("sent",0),book.get("aid",0),book.get("market",0)],DIM,15)
				if g.depots.size()==0:line("尚无固定粮仓")
				for p in g.depots.slice(0,5):
					button(body,"查仓  ·  %d, %d"%[int(p)%256,int(p)>>8],func():point=int(p);focus_pt=pos_of(point);open_panel("粮仓"))
			else:
				var roles=[]
				for k in g.roles:roles.append(k+" "+str(int(g.roles[k])))
				line("    ".join(roles),LIGHT)
				if g.get("leader"):line("常受委托    %s   ·   评价 %+d"%[g.leader,g.score],color,15)
		if society_tab=="部族":
			line("最近的动向",GOLD,18)
			for e in s.recent.slice(0,4):line("%d 时    %s"%[e.t,e.msg],LIGHT,15)
			line("点击部落名定位。色块是近期采集与仓库范围，重叠处可能引起争执。")
		else:
			note("野果采后约 %d 时再生。按部落合计，货物送回才入账。入粮不含开局储备、赔偿和外族来访交易。"%s.regrow)
	button(body,"返回部落菜单",func():open_panel("部落"))

func show_dispatches(data):
	clan_nav()
	var rr=row(body)
	button(rr,"大事",func():society_switch("纪事",{"major":true}),86,2 if data.major else 0)
	button(rr,"全部往来",func():society_switch("纪事"),117)
	if data.mission:label(rr,"委托 #%d"%data.mission,16,MINT)
	line("点时间回放现场，点编号追踪提议与结果。")
	var records=data.records.duplicate()
	if data.mission:records.reverse()
	for e in records:
		var d=e.detail
		var r=row(body)
		button(r,"%d 时"%e.t,func():visit_event(e),81)
		label(r,d.kind,16,GOLD if d.kind in ["掠夺","开战","议和","贸易","结盟"] else MINT)
		if d.get("mission") and not data.mission:button(r,"#%d"%d.mission,func():society_switch("纪事",{"mission":d.mission}),72)
		line(e.msg,LIGHT,16)
		if d.get("voters"):
			var replies=[]
			for v in d.voters:replies.append(v.name+("·亲属" if v.family else "")+("·曾支持" if v.past>0 else ""))
			line("支持    "+"、".join(replies),MINT,15)
			if d.refused.size():line("未支持    "+"、".join(d.refused))
		for vote in d.get("changes",[]):line("%s   信任 %d    委托评价 %+d"%[vote.get("name","#%d"%vote.id),vote.trust,vote.score],DIM,15)
	if not data.records.size():line("尚未留下记录。")
	if data.records.size()==40:
		var older=society_query.duplicate()
		older.before=data.records.back().fid
		older.beforeSeq=data.records.back().seq
		button(body,"更早的往来",func():society_switch("纪事",older))

func council(data):
	if page=="部落":
		if state.get("society"):
			button(body,"势力图  ·  分工与外交",func():open_panel("聚落"),0,2)
			button(body,"收起地图标记" if civic_overlay else "显示地图标记",func():
				var show_overlay=not civic_overlay
				close_panel()
				civic_overlay=show_overlay)
		elif state.mode=="tribe" and not state.get("scene"):
			button(body,"保留本档  ·  另开部落分支",func():invoke("communityBranch"),0,2)
			line("沿用当前居民与仓库，减少自然野果，开启社会分工和部落外交。")
		line("三湾  ·  对照开局",GOLD,19)
		new_auto_choice()
		var choice=row(body)
		button(choice,"薄收  ·  新建",func():invoke("new",{"mode":"frontier","seed":750}),157,2)
		button(choice,"丰年  ·  新建",func():invoke("new",{"mode":"plenty","seed":750}),157)
		line("同一批居民和仓库，只改变野果丰度与再生速度。3 倍速运行到第 360 小时暂停。")
		button(body,"诸城 · 新建并观察首次建国",func():invoke("new",{"mode":"plenty","seed":751,"watchNation":true}),0,2)
		line("重现早期三湾人口规则。首次建国时暂停，也可能始终各自为政。")
		button(body,"故事工坊",func():open_panel("故事"),0,2)
		if data.tribes.is_empty():line("部落还在形成。常来往的亲友会逐渐结为群体。")
		for t in data.tribes:
			button(body,t.name+"  ·  部落史",func():history_of(0,t.id,t.name+"部落史"))
		line("附近的消息",GOLD)
		for r in data.reports:line(r.msg)
		return
	if rivers.active():button(body,"进化记录   ·   谁在改进自己的策略",func():lifeline.open(self),0,2)
	var head=row(body)
	button(head,"人口与家庭",func():open_panel("居民"),136)
	button(head,"本局思考记录",func():open_study(),167,2)
	auto_label=note("")
	update_auto()
	var controls=row(body)
	button(controls,"切至本地观察" if status.automation.enabled else "开启自动 AI",func():toggle_auto(),161)
	button(controls,"额度与费用",func():open_panel("设置"),134)
	line("族群与学习",GOLD,19)
	progress_label=note("")
	update_evolution()
	button(body,"接力运粮  ·  离线策略对照",func():send("relay"),0,2)
	button(body,"经验如何传开  ·  浅滩与隔河",func():page="学习传播";send("transmission"))
	button(body,"看渔人的 AI 实测对照",func():send("example"),0,2)
	if state.get("craft",false):button(body,"工艺传承  ·  本世界",func():open_panel("工艺传承"),0,2)
	new_auto_choice()
	button(body,"从木到石  ·  新建观察档",func():invoke("new",{"mode":"craft","seed":755}),0,2)
	line("十二人空手进谷。3 倍速观察，首次有部落从木器转入石器时暂停。")
	button(body,"山路行粮  ·  新建观察档",func():invoke("new",{"mode":"journey"}),0,2)
	line("看阿禾如何应对缺粮。16 小时后自动暂停，点「成长对比」回看。")
	if selected>0:button(body,"查看 #"+str(selected)+" 的成长记录",func():growth())
	if not data.get("people",[]).is_empty():
		line("最近改变做法的人",GOLD,18)
		for person in data.people.slice(0,6):
			button(body,"%s · %s  ·  %s"%[person.name.left(6),person.skill.left(9),"已实践" if person.used else "待观察"],func():selected=int(person.id);growth())
	button(body,"故事工坊  ·  桃花源记",func():open_panel("故事"))
	line("学习方法版本",GOLD)
	if data.versions.is_empty():line("选一位在世人物，点「AI 分析与迭代」生成新策略，查看同一人换种做法会怎样。")
	for v in data.versions:
		button(body,v.v+"   "+v.get("actor","")+" · "+v.name.left(10)+(" · 未采用" if v.has("rejected") else "  ›"),func():compare_version(v))
	line("学会了什么    ·    点击时刻回放",GOLD)
	for e in data.get("learning",[]).slice(0,8):
		var item_row=row(body)
		button(item_row,"%d 时"%e.t,func():
			if e.p!=null:point=int(e.p);focus_pt=pos_of(point)
			send("replay",{"fid":e.fid}),83)
		var msg=label(item_row,e.msg,15,LIGHT,true)
		msg.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	if data.get("learning",[]).is_empty():line("亲手做成一件事、交流或继承经验后，这里会留下记录。")
	line("陨石研究",GOLD,19)
	if state.sites.is_empty():line("用创世降下陨石，让附近的居民接触碎片。")
	for s in state.sites:
		var phase=["勘察","比对铁针","方向校验","组装","已制成","试验停止"][int(s[1])]
		button(body,"#%d   ·   %s    查看地点"%[s[2],phase],func():point=int(s[0]);focus_pt=pos_of(point);close_panel();render())
	if data.law:note(data.law.name+"    ·    第 %d 小时生效"%data.law.since)
	for d in data.designs:
		line(d.name+"   ·   #"+str(int(d.by)),GOLD)
		note(d.idea)
		line("试制需要 %d 木、%d 石、%d 小时"%[d.wood,d.stone,d.hours])
		line(d.code,DIM,14)
	line("当前规则",GOLD)
	for rule in data.rules:
		line(rule.name+"  "+rule.id)
		if not rule.get("off",false):
			var r=row(body)
			button(r,"修改",func():replace=rule.id;power_tab="愿望";open_panel("创世"))
			button(r,"停用",func():invoke("off",{"ruleId":rule.id});close_panel())
		line(rule.code,DIM,14)
	line("历代生命",GOLD)
	for a in data.lost:
		button(body,"%s   %d 小时   ·   %s"%[a.name,a.hours,a.cause],func():select_person(int(a.id)))

func arrival(s):
	return "%d 时"%s.firstDelivery if s.get("firstDelivery") else "未到"

func delivered(s):
	return int(s.get("delivered",0)+s.get("relayDelivered",0))

const Revision=preload("res://revision.gd")
const Evaluator=preload("res://evaluator.gd")

func compare_version(v,low=false,other=false,extra=false,revisit=false,again=false,blind=false,living=false):
	page="策略对照"
	contrast_version=v.v
	var habit=typeof(v.get("local"))==TYPE_BOOL and v.get("local",false)
	card.show()
	busy_label.text="策略对照"
	clear_body()
	scroll.scroll_vertical=0
	if v.get("publicMethod"):
		busy_label.text="通用复盘方法"
		button(body,"‹ 返回演化",func():open_panel("演化"))
		line("从其他世界带回的方法",GOLD,19)
		note(str(v.get("method","")))
		if not rivers.competitive():button(body,"用于本世界后续复盘",func():invoke("method",{"version":v.v});close_panel(),0,2)
		return
	if v.get("archive"):
		button(body,"‹ 回到"+v.archive,func():rivers.show(v.archive))
		if v.get("rejected"):note("未采用 · "+v.rejected)
	elif not v.get("prior"):button(body,"‹ 返回演化",func():open_panel("演化"))
	line(v.name if v.get("prior") else v.v+"   "+v.name,GOLD,19)
	line(("独立示例" if v.world==0 else "存档 %d"%v.world)+"  ·  %s #%d  ·  第 %d 小时"%[v.get("actor","人物"),v.person,v.t])
	if v.get("local") is Dictionary:
		if v.local.get("induce"):line("本地自修   ·   "+v.local.from+" 缺少对应的改法，本人重走旧路。",MINT,16)
		else:line("本地自修   ·   采用 "+v.local.from+" 的改写方法，未请求模型",MINT,16)
	elif v.get("selfWritten"):
		line("本地分辨处境，沿用 "+str(v.selfWritten)+" 的回话。没有新增费用。",MINT,15)
	elif v.get("recorded"):
		line("进入试局前已有的 AI 答复。本次没有调用外部模型。",MINT,15)
	elif v.has("received"):
		line("第 %d 时发起 · %d 时收到 · 约 ¥%.5f"%[v.at,v.received,v.get("cost",0)],DIM,15)
	if v.get("practice"):
		lifeline.alternative(self,v)
		return
	elif v.get("prior"):
		button(body,"‹ 回到 "+v.v+" 的记录",func():send("version",{"version":v.v}))
		line("金色 "+v.prior+"    ·    绿色 "+v.v+"    计划均从空白开始",MINT)
	elif v.get("previousVersion") and v.get("world")==world:
		if v.get("rejected"):note("未采用 · "+v.rejected)
		show_iteration(v)
		if v.get("summary"):
			line("本人写下的改法" if v.get("selfWritten") or v.get("local") is Dictionary else "AI 当时的判断  ·  待实况验证",GOLD)
			line(str(v.summary),LIGHT,15)
	elif v.get("summary"):note(str(v.summary))
	Revision.writer(self,v)
	Revision.history(self,v)
	if v.get("comparison"):
		var cmp=v.comparison
		if cmp.get("city"):
			note("这座城有 %d 份人物记录。保留全城和同伴，从同一刻对照 %d 小时。异地另试 48 小时，回到实况后继续记录成败。"%[cmp.city.people,cmp.city.hours])
		if cmp.get("assessment"):
			line(cmp.assessment.status+" · "+cmp.assessment.summary,MINT,15)
		if cmp.has("scarcity"):
			var choices=row(body)
			button(choices,"原处境",func():compare_version(v),95,2 if not low and not other and not extra and not revisit and not again and not blind and not living else 0)
			button(choices,"低粮",func():compare_version(v,true),89,2 if low else 0)
			if cmp.has("unfamiliar"):button(choices,"陌生环境",func():compare_version(v,false,true),116,2 if other else 0)
			if cmp.get("living"):
				button(body,"照常生活  ·  看他如何改主意",func():compare_version(v,false,false,false,false,false,false,true),0,2 if living else 0)
				if living:
					note("从同一时刻走两遍。周围的人照常捕鱼、互助、学习，居民也可以放弃旧办法或转学别人的办法。")
					cmp=cmp.living
					line("危险 %d → %d 时    缺水 %d → %d 时"%[cmp.before.danger,cmp.after.danger,cmp.before.dry,cmp.after.dry],GOLD,16)
					note("任一项满足就算一小时危险。生命低于 40，饱食低于 22，或水分低于 22。")
			if cmp.get("control"):
				button(body,"留出复试  ·  从第 %d 时再走一遍"%cmp.control.at,func():compare_version(v,false,false,false,false,false,true),0,2 if blind else 0)
			if cmp.get("rival"):
				button(body,"对手施法后  ·  第 %d 时再试"%cmp.rival.at,func():compare_version(v,false,false,false,false,true),0,2 if again else 0)
				if again:
					cmp=cmp.rival
					note("思考期间，另一位神明改变了世界。居民在新的处境下再走十二小时，这次复试没有额外调用模型。")
			if cmp.get("probe"):
				button(body,"加试  ·  "+cmp.probe.test,func():compare_version(v,false,false,true),0,2 if extra else 0)
				if extra:
					cmp=cmp.probe
					note(Evaluator.TRIALS.get(cmp.test,""))
			if cmp.get("lesson"):
				button(body,"重回第 %d 时  ·  复试旧困境"%cmp.lesson.at,func():compare_version(v,false,false,false,true),0,2 if revisit else 0)
				if revisit:
					cmp=cmp.lesson
					var first_run=cmp.origin
					line("当时用 "+first_run.v+"，亲历过这段困境。",GOLD,16)
					note(first_run.detail+"。下方从当时的存档再走一遍，期间玩家新施的神迹和外部改写不带入。")
					if cmp.has("reproduced"):
						if cmp.reproduced:line("原策略的行动、落脚处、生命和饱食逐时吻合。",MINT,15)
						else:line("副本与实况有出入。这次比较只能说明副本中的差别。",GOLD,15)
			if blind:cmp=cmp.control
			if low:cmp=cmp.scarcity
			if other:cmp=cmp.unfamiliar
		if v.get("prior"):
			line("低饱食 %d → %d 时    木石 %d → %d\n存活 %d → %d 时    交仓 %d → %d 份"%[cmp.before.low,cmp.after.low,cmp.before.work,cmp.after.work,cmp.before.hours,cmp.after.hours,delivered(cmp.before),delivered(cmp.after)],LIGHT)
		elif cmp.before.has("low"):
			if cmp.get("neutral"):line("空策略    饥饿 %d 时    入仓 %d   木石 %d"%[cmp.neutral.low,delivered(cmp.neutral),cmp.neutral.work],DIM,15)
			line("存活 %d → %d 时    木石 %d → %d"%[cmp.before.hours,cmp.after.hours,cmp.before.work,cmp.after.work],LIGHT)
			line("入仓 %d → %d 份    饥饿 %d → %d 时"%[delivered(cmp.before),delivered(cmp.after),cmp.before.low,cmp.after.low],LIGHT,16)
			line("交接 %d → %d    其中接应入仓 %d → %d"%[cmp.before.get("handoffs",0),cmp.after.get("handoffs",0),cmp.before.get("relayDelivered",0),cmp.after.get("relayDelivered",0)],LIGHT,15)
			if cmp.before.has("carrierHours"):
				line("首次到仓 %s → %s    运送人时 %d → %d"%[arrival(cmp.before),arrival(cmp.after),cmp.before.carrierHours,cmp.after.carrierHours],DIM,15)
		line("试验副本 · 第 %d 时起，各推演 %d 小时"%[cmp.at,cmp.get("length",48)],MINT)
		if low:line("两组均从饱食 15、背包空置开始。")
		if habit:
			var stats=[]
			for s in [cmp.before,cmp.after]:
				var lowest=100
				for point_stats in s.score:lowest=mini(lowest,int(point_stats[1]))
				stats.append(lowest)
			line("最低饱食  %d → %d    存活  %d → %d 时"%[stats[0],stats[1],cmp.before.hours,cmp.after.hours],LIGHT)
		elif not v.get("prior"):line("金色为原策略，绿色为候选策略。试跑不计入实况。",DIM,15)
		var series=[cmp.before,cmp.after]
		var diff=-1
		var split_at=-1
		if cmp.before.has("timeline"):
			for i in mini(cmp.before.timeline.size(),cmp.after.timeline.size()):
				if split_at<0 and cmp.before.route[i]!=cmp.after.route[i]:split_at=i
				if diff<0 and cmp.before.timeline[i]!=cmp.after.timeline[i]:diff=i
			if split_at>0:line("第 %d 小时路线分开    拖动滑杆查看两条路线"%split_at,DIM,15)
			if diff>0:line("第 %d 小时行动不同    %s → %s"%[diff,cmp.before.timeline[diff],cmp.after.timeline[diff]],GOLD)
			elif split_at<0:line("共同存活期间的路线与行动一致。",GOLD)
		var graph=put(body,Control.new())
		graph.custom_minimum_size.y=135
		var lo=Vector2(256,256)
		var hi=Vector2.ZERO
		for s in series:
			for xy in s.route:
				var pt=Vector2(xy[0],xy[1])
				lo=lo.min(pt);hi=hi.max(pt)
		var scrub=put(body,HSlider.new())
		scrub.max_value=maxi(cmp.before.route.size(),cmp.after.route.size())-1
		scrub.step=1
		var readout=line("",LIGHT)
		var cursor_update=func(h):
			var caption="第 %d 小时"%h
			for s in series:
				if h>=s.score.size():caption+="   已离世";continue
				var act=s.timeline[int(h)] if s.has("timeline") else ""
				caption+="    %s · 饱食 %d"%[act,s.score[int(h)][1]]
			readout.text=caption
			graph.queue_redraw()
		scrub.value_changed.connect(cursor_update)
		graph.draw.connect(func():
			var factor=minf((graph.size.x-28)/maxf(1,hi.x-lo.x),115/maxf(1,hi.y-lo.y))
			graph.draw_rect(Rect2(Vector2.ZERO,graph.size),Color("0d2031"))
			for i in 12:
				graph.draw_line(Vector2(i*32,0),Vector2(i*32,graph.size.y),Color("294052"),1)
			for y in [16,48,80,112]:
				graph.draw_line(Vector2(0,y),Vector2(graph.size.x,y),Color("294052"),1)
			for j in 2:
				var points=PackedVector2Array()
				for xy in series[j].route:
					points.append(graph.size/2+(Vector2(xy[0],xy[1])-(hi+lo)/2)*factor)
				if points.size()>1:graph.draw_polyline(points,Color([GOLD,MINT][j],0.45),5-j*3,true)
				points=points.slice(0,mini(points.size(),int(scrub.value)+1))
				if points.size()>1:graph.draw_polyline(points,[GOLD,MINT][j],5-j*3,true)
				if points.size():graph.draw_circle(points[-1],6-j*3,[GOLD,MINT][j]))
		scrub.value=scrub.max_value if habit or diff<=0 else diff
		cursor_update.call(scrub.value)
		for i in 2:
			var s=series[i]
			var policy_label=[v.prior,v.v][i] if v.get("prior") else ["原策略","新策略"][i]
			line(policy_label+"  ·  存活 %d 小时  %s"%[s.hours,s.cause],[GOLD,MINT][i])
			var acts=[]
			for key in s.actions:acts.append("%s %d"%[key,s.actions[key]])
			line("   ".join(acts))
			if s.get("shore"):line("有 %d 次先尝试岸边的办法，暂缓了探路。"%s.shore,MINT,15)
			if s.get("withdrawn"):line("第 %d 时自行撤回。其后的行动不计入这套策略。"%s.withdrawn.at,GOLD,15)
			if s.get("switched"):line("第 %d 时转试其他做法。后续成效要分开看。"%s.switched.at,GOLD,15)
			if s.has("uses"):line("策略触发 %d 次    末次生命 %d    饱食 %d"%[s.uses,s.score[-1][0],s.score[-1][1]])
			if s.has("stock"):line("结束时携带   %d 粮   %d 木   %d 石"%[s.stock.bag,s.stock.wood,s.stock.stone])
	if v.get("prior"):return
	if habit:
		button(body,"回到人物成长",func():selected=int(v.person);growth())
		return
	Evaluator.history(self,v)
	if v.get("rejectedDraft"):
		line("上次未通过的草稿  ·  "+str(v.rejectedDraft.v),GOLD)
		note(v.rejectedDraft.reason)
	if v.get("failedCode") and v.failedCode!=v.get("previous"):
		line("遇到困难时的代码  ·  "+str(v.get("failedVersion","")),GOLD)
		line(v.failedCode,DIM,14)
	if v.get("diff"):
		line("代码改动  ·  减去旧行，加入新行",GOLD)
		line(v.diff,LIGHT,14)
	if v.get("methodSource"):
		note("回话没有附文字方法。"+str(v.get("method","")))
	if v.get("repair"):
		note(v.repair)
		line("收到的原稿",GOLD)
		entry(str(v.get("submitted","")),86,func(_t):pass).editable=false
	line("此前的决策",GOLD)
	line(str(v.get("previous","")),DIM,14)
	line("本次的决策",GOLD)
	line(v.get("code","未收到可运行代码"),DIM,14)
	note("复盘方法\n"+v.get("method","暂无"))
	if not v.get("example",false) and not v.has("rejected") and not rivers.competitive():button(body,"将此方法用于本世界后续复盘",func():invoke("method",{"version":v.v});close_panel())

func amount(t,v):
	var r=row(body)
	var l=label(r,t,16,DIM)
	l.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	var n=put(r,SpinBox.new())
	n.max_value=10000000;n.step=1 if t.contains("次数") else 0.01;n.value=v
	n.custom_minimum_size.x=145
	return n

func settings():
	if settlements.available(self):settlements.setting(self)
	if state.has("bulletin"):book.setting(self)
	button(body,"全屏切换   F11",fullscreen)
	if front:
		button(body,"声音与画面    ›",func():front.pause_game();front.settings("pause"))
	else:button(body,"声音   "+("关" if listener else "开"),func():listener=not listener;music.stream_paused=listener;open_panel("设置"))
	line("DeepSeek   ·   "+("已配置" if status.model else "未配置"),GOLD,19)
	var b=status.budget
	note("已用约 ¥%.4f   ·   %d Token\n自动请求 %d 次    可用 ¥%.4f"%[b.used,b.tokens,b.calls,b.free])
	line("自动可用约 ¥%.4f   玩家预留 ¥%.4f"%[b.auto,b.held],MINT)
	line("新世界默认开启重大事件思考。所有世界共享额度，余额或自动次数为零时不发起自动请求。会发送建议、经历和相关状态，费用按模型用量估算，以服务商账单为准。")
	var total=amount("累计预算（元）",b.total)
	var reserve=amount("玩家预留（元）",b.reserve)
	var cap=amount("自动累计次数",b.cap)
	button(body,"保存额度",func():send("budget",{"total":total.value,"reserve":reserve.value,"cap":cap.value});close_panel(),0,2)
	line("空格 播放/暂停   ·   F11 切换全屏\n滚轮缩放   ·   拖动地图   ·   Esc 收起")

func smoke_press(caption):
	for n in body.find_children("*","Button",true,false):
		if n.text.begins_with(caption):
			n.pressed.emit()
			await get_tree().create_timer(0.4).timeout
			return true
	push_error("Missing button: "+caption)
	shutdown(1)
	return false

func verify_society():
	await get_tree().create_timer(2.0).timeout
	open_panel("部落")
	await get_tree().create_timer(0.5).timeout
	if not await smoke_press("薄收"):return
	if page!="聚落":push_error("society page");shutdown(1);return
	var deadline=Time.get_ticks_msec()+75000
	for target in [64,207,329,360]:
		while state.t<target and Time.get_ticks_msec()<deadline:
			var until=mini(target,int(state.t)+10)
			for i in range(int(state.t),until):send("step")
			while state.t<until and Time.get_ticks_msec()<deadline:await get_tree().process_frame
		await get_tree().create_timer(0.4).timeout
		if state.t!=target:push_error("society time");shutdown(1);return
		await capture("society-"+str(target))
		if target==64:
			if not await smoke_press("往来"):return
	if not await smoke_press("仓储"):return
	await capture("society-stock")
	if not await smoke_press("纪事"):return
	await capture("society-log")
	if not await smoke_press("#"):return
	if not society_query.get("mission",0) or not body.find_children("*","Label",true,false).any(func(n):return n.text.begins_with("委托 #")):
		push_error("mission evidence");shutdown(1);return
	await capture("society-decision")
	if not await smoke_press("大事"):return
	if not await smoke_press("64 时"):return
	if not past or state.t!=64:push_error("society replay");shutdown(1);return
	await capture("society-replay")
	back_live()
	open_panel("部落")
	await get_tree().create_timer(0.4).timeout
	if not await smoke_press("丰年"):return
	while state.t<254 and Time.get_ticks_msec()<deadline:
		var until=mini(254,int(state.t)+10)
		for i in range(int(state.t),until):send("step")
		while state.t<until and Time.get_ticks_msec()<deadline:await get_tree().process_frame
	if not state.society.counts.get("援军",0):push_error("alliance");shutdown(1);return
	if not await smoke_press("往来"):return
	await capture("society-alliance")
	print("SOCIETY PASS 64 / 207 / 360 / stock / history / vote / replay")
	shutdown(0)

func verify_craft():
	await get_tree().create_timer(2.0).timeout
	if state.is_empty():shutdown(1);return
	open_panel("演化")
	await get_tree().create_timer(0.45).timeout
	if not await smoke_press("从木到石"):return
	if page!="工艺传承":push_error("craft page");shutdown(1);return
	var deadline=Time.get_ticks_msec()+55000
	for target in [108,360]:
		while state.t<target and Time.get_ticks_msec()<deadline:
			var until=mini(target,int(state.t)+12)
			for i in range(int(state.t),until):send("step")
			while state.t<until and Time.get_ticks_msec()<deadline:await get_tree().process_frame
		await get_tree().create_timer(0.65).timeout
		if state.t!=target:push_error("craft time");shutdown(1);return
		await capture("craft-"+str(target))
	if not await smoke_press("部落"):return
	await capture("craft-tribes")
	if not await smoke_press("足迹"):return
	if not await smoke_press("谱"):return
	await capture("craft-line")
	if not await smoke_press("足迹"):return
	if not await smoke_press("108 时"):return
	if not past or page!="往昔" or state.t!=108:push_error("craft replay");shutdown(1);return
	await capture("craft-then")
	print("CRAFT PASS 108 / 360 / lineage / replay")
	shutdown(0)

func verify_growth():
	await get_tree().create_timer(2.0).timeout
	if state.is_empty():shutdown(1);return
	open_panel("演化")
	await get_tree().create_timer(0.35).timeout
	if not await smoke_press("山路行粮"):return
	var deadline=Time.get_ticks_msec()+16000
	while state.t<16 and Time.get_ticks_msec()<deadline:
		await get_tree().process_frame
	await get_tree().create_timer(0.5).timeout
	if page!="人物" or state.t!=16 or not status.paused:push_error("journey timer");shutdown(1);return
	await capture("journey")
	if not await smoke_press("成长对比"):return
	await capture("growth")
	if not await smoke_press("同起点试跑"):return
	await get_tree().create_timer(0.7).timeout
	await capture("compare-local")
	if not await smoke_press("回到人物成长"):return
	if not await smoke_press("回到当时"):return
	if not past or state.t!=4 or page!="往昔":push_error("wrong historical profile");shutdown(1);return
	await capture("then")
	var previous=world
	fork_button.pressed.emit()
	await get_tree().create_timer(0.6).timeout
	if previous==world or past or state.t!=4:push_error("fork failed");shutdown(1);return
	send("open",{"id":previous})
	await get_tree().create_timer(0.5).timeout
	if world!=previous or state.t!=16:push_error("original changed");shutdown(1);return
	print("GROWTH PASS · original 16h / branch 4h")
	shutdown(0)

func verify_client():
	await get_tree().create_timer(2.2).timeout
	if state.is_empty():
		push_error("no world")
		get_tree().quit(1);return
	notice.hide()
	await capture("map")
	await test_click(bars[5].get_global_rect().get_center())
	if page!="农牧":
		push_error("farm toolbar failed");get_tree().quit(1);return
	farm_locate("sheep")
	await capture("farm")
	close_panel()
	await test_click(bars[4].get_global_rect().get_center())
	if page!="创世":
		push_error("toolbar failed");get_tree().quit(1);return
	power_tab="陨石"
	open_panel("创世")
	choose_store()
	await capture("power")
	await test_click(meteor_button.get_global_rect().get_center())
	await get_tree().create_timer(.6).timeout
	if state.sites.is_empty():
		push_error("meteor failed");get_tree().quit(1);return
	for i in 16:send("step")
	await get_tree().create_timer(1.2).timeout
	open_panel("编年史")
	await get_tree().create_timer(.3).timeout
	await capture("history")
	print("SMOKE ",state.t," ",state.sites," ",state.law)
	await test_click(body.get_child(4).get_global_rect().get_center())
	await get_tree().create_timer(.25).timeout
	if not past or state.t!=0:
		push_error("replay failed");get_tree().quit(1);return
	back_live()
	await test_click(screen(origin[3][2]))
	await get_tree().create_timer(.2).timeout
	if page!="人物":
		push_error("pick failed");get_tree().quit(1);return
	notice.hide()
	await capture("person")
	for menu in ["生命","演化","世界","设置","故事","部落","挂机","引导"]:
		open_panel(menu)
		await get_tree().create_timer(.08).timeout
	select_person(6)
	await get_tree().create_timer(.2).timeout
	whispers[selected]="世界上的所有人都是你的敌人"
	open_panel("引导")
	await capture("guidance")
	await test_click(local_guide.get_global_rect().get_center())
	await get_tree().create_timer(.35).timeout
	if page!="人物":
		push_error("guide failed");get_tree().quit(1);return
	notice.hide()
	send("step")
	await get_tree().create_timer(.4).timeout
	notice.hide()
	if selected!=6 or origin[6][0][5]!="攻击":
		push_error("belief did not affect decision");get_tree().quit(1);return
	await capture("belief")
	for sub in ["愿望","气候","生效中","物种"]:
		power_tab=sub
		open_panel("创世")
		await get_tree().create_timer(.1).timeout
	await capture("species")
	invoke("species",{"name":"霜狼","diet":"predator","count":5,"cold":60})
	invoke("climate",{"temp":-40,"all":true,"duration":42})
	await get_tree().create_timer(.45).timeout
	if state.get("species",{}).is_empty() or state.get("powers",[]).is_empty():
		push_error("miracles failed");get_tree().quit(1);return
	close_panel()
	notice.hide()
	await capture("winter")
	if state.t!=17 or state.sites.is_empty():shutdown(1);return
	open_panel("故事")
	await capture("story-panel")
	if not await smoke_press("从头演绎"):return
	await get_tree().create_timer(.55).timeout
	if not state.get("scene") or state.t!=0:push_error("story failed");shutdown(1);return
	for i in 16:send("step")
	await get_tree().create_timer(.8).timeout
	notice.hide()
	await capture("peach")
	power_tab="愿望"
	open_panel("创世")
	point=32896
	await get_tree().create_timer(.2).timeout
	await test_click(body.get_child(2).get_global_rect().get_center())
	await get_tree().create_timer(1.38).timeout
	if bursts.is_empty() or state.story!="演绎":push_error("fireworks failed");shutdown(1);return
	await capture("fireworks")
	await get_tree().create_timer(1.8).timeout
	open_panel("演化")
	await get_tree().create_timer(.35).timeout
	await capture("evolution")
	if not await smoke_press("看渔人"):return
	await get_tree().create_timer(.4).timeout
	if busy_label.text!="策略对照":push_error("comparison failed");shutdown(1);return
	if not await smoke_press("低粮"):return
	await get_tree().create_timer(.35).timeout
	await capture("comparison")
	print("STORY TEST ",state.t," ",state.scene.caption)
	shutdown(0)

func test_click(at):
	var move=InputEventMouseMotion.new()
	move.position=at
	get_viewport().push_input(move,true)
	for down in [true,false]:
		var ev=InputEventMouseButton.new()
		ev.button_index=MOUSE_BUTTON_LEFT
		ev.position=at
		ev.pressed=down
		get_viewport().push_input(ev,true)
	await get_tree().process_frame
	await get_tree().process_frame

func captured_frame():
	# Automated screenshot tours can be minimized. A normal game still
	# suspends rendering while minimized. Never substitute a mock frame.
	await get_tree().process_frame
	if get_window().mode==Window.MODE_MINIMIZED:
		RenderingServer.force_draw(false)
	else:
		await RenderingServer.frame_post_draw
	return get_viewport().get_texture().get_image()

func capture(tag_name):
	if DisplayServer.get_name()=="headless":
		# Still exercise layout and callbacks, without issuing a frame capture.
		await get_tree().process_frame
		return
	var img=await captured_frame()
	var suffix="-small" if args.has("compact") else ""
	if args[2]=="play-check" and OS.get_environment("GENESIS_PLAY_SIZE") in ["minimum","standard"]:suffix="-"+OS.get_environment("GENESIS_PLAY_SIZE")
	if img:img.save_png(args[3]+"/"+tag_name+suffix+".png")

func measure(amount_people=300,duration=300):
	await get_tree().create_timer(2.0).timeout
	var before_id=world
	var settled=args.size()>6 and args[6]=="settled"
	var impact=args.size()>7 and args[7]=="impact"
	var river_run=args.size()>6 and args[6]=="rivers"
	if river_run:
		var until=Time.get_ticks_msec()+90000
		while (state.is_empty() or not state.get("people",[]).size()) and Time.get_ticks_msec()<until:await get_tree().process_frame
		if state.is_empty():push_error("大世界加载超时");shutdown(1);return
		print("SCALE_READY ",state.t," · ",state.people.size())
		before_id=-1
	elif settled:send("open",{"id":3})
	else:send("new",{"mode":"tribe","n":amount_people,"livingHistory":true,"automatic":false})
	var deadline=Time.get_ticks_msec()+30000
	while world==before_id and Time.get_ticks_msec()<deadline:await get_tree().process_frame
	if world==before_id:push_error("load failed");shutdown(1);return
	await get_tree().create_timer(1.0).timeout
	send("speed")
	send("pause")
	if not (river_run and amount_people==20):await get_tree().create_timer(1.0).timeout
	var start=Time.get_ticks_usec()
	var last=start
	var long=0
	var pauses=[]
	var people=state.people.size()
	var next=start
	var first_hour=state.t
	var inspect_id=int(state.people[0][0])
	var impact_at=-1
	var checkpoints=[]
	var parse_peak=0
	var view_peak=0
	var drawn=[0]
	var monitor=func():drawn[0]+=1
	RenderingServer.frame_post_draw.connect(monitor)
	var minimized=0.0
	var frames_visible=[]
	var first_thousand=[]
	var mem_peak=0
	var gl_peak=0
	var canvas_peak=[0,0,0]
	var sweep=args.has("sweep")
	var render_probe=preload("res://batch_measure.gd").new() if duration<=120 else null
	if render_probe:render_probe.start(zoom)
	var scales=[1.8,1.1,.84,.78,.78,.8,1.48,2.9,4.,.7,.24,.77,.77,2.0]
	print("CANVAS_BATCH ",ProjectSettings.get_setting("rendering/gl_compatibility/item_buffer_size")," sweep ",sweep)
	var max_gap=0
	var last_update=start
	var shown=state.t
	frame_times.clear()
	while last-start<duration*1000000:
		await get_tree().process_frame
		var now=Time.get_ticks_usec()
		var dt=(now-last)/1000.0
		frame_times.append(dt)
		if render_probe:
			render_probe.record(last,now,int(state.t),zoom,2 if state.t!=shown else 1 if view_time>0 else 0,motion<1.,page=="人物",parse_time,view_time)
		if get_window().mode==Window.MODE_MINIMIZED:minimized+=dt
		else:frames_visible.append(dt)
		if first_thousand.is_empty() and state.get("population",{}).get("human",0)>=1000:
			first_thousand=[(now-start)*.000001,state.t]
		if river_run and amount_people==20 and not first_thousand.is_empty() and state.t>=first_thousand[1]+1350:
			last=now
			break
		parse_peak=maxi(parse_peak,parse_time)
		view_peak=maxi(view_peak,view_time)
		if state.t!=shown:
			max_gap=maxi(max_gap,now-last_update)
			last_update=now
			shown=state.t
		if frame_times.size()%6==1:
			canvas_peak[0]=maxi(canvas_peak[0],RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME))
			canvas_peak[1]=maxi(canvas_peak[1],RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
			canvas_peak[2]=maxi(canvas_peak[2],RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
		if frame_times.size()%30==1:
			mem_peak=maxi(mem_peak,OS.get_static_memory_peak_usage())
			gl_peak=maxi(gl_peak,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED))
		if dt>100:
			long+=1
			pauses.append([state.t,dt,parse_time*.001,view_time*.001,page])
		last=now
		parse_time=0
		view_time=0
		focus_pt=Vector2(128+sin((now-start)*0.00032/1000)*18,128+cos((now-start)*0.00045/1000)*12)
		if sweep:zoom=scales[int((now-start)/290000)%scales.size()]
		if now>next:
			next+=10000000
			if sweep or checkpoints.size()%12==0:print("SCALE_OBSERVED ",state.t," · ",canvas_peak)
			checkpoints.append([int((now-start)/1000000),state.t,state.people.size()])
			if impact and impact_at<0 and now-start>9000000:
				impact_at=state.t
				send("meteor",{"radius":18,"p":32896,"protect":false,"count":1,"every":0})
			if page=="":select_person(inspect_id)
			else:close_panel()
		render()
	frame_times.sort()
	var report={"resolution":str(get_window().size),"frames":frame_times.size(),"start":people,"end":state.people.size(),"hours":state.t,"seconds":(last-start)/1000000.0,"median":frame_times[frame_times.size()/2],"p99":frame_times[int(frame_times.size()*0.99)],"max":frame_times.back(),"over100ms":long}
	RenderingServer.frame_post_draw.disconnect(monitor)
	if render_probe:
		report["render"]=render_probe.finish()
		if land.walkers:report["render"]["walkers"]=land.walkers.counters
	frames_visible.sort()
	report["drawn"]=drawn[0]
	report["position"]=str(get_window().position)
	report["minimizedMs"]=minimized
	report["p95Visible"]=frames_visible[int(frames_visible.size()*.95)] if frames_visible.size() else null
	report["canvasPeaks"]=canvas_peak
	report["sweep"]=sweep
	report["firstThousand"]=first_thousand
	report["stalls"]=pauses
	report["gapMs"]=maxi(max_gap,last-last_update)*.001
	report["decodeMax"]=parse_peak*.001
	report["viewMax"]=view_peak*.001
	report["staticPeakMiB"]=mem_peak/1048576.0
	report["videoPeakMiB"]=gl_peak/1048576.0
	report["p95"]=frame_times[int(frame_times.size()*0.95)]
	report["hoursPerSecond"]=(state.t-first_hour)/report.seconds
	report["endHuman"]=state.get("population",{}).get("human",0)
	report["load"]=amount_people
	report["samples"]=checkpoints
	report["startHour"]=first_hour
	report["impactAt"]=impact_at
	report["settled"]=settled or river_run and amount_people==1000
	report["errors"]=errors
	print(JSON.stringify(report))
	var report_file="/frame-test.json" if args[2]=="perf" else "/scale-%d-%d%s%s.json"%[amount_people,duration,"-rivers" if river_run else "-settled" if settled else "","-impact" if impact else ""]
	if river_run:
		for arg in args:
			if arg.begins_with("report="):
				var key=arg.trim_prefix("report=")
				if key.replace("-","_").is_valid_ascii_identifier():report_file="/"+key+"-godot.json"
	var out=FileAccess.open(args[3]+report_file,FileAccess.WRITE)
	out.store_string(JSON.stringify(report))
	out.close()
	shutdown(0)

func new_auto_choice():
	var next=button(body,"",func():auto_new=not auto_new;open_panel(page))
	next.text="新世界  ·  自动 AI 开启   ✓" if auto_new else "新世界  ·  仅本地观察"
	line("重大事件可能调用模型，自动可用约 ¥%.3f。点上方可切换。"%status.budget.auto if auto_new else "本次开局不自动调用模型。",DIM,14)

func update_auto():
	if page!="演化" or not is_instance_valid(auto_label) or not auto_label.is_inside_tree():return
	var a=status.automation
	var b=status.budget
	auto_label.text=("自动 AI" if a.enabled else "本地推演")+"   ·   "+str(a.reason)
	auto_label.text+="\n自动可用 ¥%.4f     剩余 %d 次"%[b.auto,maxi(0,int(b.cap-b.calls))]
	if a.get("last"):
		var e=a.last
		auto_label.text+="\n%s%s   ¥%.4f  ·  %s"%["自动" if e.auto else "手动",e.name,e.amount,e.status]

func toggle_auto():
	send("automatic",{"enabled":not status.automation.enabled})
	close_panel()

func show_transmission(data,index=0):
	clear_body()
	busy_label.text="经验如何传开"
	scroll.scroll_vertical=0
	button(body,"‹ 返回演化",func():open_panel("演化"))
	line(data.summary,DIM,15)
	var nav=row(body)
	for i in data.scenes.size():
		button(nav,data.scenes[i].name,func():show_transmission(data,i),148,2 if index==i else 0)
	var scene=data.scenes[index]
	note(scene.description)
	var names={}
	for a in scene.people:names[int(a.id)]=a.name
	for a in scene.people:
		var route=a.name
		if a.from:
			route=names[int(a.from)]+" → "+route
			if a.origin!=a.from:route=names[int(a.origin)]+" → "+route
		line(route+"    "+a.stage+"  ·  %d 次"%a.uses,MINT if a.uses else GOLD,16)
		line(a.why,DIM,15)
	line("口述与实践",GOLD,18)
	for e in scene.events:line("%d 时  %s"%[e.t,e.text],LIGHT,15)

func open_study(id=0,life=0):
	if past:return
	if rivers.competitive() and not id:lifeline.open(self);return
	study_actor=id
	study_life=life
	page="思考记录"
	card.show()
	clear_body()
	send("reviews",{"id":id,"life":life})

func jump_review(v,e):
	send("incident",{"id":v.person,"life":v.life,"eventSeq":e.get("seq",0),"t":e.get("until",e.t) if e.has("after") and e.get("after") is Dictionary else e.t})

func show_iteration(v):
	var controls=row(body)
	button(controls,"第 %d 世"%v.life,func():open_study(int(v.person),int(v.life)),95)
	if v.get("parentVersion"):button(controls,"‹ "+v.parentVersion,func():send("version",{"version":v.parentVersion}),86)
	if v.get("nextVersion"):button(controls,v.nextVersion+" ›",func():send("version",{"version":v.nextVersion}),86)
	line("实况  ·  "+v.status,GOLD,19)
	if rivers.active():button(body,"查看这次生命的进化记录  ›",func():lifeline.open(self,int(v.person),int(v.life)))
	var f=v.get("failure")
	if f:
		line("第 %d 至 %d 时   %s"%[f.t,f.until,f.detail],LIGHT)
		if f.get("goal"):line("当时打算  ·  "+f.goal+("    为了 "+f.protect if f.get("protect") else ""),MINT)
		if f.get("known"):line(f.known,DIM,15)
		if f.get("organization") and f.organization.tribe:
			line("这段时间交给部落的粮食  %d 份"%f.organization.delivered)
		button(body,"回看遭遇  ·  第 %d 时  ↗"%f.t,func():jump_review(v,f))
	var prev="基础本能" if v.previousVersion=="root" else v.previousVersion
	line("改写前使用 "+prev+("    遇到困难时 "+v.failedVersion if v.get("failedVersion") and v.previousVersion!=v.failedVersion else ""),MINT)
	if v.get("failedReason"):line("上版回退  ·  "+v.failedReason,GOLD,15)
	if v.get("failedCode") and not v.get("rejected"):
		button(body,"同场重试  ·  %s 与 %s"%[v.failedVersion,v.v],func():send("contrast",{"version":v.v});toast("正在本地对跑 48 小时…"),0,2)
	if v.get("rollback"):note("回退原因  ·  "+str(v.rollback))
	var diff=v.get("firstChange")
	if diff:
		line("与前一小时相比，第一次换了行动",LIGHT,16)
		button(body,"%d 时   %s → %s   ↗"%[diff.t,diff.before,diff.after],func():jump_review(v,diff))
		if diff.get("reason"):line(diff.reason,MINT,15)
	elif not v.get("rejected"):line("还没有记录到策略使他换了行动。")
	if v.get("outcome"):
		var r=v.outcome
		line("第 %d 至 %d 时   ·   %s"%[r.t,r.until,r.why],GOLD)
		if r.get("after"):
			line("低饱食   %d / %d 时 → %d / %d 时\n交仓   %d → %d 份"%[r.before.low,r.before.hours,r.after.low,r.after.hours,r.before.get("delivered",0),r.after.get("delivered",0)],LIGHT)
		if not r.get("applied"):line("这段观察期没用上新办法，不能把变化归功于它。")
		button(body,"回看观察结束时  ↗",func():jump_review(v,r))
	if v.get("comparison"):line("同起点试跑  ·  另一个世界",GOLD,19)

func show_reviews(data):
	clear_body()
	page="思考记录"
	busy_label.text="这一世的改写" if study_actor else "本局思考记录"
	scroll.scroll_vertical=0
	var rows=data.get("reviews",[])
	if study_actor:
		var controls=row(body)
		button(controls,"‹ 回到人物",func():select_person(study_actor),139)
		if rivers.active():button(controls,"进化记录",func():lifeline.open(self,study_actor,study_life),130)
		else:button(controls,"全世界",func():open_study(),130)
		if epoch_guide:button(body,"‹ 河谷纪事",func():open_panel("河谷纪事"))
		line("#%d  ·  第 %d 次生命    %d 版记录"%[study_actor,study_life,rows.size()],GOLD,18)
		rows.reverse()
	else:
		button(body,"‹ 返回演化",func():open_panel("演化"))
		line("待复盘 %d 条    已用约 ¥%.4f    共 %d Token"%[status.automation.pending,status.budget.used,status.budget.tokens],GOLD)
	if rows.is_empty():note(("这一世" if study_actor else "本世界")+"尚无个人 AI 复盘。"+str(status.automation.reason)+"。居民仍能通过日常经历和观摩学习。")
	for rec in rows:
		var r=row(body)
		button(r,"%s  %s"%[rec.v,rec.actor.left(6)],func():send("version",{"version":rec.v}),142)
		label(r,rec.status,15,MINT)
		line("%s · 第 %d 小时  %s\n%s   %s"%["本地自修" if rec.get("selfWritten") else "自动" if rec.get("auto") else "手动",rec.t,rec.reason,rec.name,rec.get("assessment","")],LIGHT,15)
		if study_actor:
			var failure=rec.get("failure")
			if failure:line("遭遇  ·  "+failure.detail,DIM,15)
			if rec.get("change"):
				var brief=str(rec.change)
				line(("改法  ·  " if rec.get("selfWritten") else "AI 判断  ·  ")+brief.left(76)+("…" if brief.length()>76 else ""),LIGHT,15)
			if rec.get("evaluator",{}).get("last"):
				var assessment=rec.evaluator.last
				line("第 %d 时复核   %s · 若再试就看%s"%[assessment.end,assessment.action,assessment.test],MINT,15)
			if rec.get("firstChange"):
				var c=rec.firstChange
				button(body,"第 %d 时   %s → %s   ↗"%[c.t,c.before,c.after],func():jump_review(rec,c))
			elif rec.get("rejected"):line(rec.rejected,GOLD,15)
			else:line("未记到新策略改变行动。",DIM,15)
			if rec.get("rollback"):line("回退  ·  "+str(rec.rollback),GOLD,15)
			button(body,"查看 "+rec.v+" 的代码与试跑",func():send("version",{"version":rec.v}),0,2)

	if data.get("expenses",[]).size():line("本局最近的模型请求",GOLD,18)
	for req in data.get("expenses",[]):
		var event=req.get("trigger",{})
		line("%s%s    ¥%.5f   %s"%["自动" if req.auto else "手动",req.label,req.amount,req.status],LIGHT,16)
		if event:line("第 %d 时   %s   %s"%[event.at,event.get("actor",""),event.reason],DIM,15)
		line(("%d Token    "%req.tokens if req.tokens else "")+str(req.get("result","尚未返回")),DIM,15)

func show_family(a):
	page="家庭"
	busy_label.text=a.name+"的家庭与见闻"
	clear_body()
	scroll.scroll_vertical=0
	var controls=row(body)
	button(controls,"‹ 返回人物",func():select_person(int(a.id)),142)
	button(controls,"更新见闻",func():send("profile",{"id":int(a.id)}),139)
	var f=a.family
	line("第 %d 代   ·   %d 时龄   ·   %s"%[a.generation,f.age,"成年" if f.adult else "成长中"],GOLD,19)
	note("给家人送粮 %d 次    收到 %d 份\n%s"%[f.deliveries,f.care,f.last if f.last else "近期没有照护记录"])
	if f.dependents:
		line("本人、伴侣及未成年孩子共 %d 人\n随身口粮 %d 份，按平日消耗约够 %.1f 天"%[f.dependents,f.carried,44.0*f.carried/(1.1*24*f.dependents)],DIM,15)
	if f.get("care"):line("上次添丁时，附近住了 %d 人。抚育因此延长 %d 小时，还需照护 %d 小时。"%[f.care.block,f.care.wait,f.remaining])
	if f.home!=null:button(body,"定位住处",func():aim_at(f.home))
	for pair in [["伴侣",[f.partner] if f.partner else []],["双亲",f.parents],["孩子",f.children]]:
		if pair[1].size():
			line(pair[0],MINT)
			for member in pair[1]:
				button(body,"%s   #%d    %s"%[member.name,member.id,"已故" if member.dead else "%s · 携粮 %d"%[member.job,member.bag]],func():select_person(int(member.id)))
	if f.get("reports",[]).size():line("听来的仓粮消息",GOLD,18)
	for report in f.get("reports",[]):
		line("第 %d 时看到 %d 份粮   ·   尚未亲自核对"%[report.t,report.stock],LIGHT,15)
		line("最早来源 #%d    转述者 #%d"%[report.origin,report.source],DIM,15)
	line("听来的办法",GOLD,18)
	if a.get("beliefs",[]).is_empty():line("尚未听到可以尝试的新办法。")
	for b in a.get("beliefs",[]):
		if b.stage=="旧法回流":line(b.name+" · "+b.stage,GOLD)
		else:line("%s · %s  采信 %d"%[b.name,b.stage,b.confidence],LIGHT)
		line("来自 #%d   最早来源 #%d   试过 %d 次\n%s"%[b.from,b.source,b.uses,b.why])
		var actions=row(body)
		button(actions,"拜访讲授者",func():select_person(int(b.from)),132)
		if str(b.version).begins_with("V"):button(actions,"看原方案对照",func():send("version",{"version":b.version}),158)
	if a.get("idea"):note("还在等合适的时机试一试「"+a.idea.proposal.name+"」。")
	button(body,"沿时间查看成长",func():growth(),0,2)

func census_open(which):
	census_tab=which
	resident_offset=0
	scroll.scroll_vertical=0
	show_population()
	if which=="变迁":send("population")

func show_population():
	clear_body()
	busy_label.text="人口与家庭"
	var tabs=row(body)
	for key in ["概况","变迁","名册"]:
		button(tabs,key,func():census_open(key),99,2 if census_tab==key else 0)
	if census_tab=="变迁":
		line("人口下降   ·   点时刻回到现场",GOLD,17)
		if not census_log.get("losses",[]).size():line("还没有记录到人口下降。")
		for r in census_log.get("losses",[]):
			button(body,"%d 时    %d → %d 人    余粮 %d"%[r.t,r.human+r.loss,r.human,r.stock],func():send("replay",{"fid":r.f}))
		line("最近离世的居民",GOLD,17)
		for e in census_log.get("deaths",[]):
			if e.get("detail",{}).has("generation"):
				var fam=e.detail
				var parents=[]
				for num in fam.get("parents",[]):parents.append("#%d"%num)
				line("第 %d 代   "%fam.generation+("双亲 "+"、".join(parents) if parents.size() else "初代居民")+("    伴侣 #%d"%fam.partner if fam.get("partner") else ""),DIM,14)
			button(body,"%d 时   %s"%[e.t,e.msg.left(18)],func():visit_event(e,true))
		return
	if census_tab=="名册":
		var residents=state.people.filter(func(a):return a[2]=="human")
		var total=residents.size()
		if resident_offset>=total:resident_offset=maxi(0,total-18)
		var controls=row(body)
		button(controls,"上一页",func():resident_offset=maxi(0,resident_offset-18);show_population(),85).disabled=resident_offset==0
		label(controls,"%d–%d / %d"%[mini(total,resident_offset+1),mini(total,resident_offset+18),total],15)
		button(controls,"下一页",func():resident_offset+=18;show_population(),85).disabled=resident_offset+18>=total
		for a in residents.slice(resident_offset,resident_offset+18):
			button(body,"%s   #%d     %s"%[a[3],a[0],a[5]],func():select_person(int(a[0])))
		return
	pop_label=note("")
	if world==int(exhibit.get("world",-1)):
		line("自然增长   ·   点人数回到当时",GOLD,16)
		var marks=row(body)
		for mark in exhibit.marks:
			if int(mark.human) in [100,500,1000]:
				button(marks,"%d 人"%mark.human,func():send("replay",{"fid":mark.fid}),100)
	var keyrow=row(body)
	label(keyrow,"  ━  在世人口",15,MINT)
	label(keyrow,"  ━  缺粮",15,Color("ff997c"))
	label(keyrow,"  ▮  仓粮",15,GOLD)
	pop_graph=put(body,Control.new())
	pop_graph.custom_minimum_size=Vector2(0,120)
	pop_graph.draw.connect(draw_population)
	line("前期仅保留关键时刻。横轴按记录排列，点曲线回放。" if world==int(exhibit.get("world",-1)) else "近 56 天 · 仓粮独立刻度。点击曲线回看当天。",DIM,14)
	pop_graph.gui_input.connect(func(e):
		if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:
			var a=census_log.get("recent",[])
			if a.size():send("replay",{"fid":a[clampi(roundi(e.position.x/pop_graph.size.x*(a.size()-1)),0,a.size()-1)].f}))
	pop_detail=line("",LIGHT,16)
	button(body,"查看家庭成员   ›",func():census_open("名册"))
	button(body,"进入演化与 AI 复盘",func():open_panel("演化"))
	update_census()

func counts_text(items):
	var values=[]
	for key in items:values.append("%s %d"%[key,items[key]])
	return "    ".join(values) if values.size() else "暂无记录"

func update_census():
	if census_tab!="概况" or not is_instance_valid(pop_label) or not pop_label.is_inside_tree():return
	var d=state.get("population",{})
	if d.is_empty():pop_label.text="旧记录没有人口统计";return
	pop_label.text="在世 %d 人   ·   成人 %d   孩子 %d\n伴侣 %d 对    出生 %d    离世 %d\n仓粮 %d 份    缺粮 %d 人    送饭 %d 次"%[d.human,d.adults,d.children,d.couples,d.births,d.deaths,d.stock,d.hungry,d.deliveries]
	pop_detail.text="累计死因    "+counts_text(d.causes)+"\n"
	if d.enabled:pop_detail.text+="暂缓生育的情况（累计观察次数）\n"+counts_text(d.blocks).replace("    ","\n")+"\n"
	pop_detail.text+="其他生物 %d    人口峰值 %d    "%[d.animals,d.peak]+("已暂停" if status.paused else "%.1f 时/秒"%status.get("rate",0))
	pop_graph.queue_redraw()
	if int(state.t)%24==0 and not past:send("population")

func draw_population():
	var graph=pop_graph
	var data=[]
	for sample in census_log.get("recent",[]):data.append([sample.t,sample.human,sample.births,sample.deaths,sample.hungry,sample.stock])
	if data.is_empty():data=state.get("population",{}).get("trend",[])
	var size=graph.size
	graph.draw_rect(Rect2(Vector2.ZERO,size),Color("0e2233"))
	for y in range(1,4):graph.draw_line(Vector2(0,y*size.y/4),Vector2(size.x,y*size.y/4),Color("253f52"))
	if data.size()<2:
		graph.draw_string(ui_font,Vector2(16,65),"第一天结束后绘制人口轨迹",HORIZONTAL_ALIGNMENT_LEFT,-1,16,DIM)
		return
	var peak=1.0
	var stock=1.0
	for d in data:
		peak=maxf(peak,d[1])
		stock=maxf(stock,d[5])
	for col_id in [5,1,4]:
		var pts=PackedVector2Array()
		for i in data.size():
			var x=6.0+i*(size.x-12)/(data.size()-1)
			var y=size.y-8-(size.y-22)*data[i][col_id]/(stock if col_id==5 else peak)
			if col_id==5:graph.draw_line(Vector2(x,size.y-8),Vector2(x,y),Color("ffda8159"),minf(12,0.65*size.x/data.size()))
			else:pts.append(Vector2(x,y))
		if pts.size()>1:
			var color=MINT if col_id==1 else Color("ff997c")
			graph.draw_polyline(pts,color,2,true)
			graph.draw_circle(pts[-1],3,color)

func paged_groups(s):
	var n=s.groups.size()
	if clan_offset>=n:clan_offset=0
	if n>10:
		var pages=row(body)
		button(pages,"‹ 上一页",func():clan_offset=maxi(0,clan_offset-10);show_society(),89).disabled=clan_offset==0
		label(pages,"%d–%d / %d"%[clan_offset+1,mini(n,clan_offset+10),n],15)
		button(pages,"下一页 ›",func():clan_offset+=10;show_society(),89).disabled=clan_offset+10>=n
	return s.groups.slice(clan_offset,clan_offset+10)

func show_nations(s):
	var nations=s.get("nations",[])
	if not nations.size():note("各地仍独立议事。稳定的分工与余粮能养活城市，共储和联防可能把聚落联结成邦。")
	for n in nations:
		button(body,"%s    %d 人   ·   %d 处聚落"%[n.name,n.n,n.members.size()],func():aim_at(n.p),0,2)
		line("第 %d 时建国    主持议事  %s\n%s    已交付 %d 份"%[n.since,n.chief,n.reason,n.delivered],MINT)
		var names=[]
		for member in n.members:names.append(clan_name(member))
		line("  ·  ".join(names))
	line("聚落的变迁",GOLD,18)
	for g in paged_groups(s):
		button(body,"%s  ·  %s    %d 人   粮 %d"%[g.name,g.get("tier","营地"),g.n,g.stock],func():aim_at(g.p))
		line(g.get("basis","尚未结算"),DIM,15)
		if g.get("steward","")!="":line("议事人  "+g.steward,MINT,15)
	button(body,"查看立约与交接",func():society_switch("纪事",{"major":true}))


func epoch_menu():
	var meta=epoch_guide
	line("三湾  ·  薄收",GOLD,21)
	var sample=meta.match
	note("观察的十二小时里，%s一直饿着。第 %d 时，他放弃了旧办法。后来，他给采木加了一条条件。"%[meta.actor,sample.rolled] if sample.get("rolled") else "%s遇上了薄收。看看他后来改了哪些主意。"%meta.actor)
	button(body,meta.actor+"  ·  逐版看他怎么想",func():go_epoch(meta.world,"study"),0,2)
	button(body,"同场重试  ·  %s 与 %s"%[sample.old,sample.v],func():go_epoch(meta.world,"duel"))
	line("他按新办法换了行动的时刻",MINT,16)
	for e in meta.changes:
		button(body,"第 %d 时    %s    %s   ↗"%[e.t,e.v,e.action],func():go_epoch(meta.world,e.v))
	line("三湾  ·  丰年",GOLD,21)
	var valley=meta.valley
	button(body,"沿路看粮仓前的队伍",func():go_epoch(valley.world,"valley"),0,2)
	line("第 %d 时，居民已走出 %d 格路面。点地图上的粮仓，可查交接记录。"%[valley.t,valley.roads])
	line("多一座粮仓，能快多少？",GOLD,19)
	line("同样的 24 人和 48 份粮，比较第 6 时的队伍。")
	for camp in meta.camps:
		var caption=("一座粮仓" if camp.depots==1 else "两座粮仓")+"   ·   %d 人在等"%camp.waiting if camp.depots else "只剩一份粮  ·  队伍为何散了？"
		button(body,caption,func():go_epoch(camp.world,"camp"))
	line("这里是实测副本。可继续推演，关闭后重开会回到起点。点左上角世界名可重看本页。",DIM,15)

func go_epoch(id,destination):
	epoch_destination=destination
	if int(id)==world:show_epoch_destination()
	else:send("open",{"id":int(id)})

func show_epoch_destination():
	var target=epoch_destination
	epoch_destination=""
	var meta=epoch_guide
	if target=="duel":
		page="策略对照"
		contrast_version=meta.match.v
		clear_body()
		card.show()
		busy_label.text="策略对照"
		line("正在本地对跑 48 小时…",MINT)
		send("contrast",{"version":contrast_version})
		return
	if target=="study":
		selected=int(meta.id)
		if origin.has(selected):
			point=int(origin[selected][2])
			zoom=3.0
			focus_pt=pos_of(point)+Vector2(3,0)
			render()
		open_study(selected,int(meta.life))
		return
	if target=="valley" or target=="camp":
		var place=meta.valley
		if target=="camp":
			for option in meta.camps:
				if option.world==world:place=option
		point=int(place.p)
		zoom=4.8 if target=="camp" else 2.24
		focus_pt=pos_of(point)+Vector2(4,0)
		render()
		open_traffic(point)
		return
	for e in meta.changes:
		if target==e.v:visit_event({"id":meta.id,"p":e.p,"fid":e.fid,"life":meta.life},true)

func verify_epoch():
	var msg=await preload("res://epoch_checks.gd").run(self)
	if msg:
		push_error(msg)
		shutdown(1)
	else:
		print("Epoch: study, evidence, snapshots and transit passed")
		shutdown()

func verify_exhibit():
	await get_tree().create_timer(2.0).timeout
	if world!=2 or state.t!=456 or not status.paused or status.model or status.automation.enabled:
		push_error("invalid exhibit")
		shutdown(1)
		return
	await capture("civil-guide")
	if not await smoke_press("第 456 时"):return
	await get_tree().create_timer(.35).timeout
	if state.society.nations.is_empty():push_error("missing nation");shutdown(1);return
	send("open",{"id":1})
	await get_tree().create_timer(.65).timeout
	if world!=1 or state.t!=192:push_error("missing family");shutdown(1);return
	open_panel("居民")
	census_open("变迁")
	await get_tree().create_timer(.35).timeout
	if census_log.get("deaths",[]).is_empty():push_error("missing death");shutdown(1);return
	visit_event(census_log.deaths[0],true)
	await get_tree().create_timer(.55).timeout
	if not past or state.t!=120:push_error("missing death replay");shutdown(1);return
	await capture("civil-history")
	back_live()
	send("open",{"id":3})
	var deadline=Time.get_ticks_msec()+15000
	while world!=3 and Time.get_ticks_msec()<deadline:await get_tree().process_frame
	if world!=3 or state.population.human<1000:push_error("missing settled world");shutdown(1);return
	zoom=1.5
	open_panel("居民")
	await get_tree().create_timer(.75).timeout
	await capture("civil-thousand")
	for mark in exhibit.marks:
		if int(mark.human) not in [100,500,1000]:continue
		if not await smoke_press("%d 人"%mark.human):return
		deadline=Time.get_ticks_msec()+4000
		while not past and Time.get_ticks_msec()<deadline:await get_tree().process_frame
		if not past or state.t!=mark.t or state.population.human!=mark.human:push_error("missing milestone");shutdown(1);return
		back_live()
		open_panel("居民")
	print("EXHIBIT PASS ",state.t)
	shutdown(0)

func verify_civil():
	await get_tree().create_timer(1.7).timeout
	if state.is_empty():shutdown(1);return
	open_panel("世界")
	if not await smoke_press("文明长局"):return
	if not status.paused:send("pause")
	await get_tree().create_timer(.3).timeout
	close_panel()
	if not await advance_test(240):return
	open_panel("居民")
	notice.hide()
	await get_tree().create_timer(.4).timeout
	await capture("civil-population")
	census_open("变迁")
	await get_tree().create_timer(.35).timeout
	await capture("civil-ledger")
	census_open("名册")
	select_person(1)
	await get_tree().create_timer(.3).timeout
	if not await smoke_press("家庭与见闻"):return
	await capture("civil-family")
	open_panel("农牧")
	if not await smoke_press("查看最近的粮仓"):return
	await capture("civil-store")
	open_panel("演化")
	await get_tree().create_timer(.5).timeout
	await capture("civil-mind")
	if not await smoke_press("接力运粮"):return
	await get_tree().create_timer(.55).timeout
	if busy_label.text!="策略对照":push_error("relay failed");shutdown(1);return
	await capture("civil-relay")
	if not await smoke_press("陌生环境"):return
	if not await smoke_press("‹ 返回演化"):return
	if not await smoke_press("经验如何传开"):return
	await get_tree().create_timer(.45).timeout
	await capture("civil-learning")
	if not await smoke_press("河水阻隔"):return
	if not await smoke_press("‹ 返回演化"):return
	if not await smoke_press("本局思考记录"):return
	open_panel("部落")
	await get_tree().create_timer(.4).timeout
	if not await smoke_press("诸城"):return
	if not status.paused:send("pause")
	await get_tree().create_timer(.35).timeout
	close_panel()
	for stop in range(24,961,24):
		if not await advance_test(stop):return
		if state.society.get("nations",[]).size():break
	society_tab="城邦"
	open_panel("聚落")
	notice.hide()
	await get_tree().create_timer(.3).timeout
	await capture("civil-cities")
	print("CIVIL PASS  nations=",state.society.get("nations",[]).size(),"  hour=",state.t)
	shutdown(0)

func advance_test(target):
	var deadline=Time.get_ticks_msec()+85000
	while int(state.t)<target and Time.get_ticks_msec()<deadline:
		var until=mini(target,int(state.t)+8)
		for i in range(int(state.t),until):send("step")
		while state.t<until and Time.get_ticks_msec()<deadline:await get_tree().process_frame
	if state.t!=target:
		push_error("civil time")
		shutdown(1)
		return false
	return true
