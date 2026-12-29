extends RefCounted
# All chart labels and cards come from measured settlement events. The two
# estimates were calculated on the same material and never received goods.
const Letters=preload("res://research_letters.gd")
const GOLD=Color("ffda81")
const MILK=Color("fff6de")
const MINT=Color("8de5c3")
const TEAL=Color("87cee7")
const FADE=Color("b2c8d0")
const BRICK=Color("ffa988")
const PANEL=Color("12283bf5")
const MARKS={
	"tree":["............","..vv........",".vgvv.......","..gl.wwbb...","...wwttbw...","..wtthhbw...","..tthhaaw...","..twwaaaw...","..bwoyyow...",".wwyyowyw...",".woyyoow....","..wwwww....."],
	"rock":["............","............",".....wwww...","....wuuusw..","...wuxxsdsw.","...wusssddw.","..wwwsdddmw.",".wuxuwddmw..","wussswwwmw..","wssddddmww..",".wwwwwww....","............"],
	"bean":["............","..gvv....vv.","..vgllwvvv..","...ggwbgg...","..wwwwwwww..",".woorrrowww.","woorrrwoorw.","worrrdwrrrw.",".wrrrdwrrdw.",".wwddwwddw..","..www..ww...","............"],
	"field":["......a.....","...o..o..a..","...ya.y.a...","...aoaoya.o.",".ay.aoyaoa..","..ogayoog...","...ggoyg....","....gog.....","...bbybb....","....ggg.....","....v.v.....","............"]
}
const PALETTE={"g":"579046","v":"84c852","l":"bade62","w":"443030","b":"875134","t":"b76f35","h":"d98f48","a":"efad47","o":"ffda71","y":"fff6c2","u":"bfd9d9","x":"edf6ee","s":"8aa5b1","d":"537084","m":"344355","r":"f46745"}
var icons={}
var view="overview"
var case_data={}
var requested={}
var focus=""
var study={}
var hour=0
var generation=0
var live_label
var banner={}
var charts=[]
var script_slot=0
var study_forks=preload("res://fork_view.gd").new()

func reset():
	study={}
	banner={}
	view="overview"
	case_data={}
	requested={}
	focus=""
	charts=[]
	serial_reset()

func serial_reset():
	generation+=1
	script_slot=0
	study_forks.reset()

func token(key):
	if icons.has(key):return icons[key]
	var img=Image.create(12,12,false,Image.FORMAT_RGBA8)
	for y in 12:
		for x in 12:
			var dot=MARKS[key][y][x]
			if dot!=".":img.set_pixel(x,y,Color(PALETTE[dot]))
	icons[key]=ImageTexture.create_from_image(img)
	return icons[key]

func ready(g):
	return g.page=="学法" and g.rivers.section=="群体" and g.rivers.shared_learning()

func update(g):
	if not ready(g) or not is_instance_valid(live_label) or not live_label.is_inside_tree():return
	if not g.past and int(g.state.t)>hour:
		live_label.text="已到第 %d 天   点此更新"%(1+int(g.state.t/24.0))

func pct(q):
	return "%d%%"%int(q)

func worth(v):
	return MINT if v>0 else BRICK if v<0 else FADE

func day(t):
	return "第 %d 天"%(1+int(t/24.0))

func trio(g,label_text,n,ink):
	var row=g.row(g.body,9)
	var label=g.label(row,label_text,15,MILK)
	label.custom_minimum_size.x=105
	var bar=g.put(row,ProgressBar.new())
	bar.custom_minimum_size=Vector2(90,14)
	bar.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	bar.size_flags_vertical=Control.SIZE_SHRINK_CENTER
	bar.show_percentage=false
	bar.add_theme_stylebox_override("background",g.style("0c1f2d","345267",3,0))
	bar.add_theme_stylebox_override("fill",g.style(ink.to_html(),ink.to_html(),3,0))
	bar.value=n
	var ratio=g.label(row,pct(n),17,ink)
	ratio.custom_minimum_size.x=54
	ratio.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT

func open_compare(g):
	g.rivers.show("学法",0,"群体")
	requested={"view":int(g.rivers.request),"compare":true}

