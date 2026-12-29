extends RefCounted
const Board=preload("res://letter_field.gd")
const Studies=preload("res://dawn_studies.gd")
const MINT=Color("91ebc5")
const SKY=Color("9cd9ff")
const PALE=Color("b3cdd7")
const GOLD=Color("ffde86")
const PAPER=Color("fff4de")
const ROSE=Color("ffab93")
var board=Board.new()
var answer={}
var playing=false
var hour=0
var hours=72
var request=0
var running=false
var status
var slider
var toggle
var timing
var timer=0.0
var reason=""
var spec={}
var selected=0
var key=""
var page_no=0

func visible(g):
	return g.page==g.dawn.PAGE and g.card.visible and g.dawn.display=="forks"

func reset():
	request+=1
	running=false
	playing=false
	answer={}
	spec={}
	reason=""
	board.reset()

func open(g,v,t,room={}):
	if running:
		if spec.get("v")==int(v) and spec.get("t")==int(t) and int(spec.world)==int(g.world):paint(g)
		else:g.toast("另一封信正在试读，请等读完或停下那一次。")
		return
	if int(spec.get("v",-1))!=int(v) or int(spec.get("t",-1))!=int(t) or spec.get("world")!=g.world:
		reset()
		spec={"v":int(v),"t":int(t),"world":g.world}
		hours=72
		selected=0
		hour=0
		key=room.get("key","")
		page_no=0
	paint(g)

func gate(g,r,rec):
	if running and int(r.id)!=g.world:
		g.toast("另一座村子的试读还没结束。")
		return
	g.dawn.begin(g,r,[{"t":rec.at,"v":rec.id}],"letter")

func sample(g,id,v):
	var r=g.dawn.find_room(id)
	for item in r.get("study",[]):
		if item.get("id")==v:
			gate(g,r,item)
			return

func menu(g):
	if running:paint(g);return
	playing=false
	g.dawn.frame(g,"一封信，三条路","letter-list")
	g.line("如果当时没把信交给他们？",GOLD,19)
	g.line("选一封实际寄回的信。村民会从同一刻出发，各过几天自己的日子。",PAPER,17)
	var intro=[
		["赶路人改了主意","传信还是运粮，可能只差一句话。","air",31],
		["田里的新办法","信到以后，村民能不能自己接着写？","red",38],
		["果林里的一场会面","村民在果林讨论，山石也会受影响吗？","salt",18],
		["无人改道的一封信","改了程序，也可能没人改变行动。","early",18]]
	for i in intro.size():
		var v=intro[i]
		g.rivers.small(g.body,v[0]+"    ›",func():sample(g,v[2],v[3]),0,2 if not i else 0)
		g.line(v[1],PALE,15)
	g.rivers.small(g.body,"‹   演示目录",func():g.dawn.home(g))
	g.line("本地推演，不额外计费。原世界不受影响。",MINT,15)

func arm(g,n):
	if running:return
	hours=n
	answer={}
	reason=""
	hour=0
	page_no=0
	selected=0
	playing=false
	board.reset()
	paint(g)

func start(g):
	if running or not spec:return
	running=true
	playing=false
	request+=1
	reason=""
	answer={}
	board.reset()
	hour=0
	g.send("letterStudy",{"request":request,"t":spec.t,"v":spec.v,"hours":hours})
	paint(g)

func receive(g,m):
	if request!=int(m.request) or int(g.world)!=int(m.world):return
	if m.has("running"):return
	if m.has("elapsed"):
		if visible(g) and is_instance_valid(status):status.text="并肩推演中    ·    已过 %d / %d 小时"%[m.elapsed,hours]
		return
	running=false
	if m.has("result"):
		answer=m.result
		selected=0
		page_no=0
		board.prepare(self,subject())
		hour=highlight() if subject() else hours
		if visible(g):paint(g)
		else:g.toast("三座村子都走完了，在原来的信上看结果。")
	else:
		reason=m.get("error","试算已停止。原来的河谷没有受到影响。")
		if visible(g):paint(g)

func subject():
	if not answer or not answer.featured:return {}
	return answer.featured[selected]

func highlight():
	var s=subject()
	return int(s.get("walk",s.get("first",hours)))

func move(g,n):
	hour=clampi(int(n),0,hours)
	if is_instance_valid(slider):slider.set_value_no_signal(hour)
	if is_instance_valid(timing):timing.text="投信后 %d 小时    ·    共 %d 天"%[hour,hours/24]
	g.queue_redraw()

func play(g,b):
	playing=b
	timer=0
	if toggle and is_instance_valid(toggle):toggle.text="暂停" if playing else "从头走" if hour==hours else "往后走"

func run(g):
	if not playing and hour>=hours:move(g,0)
	play(g,not playing)

func next(g):
	selected=(selected+1)%answer.featured.size()
	board.prepare(self,subject())
	hour=highlight()
	paint(g)

func advance(g,dt):
	if not visible(g):return
	if not answer or not playing:return
	timer+=dt
	if timer>=0.29:
		timer=fmod(timer,0.29)
		move(g,hour+1)
		if hour>=hours:play(g,false)

func replay(g,n):
	move(g,n)
	play(g,false)

