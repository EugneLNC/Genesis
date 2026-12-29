extends RefCounted
var g
var f
var failed=false
var count=0
func frames(n=3):
	for i in n:await g.get_tree().process_frame

func expect(ok,what):
	count+=1
	if ok:return true
	failed=true
	print("BAD ",what,"   ",f.page," / ",g.page)
	return false

func until(fn,what,seconds=12):
	var end=Time.get_ticks_msec()+seconds*1000
	while Time.get_ticks_msec()<end:
		if fn.call():return expect(true,what)
		await frames(1)
	return expect(false,what)

func shot(key):
	await frames(5)
	if DisplayServer.get_name()!="headless":await g.capture("play-"+key)
	print("SHOT ",key,"   ",f.page," / ",g.page," ",g.get_viewport_rect().size)
	if f.visible:
		for v in f.sheet.get_children():
			if v is PanelContainer:
				if v.size.y>f.size.y or v.position.y+v.size.y>f.size.y or v.position.x+v.size.x>f.size.x:
					expect(false,"面板溢出 "+key+str(v.get_rect()))

func key(code):
	for down in [true,false]:
		var e=InputEventKey.new()
		e.pressed=down
		e.keycode=code
		g.get_viewport().push_input(e,true)
	await frames()

func press(caption,where=null):
	await frames(4)
	var area=where if where else (f.sheet if f.visible else g.body)
	var list=[]
	for b in area.find_children("*","Button",true,false):
		if not b.is_visible_in_tree():continue
		list.append(b.text)
		if b.text.contains(caption) and not b.disabled:
			if area==g.body:
				g.scroll.ensure_control_visible(b)
				await frames(3)
			await g.test_click(b.get_global_rect().get_center())
			return true
	print("NOT FOUND ",caption," in ",list)
	return expect(false,"点击 "+caption)

func run(game):
	g=game
	f=g.front
	var scope=OS.get_environment("GENESIS_PLAY_SCOPE")
	if not await until(func():return f.page=="home","启动",28):return finish()
	await g.get_tree().create_timer(.6).timeout
	await shot("title")
	if scope=="film":await preload("res://first_letter.gd").new().record(self)
	elif scope in ["grain","letter","rain"]:await tale_test(scope)
	elif scope=="resume":await tale_test("grain",true)
	elif scope=="observe":await tale_test("grain",false,true)
	elif scope=="cities":await cities_test()
	elif scope=="journal":await journal_test()
	elif scope=="library":await library_test()
	else:await title_test()
	finish()

func finish():
	if g.errors:print("SERVER ",g.errors)
	if failed or g.errors:print("PLAY CHECK FAILED");g.shutdown(2);return
	print("PLAY CHECK OK   ",count)
	g.shutdown(0)