func open_record(g,record):
	g.rivers.show("学法",0,"群体")
	requested={"view":int(g.rivers.request),"record":record}

func read(r,d):
	var g=r.g
	var data=d.collective
	hour=int(d.t)
	study=data
	var goal=requested
	requested={}
	if goal and int(goal.view)==int(r.request):
		if goal.get("crystal") and data.get("glass"):switch(g,"glass")
		elif goal.get("meeting"):
			var x={"t":goal.at,"id":goal.meeting,"meeting":true,"demo":goal.get("demo",false)}
			if data.get("aims"):g.intentions.cache=data.aims
			g.choice_lens.start(g,x)
		elif goal.get("aims"):
			if data.get("aims"):
				g.intentions.start(g,data.aims,false,int(goal.get("planned",0)))
				if goal.get("cards"):
					var rows=g.intentions.evidence(g.intentions.cache)
					if rows and rows[0].id==goal.planned:g.choice_lens.start(g,rows[0],true,goal.get("movie",false),goal.get("movie",false))
			else:switch(g,"overview")
		elif goal.get("compare"):switch(g,"compare")
		else:show_example(g,goal.record)
		return
	if r.chosen:
		view="code"
		script_slot=int(r.chosen)
	else:view="overview"
	paint(g)

func top(g):
	g.clear_body()
	g.scroll.scroll_vertical=0
	g.queue_redraw()
	g.busy_label.text="居民的学问"
	var r=g.rivers
	var tabs=g.row(g.body,4)
	r.small(tabs,"变化",func():switch(g,"overview"),51,2 if view=="overview" else 0)
	r.small(tabs,"事例",func():switch(g,"cases"),51,2 if view in ["cases","case"] else 0)
	r.small(tabs,"手稿",func():switch(g,"editions"),51,2 if view in ["editions","code"] else 0)
	r.small(tabs,"对照",func():switch(g,"compare"),51,2 if view=="compare" else 0)
	r.small(tabs,"来信",func():switch(g,"mail"),51,2 if view=="mail" else 0)
	r.small(tabs,"更多",func():switch(g,"more"),51,2 if view=="more" else 0)

func switch(g,key):
	view=key
	if key=="cases":focus=""
	paint(g)

func paint(g):
	top(g)
	var r=g.rivers
	match view:
		"overview":overview(g)
		"cases":cases(g)
		"case":details(g)
		"technique":technique(g)
		"editions":preload("res://agency.gd").archive(r,study)
		"code":preload("res://agency.gd").read(r,study)
		"mail":Letters.open(g,study)
		"glass":g.crystal.diary(g,study.get("glass"))
		"intentions":g.intentions.page(g)
		"workshops":g.intentions.list_meetings(g)
		"choice":g.choice_lens.page(g)
		"playback":g.daily.page(g)
		"memories":g.choice_lens.memories.page(g)
		"all-days":g.notes_book.page(g)
		"families":g.notes_book.family(g)
		"compare":comparison(g)
		"more":extra(g)

func footer(g):
	var r=g.rivers
	if g.past:
		r.small(g.body,"返回实况",func():g.back_live(),0,0)
		return
	live_label=r.small(g.body,g.book.stamp(hour)+"    ·    刷新",func():r.show("学法",0,"群体"),0,1)

func extra(g):
	var r=g.rivers
	g.line("再走近一点",GOLD,20)
	for pair in [["个人","一个人怎么想"],["队伍","出行与协作"],["文明","各地的制度与知识"],["AI","研究与花费"]]:
		g.button(g.body,pair[1]+"  ›",func():r.show("学法",0,pair[0]))
	g.button(g.body,"技艺是怎么兴起的  ›",func():g.book.read(g,"学艺"))
	g.button(g.body,"研究记录与程序版本  ›",func():switch(g,"editions"))
	var actions=study.get("conduct")
	if actions:
		g.line("劳作之外",GOLD,20)
		g.line("居民有 %d 次临时改了主意。这里记下改选后实际做成的事。"%actions.choices,FADE)
		for e in actions.examples:
			g.note("%s，%s%s。"%[g.book.stamp(e.t),e.name,e.result])
			r.small(g.body,"回看这次"+e.act,func():r.moment(e.t,e.p),0,0)
	footer(g)

