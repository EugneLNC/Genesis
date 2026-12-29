extends RefCounted
# The same interactive sequence is used in the game and for the film.
# The director only selects existing public frames. HUD figures are read
# directly from the saved jobs and the independent experiment's receipts.
const S=preload("res://path_signs.gd")
const Studies=preload("res://dawn_studies.gd")
const Paths=preload("res://learning_paths.gd")
const RATE=15
var reel=[]
var at=0
var run=false
var wait=0.0
var duration=0.0
var running_label
var pause_button
var counter
var hour=-1
var final_hour=-1
var folder=""
var recording=false
var serial=0
var num=0
var dbcheck=false
var actual={}
var taken=0

func append(room,b,part,title,narration,caption,detail,seconds,cam=-1,lead=0):
	var row={"key":room.key,"part":part,"title":title,"text":narration,"headline":caption,"explain":detail,
		"length":seconds,"lead":lead,"beat":b,"p":b.p if cam<0 else cam}
	reel.append(row)

func mount(g):
	reel=[]
	var delta=g.dawn.find_room("delta")
	var x=g.dawn.one_of(delta,"share")
	if not x:return false
	var y=Paths.make(x)
	if y.size()!=4 or not g.dawn.guide.get("fresh"):return false
	var part="一   ·   一把谷穗"
	append(delta,y[0],part,"谷粒落了一地","%s在田里遇到了%s。\n他用「%s」，只保住 %d%%。"%[x.name,x.sign,x.last.what,x.last.quality],
		"下一次，他还会这样收吗？","这次失手留在了他自己的记忆里。",4.2,x.p,12)
	append(delta,y[1],part,"田埂上的另一次尝试","有人试过「%s」，保住了 %d%%。%d 位村民碰面时，把这次做法记进了第 %d 稿。"%[x.discussed.hand,x.discussed.quality,x.discussed.size,x.v],
		"经验怎样传到别人手里？","每个人只知道自己见过、听过的事。",4.0,x.p,8)
	append(delta,y[2],part,"消息到了","%s把办法带给%s。过了 %d 个小时，%s才决定试一试。"%[x.who,x.name,x.via.at-x.via.t,x.name],
		"%s  →  %s"%[x.who,x.name],"村民有权试用，也能拒绝。",3.6,x.p,11)
	append(delta,y[3],part,"这回收下了多少？","再遇到快落粒的谷穗，%s选择「%s」。这一次，他保住 %d%%，收到 %d 份粮。"%[x.name,x.what,x.quality,x.qty],
		"把同一批谷穗交给三种做法","前两种只在当时试算。右边才是他实际收下的粮。",6.9,x.p,5)
	var red=g.dawn.find_room("red")
	var crop=Studies.find(g,"red",52,"parent","收割")
	var wood=Studies.find(g,"red",67,"parent","伐木")
	var slip=Studies.find(g,"red",38,"parent","伐木")
	if not crop or not wood or not slip:return false
	var turns=crop.beats
	var p=turns[0].p
	part="二   ·   会改写的手稿"
	append(red,turns[0],part,"另一座山谷","山口的三位居民交换了亲手试过的做法，带着第 29 稿，向 AI 请教。",
		"谁能改变他们学习的方法？","问题由居民自己提出。等待期间，他们继续照常过日子。",4.0,p,10)
	append(red,turns[1],part,"AI 寄回了第 38 稿","AI 重写了两个函数。一个决定眼下怎么做，另一个决定听过邻居的经历后，怎样写出下一稿。",
		"第 29 稿    →    第 38 稿","回信送到三个人手里。由他们决定用不用。",6.6,p,9)
	append(red,turns[2],part,"第一次续写","居民把新见闻写进手稿。他们谈到了两种收青穗的办法，做出来都只保住了六成左右。",
		"38    →    42","从这里开始，沿着同一支手稿追下去。",3.9,p,9)
	append(red,turns[3],part,"又有人试出了新做法","这次有人试了「齐腰割」。两次的完好率是 91% 和 95%。会面后，居民又添了一稿。",
		"38    →    42    →    52","这两次续写都在本地完成。居民沿用回信的学法，把新的亲历写进去。",4.3,p,10)
	var b=turns.back().check
	append(red,turns.back(),part,b.name+"的青穗","沿用上一稿，会用「%s」。拿到第 %d 稿，%s改用「%s」。"%[b.before,b.v,b.name,b.after],
		"同一批青穗，多收一份","只更换手稿。人、材料、个人记忆和抽到的机会都一样。",5.6,p,8)
	b=slip.case
	append(red,slip.beats.back(),part,"也会学错","同一封回信传到别处，%s改用「%s」。他少收了 %d 份木料。"%[b.name,b.after,b.oldQty-b.qty],
		"新的办法，也会让人吃亏","阿枫用的是最初那封回信，和阿芽拿到的版本不同。",5.0,34169,9)
	var k=wood.beats
	append(red,k[-2],part,"第三次续写",k[-2].text,
		"38    →    42    →    52    →    67","在第 52 稿的基础上，村民又记下了别人的一次尝试。",4.0,34169,9)
	b=wood.case
	append(red,k.back(),part,b.name+"的白木","同样是伐木，%s照着后来这稿，改用「%s」，到手 %d 份。"%[b.name,b.after,b.qty],
		"这一次，木料也多了一份","左边是上一稿对同一批木料的试算。",5.2,34169,7)
	var air=g.dawn.find_room("air")
	var daily=Studies.find(g,"air",31,"parent","运粮入仓")
	if not daily:return false
	part="三   ·   选择也会变"
	b=daily.case
	append(air,daily.beats.back(),part,"先传信，还是先运粮？","另一处河谷，一位运粮人面对相同的机会。照旧会选「%s」，这回选了「%s」。"%[b.before,b.after],
		"行为变了，结果还得继续看","这是两套程序在同一时刻的选择。选择运粮，未必就能送到。",5.0,-1,12)
	for a in [["salt",40],["meeting",22]]:
		var room=g.dawn.find_room(a[0])
		var test=Studies.find(g,a[0],a[1],"writer")
		if not test:return false
		b=test.case
		var positive=b.actual>b.initial
		append(room,test.beats.back(),"四   ·   只换学习方法",b.name+"的"+b.sign,
			"把同一份见闻和原稿交给新旧学法，各自写出下一稿。再让%s用这两稿处理同一批材料。"%b.name,
			"保住得更多，到手却一样多" if positive else "另一次会面，旧学法更合适",
			"两种做法都只能收下 1 份。" if positive else "两份变一份。得把失败也一起记下来。",5.8,-1,8)
	var f=g.dawn.guide.fresh
	var measured=f.compare.quality[1]
	var balance=f.compare.stock[1]
	var stats={"p":x.p,"t":delta.hour,"average":true,"rows":f.average}
	append(delta,stats,"尾声   ·   十二座河谷","换个地方，还能学会吗？",
		"另外 12 张地图，每张从同一起点跑三次，每次 14 天。能互相学的村庄中，%d 座的材料完好率高过只靠个人经验的村庄。"%measured.better,
		"手艺有长进，粮仓未必更满","期末存粮有 %d 座更多、%d 座更少。村民还得学会怎样过日子。"%[balance.better,balance.worse],7.8,-1,12)
	return true

