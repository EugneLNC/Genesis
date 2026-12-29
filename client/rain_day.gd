extends RefCounted
# An observation challenge. No orders, predetermined rescues or special yields.
# Open on the current live world or on a disposable copy of a real mountain day.
const S=preload("res://path_signs.gd")
const PAGE="雨落谁家"
const PAPER=Color("fff4d7")
const BLUE=Color("8ddaff")
const MINT=Color("8cebbb")
const GOLD=Color("ffda81")
const DIM=Color("b3cad9")
const CORAL=Color("ffab8b")
const REACH=5
var pending=false
var birds=false
var waiting=false
var ticket=0
var data={}
var chosen=0
var send_rain=false
var watching=0
var where=-1
var framed=false
var slice_hour=24
var timebar

func demo(g,flock=false):
	birds=flock
	if not g.dawn.active():return
	if g.past:g.back_live()
	g.dawn.pending={}
	pending=true
	g.send("dawnFlock" if birds else "dawnDay")

func arrive(g):
	data={}
	framed=false
	ticket+=1
	waiting=false
	if not pending:return false
	pending=false
	if g.state.get("title","")!=("鸿雁送粮" if birds else PAGE):return false
	ask(g,birds)
	return true

func ask(g,flock=false):
	if not g.futures.eligible(g):return
	if g.futures.running or g.futures.watching:
		g.toast("先走完正在跟看的这段路。")
		return
	birds=flock
	data={}
	framed=false
	waiting=true
	ticket+=1
	g.page=PAGE
	g.card.show()
	g.clear_body()
	g.busy_label.text="鸿雁送粮" if birds else PAGE
	g.line("去村里看一眼……",MINT,17)
	g.repaint_tabs()
	g.render()
	if not g.status.paused:g.send("pause")
	else:tick(g)

func tick(g):
	if waiting:
		if g.page!=PAGE or g.past:waiting=false
		elif g.status.paused:
			waiting=false
			g.send("needs",{"request":ticket})
	if data and g.page==PAGE and not framed and int(data.fid)!=int(g.state.fid):
		framed=true
		open(g)

func receive(g,m):
	if int(m.world)!=g.world or int(m.request)!=ticket or g.past or g.page!=PAGE:return
	data=m
	chosen=0
	if data.list:focus(g)
	open(g)

func focus(g):
	where=int(data.list[chosen].who.p)
	var xmin=255
	var xmax=0
	var ymin=255
	var ymax=0
	for x in data.list:
		var p=int(x.who.p)
		xmin=mini(xmin,p&255)
		xmax=maxi(xmax,p&255)
		ymin=mini(ymin,p>>8)
		ymax=maxi(ymax,p>>8)
	var z=clampf(minf(42.0/(xmax-xmin+1),22.0/(ymax-ymin+1)),0.6,2.6)
	var center=int((xmin+xmax)*.5)+int((ymin+ymax)*.5)*256
	g.dawn.focus(g,center,z)
	g.point=where
	g.refresh_coord()

func select(g,i):
	chosen=i
	focus(g)
	open(g)

func pick(g,screen):
	if g.page!=PAGE or not data or not data.list or g.past:return false
	for i in data.list.size():
		var pt=g.screen(int(data.list[i].who.p))
		if pt.distance_to(screen)<25 or Rect2(pt-Vector2(76,80),Vector2(152,55)).has_point(screen):
			select(g,i)
			return true
	var cell=((screen-g.land.position)/(16*g.zoom)).floor()
	if cell.x>=0 and cell.x<256 and cell.y>=0 and cell.y<256:
		where=int(cell.x+256*cell.y)
		g.point=where
		g.refresh_coord()
		open(g)
	return true

func observation(row):
	var a=row.who
	var s=a.name+"正在"+a.act+"。"
	if a.bag:s+="身上有 %d 份粮。"%a.bag
	else:s+="没带口粮。"
	if row.id>0:
		s+=row.title+"有 %d 人，"%row.n
		if row.stock==null:s+="没有可用的粮仓。"
		else:s+="仓里还有 %d 份粮。"%row.stock
	return s

