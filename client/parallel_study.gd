extends RefCounted

const A=Color("ffce7e")
const B=Color("83ebd4")
const PALE=Color("ecf3e5")
const QUIET=Color("b2c6d5")
const DEEP=Color("112638")
var data={}
var tick=0
var token=0
var plot
var notes=[]
var clock
var slider

func link(ui,d):
	if not d.get("comparable",false):return
	var g=ui.g
	g.line("如果还照从前那样",ui.MINT,18)
	g.note("从这一刻分出两条路。一边暂换回上一版，另一边保留本版。两边仍能继续学，原世界不受影响。")
	var bar=g.row(g.body,4)
	for h in [24,48,96,168]:
		ui.small(bar,"%d 时"%h,func():start(ui,h),77,2 if h==48 else 0)
	g.line("本地推演    ·    不调用模型，不花神力",QUIET,14)

func start(ui,h):
	var g=ui.g
	token+=1
	data={}
	var k=ui.chosen
	var id=ui.actor
	var fid=int(g.state.fid) if g.past else 0
	ui.show("同场",id,"个人",k)
	g.send("parallelStudy",{"request":token,"fid":fid,"version":k,"id":id,"hours":h})

func receive(ui,m):
	var g=ui.g
	if not m.has("parallelStudy") or g.page!="同场":return
	var d=m.parallelStudy
	if d.request!=token or d.world!=g.world or d.fid!=(g.state.fid if g.past else 0) or d.id!=ui.actor or d.version!=ui.chosen:return
	if d.has("error"):
		data={"error":d.error}
	else:
		data=d.result
		tick=int(data.split-data.t if data.get("split")!=null else data.first-data.t if data.get("first")!=null else span()-1)
	g.clear_body()
	content(ui)

func span():
	return maxi(data.today.rows.size(),data.baseline.rows.size())

func content(ui):
	var g=ui.g
	var back_id=ui.actor
	var back_version=ui.chosen
	ui.small(g.body,"‹  返回学法",func():ui.show("学法",back_id,"个人",back_version),0,0)
	if data.is_empty():
		g.line("两条路都在往前走…",B,20)
		g.note("推演中可以返回。此处只观察分支，不改变当前存档。")
		return
	if data.get("error"):
		g.line(data.error,ui.CORAL,17)
		return
	g.line(data.name+"  ·  "+data.kind,ui.GOLD,21)
	g.note("从第 %d 时起    ·    最长 %d 小时"%[data.t,data.hours])
	var r=g.row(g.body,4)
	g.label(r,"旧  #"+str(int(data.prior)) if data.prior else "旧  初始做法",16,A)
	g.label(r,"新  #"+str(int(data.version)),16,B)
	var when="两边的外在表现始终相同。"
	if data.get("first")!=null:
		when="第 %d 时，首次看到不同。"%data.first
		when+=("第 %d 时，两人分开走。"%data.split if data.get("split")!=null else "共同观察期间，他们仍在同一格。")
	g.line(when,PALE,16)
	g.line("饱食变化      0 至 100",QUIET,14)
	plot=g.put(g.body,Control.new())
	plot.custom_minimum_size=Vector2(300,88)
	plot.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	plot.draw.connect(chart)
	clock=g.line("",PALE,16)
	slider=g.put(g.body,HSlider.new())
	slider.custom_minimum_size=Vector2(300,26)
	slider.min_value=0
	slider.max_value=span()-1
	slider.step=1
	slider.value=tick
	slider.value_changed.connect(func(v):tick=int(v);refresh(ui))
	r=g.row(g.body,4)
	ui.small(r,"起点",func():slider.value=0,62)
	if data.get("first")!=null:ui.small(r,"初次不同",func():slider.value=data.first-data.t,87)
	if data.get("split")!=null:ui.small(r,"分头走",func():slider.value=data.split-data.t,84)
	ui.small(r,"末尾",func():slider.value=span()-1,62)
	notes=[]
	for is_now in [false,true]:
		var path=data.today if is_now else data.baseline
		var tint=B if is_now else A
		notes.append(g.line("",tint,16))
		var meal="未观察到进食" if path.firstMeal==null else "首次补充在第 %d 时"%path.firstMeal
		g.line("共 %d 步    折返 %d 次    空腹 %d 时"%[path.steps,path.turns,path.hungry],PALE,15)
		g.line(meal+"    ·    "+("死于"+path.death if path.death else path.end if path.end else "活到观察结束"),QUIET,15)
		var branch=1 if is_now else 0
		ui.small(g.body,"地图上定位"+("新版" if branch else "旧版"),func():ui.visit(frame(branch).p),0,0)
	g.note("拖动时间看两种走法。地图底图仍是当前世界，色线是推演足迹。饱食一次回升超过 10 点记为补充，可能来自他人。折返按走回上一格计。")
	refresh(ui)

func frame(i):
	var rows=data.today.rows if i else data.baseline.rows
	return rows[mini(tick,rows.size()-1)]

func refresh(ui):
	clock.text="推演    第 %d 时       经过 %d 小时"%[int(data.t)+tick,tick]
	for i in 2:
		var f=frame(i)
		var text="新版" if i else "旧版"
		if f.t<data.t+tick:text+="（已结束）"
		notes[i].text="%s    %s    %s\n饱食 %d    体力 %d    口粮 %d"%[text,f.act,ui.address(f.p),f.food,f.hp,f.bag]
	plot.queue_redraw()
	ui.g.queue_redraw()

func chart():
	var rect=plot.size
	plot.draw_rect(Rect2(Vector2.ZERO,rect),DEEP)
	var unit=(rect.x-12.0)/maxi(1,span()-1)
	for y in [.25,.5,.75]:
		plot.draw_line(Vector2(6,y*rect.y),Vector2(rect.x-6,y*rect.y),Color("305068"),1)
	var x=6+unit*tick
	plot.draw_line(Vector2(x,3),Vector2(x,rect.y-3),QUIET,1)
	for i in 2:
		var color=B if i else A
		var rows=data.today.rows if i else data.baseline.rows
		var points=PackedVector2Array()
		for j in rows.size():
			points.append(Vector2(6.0+unit*j,5+(100-rows[j].food)*(rect.y-10)*0.01))
		if points.size()>1:plot.draw_polyline(points,color,2 if i else 4,true)
		plot.draw_circle(points[mini(tick,rows.size()-1)],3 if i else 5,color)

func mark(ui):
	if not data.get("today"):return
	var g=ui.g
	for i in 2:
		var color=B if i else A
		var rows=data.today.rows if i else data.baseline.rows
		var pts=PackedVector2Array()
		for j in mini(rows.size(),tick+1):
			if j==0 or rows[j].p!=rows[j-1].p:pts.append(g.screen(int(rows[j].p)))
		if pts.size()>1:
			if not i:g.draw_polyline(pts,DEEP,7,true)
			g.draw_polyline(pts,color,2 if i else 5,true)
		g.draw_arc(pts[-1],5*g.zoom+(0 if i else 5),0,TAU,28,color,3)
