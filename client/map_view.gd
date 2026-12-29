extends RefCounted

# Camera, hit tests and decorations are local to a view. Never write to a
# received frame. In particular, a crowd is independent of a service queue.
const DETAIL=2.18
const REGION=.77
const INK=Color("132839")
const CREAM=Color("fff3cf")
const HONEY=Color("ffce70")
const KIND={6:"粮仓",7:"民居",8:"工地"}
const LEVELS=["全境","聚落","近观"]
const TONES=[Color("d2b679"),Color("e4c28b"),Color("e6dfc4")]
const Strips=preload("res://batch_strips.gd")
const Cards=preload("res://batch_cards.gd")
const ANIMALS={"sprout":22,"wolf":23,"deer":24}
const LINKS=[1,256]
const SIDES=[-1,1]
const TIERS={"城市":200000,"村落":100000}
var road_paint=[]
var titled=[]
var signage={}
var cells={}
var walk_plan=null
var only_humans=true
var occupants={}
var buildings={}
var groups=[]
var tags=[]
var roads={}
var paths=[]
var ruts=PackedVector2Array()
var stones=PackedVector2Array()
var queues={}
var sites={}
var queue_hits=[]
var landmarks={}
var place_names={}
var display_buttons=[]
var shown=-1

# Index static jobs when the reader thread decodes an hour. Only the camera
# decides what to draw, independently of the simulation clock and actor plans.
var field_bins={}
var pen_bins={}
var post_bins={}
var crowd_bins={}
var drawn_fields=[]
var drawn_pens=[]
var drawn_posts=[]
var drawn_crowds=[]
var region_key=Rect2i()

func index_at(bins,p,item):
	var key=(p>>4)&15 | (p>>12)<<4
	if not bins.has(key):bins[key]=[]
	bins[key].append(item)

func gather(g):
	var region=Rect2(-g.land.position/g.land.scale,g.get_viewport_rect().size/g.land.scale).grow(150/g.zoom)
	var bounds=Rect2i(Vector2i((region.position/256).floor()),Vector2i((region.size/256).ceil())+Vector2i.ONE)
	if region_key==bounds:return
	region_key=bounds
	drawn_fields.clear()
	drawn_pens.clear()
	drawn_posts.clear()
	drawn_crowds.clear()
	for y in range(maxi(0,bounds.position.y),mini(16,bounds.end.y)):
		for x in range(maxi(0,bounds.position.x),mini(16,bounds.end.x)):
			var k=y*16+x
			if field_bins.has(k):drawn_fields.append_array(field_bins[k])
			if pen_bins.has(k):drawn_pens.append_array(pen_bins[k])
			if post_bins.has(k):drawn_posts.append_array(post_bins[k])
			if crowd_bins.has(k):drawn_crowds.append_array(crowd_bins[k])

static func level(zoom):
	return 2 if zoom>=DETAIL else 1 if zoom>=REGION else 0

func controls(g,z):
	for i in [2,1,0]:
		var index=i
		var b=g.button(z,LEVELS[index],func():set_level(g,index),0,1)
		b.add_theme_font_size_override("font_size",14)
		b.custom_minimum_size.y=30
		b.tooltip_text=["从高处看聚落和城邦","查看住宅、农牧和交通","走近看居民与街巷"][index]
		display_buttons.push_front(b)
	update_controls(g)

func update_controls(g):
	var current=level(g.zoom)
	if shown==current or display_buttons.is_empty():return
	shown=current
	for i in 3:
		var b=display_buttons[i]
		b.add_theme_color_override("font_color",HONEY if i==current else Color("bfd5db"))
		b.add_theme_stylebox_override("normal",g.style("304c62" if i==current else "00000000","927848" if i==current else "00000000",7,2))

func set_level(g,index):
	g.follow=false
	g.zoom=[.237,1.48,4.8][index]
	if index==0:g.focus_pt=Vector2(128,128)
	elif g.point>=0:g.focus_pt=g.pos_of(g.point)
	g.render()

