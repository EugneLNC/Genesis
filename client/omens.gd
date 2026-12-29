extends RefCounted

# The reticle is only an observation. Only the simulation's committed events
# start an effect, including for a player who has to approve an offering first.
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const PALE=Color("fff5dc")
const CORAL=Color("ffad86")
const DIM=Color("b1c9d2")
const Ground=preload("res://omen_ground.gd")
var art=preload("res://omen_art.gd").new()
var ash
var returning=false
var flock=preload("res://flock.gd").new()
const NAMES={"rain":"甘霖","spring":"星泉","ford":"分水","meteor":"天火","glass":"琉璃","flock":"送粮"}
const VERBS={"rain":"降下甘霖","spring":"唤出星泉","ford":"抬起河床","meteor":"降下天火","glass":"降下琉璃雨","flock":"唤来鸿雁"}
const HELP={
	"flock":"鸿雁从粮仓衔走口粮。谁都能捡，一天后剩下的留给飞鸟。点仓名换粮仓。",
	"rain":"雨催新苗，焦土返青。田里的粮还要有人收割、送回粮仓。",
	"spring":"在空地上引出一汪泉水。居民能来取水，两格内的田也能借水生长。",
	"ford":"点中窄河，让一条沙洲连起两岸。谁会第一个踏上沙洲？",
	"glass":"七天里，晶壳改变材料的韧性。旧手法还管用吗？落雨后跟看居民如何适应。",
	"meteor":"天火会伤及生灵，摧毁房屋和存粮。幸存者也许能从陨铁里发现新东西。"
}
const TONES={"rain":"8ff5bc","spring":"67e6ff","ford":"ffd065","meteor":"ff884f","glass":"d9bcff","flock":"ffd993"}
const COLORS={
	"k":"14283b","n":"234462","b":"4178af","c":"54c8f1","t":"55e8d5","m":"a0ffe8","w":"fffdf0",
	"d":"245743","g":"4dac60","l":"c4f977","o":"914531","r":"e36132","a":"ff982e","y":"ffda6c",
	"s":"92603d","z":"d39556","p":"ffe3a3","i":"b2d6ec","h":"7188a8"
}
const SPRITES={
	"flock":[
		"................",".kkkk...........","..kiwk....kkk...","..kiwwk..kwwyk..",
		"k..kwwwkkiwkwkk.","kiwwwwwwwwkkaaa.",".kkiwwwwwik.....","...kkkkkkk......",
		"......krrk......",".....kpwwyk.....","....kpwpyyzk....","....kpyyrayk....",
		"....kzzzyzzk....",".....kssssk.....","......kkkk......","................"
	],
	"glass":[
		"................",".......kk.......","......kwwk......",".....kwttmk..w..",
		"....kwctccnk....","...kttwwwttnk...","...kyyittbbnk...","....kyiccbnk....",
		".....kicbbk.....","..w...kibk...w..",".......kk.......","....b......c....",
		"..cttc..mytyw...","...kkkyyyyykk...","......kkkk......","................"
	],
	"rain":[
		"................","......kkkk......",".....kwwwwk.....","...kkwwwiiikk...",
		"..kwiiiiiwwiik..",".kwwiiiiiiiiihk.",".kiiiiiiiihhhhk.",".khhhhhhihhhhbk.",
		"..kkkkkkkkkkkk..","....c...w...c...","...ct..ct..ct...","...b...b...b....",
		".....ml...l.....","......lg.gl.....",".......lg.......",".......d........"
	],
	"spring":[
		".......k........","......kwk....w..",".....kwtck..www.","....kwmtcck..w..",
		"...kwmttccbk....","...kwtttccbk....","...kmttccbbk....","....ktccbbk.....",
		".....kkkkk......","..kkk.....kkk...",".kmtttmmmtttck..","kwmbbcccccbbtmk.",
		"kttccmmmmmccctk.",".kbcctttttccbk..","..knbbccbbbnk...","...kkkkkkkkk...."
	],
	"ford":[
		"................","...kwk....kwk...","..kwtk....ktwk..",".kwtck....kctwk.",
		".ktcbk.ww.kbctk.",".kcbk.wyyw.kbck.",".kcbk.kyyk.kbck.",".kcbk.kzzk.kbck.",
		".ktck.kpyk.kctk.",".kwwkkyppykkwwk.",".kbbkzzyyzkkbbk.",".knkpypzypykbnk.",
		".kkpzzpyzppzkk..","..kzzpyppzzzk...","...kkkkkkkkk....","................"
	],
	"meteor":[
		"..............a.","...........a.ya.","........a..yay..","......o..aywya..",
		"......r.aywyar..",".....raayyyao..r","....rryayyaa..r.","...roooyaaar....",
		"..rohhhoaar..o..",".rokhihnoarr....",".aokhhbnkra.....",".aoknbnnkr......",
		"..rokkkko.......","...arro.........",".....a..........","................"
	]
}
var stamps={}
var kind="rain"
var radius=5
var serial=0
var readings={}
var result_label: Label
var action: Button
var after_note:Label
var after_look:Button
var after_aim:Button
var after_book:Button
var landed=false
var effects=[]
var seen={}
var last={}
var refreshed_at=0
var locked_until=0

