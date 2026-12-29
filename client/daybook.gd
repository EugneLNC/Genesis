extends RefCounted
# The clock and footprints use saved public hours. Never make a private
# simulation or advance the live world to fill in a missing location.
const S=preload("res://path_signs.gd")
const VIEW="daybook"
var tape={}
var cast=0
var step=0
var playing=false
var pace=0.0
var ticket=0
var pending={}
var loading={}
var chart=Rect2()
var bounds=Vector2.ZERO
var max_stock=1
var min_stock=0
var next=-1
var path=[]

func request(g,who=0,life=0,clan=0):
	if not g.online or g.state.is_empty():return
	ticket+=1
	playing=false
	pending={}
	next=-1
	loading={"id":g.world,"fid":int(g.state.fid),"tab":g.page,"past":g.past,"book":g.book.serial,"actor":g.selected}
	g.send("daybook",{"request":ticket,"who":int(who),"life":int(life),"clan":int(clan),"fid":loading.fid})

func receive(g,d):
	if loading.is_empty() or d.request!=ticket:return
	var wanted=loading
	loading={}
	if wanted.id!=g.world or d.world!=g.world or wanted.fid!=int(d.fid):return
	if wanted.tab!=g.page or g.past!=wanted.past or (g.past and int(g.state.fid)!=wanted.fid):return
	if g.page=="河谷纪事" and wanted.book!=g.book.serial:return
	if g.page=="人物" and wanted.actor!=g.selected:return
	if d.get("hint"):g.toast(d.hint);return
	if not d.get("cast"):return
	tape=d
	chart=Rect2()
	g.dawn.pending={}
	g.dawn.frame(g,"河谷的一天",VIEW)
	g.line("在找村民们走过的路……",S.MINT,17)
	select(g,0,true)

func active(g):
	return g.page=="亲历" and g.dawn.display==VIEW and not tape.is_empty() and tape.world==g.world and g.card.visible

func select(g,k,run=false):
	if k<0 or k>=tape.cast.size():return
	cast=k
	bounds=Vector2.ZERO
	path=tape.cast[cast].beats
	min_stock=100000000
	max_stock=0
	for b in path:
		min_stock=mini(min_stock,int(b.stock) if b.stock!=null else 0)
		max_stock=maxi(max_stock,int(b.stock) if b.stock!=null else 0)
	next=-1
	playing=run
	go(g,int(tape.cast[cast].first))

func go(g,k):
	if k<0 or k>=path.size() or not active(g):return
	var b=path[k]
	if pending:
		next=k
		return
	if g.past and int(g.state.fid)==int(b.fid):
		step=k
		show(g)
		return
	ticket+=1
	pending={"ticket":ticket,"k":k,"fid":int(b.fid)}
	g.send("replay",{"fid":pending.fid,"walk":ticket})

func accept(g,m):
	if not pending or int(m.walk)!=pending.ticket or tape.world!=g.world:return false
	var r=pending
	pending={}
	if not active(g) or int(m.past.fid)!=r.fid:
		playing=false
		next=-1
		return false
	if next>=0:
		var n=next
		next=-1
		go(g,n)
		return false
	step=r.k
	return true

func seek(g,k):
	playing=false
	go(g,k)

func update(g,dt):
	if not playing or pending:return
	if not active(g) or not g.past:
		playing=false
		return
	pace-=dt
	if pace<=0.0 and step+1<path.size():go(g,step+1)

func camera(g):
	var h=g.get_viewport_rect().size
	if h==bounds or not active(g):return
	bounds=h
	var a=Vector2(255,255)
	var b=Vector2.ZERO
	for s in path:
		if s.has("p"):
			var v=g.pos_of(s.p)
			a=a.min(v)
			b=b.max(v)
	# Fit the entire day's track once. A new hour lights another footprint,
	# but the horizon does not move underneath the reader.
	var room=Rect2(210,242,maxf(170,h.x-706),maxf(108,h.y-560))
	var d=b-a
	g.zoom=clampf(minf(room.size.x/(16*maxf(1,d.x)),room.size.y/(16*maxf(1,d.y))),0.42,3.65)
	g.focus_pt=(a+b)*0.5+(h*0.5-room.get_center())/(g.zoom*16)
	g.follow=false
	g.refresh_coord()
	g.render()