func update(s):
	walk_plan=null
	only_humans=true
	field_bins.clear()
	pen_bins.clear()
	crowd_bins.clear()
	post_bins.clear()
	region_key=Rect2i()
	occupants.clear()
	cells.clear()
	buildings.clear()
	landmarks.clear()
	place_names.clear()
	tags.clear()
	queue_hits.clear()
	for a in s.people:
		if a[2]!="human":only_humans=false
		var p=int(a[1])
		if not occupants.has(p):occupants[p]=[]
		occupants[p].append(int(a[0]))
	for p in occupants:
		var ids=occupants[p]
		if ids.size()<2:continue
		if ids.size()>4:index_at(crowd_bins,p,p)
		for i in ids.size():cells[ids[i]]=[i,ids.size()]
	for key in s.changes:
		var obj=int(s.changes[key])>>3
		if KIND.has(obj):
			buildings[int(key)]=obj
			place_names[int(key)]=KIND[obj]
	if s.has("farm"):
		for f in s.farm.fields:
			place_names[int(f[0])]="麦田" if f[1]=="wheat" else "豆田"
			index_at(field_bins,int(f[0]),f)
		for pen in s.farm.pens:
			index_at(pen_bins,int(pen[0]),pen)
			for dx in [-1,0,1]:
				for dy in [-256,0,256]:
					place_names[int(pen[0])+dx+dy]="羊圈" if pen[1]=="sheep" else "鸡舍"
	var society=s.get("society")
	groups=[]
	signage.clear()
	titled.clear()
	if society:
		for country in society.get("nations",[]):landmarks[int(country.capital)]=country.name
		# A dense map can have hundreds of villages but few different
		# population counts. Rank once and only sort ties that need it.
		var by_rank={}
		for group in society.groups:
			var score=rank(group)
			if not by_rank.has(score):by_rank[score]=[]
			by_rank[score].append(group)
		var scores=by_rank.keys()
		scores.sort()
		scores.reverse()
		for score in scores:
			var same:Array=by_rank[score]
			for i in range(1,same.size()):
				if same[i-1].id>same[i].id:
					same.sort_custom(func(a,b):return a.id<b.id)
					break
			groups.append_array(same)
	for group in groups:
		if groups.size()<=5 or group.get("tier","营地")!="营地" or landmarks.has(int(group.id)):titled.append(group)
	roads.clear()
	road_paint.clear()
	paths.clear()
	ruts.clear()
	stones.clear()
	queues.clear()
	sites.clear()
	var traffic=s.get("traffic",{})
	if not traffic:return
	for r in traffic.get("roads",[]):
		roads[int(r[0])]=int(r[1])
	for p in s.get("river",{}).get("roads",[]):roads[int(p)]=2
	batch_roads()
	for row in traffic.get("queues",[]):
		if row[1]>0:queues[int(row[0])]=row
	for item in traffic.get("sites",[]):
		var p=int(item[0])
		sites[p]=item
		if not buildings.has(p):index_at(post_bins,p,p)
		place_names[p]={"store":"粮仓","bridge":"桥头","market":"集市","gate":"城门"}.get(item[1],"通行点")

func rank(a):
	return (300000 if landmarks.has(int(a.id)) else 0)+TIERS.get(a.get("tier",""),0)+a.n

func tiny_house(g,pos,idx,scale_px):
	g.draw_texture_rect_region(g.land.atlas,Rect2((pos-Vector2(16,18)*scale_px).round(),Vector2.ONE*32*scale_px),g.land.region(idx))

