extends RefCounted
const S=preload("res://path_signs.gd")
const PaperFlight=preload("res://wind_sky.gd")
const PAGE="借风传书"
var art=PaperFlight.new()
var tour=preload("res://letter_tour.gd").new()
var villages=preload("res://wind_villages.gd").new()
var after=preload("res://letter_after.gd").new()
var mode=""
var d={}
var edition=null
var radius=5
var target=-1
var town=""
var forced=false
var pending=false
var ticket=0
var wish=0
var auto=-1
var selected=0
var hour=0
var key_hour=0
var open_case={}
var playing=false
var pace=0.0
var seeking=false
var wait_time=0.0
var menu=0

func demo(g):
	if not g.dawn.active():return
	if g.past:g.back_live()
	g.dawn.pending={}
	pending=true
	g.send("dawnWind")

func arrive(g):
	ticket+=1
	art.flight={}
	after.waiting=0
	after.scene={}
	d={}
	mode=""
	edition=null
	pending=pending and g.state.get("title","")==PAGE
	villages.reset(g,pending)
	playing=false
	seeking=false
	open_case={}
	auto=-1
	if not pending:return false
	pending=false
	open(g,78)
	return true

func eligible(g):
	return not g.past and g.rivers.shared_learning()

func link(g):
	if not eligible(g):return
	var b=g.rivers.small(g.body,"借风传书   ·   把新办法带到别处    ›",func():open(g),0,1)
	b.icon=art.icon()
	b.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	if g.state.river.get("wind"):
		var x=g.state.river.wind
		g.rivers.small(g.body,"看上次的回音   ·   %d 人试过，%d 次转传"%[x.readers,x.passed],func():open(g,null,true),0,0)

func frame(g,title):
	g.page=PAGE
	g.busy_label.text=title
	g.card.show()
	g.clear_body()
	g.repaint_tabs()
	g.scroll.scroll_vertical=0
	g.render()

func open(g,v=null,receipts=false):
	if not eligible(g):return
	if g.futures.running or g.futures.watching:
		g.toast("先走完正在跟看的这段路。")
		return
	radius=5
	edition=v
	target=g.point
	forced=true
	mode="records" if receipts else "setup"
	seeking=true
	wait_time=0.0
	playing=false
	auto=-1
	frame(g,PAGE)
	g.line("在找村民用过的手稿……",S.MINT,17)
	if not g.status.paused:g.send("pause")
	else:refresh(g)

func refresh(g):
	if g.page!=PAGE or not eligible(g):return
	ticket+=1
	seeking=false
	wait_time=0
	var a={"p":target,"radius":radius,"request":ticket,"chooseTown":forced}
	if edition!=null:a.edition=int(edition)
	g.send("windDesk",a)

func receive(g,m):
	if not eligible(g) or int(m.world)!=g.world or int(m.request)!=ticket or g.page!=PAGE:return
	d=m
	target=int(m.p)
	edition=int(d.book.v) if d.book else null
	town=""
	for x in d.towns:
		if int(x.p)==target:town=x.name
	g.dawn.focus(g,target,2.4,28)
	forced=false
	if mode=="letter-end":after.latest(g)
	elif mode=="records":record(g,0)
	else:setup(g)

func select(g,v):
	edition=v
	menu=0
	mode="setup"
	forced=true
	refresh(g)

