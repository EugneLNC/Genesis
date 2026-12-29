extends RefCounted

# One map layer, no simulated state. The same labels are rebuilt on a seek,
# a world switch or a normal tick. Positions use screen pixels, not world scale.
const INK=Color("122639")
const EDGE=Color("0d2030eb")
const SHEET=Color("19364ae8")
const CREAM=Color("fff6dc")
const MINT=Color("98efc3")
const GOLD=Color("ffda85")
const CORAL=Color("ff987c")
const REGION=.77
const DETAIL=2.18
const Route=preload("res://settlement_routes.gd")
const SITES={"铺路":"新路","拓宽":"通道","修渠":"水渠","分仓":"分仓","迁居":"新住处","架桥":"桥梁","渡船":"渡口"}
const RECEIPTS={"遭掠夺":"仓里被抢走%d份粮","偷取":"仓里被偷走%d份粮","掠夺入仓":"抢来的%d份粮入仓",
	"赈济转入":"收到%d份援粮","赈济转出":"拨出%d份援粮","调粮转入":"调入%d份粮","调粮转出":"调出%d份粮",
	"交易转入":"换来%d份粮","交易转出":"拿出%d份粮去交易","赔偿转入":"收到%d份赔粮","赔偿转出":"赔出%d份粮",
	"访仓捐粮":"有人捐了%d份粮","收成入仓":"新收的%d份粮入仓","普通入仓":"有人存入%d份粮",
	"取种":"领走%d份种粮","取饲料":"领走%d份饲料","工粮":"工地领走%d份粮","居民取用":"族人领走%d份粮",
	"出征口粮":"出征带走%d份粮","换取家畜":"用了%d份粮换牲畜"}
const STAGES={"营地":"camp","村落":"house","城市":"city"}
const PIXELS={
	"camp":[".....h....","....hh....","....hh....","...hyyo...","..hyyyo...","..yyanoo..",".hyanano..",".yyannnoo.","hyoannnooo","annannnaaa"],
	"house":[".....h....","....hyo...","...hyyoo..","..hyyoooa.",".hyyoooooa","aaaaaaaaaa",".hhhhhhyya",".hbanahyya",".hbanaoyoa",".aaanaaaaa"],
	"city":["....rro...","....y.....","w.w.h.w.w.","bbbhyybbbw","wbboooowbw","babwwwbaba","wbwbnbwbba","wbwnnnwbba","bbwnnnwbba","aaanmnaaaa"],
	"grain":["......h...",".....hy...","..h..oy.h.","..yo.o.hy.",".h.oohyo..",".yoo.y....","....yg....","...yggr...","..yg......",".yo......."],
	"cart":["...hhhhh..","..hyyhhyy.",".hyyooouy.",".hyaoohou.","aaaaaooaaa","oyyooooooa","aaaaaaaaan",".nnn..nnn.",".nhn..nhn.",".nnn..nnn."],
	"sack":["..yhyhh...","..oyyoo...","...aaa....","..hhyyo...",".hhyyyyo..","hhyegeoyo.","hyyeeeoyo.","yyyyyoooa.","oyyoooaaa.",".aaaaaaa.."],
	"letter":["........aa",".bbbbbbaww","bwwhhwwaba","bwwwwwba..","bwwwwbba..","bwwrowba..","bworrob...","bwwrorb...","abbbbb....",".aaaa....."],
	"scout":["......ee..","...gmmgee.","..ggeeeee.",".geeegeee.","eaaaaaaaee","..hnhhna..","..oyyyya..","...aaaa...",".ewbwweee.","eeebbbee.."],
	"war":["ww......ww","wbb....bbw",".wbb..bbw.","..wbbbbw..","...wbbw...","..y.bw.y..","...ywwy...","..ay..ya..",".ay.y..ya.","or......ro"],
	"craft":["...wo.....","..wbbo....","..bbboy...","...bbboo..","...ybbaao.","..yo.aaa..",".yo...a...","yo........","o.........",".........."],
	"sprout":[".......ggg",".....gmeeg",".ggg.gmee.","gmmmeeee..",".eeeeg....","....eg....","....eg....","..hyyaaa..",".yyoooooa.","aaaaaaaaaa"]
}
const PALETTE={"n":"0b1b2d","a":"774239","y":"ffbf50","o":"d87d39","h":"fff5c1","w":"ecf8ff",
	"b":"86b5d5","m":"b5f976","e":"3d9c59","g":"8fce50","r":"ee6552","u":"c05837"}
var icons={}
var enabled=true
var hits=[]
var towns={}
var order=[]
var raids={}
var wars={}
var outgoing={}
var notices={}
var dispatch=[]
var journey={}
var workers={}
var watched=0
var live_line:Label
var reading={}

func available(g):
	return g.state.has("settlements") and g.state.get("society")!=null

func active(g):
	return available(g)