func active(g):
	return g.page==g.dawn.PAGE and g.dawn.mode=="riverfilm" and g.dawn.display=="tour" and g.card.visible

func start(g,auto=true):
	if not mount(g):
		g.toast("演示片段不全，仍然可以翻阅单个故事。",true)
		run=false
		return
	taken=0
	run=auto
	change(g,0,true)

func change(g,n,roll=false):
	if n<0 or n>=reel.size():return
	at=n
	var d=reel[at]
	final_hour=int(d.beat.t)
	hour=final_hour-int(d.lead) if roll else final_hour
	serial+=1
	duration=0
	seek(g)

func seek(g):
	var d=reel[at]
	var room=g.dawn.find_room(d.key)
	var b={"t":hour}
	if hour==final_hour:b=d.beat
	g.dawn.begin(g,room,[b],"riverfilm")

func loaded(g):
	var d=reel[at]
	var b=d.beat
	actual=b if hour==final_hour else {}
	var enough=not actual.is_empty()
	g.dawn.frame(g,"晨光  ·  学习实录","tour")
	g.dawn.focus(g,d.p,3.35,90)
	g.point=int(b.p) if enough else int(d.p)
	g.refresh_coord()
	g.notice.hide()
	g.line("%s    %02d / %02d"%[d.part,at+1,reel.size()],S.GOLD,18)
	g.line(d.title,S.IVORY,23)
	if enough:
		g.note(d.text)
		g.line(d.headline,S.MINT,18)
		g.line(d.explain,S.IVORY,16)
	else:
		g.line("沿着河谷的记录，回到事情发生前。",S.FADE,17)
		g.line("距这一幕还有 %d 小时"%(final_hour-hour),S.MINT,16)
	var bar=g.row(g.body,5)
	var last=at+1==reel.size() and enough
	pause_button=g.rivers.small(bar,"从头看" if last else "暂停" if run else "继续",func():
		if last:start(g)
		else:toggle(g),100,2)
	g.rivers.small(bar,"上一幕",func():manual(g,-1),98,0).disabled=at==0
	g.rivers.small(bar,"下一幕",func():manual(g,1),98,0).disabled=last or at+1==reel.size()
	if enough and b.get("paper"):
		g.rivers.small(g.body,"查第 %d 稿的程序    ›"%b.paper,func():
			run=false
			g.rivers.show("学法",0,"群体",b.paper),0,1)
	if enough and b.get("rows"):
		g.button(g.body,"自己试一次    ·    一封信，三条路",func():stop(g);g.ink.menu(g),0,2)
		g.button(g.body,"在地图上降一场琉璃雨",func():stop(g);g.dawn.storms(g))
	g.rivers.small(g.body,"‹   演示目录",func():stop(g);g.dawn.home(g),0,1)
	g.line("实机历史回放  ·  空格暂停，左右键逐幕翻看",S.FADE,14)
	if enough:
		duration=d.length
		taken+=1
		if recording or dbcheck:print("TOUR MOMENT ",at+1," ",d.key," ",hour," ",d.title," ",num)
	else:duration=0.134
	wait=duration
	g.queue_redraw()