func setup(g):
	mode="setup"
	frame(g,PAGE)
	var r=g.rivers
	if not d.get("book"):
		if d.list:
			g.note("那份办法暂时没人传用了，另选一本看看。")
			g.button(g.body,"翻一翻手稿",func():books(g,0))
		else:
			g.line("还没有能寄出的手稿",S.GOLD,20)
			g.note("等有人试过村民写出的新方法，再来这里。"+("只能在守护的部族中取书。" if d.limited else "一开始大家用的办法不在这里。"))
			g.button(g.body,"看大家在试什么",func():r.show("学法",0,"群体"))
		back(g)
		return
	var b=d.book
	var sender=b.from if d.limited else b.from+"的"+b.reader
	g.line(sender+"用过的办法",S.MINT,17)
	var shelf=g.row(g.body,4)
	var name=g.label(shelf,"《"+b.title.left(10)+"》",18,S.GOLD)
	name.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	name.clip_text=true
	r.small(shelf,"换一份",func():books(g,0),84,0)
	if not d.limited:
		if b.get("lineage") and b.v!=b.lineage:g.line("AI 写下第 %d 稿。村民接着改，写到了第 %d 稿。"%[b.lineage,b.v],S.FADE,15)
		if b.v==78 and (is_demo(g) or (g.front and g.front.stories.current.get("id")=="letter")):
			g.line("上次没攒到木头，六小时有四小时在赶路。先换件事试试，别急着认定采木没用。",S.IVORY,17)
		elif b.get("work"):
			var x=b.work
			g.line("有人用它%s，碰上%s时，选了「%s」，保住了 %d%% 的材料。"%[x.act,x.material,x.what,x.quality],S.IVORY,17)
		elif b.idea:g.line(b.idea,S.IVORY,16)
	g.line("让风往哪边吹？",S.GOLD,19)
	var row
	for i in mini(6,d.towns.size()):
		if i%3==0:row=g.row(g.body,4)
		var v=d.towns[i]
		var btn=r.small(row,"%s · %d 人"%[v.name,v.n],func():destination(g,int(v.p)),0,2 if int(v.p)==target else 0)
		btn.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	var nav=g.row(g.body,5)
	r.small(nav,"−",func():resize(g,-1),40).disabled=radius<=1
	g.label(nav,"半径 %d 格"%radius,16,S.IVORY)
	r.small(nav,"＋",func():resize(g,1),40).disabled=radius>=12
	r.small(nav,"看手稿来源",func():g.dawn.focus(g,b.p,2.7),115)
	if d.drop.get("error"):
		g.line(d.drop.error,S.RED)
	else:
		var v=d.drop
		var aim=town+"一带" if town else "选定的地方"
		g.line("%s有 %d 人可以收到。谁会试，谁还会转告别人？"%[aim,v.n],S.IVORY,16)
		if not d.limited:
			var b1=g.button(g.body,"送去"+(town if town else "这里")+"   ·   看一天    ›",func():try_day(g,1),0,2)
			b1.icon=art.icon()
			b1.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
			var options=g.row(g.body,4)
			g.dawn.wide(r.small(options,"先旁观一天",func():try_day(g,0),131))
			g.dawn.wide(r.small(options,"只预演两条路",func():try_day(g,-1),139))
			g.line("点地图可换落点。送信和旁观都会推进 24 小时，另一路在本机试算。",S.FADE,15)
		g.button(g.body,"查看神力消耗    ›" if d.limited else "只送信，留在此刻",func():deliver(g),0,2 if d.limited else 1)
	g.line("风把纸鸢带给圈内最近的至多 6 人。学不学、怎么用，交给他们自己。",S.FADE,15)
	back(g)
	g.render()

func is_demo(g):
	return g.dawn.active() and g.state.title==PAGE and int(d.get("t",-1))==184

func back(g):
	if d.get("pages"):g.rivers.small(g.body,"翻看收到的回音",func():record(g,0))
	var nav=g.row(g.body,4)
	g.dawn.wide(g.rivers.small(nav,"‹  创世",func():g.open_panel("创世"),119))
	if g.dawn.active():g.dawn.wide(g.rivers.small(nav,"回到晨光",func():g.dawn.home(g),131))

func destination(g,p):
	target=p
	forced=false
	refresh(g)

func resize(g,delta):
	radius=clampi(radius+delta,1,12)
	refresh(g)