func journal_test():
	if not await press("河谷故事"):return
	if not await press("一封信"):return
	await frames(5)
	await key(KEY_F8)
	var pad=f.notes
	if not expect(f.page=="note" and pad.location.contains("一封信") and not pad.attached,"菜单可记一条评价，默认只存文字"):return
	pad.edit.insert_text_at_caret("这里的手稿是谁写的？")
	if not await press("附上游戏画面"):return
	var path=pad.path.get_base_dir().path_join("feedback-test.jpg")
	if not expect(not FileAccess.file_exists(path) and pad.picture and pad.attached,"手动保存前无图片落盘"):return
	await shot("attached")
	await key(KEY_ESCAPE)
	if not expect(f.page=="stories" and f.stories.position==2,"回到原来的故事选项"):return
	await key(KEY_F8)
	if not expect(pad.attached and pad.edit.text.contains("手稿是"),"附图草稿可接续"):return
	var size=pad.picture.get_size()
	var color=pad.picture.get_pixelv(size/2)
	var save=InputEventKey.new()
	save.ctrl_pressed=true
	save.keycode=KEY_ENTER
	save.pressed=true
	g.get_viewport().push_input(save,true)
	save=save.duplicate()
	save.pressed=false
	g.get_viewport().push_input(save,true)
	await frames(6)
	if not expect(f.page=="stories" and pad.picture==null and FileAccess.file_exists(path),"组合键保存一次"):return
	var entry=FileAccess.get_file_as_string(pad.path)
	if not expect(entry.contains("手稿是") and entry.count("](feedback-test.jpg)")==1 and entry.contains("一封信"),"笔记可直接看到现场"):return
	var img=Image.load_from_file(path)
	if not expect(img and img.get_size()==size and maxi(size.x,size.y)<=1440,"图片能读回且已控制尺寸"):return
	var checkpoint=img.get_pixelv(size/2)
	if not expect(absf(color.v-checkpoint.v)<.15 and checkpoint.v>.025,"保存的确为按下 F8 时的画面"):return
	await key(KEY_ESCAPE)
	await key(KEY_F8)
	if not expect(f.page=="note" and not pad.attached and pad.draft=="" and pad.location=="标题画面","下一条独立选择"):return
	await key(KEY_ESCAPE)
	if not expect(f.page=="home" and pad.picture==null,"空笔记不留画面"):return
	if not await press("开辟世界"):return
	if not await until(func():return f.world_setup.matches(),"开局准备"):return
	await key(KEY_F8)
	await key(KEY_ESCAPE)
	if not expect(f.page=="world" and f.world_setup.matches(),"开局预览继续使用"):return
	await key(KEY_ESCAPE)
	if not await press("游戏设置"):return
	if not await press("操作手册"):return
	await key(KEY_F8)
	await key(KEY_ESCAPE)
	await key(KEY_ESCAPE)
	if not expect(f.page=="settings","笔记、手册、设置按顺序返回"):return
	await key(KEY_ESCAPE)
	if not await press("载入世界"):return
	if not await until(func():return f.book.has("worlds"),"所有世界"):return
	await key(KEY_F8)
	await key(KEY_ESCAPE)
	if not await until(func():return f.page=="library" and f.sheet.find_children("*","Button",true,false).size()>2,"笔记可以回到存档列表"):return

