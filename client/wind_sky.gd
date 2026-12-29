extends RefCounted
const S=preload("res://path_signs.gd")
const COLORS={"#":"142b39","w":"fffad5","y":"ffe38c","o":"ed9965","r":"d85a39","b":"6cdccc","s":"267988"}
const PAPER=[
 ".........##.....",
 ".......##yw#....",
 ".....##ywww#....",
 "...##bb#yww#....",
 "..#w#bbb#yw#....",
 "...#wo#bbyy#....",
 "....#wo##bbb#...",
 ".....#yrw#ss#...",
 ".....##rrrw##...",
 "....o..###yy#...",
 "...y..r...###...",
 "...r..y.........",
 "....y..o........",
 "...o..y.........",
 "..r..o..........",
 ".r..r..........."
]
var texture
var manual=false
var flight={}
var stamp=""
var compare_area=Rect2()

func icon():
	if texture:return texture
	var image=Image.create(16,16,false,Image.FORMAT_RGBA8)
	for y in 16:
		for x in 16:
			var k=PAPER[y][x]
			if COLORS.has(k):image.set_pixel(x,y,Color(COLORS[k]))
	texture=ImageTexture.create_from_image(image)
	return texture

func kite(g,p,s,opacity=1.0):
	g.draw_texture_rect(icon(),Rect2((p-Vector2.ONE*s/2.0).round(),Vector2.ONE*s),false,Color(1,1,1,opacity))

func location(g,d,_mode,where,radius):
	if int(d.p)!=where:return
	var end=g.screen(where)
	var top=g.get_viewport_rect().size
	var start=g.screen(int(d.book.p))
	var rad=radius*16*g.zoom
	var ink=S.RED if d.drop.get("error") else S.MINT
	g.draw_circle(end,rad,Color(ink,0.075))
	g.draw_arc(end,rad,0,TAU,94,S.SHADOW,5)
	g.draw_arc(end,rad,0,TAU,94,ink,2.4)
	if start.distance_to(end)>36:
		var steps=clampi(int(start.distance_to(end)/15),2,120)
		for j in steps:
			var v=arc(start,end,float(j)/steps)
			g.draw_circle(v,3.9,S.SHADOW)
			g.draw_circle(v,2.4,S.GOLD)
		if start.x>45 and start.x<top.x-432 and start.y>138 and start.y<top.y-169:
			kite(g,start-Vector2(0,35),52)
	for p in d.drop.get("places",[]):
		var v=g.screen(p)
		g.draw_arc(v,19,0,TAU,36,S.SHADOW,5)
		g.draw_arc(v,19,0,TAU,36,S.GOLD,2.8)
		var at=v-Vector2(0,26)
		kite(g,at,29)
	if not d.drop.get("error"):
		var pos=Vector2(clampf(end.x-139,180,top.x-723),clampf(end.y+rad+15,190,top.y-210))
		S.slab(g,Rect2(pos,Vector2(278,46)),S.GOLD)
		kite(g,pos+Vector2(27,23),33)
		S.caption(g,pos+Vector2(38,30),221,"风能把手稿带给 %d 人"%d.drop.n,18,S.IVORY)

func arc(a,b,t):
	return a.lerp(b,t)-Vector2(0.0,sin(PI*t)*clampf(a.distance_to(b)*0.35,45,155))

func notice(g,e):
	if e.type!="omen" or e.get("detail",{}).get("kind","")!="wind":return false
	if g.past:return true
	var k=str(g.world)+"-"+str(e.seq)
	if k==stamp:return true
	stamp=k
	var q=e.detail
	flight={"start":int(q.start),"items":q.places,"p":int(e.p),"age":0.0,"title":q.title}
	return true

func update(g,dt):
	if not flight or manual:return
	flight.age+=dt
	if g.past or flight.age>3.6:flight={}
	g.queue_redraw()

func paint(g):
	if not flight or g.past:return
	var origin=g.screen(flight.start)
	var goal=g.screen(flight.p)
	var top=g.get_viewport_rect().size
	origin=origin.clamp(Vector2(97,259),top-Vector2(113,172))
	for i in flight.items.size():
		var end=g.screen(flight.items[i])
		var t=clampf((flight.age-0.065*i)/1.65,0.0,1.0)
		var side=Vector2((i-2.5)*25,-7.0*i)*sin(PI*t)
		var loc=arc(origin,end,t)+side
		if t>0.0 and t<1.0:
			for j in 6:
				var u=t-0.017*(j+1)
				if u>0:g.draw_circle(arc(origin,end,u)+side,3.0-j*0.35,Color("fff5bc"))
		if t>=1.0:
			var u=clampf(flight.age-1.65-0.065*i,0.0,1.0)
			g.draw_arc(end,12+36*u,0,TAU,40,Color(S.GOLD,1-u),4)
			loc.y-=22.0*u
		if t>0.0:kite(g,loc,60-24*t,clampf(3.5-flight.age,0,1))
	if flight.age>1.8 and goal.x>150 and goal.x<top.x-185:
		S.mark(g,flight.p,"《"+flight.title.left(9)+"》到了",S.GOLD)