func readable(g):
	return active(g) and enabled and not g.book.review.extra(g) and not g.civic_overlay and not (g.futures.watching and g.futures.reads.get("care")) and (g.map_view.default_page(g) or g.page in ["设置","河谷纪事"])

func setting(g):
	if g.civic_overlay:
		g.button(g.body,"收起势力图，回到聚落",func():
			g.civic_overlay=false
			enabled=true
			g.close_panel())
	g.button(g.body,"隐藏聚落旗号与近况" if enabled else "显示聚落旗号与近况",func():
		enabled=not enabled
		g.open_panel("设置")
		g.render())
	g.line("点旗号看村子的变化。点运粮人、商队或使者看行程。脚印留下走过的路，小箭头指向目的地。")

func update(g):
	hits.clear()
	towns.clear()
	order.clear()
	wars.clear()
	raids.clear()
	outgoing.clear()
	notices.clear()
	dispatch.clear()
	journey.clear()
	workers.clear()
	if not available(g):return
	var society=g.state.society
	for group in g.map_view.groups:
		if group.n>0:towns[int(group.id)]=group
	var guard=int(g.state.river.get("guard",0))
	if towns.has(guard):order.append(guard)
	for key in g.state.settlements:
		if int(key)!=guard and towns.has(int(key)):order.append(int(key))
	for id in towns:
		if id!=guard and not g.state.settlements.has(str(id)):order.append(id)
	for pair in society.get("pairs",[]):
		if pair.war:
			wars[int(pair.i)]=int(pair.j)
			wars[int(pair.j)]=int(pair.i)
	for m in society.get("parties",[]):
		var owner=int(m.from)
		if not towns.has(owner):continue
		if not outgoing.has(owner) or (m.armed and not outgoing[owner].armed):outgoing[owner]=m
		if m.kind in ["出征","袭仓"] and m.stage in ["去程","交锋","据守"]:raids[int(m.to)]=owner
		if m.stage not in ["去程","回程","据守","交锋","协防"]:continue
		var route=Route.mission(g,m,details(g,owner),towns[owner].name,short_name(int(m.to)))
		if not journey.has(owner) or route.who:journey[owner]=route
		dispatch.append(route)
	var recent={}
	for e in society.get("recent",[]):
		if e.kind not in ["成村","建城","衰退"] or e.t>g.state.t or e.t<=g.state.t-24:continue
		if not recent.has(int(e.p)):recent[int(e.p)]=e
	for id in towns:
		var group=towns[id]
		var p=int(group.p)
		if recent.has(p) and recent[p].msg.begins_with(group.name+" · "):notices[id]=recent[p]
	for key in g.state.settlements:
		var id=int(key)
		if not towns.has(id):continue
		var route=Route.work(g,id,g.state.settlements[key])
		if route:workers[id]=route
	if g.page=="聚落见闻" and is_instance_valid(live_line) and live_line.is_inside_tree():
		if reading:refresh_actor(g)
		elif towns.has(watched):live_line.text=census(g,towns[watched])
		else:live_line.text="如今已没有在册的族人。下方保留上次探访时的见闻。"

func details(g,id):
	return g.state.settlements.get(str(int(id)),{})

func supply(group):
	var n=int(group.stock)
	if n==0:return ["空仓" if group.get("depots",[]).size() else "无仓",CORAL]
	if n<int(group.need):return ["粮紧",CORAL]
	if n>=2*int(group.need):return ["粮丰",MINT]
	return ["粮足",GOLD]

func short_name(id):
	return towns[id].name if towns.has(id) else "外地"

func receipt_text(r):
	return RECEIPTS.get(r[0],"%d份粮进出仓库")%abs(int(r[1]))

func voyage(m):
	var target=short_name(int(m.to))
	var grain=int(m.get("cargo",{}).get("stock",0))
	match m.stage:
		"交锋":return "正与%s交锋"%target
		"协防":return "在%s协防"%target
		"据守":return "在%s驻守"%target
		"集结":return "%s队正集合"%m.kind
		"回程":
			if grain>0:return "正带%d份粮回家"%grain
			if m.cargo.get("wood"):return "带着木材返乡"
			if m.cargo.get("stone"):return "带着石料返乡"
			return "%s队在返程"%m.kind
	if m.kind=="袭仓":return "去袭击%s粮仓"%target
	if m.kind=="出征":return "正向%s进军"%target
	if m.kind=="驰援":return "驰援"+target
	if m.kind=="赈济":return "向%s送粮"%target
	if m.kind=="守粮道":return "守护粮道"
	return "去%s%s"%[target,m.kind]

func work_text(b):
	var place=SITES.get(b[0],b[0])
	match b[1]:
		"备料":return "为%s备料"%place
		"施工":return "正在建%s"%place if b[0] in ["分仓","迁居","渡船"] else "正在"+b[0]
		"停工":return place+"停工了"
	return "新路通了" if b[0]=="铺路" else place+"建成了"