func open(g):
	g.page=PAGE
	g.card.show()
	g.clear_body()
	g.busy_label.text="鸿雁送粮" if birds else PAGE
	g.scroll.scroll_vertical=0
	g.repaint_tabs()
	g.render()
	var r=g.rivers
	if not data or framed:
		g.note("村里的情形已经变了。")
		g.button(g.body,"看看此刻的村庄",func():ask(g,birds),0,2)
		return
	if not data.list:
		g.line("这里还没有人家。",PAPER,18)
		g.button(g.body,"回到地图神迹",func():g.omens.select_spell(g,"rain",REACH))
		return
	var x=data.list[chosen]
	if g.front and g.front.stories.current and not g.front.stories.roaming:
		if g.front.stories.showing.people(g.front,self):return
	else:
		if birds:
			g.line("把谁的口粮，送去哪里？",GOLD,19)
			g.line("雁群把粮放在地上，谁先发现谁就能拿。过一天，没被领走的粮留给飞鸟。",PAPER,16)
		else:
			g.line("若只下一场雨，你会选哪里？",GOLD,19)
			g.line("雨会催熟庄稼，也能让野果冒芽。村民自己决定往哪儿走。一天后，看谁熬过了饥渴。",PAPER,16)
		for i in data.list.size():
			var a=data.list[i]
			var title="饱食 %d"%a.who.food if a.who.food<=a.who.water else "水分 %d"%a.who.water
			var b=r.small(g.body,("◆  " if i==chosen else "      ")+a.who.name+"   ·   "+a.title+"     "+title,func():select(g,i),0,2 if chosen==i else 0)
			b.tooltip_text=observation(a)
		g.note(observation(x))
		if birds:
			g.omens.flock.on_day(g)
			return
	var aim="就在"+x.who.name+"身边" if where==x.who.p else "自选落点  %d, %d"%[where&255,where>>8]
	if x.get("field") and where==x.field.p:aim=x.title+"的"+x.field.kind
	g.line(aim+"    ·    半径 5 格",BLUE,16)
	var targets=g.row(g.body,5)
	g.dawn.wide(r.small(targets,"跟着人",func():select(g,chosen),84,1 if where==x.who.p else 0))
	if x.get("field"):
		var plot=x.field
		g.dawn.wide(r.small(targets,"落到"+plot.kind,func():
			where=int(plot.p)
			g.dawn.focus(g,where,maxf(g.zoom,1.6))
			open(g),94,1 if where==plot.p else 0))
	g.dawn.wide(r.small(targets,"自由创世 ›",func():g.omens.select_spell(g,"rain",REACH),93))
	g.button(g.body,"在这里降雨  ·  看一天    ›",func():trial(g,true),0,2)
	var box=g.row(g.body,5)
	g.dawn.wide(r.small(box,"不出手，旁观一天",func():trial(g,false),156))
	if g.dawn.active():g.dawn.wide(r.small(box,"演示目录",func():g.dawn.home(g),100))
	g.line("点地图可换落点。选定后推进实况 24 小时，并在本机试算另一个选择。",DIM,15)

func trial(g,cast):
	if not data or int(g.state.fid)!=int(data.fid) or not g.status.paused:
		g.toast("时间已经往前走了，请再看一下。")
		ask(g,birds)
		return
	send_rain=cast
	g.futures.asked={"kind":"rain","p":where,"radius":REACH,"care":int(data.list[chosen].who.id)}
	if birds:
		if not g.omens.flock.landing.get("source"):return
		g.futures.asked.kind="flock"
		g.omens.flock.options(g.futures.asked)
	g.futures.begin(g,24,true)

func resolve(g):
	if not data or not g.futures.reads.get("care") or g.world!=data.world:return false
	if int(g.state.fid)!=int(data.fid) or not g.status.paused:
		framed=true
		open(g)
		return true
	watching=chosen
	g.futures.choose(g,send_rain)
	return true

