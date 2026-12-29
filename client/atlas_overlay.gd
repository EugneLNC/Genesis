extends RefCounted

# The tint comes from the selected hour. No frame-by-frame forecast or scrolling
# lookup is necessary, and comparing two places keeps the original observation.
const LAYERS=["地貌","农产","物产","险要","疆界","商路"]
const WHEAT=Color("ffe48f")
const COOL=Color("8ce8cf")
const DARK=Color("152d3e")
const RED=Color("ff9177")
const GOODS={"wood":"木","stone":"石","stock":"粮"}
var mode="地貌"
var pinned={}
var date=0
var fill=[]
var tracks=[]
var active_trade=-1
func reset():
	mode="地貌"
	pinned={}
	fill.clear()
	tracks.clear()
	active_trade=-1

func open(view,d):
	var g=view.g
	var t=d.terrain
	var bar=g.row(g.body,3)
	var layers=LAYERS.duplicate()
	if not view.competitive():layers.erase("商路")
	if not d.get("mine"):layers.erase("物产")
	if d.get("rain"):
		layers.insert(1,"雨情")
	if mode not in layers:mode="地貌"
	for key in layers:
		if layers.size()>6 and key==layers[4]:bar=g.row(g.body,3)
		view.small(bar,key,func():
			mode=key
			if key in ["农产","险要","物产","雨情"]:
				g.zoom=maxf(g.zoom,2.05)
				view.visit(int(t.p))
			elif key in ["疆界","商路"]:
				g.zoom=minf(g.zoom,1.52)
				view.visit(int(t.p))
			view.show("地块"),int(324.0/layers.size()) if layers.size()<=6 else 79,2 if mode==key else 0)
	date=d.t
	fill=[]
	tracks=d.trails
	if mode=="雨情":
		preload("res://sky.gd").open(view,d,fill)
	elif mode=="物产":
		var ore=0
		var ore_count=0
		var shoals=0
		var fish=0
		var nearest=[]
		for q in d.area:
			if q[8]>0:
				fill.append([int(q[0]),Color("137c77"),"铜%d"%q[8]])
				ore+=q[8]
				ore_count+=1
				nearest.append(q)
			elif q.size()>11 and q[11]>=0:
				shoals+=1
				fish+=int(q[11])
				fill.append([int(q[0]),Color("1d6a90"),"鱼%d"%q[11]])
			elif q[9]=="rock":fill.append([int(q[0]),Color("58687f"),"石"])
			elif q[9]=="tree":fill.append([int(q[0]),Color("476c3e"),"木"])
			elif q[9]=="bean":fill.append([int(q[0]),Color("ac7733"),"果"])
		g.line("这一带的物产",WHEAT,18)
		g.line("露头 %d 处   ·   可见山铜 %d 块"%[ore_count,ore],COOL,16)
		g.line("数字是每处矿藏的余量。石头可以再生，采过的铜不会长回来。居民只能认出亲眼见到的绿斑。",Color("b1c9d2"),15)
		if shoals:
			g.line("水湾 %d 处    ·    可见游鱼 %d 尾"%[shoals,fish],COOL,16)
			preload("res://fishing.gd").show_bank(view,d)
		nearest.sort_custom(func(a,b):return a[8]>b[8])
		if nearest.size():
			var spots=g.row(g.body,4)
			for hit in nearest.slice(0,2):
				view.small(spots,"%s   铜 %d"%[view.address(hit[0]),hit[8]],func():
					view.visit(hit[0])
					view.show("地块"),158,0)
		view.small(g.body,"看居民如何炼出山铜  ›",func():view.show("学法",0,"山铜"),0,1)
	elif mode in ["农产","险要"]:
		for r in d.area:
			if r[4]<=0:continue
			var color=Color("688586")
			var legend=""
			if mode=="农产":
				if not r[1]:continue
				color=Color("f4b952") if r[1]>=7 else Color("72913d") if r[1]>=5 else Color("ac5f50")
				legend="%d"%r[1]
				if r[7]:color=Color("4479ad")
			else:
				color=Color("325d99") if r[3]>=30 else Color("3c7361") if r[3] else Color("807054")
				legend="%d"%r[3] if r[3] else "·"
			fill.append([int(r[0]),color,legend])
		g.line("小麦收成  ·  份 / 茬" if mode=="农产" else "地形掩护  ·  减伤百分比",WHEAT,18)
		g.line("数字按当前地力和水肥估算，蓝色提示春汛。冬天作物暂停生长。" if mode=="农产" else "蓝色高地能望得更远。林地适合防守，也会缩短视野。",COOL,15)
		var row=g.row(g.body)
		view.small(row,"在这里留个记号",func():
			pinned={"p":t.p,"t":d.t,"name":t.name,"food":t.food,"guard":t.guard,"walk":t.walk}
			view.show("地块"),160,1)
		if pinned:
			view.small(row,"清除",func():pinned={};view.show("地块"),78,0)
			g.line("第 %d 时  ·  %s  %s"%[pinned.t,pinned.name,view.address(pinned.p)],WHEAT,16)
			g.line("此地比标记处    麦 %+d   掩护 %+d%%"%[t.food-pinned.food,t.guard-pinned.guard],COOL,16)
			if t.walk and pinned.walk:g.line("每格行军耗时差  %+.2f 时"%(t.walk-pinned.walk),COOL,16)
	elif mode=="疆界":
		g.line("聚落与冲突",WHEAT,18)
		g.line("旗帜标出主仓。边线沿近期活动范围展开，红线代表交战，金线代表供粮盟约。",COOL,15)
		if d.holdings.is_empty():g.line("这格周边近期没有领地活动。")
		for q in d.holdings.slice(0,4):
			g.line("%s    附近 %d 处活动，最近在第 %d 时"%[view.clan(q.id),q.claims,q.last],g.clan_color(q.id),16)
	elif mode=="商路":
		g.line("入仓凭据  ·  最近十二次",WHEAT,18)
		g.line("同一车货的去程和回程分开记录。点一笔收货，可追看当时走过的路。",COOL,15)
		if tracks.is_empty():g.line("两岸还没有一批运抵的货。")
		if not tracks.is_empty():
			if active_trade<0 or active_trade>=tracks.size():active_trade=0
			var q=tracks[active_trade]
			view.step_button(q.t,q.p,"收货点")
		for i in tracks.size():
			var x=tracks[i]
			var line="%d时   %s → %s    %d %s"%[x.t,view.clan(x.from),view.clan(x.to),x.qty,GOODS.get(x.material,"物资")]
			var b=view.small(g.body,line,func():
				active_trade=i
				view.visit(int(x.p))
				view.show("地块"),0,2 if active_trade==i else 0)
			b.clip_text=true
			b.tooltip_text=line+"   ·   "+view.actor_name(x.by)
	if mode in ["农产","险要","商路"] and d.t!=g.state.t:g.line("点刷新可更新这个时刻的记录。",WHEAT,15)

