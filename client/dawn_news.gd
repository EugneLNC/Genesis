extends RefCounted
# One item tied to the actual map. A single point is a breadcrumb into
# the last 24 hours, not a label on a villager who has since moved away.
const S=preload("res://path_signs.gd")
var hit=Rect2()
var chosen={}
var hour=-1

func active(g):
	return g.dawn.active() and g.page==g.dawn.PAGE and g.dawn.display=="home" and g.card.visible and not g.past

func open(g):
	chosen={}
	hit=Rect2()
	hour=int(g.state.t)
	var line=g.state.get("bulletin")
	if not line or not g.rivers.active() or not g.status.get("paused"):return
	if not line.get("who") or not line.get("life") or not line.get("p") or hour-int(line.t)>24 or hour<int(line.t):return
	for a in g.state.people:
		if a[0]!=line.who or a[2]!="human" or a[6]!=line.life:continue
		chosen={"at":line.t,"p":line.p,"name":a[3],"who":line.who,"life":line.life,"title":line.title}
		g.dawn.focus(g,line.p,2.66,39)
		return

func current(g):
	return active(g) and chosen and int(g.state.t)==hour and g.status.paused

func draw(g):
	hit=Rect2()
	if not current(g):return
	var h=g.get_viewport_rect().size
	if h.x<1110 or h.y<665:return
	var x=chosen
	S.mark(g,x.p,"%d 小时前  ·  %s在这里"%[hour-x.at,x.name] if hour>x.at else x.name+"在这里",S.GOLD,0,31)
	var width=clampf(h.x-670,430,624)
	var center=(h.x-251)/2
	hit=Rect2(Vector2(floorf(center-width/2),h.y-259),Vector2(width,115))
	var box=hit.position
	S.slab(g,hit,S.GOLD,"12283cf5",14)
	S.caption(g,box+Vector2(0,31),width,"村里传来的消息    ·    "+g.book.stamp(x.at),16,S.MINT)
	S.caption(g,box+Vector2(0,66),width,x.name+"   ·   "+x.title.left(16),23,S.IVORY)
	S.caption(g,box+Vector2(0,97),width,"回到昨天，跟着"+x.name+"走一天    ›",18,S.GOLD)

func tap(g,point):
	if not current(g):return false
	if (hit.size.x and hit.has_point(point)) or g.screen(chosen.p).distance_to(point)<=35:
		g.daybook.request(g,chosen.who,chosen.life)
		return true
	return false

func summary(g):
	var pop=g.state.get("population")
	if not pop or not pop.get("trend"):return
	var first=pop.trend[0]
	var age=int(g.state.t)-int(first[0])
	if first.size()<6 or age<24:return
	var time="%d 天前"%int(age/24) if age%24==0 else "%d 小时前"%age
	var text=time+"谷里有 %d 人，仓里有 %d 份粮。如今有 %d 人，存粮 %d 份。"%[first[1],first[5],pop.human,pop.stock]
	if pop.hungry:text+="还有 %d 人挨饿。"%pop.hungry
	g.line(text,S.IVORY,16)
