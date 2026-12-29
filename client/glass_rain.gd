extends RefCounted
const MINT=Color("91e7c6")
const GOLD=Color("ffdb81")
const PALE=Color("b5cdd7")
const WHITE=Color("fff7e6")
const SAPPHIRE=Color("afefff")
const AMETHYST=Color("dcc3ff")
const ROSE=Color("ffab90")
const S=preload("res://path_signs.gd")
var pending=""
var waiting={}
var chasing=false
var hits=[]
var last_frame=[]
var chart={}

func active(g):
	return g.state.get("river",{}).get("glass",{})

func prepare(g,site):
	if not g.dawn.active():return
	if g.past:g.back_live()
	g.dawn.pending={}
	pending=site
	g.send("dawnGlass",{"site":site})

func arrive(g):
	waiting={}
	chasing=false
	hits=[]
	last_frame=[]
	chart={}
	if not pending:return false
	pending=""
	if not g.state.get("title","").begins_with("琉璃雨"):return false
	g.dawn.focus(g,31350,1.93)
	g.omens.select_spell(g,"glass",10)
	return true

func open(g):
	if not active(g):return
	g.rivers.show("学法",0,"群体")
	g.lessons.requested={"view":int(g.rivers.request),"crystal":true}

func watch(g,days):
	var z=active(g)
	if g.past or not z or z.end<=g.state.t:return
	g.send("watchRain",{"zone":int(z.id),"hours":int(days)*24})
	chasing=true

func receive(g,msg):
	if msg.has("rainStart") and int(msg.world)==g.world:
		waiting=msg.rainStart
		g.close_panel()
		var z=active(g)
		if z:g.dawn.focus(g,z.p,2.15)
	if msg.has("rainStop") and int(msg.world)==g.world:
		waiting={}
		if chasing and not g.past and g.page=="" and active(g):open(g)
		else:g.toast("琉璃雨后的观察已记录。打开「演化」看结果。")
		chasing=false
	if waiting and g.status.get("paused") and not msg.has("rainStart"):waiting={}

func aim(g,where):
	g.dawn.focus(g,int(where),2.45)
	g.queue_redraw()

func buttons(g,z):
	if not z or g.past:return
	if g.status.get("rainEnd"):
		g.rivers.small(g.body,"停在这一刻",func():g.send("pause"),0,0)
		return
	if g.state.t>=z.end:return
	var bar=g.row(g.body,5)
	for n in [1,2,7]:
		if n==2 and z.end-g.state.t<=24:continue
		if n==7 and z.end-g.state.t<=48:continue
		var label="看到雨痕消退" if n==7 or n*24>=z.end-g.state.t else "跟看 %d 天"%n
		if n==1 and n*24>=z.end-g.state.t:label="看到雨痕消退"
		g.dawn.wide(g.rivers.small(bar,label,func():watch(g,n),90,2 if n==2 or z.end-g.state.t<=24 else 0))

func link(g):
	var r=active(g)
	if not r:return
	var title="琉璃雨之后   ·   %d 批已经试过"%r.n if r.n else "琉璃雨之后   ·   还没人试手"
	if r.end<g.state.t:title="上次琉璃雨里的 %d 次劳作"%r.n
	var b=g.rivers.small(g.body,title+"    ›",func():open(g),0,0)
	g.dawn.image(b,g.omens.stamp("glass"))

func replay(g,x,list):
	# A transplanted manuscript may be older than the parent checkpoint.
	# A remembered story is valid, but its earlier pictures aren't in this branch.
	var start=int(chart.t)
	var path=preload("res://learning_paths.gd").make(x).filter(func(b):return int(b.t)>=start and g.rivers.has_hour(int(b.t)))
	g.dawn.choices=list
	g.dawn.begin(g,{},path,"storm")

func resume(g):
	if g.past:g.back_live()
	open(g)

