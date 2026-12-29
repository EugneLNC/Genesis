extends RefCounted
# Both routes are ordinary simulation histories. Only a later choice to follow
# one of them can change the real game. All numbers are observations.
const GOLD=Color("ffda81")
const MINT=Color("98efc2")
const CYAN=Color("96d8ff")
const INK=Color("fff5dd")
const DIM=Color("b7ced4")
const ROSE=Color("ffac92")
const BLUE=Color("193046")
const PAGE="两种未来"
var ticket=0
var running=false
var waiting=false
var watching={}
var held={}
var choosing=false
var last={}
var reads={}
var delay=4
var selected=0
var anchor=0
var reason=""
var asked={}

func reset():
	ticket+=1
	held={}
	watching={}
	choosing=false
	running=false
	waiting=false
	reads={}
	last={}
	asked={}
	reason=""

func eligible(g):
	return g.rivers.shared_learning() and not g.rivers.competitive() and not g.past

func link(g):
	if not eligible(g):return
	if watching:
		g.button(g.body,"停止跟看，留在这一刻",func():g.send("stopOmenWatch"))
		return
	var box=g.row(g.body,5)
	var b=g.rivers.small(box,"看看两种未来" if g.status.paused else "暂停，看两种未来",func():begin(g,4),145,1)
	b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	if last:g.rivers.small(box,"上次实况  ›",func():done(g),99)
	elif reads and anchor==int(g.state.fid):
		g.rivers.small(box,"看预演  ›",func():display(g),96)
	g.rivers.small(box,"哪里缺粮？",func():g.day_rain.ask(g,g.omens.kind=="flock"),99,1)

func page(g,caption):
	g.page=PAGE
	g.clear_body()
	g.busy_label.text=caption
	g.card.show()
	g.scroll.scroll_vertical=0
	g.repaint_tabs()
	g.render()

func begin(g,hours,again=false):
	if not eligible(g) or running or watching or choosing:return
	if not again:
		asked={"p":int(g.point),"kind":g.omens.kind,"radius":int(g.omens.radius)}
		if asked.kind=="flock":g.omens.flock.options(asked)
	ticket+=1
	reads={}
	last={}
	reason=""
	delay=hours
	selected=0
	if g.status.paused:launch(g)
	else:
		waiting=true
		g.send("pause")

func launch(g):
	waiting=false
	if g.past or not eligible(g):return
	anchor=int(g.state.fid)
	running=true
	var p=asked.duplicate()
	p.merge({"request":ticket,"fid":anchor,"hours":delay},true)
	g.send("omenFuture",p)
	display(g)

func update(g):
	if held and (not g.front or not g.front.visible):
		var packet=held
		held={}
		receive(g,packet)
	if waiting and g.status.get("paused"):
		if g.omens.active(g):launch(g)
		else:waiting=false
	# Committing the miracle advances the frame *before* the watch packet.
	# Only unsolicited changes can invalidate a plan waiting for a choice.
	if g.page==PAGE and not choosing and not watching and not last and reads and anchor!=int(g.state.fid) and reason=="":
		reason="世界已经变化。暂停后可以从新时刻再看。"
		display(g)

func receive(g,m):
	if int(m.world)!=g.world or int(m.request)!=ticket:return
	if m.get("running"):return
	# A preview can finish while F1 or F8 covers the map. Keep the answer,
	# but never auto-apply an intervention behind a menu.
	if g.front and g.front.visible and g.page==PAGE and not g.past:
		held=m
		return
	running=false
	if m.has("result"):reads=m.result
	else:reason=m.get("error","已停止推演。")
	if g.page==PAGE and not g.past:
		if reads and asked.get("kind")=="wind" and g.wind.resolve(g):return
		if reads and asked.get("care") and g.day_rain.resolve(g):return
		display(g)
	elif reads:g.toast("沙盒推演结束，打开创世可回看。")

func stop(g):
	if held:
		held={}
		running=false
		ticket+=1
	if running:g.send("stopStudy",{"request":ticket,"target":"omenFuture"})