func title_test():
	if not await press("河谷故事"):return
	await shot("stories")
	if not await press("一封信"):return
	await shot("letter")
	await key(KEY_ESCAPE)
	if not await press("游戏设置"):return
	await shot("settings")
	if not await press("操作手册"):return
	await shot("manual")
	await key(KEY_ESCAPE)
	if not expect(f.page=="settings","从手册回到设置"):return
	await key(KEY_ESCAPE)
	if not await press("载入世界"):return
	if not await until(func():return f.book.has("worlds"),"读取存档"):return
	await shot("saves")
	await key(KEY_ESCAPE)
	if not await press("开辟世界"):return
	if not await until(func():return f.world_setup.matches(),"地图就绪"):return
	await shot("generate")
	if not await press("守护神对抗"):return
	if not await press("赤土泉谷"):return
	if not await until(func():return f.world_setup.matches(),"地貌更新"):return
	await shot("guardian")
	if not await press("自由沙盒"):return
	if not await press("一颗豆芽"):return
	await shot("origin")
	if not await press("河谷诸村"):return
	if not await until(func():return f.world_setup.matches(),"恢复地图"):return
	if not await press("开启新世界"):return
	await g.get_tree().create_timer(.15).timeout
	await shot("loading")
	if not await until(func():return not f.visible and g.world>1,"游戏已经开始"):return
	await shot("ready")
	var cam=g.get_viewport_rect().size
	var visible=Rect2(275,156,cam.x-350,cam.y-449)
	for grain in g.state.stores:
		if not expect(visible.has_point(g.screen(int(grain))),"初始粮仓位于画面内 "+str(g.screen(int(grain)))):return
	if not await press("看完第一天",f.turn.card):return
	if not await until(func():return g.state.t==24 and g.status.paused and f.turn.result,"一天准时停下",60):return
	await shot("day")
	if not await press("看村民的足迹",f.turn.card):return
	if not await until(func():return g.past and g.daybook.active(g),"回放这一天"):return
	await shot("footsteps")
	if not await press("跟回今天"):return
	if not await until(func():return not g.past and g.state.t==24,"回到这天结尾"):return
	if g.page!="":await key(KEY_ESCAPE)
	await key(KEY_SPACE)
	if not await until(func():return g.state.t>=26,"开始后时间流动"):return
	await key(KEY_F8)
	if not await until(func():return f.page=="note" and not f.task and g.status.paused,"记录此刻"):return
	var pad=f.notes
	pad.edit.insert_text_at_caret("刚才的那个人把粮给了谁？")
	if not await press("看不懂"):return
	if not expect(pad.edit.text=="刚才的那个人把粮给了谁？","换标签不丢内容"):return
	await shot("note")
	g.notification(Node.NOTIFICATION_WM_CLOSE_REQUEST)
	await frames()
	if not expect(f.page=="leave" and not g.closed and not FileAccess.file_exists(pad.path),"关闭键保护草稿，且没有偷偷写入"):return
	await shot("draft")
	if not await press("返回笔记"):return
	if not expect(f.page=="note" and pad.edit.text.contains("粮给了谁") and pad.chosen==2,"继续编辑笔记"):return
	if not await press("记下这一条"):return
	if not await until(func():return f.page=="pause" and FileAccess.file_exists(pad.path),"保存本机笔记"):return
	var record=FileAccess.get_file_as_string(pad.path)
	if not expect(not record.contains("![") and not FileAccess.file_exists(pad.path.get_base_dir().path_join("feedback-test.jpg")),"未选附图仅保存文字"):return
	if not expect(record.contains("那个人把粮") and record.contains(pad.stamp),"笔记留存参考时刻"):return
	if not await press("试玩笔记"):return
	pad.edit.insert_text_at_caret("第二条记录")
	if not await press("记下这一条"):return
	record=FileAccess.get_file_as_string(pad.path)
	if not expect(record.contains("那个人把粮") and record.contains("第二条记录"),"保留前一条笔记"):return
	if not await until(func():return f.page=="pause" and g.status.paused and not f.task,"暂停成功"):return
	await shot("paused")
	if not await press("留下快照"):return
	if not await until(func():return not f.task,"快照成功"):return
	await shot("saved")
	if not await press("保存并回到标题"):return
	if not await until(func():return f.page=="home","返回标题"):return
	await shot("continue")
	if not await press("继续旅程"):return
	if not await until(func():return not f.visible,"继续"):return
	await key(KEY_ESCAPE)
	if not await press("保存并退出"):return
	await shot("quit")