func fit(g,c):
	var a=Vector2(255,255)
	var b=Vector2.ZERO
	for track in [c.left,c.right]:
		for x in track:
			if x[0]>=0:
				var pt=g.pos_of(x[0])
				a=a.min(pt)
				b=b.max(pt)
	var r=g.get_viewport_rect().size
	var avail=Rect2(191,221,maxf(155,r.x-692),maxf(101,r.y-588))
	g.follow=false
	g.zoom=clampf(minf(avail.size.x/(16*maxf(1,b.x-a.x)),avail.size.y/(16*maxf(1,b.y-a.y))),0.42,3.35)
	g.focus_pt=(a+b)*.5+(r*.5-avail.get_center())/(g.zoom*16)
	g.render()

func trail(g,q,hour,ink,offset,dashed):
	var a=null
	for i in range(hour+1):
		if q[i][0]<0:break
		var b=g.screen(q[i][0])+offset
		if a!=null and a!=b:
			if dashed:
				g.draw_dashed_line(a,b,S.SHADOW,7,9)
				g.draw_dashed_line(a,b,ink,4,9)
			else:
				g.draw_line(a,b,S.SHADOW,7)
				g.draw_line(a,b,ink,4)
		a=b
	if a==null:return
	g.draw_circle(a,13,S.SHADOW)
	g.draw_circle(a,10,ink)
	g.draw_circle(a,5,Color("fff5dd"))

func illustrate(g,c,hour):
	var f=g.futures
	var screen=g.get_viewport_rect().size
	var width=clampf(screen.x-714,481,712)
	var a=Vector2(roundf((screen.x-width-240)*.5),screen.y-304)
	trail(g,c.left,hour,S.BLUE,Vector2(-7,-9),true)
	trail(g,c.right,hour,S.GOLD,Vector2(7,9),false)
	var left=c.left[hour]
	var right=c.right[hour]
	if left[0]>=0 and right[0]>=0 and (left[1]!=right[1] or left[0]!=right[0]):
		var l=g.screen(left[0])+Vector2(-7,-9)
		var r=g.screen(right[0])+Vector2(7,9)
		action_pin(g,l,left[1],S.BLUE,l.x<=r.x,a.y)
		action_pin(g,r,right[1],S.GOLD,l.x>r.x,a.y)
	compare_area=Rect2(a,Vector2(width,167))
	S.slab(g,compare_area,Color("637d94"),"102638fc")
	S.caption(g,a+Vector2(0,27),width,"%s   ·   第 %d 小时的足迹    /    底图为当前河谷"%[c.name,hour],17,S.IVORY)
	g.draw_rect(Rect2(a+Vector2(width/2,41),Vector2(1,72)),Color("435f75"))
	for i in 2:
		var row=[c.left,c.right][i][hour]
		var x=a+Vector2(i*width*.5,0)
		var side="寄出" if i else "不寄"
		var real=f.last and bool(f.last.cast)==bool(i)
		var ink=S.GOLD if i else S.BLUE
		S.caption(g,x+Vector2(0,54),width*.5,("实况" if real else "试算")+"  ·  "+side,16,ink)
		S.caption(g,x+Vector2(0,84),width*.5,str(row[1]).left(11),22,S.IVORY)
		var what=("饱食 %d"%row[3]) if row[0]>=0 else "本次生命结束"
		S.caption(g,x+Vector2(0,107),width*.5,what,16,ink)
	for j in range(c.end+1):
		var p=a+Vector2(24+(width-48)*j/maxi(1,c.end),130)
		g.draw_circle(p,6 if j==hour else 3,S.GOLD if j==hour else S.MINT if j==c.split else Color("618092"))
		if j%6==0:S.caption(g,p+Vector2(-23,25),46,str(j)+" 时",14,S.FADE)

func action_pin(g,center,job,ink,on_left,stop_y):
	var width=clampf(g.ui_font.get_string_size(job,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x+30,82,220)
	var limit=g.get_viewport_rect().size.x-442
	var off=-1 if on_left else 1
	var start=center+Vector2(12*off,0)
	var origin=Vector2(center.x-width-32 if on_left else center.x+32,clampf(center.y-19,241,stop_y-43))
	if origin.x<124 or origin.x+width>limit:return
	var end=origin+Vector2(width if on_left else 0,19)
	g.draw_line(start,end,S.SHADOW,6)
	g.draw_line(start,end,ink,2)
	S.slab(g,Rect2(origin,Vector2(width,38)),ink,"10283afc",8)
	S.caption(g,origin+Vector2(0,26),width,job,18,ink)

func tap(g,where):
	if not compare_area.has_point(where):return false
	if where.y>=compare_area.position.y+111:
		var t=(where.x-compare_area.position.x-24)/(compare_area.size.x-48)
		g.wind.to_hour(g,roundi(t*g.wind.open_case.end))
	return true