func reset():
	flock.clear()
	if is_instance_valid(ash):
		ash.hide()
		ash.queue_free()
	ash=null
	returning=false
	landed=false
	serial+=1
	readings={}
	effects.clear()
	seen.clear()
	last={}
	locked_until=0
	kind="rain"
	radius=5

func stamp(key):
	if stamps.has(key):return stamps[key]
	var lines=SPRITES[key]
	var image=Image.create(lines[0].length(),lines.size(),false,Image.FORMAT_RGBA8)
	for y in lines.size():
		for x in lines[y].length():
			var code=lines[y][x]
			if code!=".":image.set_pixel(x,y,Color(COLORS[code]))
	stamps[key]=ImageTexture.create_from_image(image)
	return stamps[key]

func active(g):
	return g.page=="创世" and g.power_tab=="神迹" and not g.past and g.rivers.active()

func select_spell(g,key,r=5):
	if not NAMES.has(key) or g.past:return
	kind=key
	radius=clampi(int(r),1,12)
	g.power_tab="神迹"
	g.follow=false
	g.open_panel("创世")

func target(g,p):
	if not active(g) or int(p)<0 or int(p)>65535:return
	g.point=int(p)
	g.follow=false
	g.refresh_coord()
	request(g)
	g.render()

func pick(g,where):
	if not active(g):return false
	var cell=((where-g.land.position)/(16*g.zoom)).floor()
	if cell.x>=0 and cell.x<256 and cell.y>=0 and cell.y<256:
		target(g,int(cell.x+256*cell.y))
	return true

func request(g,quiet=false):
	serial+=1
	refreshed_at=Time.get_ticks_msec()
	if not quiet:
		var tray=g.body.get_node_or_null("GlassControls")
		if tray:g.body.remove_child(tray);tray.queue_free()
		landed=false
		readings={}
		if is_instance_valid(result_label):
			result_label.text="正在查看落点…"
			result_label.add_theme_color_override("font_color",DIM)
		if is_instance_valid(action):
			action.text=action_name(g)
			action.disabled=true
	var args={"request":serial,"p":g.point,"kind":kind,"radius":radius}
	if kind=="flock":flock.options(args)
	g.send("omenPreview",args)

func action_name(g):
	return ("预演"+NAMES[kind]+"与费用") if g.rivers.competitive() else VERBS[kind]

func stamp_time(t):
	return "第 %d 天 %02d 时"%[1+floori(float(t)/24.0),int(t)%24]

