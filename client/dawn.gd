extends RefCounted
const Road=preload("res://six_hours.gd")
# A visitor to the demonstration sees selected, replayed frames. The same
# paths also work on spontaneous outcomes in ordinary, non-gallery games.
const Paths=preload("res://learning_paths.gd")
const Studies=preload("res://dawn_studies.gd")
const Signs=preload("res://path_signs.gd")
const GOLD=Color("ffda81")
const MILK=Color("fff6df")
const MINT=Color("8fe7c3")
const PALE=Color("b3cdd8")
const BLUE=Color("a0dcfe")
const PINK=Color("ffae96")
const PAGE="亲历"
var guide={}
var news=preload("res://dawn_news.gd").new()
var display=""
var room={}
var pending={}
var steps=[]
var step=0
var shown={}
var choices=[]
var mode=""
var begin_ford=false
var wanted=0
var return_book={}

func active():
	return not guide.is_empty() and guide.get("rooms",[]).size()>0

func current_bank(g):
	return active() and g.state.get("title")=="河对岸的野果"

func find_room(key):
	for e in guide.get("rooms",[]):
		if (key is String and e.key==key) or (key is int and int(e.id)==key):return e
	return {}

func one_of(r,flavor):
	for item in r.stories:
		if item.flavor==flavor:return item
	return {}

func frame(g,title,view):
	if g.page==g.futures.PAGE:g.futures.stop(g)
	display=view
	shown={}
	g.clear_body()
	g.page=PAGE
	g.card.show()
	g.busy_label.text=title
	g.scroll.scroll_vertical=0
	g.repaint_tabs()
	g.render()

func arrive(g):
	if g.wind.arrive(g):return
	if g.day_rain.arrive(g):return
	if g.crystal.arrive(g):return
	if pending:
		if g.world==int(pending.id):fetch(g);return
		pending={}
	if begin_ford and current_bank(g):
		begin_ford=false
		bank(g)
		return
	begin_ford=false
	if active() and room.is_empty() and g.world==int(guide.opening):
		room=find_room(g.world)
		home(g)
	elif current_bank(g) and not int(g.state.t):bank(g)

func focus(g,p,z,y=0.0):
	g.follow=false
	g.zoom=z
	g.point=int(p)
	g.focus_pt=g.pos_of(p)+Vector2(178.0/(16.0*g.zoom),y/(16.0*g.zoom))
	g.refresh_coord()
	g.render()

func launcher(g):
	if active():
		g.button(g.body,"晨光   ·   演示目录",func():home(g))
	elif g.args.size()<=2 and FileAccess.file_exists(ProjectSettings.globalize_path("res://").path_join("../showcase/dawn.sqlite")):
		var btn=g.button(g.body,"晨光   ·   试玩自主学习与神迹   ›",func():g.send("launchDawn"))
		btn.tooltip_text="另开一个离线窗口，当前世界照常运行。"

