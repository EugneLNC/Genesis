extends RefCounted
# The player chooses where the food comes from, how much and the landing.
# Picking it up, carrying it away and eating are separate simulation events.
const S=preload("res://path_signs.gd")
const GOLD=Color("ffd784")
const INK=Color("122d42")
const PALE=Color("fff5dd")
const DIM=Color("bcd2da")
const MINT=Color("92e8be")
const BLUE=Color("9cdffd")
const CORAL=Color("ffb496")
var sources=[]
var donor={}
var n=3
var picker
var less
var more
var count_text
var landing={}
var launch_button
var leave_button
var preview_text
var token=0
var sprite={}
var pin={}

func clear():
	token+=1
	sources=[]
	donor={}
	landing={}
	n=3
	pin={}

func read(options):
	sources=options
	var found=sources.filter(func(a):return donor and donor.store==a.store and donor.clan==a.clan)
	if found:donor=found[0]
	elif not donor and sources:
		donor=sources[0]
		n=mini(n,int(donor.stock))
	refresh()

func options(args):
	args.bundles=n
	if donor:
		args.store=int(donor.store)
		args.owner=int(donor.clan)
	return args

func refresh():
	if not is_instance_valid(picker):return
	picker.disabled=sources.size()<=1 and (not sources or donor==sources[0])
	picker.text="没有可用的粮仓" if not sources else "点此重选粮仓"
	if donor and donor in sources:
		picker.text=donor.name+"仓  %d"%donor.stock+("  ›" if sources.size()>1 else "")
		picker.tooltip_text="仓址  %d, %d"%[int(donor.store)&255,int(donor.store)>>8]+("    点击轮换粮仓" if sources.size()>1 else "")
	count_text.text="%d 份"%n
	less.disabled=n<=1
	more.disabled=n>=12 or (donor and n>=donor.stock)

func change(g,day,delta):
	if delta:
		n=clampi(n+delta,1,12)
	elif sources:
		donor=sources[(sources.find(donor)+1)%sources.size()]
		n=mini(n,int(donor.stock))
	refresh()
	if day:survey(g)
	else:g.omens.request(g)
	g.queue_redraw()

func controls(g,day=false):
	var r=g.rivers
	var row=g.row(g.body,5)
	picker=r.small(row,"粮仓",func():change(g,day,0),125,1)
	g.dawn.wide(picker)
	picker.clip_text=true
	less=r.small(row,"−",func():change(g,day,-1),33)
	count_text=g.label(row,"",16,GOLD)
	count_text.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	count_text.custom_minimum_size.x=51
	more=r.small(row,"＋",func():change(g,day,1),33)
	refresh()

func on_day(g):
	var r=g.rivers
	var d=g.day_rain
	var x=d.data.list[d.chosen]
	var aim="落在"+x.who.name+"身边" if d.where==x.who.p else "落在  %d, %d"%[d.where&255,d.where>>8]
	g.line(aim+"   ·   点地图可改落点",BLUE,16)
	controls(g,true)
	preview_text=g.line("正在看粮仓……",PALE,16)
	launch_button=g.button(g.body,"让鸿雁送粮，跟看一天    ›",func():d.trial(g,true),0,2)
	var box=g.row(g.body,6)
	leave_button=r.small(box,"不送粮，旁观一天",func():d.trial(g,false),154)
	g.dawn.wide(leave_button)
	g.dawn.wide(r.small(box,"自由创世",func():g.omens.select_spell(g,"flock",5),84))
	if g.dawn.active():g.dawn.wide(r.small(box,"目录",func():g.dawn.home(g),56))
	g.line("点仓名换粮仓。两条路同时在本机推演，实况走你选的那一条。",DIM,15)
	survey(g)

func survey(g):
	token+=1
	landing={}
	preview_text.text="正在看落点……"
	leave_button.disabled=true
	launch_button.disabled=true
	g.send("omenPreview",options({"request":-token,"kind":"flock","p":g.day_rain.where,"radius":5}))

func reply(g,v):
	if int(v.world)!=g.world or int(v.request)!=-token or g.page!=g.day_rain.PAGE or not g.day_rain.birds:return
	if not is_instance_valid(preview_text):return
	var sent=n
	if v.get("sources")!=null:read(v.sources)
	if sent!=n:
		survey(g)
		return
	landing=v
	var invalid=v.has("error")
	launch_button.disabled=invalid
	leave_button.disabled=invalid
	preview_text.add_theme_color_override("font_color",CORAL if invalid else MINT)
	preview_text.text=v.error if invalid else v.text
	g.queue_redraw()