func preview(g,v):
	if int(v.request)<0:
		flock.reply(g,v)
		return
	if int(v.world)!=g.world or int(v.request)!=serial or not active(g):return
	readings=v
	if kind=="flock" and v.has("sources"):
		var sent=flock.n
		flock.read(v.sources)
		if sent!=flock.n:
			request(g)
			return
	var denied=v.has("error")
	if is_instance_valid(result_label):
		var p=int(v.get("p",g.point))
		var marker="落点" if int(g.point)==p else "移至邻格"
		if kind=="spring" and int(g.point)!=p:marker="就近引泉"
		var caption="%s %d, %d    ·    %s"%[marker,p&255,p>>8,stamp_time(v.t)]
		result_label.text=caption+"\n"+(v.error if denied else v.text)
		if v.get("sample") is Dictionary:
			var crop=v.sample
			var position=int(crop.p)
			result_label.text+="\n%s (%d, %d)   长势 %d%% → %d%%"%["麦田" if crop.crop=="wheat" else "豆田",position&255,position>>8,crop.before,crop.after]
		var risk=v.get("risk",{})
		if risk and (risk.structures or risk.lives):
			result_label.text+="\n橙框内的建筑会被摧毁，红标处有生命。" if risk.structures and risk.lives else ("橙框内的建筑将被摧毁。" if risk.structures else "红标处的生命将受到冲击。")
		elif v.get("ends",[]).size()==2:
			result_label.text+="\n白框是两岸。金线所经的水面将露出河床。"
		result_label.add_theme_color_override("font_color",CORAL if denied or (risk and (risk.structures or risk.lives)) else PALE)
	if is_instance_valid(action):action.disabled=denied
	g.queue_redraw()

func invoke(g):
	if not active(g) or Time.get_ticks_msec()<locked_until:return
	if landed:
		request(g)
		g.queue_redraw()
		return
	if readings.is_empty():return
	if readings.has("error"):
		g.toast(readings.error,true)
		return
	locked_until=Time.get_ticks_msec()+550
	if kind=="meteor":g.invoke("meteor",{"p":g.point,"radius":radius,"protect":false})
	elif kind=="flock":g.invoke("omen",flock.options({"p":g.point,"kind":kind,"radius":radius}))
	else:g.invoke("omen",{"p":g.point,"kind":kind,"radius":radius})

func jump(g,p):
	var at=g.pos_of(p)
	g.zoom=maxf(1.75,g.zoom)
	g.focus_pt=at+Vector2(184.0/(16.0*g.zoom),0)
	target(g,p)

func locate(g):
	var hint=suggest(g)
	if hint:jump(g,hint[1])
	else:g.toast("这里的情况变了，请直接点选地图。")

func crosses(land,p,stride,blocked):
	# Suggest one middle square per straight channel, including even widths.
	# The authoritative survey still checks ice, construction and ownership.
	var along=(p&255) if stride==1 else (p>>8)
	var left=0
	for side in [-1,1]:
		for step in range(1,radius+1):
			var axis=along+step*side
			if axis<0 or axis>255:return false
			var q=p+step*side*stride
			var val=land.cell(q)
			if (val&7)>=3:
				if (val&7)==7:return false
				if side==1:return step==left or step==left+1
				left=step
				break
			if val>7 or blocked.has(q):return false
		if left==0:return false
	return false

func suggest(g):
	var choices=[]
	var caption=""
	if kind=="meteor":
		for p in g.state.stores:choices.append(int(p))
		caption="找粮仓"
	elif kind=="flock":
		for a in g.state.people:
			if a[2]=="human":choices.append(int(a[1]))
		caption="找居民"
	elif kind=="ford":
		caption="找窄河"
		var focus=g.focus_pt.floor()
		var blocked={}
		var river=g.state.river
		for q in river.get("roads",[]):blocked[int(q)]=true
		for q in river.get("ferries",[]):blocked[int(q)]=true
		for path in river.get("channels",[]):
			for q in path:blocked[int(q)]=true
		for dy in range(-14,15):
			for dx in range(-14,15):
				var x=int(focus.x+dx)
				var y=int(focus.y+dy)
				if x<1 or x>254 or y<1 or y>254:continue
				var p=x+256*y
				if g.land.cell(p)>=3 or blocked.has(p):continue
				if crosses(g.land,p,1,blocked) or crosses(g.land,p,256,blocked):choices.append(p)
		choices.sort_custom(func(a,b):return g.pos_of(a).distance_squared_to(focus)<g.pos_of(b).distance_squared_to(focus))
	elif kind=="rain" and last.get("kind")=="meteor":
		choices.append(last.p)
		caption="找陨坑"
	else:
		var fields=g.state.farm.fields.duplicate()
		fields.sort_custom(func(a,b):return int(a[3])<int(b[3]))
		for field in fields:
			if field[2]==1 or field[2]==2:choices.append(int(field[0]))
		caption="找农田"
		if not choices.size():
			var present={}
			for a in g.state.people:
				if a[2]=="human":present[int(a[1])]=true
			choices=present.keys()
			caption="找居民"
	if not choices.size():return
	var next=(choices.find(g.point)+1)%choices.size()
	return [caption,choices[next]]