func return_to_cast(g):
	stop(g)
	if asked.get("kind")=="wind":g.wind.open(g,asked.edition);return
	if asked.get("care") and g.day_rain.data:
		g.day_rain.open(g)
		return
	if asked:
		g.point=int(asked.p)
		g.omens.select_spell(g,asked.kind,asked.radius)
	else:g.open_panel("创世")

func subject():
	if reads and selected<reads.cases.size():return reads.cases[selected]
	return {}

func next(g):
	if not reads:return
	selected=(selected+1)%reads.cases.size()
	locate(g)
	display(g)

func locate(g):
	var person=subject()
	if not person:return
	var mid=(g.pos_of(person.with.p)+g.pos_of(person.without.p)+g.pos_of(person.p))/3.0
	g.follow=false
	g.focus_pt=mid+Vector2(177.0/(16.0*g.zoom),0)
	g.render()

func words(p,compare_to={}):
	if not p.alive:return "这段时间里没能活下来"
	var text="饱食 %d    水分 %d"%[p.food,p.water]
	if p.hp<90:text+="    体力 %d"%p.hp
	elif p.bag>0:text+="    口粮 %d"%p.bag
	if compare_to and not compare_to.alive:return "活了下来    "+text
	return text

func line(g,name,p,different,ink):
	var label=g.line(name+"    "+words(p,different),ink,16)
	label.add_theme_stylebox_override("normal",g.style("1b3449","39596a",8,10))

func compare(g,a,b,cast=true):
	var lines=[]
	for row in [["people","人口","人"],["hungry","挨饿的人","人"],["thirsty","缺水的人","人"],["stock","存粮","份"],["homes","民居","间"],["crops","待收粮","份"]]:
		var k=row[0]
		if a[k]==b[k]:continue
		lines.append("%s从%d%s变成%d%s"%[row[1],a[k],row[2],b[k],row[2]])
	if lines:g.line(("若出手，" if cast and not last else "和旁观相比，" if cast else "和施展神迹相比，")+"，".join(lines)+"。",INK,16)
	else:g.line("两边的人口、饥渴人数、存粮和民居数量相同。",DIM,15)

func why(person):
	var a=person.without
	var b=person.with
	if a.alive!=b.alive:return person.name+("活了下来。" if b.alive else "没能活下来。")
	if absf(b.food-a.food)>=8:
		return person.name+("的饱食多了 " if b.food>a.food else "的饱食少了 ")+"%d 点。"%absi(int(b.food-a.food))
	if absf(b.water-a.water)>=8:
		return person.name+("的水分多了 " if b.water>a.water else "的水分少了 ")+"%d 点。"%absi(int(b.water-a.water))
	if a.p!=b.p:return person.name+"走到了不同的地方。"
	if person.change==0:return person.name+"同一时刻的位置和身体情况都一样。"
	return person.name+"的处境有了变化。"