func craft_text(event):
	var material="石器" if event[1]==2 else "木器"
	if event.size()==6:return "失手后制成了"+material
	if event[0]=="heir":return material+"有了传人"
	if event[0]=="copy":return "学会制作"+material
	return "试制出新"+material

func news(id,group,d):
	var r=d.get("r",[])
	var a=d.get("a",[])
	var b=d.get("b",[])
	if r and r[0] in ["遭掠夺","偷取"]:return [receipt_text(r),CORAL]
	if raids.has(id):return [short_name(raids[id])+"的队伍来袭",CORAL]
	if wars.has(id):return ["与%s交战"%short_name(wars[id]),CORAL]
	if group.low>=2 and group.stock>=group.need:return ["仓里有粮，%d人挨饿"%group.low,CORAL]
	if notices.has(id):return [{"成村":"营地长成了村落","建城":"村落建成了城","衰退":"退回了"+group.tier}[notices[id].kind],CORAL if notices[id].kind=="衰退" else MINT]
	if d.has("i") and d.i.size()==6:return [craft_text(d.i),GOLD]
	if outgoing.has(id):return [voyage(outgoing[id]),CORAL if outgoing[id].armed else CREAM]
	if d.has("i"):return [craft_text(d.i),GOLD]
	if b:return [work_text(b),CORAL if b[1]=="停工" else MINT]
	if r and r[0] in ["赈济转入","调粮转入","交易转入","收成入仓","掠夺入仓","访仓捐粮"]:
		return [receipt_text(r),MINT]
	if a:return ["%d人在%s"%[a[1],a[0]],CREAM]
	if group.low>0:return ["%d人饿着肚子"%group.low,CORAL]
	if group.stock<group.need:return ["储粮还差%d份"%(group.need-group.stock),GOLD]
	if d.has("u") and d.u[1]>0:return ["%d人带着石器"%d.u[1],CREAM]
	return [group.get("tier","营地")+"存粮%d份"%group.stock,CREAM]

# Original 10px sprites. Expand once with nearest sampling on first use.
func sprite(g,key,at):
	if not icons.has(key):
		var image=Image.create(10,10,false,Image.FORMAT_RGBA8)
		for y in 10:
			for x in 10:
				var pixel=PIXELS[key][y][x]
				if pixel!=".":image.set_pixel(x,y,Color(PALETTE[pixel]))
		image.resize(20,20,Image.INTERPOLATE_NEAREST)
		icons[key]=ImageTexture.create_from_image(image)
	g.draw_texture(icons[key],at.round())

func trim(text,limit):
	return text if text.length()<=limit else text.left(limit-1)+"…"

func tag(g,box,text,size,color,outline=false):
	var loc=Vector2(box.position.x,box.get_center().y+size*.36).round()
	if outline:g.draw_string_outline(g.ui_font,loc,text,HORIZONTAL_ALIGNMENT_CENTER,box.size.x,size,5,INK)
	g.draw_string(g.ui_font,loc,text,HORIZONTAL_ALIGNMENT_CENTER,box.size.x,size,color)

func panel(g,box,fill):
	var p=box.position
	var size=box.size
	g.draw_rect(Rect2(p+Vector2(2,0),size-Vector2(4,0)),fill)
	g.draw_rect(Rect2(p+Vector2(0,2),Vector2(2,size.y-4)),fill)
	g.draw_rect(Rect2(p+Vector2(size.x-2,2),Vector2(2,size.y-4)),fill)

func free_space(box,view,taken):
	if not view.encloses(box):return false
	for other:Rect2 in taken:
		if other.intersects(box):return false
	return true

func avoid(g,view):
	var zones=[]
	# The caption above the dock and the chapter notice are transient. A
	# permanent reserved area would hide the southern village even on pause.
	for panel_node in g.hud.get_children():
		if panel_node is Control and panel_node.visible:
			var occupied=panel_node.get_global_rect()
			if occupied.has_area() and not occupied.encloses(view):zones.append(occupied.grow(8))
	for mark in g.map_view.queue_hits:zones.append(mark[0].grow(4))
	for job in g.state.river.get("anchors",[]):zones.append(Rect2(g.screen(int(job[0]))-Vector2(26,37),Vector2(52,35)))
	for site in g.state.get("sites",[]):
		if site[1]<4:zones.append(Rect2(g.screen(int(site[0]))-Vector2(26,42),Vector2(52,12)))
	if g.selected and g.origin.has(g.selected):
		var p=g.screen(int(g.origin[g.selected][2]))
		zones.append(Rect2(p-Vector2(58,50),Vector2(116,67)))
	return zones