func back(g):
	if not key.is_empty():menu(g);return
	if g.past:g.back_live()
	g.rivers.show("学法",0,"群体")

func buttons(g):
	var bar=g.row(g.body,6)
	var r=g.rivers
	for n in [24,72,168]:
		g.dawn.wide(r.small(bar,"%d 天"%(n/24),func():arm(g,n),92,2 if hours==n else 0))

func paint(g):
	playing=false
	g.dawn.frame(g,"一封信，三条路","forks")
	var r=g.rivers
	if not answer:
		g.line(g.book.stamp(spec.t)+"    ·    第 %d 稿"%spec.v,GOLD,19)
		g.line("从信刚送到、还没人试过的那一刻分开。",PAPER,17)
		g.line("没投递",SKY,18)
		g.line("收信人没有拿到这份新稿。",PALE,16)
		g.line("只能读，不能改",GOLD,18)
		g.line("能用也能教。只在用这份稿子讨论时，暂停写下一稿。",PALE,16)
		g.line("读了还能接着改",MINT,18)
		g.line("试不试、怎样传、还改不改，交给村民。",PALE,16)
		if running:
			status=g.line("三座村子都在推演中……",MINT,17)
			r.small(g.body,"停止试算",func():g.send("stopStudy",{"request":request,"target":"letterStudy"}))
		else:
			buttons(g)
			if reason:g.line(reason,ROSE,16)
			g.button(g.body,"一起走过这 %d 天   ›"%(hours/24),func():start(g),0,2)
			r.small(g.body,"‹   换封信" if key else "‹   返回演化",func():back(g))
		g.line("三边以后都不再接收外部回信，日常学习照常。只在本机试算。",PALE,15)
		return
	if page_no==1:score(g);return
	g.line("第 %d 稿送给了 %d 人"%[spec.v,answer.origin.size],GOLD,19)
	var s=subject()
	if s:
		var nav=g.row(g.body,4)
		var b=r.small(nav,"跟着"+s.name+"    换人 ›" if answer.featured.size()>1 else s.name,func():next(g),147,0)
		g.dawn.wide(b)
		g.dawn.wide(r.small(nav,"看走向不同的那一刻",func():replay(g,highlight()),150,1))
		var focus="第 %d 小时，%s的行动、储备或状态开始出现差异。"%[s.first,s.name]
		g.line(focus,PAPER,16)
	else:
		g.line("没有观察到这些居民的行动、储备或状态出现差异。",PAPER,16)
	timing=g.line("",MINT,16)
	slider=HSlider.new()
	slider.min_value=0
	slider.max_value=hours
	slider.step=1
	slider.custom_minimum_size=Vector2(0,29)
	g.body.add_child(slider)
	slider.value_changed.connect(func(v):replay(g,v))
	var bar=g.row(g.body,5)
	g.dawn.wide(r.small(bar,"‹ 一小时",func():replay(g,hour-1),86,0))
	toggle=r.small(bar,"往后走",func():run(g),88,2)
	g.dawn.wide(toggle)
	g.dawn.wide(r.small(bar,"一小时 ›",func():replay(g,hour+1),86,0))
	move(g,hour)
	play(g,false)
	var pop=int(answer.changed)
	g.note("比较了起初就在河谷的 %d 人。到第 %d 天结束，有 %d 人经历了不同的日子。"%[answer.count,hours/24,pop])
	g.button(g.body,"看最后的变化   ›",func():
		hour=hours
		page_no=1
		paint(g),0,2)
	links(g)
	g.line("画面按小时取自这次试算。只圈同一条生命，面板显示这一带的人、田地与建筑。",PALE,14)

func links(g):
	var bar=g.row(g.body,5)
	g.dawn.wide(g.rivers.small(bar,"换天数",func():arm(g,hours),94,0))
	g.dawn.wide(g.rivers.small(bar,"换封信" if key else "返回演化",func():back(g),96,0))
	if key:g.dawn.wide(g.rivers.small(bar,"演示目录",func():g.dawn.home(g),96,0))

func score(g):
	var a=answer.rows
	var q=a[2]
	g.line("这 %d 天里，信传了多远？"%(hours/24),GOLD,19)
	if q.generated:g.note("有 %d 人试过这封信或由它衍生的手稿。后来又写出 %d 稿，%d 稿有人试过。"%[q.readers,q.generated,q.tried])
	elif q.readers:g.note("%d 人试过这份新稿。这段时间内，还没看到有人在它的基础上继续改写。"%q.readers)
	else:g.note("这段时间里，没有看到居民试用这封信。")
	for i in 3:
		var u=a[i]
		g.line(Board.NAMES[i]+"    ·    存粮 %d 份"%u.stock,Board.INKS[i],17)
		g.line("传信 %d 次，分食 %d 次，劳作 %d 批。"%[u.signals,u.gifts,u.n],PAPER,16)
	g.line("三边共用起点和种子。走的路不同，后来遇到的事也会变。",PALE,15)
	g.button(g.body,"‹  回到分岔处",func():
		page_no=0
		hour=highlight()
		paint(g),0,2)
	links(g)

func draw(g):
	if visible(g) and answer:board.scene(g,self)
