extends RefCounted

# Each route is a real historical run. Switching one swaps databases using the
# normal world selector, then seeks the recorded frame, including bridge loss.
const GOLD=Color("ffda81")
const MINT=Color("81eac4")
const CORAL=Color("ff9b7a")
const LIGHT=Color("fff5dc")
const DIM=Color("bbccd7")
const INK=Color("122437")
const SKY=Color("94daff")
const BADGE=[CORAL,GOLD,MINT]
var run=2
var elapsed=2
var pending=-1
var owner
var g
var comparison=0

func mount(host):
	owner=host
	g=host.g

func seek(index,hour):
	if not owner.guide.has("race"):return
	var data=owner.guide.race
	var row=data.methods[index]
	if pending>=0:return
	if g.past:g.back_live()
	run=int(index)
	elapsed=clampi(int(hour),0,int(row.arrived))
	owner.jump={"world":row.world,"p":data.p,"page":"试运","zoom":4.4,"run":index,"elapsed":elapsed}
	if g.world==row.world:owner.arrive()
	else:g.send("open",{"id":int(row.world)})

func enter(q):
	run=int(q.run)
	elapsed=int(q.elapsed)
	if g.past:g.back_live()
	pending=int(owner.guide.race.t)+elapsed
	g.send("atTime",{"t":pending})

func received(m):
	if pending<0:return
	if m.has("error"):
		pending=-1
		return
	if not m.has("past") or m.past.t!=pending:return
	pending=-1
	if g.world!=owner.guide.race.methods[run].world:return
	owner.show("试运")

func gallery():
	if g.past:g.back_live()
	owner.show("示例")

func current():
	var d=owner.guide.race
	return d.methods[run].track[elapsed]

func content():
	var d=owner.guide.race
	var method=d.methods[run]
	var pos=current()
	var tone=BADGE[run]
	g.line("阿夏能把粮运过去吗？",GOLD,20)
	g.line("同一场洪水   ·   第 %d / %d 小时"%[elapsed,method.arrived],DIM,16)
	var r=g.row(g.body,4)
	for i in 3:
		var row=d.methods[i]
		owner.small(r,row.name,func():seek(i,elapsed),106,2 if i==run else 0)
	var step=g.row(g.body,4)
	for i in [0,2,method.arrived]:
		owner.small(step,"出发" if i==0 else "断桥" if i==2 else "抵达",func():seek(run,i),106,2 if elapsed==i else 0)
	var pager=g.row(g.body,4)
	owner.small(pager,"‹  上一时",func():seek(run,elapsed-1),160,0).disabled=elapsed==0
	owner.small(pager,"下一时  ›",func():seek(run,elapsed+1),160,0).disabled=elapsed==method.arrived
	g.line("车上 %d / 3 份     生命 %d"%[pos.bag,pos.hp],MINT if pos.bag else CORAL,20)
	g.note(narrative())
	g.line("三次试运的终点",GOLD,17)
	for i in 3:
		var row=d.methods[i]
		g.line("%s  ·  %d 时到岸  ·  余粮 %d 份"%[row.name,row.arrived,row.left],BADGE[i],16)
	g.line("假如换一座桥",GOLD,17)
	for row in d.all:
		var cells=[]
		for n in row.grain:cells.append("未到" if n==null else "%d 份"%n)
		g.line(("%d 格外有桥"%row.alt if row.alt else "无备用桥")+"    "+"  /  ".join(cells),DIM,15)
	g.line("列序与上方三次试运相同。无桥组观察至第 14 时。",DIM,14)
	if method.version:
		g.button(g.body,"查看 # %d 的实际代码"%method.version,func():owner.show("学法",int(d.id),"个人",int(method.version)))
	g.button(g.body,"回到观察指南",gallery,0,2)
	g.line("这是在千人世界中布置的对照。仅起点、目的地、失事预警与第 2 时的洪水固定。记录取自实机内核运行，抵达时按身上剩余的粮食计数。",DIM,14)
	g.line("第 %d 时设立共同起点。第二次改写来自第 %d 时，放回原场景复测。"%[d.t,d.methods[2].origin],DIM,14)
	g.render()

func narrative():
	if elapsed==0:return "阿夏曾在这里落水。他面前有一座近桥，南边三格还有一座便桥。"
	if elapsed==1:return "现在还看不出差别。三次试运中，他都从西岸走向桥头。"
	if run<2:
		if elapsed==2:return "洪水来时，阿夏已踏上原桥。他被冲回西岸，负伤 24 点，三份粮全丢了。"
		if elapsed==11:return "阿夏空手到岸。人到了，另一岸等粮的人还是没有吃的。"
		return "丢了粮，阿夏仍在寻找能过河的路。这次他只能走便桥。"
	if elapsed==2:return "阿夏在桥头转向南边。他记得这里出过事，愿意带着重车多绕六格。"
	if elapsed==10:return "阿夏带着三份粮到达东岸。这条绕路有用，靠的是南边还有一座桥。"
	return "原桥已经冲垮。阿夏正在绕行，车上的三份粮都还在。"

