extends RefCounted
# World selection uses the actual seed, weather, warehouses and terrain returned
# by startingValley. No static thumbnail stands in for a simulation.
const Map=preload("res://start_valley.gd")
const Rain=preload("res://sky.gd")
const MODES={
	"sandbox":["自由沙盒","可以自由创造，也可以旁观。进场时世界暂停，第一天由你开启。"],
	"league":["文明竞争","守护一个村庄。让它在经济、技术或信仰等六条道路上争先。"],
	"guardian":["守护神对抗","另一位神也在寻找信徒。你选中的使徒也可能不听从你。"]
}
const Starts={
	"strait":["河谷诸村","从已有家园开始。村落会交流、争夺资源，也可能走出截然不同的路。",0],
	"valley":["初晴河谷","一群人、一座山谷。看他们怎样寻找食物，开出第一片田。",8],
	"tribe":["原始部族","人们生来有所归属，能否守住故乡，就看各自的选择。",2],
	"origin":["一颗豆芽","开局只有一个小生命和豆子。下一条世界规律，由你来写。",7],
	"empty":["无人原野","从一片寂静的土地开始。用「生命」唤来第一批居民。",6]
}
var form="sandbox"
var kind="strait"
var terrain="banks"
var rain="steady"
var double=false
var scarce=false
var auto_ai=true
var seed_key=753
var choice=1
var token=300000
var preview={}
var chart
var details
var region
var text
var bottom
var starting
var weather
var seed_field
var nickname=""
var map_info
var paper
var preview_pending=false
var first=true

func open(f):
	if first:
		auto_ai=f.g.status.model and f.g.status.budget.auto>0
		first=false
	layout(f)

func picker(f,owner,items,key,update):
	var row=f.g.row(owner,7)
	for option in items:
		f.action(row,items[option][0],func():
			update.call(option)
			layout(f),2 if key==option else 0,0,43,17)

func layout(f):
	f.view("world")
	var panel=f.box(1196,798)
	f.head(panel,0,"开辟世界","这里的选择只影响新存档。",f.back_from_browser)
	var sides=f.g.row(panel,32)
	sides.size_flags_vertical=Control.SIZE_EXPAND_FILL
	var options=f.g.col(sides,10)
	options.custom_minimum_size.x=535
	options.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	var right=f.g.col(sides,10)
	right.custom_minimum_size.x=550
	right.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	f.words(options,"你与文明的关系",18,f.Gold)
	picker(f,options,MODES,form,func(value):
		form=value
		if form!="sandbox":kind="strait")
	f.words(options,MODES[form][1],16,f.Soft,true).custom_minimum_size.y=49
	if form=="sandbox":
		f.words(options,"起源",18,f.Gold)
		picker(f,options,Starts,kind,func(value):kind=value)
	if kind=="strait":
		f.words(options,"山川",18,f.Gold)
		picker(f,options,f.g.rivers.BASINS,terrain,func(key):terrain=key)
		f.words(options,"天候",18,f.Gold)
		picker(f,options,Rain.TYPES,rain,func(key):rain=key)
		f.words(options,Rain.TYPES[rain][1],16,f.Soft,true).custom_minimum_size.y=43
		var row=f.g.row(options,10)
		f.words(row,"聚落",18,f.Gold).custom_minimum_size.x=108
		f.action(row,"双岸",func():double=true;choice=mini(2,choice);layout(f),2 if double else 0,0,42,17)
		f.action(row,"三方",func():double=false;layout(f),0 if double else 2,0,42,17)
	elif kind in ["valley","tribe"]:
		f.words(options,"野果与再生",18,f.Gold)
		picker(f,options,{"rich":["丰年"],"lean":["薄收"]},"lean" if scarce else "rich",func(x):scarce=x=="lean")
	f.gap(options,0,true)
	var field=f.g.row(options,9)
	f.words(field,"种子",17,f.Gold).custom_minimum_size.x=66
	seed_field=edit(f,field,str(seed_key),8,"1 – 99999999")
	seed_field.text_changed.connect(func(s):
		if s.is_valid_int() and int(s)>0:
			seed_key=int(s)
			if kind=="strait":refresh(f,true)
		review(f))
	f.action(field,"换一张",func():
		seed_key=randi_range(1,99999999)
		seed_field.text=str(seed_key)
		seed_field.text_changed.emit(str(seed_key)),0,114,40,16)
	var namefield=f.g.row(options,10)
	f.words(namefield,"命名",17,f.Gold).custom_minimum_size.x=66
	var custom=edit(f,namefield,nickname,14,"可留空，使用地名")
	custom.text_changed.connect(func(s):nickname=s)
	if kind=="strait":
		f.words(right,"选择要守护的村落" if form!="sandbox" else "在地图上看看村庄",19,f.Gold)
		var board=f.g.put(right,PanelContainer.new())
		board.add_theme_stylebox_override("panel",f.g.style("0a1d30","ab9165",5,6))
		chart=f.g.put(board,Control.new())
		chart.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
		chart.custom_minimum_size=Vector2(515,322)
		chart.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
		chart.draw.connect(draw.bind(f))
		chart.gui_input.connect(input.bind(f))
		details=f.words(right,"正在测绘河谷…",17,f.Green,true)
		details.custom_minimum_size.y=32
		f.words(right,f.g.rivers.BASINS[terrain][1],17,f.White,true)
	else:
		f.gap(right,56)
		f.artbox(right,Starts[kind][2],144)
		f.title_font(f.middle(right,Starts[kind][0],32,f.Gold),f.song)
		f.line(right)
		f.words(right,Starts[kind][1],19,f.White,true)
	f.gap(right,1,true)
	var led=f.g.row(right,8)
	f.words(led,"居民思考",17,f.Gold).custom_minimum_size.x=102
	var local=f.action(led,"本地学习",func():auto_ai=false;layout(f),0 if auto_ai else 2,0,43,17)
	var ai=f.action(led,"本地 ＋ AI 共研",func():auto_ai=true;layout(f),2 if auto_ai else 0,0,43,17)
	ai.disabled=not f.g.status.model
	ai.tooltip_text="本机没有配置模型" if ai.disabled else "允许居民在重大事情上邀请模型一起研究"
	var msg="本地推演和学习照常进行，不发生自动模型费用。"
	if auto_ai:msg="会把村民经历发给模型，按用量计费。当前自动可用约 ¥%.2f。"%f.g.status.budget.auto
	elif not f.g.status.model:msg="本机未接入模型。居民仍能试错、交流和改写手稿。"
	f.words(right,msg,16,f.Soft,true).custom_minimum_size.y=45
	var floor=f.g.row(panel,32)
	bottom=f.words(floor,"",17,f.Green,true)
	starting=f.action(floor,"开启新世界    ›",func():go(f),2,330,56,21)
	if kind=="strait":refresh(f)
	else:review(f)