func home(g):
	if not active():return
	pending={}
	wanted+=1
	if g.past:g.back_live()
	var local=find_room(g.world)
	frame(g,"晨光  ·  河谷见闻","home")
	if local:
		var p=local.choices[-1].p
		for c in local.choices:
			if c.kind=="立足" and c.t>0 and c.title.contains("村"):p=c.p;break
		focus(g,p,2.65)
	news.open(g)
	g.line("先看看村民自己学到了什么",GOLD,19)
	if g.daily.offer(g):
		var tray=g.row(g.body,4)
		var shot=g.button(tray,"阿舟还会去采石吗？",func():g.notes_book.first(g),0,2)
		wide(shot)
		g.rivers.small(tray,"▶  1 分钟",func():g.notes_book.first(g,true),98,0)
		shot.tooltip_text="自己试试哪条经历让他改主意"
		image(shot,g.lessons.token("rock"))
	if guide.get("fresh"):
		var play=g.button(g.body,"▶  连续看   ·   村民怎样学会新招",func():g.theatre.start(g),0,1)
		play.tooltip_text="约两分钟。随时暂停，回到当时的世界查看手稿。"
	g.line("你可以改变他们的命运",GOLD,19)
	if find_room("bankroad"):
		var row=g.row(g.body,4)
		var letter=g.button(row,"借风传书   ·   自己试",func():g.wind.demo(g),0,0)
		wide(letter)
		image(letter,g.wind.art.icon())
		var tour=g.rivers.small(row,"▶  看两座村",func():g.wind.tour.begin(g),104,0)
		tour.tooltip_text="自动开两份临时世界讲故事。空格暂停讲述，Esc 随时退出。"
	if find_room("ridge"):
		var flock=g.button(g.body,"三份口粮   ·   把粮送给谁？    ›",func():g.day_rain.demo(g,true),0,0)
		image(flock,g.omens.stamp("flock"))
	var powers=g.row(g.body,5)
	wide(g.rivers.small(powers,"试一场神迹",func():ford(g),112,1))
	wide(g.rivers.small(powers,"雨落谁家",func():g.day_rain.demo(g),99,1))
	wide(g.rivers.small(powers,"下一场琉璃雨",func():storms(g),118,1))
	g.line("河谷里发生了什么",GOLD,19)
	news.summary(g)
	if int(g.state.t)>0 and g.rivers.active():
		var footsteps=g.button(g.body,"过去一天   ·   跟着村民走    ›",func():g.daybook.request(g),0,0)
		image(footsteps,g.lessons.token("bean"))
	var next=g.row(g.body,6)
	wide(g.rivers.small(next,"村庄的兴衰",func():clan(g),143,0))
	wide(g.rivers.small(next,"三条历史对照",func():totals(g),152,0))
	g.line("沿着一份手稿追下去",GOLD,19)
	var r=g.row(g.body,6)
	wide(g.rivers.small(r,"跟着阿森去收谷",func():first(g),141,0))
	wide(g.rivers.small(r,"看 AI 改写学法",func():Studies.shelf(g),149,0))
	if find_room("bankroad"):
		var road=g.button(g.body,"六小时的路   ·   一封信传了几代？  ›",func():Road.go(g),0,1)
		image(road,g.lessons.token("tree"))
	var daily=find_room("steps")
	if daily:
		var pick=g.button(g.body,"吃过亏以后，村民会改主意吗？    ›",func():
			begin(g,daily,[{"t":daily.hour,"fid":daily.fid}],"aim-menu"),0,1)
		image(pick,g.lessons.token("field"))
	var test=g.button(g.body,"一封信，三条路    ·    亲手做实验  ›",func():g.ink.menu(g),0,1)
	image(test,g.lessons.token("bean"))
	g.button(g.body,"更多见闻    ·    家传、失手与远行  ›",func():index(g),0,1)
	g.line("离线演示，可回看、另开分支。关窗时清空本次尝试。",PALE,15)
	g.line("从左上角「演示目录」随时回来。",MINT,15)

func wide(b):
	b.size_flags_horizontal=Control.SIZE_EXPAND_FILL

func image(b,tex):
	b.icon=tex
	b.expand_icon=true
	b.add_theme_constant_override("icon_max_width",28)
	b.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST

func first(g):
	var r=find_room("delta")
	trace(g,one_of(r,"share"),r)

func trace(g,x,r={},list=[]):
	choices=list
	var src=r if r else find_room(g.world)
	var within=src and int(x.t)<=int(src.hour) and src.moments.has(str(int(x.t)))
	begin(g,src if within else {},Paths.make(x),"path")

func clan(g):
	var r=find_room("ridge")
	begin(g,r,Paths.almanac(r,[0,144,276,332]),"village")

func practical(g,item,r={},list=[]):
	choices=list
	begin(g,r,item.beats,"evidence")

func proofs(g,list):
	Studies.list(g,list)

func research(g,key="early"):
	var r=find_room(key)
	var beats=Paths.replies(r)
	if key=="early":
		var x=one_of(r,"share")
		for a in Paths.make(x):
			if int(a.t)>int(beats[-1].t):beats.append(a)
	begin(g,r,beats,"study")