# Draw at most two batches per road grade. Positions remain in world space
# through camera moves and zooms. Do not store this cache in a saved frame.
func batch_roads():
	if roads.is_empty():return
	var strips:Array[Strips]=[Strips.new(),Strips.new(),Strips.new(),Strips.new(),Strips.new()]
	for p:int in roads:
		var tier:int=clampi(roads[p]-1,0,2)
		var at=Vector2((p&255)*16+8,(p>>8)*16+8)
		var occupied:bool=buildings.has(p)
		if not occupied:
			var end=Vector2(1.5+tier*.7,0)
			strips[tier].segment(at-end,at+end)
		for d:int in LINKS:
			var q:int=p+d
			if d==1 and (p&255)==255:continue
			if not roads.has(q):continue
			var direction=Vector2(16,0) if d==1 else Vector2(0,16)
			var low:int=clampi(mini(roads[q]-1,tier),0,2)
			strips[low].segment(at+direction*(.39 if occupied else 0.0),at+direction*(.61 if buildings.has(q) else 1.0))
			var across=Vector2(0,1) if d==1 else Vector2(1,0)
			var middle=at+direction*.5
			if low==2:
				strips[4].segment(middle-across*2.5,middle+across*2.5)
				strips[4].segment(middle+across,middle+across+direction*.16)
			elif low==1:
				for side:int in SIDES:
					strips[3].segment(middle+across*side-direction*.11,middle+across*side+direction*.11)
	for i in 3:paths.append(strips[i].line)
	ruts=strips[3].line
	stones=strips[4].line
	if roads.size()>=96:
		var longest:int=0
		for strip in strips:longest=maxi(longest,strip.line.size())
		var layout:PackedInt32Array=Strips.indices(longest>>1)
		for i in 3:strips[i].pack(layout,TONES[i],3+i*1.4,4.2+i*1.4)
		strips[3].pack(layout,Color("b98e60"),.67)
		strips[4].pack(layout,Color("b9ad96"),.62)
		road_paint=strips

func roads_on(canvas,detail):
	if road_paint:
		var target:RID=canvas.get_canvas_item()
		for i in 3:road_paint[i].paint(target,true)
		for i in (5 if detail else 3):road_paint[i].paint(target,false)
		return
	for i in paths.size():
		if paths[i].size():canvas.draw_multiline(paths[i],Color("8a6b45"),4.2+i*1.4)
	for i in paths.size():
		if paths[i].size():canvas.draw_multiline(paths[i],TONES[i],3+i*1.4)
	if detail:
		if ruts.size():canvas.draw_multiline(ruts,Color("b98e60"),.67)
		if stones.size():canvas.draw_multiline(stones,Color("b9ad96"),.62)

func background(g,box):
	gather(g)
	var z:float=g.zoom
	if level(z)==0:
		if not g.land.overview:return
		g.draw_rect(g.get_viewport_rect(),g.land.shades[0])
		g.draw_texture_rect(g.land.overview,Rect2(g.land.position,Vector2.ONE*4096*z),false)
		var deck:Cards=g.land.deck if buildings.size()>=96 else null
		if deck:deck.begin(g.get_canvas_item(),false)
		var offset_px:Vector2=g.land.position
		var side:Vector2=Vector2.ONE*roundf(z*16)
		var half:Vector2=side*.5
		for p:int in buildings:
			var pos:Vector2=offset_px+Vector2((p&255)*16+8,(p>>8)*16+8)*z
			if not box.has_point(pos):continue
			if buildings[p]==8:
				if deck:
					var scale_px:float=z*1.09
					deck.stamp((pos-Vector2(16,18)*scale_px).round(),Vector2.ONE*32*scale_px,31)
				else:tiny_house(g,pos,31,z*1.09)
			else:
				var at:Vector2=(pos-half).round()
				if deck:deck.stamp(at,side,g.land.parcel(p,buildings[p]==6))
				else:g.draw_texture_rect_region(g.land.lots,Rect2(at,side),g.land.VillageArt.sprite(g.land.seed_num,p,buildings[p]==6))
		if deck:deck.flush()
		if not paths.is_empty():
			g.draw_set_transform(g.land.position,0,g.land.scale)
			roads_on(g,false)
			g.draw_set_transform(Vector2.ZERO)
	for p in drawn_posts:
		var at=g.screen(p)
		if not box.has_point(at) or buildings.has(p):continue
		var kind=sites[p][1]
		if kind=="bridge":
			if not g.land.zones.is_empty():
				g.land.river_art.draw_pass(g,at,z,p)
				continue
			var axis=Vector2(1,0) if roads.has(p-1) or roads.has(p+1) else Vector2(0,1)
			var cross=Vector2(axis.y,axis.x)
			g.draw_line(at-axis*8*z,at+axis*8*z,Color("64432b"),11*z)
			for i in [-6,-3,0,3,6]:
				var mid=at+axis*i*z
				g.draw_line(mid-cross*4*z,mid+cross*4*z,Color("e8ae62"),2*z)
		elif kind=="market":
			g.draw_rect(Rect2(at-Vector2(7,6)*z,Vector2(14,10)*z),Color("784c36"))
			for i in 5:
				g.draw_rect(Rect2(at+Vector2(i*3-7,-7)*z,Vector2(3,6)*z),CREAM if i%2 else Color("d75b3f"))
		elif kind=="gate":
			for d in [-5,5]:
				g.draw_rect(Rect2(at+Vector2(d-2,-6)*z,Vector2(4,11)*z),Color("685d52"))
			g.draw_rect(Rect2(at-Vector2(8,8)*z,Vector2(16,4)*z),Color("a78a64"))