func pick(g,where):
	if showing(g):return art.tap(g,where)
	if g.page!=PAGE or mode!="setup":return false
	var cell=((where-g.land.position)/(16*g.zoom)).floor()
	if cell.x>=0 and cell.x<256 and cell.y>=0 and cell.y<256:destination(g,int(cell.x+256*cell.y))
	return true

func books(g,index):
	mode="shelf"
	menu=index
	frame(g,"选一份用过的办法")
	g.note("手稿只带走做法。写下它的人记得谁、去过哪里，都留在原处。")
	var total=ceili(float(d.list.size())/6)
	for i in range(index*6,mini(d.list.size(),index*6+6)):
		var b=d.list[i]
		var btn=g.rivers.small(g.body,"%s   ·   %s   ·   第 %d 稿"%[b.from,b.title,b.v],func():select(g,b.v),0,2 if b.v==edition else 1)
		btn.clip_text=true
		btn.tooltip_text=b.get("idea","")
		var s="%s试过"%b.reader if b.get("reader") else "%d 人在用"%b.count
		g.line(s+"     "+g.book.stamp(b.t)+"写成",S.FADE,15)
	if total>1:
		var nav=g.row(g.body,6)
		g.rivers.small(nav,"前一页",func():books(g,index-1),91).disabled=index==0
		g.label(nav,"%d / %d"%[index+1,total],16,S.MINT)
		g.rivers.small(nav,"后一页",func():books(g,index+1),91).disabled=index+1>=total
	g.rivers.small(g.body,"‹ 回到落点",func():setup(g))

func valid(g):
	if not eligible(g) or not g.status.paused or int(d.fid)!=int(g.state.fid):
		g.toast("时间已往前走，请重新确认收信人。",true)
		open(g,edition)
		return false
	return d.book and d.drop and not d.drop.get("error") and target==int(d.p) and radius==int(d.drop.radius) and edition==int(d.book.v)

func deliver(g):
	if not valid(g):return
	var c={"kind":"wind","p":target,"radius":radius,"edition":edition,"forecast":d.fid}
	g.close_panel()
	g.invoke("omen",c)

func try_day(g,cast):
	if not valid(g) or not g.futures.eligible(g) or g.futures.running:return
	var f=g.futures
	auto=cast
	f.asked={"p":target,"kind":"wind","radius":radius,"edition":edition}
	f.begin(g,24,true)

func resolve(g):
	var f=g.futures
	if auto<0 or not f.reads.get("wind"):return false
	var cast=auto==1
	auto=-1
	f.choose(g,cast)
	return true

func record(g,index):
	mode="records"
	frame(g,"纸鸢的回音")
	if not d.get("pages"):
		g.note("暂时没有传书的记录。")
	else:
		var q=d.pages[index]
		g.line(g.book.stamp(q.at)+"   ·   "+q.title,S.GOLD,18)
		summary(g,q)
		villages.link(g,q)
		after.link(g,q)
		if q.get("rows"):
			for u in q.rows:
				var text=u.name+"   ·   "+u.state
				if u.get("parent")!=null:text=q.rows[int(u.parent)].name+"传给"+text
				if u.get("tried"):text+="   ·   "+u.act
				var btn=g.rivers.small(g.body,text,func():g.dawn.focus(g,u.get("place",u.p),2.85),0,0)
				btn.clip_text=true
				if u.get("tried"):btn.tooltip_text=g.book.stamp(u.tried)+"第一次试用"
		if q.get("full") or q.get("more"):g.line("人多，只记下了前 48 次送达和前 8 次改写。",S.FADE,15)
		g.line("记录寄出后 72 小时内的回音。只数这次送出的手稿，连同由它转传的副本。",S.FADE,15)
		var row=g.row(g.body,4)
		g.rivers.small(row,"较新一封",func():record(g,index-1),98,0).disabled=index==0
		g.label(row,"%d / %d"%[index+1,d.pages.size()],16,S.MINT)
		g.rivers.small(row,"较早一封",func():record(g,index+1),98,0).disabled=index+1==d.pages.size()
	g.button(g.body,"再送一份",func():setup(g),0,2)
	g.rivers.small(g.body,"‹ 回到创世",func():g.open_panel("创世"))

