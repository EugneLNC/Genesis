extends RefCounted
# One dated reading per visit. Clicking a marker points at the receipt's
# location. It cannot silently seek through the player's own world.
const GOLD=Color("ffda81")
const MINT=Color("8ee5c7")
const PALE=Color("fff5dd")
const DIM=Color("b1cada")
const RED=Color("ffac8d")
const SKY=Color("93d9ff")
const INK=Color("102738")
var page=""
var locator={}
var selected=0
var details=false
var chart
var here
var before={}

func reset():
	page=""
	locator={}
	details=false
	before={}

func extra(g):
	return g.page=="河谷纪事" and page!="" and g.book.story.get("review")!=null

func index(g):
	var d=g.book.story.get("review")
	if not d:return
	g.line(d.title,GOLD,19)
	g.line(d.body,PALE,17).add_theme_constant_override("line_spacing",3)
	var row=g.row(g.body,5)
	if d.now.stores or d.past.days.size()>1:
		wide(g,row,"粮食从哪来？",func():open(g,"粮仓"),0)
	wide(g,row,"谁还饿着？" if d.hungry else "各村有多少粮？",func():open(g,"各村"),0)

func wide(g,row,words,cb,tone=1):
	var b=g.rivers.small(row,words,cb,0,tone)
	b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	b.clip_text=true
	return b

func open(g,which):
	var d=g.book.story.review
	if page=="":
		before={"zoom":g.zoom,"pt":g.focus_pt,"point":g.point}
	page=which
	details=false
	selected=d.past.days.size()-1
	locator={}
	show(g)
	if page=="各村":overview(g,d)
	elif d.account.receipts:
		var row=d.account.receipts[0]
		for r in d.account.receipts:
			if r.delta>0:
				row=r
				break
		visit(g,row.p,row.town+"粮仓")
	g.queue_redraw()

func back(g):
	if before:
		g.zoom=before.zoom
		g.focus_pt=before.pt
		g.point=before.point
		g.refresh_coord()
		g.render()
	reset()
	g.book.fill(g)
	g.queue_redraw()

func show(g):
	g.clear_body()
	g.scroll.scroll_vertical=0
	g.busy_label.text="编年史   ·   "+page
	var d=g.book.story.review
	var row=g.row(g.body,2)
	g.rivers.small(row,"‹  目录",func():back(g),69,0)
	g.label(row,g.book.stamp(g.book.story.t),16,MINT).size_flags_horizontal=Control.SIZE_EXPAND_FILL
	if not g.past:g.book.reload=g.rivers.small(row,"刷新",func():g.book.read(g),0,0)
	else:g.rivers.small(row,"实况",g.back_live,0,0)
	if page=="粮仓":
		audit(g,d)
		g.button(g.body,"看看各村的粮仓   ›",func():open(g,"各村"))
	else:
		villages(g,d)
		g.button(g.body,"查粮仓进出   ›",func():open(g,"粮仓"))

