extends RefCounted
# The only persistent item is an explicit local save. The text, frame and
# context stay on this PC and are never part of the AI request or world state.
const FILE="试玩笔记.md"
const TAGS=["随手记","有意思","看不懂","操作不顺","遇到问题","新想法"]
var chosen=0
var draft=""
var location=""
var stamp=""
var status
var edit
var submit
var path=""
const Pages={"home":"标题画面","world":"开辟世界","stories":"河谷故事","settings":"游戏设置","manual":"操作手册","library":"载入世界"}
var parent=""
var previous=""
var via=false
var picture
var attached=false
var private_check=false
var image_file=""

# The viewport has only the game. Keep at most one frame in memory for the
# active draft and never write it without both opt-in and an explicit save.
func remember_screen(g):
	picture=null
	image_file=""
	attached=false
	if DisplayServer.get_name()=="headless":return
	var tex=g.get_viewport().get_texture()
	if not tex:return
	var img=tex.get_image()
	if img==null or img.is_empty():return
	var factor=minf(1440.0/img.get_width(),960.0/img.get_height())
	if factor<1.0:img.resize(maxi(1,roundi(img.get_width()*factor)),maxi(1,roundi(img.get_height()*factor)),Image.INTERPOLATE_BILINEAR)
	picture=img

func keep_screen():
	if not attached:return true
	if not picture:return false
	if image_file:return FileAccess.file_exists(path.get_base_dir().path_join(image_file))
	var leaf="feedback-test.jpg" if private_check else "feedback/"+Time.get_datetime_string_from_system().replace(":","-")+"-"+str(Time.get_ticks_usec())+".jpg"
	var dest=path.get_base_dir().path_join(leaf)
	if FileAccess.file_exists(dest):return false
	if DirAccess.make_dir_recursive_absolute(dest.get_base_dir())!=OK:return false
	if picture.save_jpg(dest,.89)!=OK:return false
	image_file=leaf
	return true

func back(f):
	if not draft.strip_edges():picture=null
	match parent:
		"home":f.home()
		"library":
			if f.book.has("worlds"):f.print_library(f.showing_snapshots)
			else:f.shelf()
		"world":f.world_setup.layout(f)
		"stories":f.stories.choose(f)
		"manual":f.manual(previous,via)
		"settings":f.settings(previous)
		_:f.pause_view()

func path_for(f):
	if f.play_test:
		var private_home=OS.get_environment("GENESIS_PLAY_HOME")
		return private_home.path_join(FILE) if private_home and private_home.get_file().begins_with("genesis-smoke-") else ""
	return ProjectSettings.globalize_path("res://").path_join("../data/"+FILE).simplify_path()

func mark(f):
	# Preserve the exact view from the instant F8 was pressed, even if a
	# pending hour is just completing while the menu asks the core to pause.
	var g=f.g
	if parent in Pages:
		location=Pages[parent]
		if parent=="stories":location+="    ·    "+f.stories.Chapters[f.stories.position][1]
		stamp="试玩版 2.1　游戏窗口 %d × %d。"%[g.get_window().size.x,g.get_window().size.y]
		return
	var t=g.state
	var view=g.page if g.page else "地图"
	if g.past:view="回放 · "+view
	elif g.futures.watching:view="跟看神迹"
	elif g.page=="翌日":view="河谷故事 · 一天以后"
	var actor=""
	if g.selected and g.page in ["人物","引导","家庭","成长","往昔"]:actor="   ·   居民 #%d"%int(g.selected)
	var point=int(g.point)
	location="%s   ·   %s   ·   %s%s"%[t.title,g.book.stamp(t.t),view,actor]
	var at=g.focus_pt.floor().clamp(Vector2.ZERO,Vector2.ONE*255)
	stamp="试玩版 2.1　世界 %03d，记录 %d，已过 %d 小时，地图种子 %d，视野中心 (%d, %d)，选点 (%d, %d)。"%[g.world,int(t.get("fid",0)),t.t,int(t.get("seed",0)),at.x,at.y,point&255,point>>8]

func open(f):
	if f.task and f.task!="pause":return
	parent=f.page if f.visible else "pause"
	previous=f.back_page
	via=f.manual_from_options
	private_check=f.play_test
	if draft.strip_edges()=="":
		mark(f)
		remember_screen(f.g)
	if not f.visible:f.pause_game()
	path=path_for(f)
	show_pad(f)