func locate(pos,size,gap,view,taken):
	# Try to keep a whole skyline visible. Only move a pennant when another
	# caption or the HUD actually occupies its preferred spot.
	for offset in [Vector2(-.5,-1),Vector2(-.5,1),Vector2(-.08,-1),Vector2(-.92,-1),Vector2(-.08,1),Vector2(-.92,1)]:
		var bottom=offset.y>0
		var candidate=Rect2((pos+Vector2(size.x*offset.x,gap if bottom else -size.y-gap)).round(),size)
		if free_space(candidate,view,taken):return candidate
	return Rect2()

func flag(g,at,box,h,color):
	var below=at.y<box.position.y
	var start=Vector2(at.x,box.position.y if below else box.position.y+h)
	var stop=at+Vector2(0,minf(13,g.zoom*6)*(1 if below else -1))
	g.draw_line(start,stop,INK,3)
	g.draw_line(start+Vector2.RIGHT,stop+Vector2.RIGHT,color,1)
	var tip=stop+Vector2(0,1 if below else -10)
	g.draw_rect(Rect2(tip,Vector2(13,9)),INK)
	g.draw_rect(Rect2(tip+Vector2(1,1),Vector2(11,7)),color)
	g.draw_rect(Rect2(tip+Vector2(12,2),Vector2(3,5)),INK)
	g.draw_rect(Rect2(tip+Vector2(12,3),Vector2(2,3)),color)
	return Rect2(tip,Vector2(15,9)).grow(2)

func label_town(g,group,view,taken,far,actors):
	var id=int(group.id)
	var at=g.screen(int(group.p)).round()
	var color=g.clan_color(id)
	var title=trim(group.name,4)
	var info=supply(group)
	var d=details(g,id)
	var subtitle=news(id,group,d)
	var n=int(group.n)
	var head_h=28 if far else 33
	var width=(142 if far else 174)+maxi(0,title.length()-2)*18+maxi(0,str(n).length()-2)*10
	var under_attack=raids.has(id) or wars.has(id)
	var show_news=not far or under_attack or (towns.size()<=5 and (not d.is_empty() or outgoing.has(id)))
	var size=Vector2(width,head_h+23 if show_news else head_h)
	var gap=maxf(19,11*g.zoom+7)
	var plan=taken if actors.is_empty() else taken+actors
	var box=locate(at,size,gap,view,plan)
	if not box.has_area() and show_news:
		size.y=head_h
		show_news=false
		box=locate(at,size,gap,view,plan)
	if far and not box.has_area():box=locate(at,size,gap+19,view,taken)
	if not box.has_area():return false
	var above=box.position.y<at.y
	var head=Rect2(box.position,Vector2(size.x,head_h))
	# Keep the connecting mast out of the action text.
	if show_news and above:head.position.y+=23
	var pennant=flag(g,at,head,head_h,color)
	panel(g,head.grow(2),EDGE)
	panel(g,head,SHEET)
	var tier=STAGES.get(group.get("tier","营地"),"camp")
	if g.map_view.landmarks.has(id):tier="city"
	if not show_news:
		if under_attack:tier="war"
		elif outgoing.has(id):tier="war" if outgoing[id].armed else "cart"
		elif d.has("i") or d.has("b"):tier="craft"
	sprite(g,tier,head.position+Vector2(5,(head_h-20)*.5))
	var bar_w=43 if far else 61
	var text_w=width-bar_w-27
	var name_w=title.length()*(15 if far else 18)+6
	tag(g,Rect2(head.position+Vector2(27,0),Vector2(name_w,head_h)),title,14 if far else 17,color)
	tag(g,Rect2(head.position+Vector2(27+name_w,0),Vector2(text_w-name_w,head_h)),"%d人"%n,13 if far else 15,CREAM)
	var food_at=head.position+Vector2(width-bar_w,0)
	g.draw_rect(Rect2(food_at+Vector2(0,5),Vector2(1,head_h-10)),Color("526777"))
	if not far:
		sprite(g,"grain",food_at+Vector2(4,6))
		food_at.x+=21
		bar_w-=21
	tag(g,Rect2(food_at,Vector2(bar_w,head_h)),info[0],14 if far else 15,info[1])
	if show_news:
		var sub=Rect2(box.position+Vector2(0,0 if above else head_h+2),Vector2(width,22))
		tag(g,sub,trim(subtitle[0],10 if far else 11),14 if far else 15,subtitle[1],true)
	hits.append([box,id,int(group.p),pennant])
	taken.append(box.grow(5))
	return true

func signal_at(g,taken,view,v):
	if v.who and v.who==g.selected:return false
	if v.who and g.map_view.skip(g,v.who,g.origin[v.who]):return false
	var at=Route.position(g,v)
	if not Route.visible(at,view,taken):return false
	var caption=trim(v.caption,11)
	var size=Vector2(28+caption.length()*14,22)
	var box=locate(at,size,maxf(23,g.zoom*8+6),view,taken)
	if not box.has_area():return false
	var tip=Vector2(at.x,box.end.y if box.position.y<at.y else box.position.y)
	g.draw_line(tip,at.lerp(tip,.54),INK,3)
	g.draw_line(tip,at.lerp(tip,.54),v.tone,1)
	Route.mark(g,v,at,view,taken)
	panel(g,box,EDGE)
	sprite(g,v.icon,box.position+Vector2(2,1))
	tag(g,Rect2(box.position+Vector2(22,0),size-Vector2(25,0)),caption,13,v.tone)
	taken.append(box.grow(5))
	hits.append([box,v.owner,v.p,Rect2(),v])
	return true