func begin(g,r,list,source):
	if list.is_empty():g.toast("这里暂时还没有保存下来的经历。");return
	if source=="book":
		return_book={"id":g.world,"fid":int(g.state.fid) if g.past else 0,"t":int(g.state.t),"tab":g.book.tab,"clan":g.book.clan,"caption":g.book.caption,"pin":g.book.pin,"zoom":g.zoom,"focus":g.focus_pt,"point":g.point,"scroll":g.scroll.scroll_vertical}
	mode=source
	room=r
	steps=list
	jump(g,0)

func jump(g,n):
	if n<0 or n>=steps.size():return
	step=n
	var b=steps[n]
	var stamp=b.get("fid",room.get("moments",{}).get(str(int(b.t)),0))
	wanted+=1
	pending={"id":int(room.get("id",g.world)),"t":int(b.t),"fid":int(stamp),"turn":wanted}
	if g.world!=pending.id:
		g.send("open",{"id":pending.id})
	else:fetch(g)

func fetch(g):
	if int(pending.fid):g.send("replay",{"fid":pending.fid})
	else:g.send("atTime",{"t":pending.t})

func after_frame(g):
	if not pending:return
	if pending.id!=g.world or int(g.state.t)!=pending.t:return
	if pending.fid and int(g.state.fid)!=pending.fid:return
	if pending.turn!=wanted:return
	pending={}
	if mode=="riverfilm":g.theatre.loaded(g);return
	if mode=="letter-work":g.wind.after.show(g);return
	if mode=="letter-tie":g.wind.villages.show(g);return
	if mode=="read":restore_book(g);return
	if mode=="aim-menu":g.intentions.update(g,steps[0].get("planned",0),steps[0].get("cards",false),steps[0].get("movie",false));return
	if mode=="aim-return":g.intentions.finish_return(g);return
	if mode=="letter":
		g.ink.open(g,steps[0].v,steps[0].t,room)
		return
	if mode=="last":summary(g,room);return
	if mode=="totals":totals(g,room.key);return
	present(g)