func offset(g,id,p):
	# Preserve simulated positions. Fan the first few figures out only inside
	# the same tile. A stable count opens the complete roster on crowded tiles.
	var layout=cells.get(id)
	var door=buildings.has(int(p))
	var base=Vector2(0,5 if door else 0)
	if not layout:return base*g.zoom
	var i=layout[0]%4
	var side=3.1 if i%2==1 else -3.1
	var height=(2.6 if i>=2 else -2.6) if layout[1]>2 else 0.0
	if door:return Vector2(side,6 if i<2 else 2)*g.zoom
	return Vector2(side,height)*g.zoom

func actor_point(g,id,r):
	var at=g.screen(r[1]).lerp(g.screen(r[2]),g.motion)
	if r[0][2]!="human":return at.round()
	return (at+offset(g,id,r[2])*(g.motion if r[1]!=r[2] else 1.0)).round()

func skip(g,id,row):
	if id==g.selected or g.state.get("scene"):return false
	if g.zoom<REGION and not groups.is_empty():return true
	if g.motion<.7 and row[1]!=row[2]:return false
	return cells.has(id) and cells[id][0]>=(4 if g.zoom>=DETAIL else 2)

# Preserve the exact order around selection rings, name text, casts and
# custom animated species. Small groups also keep this direct painter.
func individual(g,id,row,loc):
	var a=row[0]
	var unit=g.zoom*((.51 if g.rivers.active() else .40) if a[2]=="human" else .50 if a[2] in ["deer","wolf"] else .71)
	var size=Vector2.ONE*32*unit
	var offset=Vector2(16,18)*unit
	if g.state.get("scene") and g.state.t<=g.state.scene.end and g.state.scene.cast.has(a[3]) and g.selected!=id:
		var above=loc-Vector2(0,unit*12+7)
		var width=16*a[3].length()+12
		g.draw_rect(Rect2(above-Vector2(width/2,15),Vector2(width,20)),Color("152c3fd9"))
		g.draw_string(g.ui_font,above-Vector2(width/2,0),a[3],HORIZONTAL_ALIGNMENT_CENTER,width,14,g.GOLD if id==1 else g.LIGHT)
	if g.selected==id:
		g.draw_arc(loc+Vector2(0,unit*2),maxf(7,10*unit),0,TAU,32,g.GOLD,2)
		var anchor=loc-Vector2(48,maxf(14,unit*14))
		g.draw_string_outline(g.ui_font,anchor,a[3],HORIZONTAL_ALIGNMENT_CENTER,96,17,4,Color("14283b"))
		g.draw_string(g.ui_font,anchor,a[3],HORIZONTAL_ALIGNMENT_CENTER,96,17,g.LIGHT)
	var idx=16+id%6 if a[2]=="human" else {"sprout":22,"wolf":23,"deer":24}.get(a[2],22)
	var bob=unit if g.motion<1 and row[1]!=row[2] and g.motion>0.2 and g.motion<0.65 else 0.0
	if g.state.get("species",{}).has(a[2]):
		if a[5]=="飞掠":
			g.draw_circle(loc,3.0*g.zoom,Color("39343177"))
			loc.y-=g.zoom*(3+5*sin(g.motion*PI))
		g.draw_texture_rect(g.critter(g.state.species[a[2]]),Rect2(loc-Vector2(6,7)*g.zoom-Vector2(0,bob),Vector2.ONE*12*g.zoom),false)
	else:g.draw_texture_rect_region(g.land.atlas,Rect2((loc-offset-Vector2(0,bob)).round(),size.round()),g.land.region(idx))
	if a.size()>7 and a[7]>0 and g.zoom>=DETAIL:
		var handle=loc+Vector2(5,-4)*unit-Vector2(0,bob)
		var blade=Color("bde9fb") if a[7]==2 else Color("ffbc57")
		g.draw_rect(Rect2(handle-Vector2(1,1)*unit,Vector2(3,9)*unit),Color("3a2c28"))
		g.draw_rect(Rect2(handle,Vector2(1,7)*unit),Color("de894b"))
		g.draw_rect(Rect2(handle+Vector2(-1,-1)*unit,Vector2(5,4)*unit),Color("423943"))
		g.draw_rect(Rect2(handle,Vector2(3,2)*unit),blade)
		g.draw_rect(Rect2(handle+Vector2(3,-1)*unit,Vector2(1,4)*unit),blade.lightened(.3))
	if a[4]>0:g.draw_rect(Rect2(loc+Vector2(-3,6)*unit,Vector2(6*unit,maxf(1,unit))),g.clan_color(a[4]))

