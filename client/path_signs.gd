extends RefCounted
const GOLD=Color("ffda81")
const MINT=Color("92ebc8")
const FADE=Color("abc7d7")
const IVORY=Color("fff5df")
const BLUE=Color("95dbff")
const RED=Color("ffad8c")
const SHADOW=Color("102638d8")

static func caption(g,at,w,s,size,ink):
	g.draw_string(g.ui_font,at.round(),s,HORIZONTAL_ALIGNMENT_CENTER,w,size,ink)

static func slab(g,rect,ink,back="12283bf5",r=11):
	g.draw_style_box(g.style("10233468","10233438",r,0),Rect2(rect.position+Vector2(1,4),rect.size))
	g.draw_style_box(g.style(back,ink.to_html(),r,0),rect)

static func mark(g,p,label,tint,side=0,radius=26):
	var center=g.screen(int(p)).round()
	var h=g.get_viewport_rect().size
	if center.x<16 or center.y<110 or center.x>h.x-433 or center.y>h.y-120:return
	var r=float(radius)
	g.draw_arc(center,r,0,TAU,48,SHADOW,6)
	g.draw_arc(center,r,0,TAU,48,tint,3)
	g.draw_arc(center,r-4,0,TAU,48,Color("fffbdf99"),1)
	var w=clampf(g.ui_font.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,19).x+39,98,370)
	var left=clampf(center.x-w*.5+side,20,h.x-447-w)
	var pos=Vector2(left,center.y-r-62).round()
	if pos.y<104:return
	var a=center-Vector2(0,r+5)
	g.draw_colored_polygon(PackedVector2Array([a+Vector2(-8,-11),a+Vector2(8,-11),a]),tint)
	slab(g,Rect2(pos,Vector2(w,42)),tint)
	caption(g,pos+Vector2(0,28),w,label,19,IVORY)

static func bars(g,p,w,n,tone):
	var bar=Rect2(p,Vector2(w-57,10))
	g.draw_rect(bar,Color("354e61"))
	bar.size.x=roundf(bar.size.x*clampf(n*.01,0,1))
	g.draw_rect(bar,tone)
	caption(g,p+Vector2(w-55,11),58,"%d%%"%n,16,tone)

static func single(g,b):
	var screen=g.get_viewport_rect().size
	var w=355
	var p=Vector2(roundf((screen.x-350-w)*.5),screen.y-255)
	var tone=Color(b.tone)
	slab(g,Rect2(p,Vector2(w,112)),tone)
	g.draw_texture_rect(g.lessons.token(b.field),Rect2(p+Vector2(14,24),Vector2(62,62)),false)
	caption(g,p+Vector2(76,25),w-90,b.flag,16,tone)
	caption(g,p+Vector2(76,59),w-90,b.what+"   ·   "+b.x.sign,19,IVORY)
	bars(g,p+Vector2(87,79),w-112,b.quality,tone)

static func trio(g,x):
	var h=g.get_viewport_rect().size
	var span=clampf(h.x-658,513,792)
	var gap=11
	var w=floorf((span-gap*2)/3)
	var left=clampf((h.x-328-span)/2,158,h.x-461-span)
	var top=Vector2(floorf(left),h.y-311)
	var gain=x.quality-(x.alone if x.through else x.prior)
	var rows=[
		["没经验   ·   试算",x.formerly,x.prior,x.expected,FADE],
		["靠自己   ·   试算",x.formerHand,x.alone,x.priorQty,BLUE],
		[x.name+"   ·   实况",x.what,x.quality,x.qty,MINT if gain>0 else RED if gain<0 else GOLD]]
	var meal=x.style=="meal"
	for i in 3:
		var p=top+Vector2(i*(w+gap),0)
		var e=rows[i]
		var tone=e[4]
		slab(g,Rect2(p,Vector2(w,178)),tone,"183a43f9" if i==2 and gain>0 else "392b38f9" if i==2 and gain<0 else "12283bf8")
		caption(g,p+Vector2(0,28),w,e[0],17,tone)
		caption(g,p+Vector2(0,61),w,e[1],22,IVORY)
		bars(g,p+Vector2(16,78),w-32,e[2],tone)
		var amount=1 if meal else mini(4,int(e[3]))
		var start=p+Vector2((w-amount*36)*.5,100)
		for j in amount:
			g.draw_texture_rect(g.lessons.token(x.field),Rect2((start+Vector2(j*36,0)).round(),Vector2(36,36)),false)
		caption(g,p+Vector2(0,162),w,("饱食 +%.1f" if meal else "收下 %d 份")%e[3],18,IVORY)
	var tag=Rect2(top+Vector2(floorf(span*.5)-151,-46),Vector2(302,39))
	slab(g,tag,Color("85a2a8"))
	caption(g,tag.position+Vector2(0,26),302,"同一批"+x.sign+"   ·   完好率",17,IVORY)

