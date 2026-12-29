extends RefCounted

# This view is scoped to a draft opening. It never sends a command to an actor.
const PALETTE=["1c5382","2987b7","59c8cc","efd78b","97c356","497949","9c9a89","514e5b","71ad48","76b89d","ca9b59","a5c36b","365e54","777482","c17b42","a8dde6","7a4994"]
const LEGEND="0123456789ABCDEFG"
var board
var buttons=[]
var note
var last={}
var ticket=0
var inspect=1
var image

func attach(ui):
	var g=ui.g
	if ui.slot!="sandbox":inspect=ui.guard
	inspect=mini(inspect,2 if ui.double else 3)
	board=Control.new()
	board.custom_minimum_size=Vector2(290,164)
	board.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	board.draw.connect(paint.bind(ui))
	board.gui_input.connect(tap.bind(ui))
	board.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	g.body.add_child(board)
	buttons=[]
	var row=g.row(g.body,4)
	for i in (2 if ui.double else 3):
		var id=i+1
		var button=ui.small(row,["苍松","芦苇","暮石"][i]+(" ✓" if inspect==id else ""),func():pick(ui,id),97,2 if inspect==id else 0)
		buttons.append(button)
	note=g.line("正在查看各村的仓库和四周地形…",ui.DIM,15)
	refresh(ui)

func current(ui):
	return ui.g.page=="开局" and ui.start_map=="strait" and is_instance_valid(board) and board.is_inside_tree()

func matches(ui,data):
	return not data.is_empty() and ui.landscape==data.landscape and ui.seed_value==int(data.seed) and ui.double==data.dual and ui.rain_mode==data.rainMode

func refresh(ui,debounce=false):
	if not current(ui):return
	ticket+=1
	var seq=ticket
	if matches(ui,last):
		explain(ui)
		return
	board.queue_redraw()
	note.text="正在查看各村的仓库和四周地形…"
	if debounce:
		await ui.g.get_tree().create_timer(0.16).timeout
		if seq!=ticket or not current(ui):return
	ui.g.send("startValley",{"seed":ui.seed_value,"dual":ui.double,"landscape":ui.landscape,"rainMode":ui.rain_mode,"ticket":seq})

func receive(ui,x):
	if int(x.ticket)!=ticket or not current(ui) or not matches(ui,x):return
	last=x
	image=preview(x)
	explain(ui)

static func preview(x):
	var w=int(x.width)
	var h=int(x.height)
	var img=Image.create(w*4,h*4,false,Image.FORMAT_RGB8)
	for y in h:
		for z in w:
			var p=y*w+z
			var k=LEGEND.find(x.squares[p])
			var c=Color(PALETTE[k])
			var rect=Rect2i(z*4,y*4,4,4)
			var parity=(z*89+y*59+z*y)%9
			img.fill_rect(rect,c.darkened(parity*0.009))
			if k in [0,1,2]:
				if parity<3:img.fill_rect(Rect2i(z*4+1,y*4+1,2,1),c.lightened(0.2))
			elif k==7:
				img.fill_rect(Rect2i(z*4+1,y*4+1,2,2),Color("bdb8a9"))
				img.set_pixel(z*4+1,y*4,Color("fff4d7"))
			elif x.features[p]=="t":
				img.fill_rect(Rect2i(z*4+1,y*4+1,2,2),Color("204c36"))
				img.set_pixel(z*4+1,y*4+1,Color("a6d45b"))
			elif x.features[p]=="s":
				img.fill_rect(Rect2i(z*4+1,y*4+1,2,2),Color("756d71"))
				img.set_pixel(z*4+1,y*4+1,Color("dedaca"))
			elif x.features[p]=="b":img.set_pixel(z*4+1,y*4+1,Color("ffca51"))
	return ImageTexture.create_from_image(img)

func explain(ui):
	var b=last.villages[inspect-1]
	note.text="%s仓中　粮 %d　木 %d　石 %d\n四格内　空地 %d　树 %d　岩石 %d"%[b.name,b.stock,b.wood,b.stone,b.open,b.trees,b.rocks]
	note.add_theme_color_override("font_color",ui.g.clan_color(inspect))
	board.queue_redraw()

func rect():
	var size=Vector2(board.size.x,board.size.y)
	var area=Vector2(last.width,last.height)
	area*=minf(size.x/area.x,size.y/area.y)
	return Rect2(((size-area)*0.5).floor(),area.floor())

func pos(v,area):
	return (area.position+area.size*Vector2((v.x+0.5)/last.width,(v.y+0.5)/last.height)).round()

func pick(ui,id):
	if not current(ui):return
	inspect=id
	if ui.slot!="sandbox":ui.guard=id
	for i in buttons.size():
		var b=buttons[i]
		var selected=i+1==id
		b.text=["苍松","芦苇","暮石"][i]+(" ✓" if selected else "")
		b.add_theme_stylebox_override("normal",ui.g.style("ffda81" if selected else "304c62","ffe499" if selected else "4d6c7d",9,7))
		b.add_theme_color_override("font_color",Color("1b3044") if selected else ui.LIGHT)
	if matches(ui,last):explain(ui)

func tap(ui,e):
	if not matches(ui,last) or not e is InputEventMouseButton or not e.pressed or e.button_index!=MOUSE_BUTTON_LEFT:return
	var area=rect()
	if not area.has_point(e.position):return
	var closest=INF
	var id=0
	for v in last.villages:
		var d=pos(v,area).distance_squared_to(e.position)
		if d<closest:
			closest=d
			id=int(v.id)
	if id:pick(ui,id)

func paint(ui):
	board.draw_rect(Rect2(Vector2.ZERO,board.size),Color("0d2030"))
	if image==null or not matches(ui,last):return
	var area=rect()
	board.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	board.draw_texture_rect(image,area,false)
	var font=board.get_theme_default_font()
	var border=Color("172534")
	for v in last.villages:
		var p=pos(v,area)
		var selected=int(v.id)==inspect
		var c=ui.g.clan_color(v.id)
		if selected:
			var d=area.size/Vector2(last.width,last.height)*4.5
			var rim=PackedVector2Array([p-Vector2(d.x,0),p-Vector2(0,d.y),p+Vector2(d.x,0),p+Vector2(0,d.y),p-Vector2(d.x,0)])
			board.draw_polyline(rim,border,3)
			board.draw_polyline(rim,ui.GOLD,1.6)
		board.draw_circle(p,6,border)
		board.draw_circle(p,4,c)
		var label=p+Vector2(10,-10) if int(v.id)!=3 else p+Vector2(-48,-10)
		board.draw_rect(Rect2(label,Vector2(38,20)),ui.GOLD if selected else border)
		board.draw_string(font,label+Vector2(0,15),v.name,HORIZONTAL_ALIGNMENT_CENTER,38,13,border if selected else ui.LIGHT)
