extends SceneTree

const Driver=preload("res://test_river_pipe.gd")

class Valley:
	extends "res://main.gd"
	func connect_core():
		reader.reset()
		peer=Driver.Channel.new(args[1])
		online=true
	func _ready():
		if args.has("edge"):
			get_window().set_flag(Window.FLAG_NO_FOCUS,true)
			get_window().borderless=true
			var p=Vector2i.ZERO
			for i in DisplayServer.get_screen_count():
				var q=DisplayServer.screen_get_position(i)
				q.x+=DisplayServer.screen_get_size(i).x
				if q.x>p.x:p=q
			get_window().position=p-Vector2i(1,0)
		super()
		verify.call_deferred()
	func find_bar(text):
		for b in body.find_children("*","Button",true,false):
			if b.is_visible_in_tree() and b.text.contains(text):return b
		return null
	func push(text):
		for _i in 420:
			await get_tree().process_frame
			var b=find_bar(text)
			if b:
				scroll.ensure_control_visible(b)
				b.pressed.emit()
				return true
			if not errors.is_empty():break
		push_error("没有找到 "+text+" / "+str(errors))
		get_tree().quit(1)
		return false
	func inspect_panel(key):
		for i in 6:await get_tree().process_frame
		if scroll.get_h_scroll_bar().max_value>scroll.size.x+2:
			push_error("横向溢出 "+key)
			get_tree().quit(4)
		if args.has("edge"):
			await RenderingServer.frame_post_draw
			var snap=get_viewport().get_texture().get_image()
			var err=snap.save_png(args[3].path_join("life-"+key+".png"))
			if err!=OK:get_tree().quit(5)
		print("LIFE_PANEL ",key," ",page," clip=",scroll.size)
	func complete():
		for _i in 550:
			await get_tree().process_frame
			if not lifeline.waiting and page=="策略对照":return
		push_error("对照没有结束")
		get_tree().quit(6)
	func await_pause(since):
		for i in 1800:
			await get_tree().process_frame
			var n=status.get("classroom")
			if n and not status.busy and status.paused and n.t>since:
				print("PAUSED ",n.t," ",n.get("last")," ",n.get("adopted"))
				return true
		push_error("实况尚未暂停 "+str(status.get("classroom")))
		get_tree().quit(7)
		return false
	func live_test():
		if not await push("让阿白自己试"):return
		await inspect_panel("intro")
		if not await push("进入并洞察"):return
		if not await push("下一次本人自修"):return
		if not await await_pause(323):return
		await inspect_panel("init")
		if status.classroom.t<372:
			if not await push("下一次本人自修"):return
			if not await await_pause(status.classroom.t):return
		if not await push("洞察 48 小时"):return
		for i in 240:
			await get_tree().process_frame
			if status.classroom.get("visible") and not status.busy:break
		# An offline rewrite can finish even with the clock paused, or
		# a previous deliberation can defer it by several hours.
		if not status.classroom.get("adopted"):
			if not await push("下一次本人自修"):return
			if not await await_pause(372):return
		await inspect_panel("later")
		if not await push("亲自选路"):return
		await complete()
		var bar=lifeline.walk.slider(self)
		if bar.value!=7 or follow:push_error("未进入第 330 时的岔路");get_tree().quit(5);return
		await inspect_panel("choice2")
		for turn in ["北 旱原","南 旱原"]:
			if not await push(turn):return
			await complete()
			bar=lifeline.walk.slider(self)
			bar.value=48
			await inspect_panel("c-north" if turn.begins_with("北") else "c-south")
		if not await push("回到阿白的进化记录"):return
		if not await push("返回阿白实况"):return
		await inspect_panel("home")
		print("LIFE_PANEL PASSED ",errors.size())
		shutdown(0 if errors.is_empty() else 1)
	func verify():
		for _i in 420:
			if state.get("river"):break
			await get_tree().process_frame
		if args.has("classroom"):
			await live_test()
			return
		selected=20
		open_panel("演化")
		if not await push("进化记录"):return
		if not await push("所有居民"):return
		if not await push("已用"):return
		if not await push("#20"):return
		for _i in 420:
			if find_bar("重走这段"):break
			await get_tree().process_frame
		await inspect_panel("book")
		if not await push("重走这段"):return
		for _i in 480:
			if find_bar("回到阿白的进化记录"):break
			await get_tree().process_frame
		await inspect_panel("choice")
		for i in 6:
			if not await push("下一步 ›"):return
			await complete()
		if not await push("北 旱原"):return
		await complete()
		await inspect_panel("north")
		var bar=lifeline.walk.slider(self)
		if not bar or bar.value!=7 or bar.max_value!=48:push_error("未对准改道时刻");get_tree().quit(5);return
		if not await push("回放"):return
		for i in 120:
			await get_tree().process_frame
			if bar.value>7:break
		if bar.value<=7:push_error("轨迹回放未播放");get_tree().quit(5);return
		if not await push("暂停"):return
		bar.value=48
		await inspect_panel("finish")
		if not await push("回到岔路"):return
		if bar.value!=7:push_error("未返回原岔路");get_tree().quit(5);return
		if not await push("南 旱原"):return
		await complete()
		lifeline.walk.slider(self).value=48
		await inspect_panel("south")
		if not await push("回到阿白的进化记录"):return
		if not await push("V8 的代码"):return
		if not await push("查看这次生命"):return
		if not await push("所有居民"):return
		if not await push("返回演化"):return
		print("LIFE_PANEL PASSED ",errors.size())
		shutdown(0 if errors.is_empty() else 1)

func _initialize():
	var argv=OS.get_cmdline_user_args()
	if argv.size()<4 or argv[2]!="lifecheck":quit(2);return
	root.add_child.call_deferred(Valley.new())