func present(g):
	var b=steps[step]
	var r=g.rivers
	frame(g,b.chapter,"beat")
	shown=b
	var loc=g.intentions.focus(g,b) if mode=="intention" or (mode=="road" and b.has("who")) else b.get("p")
	if b.get("album"):focus(g,loc,2.65,61)
	elif loc!=null:focus(g,loc,4.1 if b.has("check") or b.has("x") else 2.65 if b.get("event") else 3.35,57 if b.has("pair") or b.has("check") else 17)
	var t=g.book.stamp(int(b.t))
	g.line("%s     ·     %d / %d"%[t,step+1,steps.size()],Color(b.tone),16)
	g.line(b.heading,GOLD,21)
	g.note(b.text)
	if b.aside:g.line(b.aside,MILK,16)
	var end=step+1==steps.size()
	var nav=g.row(g.body,6)
	if step>0:r.small(nav,"‹  上一幕",func():jump(g,step-1),99,0)
	var next="下一幕   ›"
	if not end:
		var nb=steps[step+1]
		if mode=="road":next=["等回信   ›","跟着新办法走   ›","看谁用了它   ›"][step]
		elif b.get("album"):next="再过一阵   ›" if nb.t>b.t else "接着看   ›"
		elif mode=="intention":
			next="看后来的决定   ›" if nb.kind=="decision" else "看看有没有做到   ›" if nb.kind=="result" else "看下一次打算   ›"
		elif nb.has("check"):next="看两边的选择   ›"
		elif mode=="evidence":next="接着看   ›"
		elif nb.get("pair"):next="看这次的收获   ›"
		elif nb.get("event"):next="接着看   ›" if mode=="book" else "继续看村子   ›"
		elif nb.has("receipt"):next="下一封回信   ›"
		elif nb.has("what"):next="去看那次会面   ›"
		else:next="跟着信走   ›"
	elif mode=="road":next="重跑这次讨论   ›"
	elif mode=="evidence":next="另看一段   ›" if choices else "看其他对照   ›"
	elif mode=="study" and room.key=="early":next="三封回信的结果   ›"
	elif mode=="study":next="看看回信的结果   ›"
	elif mode=="village":next="看全村的变化   ›"
	elif mode=="book":next="回聚落看看   ›" if b.get("album") and g.album.return_town else "回到编年史   ›"
	elif mode=="intention":next="回到打算簿   ›"
	elif mode=="storm":next="回到雨后见闻   ›"
	elif room and room.get("three"):next="换三种学法，走 14 天   ›"
	elif choices:next="看另一段经历   ›"
	else:next="回演示目录" if active() else "看今日的学问"
	wide(r.small(nav,next,func():advance(g),184,2))
	var opts=g.row(g.body,5)
	if mode=="intention":r.small(opts,"打算簿",func():g.intentions.restore(g),86,0)
	elif mode=="storm":r.small(opts,"雨后见闻",func():g.crystal.resume(g),109,0)
	elif mode=="book":r.small(opts,"回聚落" if b.get("album") and g.album.return_town else "回编年史",func():back_to_book(g),122,0)
	elif active():r.small(opts,"演示目录",func():home(g),91)
	elif choices:r.small(opts,"见闻",func():shorts(g,choices),79)
	if b.get("album"):g.album.panel(g,b)
	if mode=="road":Road.panel(g,b)
	if b.has("paper"):r.small(opts,"第 %d 稿"%b.paper,func():g.rivers.show("学法",0,"群体",b.paper),95)
	if mode=="evidence" and room:r.small(opts,"这座村子",func():Studies.list(g,room.paths,room),111)
	elif b.get("pair"):r.small(opts,"同料细看",func():g.lessons.open_record(g,b.x),93)
	elif mode!="book" and b.get("event"):r.small(opts,"翻编年史",func():g.book.read(g),107)
	elif b.has("receipt"):r.small(opts,"全部回信",func():letters(g,room),114)
	if b.get("pair"):
		g.line("从原始办法出发，一次不带记忆，一次带上亲身经历。实况还用上了后来拿到的手稿。" if b.x.through else "这一回，带上个人经历的原始办法和实况做出了相同的选择。",PALE,15)
	if b.get("check"):
		if room and room.get("study"):
			var letter=0
			for part in steps:
				if part.has("paper"):letter=int(part.paper);break
			for rec in room.study:
				if rec.get("id")==letter and rec.get("fresh") and rec.get("offers",0)>0:
					g.rivers.small(g.body,"如果没交出第 %d 稿    ›"%letter,func():g.ink.gate(g,room,rec),0,0)
					break
		if b.check.kind=="writer":
			g.line("只把第 %d 稿的学习程序换回第 %d 稿的，看看它会怎样写下一份手稿。"%[b.check.teacher,b.check.compare],PALE,15)
		if room:
			var draft=room.inspection.drafts.filter(func(m):return int(m.id)==int(b.check.v))
			if draft:Studies.parent_result(g,draft[0])
	if b.get("receipt"):
		if b.receipt.get("fresh") and b.receipt.get("offers",0)>0:
			g.rivers.small(g.body,"这封信如果没送到呢？   ›",func():g.ink.open(g,b.receipt.id,b.receipt.at,room),0,1)
		if b.receipt.get("detail") and b.receipt.get("fresh")!=false:Studies.parent_result(g,b.receipt.detail)
		g.line("这是 %s 的真实答复，回看不再扣费。手稿里可以看当时交回的代码。"%b.receipt.model,PALE,15)

func back_to_book(g):
	if not return_book or g.world!=return_book.id:return
	if shown.get("album"):g.album.playing=false
	mode="read"
	if return_book.fid and int(g.state.fid)!=return_book.fid:
		wanted+=1
		pending={"id":g.world,"t":return_book.t,"fid":return_book.fid,"turn":wanted}
		fetch(g)
	else:
		if not return_book.fid and g.past:g.back_live()
		restore_book(g)

func restore_book(g):
	var saved=return_book
	return_book={}
	g.focus_pt=saved.focus
	g.zoom=saved.zoom
	g.point=saved.point
	g.refresh_coord()
	if shown.get("album") and g.album.return_town and g.settlements.towns.has(g.album.return_town):
		g.settlements.back_to_town(g,g.album.return_town)
		return
	g.book.read(g,saved.tab,saved.clan,saved.caption,saved.pin)
	var turn=g.book.serial
	for i in 120:
		if not is_instance_valid(g) or not g.is_inside_tree() or g.page!="河谷纪事" or turn!=g.book.serial:return
		await g.get_tree().process_frame
		if g.book.story:
			g.scroll.set_deferred("scroll_vertical",int(saved.scroll))
			return