func overview(g):
	if study.get("glass"):g.crystal.link(g)
	if study.get("aims"):g.intentions.link(g,study.aims)
	if study.get("families"):g.rivers.small(g.body,"信送到后，谁在沿用？  ›",func():g.notes_book.letters(g,false),0,1)
	var w=study.work
	var c=study.counts
	if not w:
		g.line("第一天，还没有师傅",GOLD,21)
		g.note("大家会干活，却还不知道当地的石头有多脆、谷穗好不好脱粒。等他们亲手做过，才会留下第一条经验。")
		g.line("让时间走起来，看看谁先试出好办法。")
		Letters.overview(g,study)
		if not g.past and g.status.paused:
			g.button(g.body,"开始观察  ▶",func():g.send("pause"),0,2)
		footer(g)
		return
	g.line("同一批材料，能保住多少？",GOLD,20)
	trio(g,"毫无经验",w.initial,FADE)
	trio(g,"只看个人经验",w.own,TEAL)
	trio(g,"实际做法",w.now,MINT if w.now>=w.initial else BRICK)
	g.line("同料对比了 %d 批。中间一行让最初的办法也看到本人的记录，最后一行是居民自己的选择。"%w.n,FADE,15)
	var r
	var i=0
	for f in w.activities:
		if i%2==0:r=g.row(g.body,7)
		var b=g.button(r,f.title+"   ›\n"+pct(f.initial)+" → "+pct(f.now),func():focus=f.key;switch(g,"technique"),150,0)
		b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
		b.custom_minimum_size.y=63
		b.icon=token(f.key);b.expand_icon=true
		b.add_theme_constant_override("icon_max_width",32)
		b.add_theme_color_override("font_color",worth(f.now-f.initial))
		b.add_theme_font_size_override("font_size",15)
		b.tooltip_text="看"+f.title+"的 "+str(int(f.n))+" 次结果"
		i+=1
	if w.get("stories"):
		var btn=g.button(g.body,"跟着居民回到当时   ·   成长故事   ›",func():g.dawn.shorts(g,w.stories),0,2)
		btn.add_theme_font_size_override("font_size",16)
	Letters.overview(g,study)
	var cased=highlight(w.cases)
	if cased:
		var line="看"+cased.name+"怎样"+cased.kind+"  ›"
		g.button(g.body,line,func():show_example(g,cased),0,0 if w.get("stories") else 2)
	g.line("比起毫无经验，%d 次做得更好，%d 次更差，%d 次相同。"%( [w.better,w.worse,w.n-w.better-w.worse] ),MILK,16)
	var tag="还没有人用上新办法。" if not study.practiced else "%d 人用上了交流后的办法，最深的一支传了 %d 代。"%[study.practiced,study.depth]
	g.line(tag,MINT)
	footer(g)
	if w.repeated+w.ordinary+w.errors>0:
		g.line("繁忙时另有 %d 次顺手照做，%d 次临时试做。%d 次判断未完成。这些都没计入图表。"%[w.repeated,w.ordinary,w.errors],FADE,15)
	g.line("同料试算只比较这一批的手法。想看村庄接下来能不能活得更好，打开「对照」。",FADE,15)
	if c.learns:g.line("其中有 %d 次，连归纳经验的方法也被改写了。"%c.learns,GOLD,16)

func highlight(list):
	if not list:return null
	for c in list:
		if c.through and c.impact:return c
	return list[0]

func change(q):
	return int(q.quality-(q.alone if q.through else q.prior))

func show_example(g,data):
	case_data=data
	focus=data.field
	view="case"
	g.zoom=2.5
	g.rivers.visit(data.p)
	paint(g)