func verdict(name,a,b):
	if not a.alive:return name+"没能熬过这一天。" if b.alive else "两条路上，"+name+"都没能熬过这一天。"
	if not b.alive:return name+"活了下来。另一次推演里，这条生命没能延续。"
	if a.low==0 and b.low==0:return "两边的"+name+"都没跌到饥渴线下。"
	if a.low==b.low:return "不管选哪边，"+name+"都有 %d 小时饥渴。"%a.low
	return name+("少挨了 " if a.low<b.low else "多挨了 ")+"%d 小时的饥渴。"%absi(int(a.low-b.low))

func eats(entry):
	return not entry.what.begins_with("采下") and not entry.what.begins_with("收起")

func meal_words(entry):
	match entry.get("what"):
		"分粮":return "吃了"+entry.by+"分来的口粮"
		"送饭":return "吃了"+entry.by+"送来的饭"
		"仓粮":return "从粮仓取到粮"
		"鲜鱼":return "吃了刚捕到的鱼"
		"收起鲜鱼":return "捕到一条鱼，带在身上"
		"收起雁粮":return "把雁群送来的粮装进了行囊"
		"雁粮":return "吃了雁群送来的粮"
		"代领":return "吃了"+entry.by+"帮忙领来的粮"
		"随身粮":return "吃了随身粮"
		"采下野果","采下雨后新生的野果":return entry.what+"，带在身上"
		_:return "吃了"+entry.what

func first_meal(row):
	for entry in row.get("meals",[]):
		if eats(entry):return entry
	return {}

func lesson(row):
	var bite=first_meal(row)
	if bite:return "第 %d 小时，"%bite.hour+meal_words(bite)+"。"
	if row.get("meal"):return "第 %d 小时，饱食第一次回升。"%row.meal
	return "没看到饱食回升。" if row.alive else "没能熬过这一天。"

func mark_hour(g,t):
	g.omens.flock.pin={}
	slice_hour=clampi(t,1,24)
	if is_instance_valid(timebar):timebar.queue_redraw()
	g.queue_redraw()

func hour_bar(g,rows):
	var h=g.put(g.body,Control.new())
	timebar=h
	h.custom_minimum_size.y=77
	h.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	h.tooltip_text="点一个小时，回看两条路。"
	h.gui_input.connect(func(e):
		if (e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT and e.pressed) or (e is InputEventMouseMotion and e.button_mask&MOUSE_BUTTON_MASK_LEFT):
			if e.position.x>=58:
				mark_hour(g,1+floori((e.position.x-59)*24.0/(h.size.x-62)))
				h.accept_event()
	)
	h.draw.connect(func():
		var size=(h.size.x-62)/24.0
		for k in 2:
			var y=3+28*k
			h.draw_string(g.ui_font,Vector2(0,y+16),"实况" if k==0 else "试算",HORIZONTAL_ALIGNMENT_CENTER,52,15,GOLD if not k else BLUE)
			for i in 24:
				var at=Vector2(59+i*size,y)
				var reading=rows[k].readings[i+1]
				var ink=Color("4a5665")
				if reading:ink=CORAL if minf(reading[0],reading[1])<30 else Color("52b592")
				h.draw_rect(Rect2(at.round(),Vector2(maxf(2,floorf(size-1)),19)),ink)
			for entry in rows[k].get("meals",[]):
				if not eats(entry) or entry.hour<1:continue
				var spot=Vector2(59+(entry.hour-.5)*size,y+9.5).round()
				h.draw_circle(spot,5.0,Color("102431"))
				h.draw_circle(spot,3.0,Color("fff2a2"))
		var sel=Rect2(Vector2(57+(slice_hour-1)*size,1).round(),Vector2(roundf(size+3),51))
		h.draw_rect(sel,PAPER,false,2)
		for i in [0,5,11,17,23]:
			h.draw_string(g.ui_font,Vector2(59+(i+.5)*size-12,72).round(),str(i+1),HORIZONTAL_ALIGNMENT_CENTER,24,13,DIM)
	)
	var bar=g.row(g.body,5)
	var b=g.rivers
	g.dawn.wide(b.small(bar,"‹ 一小时",func():mark_hour(g,slice_hour-1),76))
	for k in 2:
		var m=first_meal(rows[k])
		if m:
			var t=int(m.hour)
			g.dawn.wide(b.small(bar,("实况" if k==0 else "试算")+"首餐",func():mark_hour(g,t),75,1))
	g.dawn.wide(b.small(bar,"一小时 ›",func():mark_hour(g,slice_hour+1),76))
	g.dawn.wide(b.small(bar,"全天",func():mark_hour(g,24),46))

