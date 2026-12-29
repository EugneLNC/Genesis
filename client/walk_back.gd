extends RefCounted

# Only the active comparison owns a trace. The map itself remains the live
# terrain. Changing the hour of this drawing cannot seek or advance the world.
const GOLD=Color("ffdc85")
const MINT=Color("86e2c9")
const INK=Color("102739")
const LIGHT=Color("fff7e0")
const DIM=Color("b3cbd6")
const CORAL=Color("ffa886")
var handle

func caption(r,t):
	if r.cause and t>=r.hours:return "因"+r.cause+"离世"
	return "%s    生命 %d    饱食 %d"%[r.timeline[t],r.score[t][0],r.score[t][1]]

func outcome(r,at):
	if r.cause:return "第 %d 时因%s离世"%[at+r.hours,r.cause]
	var meal="还没吃上饭"
	for j in range(1,r.score.size()):
		if r.score[j][1]>r.score[j-1][1]+8:
			meal="第 %d 时吃上饭"%(at+j)
			break
	return "生命 %d    %s"%[r.score[-1][0],meal]

func fit(g,s):
	var box=Rect2(point(s.after.route[0]),Vector2.ZERO)
	for r in [s.before,s.after]:
		for xy in r.route:box=box.expand(point(xy))
	var size=g.get_viewport_rect().size
	var x=(size.x-742.0)/(16.0*maxf(box.size.x,1))
	var y=(size.y-369.0)/(16.0*maxf(box.size.y,1))
	g.zoom=clampf(minf(x,y),0.32,3.5)
	g.follow=false
	g.focus_pt=box.get_center()+Vector2(148,10)/(16*g.zoom)
	g.render()

func open(g,v):
	var ui=g.rivers
	var s=v.comparison
	var a=s.before
	var b=s.after
	var row=g.row(g.body)
	var stamp=g.label(row,"",16,LIGHT)
	var play=ui.small(row,"回放",func():pass,76,2)
	ui.small(row,"回到岔路",func():
		var z=slider(g)
		if z:z.value=s.usedAt-s.at,95,0)
	ui.small(row,"全程",func():fit(g,s),69,0)
	var bar=g.put(g.body,HSlider.new())
	handle=weakref(bar)
	bar.max_value=s.length
	bar.step=1
	bar.set_meta("walk",s)
	var actual=g.line("",MINT,16)
	var test=g.line("",GOLD,16)
	var tick=g.put(bar,Timer.new())
	tick.wait_time=.23
	var stop=func():
		tick.stop()
		play.text="回放"
	var draw_cursor=func(t):
		var i=int(t)
		stamp.text="第 %d 时"%(s.at+t)
		actual.text="实况    "+caption(b,i)
		test.text="试走    "+caption(a,i)
		if t>=s.length:stop.call()
		g.queue_redraw()
	bar.value_changed.connect(draw_cursor)
	bar.drag_started.connect(stop)
	play.pressed.connect(func():
		if not tick.is_stopped():stop.call();return
		if bar.value==bar.max_value:bar.value=maxi(0,int(s.usedAt-s.at)-2)
		play.text="暂停"
		tick.start())
	tick.timeout.connect(func():
		if not slider(g):stop.call();return
		bar.value+=1)
	bar.value=s.usedAt-s.at
	draw_cursor.call(bar.value)
	g.line("第 %d 时，两条路的结果"%(s.at+s.length),LIGHT,17)
	g.line("实况    "+outcome(b,s.at),MINT,16)
	g.line("试走    "+outcome(a,s.at),CORAL if a.cause else GOLD,16)
	if not a.cause and not b.cause and a.low!=b.low:
		g.line("低饱食时间    实况 %d 小时    试走 %d 小时"%[b.low,a.low],DIM,15)
	if a.score==b.score and a.route==b.route and a.cause==b.cause:
		g.line("两次的路线和生存数值都一样。",DIM,15)
	g.line("借当前地形标出过去的路线。实况已逐时核对 %d 小时。试走不会改动存档。"%s.length,DIM,15)
	if s.shortened:g.line("后来世界有变化，只比较能重现的前 12 小时。",GOLD,15)
	for r in [a,b]:
		if r.get("gifts"):g.line(("试走" if r==a else "实况")+"中有人赠粮。",DIM,15)
	fit(g,s)

func point(xy):
	return Vector2(xy[0]+.5,xy[1]+.5)

func slider(g):
	if g.page!="策略对照" or g.past or not handle:return null
	var bar=handle.get_ref()
	return bar if bar and bar.is_inside_tree() and bar.is_visible_in_tree() else null

func tail(g,r,t):
	return g.land.position+point(r.route[mini(t,r.route.size()-1)])*16*g.zoom

func mark(g):
	var bar=slider(g)
	if not bar:return
	var s=bar.get_meta("walk")
	var index=int(bar.value)
	var alt=s.before
	var actual=s.after
	var n=int(s.usedAt-s.at)
	for k in 2:
		var r=[actual,alt][k]
		var tint=[MINT,GOLD][k]
		var p=tail(g,r,0)
		for i in range(1,r.route.size()):
			var q=tail(g,r,i)
			if p!=q:
				var width=2.5 if k==1 else 5.5
				var alpha=.97 if i<=index else .56
				g.draw_line(p,q,Color(INK,alpha),width+3)
				g.draw_line(p,q,Color(tint,alpha),width)
			p=q
	var fork=tail(g,actual,n-1)
	g.draw_rect(Rect2(fork-Vector2.ONE*11,Vector2.ONE*22),INK,false,5)
	g.draw_rect(Rect2(fork-Vector2.ONE*11,Vector2.ONE*22),LIGHT,false,2)
	var p=tail(g,actual,index)
	var q=tail(g,alt,index)
	var join=p.distance_to(q)<2
	for k in 2:
		var r=[actual,alt][k]
		var pin=[p,q][k]
		var tint=[MINT,GOLD][k]
		var ended=r.cause and index>=r.hours
		var text=["实况","试走"][k]+" · "+("离世" if ended else str(r.timeline[index]).left(6))
		var dy=-38 if k==0 else 38
		if p.y>q.y and not join:dy=-dy
		var radius=11 if k==0 else 7
		g.draw_circle(pin,radius,INK)
		g.draw_circle(pin,radius-2,CORAL if ended else tint)
		g.draw_line(pin+Vector2(0,sign(dy)*8),pin+Vector2(0,dy/2),INK,2)
		g.rivers.trial.pin(pin+Vector2(0,dy),text,CORAL if ended else tint)