func cases(g):
	var w=study.work
	g.line("哪些做法经得住考验？",GOLD,19)
	if not w or w.cases.is_empty():
		g.line("还没见到两种手法做出不同的结果。")
		footer(g)
		return
	var nav=g.row(g.body,3)
	g.rivers.small(nav,"全部",func():focus="";paint(g),57,2 if focus=="" else 0)
	for f in w.activities:g.rivers.small(nav,f.title,func():focus=f.key;paint(g),58,2 if focus==f.key else 0)
	var n=0
	for c in w.cases:
		if focus and c.field!=focus:continue
		var amount=change(c)
		var b=g.button(g.body,"%s  ·  %s    %s   %+d"%[c.name,c.kind,"互学" if c.through else "自学",amount],func():show_example(g,c))
		b.icon=token(c.field)
		b.expand_icon=true
		b.add_theme_constant_override("icon_max_width",30)
		b.add_theme_color_override("font_color",worth(amount))
		b.add_theme_font_size_override("font_size",16)
		b.clip_text=true
		b.tooltip_text=g.book.stamp(c.t)+"   "+c.sign
		n+=1
	if not n:g.line("还没记下这门手艺的不同做法。",FADE)
	g.line("按工种各留一个做得更好和更差的例子，优先保留到手数量有变化的。差值是完好率相差的百分点。",FADE,15)
	g.line("自学和毫无经验时比。互学和同一个人沿用最初办法时比，两个办法都能看他的亲身记录。",FADE,15)
	footer(g)

func measures(n,meal):
	return ("饱食 +%.1f"%n if meal else "收下 %d 份"%n)
func details(g):
	var c=case_data
	var r=g.rivers
	var via=c.get("via",{})
	var marker=c.get("discussed",{})
	var old_hand=c.formerHand if c.through else c.formerly
	var old_qty=c.priorQty if c.through else c.expected
	var meal=c.style=="meal"
	var now_qty=c.qty
	var more="到手一样多。"
	if now_qty!=old_qty:
		more=("饱食多了" if now_qty>old_qty else "饱食少了")+" %.1f 点。"%absf(now_qty-old_qty) if meal else ("多收" if now_qty>old_qty else "少收")+" %d 份。"%absi(int(now_qty-old_qty))
	g.line("%s   ·   %s"%[g.book.stamp(c.t),c.kind],TEAL)
	g.line(c.name+"遇上了"+c.sign,GOLD,21)
	if c.through:
		if via.get("who") or c.get("who"):
			g.line("%s从%s那里听说了一个新办法。"%[c.name,c.who],MINT,16)
		elif marker:g.line("%s，%d 人曾一起琢磨过这个办法。"%[day(marker.t),marker.size],MINT,16)
	elif c.get("last"):
		var last=c.last
		g.line("上回遇到这种材料，%s用「%s」保住了 %d%%。"%[c.name,last.what,last.quality],MINT,16)
	var line="%s会选「%s」。这回%s用了「%s」，%s"%["只凭自己的经验" if c.through else "要是从头试" ,old_hand,c.name,c.what,more]
	g.note(line)
	g.line("地图上显示同一批材料的两种结果。只有这次真正做的那一份进入世界。",FADE,15)
	var nav=g.row(g.body,6)
	r.small(nav,"回到这一刻",func():r.moment(c.t,c.p),148,2)
	r.small(nav,"看地点",func():location(g,c),126,0)
	if c.through and marker:
		r.small(g.body,"回到"+day(marker.t)+"那次讨论   ›",func():r.moment(marker.t,marker.p))
	elif c.get("last"):
		r.small(g.body,"回到上次试做   ›",func():r.moment(c.last.t,c.last.p))
	if study.methods.any(func(m):return int(m.id)==int(c.v)):
		r.small(g.body,"读这份手稿    第 %d 版   ›"%c.v,func():r.show("学法",0,"群体",c.v))
	r.small(g.body,"‹  成功和失败的事例",func():focus="";switch(g,"cases"),0,1)
	footer(g)

func location(g,c):
	g.zoom=2.5
	g.rivers.visit(c.p)