func alternate(g,tab):
	g.power_tab=tab
	g.open_panel("创世")

func stories(g):
	if g.state.has("bulletin") and g.get("book")!=null:
		g.book.read(g,"神迹",0,"",int(last.get("echo",{}).get("id",-1)))
	else:g.open_panel("编年史")

func observe(g):
	# Use only witnessed developments with an explicit matching location and
	# hour. A forecasted harvest or an unrelated death must not fill this line.
	if last.is_empty() or g.past:return
	var frame=g.state.get("fid",g.state.t)
	if last.get("checked")==frame:return
	last.checked=frame
	var note=g.state.get("bulletin")
	if note is Dictionary and note.get("kind")=="神迹" and note.get("from")==last.t and note.get("origin")==last.p:
		last.echo=note
	if active(g):aftermath(g)

func local_change(g):
	# Report a present observation, not an assertion that the miracle caused
	# it. Retain no field copy, witness location or simulated future.
	if last.kind=="meteor":
		for site in g.state.sites:
			if int(site[0])!=last.p:continue
			match int(site[1]):
				1:return "有人带回了一块陨石碎片。它和普通石头有什么不同？"
				2:return "铁针在碎片旁动了。他们还会继续试吗？"
				3:return "方向已校验。谁能找到组装工具的木料？"
				4:return "有人把陨石碎片做成了工具。谁会学会这个手艺？"
				5:return "陨坑旁的试验停了。去演化里看看发生了什么。"
	var fields=last.detail.get("fields",[])
	if not fields or int(g.state.t)-last.t>168:return ""
	var sample=last.detail.get("sample")
	var p=int(sample.p if sample is Dictionary else fields.front())
	for f in g.state.farm.fields:
		if int(f[0])!=p or f.size()<6:continue
		var field="%s (%d, %d)"%["麦田" if f[1]=="wheat" else "豆田",p&255,p>>8]
		if int(f[2])==3:return field+" 已熟，还等人来收 %d 份粮。"%int(f[4])
		if int(f[2])==0:return field+" 现在空着。谁会来播种？"
		if last.kind=="spring":return field+" 此刻水分 %d%%，长势 %d%%。"%[f[3],f[5]]
		return field+" 眼下长势 %d%%。哪天能收割？"%f[5]
	return ""