func draw(g):
	hits.clear()
	if not readable(g) or towns.is_empty():return
	var view=g.get_viewport_rect().grow(-5)
	var taken=avoid(g,view)
	var far=g.zoom<REGION
	var remaining=7 if far else 5
	var actors=[]
	if not far:
		# The destination is the stable end of the animation. A moving
		# courier's head must not be hidden by the village's own pennant.
		var side=Vector2.ONE*clampf(g.zoom*4,8,21)
		for routes in [journey,workers]:
			for id in routes:
				if actors.size()>=7:break
				if not routes[id].icon:continue
				var where=g.screen(routes[id].p)
				if view.has_point(where):actors.append(Rect2(where-side,2*side))
	# At low zoom a dense world may have hundreds of hamlets. Small unlabelled
	# settlements still get a pin, but never a fresh string layout every draw.
	var attempts=16
	var batched=far and towns.size()>=96
	if far:
		# Leave room for the other towns' anchors before placing the first name.
		# In the valley overview the three main granaries can be just 50px apart.
		var pins=0
		if batched:g.land.deck.begin(g.get_canvas_item(),true)
		for id in order:
			var pos=g.screen(int(towns[id].p))
			if not view.has_point(pos):continue
			if pins<attempts:
				taken.append(Rect2(pos-Vector2(8,8),Vector2(16,16)))
				pins+=1
			if batched:
				g.land.deck.bar(pos.round()-Vector2(3,3),Vector2(6,6),INK)
				g.land.deck.bar(pos.round()-Vector2(2,2),Vector2(4,4),g.clan_color(id))
			elif pins>=attempts:break
		if batched:g.land.deck.flush()
	for id in order:
		if (not far or batched) and (remaining<=0 or attempts<=0):break
		var group=towns[id]
		var pos=g.screen(int(group.p))
		if not view.has_point(pos):continue
		if remaining>0 and attempts>0:
			attempts-=1
			if label_town(g,group,view,taken,far,actors):
				if not far:
					var radius=clampf(9*g.zoom,14,44)
					taken.append(Rect2(pos-Vector2.ONE*radius,Vector2.ONE*radius*2))
				remaining-=1
				continue
		if far and not batched:
			g.draw_rect(Rect2(pos.round()-Vector2(3,3),Vector2(6,6)),INK)
			g.draw_rect(Rect2(pos.round()-Vector2(2,2),Vector2(4,4)),g.clan_color(id))
	if far or g.page in ["设置","人物","河谷纪事","往昔"]:return
	# Every symbol below is anchored to a real person or a completed site.
	# No imaginary road between capitals, no implication that a trade succeeded.
	var budget=3 if g.zoom>=DETAIL else 2
	var marked={}
	for v in dispatch:
		if budget<=0:break
		var id=v.owner
		if marked.has(id):continue
		if g.screen(v.p).distance_to(g.screen(int(towns[id].p)))<52:continue
		if signal_at(g,taken,view,v):
			marked[id]=true
			budget-=1
	if g.zoom<1.22:return
	for id in workers:
		if budget<=0:break
		var v=workers[id]
		if not v.icon or g.zoom<DETAIL and v.icon!="sack":continue
		if v.p==int(towns[id].p) or g.map_view.queues.has(v.p):continue
		if signal_at(g,taken,view,v):budget-=1

func census(g,group):
	return "此刻    %d 位族人    %d 份粮    %d 座粮仓"%[group.n,group.stock,group.get("depots",[]).size()]

func reserve_text(group):
	var n=int(group.stock)
	var need=int(group.need)
	var text=""
	if not group.get("depots",[]).size():text="眼下没有自己的粮仓。"
	elif not n:text="粮仓已经见底。"
	elif n<need:text="部落想存够%d份粮，还差%d份。"%[need,need-n]
	elif n>need:text="留够部落需要的%d份粮，还能余下%d份。"%[need,n-need]
	else:text="这批粮刚好够部落留作储备。"
	if group.low>0:text+="清点时有%d人饿着肚子，身上也没带粮。"%group.low
	return text