func stop(g):
	run=false
	if active(g):g.dawn.mode=""

func manual(g,dir):
	if g.dawn.pending:return
	run=false
	change(g,at+dir)

func toggle(g):
	if g.dawn.pending:return
	if at+1==reel.size() and hour==final_hour:start(g);return
	run=not run
	if is_instance_valid(pause_button):pause_button.text="暂停" if run else "继续"
	g.queue_redraw()

func keys(g,e):
	if not active(g) or recording or not (e is InputEventKey and e.pressed and not e.echo):return false
	match e.keycode:
		KEY_SPACE:toggle(g)
		KEY_LEFT:manual(g,-1)
		KEY_RIGHT:manual(g,1)
		KEY_ESCAPE:stop(g);g.dawn.home(g)
		_:return false
	return true

func clock(g,dt):
	if not run or g.dawn.pending:return
	if not active(g):run=false;return
	wait-=dt
	if wait>0:
		g.queue_redraw()
		return
	if hour<final_hour:
		hour+=1
		seek(g)
	elif at+1<reel.size():change(g,at+1,true)
	else:
		run=false
		g.queue_redraw()

func draw(g):
	if not active(g):return
	var h=g.get_viewport_rect().size
	var d=reel[at]
	var w=clampf(h.x-895,488,655)
	var midpoint=roundf((h.x-345)/2)
	var top=Vector2(roundf(maxf(296,midpoint-w*.5)),119)
	var tone=Color(actual.get("tone","ffda81"))
	var label=d.headline if actual else d.title
	S.slab(g,Rect2(top,Vector2(w,57)),tone,"10283bf6")
	var line_size=25
	while line_size>17 and g.ui_font.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,line_size).x>w-24:line_size-=1
	S.caption(g,top+Vector2(0,35),w,label,line_size,S.IVORY)
	for i in reel.size():
		var wi=(w-30)/reel.size()
		var p=top+Vector2(15+wi*i,46)
		g.draw_rect(Rect2(p,Vector2(wi-3,4)),Color("405c6e"))
		if i>at:continue
		var k=clampf(1-wait/maxf(duration,0.01),0,1) if i==at and actual else 0 if i==at else 1
		g.draw_rect(Rect2(p,Vector2((wi-3)*k,4)),tone if i==at else S.MINT)
	if not actual:return
	if actual.has("rows"):
		S.compare(g,actual.rows,true)
		return
	if actual.has("check"):S.duel(g,actual.check)
	elif actual.get("pair"):S.trio(g,actual.x)
	elif actual.has("what"):S.single(g,actual)
	if d.key=="red" and not actual.has("check"):manuscript(g,midpoint,h.y)
	if actual.get("face"):S.mark(g,actual.p,actual.face,tone,0,29)

