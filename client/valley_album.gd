extends RefCounted
const S=preload("res://path_signs.gd")
var turn=0
var expected={}
var tape={}
var pace=0.0
var playing=false
var return_town=0
var expanded=false

func request(g,clan=0,from_town=false):
	turn+=1
	if not g.online:return
	expected={"id":g.world,"fid":int(g.state.fid),"request":turn,"tab":g.page,"serial":g.book.serial,"town":int(clan) if from_town else 0}
	g.send("album",{"request":turn,"clan":int(clan),"fid":expected.fid})

func receive(g,d):
	if expected.is_empty() or d.request!=turn or d.world!=g.world or expected.id!=g.world:return
	if g.page!=expected.tab or g.book.serial!=expected.serial or (g.past and expected.fid!=int(g.state.fid)):return
	if expected.town and g.settlements.watched!=expected.town:return
	if d.get("hint"):
		expected={}
		g.toast(d.hint)
		return
	if d.beats.is_empty():return
	tape=d
	return_town=expected.town
	expected={}
	playing=false
	expanded=false
	g.dawn.begin(g,{},tape.beats,"book")

func update(g,dt):
	if not playing or g.dawn.pending:return
	if g.page!="亲历" or not g.dawn.shown.get("album") or not g.card.visible:
		playing=false
		return
	pace-=dt
	if pace<=0 and g.dawn.step+1<g.dawn.steps.size():g.dawn.advance(g)

func jump(g,i):
	playing=false
	g.dawn.jump(g,i)

func panel(g,b):
	var index=g.dawn.step
	if index+1>=tape.beats.size():playing=false
	pace=6.2
	var nav=g.row(g.body,3)
	g.rivers.small(nav,"暂停翻页" if playing else "自动翻页" if index+1<tape.beats.size() else "从头再看",func():
		playing=not playing
		if index+1>=tape.beats.size():g.dawn.jump(g,0)
		else:g.dawn.present(g),107,1)
	g.rivers.small(nav,"看最初" if index else "看到最后",func():jump(g,0 if index else tape.beats.size()-1),105)
	if b.get("detail"):
		g.rivers.small(nav,"收起" if expanded else "读一笔",func():
			playing=false
			expanded=not expanded
			g.dawn.present(g),86)
	if expanded and b.get("detail"):
		g.line(g.book.stamp(b.detail.t)+"    "+b.detail.title,S.GOLD,16)
		g.note(b.detail.body)
	g.line("翻到这一页    ·    同一个地点",S.FADE,15)
	var strip=g.row(g.body,3)
	for i in tape.beats.size():
		var entry=tape.beats[i]
		var button=g.rivers.small(strip,str(i+1),func():jump(g,i),35,2 if index==i else 0)
		button.tooltip_text=g.book.stamp(entry.t)
	g.line("各地合计按日记录，伤亡和撞击时加记。线条连接已记录的时刻。",S.FADE,14)

func chart(g,at,w,title,ink,rows,slot,unit):
	var last=rows.back()
	var left=at.x+16
	var right=at.x+w-16
	var low=0.0
	var high=maxf(1,last[slot])
	for v in rows:
		high=maxf(high,v[slot])
	var base=at.y+92
	var plot=46
	var x0=rows[0][1]
	var span=maxf(1,last[1]-x0)
	var poly=PackedVector2Array()
	for v in rows:
		var x=left+(right-left)*(v[1]-x0)/span
		poly.append(Vector2(x,base-plot*(v[slot]-low)/(high-low)).round())
	g.draw_line(Vector2(left,base),Vector2(right,base),Color("567285"),1)
	if poly.size()>1:
		g.draw_polyline(poly,ink,3,true)
	g.draw_circle(poly[0],4,S.FADE)
	g.draw_circle(poly[-1],6,S.SHADOW)
	g.draw_circle(poly[-1],4,ink)
	S.caption(g,at+Vector2(0,27),w,"%s     %d %s"%[title,last[slot],unit],19,ink)
	var first_day=1+floori(float(x0)/24)
	var end_day=1+floori(float(last[1])/24)
	if first_day==end_day:
		S.caption(g,at+Vector2(0,117),w,"第 %d 天  %02d 时"%[end_day,int(last[1])%24],15,S.FADE)
	else:
		S.caption(g,at+Vector2(3,117),94,"第 %d 天"%first_day,15,S.FADE)
		S.caption(g,at+Vector2(w-98,117),94,"第 %d 天"%end_day,15,S.IVORY)

func draw(g,b):
	if not tape or tape.world!=g.world:return
	var h=g.get_viewport_rect().size
	var span=clampf(h.x-685,475,675)
	var at=Vector2(roundf((h.x-span-325)/2),roundf(h.y-283))
	var half=floorf(span/2)
	var rows=tape.points.filter(func(x):return x[0]<=b.fid)
	if rows.is_empty():return
	S.slab(g,Rect2(at,Vector2(span,130)),Color("638b9e"),"12283bf8")
	g.draw_line(at+Vector2(half,15),at+Vector2(half,115),Color("567285"),1)
	chart(g,at,half,"各地人口",S.MINT,rows,2,"人")
	chart(g,at+Vector2(half,0),half,"各地存粮",S.GOLD,rows,3,"份")
	var label="同一片土地"
	if b.local.get("close"):
		label=b.local.name+"  ·  "+str(b.local.get("tier","营地"))+"   "+str(int(b.local.n))+" 人"
	S.mark(g,b.p,label,Color(b.tone),0,25)