func harvest_chart(g,group):
	var history=group.get("history",[])
	if not history:return
	var levels=[]
	var times=[]
	for h in history:
		if h.t>=g.state.t:continue
		levels.append(int(h.stock))
		times.append(int(h.t))
	if not levels:return
	var change=int(group.stock)-levels.back()
	var delta="没变" if not change else "多了%d份"%change if change>0 else "少了%d份"%(-change)
	g.line("比上次盘点，仓粮"+delta+"。",MINT if change>0 else GOLD)
	levels.append(int(group.stock))
	times.append(int(g.state.t))
	if levels.size()<3:return
	var chart=g.put(g.body,Control.new())
	chart.custom_minimum_size.y=64
	chart.mouse_filter=Control.MOUSE_FILTER_IGNORE
	chart.draw.connect(func():
		var span=chart.size.x/levels.size()
		var bar_width=minf(22,span*.66)
		var peak=maxi(1,levels.max())
		for i in levels.size():
			var x=span*(i+.5)
			var height=roundf(levels[i]*27.0/peak)
			var tone=GOLD if i==levels.size()-1 else Color("7dbdb7")
			chart.draw_rect(Rect2(Vector2(x-bar_width*.5,44-height).round(),Vector2(bar_width,maxf(2,height))),tone)
			chart.draw_string(g.ui_font,Vector2(x-span*.5,40-height).round(),str(levels[i]),HORIZONTAL_ALIGNMENT_CENTER,span,13,CREAM)
			var day="当时" if i==levels.size()-1 else "%d日"%(int(times[i]/24)+1)
			chart.draw_string(g.ui_font,Vector2(x-span*.5,63).round(),day,HORIZONTAL_ALIGNMENT_CENTER,span,13,tone)
	)

func more_history(g,id,caption):
	if g.has_method("settlement_history"):g.settlement_history(id,caption)
	else:g.history_of(0,id,caption)

func back_to_town(g,id):
	if towns.has(id):open_town(g,id,int(towns[id].p))
	else:g.toast("这里已经没有在册的族人。")

func refresh_actor(g):
	live_line.visible=reading.t!=g.state.t
	if not live_line.visible:return
	var person=Route.actor(g,reading.who,reading.life,reading.owner)
	if not person:
		live_line.text="当事人已离开，这里记录的是探访时的情形。"
		return
	# Only the action already visible on the map. Do not narrate a hidden
	# motive, or say the goods were delivered because the journey ended.
	live_line.text="此刻，"+Route.doing(person)

func follow_actor(g,v):
	if g.past or not Route.actor(g,v.who,v.life,v.owner):
		g.toast("这位居民已离开当时的队伍或聚落。")
		return
	g.selected=v.who
	g.zoom=maxf(2.75,g.zoom)
	g.point=int(g.origin[v.who][2])
	g.focus_pt=g.pos_of(g.point)
	g.follow=true
	g.refresh_coord()
	g.close_panel()
	g.render()
	if g.status.get("paused",false):g.toast("已跟随"+v.name+"，点播放继续观察。")

func visit_route(g,v):
	var id=v.owner
	if not towns.has(id):
		g.toast("这里已没有在册的族人，可以回看当时的现场。")
		return
	# A button can outlive a journey while the clock is running. Keep the
	# observed time and cargo, and only follow if this person is still here.
	var group=towns[id]
	var current=Route.actor(g,v.who,v.life,id)
	if current and g.state.t!=v.t:
		var next=journey.get(id) if v.party else workers.get(id)
		if next and next.who==v.who and next.life==v.life and next.party==v.party:v=next
	live_line=null
	reading={}
	g.zoom=maxf(2.65,g.zoom)
	g.aim_at(v.p)
	g.refresh_coord()
	g.map_view.show_place(g,"聚落见闻")
	g.busy_label.text="路上见闻" if v.party or v.target>=0 else "村里见闻"
	g.line("%s  ·  %s"%[v.name if v.name else group.name,v.title],g.clan_color(id),21)
	g.line("第%d天 %02d时    %s部落"%[int(v.t/24)+1,v.t%24,group.name],g.DIM,14)
	g.note(v.story)
	if current:
		reading=v
		live_line=g.line("",MINT)
		refresh_actor(g)
	if v.steps or v.target>=0:
		g.line("脚印是刚走过的路。小箭头指向目的地，途中还可能绕行。" if v.steps and v.target>=0 else "脚印是刚走过的路。" if v.steps else "小箭头指向目的地，途中还可能绕行。")
	if current:
		if not g.past:g.button(g.body,"跟着"+v.name+"走一段",func():follow_actor(g,v),0,2)
		g.button(g.body,"看看"+v.name+"的经历",func():g.map_view.choose_actor(g,v.who,v.life,false))
	var nav=g.row(g.body)
	if v.target>=0:g.button(nav,"看目的地",func():g.rivers.visit(v.target),145)
	g.button(nav,"看这里的人",func():g.rivers.visit(v.p);g.map_view.inspect(g,v.p,false),150)
	if v.left>=0 and g.rivers.has_hour(v.left):
		g.button(g.body,"回看出发那一刻",func():g.rivers.moment(v.left,v.start))
	if g.state.t!=v.t and g.rivers.has_hour(v.t):
		g.button(g.body,"回看这次探访",func():g.rivers.moment(v.t,v.p))
	g.button(g.body,"‹  回"+group.name+"看看",func():back_to_town(g,id))