func record(g):
	recording=true
	folder=OS.get_environment("GENESIS_DAWN_FRAMES").replace("\\","/").trim_suffix("/")
	var valid=folder.begins_with("G:/GenesisTour-") and folder.count("/")==1 and DirAccess.dir_exists_absolute(folder)
	if not valid or DisplayServer.get_name()=="headless":print("TOUR INVALID CAPTURE");g.get_tree().quit(2);return
	var limit=Time.get_ticks_msec()+30000
	while not g.dawn.active() and Time.get_ticks_msec()<limit:await g.get_tree().process_frame
	if not g.dawn.active():g.get_tree().quit(2);return
	await g.get_tree().process_frame
	if OS.get_environment("GENESIS_DAWN_DAY")=="wind":
		await g.wind.tour.begin(g,folder)
		return
	if OS.get_environment("GENESIS_DAWN_DAY")=="choices":
		await g.daily.capture(g,folder)
		return
	start(g)
	var until=Time.get_ticks_msec()+240000
	while run and Time.get_ticks_msec()<until:
		if g.dawn.pending or not active(g):
			await g.get_tree().process_frame
			if g.errors:break
			continue
		var image=await g.captured_frame()
		if not image or image.get_size()!=Vector2i(1920,1080):break
		var path=folder+"/%05d.jpg"%num
		if FileAccess.file_exists(path) or image.save_jpg(path,0.985)!=OK:break
		num+=1
		clock(g,1.0/RATE)
	if taken!=reel.size() or g.errors or run or num<900:
		print("TOUR INCOMPLETE ",[num,taken,g.errors])
		g.get_tree().quit(2)
		return
	print("TOUR DONE ",num," ",taken)
	g.get_tree().quit()

func manuscript(g,mid,h):
	var y=h-302
	var a=Vector2(floorf(mid-303),y)
	var paper=int(actual.get("paper",29))
	var topic={
		29:["村民提出问题","亲手试过    ·    三人碰面    ·    一起请教"],
		38:["AI 写回来的判断","亲历一次保住 85%，或多次平均达到 70%，就值得推荐。"],
		42:["这份手稿保留的见闻","连秆打  60%        兜穗收  63%"],
		52:["同一种手法，两次好收成","齐腰割  91%        齐腰割  95%"],
		67:["村民又写下一次伐木经历","松软的白木     ·     削薄片     ·     93%"]}
	var p=[29,38,42,52,67]
	if not topic.has(paper):return
	S.slab(g,Rect2(a,Vector2(606,146)),S.BLUE)
	S.caption(g,a+Vector2(0,31),606,topic[paper][0],19,S.GOLD)
	S.caption(g,a+Vector2(0,65),606,topic[paper][1],18,S.IVORY)
	var here=p.find(paper)
	for i in range(p.size()):
		var ink=S.GOLD if i==here else S.MINT if i<here else S.FADE
		var q=a+Vector2(20+i*117,87)
		if i:S.caption(g,q+Vector2(-28,28),26,"›",21,S.FADE)
		S.slab(g,Rect2(q,Vector2(94,40)),ink,"305267" if i==here else "1a3345",8)
		S.caption(g,q+Vector2(0,27),94,("第 %d 稿"%p[i]) if i<=here else "·",18,ink)