func ending(g):
	g.omens.flock.pin={}
	slice_hour=24
	var story=g.futures.reads.care
	var day=story.day
	var result=g.futures.last
	var other=story.without if result.cast else story.with
	var grain=result.has("air")
	g.futures.page(g,("鸿雁归来" if grain else "雨停以后") if result.cast else "没有出手的一天")
	watching=clampi(watching,0,day.list.size()-1)
	var row=day.list[watching]
	var seen=result.lives[watching]
	var future=other[watching]
	var b=g.rivers
	var next=g.row(g.body,6)
	for i in day.list.size():
		var h=day.list[i]
		g.dawn.wide(b.small(next,h.who.name,func():watching=i;ending(g),75,2 if i==watching else 0))
	if grain and seen.alive and future.alive:
		g.line("%s挨饿    %d 小时 对 %d 小时"%[row.who.name,seen.hungry,future.hungry],GOLD,19)
	else:g.line(verdict(row.who.name,seen,future),GOLD,19)
	var verb="送了粮" if grain else "降了雨"
	g.line(("实况"+verb+"，试算没出手。" if result.cast else "实况没出手，试算"+verb+"。")+"两边从同一刻出发。",PAPER,16)
	if grain:
		var f=result.air.trip if result.cast else g.futures.reads.air.with.trip
		if f:
			var names=[]
			for item in f.claimed:
				if item.name not in names:names.append(item.name)
			var s="收到了粮" if names.size() else "无人领粮"
			g.line(("实际送出" if result.cast else "如果送出")+" %d 份，"%f.n+"、".join(names.slice(0,4))+("等人" if names.size()>4 else "")+s+"。",MINT,16)
	g.line("实况   "+lesson(seen),GOLD,16)
	g.line("试算   "+lesson(future),BLUE,16)
	hour_bar(g,[seen,future])
	g.line("点格子回看这一小时。橙色表示饱食或水分低于 30，黄点标出吃到东西的时刻。灰色表示生命结束。",DIM,15)
	if seen.stock!=null and row.stock!=null:
		var stock=int(seen.stock-row.stock)
		var text="多了 %d 份粮。"%stock if stock>0 else "少了 %d 份粮。"%(-stock) if stock<0 else "仍有 %d 份粮。"%seen.stock
		g.line(row.title+"的粮仓"+text,DIM,15)
	for j in day.list.size():
		if j!=watching:g.line(verdict(day.list[j].who.name,result.lives[j],other[j]),DIM,15)
	if grain:
		if g.dawn.active() and g.state.get("title")=="鸿雁送粮":
			g.button(g.body,"回到那天清晨，再选一次   ›",func():demo(g,true),0,2)
		g.omens.flock.receipt(g,g.futures.reads,result)
	if not grain and g.dawn.active() and g.state.get("title")==PAGE:
		g.button(g.body,"同一个清晨，再选一次   ›",func():demo(g),0,2)
	var links=g.row(g.body,6)
	g.dawn.wide(b.small(links,"看新的处境",func():ask(g,grain),100,1))
	g.dawn.wide(b.small(links,"翻编年史",func():g.book.read(g),92))
	if g.dawn.active():g.dawn.wide(b.small(links,"演示目录",func():g.dawn.home(g),92))
	g.line("在当前地图上回看路径。金线记下实况，蓝色虚线表示试算。后续干预也会影响实况。",DIM,15)
	focus_pair(g,[seen,future])

func focus_pair(g,pair):
	var xs=[]
	var ys=[]
	for r in pair:
		for point in r.readings:
			if point:
				xs.append(int(point[3])&255)
				ys.append(int(point[3])>>8)
	if xs.is_empty():return
	var center=int((xs.min()+xs.max())*.5)+int((ys.min()+ys.max())*.5)*256
	var z=clampf(minf(38.0/(xs.max()-xs.min()+1),19.0/(ys.max()-ys.min()+1)),.55,2.48)
	g.dawn.focus(g,center,z,22)