func edit(f,row,label,limit,hint):
	var entry=f.g.put(row,LineEdit.new())
	entry.add_theme_stylebox_override("normal",f.g.style("102031","456476",5,8))
	entry.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	entry.max_length=limit
	entry.text=label
	entry.placeholder_text=hint
	entry.custom_minimum_size.y=39
	return entry

func valid():
	return seed_field.text.is_valid_int() and int(seed_field.text)>0 and int(seed_field.text)<=99999999

func review(f):
	if f.page!="world":return
	var ok=valid()
	bottom.text="地图种子需要是 1 至 99999999 的正整数。" if not ok else MODES[form][0]+"     /     "+(f.g.rivers.BASINS[terrain][0] if kind=="strait" else Starts[kind][0])+"     /     "+("等待测绘" if kind=="strait" and not matches() else ("守护"+preview.villages[choice-1].name if form!="sandbox" else "独立存档"))
	starting.disabled=not ok or (kind=="strait" and not matches())

func matches():
	return preview and preview.seed==seed_key and preview.landscape==terrain and preview.dual==double and preview.rainMode==rain

func refresh(f,delay=false):
	token+=1
	var current=token
	if matches():describe(f);return
	chart.queue_redraw()
	details.text="正在测绘河谷…"
	review(f)
	if delay:
		await f.get_tree().create_timer(.21).timeout
		if not is_instance_valid(f) or f.page!="world" or token!=current or kind!="strait":return
	f.g.send("startValley",{"seed":seed_key,"dual":double,"landscape":terrain,"rainMode":rain,"ticket":token})

func receive(f,x):
	if kind!="strait" or x.ticket!=token:return
	preview=x
	paper=Map.preview(x)
	describe(f)

func describe(f):
	var v=preview.villages[choice-1]
	details.text="%s     粮 %d   木 %d   石 %d     ·     周围有 %d 片空地、%d 棵树"%[v.name,v.stock,v.wood,v.stone,v.open,v.trees]
	details.add_theme_color_override("font_color",f.g.clan_color(choice))
	chart.queue_redraw()
	review(f)

func point(v):
	return (chart.size*Vector2((v.x+.5)/preview.width,(v.y+.5)/preview.height)).round()

func input(e,f):
	if not matches() or not e is InputEventMouseButton or not e.pressed or e.button_index!=MOUSE_BUTTON_LEFT:return
	var radius=INF
	for v in preview.villages:
		var d=point(v).distance_to(e.position)
		if d>=radius:continue
		radius=d
		choice=int(v.id)
	f.g.sound("click")
	describe(f)

func draw(f):
	if not matches() or not paper:return
	chart.draw_texture_rect(paper,Rect2(Vector2.ZERO,chart.size),false)
	for v in preview.villages:
		var p=point(v)
		var lit=choice==v.id
		var hue=f.Gold if lit else f.White
		if lit:
			chart.draw_circle(p,38,Color("ffef9344"))
			chart.draw_arc(p,38,0,TAU,28,f.Ink,4)
			chart.draw_arc(p,38,0,TAU,28,f.Gold,2)
		chart.draw_texture_rect(f.g.icon(8),Rect2(p-Vector2(17,17),Vector2(34,34)),false)
		var x0=clampf(p.x-34,0,chart.size.x-68)
		var y0=p.y-51 if p.y>60 else p.y+19
		chart.draw_style_box(f.g.style("14293afa",hue,4,0),Rect2(x0,y0,68,30))
		chart.draw_string(f.g.ui_font,Vector2(x0,y0+21),v.name,HORIZONTAL_ALIGNMENT_CENTER,68,16,hue)

func go(f):
	if not is_instance_valid(starting) or starting.disabled or f.page!="world":return
	var fields={"play":form,"map":kind,"landscape":terrain if kind=="strait" else "banks","seed":seed_key,"dual":double,"guard":choice,"automatic":auto_ai,"scarce":scarce and kind in ["valley","tribe"],"rainMode":rain if kind=="strait" else "steady","name":nickname.strip_edges()}
	f.begin("rivers",fields,"正在开辟"+(nickname.left(12) if nickname.strip_edges() else (f.g.rivers.BASINS[terrain][0] if kind=="strait" else Starts[kind][0])))