func advance(g):
	if step+1<steps.size():jump(g,step+1);return
	if mode=="book":back_to_book(g);return
	if mode=="road":Road.split(g);return
	if mode=="storm":g.crystal.resume(g);return
	if mode=="intention":g.intentions.restore(g);return
	if mode=="evidence":
		if choices:Studies.list(g,choices,room)
		elif active():Studies.shelf(g)
		else:
			g.back_live()
			g.rivers.show("学法",0,"群体")
		return
	if mode=="study":letters(g,room);return
	if mode=="village":summary(g,room);return
	if room and room.get("three"):totals(g,room.key);return
	if choices:shorts(g,choices);return
	if active():home(g)
	else:
		g.back_live()
		g.rivers.show("学法",0,"群体")

func letters(g,r):
	frame(g,r.name,"letters")
	g.line("写出来的办法，有人肯用吗？",GOLD,19)
	if r.get("paths"):g.rivers.small(g.body,"看当时做出的选择   ›",func():Studies.list(g,r.paths,r),0,2)
	for rec in r.study:
		var m=rec.get("detail")
		var note=g.book.stamp(rec.at)+"    "
		var head=""
		if not m:
			note+="这封信没有采用" if not rec.get("id") else "只剩下片段"
			g.line(note,PINK,16)
			if not rec.get("id"):g.line(rec.result,PALE,15)
		else:
			note+="第 %d 稿"%m.id
			if rec.get("fresh")==false:head="村里已有这个办法"
			elif not m.result:head="没有留下实作结果"
			else:head="实作 %d 次，完好率 %.1f%%"%[m.result.n,float(m.result.kept)/m.result.n]
			g.line(note,BLUE,15)
			g.rivers.small(g.body,head+"    ›",func():open_receipt(g,r,rec),0,0)
	var estimate=""
	if r.study.size() and r.study.all(func(item):return item.has("price")):
		var n=0.0
		for item in r.study:n+=item.price
		estimate="生成时合计估算 ¥%.4f。"%n
	g.line(estimate+"这里按当时记录重放，不发起新请求。",PALE,15)
	if r.key=="early":
		g.button(g.body,"换一座村子，看看没起作用的回信",func():research(g,"meeting"),0,2)
	else:g.button(g.body,"回木桥，看改变了选择的那一封",func():research(g),0,2)
	g.rivers.small(g.body,"‹  回演示目录",func():home(g))
	g.line("等信时，日子也在继续。回信送给当时参与过讨论的人，试不试由他们决定。" if r.get("post") else "这次等模型回复后再推进，方便复核。平时游戏会边演化边等。",PALE,15)

func open_receipt(g,r,rec):
	mode="study"
	room=r
	steps=Paths.replies(r)
	for i in steps.size():
		if steps[i].receipt.tag==rec.tag:jump(g,i);return

func index(g):
	frame(g,"晨光  ·  更多见闻","index")
	g.rivers.small(g.body,"‹   演示目录",func():home(g))
	g.line("按变化挑出的片段，有得也有失。",PALE,16)
	for e in guide.rooms:
		g.line(e.name,GOLD,19)
		g.rivers.small(g.body,"过了 %d 小时   ·   %d 人 → %d 人    ›"%[e.hour,e.start,e.population],func():summary(g,e),0,0)
		for item in e.stories:
			episode(g,item,e)
		if e.study:g.rivers.small(g.body,"跟读 AI 写回的 %d 封信    ›"%e.study.size(),func():research(g,e.key),0,0)

func episode(g,item,r={},list=[]):
	var cap=Paths.title(item)+"    ·    "+item.name+" "+item.kind+"   ›"
	var btn=g.rivers.small(g.body,cap,func():trace(g,item,r,list),0,1)
	image(btn,g.lessons.token(item.field))
	if item.flavor=="loss":btn.add_theme_color_override("font_color",PINK)
	btn.tooltip_text=item.sign+"    "+g.book.stamp(item.t)