func show_pad(f):
	f.view("note")
	var panel=f.box(838,666)
	f.head(panel,3,"试玩笔记","只保存在这台电脑上",func():back(f))
	var here=f.words(panel,location,20,f.Gold,true)
	here.tooltip_text=stamp
	f.words(panel,"把你看到的、想改的地方记在这里。" if parent in Pages else "一起记下此刻的存档和游戏时间，方便之后找到这段经历。",16,f.Soft,true)
	f.gap(panel,2)
	var row=f.g.row(panel,8)
	for i in TAGS.size():
		f.action(row,TAGS[i],func():
			chosen=i
			show_pad(f),2 if chosen==i else 0,0,44,16)
	edit=f.g.put(panel,TextEdit.new())
	edit.wrap_mode=TextEdit.LINE_WRAPPING_BOUNDARY
	edit.size_flags_vertical=Control.SIZE_EXPAND_FILL
	edit.custom_minimum_size.y=175
	edit.add_theme_font_size_override("font_size",19)
	edit.add_theme_stylebox_override("normal",f.g.style("0b1e2d","47646c",8,14))
	edit.add_theme_stylebox_override("focus",f.g.style("0b1e2d","ad9159",8,14))
	edit.text=draft
	edit.placeholder_text="刚才看到了什么？你原本期待会发生什么？"
	edit.text_changed.connect(func():
		draft=edit.text
		submit.disabled=draft.strip_edges()==""
		status.text="保存前，草稿只留在这一次游戏窗口里。")
	var line=f.g.row(panel,12)
	if picture:
		var photo=f.action(line,"已附游戏画面  ✓" if attached else "附上游戏画面",func():
			attached=not attached
			show_pad(f),2 if attached else 0,173,42,16)
		photo.tooltip_text="只包含打开这条笔记时的游戏窗口，保存后可在笔记里查看。"
	status=f.words(line,"图片会随文字一起保存，只包含游戏窗口。" if attached else "保存前，草稿只留在这一次游戏窗口里。",16,f.Green,true)
	var bottom=f.g.row(panel,11)
	f.action(bottom,"返回",func():back(f),0,118)
	if not f.play_test and FileAccess.file_exists(path):
		f.action(bottom,"打开笔记文件",func():
			if OS.shell_open(path)!=OK:status.text="笔记保存在 "+path,0,192,48,17)
	submit=f.action(bottom,"记下这一条     Ctrl + Enter",func():save(f),2,0,48,18)
	submit.disabled=draft.strip_edges()==""
	edit.grab_focus()
	edit.set_caret_line(edit.get_line_count()-1)
	edit.set_caret_column(edit.get_line(edit.get_caret_line()).length())

func append():
	if not path or draft.strip_edges()=="":return false
	var clock=Time.get_datetime_string_from_system(false,true)
	var file=FileAccess.open(path,FileAccess.READ_WRITE if FileAccess.file_exists(path) else FileAccess.WRITE)
	if not file:return false
	if not keep_screen():
		file.close()
		return false
	file.seek_end()
	var text="\n\n" if file.get_position() else "# Genesis · 河谷纪元试玩笔记\n\n"
	text+="## %s　%s\n\n%s\n\n%s\n\n> %s\n"%[clock,TAGS[chosen],location,stamp,draft.strip_edges().replace("\r","").replace("\n","\n> ")]
	if attached:text+="\n![记录时的游戏画面]("+image_file+")\n"
	var ok=file.store_string(text)
	file.flush()
	var good=ok and file.get_error()==OK
	file.close()
	if good:
		picture=null
		attached=false
	return good

func save(f):
	if f.page!="note" or draft.strip_edges()=="":return
	var image_saved=attached
	if not append():
		status.text="没有写入。可以先复制文字，或取消附图后重试。"
		status.add_theme_color_override("font_color",f.Peach)
		return
	draft=""
	back(f)
	var ok="笔记和图片已保存在本机" if image_saved else "已保存试玩笔记"
	if f.page=="pause" and is_instance_valid(f.label_line):
		f.label_line.text=ok+"    ·    F8 可再写一条"
		return
	var receipt=f.at(f.sheet,PanelContainer.new(),Vector2(.5,1),-145,-49,290,40)
	receipt.mouse_filter=Control.MOUSE_FILTER_IGNORE
	receipt.add_theme_stylebox_override("panel",f.g.style("0e2338","628f84",5,6))
	f.middle(receipt,ok,17,f.Green)
	var timer=receipt.create_tween()
	timer.tween_interval(2.2)
	timer.tween_callback(receipt.queue_free)