func show_change(g,id):
	if not towns.has(id):
		g.toast("这个部落已没有在册的族人。")
		return
	var d=details(g,id)
	var v=d.get("v",[])
	var account=d.get("h",[])
	var group=towns[id]
	var home=int(group.p)
	var t=int(g.state.t)
	var start=v.size()>=2 and v[0]>=0 and v[0]<t
	var tier=group.get("tier","营地")
	var title=group.name
	live_line=null
	reading={}
	g.map_view.show_place(g,"聚落见闻")
	g.busy_label.text=title+"的今昔"
	g.line("第%d天的%s"%[int(t/24)+1,tier],g.clan_color(id),21)
	if start:
		var stage=g.put(g.body,Control.new())
		stage.custom_minimum_size.y=68
		stage.mouse_filter=Control.MOUSE_FILTER_IGNORE
		# Paired illustrations of the two observed stages. The opening count
		# is the founding depot. The present count may cover several stores.
		stage.draw.connect(func():
			var width=stage.size.x
			for side in 2:
				var x=roundf(width*(.23+.54*side))
				var ico="camp" if not side else STAGES.get(tier,"camp")
				var caption="初来 · 主仓%d份"%v[1] if not side else "当时 · 共%d份"%group.stock
				stage.draw_rect(Rect2(Vector2(x-26,30),Vector2(52,4)),Color("315348"))
				stage.draw_rect(Rect2(Vector2(x-23,28),Vector2(46,3)),Color("a0c065"))
				sprite(stage,ico,Vector2(x-12,9))
				sprite(stage,"grain",Vector2(x+3,12))
				stage.draw_string(g.ui_font,Vector2(x-width*.23,58),caption,HORIZONTAL_ALIGNMENT_CENTER,width*.46,15,GOLD if side else CREAM)
			var c=Vector2(roundf(width/2),21)
			stage.draw_line(c-Vector2(17,0),c+Vector2(16,0),MINT,2)
			stage.draw_line(c+Vector2(9,-6),c+Vector2(16,0),MINT,2)
			stage.draw_line(c+Vector2(9,6),c+Vector2(16,0),MINT,2)
		)
		if g.rivers.has_hour(int(v[0])):g.button(g.body,"回看刚到河谷的那一天",func():g.rivers.moment(int(v[0]),home))
	if v.size()>=4 or account:
		var hour=int(v[2]) if v.size()>=4 else int(account[0])
		var p=int(v[3]) if v.size()>=4 else null
		var verb="退回了营地" if tier=="营地" else "成为一座城" if tier=="城市" else "成为村落"
		var change=account[1] if account and account[0]==hour else title+verb+"。"
		g.line("第%d天，%s"%[int(hour/24)+1,change],GOLD,17)
		var pair=g.row(g.body)
		if hour>=24 and g.rivers.has_hour(hour-24):g.button(pair,"看前一天",func():g.rivers.moment(hour-24,p),149)
		if g.rivers.has_hour(hour):g.button(pair,"看变化时",func():g.rivers.moment(hour,p),149,2)
	var jobs=[]
	var names={"采集者":"采野果","农夫":"种地","牧人":"照看牲畜","运粮人":"运粮","伐木者":"砍树","石工":"采石","工匠":"做工具","商旅":"跑商"}
	for key in names:
		if group.get("roles",{}).get(key,0)>0:jobs.append(names[key])
	var today="如今族里有人"+"，有人".join(jobs.slice(0,3))+"。" if jobs.size()>=2 else ""
	g.note(today+"仓边有人定居、大家有了分工、每天又有新粮进仓，营地才会长成村落。再往上建城，还需要更多人手和稳定的余粮。")
	harvest_chart(g,group)
	g.button(g.body,"读"+title+"的部落史",func():more_history(g,id,title+"部落史"))
	g.button(g.body,"‹  回聚落见闻",func():back_to_town(g,id))