func draw_actors(g,box:Rect2,ids:Array):
	if g.land.walkers and g.land.walkers.draw(g,self,box,ids):return
	if ids.is_empty():return
	var who:Dictionary=g.origin
	var chosen:int=g.selected
	var z:float=g.zoom
	var scene=g.state.get("scene")
	if not scene and z<REGION and not groups.is_empty():
		if chosen>0 and who.has(chosen) and ids.has(chosen):
			var row=who[chosen]
			var loc:Vector2=actor_point(g,chosen,row)
			if box.has_point(loc):individual(g,chosen,row,loc)
		return
	var deck:Cards=g.land.deck
	if not deck or scene or ids.size()<96:
		for id in ids:
			var row=who[id]
			if skip(g,id,row):continue
			var loc:Vector2=actor_point(g,id,row)
			if box.has_point(loc):individual(g,id,row,loc)
		return
	var species:Dictionary=g.state.get("species",{})
	var t:float=g.motion
	var up:bool=t>.2 and t<.65
	var limit:int=4 if z>=DETAIL else 2
	var origin:Vector2=g.land.position
	var person:float=z*(.51 if g.rivers.active() else .40)
	var shift:Vector2=Vector2(16,18)*person
	var body:Vector2=(Vector2.ONE*32*person).round()
	var flag_pos:Vector2=Vector2(-3,6)*person
	var flag_size:=Vector2(6*person,maxf(1,person))
	var colors:Array=g.CLAN_COLORS
	var edge:Rect2=box.grow(7*z+1)
	deck.begin(g.get_canvas_item(),true)
	for id:int in ids:
		var row:Array=who[id]
		var start:int=row[1]
		var end:int=row[2]
		var moving:bool=start!=end
		var loc:Vector2=origin+Vector2((end&255)*16+8,(end>>8)*16+8)*z
		if moving:loc=(origin+Vector2((start&255)*16+8,(start>>8)*16+8)*z).lerp(loc,t)
		# Account for the largest possible door/crowd offset before doing
		# the final rounded point test. The click test uses the same point.
		if not edge.has_point(loc):continue
		var layout=cells.get(id)
		if id!=chosen and layout and layout[0]>=limit and (t>=.7 or not moving):continue
		var a:Array=row[0]
		var human:bool=a[2]=="human"
		if human and (layout or buildings.has(end)):
			loc+=offset(g,id,end)*(t if moving else 1.)
		loc=loc.round()
		if not box.has_point(loc):continue
		if id==chosen or species.has(a[2]):
			deck.flush()
			individual(g,id,row,loc)
			continue
		var unit:float=person if human else z*(.50 if a[2]=="deer" or a[2]=="wolf" else .71)
		var bob:float=unit if up and moving else 0.
		if human:deck.stamp((loc-shift-Vector2(0,bob)).round(),body,16+id%6)
		else:deck.stamp((loc-Vector2(16,18)*unit-Vector2(0,bob)).round(),(Vector2.ONE*32*unit).round(),ANIMALS.get(a[2],22))
		if z>=DETAIL and a.size()>7 and a[7]>0:
			var handle:Vector2=loc+Vector2(5,-4)*unit-Vector2(0,bob)
			var blade:Color=Color("bde9fb") if a[7]==2 else Color("ffbc57")
			deck.bar(handle-Vector2(1,1)*unit,Vector2(3,9)*unit,Color("3a2c28"))
			deck.bar(handle,Vector2(1,7)*unit,Color("de894b"))
			deck.bar(handle+Vector2(-1,-1)*unit,Vector2(5,4)*unit,Color("423943"))
			deck.bar(handle,Vector2(3,2)*unit,blade)
			deck.bar(handle+Vector2(3,-1)*unit,Vector2(1,4)*unit,blade.lightened(.3))
		if a[4]>0:
			var color:Color=colors[(int(a[4])-1)%colors.size()]
			if human:deck.bar(loc+flag_pos,flag_size,color)
			else:deck.bar(loc+Vector2(-3,6)*unit,Vector2(6*unit,maxf(1,unit)),color)
		if deck.xy.size()>=32768:deck.flush()
	deck.flush()

