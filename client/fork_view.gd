extends RefCounted
const MINT=Color("89e4c5")
const DIM=Color("b6d1d8")
const MILK=Color("fff6dc")
const GOLD=Color("ffdc8a")
const PINK=Color("ffad94")
var opening=true
var hours=72
var elapsed=0
var request=0
var running=false
var answer={}
var progress=[]
var reason=""
var from_hour=0
var feedback
var progress_bar

func reset():
	request+=1
	running=false
	elapsed=0
	answer={}
	reason=""
	progress=[]
	opening=true

func start(g):
	if running:return
	reset_previous()
	request+=1
	running=true
	g.send("learningStudy",{"request":request,"opening":opening,"fid":int(g.state.fid) if g.past else 0,"hours":hours})
	g.lessons.paint(g)

func reset_previous():
	elapsed=0
	answer={}
	reason=""
	progress=[]

func stop(g):
	if not running:return
	g.send("stopStudy",{"request":request})

func receive(g,m):
	if request!=int(m.request) or g.world!=int(m.world):return
	if m.get("running"):
		from_hour=int(m.t)
		return
	if m.has("elapsed"):
		elapsed=int(m.elapsed)
		progress=m.rows
		if is_instance_valid(feedback) and feedback.is_inside_tree():
			feedback.text="两岸又过了 %d 天    ·    共 %d 天"%[elapsed/24,hours/24]
			progress_bar.value=elapsed
		return
	running=false
	if m.has("result"):
		answer=m.result
		reason=""
	elif m.has("error"):reason=m.error
	else:reason="已停止，本局不受影响。"
	if g.lessons.ready(g) and g.lessons.view=="compare":g.lessons.paint(g)
	elif answer:g.toast("三条历史都走完了。打开「演化 › 对照」查看。")

func row(g,txt,nums,tone=MILK):
	var r=g.row(g.body,3)
	g.label(r,txt,15,DIM).custom_minimum_size.x=78
	for t in nums:
		var n=g.label(r,str(t),16,tone)
		n.custom_minimum_size.x=76
		n.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER

func result(g,data):
	g.line("同一座河谷，走过 %d 天"%(int(data.end-data.start)/24),GOLD,19)
	if data.blocked:g.line("有部落分裂，需要你决定守护谁。三条历史都停在同一刻。",PINK)
	g.line("种子 %d    ·    起点 %s"%( [data.seed,g.book.stamp(data.start)] ),MINT,15)
	var values=data.branches
	row(g,"",["从头试","只自学","能传授"],MINT)
	row(g,"完好率",values.map(func(b):return "%.1f%%"%b.quality if b.quality!=null else "—"),GOLD)
	row(g,"批次",values.map(func(b):return int(b.n)))
	row(g,"收下物资",values.map(func(b):return int(b.cargo)))
	row(g,"仓中口粮",values.map(func(b):return int(b.stock)))
	row(g,"居民",values.map(func(b):return int(b.people)))
	row(g,"死亡",values.map(func(b):return int(b.died)))
	row(g,"民居",values.map(func(b):return "%d 间"%b.houses))
	if values[1].quality!=null and values[2].quality!=null:
		var delta=values[2].quality-values[1].quality
		var direct="能互相学的村子，完好率" + ("比只靠自己高 %.1f 个百分点。"%delta if delta>=0.05 else "比只靠自己低 %.1f 个百分点。"%(-delta) if delta<=-0.05 else "和只靠自己几乎一样。")
		g.note(direct+"三边各自决定去做什么，拿到的材料也会不同。")
	g.line("这里数的是试做时拿到的实物。口粮是结束时的库存。日常本能在三局里都保留。",DIM,15)
	g.line("第一局每次都从零试做。第二局会记住亲身试做。第三局还可以聚在一起改写、传授和拒绝新的办法。",DIM,15)
	if data.start>0:g.line("从中途分开时，已经学过的行动和已有的物资仍在。第二局沿用当下的程序，停下新的传授。",DIM,15)

func page(g):
	var r=g.rivers
	if answer:
		result(g,answer)
		r.small(g.body,"换个起点，再推演一次",func():reset_previous();g.lessons.paint(g))
		return
	g.line("如果他们没有互相学",GOLD,20)
	if running:
		g.note("三条河谷正在各自往前走。你可以回到主世界继续观察。")
		feedback=g.line("已推演 %d 小时  ·  共 %d 小时"%[elapsed,hours],MINT)
		progress_bar=g.put(g.body,ProgressBar.new())
		progress_bar.max_value=hours
		progress_bar.value=elapsed
		g.button(g.body,"停止对照",func():stop(g))
		return
	if reason:g.line(reason,PINK,15)
	g.line("从同一刻分出三条历史，看同一批人走向哪里。",MILK,17)
	g.note("一  每次干活都重新摸索。\n二  可以积累亲身经验。\n三  还能互相传授，共同改写新办法。")
	var point=g.row(g.body)
	r.small(point,"本分支开头",func():opening=true;g.lessons.paint(g),151,2 if opening else 0)
	r.small(point,"这次回放" if g.past else "从现在起",func():opening=false;g.lessons.paint(g),151,0 if opening else 2)
	var nav=g.row(g.body,5)
	for d in [1,3,7,14]:r.small(nav,"%d 天"%d,func():hours=d*24;g.lessons.paint(g),73,2 if d*24==hours else 0)
	g.button(g.body,"开始三局对照",func():start(g),0,2)
	g.line("保留同一地形和随机种子。从选定的起点自然发展，之后不再施加神迹，也不调用在线模型。本局按原来的速度继续。",DIM,15)
	if not opening:g.line("中途分开时已学到的日常行动仍在，第一局试做时清空笔记，第二局保留当前程序和经验。",DIM,15)