func open_town(g,id,p):
	if not towns.has(id):return
	var group=towns[id]
	var d=details(g,id)
	var t=int(g.state.t)
	var home=int(group.p)
	watched=id
	reading={}
	g.zoom=1.52 if g.zoom<REGION else maxf(g.zoom,2.65)
	g.aim_at(p)
	g.refresh_coord()
	g.map_view.show_place(g,"聚落见闻")
	var head="%s · %s"%[group.name,group.get("tier","营地")]
	if g.map_view.landmarks.has(id):head+="    "+g.map_view.landmarks[id]+"的都城"
	if d.has("era"):head+="    "+("石器时代" if d.era==2 else "木器时代")
	g.line(head,g.clan_color(id),21)
	live_line=g.line(census(g,group),g.LIGHT)
	g.line("第%d天 %02d时探访 · 人口包含在外族人"%[int(t/24)+1,t%24],g.DIM,14)
	var r=d.get("r",[])
	var text=reserve_text(group)
	if r:text="第%d天%02d时，%s。\n"%[int(r[2]/24)+1,int(r[2])%24,receipt_text(r)]+text
	g.note(text)
	var v=d.get("v",[])
	if d.has("h") or v.size()>=4 or v and v[0]>=0 and v[0]<t:
		var leaders=g.row(g.body)
		g.button(leaders,"看聚落今昔",func():show_change(g,id),149,2)
		g.button(leaders,"读部落史",func():more_history(g,id,group.name+"部落史"),149)
	else:g.button(g.body,"读%s的部落史"%group.name,func():more_history(g,id,group.name+"部落史"),0,2)
	if g.state.has("bulletin"):g.button(g.body,"回看这里是怎么长起来的    ›",func():g.album.request(g,id,true))
	if journey.has(id) or workers.has(id):
		g.line("村里村外",GOLD,17)
		if journey.has(id):
			var route=journey[id]
			var who=route.name+"    " if route.name else ""
			g.button(g.body,who+route.caption+"   ›",func():visit_route(g,route))
		if workers.has(id):
			var worker=workers[id]
			g.button(g.body,worker.caption+"   ›",func():visit_route(g,worker))
	var nav=g.row(g.body)
	g.button(nav,"走进聚落",func():g.rivers.visit(home);g.map_view.inspect(g,home,false),149)
	g.button(nav,"重新探访",func():back_to_town(g,id),149)
	if p!=home:
		g.button(g.body,"看刚才旗号下的现场",func():g.rivers.moment(t,p))
	if d.has("i"):
		var event=d.i
		if event.size()==6:
			var material="石器" if event[1]==2 else "木器"
			var maker=d.get("m",[0,0])
			var person=int(maker[0])
			var life=int(maker[1])
			var present=g.origin.has(person) and int(g.origin[person][0][6])==life
			var who=g.origin[person][0][3] if present else "一位工匠"
			g.line("%s做%s时接头松了，材料全报废了。%d小时后，这位工匠做成了一件%s。"%[who,material,event[2]-event[4],material],GOLD)
			var pair=g.row(g.body)
			g.button(pair,"回看失手",func():g.rivers.moment(int(event[4]),int(event[5])),149)
			g.button(pair,"回看做成",func():g.rivers.moment(int(event[2]),int(event[3])),149)
			if present:g.button(g.body,"认识工匠"+who,func():g.map_view.choose_actor(g,person,life,false))
		else:
			g.line(craft_text(event)+"。",GOLD)
			g.rivers.step_button(int(event[2]),int(event[3]),"去看手艺")
	if outgoing.has(id) and not journey.has(id):
		var m=outgoing[id]
		g.line("%s的队伍%s。"%[group.name,voyage(m)],g.LIGHT)
		g.rivers.step_button(t,int(m.p),"去队伍所在处")
	if raids.has(id):
		g.line("%s正派队前来。"%short_name(raids[id]),CORAL)
	if notices.has(id):
		var e=notices[id]
		g.line(group.name+{"成村":"从营地长成了村落。","建城":"的村落长成了城市。","衰退":"的规模缩小了。"}[e.kind],GOLD)
		g.rivers.step_button(int(e.t),int(e.p),"去看聚落")
	if d.has("b"):
		var b=d.b
		g.line(work_text(b)+"。",GOLD)
		g.rivers.step_button(int(b[2]),int(b[3]),"去工地" if b[1]!="落成" else "去看"+SITES.get(b[0],b[0]))
	if d.has("a") and not workers.has(id):
		var a=d.a
		g.line("探访时有%d位族人正在%s。"%[a[1],a[0]],g.LIGHT)
		g.rivers.step_button(t,int(a[2]),"去其中一人身边")
	if d.has("u"):
		var u=d.u
		var gear=[]
		if u[0]:gear.append("%d人带着木器"%u[0])
		if u[1]:gear.append("%d人带着石器"%u[1])
		g.line("族人中有"+"，".join(gear)+"。",MINT)
	harvest_chart(g,group)
	if r:g.rivers.step_button(int(r[2]),int(r[3]),"去这座粮仓")
	if group.get("steward"):g.line("议事人    "+group.steward)
	if not g.past:g.button(g.body,"部落与交往",func():g.open_panel("聚落"))

func hit(g,where):
	if not readable(g) or g.page=="设置":return false
	for item in hits:
		if not item[0].has_point(where) and not (item.size()>3 and item[3].has_point(where)):continue
		var id=item[1]
		if not towns.has(id):continue
		if item.size()>4:
			visit_route(g,item[4])
			return true
		open_town(g,id,int(item[2]) if item.size()>2 else int(towns[id].p))
		return true
	return false