func badge(g,box,label,color):
	g.draw_rect(box.grow(1),Color("273742a8"))
	g.draw_rect(box,INK)
	g.draw_rect(Rect2(box.position,Vector2(3,box.size.y)),color)
	g.draw_string(g.ui_font,box.position+Vector2(4,box.size.y*.5+5),label,HORIZONTAL_ALIGNMENT_CENTER,box.size.x-5,14,color)

func foreground(g,view,skip_groups=false):
	tags.clear()
	queue_hits.clear()
	var z:float=g.zoom
	var taken=[]
	var selected_pos=int(g.origin[g.selected][2]) if g.origin.has(g.selected) else -1
	if z>=DETAIL:
		for p in drawn_crowds:
			var n=occupants[p].size()
			if n<=4 or queues.has(p):continue
			var at=g.screen(p)
			if not view.has_point(at):continue
			var box=Rect2((at+Vector2(-13,8*z+2 if p==selected_pos else -8*z-19)).round(),Vector2(28,19))
			badge(g,box,str(n),CREAM)
			queue_hits.append([box,p])
			taken.append(box)
	if z>=REGION:
		for p in queues:
			var at=g.screen(p)
			if not view.has_point(at):continue
			var q=queues[p]
			var n=int(q[1])
			var wait=int(q[2])
			var color=HONEY if wait<6 else Color("ff9576")
			var caption="等候 %d"%n if z<DETAIL else "%d 人排队 · 最久 %d 时"%[n,wait]
			var size=Vector2(g.ui_font.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+17,21)
			var box=Rect2((at+Vector2(-size.x*.5,8*z+2 if p==selected_pos else -8*z-size.y)).round(),size)
			var full=p==g.point
			if not full:
				for rival in taken:
					if rival.intersects(box):box.size=Vector2.ZERO;break
			if box.size.x==0:
				g.draw_circle(at,3.5,INK)
				g.draw_circle(at,2.5,color)
				continue
			badge(g,box,caption,color)
			queue_hits.append([box,p])
			taken.append(box)
	if skip_groups or g.civic_overlay or z>=DETAIL:return
	var panel:Rect2=g.card.get_global_rect() if g.card.visible else Rect2()
	var center:float=view.get_center().y
	var offset_px:Vector2=g.land.position
	var marks:Cards=g.land.deck if z<REGION and groups.size()>=96 else null
	if marks:marks.begin(g.get_canvas_item(),true)
	# Queue labels have precedence. Expand each exclusion rectangle once.
	for i in taken.size():taken[i]=taken[i].grow(4)
	for group in (groups if z<REGION else titled):
		var p:int=group.p
		var at:Vector2=offset_px+Vector2((p&255)*16+8,(p>>8)*16+8)*z
		if not view.has_point(at):continue
		var city=group.get("tier","营地")
		var capital=landmarks.has(int(group.id))
		var color=g.clan_color(group.id)
		if city=="营地" and not capital and groups.size()>5:
			if marks:
				marks.bar(at-Vector2(2,2),Vector2(5,5),INK)
				marks.bar(at-Vector2(1,1),Vector2(3,3),color)
			elif z<REGION:
				g.draw_rect(Rect2(at-Vector2(2,2),Vector2(5,5)),INK)
				g.draw_rect(Rect2(at-Vector2(1,1),Vector2(3,3)),color)
			continue
		if marks:marks.flush()
		if not signage.has(group.id):
			var title=landmarks.get(int(group.id),group.name)
			var label="%s · %s  %d 人"%[title,"都城" if capital else city,group.n]
			signage[group.id]=[label,Vector2(g.ui_font.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+18,25)]
		var caption:String=signage[group.id][0]
		var size:Vector2=signage[group.id][1]
		for direction:int in SIDES:
			var box=Rect2((at+Vector2(-size.x*.5,-size.y-23 if direction<0 else 18)).round(),size)
			if box.position.y<98 or box.end.y>view.end.y-128 or box.position.x<4 or box.end.x>view.end.x-4:continue
			if box.position.x<92 and absf(box.get_center().y-center)<158:continue
			if box.position.x<184 and box.end.y>view.end.y-198:continue
			if g.card.visible and box.intersects(panel):continue
			var blocked=false
			for rival:Rect2 in taken:
				if rival.intersects(box):blocked=true;break
			if blocked:continue
			g.draw_line(at,at+Vector2(0,direction*24),INK,2)
			g.draw_rect(Rect2(at+Vector2(1,direction*15-3),Vector2(10,7)),color)
			badge(g,box,caption,color if city!="城市" else HONEY)
			tags.append([box,group])
			taken.append(box.grow(4))
			break
	if marks:marks.flush()