func tale_test(scope,midway=false,observe=false):
	var title={"grain":"三份口粮","rain":"雨落谁家","letter":"一封信"}
	if not await press("河谷故事"):return
	if not await press(title[scope]):return
	if not await press("从这里开始"):return
	if not await until(func():return not f.visible and f.stories.current and f.stories.current.id==scope,"故事开场",42):return
	var start=int(g.state.t)
	var d=g.day_rain
	var s=g.wind
	var x=g.futures
	if scope=="letter":
		if not await until(func():return s.mode=="setup" and s.d.get("book") and s.d.book.v==78,"手稿到达"):return
	else:
		if not await until(func():return d.data.get("list") and (scope!="grain" or g.omens.flock.landing.get("source")),"看到村民"):return
	await shot(scope+"-map")
	if scope=="grain":
		if not await press("阿灯"):return
		if not await until(func():return g.omens.flock.landing.get("source"),"阿灯"):return
		if observe:
			await key(KEY_SPACE)
			if not expect(g.status.paused and g.state.t==start,"等你选时不能误启动时间"):return
			if not await press("旁观一天"):return
			await key(KEY_F1)
			if not await until(func():return f.page=="manual" and x.held and not f.task,"看手册时保留预演",72):return
			if not expect(g.status.paused and g.state.t==start and not x.watching,"读手册不会提前施展神迹"):return
			await key(KEY_ESCAPE)
			await key(KEY_ESCAPE)
		elif not await press("让鸿雁送粮"):return
	elif scope=="rain":
		if not await press("在这里降雨"):return
	else:
		if not await press("芦苇"):return
		if not await until(func():return s.d.p==34938,"信交到芦苇"):return
		if not await press("送去芦苇"):return
	await shot(scope+"-calculating")
	if not await until(func():return x.watching,"神迹在实况生效",72):
		await shot(scope+"-interruption")
		return
	if midway:
		if not await until(func():return g.state.t>=start+3,"已经送粮"):return
		await key(KEY_ESCAPE)
		if not await until(func():return f.page=="pause" and g.status.paused and not f.task,"故事中暂停"):return
		var record=g.state.t
		var path=x.reads.care.with
		if not expect(record<start+24,"一天还没走完"):return
		if not await press("保存并回到标题"):return
		if not await until(func():return f.page=="home","保存故事"):return
		if not await load_other(false):return
		await key(KEY_ESCAPE)
		if not await until(func():return f.page=="pause" and g.status.paused and not f.task,"另一份存档"):return
		if not await press("保存并回到标题"):return
		if not await until(func():return f.page=="home","回书架"):return
		if not await load_other(true):return
		if not expect(x.watching and x.reads.care.with==path and g.state.t==record and g.status.paused,"保留原来的预演和落点"):return
		await shot("resume")
		if not await press("继续这一天",f.stories.showing.pin):return
	else:
		await frames(32)
		await shot(scope+"-cast")
	if not await until(func():return x.last and x.last.end==start+24 and g.status.paused,"一天实际推演",59):return
	await shot(scope+"-end")
	expect(g.state.t==start+24 and f.complete.get(scope,false) and x.last.cast!=observe,"选择留下了结果")
	if observe:
		expect(not x.last.air.trip and x.last.lives[0].hungry==24,"旁观没有出粮")
		return
	if scope=="letter":
		if not await press("新稿后来"):return
		await shot("letter-paper")
		if not await press("跟到第三天"):return
		if not await until(func():return g.state.t>=start+27,"观察新稿"):return
		await shot("letter-wait")
		if not await until(func():return g.state.t==start+72 and s.mode=="study" and g.status.paused,"寄出后第三天",76):return
		await shot("letter-reply")
		if not await press("看阿棠怎么收割"):return
		if not await until(func():return g.past and g.state.t==229 and s.mode=="paper","看收割现场",18):return
		expect(s.after.scene.x.initial==76 and s.after.scene.x.actual==86,"实捡与试算分开")
		await shot("letter-harvest")
		if not await press("回到新稿"):return
		if not await until(func():return not g.past and g.state.t==256 and s.mode=="study","回到寄信后第 72 小时"):return
	await key(KEY_ESCAPE)
	await key(KEY_ESCAPE)
	if not await until(func():return f.page=="pause" and not f.task,"暂停并存档"):return
	if not await press("保存并回到标题"):return
	if not await until(func():return f.page=="home","回主菜单"):return
	if not await press("河谷故事"):return
	await shot(scope+"-complete")
	if not midway:
		if not await press("回到上次的世界"):return
		if not await until(func():return not f.visible,"故事选篇页也能继续"):return
		if scope!="letter":expect(g.page=="翌日","同一天的结果")
		else:expect(g.page!="翌日" and g.state.t==256,"第三天不再显示第一天结果")
	if midway:
		if not await press("一封信"):return
		await key(KEY_ESCAPE)
		if not await press("继续旅程"):return
		if not await until(func():return not f.visible and g.page=="翌日","直接回到故事结尾"):return
		expect(f.stories.position==0,"浏览故事不会换掉当前标题")

func load_other(tale):
	var source=g.world
	if not await press("载入世界"):return false
	if not await until(func():return f.page=="library" and f.book.get("worlds",[]).size()==2,"两份进度"):return false
	if not await press("载入"):return false
	if not await until(func():return not f.visible and g.world!=source,"切换存档"):return false
	return expect((not f.stories.current.is_empty())==tale,"章节只属于自己那份存档")