static func brief(f):
	var packed=f.claimed.filter(func(x):return x.packed).size()
	var s="%d 份送出，%d 份当场吃掉，%d 份收起。"%[f.n,f.claimed.size()-packed,packed]
	if f.left:s+="地上还剩 %d 份。"%f.left.size()
	if f.expired:s+="有 %d 份留给了鸟。"%f.expired
	if f.lost:s+="有 %d 份随地块变化而遗失。"%f.lost
	return s

func statement(g,t,caption):
	if not t:return
	g.line(caption+"   ·   "+t.source.name+"仓",GOLD,18)
	g.line(brief(t),PALE,16)
	for row in t.claimed:
		var h="%d 小时后"%row.hour
		var sentence=row.name+("收起一份" if row.packed else "吃了一份")
		var b=g.rivers.small(g.body,"%s    %s     ›"%[h,sentence],func():
			if g.futures.last.get("lives"):g.day_rain.mark_hour(g,row.hour)
			pin={"p":row.p,"label":sentence,"caption":caption,"hour":row.hour}
			g.point=int(row.p)
			g.dawn.focus(g,g.point,maxf(2.2,g.zoom),21)
			g.refresh_coord()
			g.queue_redraw(),0,0)
		b.tooltip_text="在地图上找到领取的位置"
	if t.claimed.any(func(x):return x.packed):g.line("收进包里后就和原有口粮混在一起，之后吃的是哪一份无从分辨。",DIM,15)

func draw_claim(g):
	if not pin or g.past or g.page!=g.futures.PAGE or not g.futures.last:return
	var q=g.screen(int(pin.p))
	var tone=GOLD if g.futures.last.cast else BLUE
	var note=pin.caption+"   ·   第 %d 小时    "%pin.hour+pin.label
	var pos=q+Vector2(40,-19)
	if pos.x+346>g.get_viewport_rect().size.x-392:pos.x=q.x-386
	g.draw_line(q,pos+Vector2(176,19),INK,5)
	g.draw_line(q,pos+Vector2(176,19),tone,2)
	g.draw_circle(q,16,INK)
	sack(g,q,24)
	S.slab(g,Rect2(pos.round(),Vector2(346,40)),tone)
	S.caption(g,pos+Vector2(0,27),346,note,16,PALE)

static func amount(x):
	return "原仓不在" if x==null else "%d 份"%x

static func group_words(label,x,y):
	if not x.n:return ""
	var s="%s %d 人合计挨饿 %d 对 %d 小时。"%[label,x.n,x.hours,y.hours]
	if x.dead or y.dead:s+="离世 %d 对 %d 人。"%[x.dead,y.dead]
	return s

func receipt(g,plan,real={},short_form=false):
	var f=plan.air
	var source=f.source
	var a=real.air if real else f.with
	var b=f.without if not real or real.cast else f.with
	var t=a.trip if a.trip else b.trip
	var head="实况与试算" if real else "送与不送"
	if not short_form:statement(g,t,("实际送粮" if real and real.cast else "假如送粮"))
	g.line(head+"    ·    "+source.name+"仓原有 %d 份"%source.stock,BLUE,16)
	g.line("最后剩下 "+amount(a.stock)+" 对 "+amount(b.stock)+"。",PALE,16)
	for text in [group_words("落点附近",a.field,b.field),group_words("出粮村",a.village,b.village)]:
		if text:g.line(text,DIM,15)
	if not short_form:g.line("按出发时分组，落点附近指半径再加两格。饱食低于 30 算挨饿，两组可能有同一个人。",DIM,15)

# Original two-frame bird and sealed provisions, drawn on the same pixel grid
# as the valley. Screen motion is independent of the simulation clock.
const SACK=[
	"....k..k....","...kykkyk...","...koyyok...","....krrk....",
	"...kpwwyk...","..kpwpyyyk..",".kpwppyyzzk.",".kpwyrayzzk.",
	".kpyyrayzsk.",".kzzzyzzssk.","..kssssssk..","...kkkkkk..."
]
const WING=[
	["..kkkk.............","..kiwwkk...........","...kiwwwk....kkk...","....kwwwwk..kwwyk..","....kiwwwikkiwkwkk.","kk...kwwwwiiwkkkaa.","kiwwwwwwwwwwik.....",".kkkiwwwwwwwk......","...kkiiiiiik.......","....kkkkkkk........"],
	["...................",".............kkk...","............kwwyk..","...kkkkkkkkkiwkwkk.","kkiiwwwwwwiiwkkkaa.","kiwwwwwwwwwwik.....",".kkkiwwwwwiik......","....kwwwwwkk.......","...kiwwwkk.........","..kiwwkk...........","..kkkk............."]
]