func default_page(g):
	return g.page in ["","人物","往昔","此处","粮仓","聚落见闻","通行"]

func hit_marker(g,where):
	if not default_page(g):return false
	for hit in queue_hits:
		if hit[0].has_point(where):
			inspect(g,int(hit[1]),false)
			return true
	for hit in tags:
		if not hit[0].has_point(where):continue
		var group=hit[1]
		g.point=int(group.p)
		g.follow=false
		g.zoom=1.52 if g.zoom<REGION else 3.3
		g.aim_at(g.point)
		g.refresh_coord()
		show_place(g,"聚落见闻")
		g.line("%s · %s"%[group.name,group.get("tier","营地")],g.GOLD,22)
		g.line("第 %d 时    %d 人     仓粮 %d 份"%[g.state.t,group.n,group.stock],g.LIGHT)
		if group.get("basis"):g.note(group.basis)
		if group.get("steward"):g.line("议事人    "+group.steward)
		for country in g.state.society.get("nations",[]):
			if country.id==group.get("nation",0):g.line("所属    "+country.name,g.MINT)
		g.line("部族人口包括在外的成员。")
		g.button(g.body,"查看这里的人和建筑",func():inspect(g,int(group.p),false))
		if not g.past:g.button(g.body,"部落与交往",func():g.open_panel("聚落"))
		return true
	return false