func draw(g):
	var size=16*g.zoom
	var bound=g.get_viewport_rect().grow(size)
	if mode in ["农产","险要","物产","雨情"]:
		for row in fill:
			var at=g.screen(row[0]).round()
			if not bound.has_point(at):continue
			var box=Rect2(at-Vector2.ONE*size/2,Vector2.ONE*size).grow(-.7)
			g.draw_rect(box,Color(row[1],.52))
			if size>=26:
				var offset=at+Vector2(-12,5)
				g.draw_string_outline(g.ui_font,offset,row[2],HORIZONTAL_ALIGNMENT_CENTER,24,14,4,DARK)
				g.draw_string(g.ui_font,offset,row[2],HORIZONTAL_ALIGNMENT_CENTER,24,14,Color.WHITE)
		if pinned and mode not in ["物产","雨情"]:g.draw_rect(Rect2(g.screen(pinned.p)-Vector2.ONE*size/2,Vector2.ONE*size),WHEAT,false,3)
	elif mode=="商路" and tracks.size():
		for i in range(tracks.size()-1,-1,-1):
			var points=tracks[i].get("track",[])
			var special=i==active_trade
			var color=WHEAT if special else Color(COOL,.46)
			if points.size()<2:continue
			var path=PackedVector2Array()
			for p in points:path.append(g.screen(int(p)))
			if special:g.draw_polyline(path,DARK,6)
			g.draw_polyline(path,color,3 if special else 2)
			if special:
				g.draw_circle(path[0],6,DARK)
				g.draw_circle(path[0],4,COOL)
				g.draw_rect(Rect2(path[-1]-Vector2(7,7),Vector2(14,14)),DARK)
				g.draw_rect(Rect2(path[-1]-Vector2(5,5),Vector2(10,10)),WHEAT)