func texture(g,key):
	if sprite.has(key):return sprite[key]
	var lines=SACK if key==2 else WING[key]
	var img=Image.create(lines[0].length(),lines.size(),false,Image.FORMAT_RGBA8)
	for y in lines.size():
		for x in lines[y].length():
			var symbol=lines[y][x]
			if symbol!=".":img.set_pixel(x,y,Color(g.omens.COLORS[symbol]))
	sprite[key]=ImageTexture.create_from_image(img)
	return sprite[key]

func sack(g,pt,z,alpha=1.0):
	var size=Vector2.ONE*maxi(9,roundi(z))
	g.draw_texture_rect(texture(g,2),Rect2((pt-size*.5).round(),size),false,Color(1,1,1,alpha))

func ground(g):
	if not g.state.get("river") or not g.state.river.get("flock"):return
	var bounds=g.get_viewport_rect().grow(28)
	for p in g.state.river.flock.places:
		var pt=g.screen(int(p))
		if bounds.has_point(pt):
			var size=clampf(14*g.zoom,9,41)
			g.draw_circle(pt,size*.52,Color("223141b8"))
			sack(g,pt,size)

func path(from,to,t):
	return from.lerp(to,t)-Vector2(0,sin(PI*t)*clampf(from.distance_to(to)*.18,18,108))

func aim(g,plan,p):
	if not plan.get("source"):return
	var src=g.screen(int(plan.source.store))
	var target=g.screen(int(p))
	var count=clampi(int(src.distance_to(target)/15),4,96)
	for i in range(1,count):
		var dot=path(src,target,float(i)/count)
		g.draw_circle(dot,3.35,INK)
		g.draw_circle(dot,2.0,GOLD)
	for q in plan.places:
		g.omens.footprint(g,int(q),GOLD,.4)
		sack(g,g.screen(int(q)),clampf(11*g.zoom,12,28),.87)
	if src.distance_to(target)>100:
		var caption=plan.source.name+"仓    −%d"%plan.bundles
		S.mark(g,int(plan.source.store),caption,GOLD,0,19)

func show(g,fx,center):
	if not fx.detail.get("source"):return
	var t=fx.age
	var start=g.screen(int(fx.detail.source.store))
	var direction=(center-start).normalized()
	if start==center:direction=Vector2(.88,.47)
	if center.distance_to(start)<130:start=center-Vector2(224,-55)
	if center.distance_to(start)>625:start=center-direction*625
	var z=clampf(g.zoom,1.9,3.1)
	var alpha=1.0-smoothstep(2.45,3.30,t)
	var reverse=center.x<start.x
	var main=path(start,center,clampf(t/1.56,0,1))-Vector2(0,92)
	if t>1.56:main+=direction*(t-1.56)*205-Vector2(0,(t-1.56)*137)
	for i in 5:
		var u=ceili(i*.5)
		var side=Vector2(-direction.y,direction.x)*(1 if i%2 else -1)
		var at=(main-direction*42*u+side*38*u+Vector2(0,3*sin(7*t+i))).round()
		var pic=texture(g,int(5*t+.7*i)%2)
		var size=(pic.get_size()*z).round()
		g.draw_texture_rect(pic,Rect2(at-size*.5,size*Vector2(-1 if reverse else 1,1)),false,Color(1,1,1,alpha))
		if i<fx.detail.places.size() and t<1.37:sack(g,at+Vector2(0,17),z*7,alpha)
	for i in fx.detail.places.size():
		var dt=t-1.37-i*.026
		if dt<0:continue
		var dest=g.screen(int(fx.detail.places[i]))
		var a=clampf(dt/.66,0,1)
		if a<1:
			var at=path(center-Vector2(0,89),dest,a)
			sack(g,at,z*9)
		elif dt<1.25:
			var k=(dt-.66)/.59
			g.draw_arc(dest,9+24*k,0,TAU,24,Color(GOLD,1-k),2.25)
			for j in 6:
				var ray=Vector2.UP.rotated(j*PI/3)*(10+28*k)
				g.draw_rect(Rect2((dest+ray).round(),Vector2(4,4)),Color(PALE,1-k))
