extends RefCounted
# A guided playthrough. Every branch is opened through the same entry point
# as a player. Only pause lengths and the chosen readers are scripted.
const S=preload("res://path_signs.gd")
const FPS=15
var g
var wind
var branch
var folder=""
var count=0
var moments=0
var run=false
var title=""
var story=""
var segment=""
var rate=0.0
var low=false
var held=false
var stopped=false
var bar=Rect2()
var reason=""

func begin(game,dest=""):
	if run or not game.dawn.active() or not game.dawn.find_room("bankroad"):return
	g=game
	wind=g.wind
	branch=g.futures
	folder=dest
	count=0
	moments=0
	run=true
	stopped=false
	reason=""
	held=false
	low=false
	rate=0
	wind.art.manual=folder!=""
	var ok=await visit()
	wind.art.manual=false
	run=false
	g.queue_redraw()
	if folder:
		if not ok or count<900 or g.errors:
			print("WIND STORY INCOMPLETE ",[count,moments,title,reason,g.errors,branch.reason,g.page,g.state.t])
			g.get_tree().quit(2)
		else:
			print("TOUR DONE ",count," ",moments)
			g.get_tree().quit()
	elif not ok and not stopped:
		g.toast("这次的经历有了变化，已停在实况。"+reason,true)
	g=null
	wind=null
	branch=null

func input(game,event):
	if not run:return false
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode==KEY_ESCAPE:cancel()
		elif event.keycode==KEY_SPACE and not folder and game.status.paused:held=not held
		elif event.keycode==KEY_F11:return false
	if event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT:
		if bar.has_point(event.position) and not folder:cancel()
	return event is InputEventMouseButton or event is InputEventKey or event is InputEventScreenTouch

func cancel():
	if stopped:return
	stopped=true
	held=false
	if branch.running:
		wind.auto=-1
		branch.stop(g)
	elif branch.watching:g.send("stopOmenWatch")
	elif g.status.get("letterEnd"):g.send("pause")
	if not folder:g.toast("已退出讲述，可以自己接着玩。")

func wait_for(test,goal,seconds=70):
	var limit=Time.get_ticks_msec()+seconds*1000
	title=goal
	story="正在这座河谷里推演……"
	low=true
	rate=0
	g.queue_redraw()
	while not stopped and (held or not test.call()):
		if held:limit=Time.get_ticks_msec()+seconds*1000
		if g.errors or Time.get_ticks_msec()>limit:
			reason=goal
			return false
		await g.get_tree().process_frame
	return not stopped

func clip(frames,lead,line,move="",offset=0,span=0,lower=false):
	if stopped:return false
	for j in 3:await g.get_tree().process_frame
	title=lead
	story=line
	low=lower
	rate=0
	if folder:print("TOUR MOMENT ",moments," bankroad ",int(g.state.t)," ",lead," ",count)
	moments+=1
	var stamp=Time.get_ticks_msec()
	var k=0
	while k<frames and not stopped:
		rate=float(k+1)/frames
		if move=="path":
			wind.to_hour(g,offset+mini(span,floori(rate*1.32*(span+1))))
		if move=="air" and folder and wind.art.flight:
			wind.art.flight.age=float(k)/FPS
		g.queue_redraw()
		if folder:
			var img=await g.captured_frame()
			var path=folder+"/%05d.jpg"%count
			if not img or img.get_size()!=Vector2i(1920,1080) or FileAccess.file_exists(path) or img.save_jpg(path,.985)!=OK:
				reason="写入画面失败"
				return false
			k+=1
			count+=1
		else:
			await g.get_tree().process_frame
			if held:stamp=Time.get_ticks_msec()-int(1000.0*k/FPS)
			else:k=floori((Time.get_ticks_msec()-stamp)*FPS/1000.0)
	if move=="air" and folder:wind.art.flight={}
	return not stopped

func person(label):
	for i in branch.reads.cases.size():
		if branch.reads.cases[i].name==label:
			wind.select_case(g,i)
			return true
	return false

func load_letter():
	wind.demo(g)
	if not await wait_for(func():return g.page==wind.PAGE and not wind.pending and wind.mode=="setup" and wind.d.get("t")==184 and g.state.t==184 and wind.d.get("book") and int(wind.d.get("fid",-1))==int(g.state.fid),"翻到那次会面"):return false
	var b=wind.d.book
	return b.v==78 and b.lineage==56 and b.reader=="陶山光"

func send_run():
	wind.try_day(g,1)
	if not await wait_for(func():return branch.watching and wind.art.flight,"风从村口起"):return false
	if not await clip(52,"一人一封，送到六个人手里","你只选了落点。他们会自己决定要不要试。","air",0,0,true):return false
	return await wait_for(func():return wind.showing(g) and branch.last.get("cast") and g.state.t==208,"跟着村民过完这一天")