func show(g):
	var a=tape.cast[cast]
	var b=path[step]
	if step+1==path.size():playing=false
	if not g.notice.get_meta("urgent",false):g.notice.hide()
	g.dawn.frame(g,"河谷的一天   ·   "+a.name,VIEW)
	if b.has("p"):g.point=int(b.p)
	camera(g)
	g.refresh_coord()
	pace=6.7 if b.has("news") else 2.4 if step==int(a.first) or b.get("notes") else 0.84
	var nav=g.row(g.body,4)
	g.rivers.small(nav,"暂停" if playing else "接着看" if step+1<path.size() else "再看一遍",func():
		playing=not playing
		if step+1==path.size():go(g,0)
		else:show(g),98,2)
	g.rivers.small(nav,"最难忘的一刻",func():seek(g,int(a.highlight)),123,0)
	g.rivers.small(nav,"看结果",func():seek(g,path.size()-1),80,0)
	var stamp=g.book.stamp(int(b.t))
	var tag="此时不在场" if b.get("absent") else b.act
	g.line(stamp+"     "+tag,S.MINT,18)
	if b.get("absent"):
		g.note("这次生命还没出现在记录里。" if step<a.first else "这次生命没有留下更多的行踪。")
	elif b.has("news"):
		g.line(b.news.title,S.GOLD,19)
		g.note(b.news.body)
		if b.news.get("id"):g.rivers.small(g.body,"读这件事的原始纪事    ›",func():playing=false;g.book.read(g,"全部",0,"",int(b.news.id)),0,0)
	elif b.notes:
		g.line(b.notes[0],S.IVORY,17)
		if b.notes.size()>1:g.line(b.notes[1],S.FADE,15)
	elif step==int(a.first):
		g.note("这是"+b.home+"的"+a.name+"。跟着地上的金色脚印，看这一天怎样过去。" if b.home else "从这里跟着"+a.name+"，看地上留下的金色脚印。")
	else:
		var last=step
		while last>0 and path[last-1].get("act")==b.act:last-=1
		var n=step-last+1
		if n>1:g.note("连着 %d 小时在%s。"%[n,b.act])
		elif step>0 and path[step-1].get("act"):g.note("刚才还在%s，现在开始%s。"%[path[step-1].act,b.act])
		else:g.note(a.name+"在"+b.act+"。")
	var end=step+1==path.size()
	if end:conclude(g,a)
	else:
		var s="村民 %d 人"%b.n
		if b.hungry!=null:s+="，%d 人饿着"%b.hungry if b.hungry else "，没有人饿着"
		g.line(s+"。",S.FADE,16)
		if b.get("drop",0)>0:g.line("从开头算起，%s已送进仓里 %d 份粮。"%[a.name,b.drop],S.GOLD,16)
	var row=g.row(g.body,4)
	g.rivers.small(row,"‹ 一小时",func():seek(g,step-1),84).disabled=step==0
	g.rivers.small(row,"一小时 ›",func():seek(g,step+1),84).disabled=end
	g.rivers.small(row,"跟回今天",func():playing=false;g.back_live(),106,0)
	g.line("同一段时间，换个人看",S.MINT,16)
	for i in tape.cast.size():
		if i%2==0:row=g.row(g.body,4)
		var c=tape.cast[i]
		var btn=g.rivers.small(row,"%s · %s"%[c.name,c.genre],func():select(g,i,true),151,2 if i==cast else 0)
		btn.tooltip_text="%s #%d   ·   %s"%[c.name,c.id,c.title]
		btn.clip_text=true
	if end and tape.now.hungry and g.live.has("river"):
		g.rivers.small(g.body,"回实况   ·   看谁还饿着    ›",func():
			playing=false
			g.back_live()
			if g.futures.eligible(g):g.day_rain.ask(g,true)
			else:g.book.read(g))
	if g.dawn.active():g.rivers.small(g.body,"‹  回到晨光",func():playing=false;g.dawn.home(g))
	else:g.rivers.small(g.body,"打开这一刻的编年史",func():playing=false;g.book.read(g))
	g.render()