func technique(g):
	var f
	for one in study.work.activities:
		if one.key==focus:f=one
	if not f:return
	g.line("%s    ·    %d 次亲手尝试"%[f.title,f.n],GOLD,20)
	trio(g,"毫无经验",f.initial,FADE)
	trio(g,"只看个人经验",f.own,TEAL)
	trio(g,"实际做法",f.now,worth(f.now-f.initial))
	var outcome=[]
	if f.cargo or f.cn:outcome.append("预计收下 %d 份，实际 %d 份。"%[f.cn,f.cargo])
	if f.meal or f.hn:outcome.append("随手吃掉的果子预计补充 %.0f 点饱食，实际 %.0f 点。"%[f.hn,f.meal])
	g.note("按零经验试算，"+"".join(outcome))
	if study.work.cases.any(func(c):return c.field==focus):
		g.button(g.body,"看看谁试过  ›",func():view="cases";paint(g),0,2)
	for item in f.habits:
		g.line(item.name,GOLD,17)
		var choices=item.actions.duplicate()
		choices.sort_custom(func(a,b):return a.quality>b.quality)
		for a in choices:g.line("%s    %d 次，平均保住 %d%%"%[a.what,a.n,a.quality],MILK,16)
	g.line("每一批的软硬都有差别，试得少时，还不能断言哪个办法最好。",FADE,15)
	g.rivers.small(g.body,"‹  回到四门手艺",func():switch(g,"overview"),0,1)
	footer(g)

func comparison(g):
	study_forks.page(g)

func write(g,x,y,width,caption,size,tint,align=HORIZONTAL_ALIGNMENT_CENTER):
	g.draw_string(g.ui_font,Vector2(x,y),caption,align,width,size,tint)
func draw(g):
	if not ready(g) or view!="case" or case_data.is_empty() or not g.card.visible:return
	var c=case_data
	var viewport=g.get_viewport_rect().size
	var at=g.screen(int(c.p))
	var ink=worth(change(c))
	var span=clampf(viewport.x-836,480,614)
	var w=span*.5-8
	var left=Vector2(floorf((viewport.x-377-span)*.5),viewport.y-338)
	if left.x<190:left.x=190
	if left.x+span>viewport.x-456:left.x=viewport.x-456-span
	var meal=c.style=="meal"
	var readings=[
		["沿用原法" if c.through else "从零开始",c.formerHand if c.through else c.formerly,c.alone if c.through else c.prior,c.priorQty if c.through else c.expected,TEAL],
		[c.name+"的实绩",c.what,c.quality,c.qty,ink]]
	if at.x>=0 and at.y>140 and at.x<viewport.x-436 and at.y<left.y-10:
		g.draw_arc(at,22,0,TAU,32,Color("12283b"),6)
		g.draw_arc(at,22,0,TAU,32,GOLD,3)
		g.draw_colored_polygon(PackedVector2Array([at+Vector2(-9,-41),at+Vector2(9,-41),at+Vector2(0,-30)]),GOLD)
	var title=Rect2(left+Vector2(span*.5-148,-48),Vector2(296,42))
	g.draw_style_box(g.style("14283bf5","6a8791",10,0),title)
	write(g,title.position.x,title.position.y+28,296,"同料对照    ·    "+c.sign,18,MILK)
	for i in 2:
		var pos=left+Vector2((w+16)*i,0)
		var e=readings[i]
		var tone=e[4]
		var style=g.style("14283bf8",tone.to_html(),14,0)
		style.set_border_width_all(2)
		g.draw_style_box(style,Rect2(pos,Vector2(w,174)))
		write(g,pos.x+10,pos.y+32,w-20,e[0]+("   ·   试算" if not i else ""),18,tone)
		write(g,pos.x,pos.y+66,w,e[1],23,MILK)
		var track=Rect2(pos+Vector2(18,81),Vector2(w-98,13))
		g.draw_rect(track,Color("274858"))
		track.size.x=floorf(track.size.x*e[2]*.01)
		g.draw_rect(track,tone)
		write(g,pos.x+w-75,pos.y+94,64,pct(e[2]),17,tone)
		var n=1 if meal else int(e[3])
		var overall=36*n+126
		var start=pos+Vector2((w-overall)*.5,113)
		for j in n:g.draw_texture_rect(token(c.field),Rect2((start+Vector2(j*36,0)).round(),Vector2(36,36)),false)
		write(g,start.x+36*n+8,pos.y+142,132,measures(e[3],meal),18,MILK)