func choose_actor(g,id,life,guiding):
	if not g.origin.has(id) or int(g.origin[id][0][6])!=life:
		g.toast("这位居民已经离开。请在历史回放中查看当时的经历。")
		return
	g.selected=id
	g.point=int(g.origin[id][2])
	g.refresh_coord()
	if g.past:g.inspect_past(id,life)
	else:g.open_panel("引导" if guiding else "人物")
	g.render()

func show_place(g,title):
	g.page="此处" if title!="聚落见闻" else title
	g.clear_body()
	g.card.show()
	g.busy_label.text=title
	g.scroll.scroll_vertical=0
	g.repaint_tabs()
	g.render()

func inspect(g,p,guiding):
	g.point=p
	g.follow=false
	g.refresh_coord()
	var ids=occupants.get(p,[]).duplicate()
	if not guiding:g.selected=0
	var kind=place_names.get(p,"道路" if roads.has(p) else "地块")
	show_place(g,"%s  ·  %d, %d"%[kind,p&255,p>>8])
	g.line("第 %d 时的现场    ·    同格 %d 位"%[g.state.t,ids.size()],g.DIM)
	if g.state.has("river") and not guiding:g.button(g.body,"勘察地形与营造",func():g.rivers.show("地块"))
	if queues.has(p):
		var q=queues[p]
		g.line("排队 %d 人    最久等了 %d 小时"%[q[1],q[2]],g.GOLD)
	if roads.has(p):g.line("路面    "+["小径","土路","大道"][clampi(roads[p]-1,0,2)],g.MINT)
	var traffic=g.state.get("traffic")
	if traffic and traffic.get("roadCount",0)>roads.size():
		g.line("全境有 %d 格路面，地图绘出最常走的 %d 格。"%[traffic.roadCount,roads.size()])
	if not g.past and not guiding:
		if kind=="粮仓":
			g.button(g.body,"查看粮仓账本",func():g.point=p;g.open_panel("粮仓"),0,2)
		elif kind in ["羊圈","鸡舍","麦田","豆田"]:
			g.button(g.body,"查看农牧",func():g.point=p;g.open_panel("农牧"))
		if (sites.has(p) or queues.has(p)) and g.has_method("open_traffic"):
			g.button(g.body,"排队与收据",func():g.open_traffic(p))
		if kind=="民居":g.line("在场的人也可能只是路过。")
	elif g.past and kind=="粮仓":
		g.line("回放保留了粮仓的位置。返回实况后可查当前账本。")
	if not guiding and (not g.past or g.state.get("complete",false)):
		if g.past and (sites.has(p) or queues.has(p)):
			g.button(g.body,"查看当时的排队与收据",func():g.open_traffic(p))
		elif roads.has(p) and not sites.has(p) and not queues.has(p):
			g.button(g.body,"查看路面足迹",func():g.open_traffic(p))
	if g.zoom<DETAIL:
		g.button(g.body,"放大到这里",func():g.point=p;g.zoom=3.8;g.aim_at(p))
	if not ids.is_empty():
		g.line("选择传话对象" if guiding else "点击查看这位居民",g.MINT)
		for id in ids:
			var a=g.origin[id][0]
			var life=int(a[6])
			var person=id
			var item=g.button(g.body,"%s  #%d   ·   %s"%[a[3],person,a[5]],func():choose_actor(g,person,life,guiding))
			item.alignment=HORIZONTAL_ALIGNMENT_LEFT
			item.clip_text=true
			item.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
			item.tooltip_text=item.text
	if not g.past:g.button(g.body,"刷新这里的名单",func():inspect(g,p,guiding))