func aftermath(g):
	if not is_instance_valid(after_note):return
	after_note.visible=not last.is_empty()
	after_look.visible=not last.is_empty()
	after_aim.visible=not last.is_empty()
	after_book.visible=not last.is_empty() or (g.state.has("bulletin") and g.get("book")!=null)
	after_book.text="翻开编年史，看神迹的后续  ›" if last.is_empty() else "神迹后续"
	if last.is_empty():return
	after_note.tooltip_text=stamp_time(last.t)+"\n"+last.text
	after_note.add_theme_color_override("font_color",DIM)
	after_aim.tooltip_text="只调整落点和范围。确认后才会施展。"
	var d=last.detail
	match last.kind:
		"flock":
			var latest=g.state.river.get("flock",{}).get("latest",{})
			after_note.text=flock.brief(latest) if latest and latest.id==d.trip else "这趟雁粮最后到了谁手里？"
			after_aim.text="在此降甘霖"
		"glass":
			after_note.text="雨后，打开演化就能对照新材料上的手法。"
			after_aim.text="在此降甘霖"
		"meteor":
			after_note.text="上次的陨坑里，还有人会来寻找碎片吗？"
			after_aim.text="瞄准陨坑降雨"
		"ford":
			var ends=d.get("ends",[])
			var shore="对" if ends.size()!=2 else ("东" if int(ends[1])-int(ends[0])<256 else "南")
			after_note.text="沙洲接通了两岸。谁会先去另一头觅食？"
			after_aim.text="瞄准"+shore+"岸降雨"
		"spring":
			after_note.text="泉边有 %d 块田，收割后粮会送去哪儿？"%d.fields.size() if d.get("fields") else "泉水涌出了。谁会先来饮水？"
			after_aim.text="瞄准泉边降雨"
		"rain":
			if d.get("fields"):after_note.text="雨淋了 %d 块田。谁会把收成带回粮仓？"%d.fields.size()
			elif d.get("beans"):after_note.text="雨后长出了 %d 丛野果。谁会找到它们？"%d.beans
			elif d.get("pasture"):after_note.text="牧草重新长起来了。牲畜能熬过下一次旱季吗？"
			else:after_note.text="地面留不住雨。这里还需要一处水源吗？"
			after_aim.text="瞄准田边引泉" if d.get("fields") else "瞄准附近引泉"
	if last.has("echo"):
		var note=last.echo
		after_note.text="%d 小时后，此地传来消息  ·  %s"%[int(note.t)-last.t,note.title]
		after_note.add_theme_color_override("font_color",GOLD)
		after_note.tooltip_text=note.body
		after_book.text="读这段后续"
	elif int(g.state.t)>last.t:
		var change=local_change(g)
		if change:after_note.text=change

func aim_next(g):
	if last.is_empty() or not active(g):return
	var point=last.p
	var next="spring" if last.kind=="rain" else "rain"
	var ends=last.detail.get("ends",[])
	var fields=last.detail.get("fields",[])
	if ends:point=int(ends.back())
	elif fields:point=int(fields.front())
	# A suggestion can only move the crosshair. No chained action or cost.
	g.point=point
	g.zoom=maxf(1.75,g.zoom)
	g.focus_pt=g.pos_of(point)+Vector2(184.0/(16.0*g.zoom),0)
	g.refresh_coord()
	select_spell(g,next,clampi(last.radius,2,12))
	g.render()

func acknowledge(g):
	aftermath(g)
	if kind!=last.kind or int(g.point)!=last.p or not is_instance_valid(result_label):return
	# Showing "no river here" in red directly after a successful ford looked
	# like a failed cast. Hold the real receipt until a deliberate new aim.
	serial+=1
	landed=true
	readings={}
	result_label.text="%s已降临   ·   %s\n%s"%[NAMES[kind],stamp_time(last.t),last.text]
	result_label.add_theme_color_override("font_color",MINT)
	action.text="在此重新预览"
	action.disabled=false
	if kind=="glass" and g.crystal.active(g):
		var anchor=action.get_parent().get_index()+1
		var controls=g.row(g.body,4)
		controls.name="GlassControls"
		g.body.move_child(controls,anchor)
		if g.status.get("rainEnd")==null:
			g.dawn.wide(g.rivers.small(controls,"跟看 2 天",func():g.crystal.watch(g,2),102,2))
		g.dawn.wide(g.rivers.small(controls,"查看适应过程  ›",func():g.crystal.open(g),151,0))