func summary(g,q):
	var line="%d 人收到，%d 人试过。"%[q.n,q.learned]
	if q.has("declined"):
		line="%d 人收到，%d 人没采纳，%d 人接下。其中 %d 人已经试过。"%[q.n,q.declined,q.accepted,q.learned]
	g.line(line,S.IVORY,17)
	if q.passed:g.line("又转给旁人 %d 次。算上后来收到的，共 %d 人试过。"%[q.passed,q.readers],S.MINT,16)
	if q.get("changed"):
		var c=q.changed[0]
		g.line("%d 小时后，%s和身边的人拿这份手稿作底，写下了第 %d 稿。"%[c.t-q.at,c.name,c.v],S.GOLD,17)
	elif q.get("rewrites"):g.line("当地又写出了 %d 份新稿。"%q.rewrites,S.GOLD,17)
	elif not q.passed:g.line("过去 %d 小时，还没看到有人接着传或改写。"%q.elapsed,S.FADE,15)

func find_case(g,i):
	var f=g.futures
	var a=f.reads.cases[i]
	var p=f.reads.wind if not f.last.get("cast") else f.last.get("wind",f.reads.wind)
	if not p:p=f.reads.wind
	var src=a.without.journey
	var dst=a.with.journey
	if f.last:
		for m in f.last.get("observed",[]):
			if m.id!=a.id or m.life!=a.life:continue
			if f.last.cast:dst=m.view.journey
			else:src=m.view.journey
	var receipt
	for x in p.rows:
		if x.id==a.id and x.life==a.life and x.get("parent")==null:
			receipt=x
			break
	var end=mini(src.size(),dst.size())-1
	var split=-1
	for k in range(1,end+1):
		if src[k][0]!=dst[k][0] or src[k][1]!=dst[k][1]:
			split=k
			break
	return {"name":a.name,"id":a.id,"life":a.life,"x":receipt,"split":split,"left":src,"right":dst,"end":end,"entry":i}

func begin_result(g):
	var f=g.futures
	var a=f.reads.wind if not f.last.get("cast") else f.last.get("wind",f.reads.wind)
	if not a:a=f.reads.wind
	# Follow the first observable change among recipients who tried it.
	# No ranking by hunger, fortune or final score.
	var choices=[]
	for i in f.reads.cases.size():choices.append(find_case(g,i))
	choices.sort_custom(func(x,y):return rank_case(x)<rank_case(y))
	select_case(g,choices[0].entry)

func rank_case(v):
	var tried=v.x and v.x.get("tried")!=null
	return (0 if tried else 100)+ (v.split if v.split>0 else 50)

func select_case(g,i):
	var f=g.futures
	playing=false
	selected=i
	open_case=find_case(g,i)
	key_hour=open_case.split if open_case.split>0 else open_case.end
	hour=key_hour
	art.fit(g,open_case)
	show_result(g)