func diary(g,u):
	if not u:return
	var s=u.stats
	var r=g.rivers
	chart=u
	if not g.notice.get_meta("urgent",false):g.notice.hide()
	var now=int(u.current)
	aim(g,int(u.p))
	g.line("琉璃雨后，大家学会了什么？",GOLD,19)
	var stamp=g.book.stamp(u.t)+"落雨。"
	stamp+="晶层已经消退。" if now>=int(u.end) else "还剩 %d 小时。"%(int(u.end)-now)
	g.line(stamp,AMETHYST,15)
	if not s.n:g.note("晶层盖住了地里的物产。要等村民真的来收割、伐木、采果或采石，才知道这里好不好下手。")
	else:
		var diff="这 %d 批中，%d 批保留得更多，%d 批更少，%d 批一样。"%[s.n,s.better,s.worse,s.n-s.better-s.worse]
		g.note(diff+"把同一批材料交给没有经验时的原始办法，平均保住 %d%%。村民实际保住了 %d%%。"%[s.start,s.q])
	buttons(g,u)
	if u.lessons:
		for i in mini(2,u.lessons.size()):
			var x=u.lessons[i]
			var line=x.name+"的"+x.kind
			var delta=int(x.quality-(x.alone if x.through else x.prior))
			var ref="比自己试" if x.through else "比初学时"
			var subtitle="   "+ref+("多 %d 个百分点"%delta if delta>0 else "少 %d 个百分点"%-delta if delta<0 else "一样")
			var b=r.small(g.body,line+subtitle+"    ›",func():replay(g,x,u.lessons),0,2 if i==0 else 0)
			g.dawn.image(b,g.lessons.token(x.field))
		if u.lessons.size()>2:r.small(g.body,"其余 %d 段经历   ›"%(u.lessons.size()-2),func():g.dawn.shorts(g,u.lessons),0,0)
	if u.get("first"):
		var e=u.first
		g.line("第一个来的是%s。处理%s时，%s用了「%s」，保住 %d%%。"%[e.name,e.sign,e.name,e.what,e.quality],WHITE,16)
		if g.rivers.has_hour(int(e.t)):r.small(g.body,"回看最初的那次尝试   ›",func():g.rivers.moment(e.t,e.p),0,0)
	if not g.past:
		var links=g.row(g.body,5)
		g.dawn.wide(r.small(links,"再施神迹",func():g.omens.select_spell(g,"glass",u.radius),104,0))
		if g.dawn.active():g.dawn.wide(r.small(links,"原村重试",func():prepare(g,"ridge" if g.state.title.ends_with("山口") else "delta"),104,0))
		g.dawn.wide(r.small(links,"刷新",func():open(g),65,0))
	else:r.small(g.body,"返回实况",func():g.back_live())
	g.line("各天材料和人数不同。单次试算只替换做法，没有再收一遍。",PALE,15)

func graph(g):
	var u=chart
	if not u or not u.fields:return
	var span=675
	var h=g.get_viewport_rect().size
	var top=Vector2(roundf((h.x-334-span)/2),h.y-340)
	S.slab(g,Rect2(top,Vector2(span,207)),SAPPHIRE)
	S.caption(g,top+Vector2(0,32),span,"雨中劳作   ·   材料完好率     /     初次接触试算    →    实况",18,WHITE)
	var count=u.fields.size()
	var width=floorf((span-24.0)/count)
	for i in count:
		var d=u.fields[i]
		var p=top+Vector2(12+i*width,44)
		if i:g.draw_rect(Rect2(p,Vector2(1,149)),Color("446475"))
		g.draw_texture_rect(g.lessons.token(d.field),Rect2(p+Vector2(width*.5-23,4),Vector2(46,46)),false)
		S.caption(g,p+Vector2(0,71),width,d.kind+"   ·   %d 批"%d.n,17,GOLD)
		var tone=MINT if d.q>d.start else PALE if d.q==d.start else ROSE
		S.caption(g,p+Vector2(0,103),width,"%d%%  →  %d%%"%[d.start,d.q],21,tone)
		S.caption(g,p+Vector2(0,133),width,"凭自身经历 %d%%"%d.solo,15,PALE)

func collect(g,z):
	var seen={}
	var fields={}
	for f in g.state.get("farm",{}).get("fields",[]):fields[int(f[0])]=1
	var centers=z.more+[[z.p,z.radius]]
	for center in centers:
		var p=int(center[0])
		var r=int(center[1])
		var a=p&255
		var b=p>>8
		for j in range(maxi(0,b-r),mini(256,b+r+1)):
			var delta=floori(sqrt(r*r-(j-b)*(j-b)))
			for i in range(maxi(0,a-delta),mini(256,a+delta+1)):
				var q=i+j*256
				if fields.has(q) or (g.land.cell(q)>>3) in [1,2,3]:seen[q]=true
	hits=seen.keys()

func landmarks(g,box):
	var z=active(g)
	if not z or z.end<=g.state.t or g.zoom<.8:return
	if not g.omens.effects.is_empty() and g.omens.effects[-1].kind=="glass" and g.omens.effects[-1].age<2.36:return
	var key=[g.world,g.state.fid,g.state.t,z.id]
	if key!=last_frame:
		collect(g,z)
		last_frame=key
	var art=g.omens.art
	var d=clampf(g.zoom*.79,1,3)
	for q in hits:
		var p=g.screen(q)
		if not box.has_point(p):continue
		var spot=p+Vector2(4.7,-5.6)*g.zoom
		if g.zoom<1.44:
			art.box(g,spot,3,3,Color("cdfbff") if q%2==0 else AMETHYST,.88)
		else:art.gem(g,spot,d,.90,q%2==0)

func draw(g):
	var z=active(g)
	if not z:return
	if g.lessons.ready(g) and g.lessons.view=="glass":
		graph(g)
	elif waiting and not g.past and g.page=="":
		var w=495
		var t=Vector2(roundf((g.get_viewport_rect().size.x-w)/2),174)
		S.slab(g,Rect2(t,Vector2(w,54)),AMETHYST)
		S.caption(g,t+Vector2(0,34),w,"雨后 %d 小时   ·   已试 %d 批   ·   再过 %d 小时暂停"%[g.state.t-z.t,z.n,maxi(0,waiting.end-g.state.t)],18,WHITE)