static func duel(g,x):
	var h=g.get_viewport_rect().size
	var at=Vector2(floorf((h.x-352-606)/2),h.y-305 if x.has("field") else h.y-249)
	var label="换回旧学法" if x.kind=="writer" else "第 %d 稿"%x.compare
	var paired=x.has("field")
	var tone=MINT if x.get("change",1)>0 else RED if x.get("change",1)<0 else GOLD
	var cap="同一批"+x.sign+"   ·   完好率" if paired else "同一刻，他会做什么？"
	var tag=Rect2(at+Vector2(137,-49),Vector2(332,40))
	slab(g,tag,FADE)
	caption(g,tag.position+Vector2(0,27),332,cap,18,IVORY)
	for i in 2:
		var p=at+Vector2(i*314,0)
		var ink=tone if i else BLUE
		var bg="12283bf8" if not i else "392b38f9" if tone==RED else "173740fa"
		slab(g,Rect2(p,Vector2(292,173 if paired else 104)),ink,bg)
		caption(g,p+Vector2(0,33),292,("第 %d 稿  ·  实况"%x.v if paired else "第 %d 稿  ·  当时选择"%x.v) if i else label+"  ·  试算",18,ink)
		caption(g,p+Vector2(0,68 if paired else 76),292,x.after if i else x.before,23,IVORY)
		if not paired:continue
		bars(g,p+Vector2(23,88),242,x.actual if i else x.initial,ink)
		var q=x.qty if i else x.oldQty
		var meal=x.style=="meal"
		var amount=1 if meal else mini(4,int(q))
		for j in amount:
			var pos=Vector2(18+j*32,115)+p
			g.draw_texture_rect(g.lessons.token(x.field),Rect2(pos,Vector2(34,34)),false)
		caption(g,p+Vector2(132,141),149,("饱食 +%.1f" if meal else "收下 %d 份")%q,19,IVORY)

static func compare(g,rows,compact=false):
	var h=g.get_viewport_rect().size
	var span=clampf(h.x-605,515,800)
	var top=Vector2(floorf(clampf((h.x-325-span)*.5,153,h.x-452-span)),h.y-368)
	var w=floorf((span-22)/3)
	var titles=["每次都从头试","凭个人经验","还能互相学"]
	for i in 3:
		var a=rows[i]
		var p=top+Vector2((w+11)*i,0)
		var ink=[FADE,BLUE,MINT][i]
		slab(g,Rect2(p,Vector2(w,220)),ink)
		caption(g,p+Vector2(0,33),w,titles[i],19,ink)
		caption(g,p+Vector2(0,79),w,"%.1f%%"%a.quality,31,IVORY)
		g.draw_rect(Rect2(p+Vector2(17,93),Vector2(w-34,10)),Color("375267"))
		g.draw_rect(Rect2(p+Vector2(17,93),Vector2(roundf((w-34)*a.quality*.01),10)),ink)
		caption(g,p+Vector2(0,129),w,"材料完好率",16,FADE)
		caption(g,p+Vector2(0,172),w,"平均 %.1f 份"%a.stock if compact else "余粮 %d 份"%a.stock,21,GOLD)
		caption(g,p+Vector2(0,199),w,"期末库存" if compact else "村中 %d 人"%a.people,16,IVORY)

static func draw(g,b):
	if b.get("p")!=null:
		mark(g,b.p,b.face,Color(b.tone),0,clampi(int(g.zoom*8.0),22,43))
	if b.get("check"):duel(g,b.check)
	elif b.get("pair"):trio(g,b.x)
	elif b.has("what"):single(g,b)
	elif b.has("rows"):compare(g,b.rows,b.get("average",false))