func visit():
	segment="一   ·   纸鸢起飞前"
	if not await load_letter():return false
	var b=wind.d.book
	if not b.idea.contains("采木") or not b.idea.contains("赶路"):return false
	g.dawn.focus(g,b.p,2.94)
	if not await clip(66,"六个小时，一根木头也没带回来","村民把这件事写了下来。该怪采木的办法吗？"):return false
	if not await clip(84,"AI 翻了翻记录，四小时花在了路上","它改了判断和学习的办法。下次可以先换个目标。"):return false
	g.dawn.focus(g,wind.target,2.4,28)
	if wind.town!="芦苇" or wind.d.drop.n!=6:return false
	if not await clip(72,"村民又改了几次，写到第 78 稿","把陶山光用过的这份办法，交给芦苇村。"):return false
	segment="二   ·   芦苇村"
	if not await send_run():return false
	var q=branch.last.wind
	if q.accepted!=3 or q.declined!=3 or q.learned!=2 or not person("阿竹"):return false
	var c=wind.open_case
	if c.split!=12 or c.left[12][1]!="采石" or c.right[12][1]!="收割":return false
	if not await clip(79,"三人没采纳，三人接下，只有两人试过","先看阿竹。头 11 小时，两条路的行动和位置一样。","path",0,11):return false
	wind.to_hour(g,12)
	if not await clip(89,"第 12 小时，阿竹改去收割","蓝色是假如没收到信。金色是他收到信后的实况。"):return false
	if not await clip(58,"几小时后，两边都在收割","看看阿竹站在哪儿。做的事情一样，人却没在同一处。","path",16,1):return false
	if not person("阿鱼") or wind.open_case.x.state!="未采纳" or wind.open_case.split!=19:return false
	if not await clip(79,"阿鱼没采纳，生活就会照旧吗？","第 19 小时，阿鱼的两条路也分开了。","path",14,5):return false
	if not q.changed or q.changed[0].v!=89 or q.changed[0].name!="阿木":return false
	wind.after.inspect(g,q)
	if not await clip(79,"第 23 小时，阿木和邻居们续写了第 89 稿","他们谈起怎样收青穗。新做法到了田里，还管用吗？"):return false
	segment="三   ·   到田里试试看"
	wind.after.follow(g,q)
	if not await wait_for(func():return wind.mode=="study" and g.state.t==256 and wind.d.get("t")==256 and g.status.paused,"跟到传书后的第三天"):return false
	var end=wind.d.pages[0]
	var check=end.changed[0]
	if not check.get("work") or check.work.n!=7 or check.work.diff!=1 or check.plan.n!=22 or check.plan.diff!=0:return false
	var row=check.work.first
	if row.t!=229 or row.initial!=76 or row.actual!=86 or row.qty!=2 or row.oldQty!=2:return false
	if not await clip(73,"七次动手，只有一次换了做法","另有 22 次决定去哪、做什么，两份手稿给的选择都一样。"):return false
	wind.after.replay(g,end,row)
	if not await wait_for(func():return g.past and g.state.t==row.t and wind.mode=="paper","回到阿棠收割的那天"):return false
	if not await clip(92,"阿棠用「连秆打」，多保住了一些青穗","旧稿试算 76%，新稿实收 86%。装进袋里的都是两份。"):return false
	segment="四   ·   换个地方"
	if not await load_letter():return false
	wind.destination(g,31350)
	if not await wait_for(func():return wind.town=="苍松" and wind.d.p==31350 and wind.d.drop.n==6,"回到同一个傍晚"):return false
	if not await clip(70,"回到第八天的傍晚，把信改寄苍松","同一份手稿，同样的风，只换个地方。"):return false
	if not await send_run():return false
	q=branch.last.wind
	if q.readers!=4 or q.passed!=2 or q.learned!=3 or q.rewrites:return false
	if not person("阿禾"):return false
	if not await clip(62,"这里有三人试过，阿禾是其中一个","阿禾第一次试用，是在村里拾蛋。","path",1,3):return false
	wind.villages.trace(g,q)
	if not await wait_for(func():return g.past and g.state.t==205 and wind.mode=="tie","沿着转手的信走"):return false
	var rows=wind.villages.replay.list
	if rows.size()!=2 or rows[0].name!="阿栗" or rows[1].name!="夏安游" or rows[0].state!="未读" or rows[1].tried!=208:return false
	if not await clip(59,"阿禾又把这份手稿传给阿栗","第一天结束了，阿栗还没读。"):return false
	wind.villages.trace(g,q,1)
	if not await wait_for(func():return g.past and wind.mode=="tie" and not g.dawn.pending,"再看一封家书"):return false
	if not await clip(66,"还有一封传到了家人夏安游手里","三小时后，夏安游也试了。"):return false
	g.back_live()
	wind.villages.compare(g)
	if not wind.villages.pair or wind.mode!="villages":return false
	segment="尾声   ·   第一天的两种结果"
	if not await clip(114,"在芦苇，手稿被改写。在苍松，多了两位收信人。","两次实寄都只比头一天。下一封信，你想送到哪里？", "",0,0,false):return false
	return true

func draw(view):
	if not run or stopped:return
	var h=view.get_viewport_rect().size
	var w=clampf(h.x-799,536,741)
	var left=floorf((h.x-w-238)*.5)
	var y=h.y-265 if low else 116
	if wind.mode=="villages" and not low:y=115
	var board=Rect2(left,y,w,111)
	var tint=S.GOLD if segment.begins_with("一") or segment.begins_with("二") else S.MINT
	S.slab(view,board,tint,"10283afb",13)
	var home=board.position
	wind.art.kite(view,home+Vector2(37,55),46)
	S.caption(view,home+Vector2(0,25),w,segment,16,tint)
	var sz=24
	while sz>15 and view.ui_font.get_string_size(title,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x>w-116:sz-=1
	S.caption(view,home+Vector2(0,56),w,title,sz,S.IVORY)
	sz=18
	while sz>14 and view.ui_font.get_string_size(story,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x>w-108:sz-=1
	S.caption(view,home+Vector2(0,86),w,story,sz,S.IVORY)
	view.draw_rect(Rect2(home+Vector2(22,100),Vector2(w-44,3)),Color("355164"))
	if rate>0:view.draw_rect(Rect2(home+Vector2(22,100),Vector2((w-44)*rate,3)),tint)
	if folder:return
	bar=Rect2(home+Vector2(w-67,6),Vector2(55,34))
	S.slab(view,bar,Color("7092a3"),"29465c",7)
	S.caption(view,bar.position+Vector2(0,23),55,"退出",16,S.IVORY)
	if held:S.caption(view,home+Vector2(59,24),120,"空格继续",16,S.GOLD)