func shorts(g,list):
	frame(g,"居民的成长故事","stories")
	g.line("点一个人，跟着他回到当时",GOLD,18)
	g.line("从亲身尝试、会面和传信里，选几次变化较大的经历。这里也保留了失手的时候。",MILK,16)
	for item in list:episode(g,item,{},list)
	g.rivers.small(g.body,"‹  返回演化",func():
		if g.past:g.back_live()
		g.rivers.show("学法",0,"群体"),0,0)

func summary(g,r):
	# Opening the last *archived* frame keeps the written story, map and
	# figures aligned after the visitor spends more time in a given room.
	if g.world!=int(r.id) or int(g.state.fid)!=int(r.fid):
		room=r
		mode="last"
		steps=[{"t":r.hour,"summary":true}]
		jump(g,0)
		return
	frame(g,r.name,"summary")
	g.line("十四天过去了" if int(r.hour)==336 else "河谷度过了 %d 小时"%r.hour,GOLD,20)
	g.note(r.summary)
	var nav=g.row(g.body,6)
	wide(g.rivers.small(nav,"看演化",func():g.rivers.show("学法",0,"群体"),120,0))
	wide(g.rivers.small(nav,"更多见闻",func():index(g),120,0))
	g.line("点一下就能看当时的村庄",MINT,16)
	var timeline=r.choices.duplicate()
	timeline.reverse()
	for i in timeline.size():
		var c=timeline[i]
		if c.p==null:continue
		var b=g.rivers.small(g.body,"%s   ·   %s    ›"%[g.book.stamp(c.t),c.title],func():
			room=r
			steps=Paths.almanac(r,timeline.map(func(q):return q.t))
			mode="village"
			jump(g,i),0,1)
		b.clip_text=true
		b.tooltip_text=c.body

func totals(g,key="delta"):
	var r=find_room(key)
	if g.world!=int(r.id) or int(g.state.fid)!=int(r.fid):
		room=r
		mode="totals"
		steps=[{"t":r.hour,"summary":true}]
		jump(g,0)
		return
	frame(g,"同一个村，三条路","totals")
	var rows=r.three.branches
	shown={"rows":rows}
	focus(g,r.choices[-1].p,2.0,61)
	var row=g.row(g.body,5)
	g.rivers.small(row,"河汊",func():totals(g),87,2 if key=="delta" else 0)
	g.rivers.small(row,"山口",func():totals(g,"ridge"),87,2 if key=="ridge" else 0)
	g.rivers.small(row,"另 12 张图",func():more(g),114,0)
	g.line("同样的 %d 人，十四天后"%r.start,GOLD,20)
	g.line("地形、居民和初始随机种子相同。让劳作时能用的经验不同，三边各自过日子。",MILK,16)
	if rows[1].stock>rows[2].stock:
		g.note("互相传授的村子，材料保得更好。可到了最后，他们的粮仓反而少了 %d 份粮。"%(rows[1].stock-rows[2].stock))
	else:
		g.note("这一次，互相学的村子比只靠自己的村子多出 %d 人，粮仓里也多了 %d 份粮。"%[rows[2].people-rows[1].people,rows[2].stock-rows[1].stock])
	var opt=g.row(g.body,7)
	wide(g.rivers.small(opt,"完整数字",func():detail(g,r),132,0))
	wide(g.rivers.small(opt,"亲手重跑",func():g.lessons.open_compare(g),143,0))
	g.button(g.body,"看 AI 怎样改写学习方法    ›",func():Studies.shelf(g),0,2)
	g.rivers.small(g.body,"‹   演示目录",func():home(g))
	g.line("背景是能互相学习的世界。三条历史会走向不同的地点，采到的材料也会不同。",PALE,15)