func panel(g):
	if not g.rivers.active():
		if g.power_tab=="神迹":g.power_tab="愿望"
		return false
	if g.power_tab!="神迹":
		g.rivers.small(g.body,"‹  回到地图神迹",func():select_spell(g,kind,radius),0,0)
		return false
	var choices=g.row(g.body,4)
	var modern=g.rivers.shared_learning()
	if not modern and kind in ["glass","flock"]:kind="rain"
	for key in NAMES:
		if key in ["glass","flock"] and not modern:continue
		var b=g.button(choices,NAMES[key],func():select_spell(g,key,radius),0,1)
		b.icon=stamp(key)
		b.icon_alignment=HORIZONTAL_ALIGNMENT_CENTER
		b.vertical_icon_alignment=VERTICAL_ALIGNMENT_TOP
		b.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
		b.custom_minimum_size=Vector2(48 if modern else 72,70)
		b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
		b.expand_icon=true
		b.add_theme_constant_override("icon_max_width",32)
		b.add_theme_font_size_override("font_size",16)
		b.add_theme_stylebox_override("normal",g.style("37576a" if kind==key else "1e374c",TONES[key] if kind==key else "365369",9,6))
		b.add_theme_color_override("font_color",Color(TONES[key]) if kind==key else PALE)
		b.tooltip_text=HELP[key]
	g.line(HELP[kind],DIM,16)
	if kind=="flock":flock.controls(g)
	var controls=g.row(g.body,6)
	var down=g.rivers.small(controls,"−",func():select_spell(g,kind,radius-1),36,0)
	down.disabled=radius<=1
	var size_label=g.label(controls,("探岸" if kind=="ford" else "半径")+" %d 格"%radius,16,GOLD)
	size_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	size_label.custom_minimum_size.x=90
	var up=g.rivers.small(controls,"＋",func():select_spell(g,kind,radius+1),36,0)
	up.disabled=radius>=12
	var hint=suggest(g)
	if hint:
		var button=g.rivers.small(controls,hint[0],func():locate(g),80,0)
		button.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	g.line("点地图换落点  ·  暂停后更容易瞄准" if g.rivers.competitive() else "点地图换落点  ·  施展前会留下快照",MINT,15)
	result_label=g.note("")
	result_label.add_theme_font_size_override("font_size",16)
	var commands=g.row(g.body,8)
	action=g.button(commands,action_name(g),func():invoke(g),0,3 if kind=="meteor" else 2)
	action.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	g.button(commands,"取消瞄准",func():g.close_panel(),104)
	if kind=="glass":
		g.line("先施展，再跟看居民的手艺。",PALE,15)
	else:g.futures.link(g)
	if modern:g.wind.link(g)
	var extended=g.row(g.body,6)
	for pair in [["愿望","AI 愿望"],["物种","新物种"],["陨石","天象"],["生效中","生效中"]]:
		var b=g.rivers.small(extended,pair[1],func():alternate(g,pair[0]),72,0)
		b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	after_note=g.line("",DIM,15)
	var after=g.row(g.body,6)
	after_look=g.rivers.small(after,"上次落点",func():jump(g,last.p),84,0)
	after_aim=g.rivers.small(after,"",func():aim_next(g),116,0)
	after_book=g.rivers.small(after,"",func():stories(g),0,1)
	after_book.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	aftermath(g)
	request(g)
	return true

func notice(g,e):
	if not g.rivers.active() or e.type not in ["impact","omen"]:return false
	if g.past:
		returning=true
		effects.clear()
		return true
	var detail=e.get("detail",{})
	var key="meteor" if e.type=="impact" else detail.get("kind","")
	if key not in NAMES or e.get("p")==null:return false
	var tag=str(e.get("seq",0))+"/"+str(e.t)+"/"+key+"/"+str(e.p)
	if seen.has(tag):return true
	seen[tag]=true
	if seen.size()>64:seen.erase(seen.keys().front())
	if returning or reviewing(g):return true
	var result={"kind":key,"p":int(e.p),"radius":int(e.get("radius",2)),"text":e.msg,"t":int(e.t),"detail":detail,"age":0.0}
	# The commit can arrive one packet before the confirmation window closes.
	# Defer that new receipt only. Never play old effects over a forecast.
	if comparing(g):result.awaiting=Time.get_ticks_msec()
	# Springs can move to nearby open ground. Confirm the engine's actual
	# square, without panning the camera or tracking an unrelated sky event.
	if key in ["spring","ford"] and (active(g) or comparing(g)) and readings.get("kind")==key and int(readings.get("p",-1))==result.p:
		g.point=result.p
		g.refresh_coord()
	last=result
	effects.append(result)
	if effects.size()>5:effects.pop_front()
	if active(g):acknowledge(g)
	g.toast(e.msg)
	g.queue_redraw()
	return true

func reviewing(g):
	return g.page in ["策略对照","试运","旧照"]

func comparing(g):
	return g.page=="预演" or g.page==g.futures.PAGE