func audit(g,d):
	var a=d.account
	var past=d.past
	if past.days.size()>1:
		g.line("仓里的粮，一天天怎么变？",GOLD,18)
		chart=g.put(g.body,Control.new())
		chart.custom_minimum_size.y=59
		chart.mouse_filter=Control.MOUSE_FILTER_STOP
		chart.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
		chart.draw.connect(func():bars(g,past))
		chart.gui_input.connect(func(e):
			if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:
				selected=clampi(floori(e.position.x*past.days.size()/chart.size.x),0,past.days.size()-1)
				change(past))
		var r=g.row(g.body,4)
		g.rivers.small(r,"‹",func():selected=maxi(0,selected-1);change(past),33,0)
		here=g.label(r,"",15,PALE)
		here.size_flags_horizontal=Control.SIZE_EXPAND_FILL
		here.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		g.rivers.small(r,"›",func():selected=mini(past.days.size()-1,selected+1);change(past),33,0)
		change(past)
		var cue="点柱子看当天，橙线表示有人饿着。"
		if past.gap:cue="中间有缺页。点一根柱看那次盘点。"
		g.line(cue,DIM,15)
	if not d.now.stores:
		g.line("眼下没有粮仓。",PALE,17)
		return
	var words=""
	if a.prior:words="这段历史接手了旧仓。这里只列分开以后有日期的几笔收支。"
	else:
		var total="这 %d 座仓起初共有 %d 份粮。此后存进 %d 份，取走 %d 份，"%[d.now.stores,a.initial,a.plus,a.minus]
		if a.mismatch:total+="另有 %s 份来历不明，"%signed(a.mismatch)
		words=total+"现在还有 %d 份。"%d.now.food
		if a.income:words+=("按收成入仓的有 %d 份。"%a.income[0].n if a.income[0].k=="收成入仓" else "入仓最多的一项是「%s」，共 %d 份。"%[a.income[0].label,a.income[0].n])
		if a.expense:words+=("村民陆续领走了 %d 份。"%(-a.expense[0].n) if a.expense[0].k=="居民取用" else "用在「%s」上的粮最多，共 %d 份。"%[a.expense[0].label,-a.expense[0].n])
	g.note(words)
	if not a.prior:
		g.line("只算还在的仓。村与村之间转手，也会各记一笔。",DIM,15)
		if a.income or a.expense:
			g.rivers.small(g.body,"收起明细" if details else "按用途核对收支   ›",func():
				details=not details
				show(g))
			if details:
				for m in a.income+a.expense:
					var r=g.row(g.body,4)
					g.label(r,m.label,16,PALE).size_flags_horizontal=Control.SIZE_EXPAND_FILL
					g.label(r,signed(m.n)+" 份",16,MINT if m.n>0 else RED)
	if a.receipts:
		g.line("是谁经手的？点一下看粮仓",SKY,16)
		for item in a.receipts:
			var when=g.book.stamp(item.t)
			var b=g.button(g.body,"%s    %s   %s  %s"%[item.town,item.actor,item.kind,signed(item.delta)],func():visit(g,item.p,item.town+"粮仓"),0,0)
			b.add_theme_font_size_override("font_size",16)
			b.clip_text=true
			b.alignment=HORIZONTAL_ALIGNMENT_LEFT
			b.tooltip_text=when+"   "+b.text+"   仓里余 %d 份"%item.left

func signed(n):
	return ("+" if n>0 else "")+str(int(n))

func change(past):
	var x=past.days[selected]
	here.text="第 %d 天   %d 人   ·   %d 份粮"%[1+floori(x.t/24.0),x.n,x.food]
	if x.has("h"):here.text+="   %d 人饿"%x.h
	chart.queue_redraw()

func bars(_g,past):
	var days=past.days
	var w=chart.size.x/days.size()
	var h=chart.size.y
	var highest=1.0
	for x in days:highest=maxf(highest,x.food)
	chart.draw_rect(Rect2(Vector2.ZERO,chart.size),INK)
	for i in days.size():
		var x=days[i]
		var tall=roundf((h-10)*x.food/highest)
		var box=Rect2(roundf(i*w)+1,h-3-maxf(tall,1),maxf(roundf(w)-3,1),maxf(tall,1))
		var tone=GOLD if i==selected else MINT
		chart.draw_rect(box,tone)
		if x.get("h",0)>0:chart.draw_rect(Rect2(box.position.x,box.position.y-5,box.size.x,3),RED)