func more(g):
	if not guide.get("fresh"):home(g);return
	var f=guide.fresh
	frame(g,"另外十二座河谷","more")
	g.line("换了新地方，还能学会吗？",GOLD,20)
	shown={"rows":f.average,"average":true}
	g.line("四种地形，各换三次种子。每张地图从同一个起点独立演化三次，每次十四天。",MILK,16)
	g.note("允许互学后，%d 座村的完好率都高过每次从头试。和只靠个人经验比，%d 座更高，%d 座反而更低。"%[f.compare.quality[0].better,f.compare.quality[1].better,f.compare.quality[1].worse])
	g.line("能互学的村庄，%d 座期末存粮更多，%d 座更少。手艺进步，未必家家有余粮。"%[f.compare.stock[1].better,f.compare.stock[1].worse],GOLD,16)
	g.button(g.body,"看一次学了却吃亏的经历    ›",func():
		var r=find_room("ridge")
		trace(g,one_of(r,"loss"),r),0,2)
	var nav=g.row(g.body,4)
	wide(g.rivers.small(nav,"‹  河汊对照",func():totals(g),126,0))
	wide(g.rivers.small(nav,"演示目录",func():home(g),117,0))
	g.line("图上是 12 个额外种子的等权均值。四类劳作由原始 AI 程序和居民在本地完成，期间没再向外提问。",PALE,15)

func detail(g,r):
	frame(g,"三条历史  ·  完整数字","full")
	g.rivers.small(g.body,"‹  回三条路",func():totals(g,r.key),0,0)
	g.lessons.study_forks.result(g,r.three)

func ford(g):
	if g.futures.watching:
		g.toast("这边还在跟看，稍等片刻就会停下。")
		return
	pending={}
	begin_ford=true
	if g.past:g.back_live()
	g.send("dawnFord")

func storms(g):
	frame(g,"一夜琉璃","storms")
	g.line("如果明早，麦穗上长出了晶壳",GOLD,19)
	g.note("这场雨会给谷粒、果皮、木纹和岩层镀上一层薄晶。原来顺手的力道，到了明天也许就会把整把麦子打碎。")
	g.line("选一个已经生活了十四天的村子。找个地方降雨，跟看两天，村民会自己试出什么办法？",MILK,17)
	g.button(g.body,"去河汊   ·   村里的田多",func():g.crystal.prepare(g,"delta"),0,2)
	g.button(g.body,"去山口   ·   进林子看木工",func():g.crystal.prepare(g,"ridge"))
	g.line("在独立的离线分支里试玩。你可以移动落点和改变范围，挑选哪个行业会遇到新材料。",PALE,16)
	g.rivers.small(g.body,"‹  演示目录",func():home(g))

func bank(g):
	frame(g,"河对岸的野果","bank")
	focus(g,32896,5.25)
	g.line("河这头，只有一个饿着的人",GOLD,20)
	g.note("阿禾的饱食只剩 23。对岸有野果，眼前是一条河。接下来四小时，你会怎样帮他？")
	g.line("只改变眼前的环境。走不走，阿禾自己选。",MILK,16)
	var a=g.button(g.body,"分水  ·  在河面开一条路",func():intervene(g,"ford"),0,2)
	image(a,g.omens.stamp("ford"))
	var b=g.button(g.body,"甘霖  ·  让西岸长出果子",func():intervene(g,"rain"))
	image(b,g.omens.stamp("rain"))
	g.rivers.small(g.body,"自己选落点和神迹   ›",func():g.omens.select_spell(g,"ford",4),0,1)
	g.line("先看两种未来，最后由你选出手或旁观。",MINT,15)

func intervene(g,kind):
	g.point=32896 if kind=="ford" else 32893
	g.omens.select_spell(g,kind,4)
	g.futures.begin(g,4)

func draw(g):
	if g.page!=PAGE or not g.card.visible:return
	if display=="home":news.draw(g)
	elif display=="bank":
		Signs.mark(g,32894,"阿禾  ·  饱食 23",PINK,0,35)
		Signs.mark(g,32898,"河对岸的野果",GOLD,0,35)
	elif shown and shown.get("album"):g.album.draw(g,shown)
	elif shown and mode=="road":Road.draw(g,shown)
	elif shown and mode=="intention":g.intentions.draw(g,shown)
	elif shown:Signs.draw(g,shown)