func trace(r):
	var path=[]
	var pos=null
	for i in mini(slice_hour+1,r.readings.size()):
		pos=r.readings[i]
		if pos and (not path or path[-1]!=pos[3]):path.append(pos[3])
	return {"path":path,"p":path[-1] if path else 0,"alive":pos!=null,"food":pos[0] if pos else 0}

func now(g,r):
	var row=r.readings[slice_hour]
	if not row:return "生命已结束"
	var did=[]
	for meal in r.get("meals",[]):
		if int(meal.hour)==slice_hour:did.append(meal_words(meal))
	var verb="、".join(did) if did else row[4]
	return "%s    ·    饱食 %d    水分 %d"%[verb,row[0],row[1]]

func ribbon(g,care,result):
	var rows=[result.lives[watching],care.without[watching] if result.cast else care.with[watching]]
	var view=g.get_viewport_rect().size
	var pos=Vector2(floorf((view.x-390-680)/2),view.y-246)
	var name=care.day.list[watching].who.name
	S.slab(g,Rect2(pos,Vector2(680,108)),DIM)
	S.caption(g,pos+Vector2(0,28),680,name+"的两条路    ·    第 %d 小时    ·    "%slice_hour+g.book.stamp(care.day.t+slice_hour),18,PAPER)
	for i in 2:
		var power=("送粮" if result.has("air") else "落雨") if result.cast==(i==0) else "旁观"
		var s=("实况" if not i else "试算")+" · "+power+"     "+now(g,rows[i])
		S.caption(g,pos+Vector2(0,59+i*30),680,s,17 if s.length()<38 else 14,GOLD if not i else BLUE)

func draw(g):
	if g.past:return
	if g.page==g.futures.PAGE and g.futures.last.get("lives") and g.futures.reads.get("care"):
		var care=g.futures.reads.care
		var result=g.futures.last
		if watching>=result.lives.size():return
		var live=trace(result.lives[watching])
		var other=trace(care.without[watching] if result.cast else care.with[watching])
		g.futures.route(g,other,BLUE,Vector2(0,-6),true)
		g.futures.route(g,live,GOLD,Vector2(0,6),false)
		g.futures.label_route(g,live,"实况",GOLD,true)
		g.futures.label_route(g,other,"试算",BLUE,false)
		ribbon(g,care,result)
		return
	if g.page==PAGE and data and not framed and data.list:
		var center=g.screen(where)
		var r=REACH*g.zoom*16
		g.draw_circle(center,r,Color("83cdff25"))
		g.draw_arc(center,r,0,TAU,72,Color("16314c"),5)
		g.draw_arc(center,r,0,TAU,72,BLUE,2)
		if birds:g.omens.flock.aim(g,g.omens.flock.landing,where)
		for i in data.list.size():
			var h=data.list[i].who
			var word="饱食 %d"%h.food if h.food<=h.water else "水分 %d"%h.water
			S.mark(g,h.p,h.name+"  "+word,GOLD if i==chosen else MINT,0,22)
		return
	if not g.futures.watching or not g.futures.reads.get("care") or g.page!="":return
	var day=g.futures.reads.care.day
	var delta=clampi(int(g.state.t-day.t),0,24)
	if not g.front or not g.front.stories.current or g.front.stories.roaming:
		var start=Vector2(floorf(g.get_viewport_rect().size.x/2)-230,161)
		S.slab(g,Rect2(start,Vector2(460,40)),BLUE)
		S.caption(g,start+Vector2(0,27),460,("鸿雁送粮" if g.futures.reads.has("air") else "雨后的村庄") + "     ·     已过 %d / 24 小时"%delta if g.futures.watching.cast else "没有出手     ·     已过 %d / 24 小时"%delta,18,PAPER)
	for x in day.list:
		var a=g.origin.get(int(x.who.id))
		if a and int(a[0][6])==int(x.who.life):S.mark(g,int(a[0][1]),x.who.name,MINT,0,21)
