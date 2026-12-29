extends RefCounted
# A clipping is an invitation to visit its place and its evidence. Raw notes
# are kept separately so histories and first-person accounts stay available.
const GOLD=Color("ffda81")
const MINT=Color("8ee5c7")
const PALE=Color("fff5dd")
const DUST=Color("aec9d5")
const RUST=Color("ffad90")
const TEAL=Color("89d5fb")
const CATS=["全部","聚落","往来","学艺","神迹"]
const CATEGORIES={"聚落":["立足","生计","时代"],"往来":["往来","战事"],"学艺":["学问","技艺"]}
var ribbon
var strap
var headline
var show_headlines=true
var latest={}
var serial=0
var clipping={}
var clan=0
var caption=""
var tab="全部"
var pin=-1
var review=preload("res://valley_review.gd").new()
var story={}
var more_paths=false
var reload
var watch={}
var waiting=-1

func stamp(t):
	return "第 %d 天  %02d:00"%[1+floori(float(t)/24),int(t)%24]
func color_of(kind):
	return GOLD if kind in ["神迹","时代"] else RUST if kind=="战事" else MINT if kind in ["学问","技艺"] else TEAL

func install(g):
	ribbon=g.panel(Vector2(0.5,0),-200,105,400,46,3)
	ribbon.hide()
	var row=g.row(ribbon,0)
	strap=g.label(row,"",15,GOLD)
	strap.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	strap.custom_minimum_size.x=69
	headline=g.button(row,"",func():open_notice(g),0,1)
	headline.clip_text=true
	headline.alignment=HORIZONTAL_ALIGNMENT_LEFT
	headline.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	headline.add_theme_font_size_override("font_size",16)
	var more=g.button(row,"›",func():open_notice(g),30,1)
	more.add_theme_font_size_override("font_size",20)

func visible_now(g):
	if not ribbon:return
	ribbon.visible=show_headlines and not latest.is_empty() and g.page=="" and not g.civic_overlay
	if ribbon.visible:
		strap.text="回放" if g.past else latest.kind
		strap.add_theme_color_override("font_color",color_of(latest.kind))
		headline.text=latest.title
		headline.tooltip_text=stamp(latest.t)+"   "+latest.body+"\n点开这页纪事"

func setting(g):
	g.button(g.body,("隐藏" if show_headlines else "显示")+"地图上的河谷纪事",func():
		show_headlines=not show_headlines
		visible_now(g)
		g.open_panel("设置"))

func leave_history():
	watch={}
	waiting=-1

func clear():
	review.reset()
	serial+=1
	latest={};story={};clipping={};watch={};waiting=-1

func update(g):
	var recent=g.state.get("bulletin")
	if g.past and not watch.is_empty() and int(g.state.t)==waiting:
		latest=watch
	else:
		latest=recent if recent is Dictionary else {}
		if not g.past and waiting<0:watch={}
	visible_now(g)
	if g.page=="河谷纪事" and is_instance_valid(reload) and not story.is_empty() and not g.past:
		reload.text="更新至第 %d 天"%(1+int(g.state.t/24.0)) if int(g.state.t)!=int(story.t) else "刷新"

func open_notice(g):
	if latest.is_empty():return
	clipping=latest
	read(g,"全部",0,"",int(latest.id))

func read(g,filter_name="全部",team=0,title="",item=-1):
	review.reset()
	g.page="河谷纪事"
	g.clear_body()
	g.card.show()
	g.busy_label.text="编年史"
	g.scroll.scroll_vertical=0
	g.repaint_tabs()
	g.render()
	tab=filter_name
	clan=int(team)
	caption=title
	pin=int(item)
	story={}
	more_paths=false
	g.line("正在翻到这一页…",DUST,17)
	serial+=1
	g.send("riverPage",{"page":"河谷纪事","fid":int(g.state.fid) if g.past else 0,"request":-serial})

func receive(g,d):
	if g.page!="河谷纪事" or int(d.get("request",0))!=-serial or int(d.world)!=g.world:return
	if int(d.fid)!=(int(g.state.fid) if g.past else 0):return
	story=d.story
	fill(g)

func filtered():
	var rows=[]
	for c in story.chapters:
		if clan>0 and int(c.get("clan",0))!=clan:continue
		if tab=="全部" or c.kind in CATEGORIES.get(tab,[tab]):rows.append(c)
	return rows