func conclude(g,a):
	var d=tape
	g.line("过去 %d 小时，河谷有什么变化？"%d.span,S.GOLD,18)
	if a.runs:
		g.line("%s送粮 %d 次，共入仓 %d 份。"%[a.name,a.runs,a.drop],S.IVORY,17)
	if a.get("home"):
		var v=a.home
		g.line("%s的存粮从 %d 份变成 %d 份。"%[v.name,v.stock,v.now],S.IVORY,16)
	if d.from.stock!=null and d.now.stock!=null:
		var s="全河谷存粮 %d → %d 份。"%[d.from.stock,d.now.stock]
		if d.stored!=null and d.stored>0:s+="各地送进仓的收成有 %d 份，存粮还要算上领用等进出。"%d.stored
		g.line(s,S.FADE,16)
	var people="居民 %d → %d 人"%[d.from.n,d.now.n]
	if d.now.hungry!=null:people+="，最后还有 %d 人饿着"%d.now.hungry if d.now.hungry else "，最后无人挨饿"
	g.line(people+"。",S.IVORY,16)
	if d.writes!=null and d.tried!=null and (d.writes or d.tried):g.line("村民改写了 %d 份做法，开始试用 %d 人次。"%[d.writes,d.tried],S.MINT,16)

func at_x(i):
	return chart.position.x+26.0+i*(chart.size.x-52.0)/maxi(1,path.size()-1)

func tap(g,where):
	if not active(g) or not chart.has_point(where):return false
	var n=roundi((where.x-at_x(0))*(path.size()-1)/(chart.size.x-52.0))
	seek(g,clampi(n,0,path.size()-1))
	return true

func track(g,a,h):
	var prev=null
	var pp=-1
	for i in range(step+1):
		var b=path[i]
		if b.get("absent"):
			prev=null
			continue
		var at=g.screen(b.p).round()
		if prev!=null and pp!=b.p:
			var ink=Color("fff0ac" if step-i<4 else "f9d071d2")
			var count=clampi(int(prev.distance_to(at)/10),1,40)
			for j in count:
				var v=prev.lerp(at,(j+0.5)/count).round()
				if v.x>h.x-420 or v.y>chart.position.y or v.y<105:continue
				g.draw_circle(v,3.7,S.SHADOW)
				g.draw_circle(v,2.3,ink)
			if prev.y<chart.position.y and prev.x<h.x-425:
				g.draw_circle(prev,6,S.SHADOW)
				g.draw_circle(prev,3.6,ink)
		prev=at
		pp=b.p
	var b=path[step]
	if b.has("p"):
		S.mark(g,b.p,a.name+"  ·  "+b.act,S.RED if b.get("dead") else S.GOLD,0,clampf(9.5*g.zoom,18,37))

func draw(g):
	if not active(g) or path.is_empty() or not g.past or int(g.state.fid)!=int(path[step].fid):return
	var h=g.get_viewport_rect().size
	if bounds!=h:camera.call_deferred(g)
	var width=clampf(h.x-692,425,731)
	var st=Vector2(roundf((h.x-width-247)/2),roundf(h.y-261))
	chart=Rect2(st,Vector2(width,130))
	var a=tape.cast[cast]
	var b=path[step]
	track(g,a,h)
	S.slab(g,chart,Color("608193"))
	var day="河谷存粮   %d 份"%b.stock if b.stock!=null else "全河谷"
	if b.hungry!=null:day+="      挨饿  %d 人"%b.hungry
	S.caption(g,st+Vector2(14,27),width*0.54,day,17,S.IVORY)
	S.caption(g,st+Vector2(width*0.54,27),width*0.45,"点时间回看    ·    %d / %d 小时"%[step,tape.span],15,S.MINT)
	var prev=null
	var y=st.y+91
	for i in path.size():
		var x=at_x(i)
		var selected=i==step
		var ink=S.GOLD if selected else S.IVORY if i<=step else S.FADE
		var v=path[i]
		if selected:g.draw_rect(Rect2(x-6,st.y+36,12,68),Color("ffdc813b"))
		if i<=step and v.stock!=null:
			var p=Vector2(x,y-5.0-37.0*(int(v.stock)-min_stock)/maxi(1,max_stock-min_stock))
			if prev!=null:g.draw_line(prev,p,S.GOLD,2.5,true)
			g.draw_circle(p,5.2 if selected else 2.7,ink)
			prev=p
		if v.has("news"):
			g.draw_colored_polygon(PackedVector2Array([Vector2(x,y-46),Vector2(x-6,y-54),Vector2(x+6,y-54)]),S.MINT)
		g.draw_line(Vector2(x,y+3),Vector2(x,y+(11 if i%3==0 else 7)),ink,2.0)
		var stride=6 if path.size()>12 else 3
		if i==0 or i==path.size()-1 or i%stride==0 and i<path.size()-2:
			S.caption(g,Vector2(x-25,y+30),50,"%02d 时"%(int(v.t)%24),15,ink)