func display(g):
	page(g,PAGE)
	var r=g.rivers
	if asked.get("kind")=="wind":
		if running:
			g.line("风往哪边吹？",MINT,19)
			g.note("同一时刻，一边寄出手稿，另一边不送。正在本机推演这一天……")
			g.button(g.body,"停止并返回",func():g.wind.auto=-1;stop(g);g.wind.setup(g))
		elif reason:
			g.line(reason,ROSE)
			g.button(g.body,"重看落点",func():return_to_cast(g))
		elif reads:g.wind.begin_result(g)
		return
	if running and asked.get("care"):
		g.line("正在记下此刻的情形……",MINT,19)
		g.line("接下来的一天，会有人吃饱，也可能有人空手回来。",DIM,16)
		g.button(g.body,"取消并返回",func():stop(g);g.day_rain.open(g))
		return
	if running:
		g.line("从这一刻起，各走 %d 小时…"%delay,GOLD,19)
		g.line("一边照常生活，一边施展"+g.omens.NAMES[asked.kind]+"。两个村庄都由居民自己做决定。",DIM)
		g.button(g.body,"停下并返回",func():return_to_cast(g))
		return
	if reason:
		g.line(reason,ROSE)
		g.button(g.body,"回到落点",func():return_to_cast(g))
		return
	if not reads:return
	var nav=g.row(g.body,4)
	for n in [4,12,24]:
		r.small(nav,"%d 小时后"%n,func():begin(g,n,true),99,2 if n==delay else 0)
	var who=subject()
	var power=g.omens.NAMES[reads.kind]
	if who:
		g.line(why(who),GOLD,20)
		line(g,"不出手",who.without,who.with,CYAN)
		line(g,power+"后",who.with,who.without,MINT)
		g.line("虚线是旁观的路线，实线是施展"+power+"后的路线。",DIM,15)
		var jump=g.row(g.body,5)
		r.small(jump,"看"+who.name+"走过的路",func():locate(g),166)
		if reads.cases.size()>1:r.small(jump,"换一个人  ›",func():next(g),116)
	else:g.line("落点附近没有居民。",INK)
	if reads.get("air"):g.omens.flock.receipt(g,reads,{},true)
	compare(g,reads.without,reads.with)
	var btn=g.button(g.body,g.omens.VERBS[reads.kind]+"，跟看 %d 小时"%delay,func():choose(g,true),0,3 if reads.kind=="meteor" else 2)
	btn.tooltip_text=reads.stamp
	var opts=g.row(g.body,6)
	r.small(opts,"不施展，跟看",func():choose(g,false),156)
	r.small(opts,"‹  改落点",func():return_to_cast(g),111,0)
	g.line("这是试算。选一边才会推进实况，到点自动暂停。期间有新的干预或 AI 答复，结局可能改变。",DIM,15)
	if reads.cases.size()>1:g.line("从落点附近至多 40 人中，先看处境差别最大的几位。",DIM,14)

func choose(g,cast):
	if choosing or watching or last:return
	if not g.status.paused or anchor!=int(g.state.fid) or g.past:
		g.toast("世界已改变，请从这一刻再看。",true)
		return
	choosing=true
	g.send("followOmen",{"request":ticket,"id":int(subject().get("id",0)),"cast":cast})

func start_watch(g,m):
	if int(m.world)!=g.world or ticket!=int(m.request):return
	watching=m
	choosing=false
	reason=""
	g.close_panel()
	if asked.get("kind")=="wind":g.dawn.focus(g,int(asked.p),2.45,-28)
	else:g.toast("跟着"+subject().get("name","现场")+"观察   ·   %d 小时后暂停"%m.hours)

func arrived(g,m):
	if int(m.world)!=g.world or ticket!=int(m.request):return
	watching={}
	choosing=false
	reason=""
	if g.notice.text.begins_with("跟着"):g.notice.hide()
	last=m
	if asked.get("kind")=="wind":g.wind.villages.remember(g,m)
	if g.front and not g.front.stories.roaming and g.page=="" and g.front.stories.showing.ready(g.front):
		g.front.stories.showing.recap(g.front)
		return
	if not g.past and g.page=="":done(g)
	else:g.toast("已到约定的时刻，打开创世可查看实况。")

func done(g):
	if not last or not reads:return
	if not g.notice.get_meta("urgent",false):g.notice.hide()
	g.omens.flock.pin={}
	if reads.get("wind"):g.wind.begin_result(g);return
	if last.get("lives") and reads.get("care"):g.day_rain.ending(g);return
	page(g,"神迹之后" if last.cast else "没有出手")
	if reads.get("air") and last.get("air"):g.omens.flock.receipt(g,reads,last)
	var actor=last.get("person")
	var person=subject()
	g.line("%d 小时后   ·   实况"%int(last.end-last.t),GOLD,19)
	if person and actor:
		var d=last.seen
		var alt=person.without if last.cast else person.with
		var prev=person.with if last.cast else person.without
		var power=g.omens.NAMES[reads.kind]
		if not d.alive:g.note(actor.name+"在这段时间里没能活下来。")
		else:
			var found=d.food>alt.food and d.ate
			var saying=actor.name+("吃到了东西。" if found else "的饱食没有回升。" if not d.ate else "补充了食物。")
			if d.alive and not d.ate and d.drank:saying=actor.name+"补了水，饱食还没回升。"
			g.note(saying)
		line(g,("实况 · "+power if last.cast else "实况 · 旁观"),d,alt,GOLD)
		line(g,("若旁观" if last.cast else "若施展"+power),alt,d,CYAN)
		if int(prev.p)==int(d.p) and int(prev.food)==int(d.food) and prev.alive==d.alive and int(prev.water)==int(d.water):
			g.line("位置、饱食、水分和生死都与刚才的试算一致。",MINT,15)
		else:g.line("实况和刚才的预演出现了分歧。",ROSE,15)
	var balance=reads.without if last.cast else reads.with
	compare(g,balance,last.summary,last.cast)
	g.line("金色是实际走过的路。另一边只做了推演，世界时间没有倒退。",DIM,15)
	if g.dawn.current_bank(g):
		var trial=g.row(g.body,5)
		g.rivers.small(trial,"同一起点再试",func():g.dawn.ford(g),163,2)
		g.rivers.small(trial,"演示目录",func():g.dawn.home(g),131,0)
	g.button(g.body,"翻看编年史",func():g.book.read(g,"神迹" if last.cast else "全部"))
	g.button(g.body,"再施展神迹",func():g.omens.select_spell(g,g.omens.kind,g.omens.radius),0,2)
	g.button(g.body,"继续观察",func():g.close_panel())