func select_tab(g,t):
	tab=t
	more_paths=false
	pin=-1
	fill(g)

func choose(g,id):
	pin=int(id)
	fill(g)

# A branch may remember events before it forked. A short archive may also
# have missing hours. Never substitute a nearby scene for a missing one.
func can_visit(g,t):
	return int(t)>=int(story.get("floor",0)) and int(t)<=int(story.t) and g.rivers.has_hour(int(t))

func paths_for(g,id=-1):
	var choices=[]
	for path in story.get("paths",[]):
		if id>=0:
			if not path.links.any(func(k):return int(k)==id):continue
		else:
			if clan>0 and not path.clans.any(func(k):return int(k)==clan):continue
			if tab!="全部" and path.kind not in CATEGORIES.get(tab,[tab]):continue
		var ok=path.beats.size()>=2
		for b in path.beats:
			if not can_visit(g,b.t) or int(b.p)<0 or int(b.p)>=65536:
				ok=false
				break
		if ok:choices.append(path)
	return choices

func play_button(g,path,first=false):
	var title=("▶   " if first else "›   ")+path.title
	var b=g.button(g.body,title,func():g.dawn.begin(g,{},path.beats,"book"),0,2 if first else 0)
	b.alignment=HORIZONTAL_ALIGNMENT_LEFT
	b.clip_text=true
	b.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	b.add_theme_font_size_override("font_size",18 if first else 16)
	b.tooltip_text=path.title+"\n"+path.summary+"\n从"+stamp(path.beats[0].t)+"开始回看"

func show_paths(g,choices):
	var lead=choices[0]
	var lo=1+floori(float(lead.beats[0].t)/24)
	var hi=1+floori(float(lead.beats[-1].t)/24)
	var days="第 %d 天"%lo if lo==hi else "第 %d 至 %d 天"%[lo,hi]
	var bar=g.row(g.body,3)
	g.label(bar,"%s   ·   地图回看 %d 幕"%[days,lead.beats.size()],15,MINT).size_flags_horizontal=Control.SIZE_EXPAND_FILL
	if choices.size()>1:
		g.rivers.small(bar,"收起  ⌃" if more_paths else "另 %d 段  ›"%(choices.size()-1),func():
			more_paths=not more_paths
			fill(g),85,0)
	play_button(g,lead,true)
	g.note(lead.summary).add_theme_constant_override("line_spacing",4)
	if tab=="全部" and not clan and not story.get("review") and story.get("overview"):g.line(story.overview,DUST,15)
	if more_paths:
		for i in range(1,choices.size()):play_button(g,choices[i])

func replay(g,c,earlier=false):
	waiting=int(c["from"] if earlier else c.t)
	var where=int(c.origin if earlier else c.p)
	watch=c.duplicate()
	if earlier:
		watch.t=waiting
		watch.p=where
		watch.title="事情的起点   ·   "+c.title
	g.zoom=2.5
	g.rivers.moment(waiting,where)

func location(g,c):
	g.zoom=maxf(g.zoom,2.2)
	g.rivers.visit(c.p)
	g.queue_redraw()

func page_actions(g):
	var nav=g.row(g.body,4)
	g.rivers.small(nav,"原始记录",func():g.history_of(0,clan,caption if clan else "世界史"),99,0)
	g.rivers.small(nav,"部落史",func():g.open_panel("部落"),90,0)
	g.rivers.small(nav,"人物传记",func():g.open_panel("居民"),98,0)