func library_test():
	if not await press("开辟世界"):return
	if not await until(func():return f.world_setup.matches(),"准备游戏"):return
	if not await press("开启新世界"):return
	if not await until(func():return not f.visible and g.world>1,"新世界"):return
	var source=g.world
	if not await press("GENESIS",g.hud):return
	await shot("journey")
	if not await press("保存这一刻的快照"):return
	if not await until(func():return g.notice.visible and g.notice.text.contains("已保存"),"保存时刻"):return
	if not await press("GENESIS",g.hud):return
	if not await press("存档与快照"):return
	if not await until(func():return f.page=="library" and f.book.get("saves"),"查看快照"):return
	if not await press("当前世界的快照"):return
	await shot("snapshots")
	await key(KEY_F8)
	await key(KEY_ESCAPE)
	if not expect(f.page=="library" and f.showing_snapshots,"离开笔记后还在快照页"):return
	if not await press("从这里分支"):return
	if not await until(func():return not f.visible and g.world!=source and g.state.t==0,"另开分支"):return
	var branch=g.world
	if not await press("新局",g.rivers.hud):return
	if not await until(func():return f.page=="world","地图上开新局"):return
	await key(KEY_ESCAPE)
	if not await until(func():return not f.visible and g.world==branch and g.status.paused,"取消返回这份世界"):return
	await key(KEY_SPACE)
	if not await until(func():return g.state.t>=1,"时间流动"):return
	if not await press("GENESIS",g.hud):return
	if not await press("河谷故事"):return
	if not await until(func():return f.page=="stories" and g.status.paused,"地图进故事时暂停"):return
	if not await press("返回"):return
	if not await until(func():return not f.visible and not g.status.paused and g.world==branch,"返回时恢复连续运行"):return
	await key(KEY_ESCAPE)
	if not await until(func():return f.page=="pause" and not f.task,"停止"):return
	if not await press("保存并回到标题"):return
	if not await until(func():return f.page=="home","标题"):return
	if not await press("载入世界"):return
	if not await until(func():return f.page=="library" and f.book.get("worlds",[]).size()==3,"原世界和快照分支都可用"):return
	await shot("branches")

func cities_test():
	for mode in ["守护神对抗","文明竞争","一颗豆芽","无人原野","初晴河谷","原始部族"]:
		if not await press("开辟世界"):return
		var old=g.world
		if mode not in ["守护神对抗","文明竞争"]:
			if not await press("自由沙盒"):return
		if not await press(mode):return
		if f.world_setup.kind=="strait":
			if not await until(func():return f.world_setup.matches(),"地势确认"):return
		if not await press("开启新世界"):return
		if not await until(func():return not f.visible and g.world!=old and f.turn.card.visible,"进入"+mode):return
		await shot("arrival-"+(g.state.river.play if g.state.river.play!="sandbox" else g.state.river.map))
		if not await press("看完第一天",f.turn.card):return
		if not await until(func():return not g.status.paused and g.state.t>=1,"走过第一小时"):return
		if mode in ["一颗豆芽","无人原野"]:
			if not await until(func():return g.state.t==24 and g.status.paused and f.turn.card.visible,"起源的第一天",40):return
			if not expect(not g.rivers.gallery_button.visible and g.count_btn.text==str(g.state.people.size()),"没有居民时看生物数"):return
			await shot("first-"+g.state.river.map)
			if mode=="一颗豆芽":
				if not await press("去看芽灵",f.turn.card):return
				if not await until(func():return g.page=="人物" and g.selected==1,"看到第一只生命"):return
				await frames(10)
				await shot("first-person")
			else:
				if not await press("带来生命",f.turn.card):return
				if not await until(func():return g.page=="生命","在无人之地开创生命"):return
			await key(KEY_ESCAPE)
		else:
			if not await press("改为连续",f.turn.corner):return
			if not await until(func():return not g.status.get("dayEnd") and not g.status.paused,"中途改为连续"):return
		await key(KEY_ESCAPE)
		if not await until(func():return f.page=="pause" and not f.task,"停在这里"):return
		if not await press("保存并回到标题"):return
		if not await until(func():return f.page=="home","退出当前世界"):return
	if not await press("载入世界"):return
	if not await until(func():return f.page=="library" and f.book.get("worlds",[]).size()>6,"所有开局都能载入"):return
	await shot("full-shelf")
	if not await press("下一页"):return
	if not await until(func():return f.save_index==1,"跨页翻找"):return
	await shot("last-shelf")