func terrain(g):
	# The ground is a sibling of the existing decorations. Draw it below
	# buildings, inhabitants, resources, survey marks and road overlays.
	var touched=g.state.has("river") and g.land.scars!=""
	# The simulation has already committed. Reveal the detailed rim on contact,
	# while the ordinary terrain and the damage ledger remain authoritative.
	if touched and not g.past and not effects.is_empty() and not comparing(g):
		var recent=effects.back()
		if recent.kind=="meteor" and recent.age<art.IMPACT and not reviewing(g):return
	if not is_instance_valid(ash):
		if not touched:return
		ash=Ground.new()
		g.land.add_child(ash)
		g.land.move_child(ash,0)
	ash.visible=touched and not g.land.survey_mode and g.land.visible
	if ash.visible:ash.sync(g.land)

func update(g,dt):
	terrain(g)
	returning=g.past
	if g.past or reviewing(g):
		effects.clear()
		return
	observe(g)
	# Re-survey only while this card is actually open. The world keeps moving.
	if active(g) and not landed and Time.get_ticks_msec()-refreshed_at>1350 and int(readings.get("t",-1))!=int(g.state.t):
		request(g,true)
	if effects.is_empty():return
	if comparing(g):
		for i in range(effects.size()-1,-1,-1):
			var f=effects[i]
			if not f.has("awaiting") or Time.get_ticks_msec()-f.awaiting>650:effects.remove_at(i)
		return
	for effect in effects:
		effect.erase("awaiting")
		var prior=effect.age
		effect.age+=dt
		if effect.kind=="meteor" and prior<art.IMPACT and effect.age>=art.IMPACT:g.sound("impact")
	while effects.size() and effects.front().age>art.DURATION:effects.pop_front()
	g.queue_redraw()

func paint(g):
	if not reviewing(g):flock.ground(g)
	if g.past or comparing(g) or reviewing(g):return
	if active(g) and not landed:reticle(g)
	if effects.is_empty():return
	var bounds=g.get_viewport_rect().grow(64)
	for effect in effects:
		var center=g.screen(effect.p)
		var span=clampf((effect.radius+0.5)*16.0*g.zoom,20.0,560.0)
		if not bounds.grow(span).has_point(center):continue
		if effect.kind=="flock":flock.show(g,effect,center)
		else:art.play(g,effect,center,span)

func footprint(g,q,tint,opacity):
	var cell=Vector2.ONE*16.0*g.zoom
	var box=Rect2((g.screen(q)-cell*0.5).round(),cell.round())
	g.draw_rect(box,Color(tint,opacity))
	g.draw_rect(box,Color(tint,minf(0.95,opacity+0.47)),false,1.5)

func pool_outline(g,places,cell):
	# Only the outer shore is outlined. The dashed circle above it is the
	# search radius, which can be much larger than the actual patch of water.
	var wet={}
	for q in places:wet[int(q)]=true
	var half=.5*cell
	for p in wet:
		var pos=g.screen(p)
		g.draw_rect(Rect2((pos-Vector2.ONE*half).round(),Vector2.ONE*(ceilf(cell)+.2)),Color("209cccac"))
		g.draw_rect(Rect2((pos-Vector2(.28,.21)*cell).round(),Vector2(cell*.38,clampf(g.zoom*.9,1,3))),Color("9cffec"))
		for offset in [-1,1,-256,256]:
			var side=Vector2(signi(offset),0) if absi(offset)==1 else Vector2(0,signi(offset))
			var wrap=offset==-1 and (p&255)==0 or offset==1 and (p&255)==255
			if not wrap and wet.has(p+offset):continue
			var a=pos+side*half
			var across=side.orthogonal()*half
			g.draw_line(a-across,a+across,Color("1a607d"),4)
			g.draw_line(a-across,a+across,Color("b1fff2"),2)

func risks(g,cell):
	var risk=readings.get("risk",{})
	for p in risk.get("structures",[]):
		var bounds=Rect2((g.screen(p)-Vector2.ONE*cell*.5).round(),Vector2.ONE*cell)
		g.draw_rect(bounds,Color("632c32"),false,4)
		g.draw_rect(bounds,Color("ffac54"),false,2)
	for p in risk.get("lives",[]):
		var u=clampf(g.zoom,1.25,3.0)
		var tip=(g.screen(p)-Vector2(0,cell*.44)).round()
		for side in [-1,1]:
			var wing=tip+Vector2(3.5*side,-3.5)*u
			g.draw_line(tip,wing,Color("4b2130"),3*u)
			g.draw_line(tip,wing,Color("ff5143"),1.65*u)