func fill(g):
	g.clear_body()
	g.scroll.scroll_vertical=0
	var rows=filtered()
	var story_row={}
	for c in rows:
		if int(c.id)==pin:story_row=c
	if story_row.is_empty() and not clipping.is_empty() and pin==int(clipping.id) and clipping.t<=g.state.t:
		story_row=clipping
	var nav=g.row(g.body,3)
	if clan:
		g.rivers.small(nav,"‹  各地",func():read(g),86,0)
		g.label(nav,caption.left(9),17,GOLD)
	else:
		for name in CATS:
			g.rivers.small(nav,name,func():select_tab(g,name),61,2 if tab==name else 0)
	if not story_row.is_empty():
		var c=story_row
		g.busy_label.text="编年史   ·   "+c.kind
		g.line(stamp(c.t)+"    "+(g.clan_name(int(c.clan)) if c.has("clan") else ""),color_of(c.kind),16)
		g.line(c.title,GOLD,21)
		g.note(c.body)
		var r=g.row(g.body,5)
		var before=c.has("from") and c.has("origin")
		if before and can_visit(g,c["from"]):
			g.rivers.small(r,"看起点",func():replay(g,c,true),89,0)
		if can_visit(g,c.t):
			g.rivers.small(r,"回到当时",func():replay(g,c),99,2)
		g.rivers.small(r,"看地点",func():location(g,c),87,0)
		if not can_visit(g,c.t) or (before and not can_visit(g,c["from"])):
			g.line("这份存档里没有当时的画面。" if not can_visit(g,c.t) else "这份存档里没有留下起点的画面。",DUST,15)
		var paths=paths_for(g,int(c.id))
		if paths:
			g.line("从头看这段经历",MINT,15)
			play_button(g,paths[0],true)
		if g.rivers.shared_learning() and c.kind=="学问":
			if c.get("pair"):
				g.button(g.body,"看"+c.pair.name+"的两种做法  ›",func():g.lessons.open_record(g,c.pair))
			elif c.get("method"):
				g.button(g.body,"当时商量出了什么？",func():g.rivers.show("学法",0,"群体",c.method))
			else:g.button(g.body,"他们是怎么学会的？",func():g.rivers.show("学法",0,"群体"))
		g.rivers.small(g.body,"‹  回到故事目录",func():choose(g,-1),0,1)
		location(g,c)
	else:
		g.busy_label.text="编年史"
		if not clan and tab=="全部":review.index(g)
		if tab=="全部" and g.rivers.active() and int(g.state.t)>0:
			g.rivers.small(g.body,"看过去一天    ·    跟着村民走   ›",func():g.daybook.request(g,0,0,clan),0,2)
		if not clan or g.settlements.towns.has(clan):
			g.rivers.small(g.body,"从第一天看起    ›" if int(story.get("floor",0))==0 else "从这段历史的开头看起    ›",func():g.album.request(g,clan),0,1)
		var choices=paths_for(g)
		if choices:show_paths(g,choices)
		elif tab=="全部" and not clan and not story.get("review"):
			g.line(story.title,GOLD,20)
			var summary=g.note(story.summary)
			summary.add_theme_constant_override("line_spacing",4)
			if story.get("paths"):g.line("这段经历的画面没有完整保留，可以分开查阅下面的纪事。",DUST,15)
		elif rows.is_empty():
			g.line("还没有记下这支部落的转折。" if clan else "还没有记下这类事情。",DUST,17)
			if tab=="神迹" and not g.past:
				g.button(g.body,"去看看哪里需要一场雨",func():g.omens.select_spell(g,"rain",5),0,2)
	if not g.past:
		var hdr=g.row(g.body)
		g.label(hdr,"记到"+stamp(story.t),15,MINT).size_flags_horizontal=Control.SIZE_EXPAND_FILL
		reload=g.rivers.small(hdr,"刷新",func():read(g,tab,clan,caption),0,0)
	else:
		g.line("回放到"+stamp(story.t),MINT)
		g.rivers.small(g.body,"返回实况",g.back_live)
	var i=0
	for c in rows:
		if c.id==pin:continue
		var b=g.button(g.body,"",func():choose(g,c.id),0,1)
		b.custom_minimum_size.y=52
		b.add_theme_stylebox_override("normal",g.style("203b50","364f60",7,6))
		b.tooltip_text=stamp(c.t)+"    "+c.body
		var face=g.row(b,7)
		face.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT,Control.PRESET_MODE_MINSIZE,5)
		face.mouse_filter=Control.MOUSE_FILTER_IGNORE
		var when=g.label(face,"第%d天\n%s"%[int(c.t/24.0)+1,c.kind],13,color_of(c.kind))
		when.custom_minimum_size.x=58
		when.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		var title=g.label(face,c.title,16,PALE)
		title.clip_text=true
		title.size_flags_horizontal=Control.SIZE_EXPAND_FILL
		title.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
		g.label(face,"› ",17,DUST)
		i+=1
		if i==4 and not g.past:page_actions(g)
	if i<4 and not g.past:page_actions(g)
	if tab=="全部" and clan==0 and not g.past:g.line("这里只摘录开篇和最近的转折。旧事可在原始记录中查阅。",DUST,15)