func pin(at,title,color):
	var font=g.ui_font
	var width=font.get_string_size(title,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x
	var box=Rect2(at-Vector2(width*.5+10,16),Vector2(width+20,32))
	g.draw_rect(box,Color("13293bee"),true)
	g.draw_rect(box,color,false,1)
	g.draw_string(font,at+Vector2(-width*.5,6),title,HORIZONTAL_ALIGNMENT_LEFT,-1,16,color)

func draw():
	if g.page!="试运" or not owner.guide.has("race"):return
	var d=owner.guide.race
	var method=d.methods[run]
	var ext=g.zoom*16
	var color=BADGE[run]
	var a=g.screen(int(d.p)-2)
	var mark=g.screen(int(d.p))
	var b=g.screen(int(d.p)+3)
	var bridge=g.screen(int(d.p)+256*int(d.alt))
	for i in range(1,elapsed+1):
		var prev=g.screen(int(method.track[i-1].p))
		var next=g.screen(int(method.track[i].at))
		g.draw_line(prev,next,INK,7)
		g.draw_line(prev,next,color,4)
		g.draw_circle(prev,5,color)
	var pos=g.screen(int(current().p))
	g.draw_arc(pos,ext*.4,0,TAU,24,INK,6)
	g.draw_arc(pos,ext*.4,0,TAU,24,color,3)
	g.draw_arc(b,ext*.31,0,TAU,20,GOLD,3)
	if elapsed>=2:
		for factor in [-1,1]:
			var v=Vector2(ext*.27,ext*.27*factor)
			g.draw_line(mark+v,mark-v,INK,8)
			g.draw_line(mark+v,mark-v,CORAL,5)
	pin(a+Vector2(-68,-60),"西岸出发",SKY)
	pin(b+Vector2(20,-60),"东岸交粮",GOLD)
	pin(mark-Vector2(0,60),"原桥已断" if elapsed>=2 else "旧木桥",CORAL if elapsed>=2 else LIGHT)
	pin(bridge+Vector2(0,60),"便桥仍在",MINT)
	pin(pos+Vector2(-110 if pos.x<mark.x else 116,18),"阿夏 · %d 份粮"%current().bag,color)


# The strategy file stores an example of a measured difference. Show those
# paths without re-running a script or fetching another model response.
func inset(host,example):
	if not example or not example.has("before"):return
	var rows=[example.before,example.after]
	var stamp="事故刚发生" if not rows[0].old else "事故已过去几天"
	var event="又涨水" if rows[0].repeated and not rows[0].old else "水位稳定"
	g.line("其中一趟   ·   "+stamp+"，"+event,LIGHT,15)
	var map=g.put(host,Control.new())
	map.custom_minimum_size.y=144
	map.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	map.mouse_filter=Control.MOUSE_FILTER_IGNORE
	map.draw.connect(func():
		var mid=map.size.x*.5
		for j in 2:
			var row=rows[j]
			var shade=CORAL if j==0 else MINT
			var center=Vector2(mid*(j+.5),65)
			if row.track.any(func(p):return p>33152):center.y=48
			elif row.track.any(func(p):return p<32640):center.y=82
			var rect=Rect2(Vector2(mid*j+3,2),Vector2(mid-6,138))
			map.draw_rect(rect,Color("325249"))
			map.draw_rect(Rect2(Vector2(center.x-8,2),Vector2(16,138)),Color("218aaf"))
			var board=0
			for line in rows:
				for p in line.track:
					if int(p)%256==128 and p!=32896:board=(int(p)>>8)-128
			for offset in [0,board]:
				if offset!=0 and not row.alternate:continue
				map.draw_rect(Rect2(center+Vector2(-11,offset*14-6),Vector2(22,12)),Color("d0a266"))
			var prev=Vector2.ZERO
			for p in row.track:
				var current_pt=center+Vector2((int(p)%256)-128,(int(p)>>8)-128)*14
				if prev!=Vector2.ZERO:map.draw_line(prev,current_pt,shade,3)
				map.draw_circle(current_pt,3.5,shade)
				prev=current_pt
			var text=("原来" if j==0 else "改写")+"  ·  "+("到岸 %d 份"%row.left if row.arrived else "未到")
			map.draw_rect(Rect2(rect.position+Vector2(0,113),Vector2(rect.size.x,25)),INK)
			map.draw_string(g.ui_font,rect.position+Vector2(0,131),text,HORIZONTAL_ALIGNMENT_CENTER,rect.size.x,15,shade)
	)
	g.line("同一趟试运花了 %d → %d 小时。"%[rows[0].hours,rows[1].hours],DIM,15)