func growth(g,crop,cell):
	if cell<12:return
	var w=maxf(23,cell)
	var low=g.screen(crop.p)+Vector2(-w*.5,cell*.48)
	g.draw_rect(Rect2(low-Vector2(2,2),Vector2(w+4,8)),Color("153338"))
	g.draw_rect(Rect2(low,Vector2(w*crop.after*.01,4)),GOLD)
	g.draw_rect(Rect2(low,Vector2(w*crop.before*.01,4)),MINT)

func reticle(g):
	var tint=CORAL if readings.has("error") else Color(TONES[kind])
	var pt=g.screen(g.point)
	var cell=16.0*g.zoom
	var span=(radius+0.5)*cell
	# Tile-aligned impact area. The surface marks are exact cells from the
	# current survey; ford and spring show the actual path or pool outline.
	if kind in ["rain","meteor"]:
		for dy in range(-radius,radius+1):
			var y=(g.point>>8)+dy
			if y<0 or y>255:continue
			var n=floori(sqrt(radius*radius-dy*dy))
			var left=mini(g.point&255,n)
			var right=mini(255-(g.point&255),n)
			var corner=pt+Vector2(-left-0.5,dy-0.5)*cell
			g.draw_rect(Rect2(corner,Vector2((left+right+1)*cell,cell)),Color(tint,0.15))
		g.draw_arc(pt,span,0,TAU,100,Color("152c44a0"),3.5)
		g.draw_arc(pt,span,0,TAU,100,tint,1.7)
	elif kind=="spring":
		for j in 32:g.draw_arc(pt,span,j*TAU/32,(j+0.54)*TAU/32,4,Color(tint,0.78),1.6)
	if kind=="ford" and not readings.has("places"):
		g.draw_line(pt-Vector2(span,0),pt+Vector2(span,0),Color(tint,0.65),2)
		g.draw_line(pt-Vector2(0,span),pt+Vector2(0,span),Color(tint,0.65),2)
	var places=readings.get("places",[])
	var ends=readings.get("ends",[])
	if kind=="flock":flock.aim(g,readings,g.point)
	if kind=="spring":pool_outline(g,places,cell)
	if kind=="meteor":risks(g,cell)
	if kind=="glass":
		for q in places:footprint(g,q,tint,.25)
	if kind=="rain":
		if readings.get("ash"):
			for q in readings.ash:
				var pos=g.screen(q)-Vector2.ONE*cell*.5
				g.draw_rect(Rect2(pos,Vector2.ONE*cell),Color("6eea8b90"))
		else:
			for q in places:footprint(g,q,tint,.28)
	if kind=="ford" and ends.size()==2:
		for p in places:footprint(g,p,tint,.42)
		var src=g.screen(ends[0])
		var dst=g.screen(ends[1])
		g.draw_line(src,dst,Color("715044"),5.6)
		g.draw_line(src,dst,GOLD,2.8)
		for q in ends:footprint(g,q,PALE,.42)
	for q in readings.get("fields",[]):footprint(g,q,GOLD,0.26)
	for q in readings.get("pasture",[]):footprint(g,q,MINT,0.3)
	if readings.get("sample") is Dictionary:growth(g,readings.sample,cell)
	var at=g.screen(int(readings.get("p",g.point)))
	if at!=pt:
		g.draw_line(pt,at,Color("183951"),4)
		g.draw_line(pt,at,tint,2)
	# Leave the real touched square readable between the four corners.
	var side=maxf(6.0,cell*0.6)
	for j in 4:
		var d=Vector2.RIGHT.rotated(j*PI*0.5)
		var n=d.orthogonal()
		var a=(at+d*side+n*side).round()
		for v in [d,n]:
			g.draw_line(a,a-v*side*0.62,Color("193147"),5)
			g.draw_line(a,a-v*side*0.62,tint,2.5)