func route(g,q,tint,offset,dashed):
	if not q:return
	var p=g.screen(q.path[0])+offset
	for i in range(1,q.path.size()):
		var to=g.screen(q.path[i])+offset
		if not dashed:g.draw_line(p,to,Color("193346b8"),6)
		if dashed:
			g.draw_dashed_line(p,to,BLUE,6,10)
			g.draw_dashed_line(p,to,tint,3,10)
		else:g.draw_line(p,to,tint,4)
		if p.distance_to(to)>28:
			var dir=p.direction_to(to)
			var mark=(p+to)*0.5
			var side=dir.orthogonal()*6
			g.draw_colored_polygon(PackedVector2Array([mark+dir*9,mark-dir*5+side,mark-dir*5-side]),tint)
		p=to
	g.draw_circle(p,8,BLUE)
	g.draw_circle(p,5,tint)

func draw(g):
	if g.page!=PAGE or g.past or running or reason or not reads:return
	if reads.get("wind"):return
	if last.get("lives") and reads.get("care"):return
	var actor=subject()
	if not actor:return
	var a=reads.cases[selected]
	if last:
		route(g,a.without if last.cast else a.with,CYAN,Vector2(0,-6),true)
		route(g,last.get("seen"),GOLD,Vector2(0,6),false)
	else:
		route(g,a.without,CYAN,Vector2(0,-6),true)
		route(g,a.with,MINT,Vector2(0,6),false)
	var without=a.without if not last or last.cast else last.seen
	var result=a.with if not last or not last.cast else last.seen
	var cast=g.omens.NAMES[reads.kind]
	label_route(g,without,("实况 · 旁观" if last and not last.cast else "旁观"),GOLD if last and not last.cast else CYAN,true)
	label_route(g,result,("实况 · "+cast if last and last.cast else cast),GOLD if last and last.cast else MINT,false)

func label_route(g,u,what,color,under):
	if not u:return
	var at=g.screen(int(u.p))
	var size=g.get_viewport_rect().size
	if at.x<30 or at.x>size.x-439 or at.y<103 or at.y>size.y-128:return
	var text=what+"    "+("饱食 %d"%u.food if u.alive else "生命结束")
	var w=g.ui_font.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+32
	var xy=Vector2(clampf(at.x-w*.5,44,size.x-448-w),at.y+(43 if under else -86)).round()
	if xy.y<110 or xy.y>size.y-175:return
	if xy.x<266 and (xy.y<235 or xy.y>size.y-240):return
	var dest=Vector2(clampf(at.x,xy.x+10,xy.x+w-10),xy.y+(0 if under else 40))
	var start=at+Vector2(0,13 if under else -13)
	g.draw_line(start,dest,BLUE,4)
	g.draw_line(start,dest,color,2)
	g.draw_style_box(g.style("10283af5",color.to_html(),10,0),Rect2(xy,Vector2(w,40)))
	g.draw_string(g.ui_font,xy+Vector2(0,27),text,HORIZONTAL_ALIGNMENT_CENTER,w,17,color)