func show_result(g):
	var f=g.futures
	var real=f.last
	var c=open_case
	var q=real.get("wind") if real and real.cast else f.reads.wind
	f.page(g,"传书后的一天" if real and real.cast else "旁观了一天" if real else "两种未来")
	mode="compare"
	var r=g.rivers
	g.line("寄出了《"+q.title+"》" if real and real.cast else "如果把《"+q.title+"》送去",S.GOLD,19)
	summary(g,q)
	g.line("收信人   ·   选一位看两条路",S.MINT,16)
	var nav
	for i in f.reads.cases.size():
		if i%3==0:nav=g.row(g.body,3)
		var x=f.reads.cases[i]
		var btn=r.small(nav,x.name,func():select_case(g,i),0,2 if i==selected else 0)
		btn.size_flags_horizontal=Control.SIZE_EXPAND_FILL
		btn.clip_text=true
	var person=c.name
	if c.x and c.x.get("tried"):
		var sample=c.x.get("craft")
		if sample:g.line("%s第 %d 小时%s时就用上了，用「%s」保住了 %d%%。"%[person,c.x.tried-q.at,c.x.act,sample.what,sample.quality],S.IVORY,16)
		else:g.line("%s在第 %d 小时试过，选了「%s」。"%[person,c.x.tried-q.at,c.x.act],S.IVORY,16)
	elif c.x and c.x.state=="未采纳":g.line(person+"没有采纳。别人改变了选择，仍然可能影响到他。",S.IVORY,16)
	elif c.x:g.line(person+"还没试过这份手稿。",S.IVORY,16)
	if c.split>0:
		var l=c.left[c.split]
		var v=c.right[c.split]
		var text="第 %d 小时，"%c.split
		if l[1]!=v[1]:text+="不送信时在%s，送信后在%s。"%[l[1],v[1]]
		else:text+="都在%s，人却到了不同的地方。"%l[1]
		g.line(text,S.GOLD,16)
	else:g.line("这一天里，两条路上的行动和位置相同。",S.FADE,16)
	var controls=g.row(g.body,4)
	r.small(controls,"播放足迹",func():playing=true;hour=0;pace=0.7;g.queue_redraw(),95,1)
	r.small(controls,"首次不同",func():to_hour(g,key_hour),97,0).disabled=c.split<0
	r.small(controls,"最后",func():to_hour(g,c.end),75,0)
	if not real:
		var plan=g.row(g.body,4)
		g.dawn.wide(r.small(plan,"送信，跟看一天",func():f.choose(g,true),148,2))
		g.dawn.wide(r.small(plan,"不送，旁观一天",func():f.choose(g,false),148,1))
		g.line("两条路都是试算。选定后，这个世界会真正往前走一天。",S.FADE,15)
		r.small(g.body,"回去换落点",func():setup(g))
	else:
		var x=real.summary.stock
		var y=f.reads.without.stock if real.cast else f.reads.with.stock
		var desc="实况存粮 %d 份，另一路试算 %d 份。这是整个河谷的粮。"%[x,y]
		g.line(desc,S.FADE,15)
		if real.cast:
			villages.link(g,q)
			after.link(g,q)
		var left=g.row(g.body,4)
		g.dawn.wide(r.small(left,"看"+c.name+"的实况",func():g.daybook.request(g,c.id,c.life),130))
		if real.cast:g.dawn.wide(r.small(left,"回音簿",func():open(g,null,true),93))
		elif g.dawn.active():g.dawn.wide(r.small(left,"传给别人",func():open(g),96))
		if g.dawn.active() and g.state.title==PAGE:r.small(g.body,"回到寄信前，换个村子   ›",func():demo(g),0,1)
	if g.dawn.active():r.small(g.body,"回到晨光",func():g.dawn.home(g))
	g.render()

func to_hour(g,t):
	playing=false
	hour=clampi(t,0,open_case.end)
	g.queue_redraw()

func showing(g):
	return g.page==g.futures.PAGE and not g.past and mode=="compare" and open_case and g.futures.reads.get("wind") and not g.futures.reason

func update(g,dt):
	if seeking:
		if g.page!=PAGE or g.past:seeking=false
		elif g.status.get("paused",false):refresh(g)
	if playing:
		if not showing(g):playing=false
		else:
			pace-=dt
			if pace<=0:
				hour=mini(hour+1,open_case.end)
				pace=1.8 if hour==key_hour else 0.50
				if hour>=open_case.end:playing=false
				g.queue_redraw()
	art.update(g,dt)

func draw(g):
	if g.page==PAGE and mode=="setup" and not g.past and d.get("book") and d.get("drop"):art.location(g,d,mode,target,radius)
	if showing(g):art.illustrate(g,open_case,hour)
	art.paint(g)
	after.draw(g)
	villages.draw(g)