func villages(g,d):
	var now=d.now
	if d.hungry:
		g.line("%d 人饿着，仓里共 %d 份粮"%[d.hungry,now.food],GOLD,19)
		g.line("饱腹低于 36 就算饿。粮在仓里，还得想办法吃到嘴里。",DIM,15)
		for a in d.low:
			var home=(a.home+"的") if a.home else ""
			var bag="没带粮" if not a.bag else "带了 %d 份粮"%a.bag
			var b=g.button(g.body,"找%s%s    ·    饱腹 %d    %s"%[home,a.name,a.food,bag],func():visit(g,a.p,a.name+"当时在这里"),0,0)
			b.clip_text=true
			b.add_theme_font_size_override("font_size",16)
		if g.futures.eligible(g):
			var miracles=g.row(g.body,4)
			g.rivers.small(miracles,"看看现在谁需要雨",func():g.day_rain.ask(g),155,0)
			g.rivers.small(miracles,"让鸿雁送粮  ›",func():g.day_rain.ask(g,true),139,2)
	else:
		g.line("盘点时，没人在挨饿",MINT,19)
		g.line("河谷里有 %d 人，饱腹都不低于 36。"%now.n,PALE,16)
	if d.rows:
		g.line("各村的存粮",GOLD,18)
		g.line("按平均每人存粮从少到多排。点村名看位置。",DIM,15)
		for i in d.rows.size():
			if i==6 and d.count>12:g.line("中间另有 %d 个村落。"%(int(d.count)-12),DIM,15)
			var item=d.rows[i]
			var r=g.row(g.body,4)
			var what="%s   %d 人  ·  %d 仓   %d 份"%[item.name,item.n,item.stores,item.food]
			var b=wide(g,r,what,func():visit(g,item.p,item.name+"  ·  "+places(item)),0)
			b.disabled=item.p==null
			if g.settlements.towns.has(int(item.id)) and item.p!=null:
				g.rivers.small(r,"村里  ›",func():g.settlements.open_town(g,int(item.id),int(item.p)),73,1)
			if item.bins.size()>1:
				var cells=g.row(g.body,5)
				for bin in item.bins:
					wide(g,cells,"%d 份"%bin.stock,func():visit(g,bin.p,"%s一仓  ·  %d 份"%[item.name,bin.stock]))
		if d.rows.size()>1:g.rivers.small(g.body,"再看各村位置",func():overview(g,d),0,0)
	if d.alone:g.line("另有 %d 人未加入村落。"%d.alone,DIM,15)
	if d.account.captured:g.line("总数里有 %d 份在被占领的仓中。"%d.account.captured,DIM,15)
	if d.account.other:g.line("总数里还有 %d 份在这些村落以外。"%d.account.other,DIM,15)
	if d.rows:g.line("村名旁显示全村存粮，旗子指向其中存粮最多的一座仓。无仓时标村址。",DIM,15)

func places(item):
	return "%d 人   %d 份"%[item.n,item.food]

func visit(g,p,words):
	locator={"p":int(p),"text":words}
	g.dawn.focus(g,int(p),2.6)
	g.queue_redraw()

func overview(g,d):
	locator={}
	var rect=Rect2()
	var first=true
	for item in d.rows:
		if item.p==null:continue
		var pos=g.pos_of(int(item.p))
		if first:rect=Rect2(pos,Vector2.ZERO);first=false
		else:rect=rect.expand(pos)
	if first:return
	var room=g.get_viewport_rect().size-Vector2(660,388)
	var zx=room.x/(16*maxf(1,rect.size.x))
	var zy=room.y/(16*maxf(1,rect.size.y))
	g.follow=false
	g.zoom=clampf(minf(zx,zy),0.38,1.8)
	g.focus_pt=rect.get_center()+Vector2(166,4)/(16.0*g.zoom)
	g.refresh_coord()
	g.render()
	g.queue_redraw()

func draw(g):
	if not extra(g):return
	var s=g.settlements
	var view=g.get_viewport_rect().grow(-6)
	var taken=s.avoid(g,view)
	if locator:
		mark(g,locator.p,locator.text,GOLD,view,taken)
	elif page=="各村":
		for item in g.book.story.review.rows:
			if item.p==null:continue
			mark(g,int(item.p),item.name+"   "+places(item),RED if item.food<item.n else MINT,view,taken)

func mark(g,p,words,col,view,taken):
	var s=g.settlements
	var at=g.screen(p)
	if not view.has_point(at):return
	var w=g.ui_font.get_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+22
	var box=s.locate(at,Vector2(w,34),maxf(31,g.zoom*20),view,taken)
	g.draw_arc(at,clampf(11*g.zoom,8,33),0,TAU,32,INK,5)
	g.draw_arc(at,clampf(11*g.zoom,8,33),0,TAU,32,col,2.5)
	if not box.has_area():return
	s.flag(g,at,box,box.size.y,col)
	s.panel(g,box,col)
	s.panel(g,box.grow(-2),INK)
	s.tag(g,box,words,17,col)
	taken.append(box.grow(3))
