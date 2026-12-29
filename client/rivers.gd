extends RefCounted
const Wayfinder=preload("res://wayfinder.gd")
const Caravans=preload("res://caravans.gd")
const Tides=preload("res://tides.gd")
const Vanguard=preload("res://vanguard.gd")
const Paths=preload("res://paths.gd")
const Moon=preload("res://moon.gd")
const Forks=preload("res://forks.gd")
const Seeds=preload("res://seeds.gd")
const Customs=preload("res://customs.gd")
const Reform=preload("res://reform.gd")
const Reconsider=preload("res://reconsider.gd")
const Workshop=preload("res://workshop.gd")
const Entrepot=preload("res://entrepot.gd")
const Reforge=preload("res://reforge.gd")
const Districts=preload("res://districts.gd")
const Aftermath=preload("res://aftermath.gd")
const Retrace=preload("res://retrace.gd")
const Stepback=preload("res://stepback.gd")
const Journeyman=preload("res://journeyman.gd")
const Icecraft=preload("res://icecraft.gd")
const Company=preload("res://company.gd")
const Counters=preload("res://counters.gd")
const Returning=preload("res://returning.gd")
const Crossingvote=preload("res://crossingvote.gd")
const Forkmeal=preload("res://forkmeal.gd")
const Stewards=preload("res://stewards.gd")
const Markets=preload("res://markets.gd")
const CampaignNotes=preload("res://campaign_notes.gd")
const Wayside=preload("res://wayside.gd")
const Homes=preload("res://homesteads.gd")
const Keys=preload("res://warehouse_keys.gd")
const RoadUse=preload("res://road_use.gd")
const Apprentices=preload("res://apprentices.gd")
const Watershed=preload("res://watershed.gd")
const Forge=preload("res://forge.gd")
const SeedTrips=preload("res://seed_trips.gd")
const Fishing=preload("res://fishing.gd")
const FieldNotes=preload("res://field_notes.gd")
const Recovery=preload("res://recovery.gd")
const Rescue=preload("res://rescue.gd")
const SiteNotes=preload("res://site_notes.gd")
const Muster=preload("res://muster.gd")
const Granary=preload("res://granary.gd")
const MINT=Color("87e2c2")
const GOLD=Color("ffda81")
const DIM=Color("b1c9d2")
const LIGHT=Color("fff5dc")
const CORAL=Color("ffb099")
const MODES={"sandbox":"自由沙盒","league":"文明竞争","guardian":"守护神对抗"}
const PAGES=["竞逐","神殿","营造","学法","地块"]
const CAPTIONS={"押料":"阿木投了反对票","岔路":"等到下一顿再下结论","修路":"谁用上了苍松的新路","再试":"阿白又回到了冰湾","批粮":"阿青给自己开不了粮单","同行":"阿安能一个人走吗","凿冰":"阿夏的第二处水湾","远足":"传下来的办法","回身":"阿枫少走的一步","回声":"阿月为什么又折返","余波":"阿鹿的一小时之差","新乡":"阿鹿带回的答复","重写":"阿枫改了自己的学法","行价":"两份木料的去向","试错":"阿白的第三条路","再想":"再想一次","改议":"谁该去送信","转口":"一张求货单","种粮":"阿禾的一份粮","折返":"阿棠的两座粮仓","月行":"阿月的三趟路","山脚":"山脚的豆子","同场":"同场对照","前哨":"前哨的一份粮","收竿":"该收竿了吗？","行商":"阿栗换石","互助记":"一份干粮","渔火":"阿鱼学捕鱼","旧瓦":"旧瓦新居","仓钥":"谁拿着仓钥匙","学堂":"两名学徒","河山":"山河对照","试田":"阿宁的试田","旧照":"河谷旧照","试运":"粮车过河","竞逐":"时代之争","神殿":"晨星神殿","营造":"聚落营造","学法":"演化手记","地块":"山川图志","开局":"河谷纪元","示例":"亲历河谷","预演":"神迹预演"}
const MAPS={"strait":"两岸争渡","valley":"初晴河谷","tribe":"原始群体","origin":"一颗豆芽","empty":"空旷原野"}
var g
var parallel=preload("res://parallel_study.gd").new()
var gallery=preload("res://river_gallery.gd").new()
var trial=preload("res://route_replay.gd").new()
var atlas_view=preload("res://atlas_overlay.gd").new()
var hud
var head
var action
var controls
var map_btn
var live_case=preload("res://field_class.gd").new()
var gallery_button
var guide={}
var message="今晚让粮车先过桥，守军等一等。"
var brief={}
var slot="league"
var start_map="strait"
var landscape="banks"
const BASINS={
	"banks":["两岸争渡","一座木桥连起河谷。谁能运回过冬的粮食，谁会先掌握石作？"],
	"delta":["芦洲水网","水汊把三片河岸隔开。粮车要在远路与渡船间选择，船工还得有人接班。"],
	"steppe":["赤土泉谷","夏季田地耗水快。泉水只够润泽近处，看看农人会去哪里开田、谁家愿意出料修渠。"],
	"ridge":["铜岭山口","山岭截断捷径，谷口可守。留意石工找到山铜以后，谁先凑齐木料试炉。"]}
var opening=preload("res://start_valley.gd").new()
var seed_value=753
var guard=1
var double=false
var scarce=false
var rain_mode="wind"
var topic=""
var section=""
var actor=0
var chosen=0
var focus_clan=0
var wish={}
var duration=0
var code=""
var cache={}
var shown_history=-1
var jump=""
var targets=[]
var oracle_info
var request=0

func install(host):
	g=host
	trial.mount(self)
	gallery.mount(self)
	hud=g.panel(Vector2.ZERO,22,107,260,92,6)
	var column=g.col(hud,2)
	head=g.button(column,"",func():
		if g.front and not competitive() and not g.past and g.state.get("population",{}).get("human",0)==0:
			if g.state.people:g.select_person(int(g.state.people[0][0]))
			else:g.open_panel("生命")
		elif not competitive() and int(g.state.t)>0:g.daybook.request(g)
		elif g.front and not competitive() and not g.past and g.status.paused:
			g.close_panel()
			g.front.turn.choose(g.front)
		else:summary_open(),0,1)
	head.custom_minimum_size.y=32
	head.add_theme_font_size_override("font_size",16)
	head.add_theme_color_override("font_color",GOLD)
	controls=g.row(column,2)
	map_btn=small(controls,"地貌",func():show("地块"),52)
	small(controls,"营造",func():show("营造"),52)
	small(controls,"演化",func():show("学法"),52)
	action=small(controls,"神殿",func():
		if g.front and not competitive() and not g.past:g.front.browse("new")
		else:show("神殿" if competitive() else "开局"),60)
	gallery_button=small(column,"亲历河谷   ·   观察指南   ›",func():
		if g.dawn.active():g.dawn.home(g)
		elif shared_learning():show("学法",0,"群体")
		elif g.status.get("classroom") and not g.past:show("阿白实况")
		else:gallery.back(),0,0)
	gallery_button.hide()
	hud.hide()

func active():
	return g.state.has("river")

func shared_learning():
	return active() and g.state.river.get("agency",false)

func competitive():
	return active() and g.state.river.play!="sandbox"

func mode():
	return MODES[g.state.river.play] if active() else "沙盒"

func small(row,text,cb,width=0,tone=1):
	var b=g.button(row,text,cb,width,tone)
	b.add_theme_font_size_override("font_size",15)
	b.custom_minimum_size.y=33
	return b

func reset():
	live_case.pin=false
	atlas_view.reset()
	cache={}
	wish={}
	actor=0
	focus_clan=0
	section=""
	shown_history=-1
	if not guide.is_empty():g.auto_new=false

func summary_open():
	if not competitive():show("学法")
	else:show("竞逐")

func update():
	hud.visible=active()
	gallery_button.visible=g.dawn.active() or not guide.is_empty() or shared_learning()
	gallery_button.text="跟着阿白   ·   观看实况   ›" if g.status.get("classroom") and not g.past else "亲历河谷   ·   观察指南   ›"
	if shared_learning():
		var a=g.state.river
		gallery_button.text=("居民学会了什么？   ›") if a.schools else "观察居民如何学习    ›"
	if g.front and g.front.wild_start():gallery_button.hide()
	if g.dawn.active():gallery_button.text="晨光    ·    演示目录    ›"
	hud.custom_minimum_size.y=127 if gallery_button.visible else 92
	hud.size.y=hud.custom_minimum_size.y
	if not active():return
	var s=g.state.river
	if s.play=="sandbox":
		head.text="过去一天   ·   跟着村民走   ›" if int(g.state.t)>0 else "河谷纪元    ·    开始观察    ›"
		head.tooltip_text="回看最近一段时间的真实行踪，看看谁在给村里送粮、谁在试新办法。" if int(g.state.t)>0 else ("从这里看完第一天" if g.front else "观察河谷里的技术与演化")
		if g.front and not g.past and g.state.get("population",{}).get("human",0)==0:
			head.text="看看"+str(g.state.people[0][3]).left(5)+"在做什么   ›" if g.state.people else "带来第一批生命   ›"
			head.tooltip_text="找到地图上的生物" if g.state.people else "选择一种生命"
		action.text="新局" if g.front and not g.past else "开局"
	else:
		action.text="神殿"
		head.text=("%s    ·    %.1f 神力   ›"%[s.title,s.power]) if s.choice.is_empty() else "守护谁的未来？    ›"
		head.tooltip_text="第 %d 时代   %s  ·  %s"%[s.number,s.name if s.name else "尚未立国",s.mission if s.mission else "正在议事"]
		if not s.choice.is_empty() and not g.past and shown_history!=g.state.t:
			shown_history=g.state.t
			show("竞逐")
	map_btn.add_theme_color_override("font_color",MINT if g.land.survey_mode else LIGHT)
	if is_instance_valid(oracle_info) and oracle_info.is_inside_tree():oracle_info.text="神谕指向  %s  ·  点击地图更换"%g.place_text(g.point)

func start():
	var bar=g.row(g.body,4)
	for key in MODES:
		small(bar,MODES[key],func():
			slot=key
			if slot!="sandbox":start_map="strait"
			show("开局"),100 if key=="guardian" else 94,2 if key==slot else 0)
	if slot=="sandbox":
		for group in [["strait","valley","tribe"],["origin","empty"]]:
			var map_bar=g.row(g.body,4)
			for key in group:
				small(map_bar,MAPS[key],func():start_map=key;show("开局"),100,2 if key==start_map else 0)
		if start_map in ["valley","tribe"]:
			g.button(g.body,"果实与再生    ·    "+("薄收" if scarce else "丰年"),func():scarce=not scarce;show("开局"))
	else:
		g.line("守护一方，争夺时代胜利。点图选村。" if slot=="league" else "与弦月争夺信众与神迹。点图选村。",MINT,16)
	if start_map=="strait":
		var land_bar=g.row(g.body,4)
		for key in BASINS:
			small(land_bar,BASINS[key][0],func():landscape=key;show("开局"),82,2 if key==landscape else 0)
		opening.attach(self)
		var weather_bar=g.row(g.body,4)
		for key in preload("res://sky.gd").TYPES:
			small(weather_bar,preload("res://sky.gd").TYPES[key][0],func():rain_mode=key;show("开局"),72,2 if key==rain_mode else 0)
		small(weather_bar,"双岸 ⇄" if double else "三方 ⇄",func():double=not double;guard=mini(guard,2) if double else guard;show("开局"),75)
	g.integer_field("地图种子",seed_value,1,99999999,func(x):seed_value=x;opening.refresh(self,true))
	if guide.is_empty():g.new_auto_choice()
	else:g.line("离线观察　·　退出即还原",MINT,15)
	g.button(g.body,"开辟世界  ·  "+MODES[slot],func():g.invoke("rivers",{"play":slot,"map":start_map,"landscape":landscape if start_map=="strait" else "banks","seed":seed_value,"dual":double,"guard":guard,"automatic":g.auto_new and guide.is_empty(),"scarce":scarce and start_map!="strait","rainMode":rain_mode if start_map=="strait" else "steady"}),0,2)
	g.line("居民会当面交流、试用和放弃新办法。本地学习免费，开启自动 AI 后可自发邀请模型共研。",MINT,15)
	if start_map=="strait":
		g.note(BASINS[landscape][1]+"  "+preload("res://sky.gd").TYPES[rain_mode][1])
	g.line("新开局会单独存档，不会覆盖现有世界。" if guide.is_empty() else "正式游玩请从原启动器进入，再点世界名。")

func show(name,id=0,tab="",version=0):
	if name=="学法" and tab=="" and shared_learning():tab="群体"
	if g.past and name not in PAGES and name not in ["试运","旧照","试田","仓前","征召","选址实录","扑空之后","散村","炉火","河山","学堂","仓钥","旧瓦","行商","收竿","同场","前哨","山脚","月行","折返","种粮","转口","改议","再想","试错","行价","重写","新乡","余波","回声","回身","远足","凿冰","同行","批粮","再试","修路","岔路","押料","渔火","互助记"]:
		g.toast("先返回实况再改变世界。",true)
		return
	if name=="学法" and tab=="群体":g.lessons.view="waiting"
	g.clear_body()
	g.card.show()
	g.scroll.scroll_vertical=0
	g.page=name
	g.busy_label.text=CAPTIONS.get(name,name)
	g.repaint_tabs()
	g.render()
	topic=name
	section=tab
	actor=int(id)
	chosen=int(version)
	if name=="开局":
		if g.front and not g.past:g.front.browse("new")
		else:start()
		return
	if name=="示例":exhibit();return
	if name=="跟着阿白":live_case.intro(self);return
	if name=="阿白实况":live_case.panel(self);return
	if name=="试运":trial.content();return
	if name=="旧照":gallery.city();return
	if name=="试田":gallery.field_course();return
	if name=="仓前":Granary.page(self);return
	if name=="征召":Muster.page(self);return
	if name=="同场":parallel.content(self);return
	if name=="行商":Caravans.story(self);return
	if name=="收竿":Tides.story(self);return
	if name=="前哨":Vanguard.story(self);return
	if name=="山脚":Paths.story(self);return
	if name=="月行":Moon.story(self);return
	if name=="折返":Forks.story(self);return
	if name=="种粮":Seeds.story(self);return
	if name=="转口":Customs.story(self);return
	if name=="改议":Reform.story(self);return
	if name=="再想":Reconsider.story(self);return
	if name=="试错":Workshop.story(self);return
	if name=="行价":Entrepot.story(self);return
	if name=="重写":Reforge.story(self);return
	if name=="新乡":Districts.story(self);return
	if name=="余波":Aftermath.story(self);return
	if name=="回声":Retrace.story(self);return
	if name=="回身":Stepback.story(self);return
	if name=="远足":Journeyman.story(self);return
	if name=="凿冰":Icecraft.story(self);Returning.link(self);return
	if name=="同行":Company.story(self);return
	if name=="批粮":Counters.story(self);return
	if name=="再试":Returning.story(self);return
	if name=="修路":Crossingvote.story(self);return
	if name=="岔路":Forkmeal.story(self);return
	if name=="押料":Stewards.story(self);return
	if name=="渔火":Fishing.story(self);return
	if name=="互助记":Wayside.show(self);return
	if name=="旧瓦":Homes.story(self);return
	if name=="仓钥":Keys.page(self);return
	if name=="学堂":Apprentices.page(self);return
	if name=="河山":Watershed.page(self);return
	if name=="炉火":Forge.page(self);return
	if name=="散村":Recovery.page(self);return
	if name=="扑空之后":Rescue.page(self);return
	if name=="选址实录":SiteNotes.page(self);return
	if name=="预演":preview();return
	if not active():return
	g.line("正在翻阅河谷的记录…")
	request+=1
	if name=="学法" and shared_learning() and section=="":section="群体"
	g.send("riverPage",{"page":name,"collective":section=="群体","fid":g.state.fid if g.past else 0,"id":actor,"p":g.point,"version":chosen,"request":request})

func receive(m):
	live_case.receive(self,m)
	if m.has("startingValley"):opening.receive(self,m.startingValley)
	parallel.receive(self,m)
	trial.received(m)
	gallery.receive(m)
	if m.has("wish"):
		wish=m.wish
		code=wish.code
		duration=int(wish.duration)
		show("预演")
	if m.has("forecast") and m.forecast.ticket==wish.get("ticket",-1):
		wish.forecast=m.forecast
		wish.predicting=false
		if g.page=="预演":show("预演")
	if m.has("divineDone"):
		match m.divineDone:
			"insight":
				if g.page=="阿白实况":show("阿白实况")
				elif g.page=="神殿":show("神殿",0,"回音")
				else:g.select_person(int(m.id))
			"appoint","oracle":show("神殿",0,"回音" if m.divineDone=="oracle" else "传话")
			"inherit":show("竞逐")
			"cast":
				wish={}
				g.close_panel()
				g.replace=""
	if not m.has("riverPage"):return
	var d=m.riverPage
	if d.get("request",request)!=request or d.get("world",g.world)!=g.world or d.page!=g.page or d.get("fid",0)!=(g.state.fid if g.past else 0):return
	cache=d
	if d.page=="学法" and d.get("collective") and section=="群体":
		g.lessons.read(self,d)
		return
	g.clear_body()
	var bar=g.row(g.body,3)
	for key in PAGES:
		if not competitive() and key in ["神殿","竞逐"]:continue
		small(bar,key,func():show(key),60,2 if key==topic else 0)
	var hdr=g.row(g.body)
	var l=g.label(hdr,"第 %d 时   ·   %s%s"%[d.t,mode(),"  ·  回放" if g.past else ""],15,MINT)
	l.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	small(hdr,"刷新",func():show(topic,actor,section,chosen))
	match d.page:
		"地块":survey(d)
		"竞逐":scores(d)
		"神殿":temple(d)
		"营造":works(d)
		"学法":study(d)

func tabs(labels,default):
	if section not in labels:section=default
	var bar=g.row(g.body,4)
	var width=labels.size() if labels.size()<=6 else 4
	for i in labels.size():
		if i>0 and i%width==0:bar=g.row(g.body,4)
		var key=labels[i]
		small(bar,key,func():show(topic,actor,key),int(326.0/width),2 if key==section else 0)

func address(p):
	return g.place_text(p) if p!=null else "河谷"

func actor_name(id):
	return g.origin[int(id)][0][3] if id and g.origin.has(int(id)) else "居民 #%d"%int(id if id else 0)

func clan(id):
	return g.clan_name(int(id)) if id and g.state.get("society") else "当地"

func visit(p):
	g.aim_at(p)
	g.refresh_coord()

func has_hour(t):
	var ranges=guide.get("available",{}).get(str(int(g.world)))
	if not ranges or t>ranges[-1][1]:return true
	for span in ranges:
		if t>=span[0] and t<=span[1]:return true
	return false

func moment(t,p=null):
	if not has_hour(t):
		if p!=null:visit(p)
		g.toast("节选里没有保留第 %d 时的画面。"%t)
		return
	if p!=null:visit(p)
	g.send("atTime",{"t":int(t)})

func visit_person(id):
	if g.past:g.inspect_past(int(id))
	else:g.select_person(int(id))

func step_button(t,p,caption=""):
	var r=g.row(g.body)
	var b=small(r,caption if caption else "定位  "+address(p),func():visit(p),162,0)
	b.clip_text=true
	if has_hour(t):small(r,"回看第 %d 时"%t,func():moment(t,p),158,0)

func bar_chart(value,cap,tone):
	var box=g.put(g.body,ProgressBar.new())
	box.max_value=maxf(1,cap)
	box.value=value
	box.custom_minimum_size.y=7
	box.show_percentage=false
	box.add_theme_stylebox_override("background",g.style("0a2032","0a2032",3,0))
	box.add_theme_stylebox_override("fill",g.style(tone,tone,3,0))

func survey(d):
	atlas_view.open(self,d)
	var t=d.terrain
	g.queue_redraw()
	if g.map_view.occupants.has(int(t.p)):
		small(g.body,"查看格上的居民",func():g.map_view.inspect(g,int(t.p),false),0,0)
	gallery.sites()
	Granary.link(self)
	g.line("%s     %s"%[t.name,address(t.p)],GOLD,23)
	g.note(t.note)
	Homes.site(self,d.get("home"),d.t)
	Forge.survey(self,d)
	if t.walk>0:g.line("步行 %.2f 时 / 格     视野 %d 格     掩护 %d%%"%[t.walk,t.sight,t.guard],LIGHT)
	else:g.line("无法步行穿过",CORAL)
	if t.food:
		g.line("本季小麦   %d 份 / 收     采料 %.0f 级"%[t.food,t.labor],MINT)
		if t.flood:g.line("春汛淹田，已计入减产。",CORAL)
		if t.wet:g.line("临水或湿地，利于保湿。")
	if t.get("plot"):
		var f=t.plot
		g.line("豆子   %d 份 / 收     地力 %d / 3"%[int(f.bean),3-int(f.stress)],MINT)
		var advantages=[]
		if f.canal:advantages.append("水渠灌溉")
		if f.manure:advantages.append("邻圈施肥")
		if f.mulch:advantages.append("碎木保湿")
		if advantages.size():g.line("  ·  ".join(advantages),GOLD)
		if f.get("last"):
			var last=f.last
			g.line("上茬%s收了 %d 份  ·  第 %d 时"%["小麦" if last.crop=="wheat" else "豆子",last.n,last.t],LIGHT)
			if last.get("weather"):
				g.line("播种时%s    缺水 %d 时    水涝 %d 时    收成 %+d"%[last.firstSky,last.weather.dry,last.weather.flood,last.delta],MINT,15)
			if last.get("channel"):
				g.line("第 %d 号水渠  ·  缺水时灌溉了 %d 小时"%[last.channel,last.hours] if last.hours else "第 %d 号水渠改善了旱田收成"%last.channel,MINT,15)
		if f.get("farmer"):
			small(g.body,"查看播种人  ·  "+actor_name(f.farmer),func():show("学法",f.farmer,"个人"),0,0)
		if f.get("why"):g.note("%s选种的依据  ·  %s"%[actor_name(int(f.farmer)),f.why])
		else:g.note("连种小麦会消耗地力。种豆或休耕可以养地。")
	if t.get("crop"):g.line("田间正在种植"+("小麦" if t.crop=="wheat" else "豆子"))
	if t.get("stock"):g.line("这里存有 %d 份物资"%t.stock)
	if d.get("land"):
		var h=d.land
		if h.vacant:g.line(clan(h.clan)+"已经散去。饥饿的居民可在这里拾穗。",GOLD,16)
		elif h.get("claim"):
			var c=h.claim
			g.line("第 %d 时，%s%s了这里。由%s接手照料。"%[c.t,c.name,c.action,clan(c.clan)],MINT,16)
			step_button(c.t,c.p,"查看接手的位置")
		elif h.clan:g.line("由"+clan(h.clan)+"照料。",DIM,16)
		for e in h.get("events",[]):
			if e.action=="拾穗":g.line("第 %d 时，%s带走了一份口粮。"%[e.t,e.name],LIGHT,15)
		small(g.body,"查看各地的拾穗与复耕  ›",func():show("营造",0,"荒田"),0,0)
	if t.road:g.line("已经铺路，崎岖地面也能正常通行。",MINT)
	if d.get("site"):
		g.line("每时可通行 %d 人    当前等候 %d 人"%[d.site.capacity,d.site.queue.size()] if d.site.capacity else "居民常走这段路")
		g.button(g.body,"查看来往的人与收据",func():g.open_traffic(int(t.p)))
		if d.site.get("ration"):
			g.button(g.body,"仓门前的分粮办法  ·  第 %d 版"%d.site.ration,func():show("学法",0,"文明",d.site.ration))
		if d.site.get("sign"):
			var signpost=d.site.sign
			g.line("仓前留信    ·    第 %d 时示警"%signpost.alarm,GOLD,18)
			var clock=signpost.last.t-signpost.start.t
			g.line("%d 小时内，库存从 %d 份变成 %d 份。"%[clock,signpost.start.stock,signpost.last.stock])
			if signpost.forecast!=null:
				g.line("照最近的收支，还能撑约 %d 小时。"%signpost.forecast if signpost.forecast>0 else "仓里已经没有余粮了。",CORAL,16)
			g.line("%d 人次出发    %d 次领到粮    %d 次扑空或受阻"%[signpost.trips,signpost.arrivals,signpost.misses],MINT,16)
			for hint in signpost.notices:
				g.line("%s 在第 %d 时见到 %d 份粮。余量可能有变。"%[hint.who,hint.t,hint.n],DIM,15)
				small(g.body,"看他说的地方   "+address(hint.p),func():visit(hint.p),0,0)
			for h in signpost.history:
				g.line("%d 时   %s 出发   ·   %s"%[h.t,h.name,h.get("result","暂无后续")],LIGHT,15)
	for j in t.works:
		g.line("%s  ·  %s    %s"%[clan(j.g),j.kind,j.status],GOLD)
		activity(j)
		step_button(j.t,j.p)
	g.button(g.body,"隐藏地格" if g.land.survey_mode else "显示地格与地貌颜色",func():
		g.land.survey()
		show("地块")
		update())
	var art=g.land.river_art
	for i in [8,9,10,11,12,13,14,15,16]:
		if i%3==2:targets.append(g.row(g.body))
		var r=targets.back()
		g.label(r,"■",16,Color(art.SOIL[i]))
		g.label(r,art.NAMES[i],15,LIGHT).custom_minimum_size.x=82
	targets.clear()
	g.line("保持图志打开，点另一格可直接比较。")
	if g.state.river.map=="strait":
		g.button(g.body,"回到最初的渡口",func():visit(32896);show("地块"))
	if not g.past:g.button(g.body,"在此创世",func():g.open_panel("创世"),0,2)

func progress_rows(rows,tone="82d5b4"):
	for data in rows:
		var pieces=PackedStringArray()
		for f in data.checks:pieces.append("%s %d/%d"%[f[0],f[1],f[2]])
		g.line("%s    %s"%[data.name,"  ·  ".join(pieces)],GOLD if data.ratio>=1 else LIGHT,15)
		bar_chart(data.ratio,1,tone)

func testimony_text(x):
	var kind=x.k
	var id=x.id
	match kind:
		"据点":return "%s守住了%s，连续 %d 小时。"%[actor_name(x.get("by")),address(int(x.get("p",id))),x.get("held",0)]
		"补给":return "第 %s 支队伍把军粮送到%s。"%[str(int(id)),address(int(x.p))]
		"互市":return preload("res://attainment.gd").supply(self,x)
		"实用":return preload("res://merchant.gd").use_text(self,x)
		"到货":return "%s送到 %d 份%s，已经入仓。"%[clan(x.get("from")),x.n,{"stock":"粮","wood":"木材","stone":"石料"}.get(x.get("material",""),"货物")]
		"安居":return "又一段供养期结束，仓里还有 %d 份粮。"%x.stock
		"后继":return "%s学会%s的手艺，亲自完成%s。"%[actor_name(id),actor_name(x.teacher),x.kind]
		"手艺":return "%s独立完成%s。"%[actor_name(id),x.kind]
		"守约":return "向%s兑现承诺，完成%s。"%[clan(x.to),x.reason]
		"伙伴":return "与%s完成第一次约定。"%clan(id)
		"习俗":return preload("res://festival.gd").testimony(self,x)
		"民礼":return preload("res://lay_rites.gd").testimony(self,x)
		"传统":return "%s多次参加同一信俗的祭礼。"%actor_name(id)
		"追随":return "%s长期参加祭礼。"%actor_name(id)
		"教区":return "%s已有 %d 位持续追随者。"%[clan(id),x.n]
		"事迹":return "%s神迹留下了实际影响。"%x.aspect
		"传人":return "%s观摩%s后，亲手做出并用上了工具。"%[actor_name(id),actor_name(x.teacher)]
	return ""

func verdict(who,winner):
	if not winner:
		g.line(who+"  ·  竞争中",MINT)
		return
	var suffix="    你赢了" if winner.get("player")==true else "    对手胜出" if winner.get("player")==false else ""
	g.note("%s  ·  %s以%s胜出%s\n第 %d 时，结果已经写入编年史。"%[who,winner.name,winner.via,suffix,winner.t])
	for f in winner.checks:g.line("%s   %d / %d"%f,MINT,15)
	var kinds=[]
	var details=winner.get("proof",[]).duplicate()
	details.reverse()
	for x in details:
		if x.k in kinds or not x.has("keyId") and x.k!="教区":continue
		var text=testimony_text(x)
		if text:
			g.line("第 %d 时    %s"%[x.t,text],LIGHT,15)
			kinds.append(x.k)
	small(g.body,"回到胜负揭晓的一刻",func():moment(winner.t),0,0)

func later_routes(d,divine=false):
	var milestones=d.get("godCrossings" if divine else "crossings",[])
	if milestones.size()<2:return
	var win=d.immortal if divine else d.winner
	g.line("同一时代，其他成就",GOLD,17)
	g.line("首次胜利归属已定。每一方每条路线只记第一次达成。",DIM,14)
	for s in milestones:
		if s.first:continue
		var when="同刻" if win and win.t==s.t else "第 %d 时"%s.t
		g.line("%s   %s · %s"%[when,s.name,s.via],MINT,16)
		var parts=[]
		for row in s.checks:parts.append("%s %d/%d"%[row[0],row[1],row[2]])
		g.line("    ".join(parts),LIGHT,14)
		if has_hour(s.t):small(g.body,"回看%s达标"%s.name,func():moment(s.t),0,0)

func scores(d):
	if d.get("choice"):
		g.note(d.choice.reason+"。时间已暂停。请选择守护对象，既往胜负不受影响。")
		for k in d.choice.options:
			for c in d.worlds:
				if c.id!=k:continue
				var bar=g.row(g.body)
				small(bar,"定位 "+c.name,func():visit(c.p),154,0)
				if not g.past:small(bar,"继续守护",func():g.invoke("inherit",{"id":int(k)}),154,2)
		return
	g.line("第 %d 时代   ·   %s"%[d.number,d.title],GOLD,20)
	tabs(["文明","诸神","变革","往昔"] if d.play=="guardian" else ["文明","变革","往昔"],"文明")
	if section=="文明" or section=="诸神":gallery.honours(d)
	if section=="往昔":
		if d.history.is_empty():g.note("还没有结束的时代。技术普及、生产或交通方式持续变化后，这里才会出现第一段历史。")
		for i in d.history.size():
			var old=d.history[-1-i]
			g.line("第 %d 时代  ·  %s    %d—%d 时"%[old.number,old.title,old.start,old.end],GOLD,18)
			var outcome=old.result+(" · "+old.winner.via if old.winner else "")
			if d.play=="guardian":outcome+="\n神明  ·  "+(old.immortal.name+" / "+old.immortal.via if old.immortal else "无人达标")
			g.note("文明  ·  %s\n%s普及，世界进入下一个时代。"%[outcome,old.change])
			later_routes(old)
			if d.play=="guardian":later_routes(old,true)
			for e in old.evidence:g.line("第 %d 时   %d 个聚落持续使用并传授"%[e.t,e.n],MINT,15)
			RoadUse.history(self,old)
			var bar=g.row(g.body)
			small(bar,"换代前",func():moment(old.end-1),100,0)
			small(bar,"换代后",func():moment(old.end),100,0)
			if old.winner:small(bar,"胜出时",func():moment(old.winner.t),100,2)
		for e in d.guardLog:g.line("第 %d 时  ·  %s   %s"%[e.t,e.kind,clan(e.get("to",e.from))])
		return
	if section=="变革" and d.has("checkpoints"):
		industry(d)
		return
	if section=="变革":
		g.note("每 %d 小时核对一次。至少 %d 个聚落连续 %d 次有多人实践、能够传授并改变实际生产或交通，就会换代。"%[d.rules.term,d.rules.spread,d.rules.terms])
		if d.milestones.is_empty():g.line("下一次考察在第 %d 时。"%(d.start+d.rules.term))
		for k in d.milestones:
			var m=d.milestones[k]
			g.line("%s    %d / %d 期"%[k,m.streak,d.rules.terms],GOLD,18)
			bar_chart(m.streak,d.rules.terms,"e2af59")
			if m.terms.size():
				for loc in m.terms[-1].groups:g.line("%s    %d 人实践，完成 %d 份工作"%[clan(loc.g),loc.practitioners,loc.units])
		if not g.past:g.button(g.body,"看工匠怎样发明和传授",func():g.open_panel("工艺传承"))
		return
	if section=="诸神":
		gallery.teaching()
		if d.get("workshops"):small(g.body,"谁把手艺带回了家  ›",func():show("学法",0,"传艺"),0,0)
		verdict("守护神",d.immortal)
		later_routes(d,true)
		g.line("神明按信徒、事迹或传人独立判胜。一个人多次改信，也只算一人。")
		for deity in d.pantheon:
			g.line(deity.name+("  ·  你" if deity.id==1 else "  ·  对手"),GOLD,20)
			progress_rows(deity.progress,"e2af59")
		return
	verdict("文明",d.winner)
	later_routes(d)
	if d.play=="guardian":g.line("你与弦月的胜负见「诸神」。",GOLD)
	var options=g.put(g.body,OptionButton.new())
	options.add_theme_stylebox_override("normal",g.style("26445a","53778c",8,8))
	var index=0
	for i in d.worlds.size():
		var c=d.worlds[i]
		options.add_item(c.name+("   ·   你守护的文明" if c.id==d.guard else ""))
		if c.id==(focus_clan if focus_clan else d.guard):index=i
	if d.worlds.is_empty():
		g.note("所有聚落都已离散。")
		return
	options.select(index)
	options.item_selected.connect(func(i):
		focus_clan=int(d.worlds[i].id)
		show("竞逐"))
	var c=d.worlds[index]
	if c.get("goal"):
		var goal=c.goal
		g.line("主张%s   ·   %s提议"%[goal.name,actor_name(goal.leader)],GOLD,17)
		g.line("%s。%d 人赞同，%d 人反对。"%[goal.why,goal.yes.size(),goal.no.size()])
	else:g.line("仍在商议共同目标。各路线同时有效。")
	var seeks=g.row(g.body)
	small(seeks,"定位聚落",func():visit(c.p),152,0)
	small(seeks,"去看渡口",func():visit(32896);show("地块"),152,0)
	preload("res://market_sites.gd").entry(self,c)
	progress_rows(c.progress)
	preload("res://lay_rites.gd").show(self,c)
	preload("res://festival.gd").show(self,c)
	preload("res://attainment.gd").show(self,c)
	if c.proof.size():g.line("本时代最近的凭据",GOLD)
	for j in mini(c.proof.size(),7):
		var v=c.proof[-1-j]
		g.line("第 %d 时   %s +%d  ·  %s"%[v.t,v.k,v.n,str(v.id).left(20)],DIM,15)
	for i in mini(4,c.goals.size()):
		var q=c.goals[-1-i]
		small(g.body,"第 %d 时  ·  议定%s  ›"%[q.t,q.name],func():moment(q.t,c.p),0,0)

func industry(d):
	g.note("一项手艺要在至少 %d 处聚落连续普及 %d 期，才能改变这个时代。新一代得有人能教，也得有人真的用。"%[d.rules.spread,d.rules.terms])
	var names=["水利","航运","铜作","农耕","石作","道路","畜牧"]
	for k in names:
		if not d.checkpoints.has(k):continue
		var m=d.milestones.get(k,{"terms":[],"streak":0})
		var c=d.checkpoints[k]
		var unit={"水利":"份渠粮","航运":"趟过河","铜作":"份增产"}.get(k,"份工作")
		if c.get("carriage"):unit="件货入仓"
		g.line("%s    %d / %d 期"%[k,m.streak,d.rules.terms],GOLD,18)
		bar_chart(m.streak,d.rules.terms,"e2af59")
		g.line("每 %d 小时核一次   ·   下次在第 %d 时"%[c.length,c.end],DIM,15)
		if c.get("carriage"):g.line("货物要能查到来源、经过的路和入仓回执。两天都有货，至少两种分工，还要有人送过两趟能领路。",DIM,15)
		if not m.terms.is_empty():
			var term=m.terms.back()
			for loc in term.groups:
				g.line("上期  %s  ·  %d 人，%d %s"%[clan(loc.g),loc.practitioners,loc.units,unit],MINT,16)
				if loc.get("road"):RoadUse.active(self,loc)
			for loc in term.get("attempts",[]).slice(0,1):
				var missing=[]
				if loc.practitioners<2:missing.append("实践者不足 2 人")
				if loc.units<d.rules.output:missing.append("产用量未满 %d"%d.rules.output)
				if not loc.canTeach:missing.append("无人送过两趟" if loc.get("road") else "缺能传授的人")
				if loc.roles.size()<2:missing.append("只有一类分工")
				if loc.get("road"):
					if loc.days<2 and loc.delivered:missing.append("只有一天交货")
					if not loc.delivered:missing.append("没见到过路货单")
				elif loc.has("days"):
					if loc.days<2:missing.append("只在一天内使用")
					if not loc.delivered:missing.append("还没运过货或执行任务")
				elif loc.flow<=0:missing.append("没有新增补给")
				g.line("上期  "+clan(loc.g)+"  ·  "+"，".join(missing),LIGHT,15)
				if loc.get("road"):RoadUse.active(self,loc)
			if m.streak==1 and m.terms.size()>=2 and term.n>=d.rules.spread and m.terms[-2].n>=d.rules.spread:
				g.line("普及地点有变，仍需同一批聚落接着使用。",DIM,15)
		if c.active.is_empty():g.line("本期还没有使用记录。",DIM,15)
		for loc in c.active.slice(0,2):
			var caption="本期  %s  ·  %d 人，%d %s"%[clan(loc.g),loc.people,loc.units,unit]
			if c.get("carriage"):
				g.line(caption,LIGHT,16)
				RoadUse.active(self,loc)
			elif loc.get("last"):small(g.body,caption+"   ›",func():moment(loc.last.t,loc.last.p))
			else:g.line(caption,LIGHT,16)
	if d.checkpoints.is_empty():g.line("已知工艺都经历过普及，时钟仍会向前。",MINT)
	if not g.past:g.button(g.body,"看工匠怎样发明和传授",func():g.open_panel("工艺传承"))

func activity(j):
	if j.kind=="修渠" and j.has("spring"):
		g.line("沿渠 %d 格   ·   合计灌溉 %d 小时"%[j.path.size()-1,j.get("hours",0)],MINT,16)
		g.line("农人收割 %d 次，带走 %d 份粮。"%[j.uses,j.benefits],LIGHT,16)
		small(g.body,"去水源   "+address(j.spring),func():visit(j.spring))
	elif j.kind=="渡船" and j.has("lives"):
		g.line("往来 %d 趟，%d 趟带有物资或任务。"%[j.uses,j.benefits],MINT,16)
		for lesson in j.get("apprentices",[]).slice(-1):
			small(g.body,"%s 跟 %s 学会修船  ›"%[actor_name(lesson.id),actor_name(lesson.by)],func():moment(lesson.t,j.p))
	elif j.kind in ["铺路","架桥","渡船","拓宽"]:
		g.line("共通行 %d 次，其中 %d 次带了物资或任务。"%[j.uses,j.benefits],MINT,16)
		RoadUse.project(self,j)
	elif j.kind=="修渠":
		g.line("这条旧渠只留有通行记录。",DIM,15)

func works(d):
	var labels=["工程","选址","议事","调粮","分合"] if d.get("surveys") else ["工程","议事","调粮","分合"]
	if d.get("land"):labels.insert(1,"荒田")
	if d.get("homes"):labels.insert(1,"民居")
	if d.get("mutual"):labels.append("互助")
	if d.get("fish"):labels.insert(2,"渔事")
	if d.get("markets"):labels.append("商路")
	if d.get("reform")!=null:labels.append("议程")
	tabs(labels,"工程")
	if section=="议程":Reform.panel(self,d);return
	if section=="商路":Markets.journal(self,d);return
	if section=="民居":Homes.summary(self,d);return
	if section=="渔事":Fishing.survey(self,d);return
	if section=="互助":
		var h=d.mutual
		if Wayside.position(self):small(g.body,"‹  回到一份干粮",func():show("互助记"),0,0)
		g.line("一份随身干粮",GOLD,20)
		g.line("求助 %d 次   ·   得到 %d 份   ·   婉拒 %d 次"%[h.offers,h.given,h.refused],MINT,16)
		g.line("队里分食 %d 次   ·   回报旧恩 %d 次"%[h.queue,h.returned],LIGHT,16)
		g.note("遇到挨饿的人，邻居可以分出自己带的干粮。押送的物资和留给幼儿的口粮另有用处。这里只记见面和交接，拒绝的理由留在各人心里。")
		for e in h.rows:
			var status="还了人情" if e.returned else "分到一份干粮" if e.help else "没有分到粮"
			g.line("第 %d 时    %s"%[e.t,status],MINT if e.help else CORAL,17)
			g.line("%s向%s求助%s"%[actor_name(e.ask),actor_name(e.by),"，已排了 %d 小时。"%e.wait if e.wait else "。"],LIGHT,15)
			step_button(e.t,e.p)
		return
	if section=="荒田":
		Recovery.link(self)
		var l=d.land
		g.line("散去的村落，留下的田地",GOLD,19)
		g.line("目前有 %d 处无人照料，还有 %d 份收成。"%[l.vacant,l.stock],LIGHT,16)
		g.note("一座村落散去两天后，路过的饥民才能捡走剩下的收成。见过这里的人日后可能再来，也可能会扑空。")
		g.line("已拾取 %d 份口粮    ·    接手 %d 次"%[l.gathered,l.claimed],MINT,17)
		g.line("复耕和接养共用去 %d 份粮、%d 份木材。"%[l.seed,l.timber],DIM,15)
		if l.news.is_empty():g.line("还没有居民在荒废的田地或圈舍中收取余粮。",DIM)
		for e in l.news:
			g.line("第 %d 时    %s  ·  %s"%[e.t,e.name,e.action],GOLD,16)
			g.line("在%s上的%s拿到一份口粮。"%[e.land,e.kind] if e.action=="拾穗" else "%s接手了%s留下的%s。"%[clan(e.clan),clan(e.previous),e.kind],LIGHT,15)
			step_button(e.t,e.p)
		return
	if section=="工程":
		if d.works.is_empty():g.note("还没有正在施工或已完工的工程。村民会为常走的路、堵塞的仓门和缺水的田地想办法。")
		for j in d.works:
			g.line("%s · %s     %s"%[clan(j.g),j.kind,j.status],GOLD,18)
			g.line("%s。提议人 %s。"%[j.why,actor_name(j.by)],LIGHT)
			if j.get("survey"):
				g.line("最初由%s看到这里  ·  当时共 %d 处备选"%[actor_name(j.survey.witness),j.survey.options.size()],MINT,15)
			g.line("%s %d 木、%d 石和 1 份粮    %d / %d 工时"%["已领" if j.paid else "需用",j.wood,j.stone,j.labor,j.required])
			bar_chart(j.labor,j.required,"d4a950")
			if j.status=="落成" or j.status=="损毁":activity(j)
			elif j.get("reason"):g.line(j.reason,CORAL)
			g.line("赞同 %d    反对 %d    施工 %d 人"%[j.yes.size(),j.no.size(),j.crew.size()])
			for vote in j.reasons.slice(0,2):g.line("%s   %s"%[actor_name(vote[0]),vote[2]],MINT if vote[1] else CORAL,14)
			step_button(j.t,j.p)
			if j.kind=="渡船" and j.status=="落成":
				g.line("船工已修缮 %d 次，%d 人已学会维护。"%[j.get("upkeep",0),j.get("apprentices",[]).size()],MINT,16)
			for seen in j.observations.slice(-1):small(g.body,"看"+actor_name(seen.id)+("收割" if seen.get("qty") else "经过这里"),func():moment(seen.t,seen.get("p",j.p)))
	elif section=="选址":
		SiteNotes.link(self)
		g.line("先在哪里动工？",GOLD,19)
		g.line("每次只商议在场人见过的地点。优先级最高的方案先表决，拿到材料后才能开工。",DIM,15)
		for e in d.surveys.slice(0,9):
			g.line("第 %d 时   %s  ·  %s    %s"%[e.t,clan(e.g),e.kind,e.status],GOLD,17)
			if e.get("reason"):g.line(e.reason,MINT if e.status=="落成" else CORAL,15)
			RoadUse.vote(self,e)
			g.line("主仓 %d 木，%d 石，%d 份粮"%e.stock,DIM,15)
			for q in e.options:
				var chosen_here=q.p==e.p and q.kind==e.kind
				var btn=small(g.body,("› " if chosen_here else "")+q.land+"  ·  "+q.kind+"    %s 级  ›"%String.num(q.score,2),func():visit(q.p),0,2 if chosen_here else 0)
				btn.tooltip_text=address(q.p)
				g.line("%s看见此处，需 %d 木 %d 石。%s"%[actor_name(q.who),q.price[0],q.price[1],"已备齐" if q.ready else "缺料或熟手"],LIGHT,15)
				g.line(q.basis,DIM,14)
			var actions=g.row(g.body,5)
			small(actions,"看当时",func():moment(e.t,e.p),84,1)
			if e.v:small(actions,"依据 #%d"%e.v,func():show("学法",0,"文明",e.v),0,0)
			var revision=e.get("hearing",e.get("revision",0))
			if revision:small(actions,"复盘 #%d"%revision,func():show("学法",0,"文明",revision),0,2)
	elif section=="议事":
		g.line("争议、粮荒和未兑现的委托会催生新提案。",MINT)
		for c in d.debates:
			g.line("%s   ·   %s    %s"%[clan(c.g),c.proposal,c.outcome],GOLD,18)
			g.line(str(c.get("why",""))+"   %d 票支持，%d 票反对。"%[c.yes.size(),c.no.size()])
			small(g.body,"回到第 %d 时"%c.t,func():moment(c.t),0,0)
		g.button(g.body,"查看制度如何改写",func():show("学法",0,"文明"))
	elif section=="调粮":
		g.line("只有真的离开仓门的粮食才记在这里。",MINT)
		for e in d.grain:
			g.line("%s  →  %s   ·   %s"%[clan(e.g),clan(e.to),e.kind],GOLD,18)
			g.line("%s批准，%s领取 %d 份。仓中剩 %d 份。"%[actor_name(e.officer),actor_name(e.by),e.qty,e.after])
			step_button(e.t,e.p)
	else:
		g.line("迁居、分裂和重新联合各有记录。",MINT)
		for event in d.bonds:
			g.line("%s    ·   %s"%[clan(event.from),event.kind],GOLD,18)
			if event.get("reason"):g.line(event.reason)
			if event.get("to"):g.line("转至 "+clan(event.to))
			small(g.body,"回到第 %d 时"%event.t,func():moment(event.t),0,0)
		if not g.past:g.button(g.body,"查看部落与外交",func():g.open_panel("聚落"))

func temple(d):
	g.line("神力 %.2f    ·    %d 人追随"%[d.power,d.faith],GOLD,21)
	tabs(["传话","回音","神格","收支"],"传话")
	if section=="传话":
		var aid=int(d.get("apostle",0))
		if g.past:
			g.line("当时的使徒   ·   "+(actor_name(aid) if aid else "尚未选定"))
			return
		if not aid or not g.origin.has(aid):
			g.note("选择一位在世的居民替你传话。使徒有自己的立场，也可能拒绝、误传或骗你。")
			g.line("点地图上的居民，再点「选为使徒」。也可从下方名单选择。",MINT)
		else:
			g.button(g.body,"使徒   ·   "+actor_name(aid)+"    ›",func():visit_person(aid))
			oracle_info=g.line("神谕指向  %s  ·  点击地图更换"%address(g.point),MINT,15)
			var field=g.entry(message,86,func(s):message=s)
			field.placeholder_text="你希望使徒转达什么？"
			var quick=g.row(g.body)
			for hint in ["粮车先过桥","尽快停战","守住渡口"]:
				small(quick,hint,func():message=hint;field.text=message,103,0)
			if d.get("workshops"):
				var menu=g.row(g.body,4)
				small(menu,"请工匠去授艺",func():message="请带上用熟的工具到标记处，教会外乡来的学徒。";field.text=message,158,0)
				small(menu,"看谁学会了",func():show("学法",0,"传艺"),158,0)
			g.button(g.body,"托付神谕  ·  3 神力",func():g.invoke("oracle",{"text":message}),0,2)
			if g.status.model:g.button(g.body,"让使徒用 AI 思考  ·  计费",func():g.invoke("oracleAI",{"text":message,"id":aid}))
			g.line("本地可商议让行、停战、探路、守桥和节庆。等几小时，在「回音」核对使徒的回报和旁人听见的话。")
		g.line("河谷里的居民   ·   任命需 2 神力",GOLD,17)
		var n=0
		for a in g.state.people:
			if a[2]!="human" or a[0]==aid:continue
			if n>=9:break
			var bar=g.row(g.body)
			var b=small(bar,"%s · %s"%[a[3],clan(a[4])],func():visit_person(a[0]),172,0)
			b.clip_text=true
			small(bar,"选为使徒",func():g.invoke("appoint",{"id":int(a[0])}),132,0)
			n+=1
		g.button(g.body,"完整居民名册",func():g.open_panel("居民"))
	elif section=="回音":
		if d.oracles.is_empty():g.note("还没有托付神谕。")
		for i in d.oracles.size():
			var e=d.oracles[-1-i]
			g.line("第 %d 时    %s"%[e.t,actor_name(e.who)],GOLD,18)
			g.note("你说「%s」\n使徒回报「%s」"%[e.text,e.response])
			if e.spoken:g.line("旁人听到「%s」"%e.spoken,LIGHT)
			else:g.line("还没有旁人作证。")
			for x in e.witnesses.slice(-4):g.line("%d 时   %s   ·   %s"%[x.t,actor_name(x.id),x.reaction],MINT,15)
			if e.open:g.line("洞察  ·  %s\n%s"%[e.choice,e.why],GOLD)
			elif not g.past:g.button(g.body,"洞察使徒  ·  5 神力",func():g.invoke("insight",{"id":int(e.who)}))
			step_button(e.t,e.p)
	elif section=="神格":
		g.note("神格来自你亲自做过的事，也来自居民愿意传下去的故事。每级降低相应领域的神力消耗。")
		for aspect in d.aspects:
			g.line("%s  %d 级    事迹 %d    祭礼 %d"%[aspect.name,aspect.rank,aspect.acts,aspect.tales],LIGHT)
			bar_chart(aspect.rank,5,"ebbd6d")
		if not g.past:
			g.button(g.body,"根据神格预演专属神迹",func():g.invoke("signature",{"radius":maxi(3,g.radius)}),0,2)
			if g.status.model:
				g.button(g.body,"AI 依据当地传说设计  ·  计费",func():g.invoke("ai",{"special":true,"text":g.draft if g.draft else "请为选中的地方设计符合我的神格与当地经历的专属神迹。","radius":maxi(g.radius,4),"all":false}))
			g.button(g.body,"写下新的创世愿望",func():g.open_panel("创世"))
		g.line("各地传说",GOLD)
		for s in d.shrines.slice(-8):g.line("第 %d 时   %s · %s的%s传说"%[s.t,clan(s.origin),"晨星" if s.by==1 else "弦月",s.aspect])
	else:
		gallery.dragons()
		g.note("累计获得 %.2f     已用 %.2f\n每 12 时恢复神力。追随者、事迹还能带来额外收入。"%[d.income,d.spent])
		for i in d.ledger.size():
			var v=d.ledger[-1-i]
			g.line("%d 时  %s   %+.2f    余 %.2f"%[v.t,v.label,-v.n,v.after],MINT if v.n<0 else LIGHT,15)
		if d.miracles.size():g.line("神迹去向",GOLD,18)
		for i in d.miracles.size():
			var v=d.miracles[-1-i]
			g.line("%s  ·  创造 %.2f  维持 %.2f"%[v.name,v.amount,v.paid],LIGHT)
			g.line("第 %d 时结束"%v.ended if v.get("ended")!=null else "仍在生效",DIM,14)
			if v.has("credit"):
				g.line("第 %d 时  ·  %s  ·  事迹 +4"%[v.credit.t,"救助 %d 人"%v.credit.n if v.credit.aspect=="守护" else "摧毁 %d 处建筑"%v.credit.n],MINT,15)
			step_button(v.t,v.p)
		if not g.past:g.button(g.body,"停止维持中的神迹",func():g.power_tab="生效中";g.open_panel("创世"))

func preview():
	var v=wish
	if v.is_empty():return
	g.line(v.name,GOLD,21)
	g.line("第 %d 时  ·  %s    %s"%[v.t,v.source,address(v.p)],MINT)
	if v.get("omenText",""):g.note(v.omenText)
	if v.basis:g.line(v.basis,LIGHT)
	g.note("施放需 %.2f 神力    可用 %.2f\n%s"%[v.amount,v.available,("本次估计维持 %.2f / 时，按实际触发结算。"%v.upkeep) if v.dynamic or v.upkeep>0 else "只在创造时扣费，自然繁衍和迁徙不再收费。"])
	var e=v.effect
	g.line("立即影响   ·   诞生 %d   死亡 %d   损毁 %d\n结冰格数变化  %+d"%[e.births,e.losses,e.ruins,e.ice],CORAL if e.losses or e.ruins else LIGHT)
	for x in v.items:g.line("%s    %s  %.2f"%[x.what,x.aspect,x.n],DIM,15)
	var r=g.row(g.body)
	small(r,"查看落点",func():visit(v.p),100,0)
	small(r,"放弃",func():g.invoke("discardWish",{"ticket":int(v.ticket)});wish={};g.close_panel(),80,0)
	var b=small(r,"神力不足" if v.insufficient else "确认施放",func():g.invoke("confirmWish",{"ticket":int(v.ticket)}),134,2)
	b.disabled=v.insufficient
	g.line("确认时会重新核对范围、资源和伤亡，施放前保存快照。",DIM,15)
	if not v.insufficient:
		var forecast=g.button(g.body,"正在演算两条时间线…" if v.get("predicting") else "对比接下来的 48 小时",func():
			v.predicting=true
			g.invoke("forecastWish",{"ticket":int(v.ticket)})
			show("预演"))
		forecast.disabled=v.get("predicting",false)
	if v.get("forecast"):
		var f=v.forecast
		if f.get("error"):g.line(f.error,CORAL)
		else:
			g.line("第 %d 至 %d 时    不施放  /  施放后"%[f.from,f.to],GOLD,17)
			for m in f.trace:
				g.line("+%2d 时    人口 %d / %d    存粮 %d / %d"%[m.h,m.control.humans,m.trial.humans,m.control.grain,m.trial.grain],LIGHT,16)
			var last=f.trace.back()
			g.note("建筑 %d / %d    生灵 %d / %d    结冰 %d / %d 格\n另扣维持费 %.2f。试验使用当时的副本，世界仍会变化。"%[last.control.buildings,last.trial.buildings,last.control.creatures,last.trial.creatures,last.control.ice,last.trial.ice,last.trial.upkeep])
			if f.get("stopped"):g.line(f.stopped,CORAL)
			if last.trial.get("reason"):g.line(last.trial.reason,CORAL)
	if v.code:
		g.line("世界规则",GOLD,17)
		g.entry(code,155,func(s):code=s)
		g.integer_field("时长  ·  0 为不限",duration,0,1000000,func(n):duration=n)
		g.button(g.body,"试跑修改后的规则",func():g.invoke("amendWish",{"ticket":int(v.ticket),"code":code,"duration":duration}))
	g.button(g.body,"返回创世，调整作用范围",func():g.open_panel("创世"))

func person(a):
	if not active() or a.kind!="human":return
	var priv=a.get("private",false)
	if priv:
		g.line("%s   ·   %s    %d 时龄"%[clan(a.tribe),a.get("role","尚在学艺"),a.age],MINT)
		g.note("死于"+a.get("cause","未知原因") if a.get("dead",false) else "正在"+a.act+"    ·    随身口粮 %d"%a.bag)
		g.line("生命 %d    饱食 %d    水分 %d"%[a.hp,a.food,a.water],LIGHT)
		g.line("内心和私人经历尚未公开。洞察后，可查看这次生命的打算、见闻和策略代码。")
		if not g.past:g.button(g.body,"洞察 48 小时   ·   5 神力",func():g.invoke("insight",{"id":int(a.id)}),0,2)
	if competitive() and not g.past and not a.get("dead",false) and a.age>=40:
		if int(g.state.river.apostle)!=int(a.id):
			g.button(g.body,"选为使徒   ·   2 神力",func():g.invoke("appoint",{"id":int(a.id)}))
		else:g.button(g.body,"托付神谕  ›",func():show("神殿"))
	if int(g.state.t)>0:g.button(g.body,"回看"+a.name+"过去的一天   ›",func():g.daybook.request(g,a.id,a.life))
	g.button(g.body,"看他怎样学习和判断",func():show("学法",a.id,"个人"))
	if priv:
		if not a.get("dead",false) and not g.past:g.button(g.body,"跟随观察",func():g.follow=true;g.close_panel())
		if a.get("dead",false) and not g.past:g.button(g.body,"预演复活",func():g.invoke("revive",{"id":int(a.id)}))
		if not g.past:g.button(g.body,"公开传记",func():g.history_of(int(a.id),0,a.name))

func observed(notes):
	if notes.count==0:
		g.line("已经采纳，还没等到实际使用。",DIM,15)
		return
	g.line("实际使用 %d 次   ·   收到 %d 次结果"%[notes.count,notes.reports],MINT,16)
	for n in notes.rows.slice(-2):
		var caption="%d 时  ·  %s"%[n.t,n.what]
		if n.has("p"):small(g.body,caption+"   ›",func():moment(n.t,n.p))
		else:g.line(caption,LIGHT,15)

func study(d):
	var groups=["个人","队伍","文明"]
	if d.get("circles"):groups.push_front("群体")
	if d.get("copper"):groups.append("山铜")
	if d.get("school"):groups.append("传艺")
	groups.append("AI")
	tabs(groups,"个人")
	if section=="群体" and d.get("collective"):preload("res://agency.gd").read(self,d.collective);return
	if section=="传艺":Apprentices.journal(self,d);return
	if section=="山铜":Forge.journal(self,d);return
	if chosen and d.get("chosen"):
		var v=d.chosen
		gallery.school()
		gallery.farmer()
		Granary.link(self)
		Muster.link(self)
		SiteNotes.link(self)
		Rescue.link(self)
		Vanguard.link(self)
		Paths.link(self)
		Moon.link(self)
		Forks.link(self)
		Seeds.link(self)
		Reform.link(self)
		Districts.link(self)
		if Keys.find_case(self):small(g.body,"‹  回到仓钥匙",func():show("仓钥"),0,0)
		g.button(g.body,"‹  返回"+section+"手记",func():show("学法",actor,section))
		g.line("#%d    %s"%[v.id,v.name],GOLD,19)
		parallel.link(self,d)
		g.note(("模型当时的解释（可能含推测）\n" if v.kind=="退路" else "")+v.why)
		g.line("%s  ·  第 %d 时  ·  %s"%[v.kind,v.t,v.source],MINT)
		if v.get("practiceLog") and v.practiceLog.version==v.id:observed(v.practiceLog)
		if v.kind=="行路" and v.has("race"):
			if guide.has("race") and g.world==guide.race.methods[trial.run].world:
				g.button(g.body,"‹  回到粮车过河",func():trial.seek(trial.run,trial.elapsed),0,2)
			var old_run=v.race.before
			var new_run=v.race.after
			g.line("同路试运   ·   %d 趟"%new_run.total,GOLD,18)
			g.line("送到 %d → %d 份    落水 %d → %d 份"%[old_run.delivered,new_run.delivered,old_run.lost,new_run.lost])
			g.line("共用 %d → %d 小时    未到 %d → %d 趟"%[old_run.hours,new_run.hours,old_run.missed,new_run.missed])
			trial.inset(g.body,v.race.get("example"))
			g.note("在副本里分别试过原桥、便桥和洪水复发。现实中的河况与时机仍会不同。")
			g.line("已采用" if v.adopted else "保留原有办法")
		elif v.kind=="配粮":
			var f=v.evidence
			g.line("第 %d 时 · 仓前的 %d 人"%[v.trigger,f.n],GOLD,18)
			if v.get("revises"):
				small(g.body,"回看被否决的第 %d 版  ›"%v.revises,func():show("学法",actor,section,v.revises),0,0)
			g.line("在场 %d 人缺粮，仓里还有 %d 份。"%[f.danger,f.stock])
			step_button(v.trigger,v.p,"去看这座粮仓")
			if v.get("trial"):
				var old=v.trial.before
				var fresh=v.trial.after
				g.line("只让这批人重排   ·   不计后来者",GOLD,16)
				g.line("死亡 %d → %d 人    空腹 %d → %d 人时"%[old.died,fresh.died,old.empty,fresh.empty])
				g.line("等待 %d → %d 人时    捎粮 %d → %d 次"%[old.wait,fresh.wait,old.shared,fresh.shared])
				if v.get("check"):
					g.line("次日的 %d 人也重新试排"%v.check.n,GOLD,16)
					Granary.compare(g,v.check)
			if v.adopted:
				var m=v.results
				g.line("真正施行后   ·   %d 小时有队伍"%m.hours,MINT,17)
				g.line("发给 %d 人次，其中 %d 人次由邻居捎来。"%[m.served,m.shared])
				g.line("观察到空腹 %d 人时，最长等了 %d 小时。"%[m.empty,m.longest],DIM,15)
				for depot in d.get("counters",[]):
					if depot.p==v.p:
						for post in depot.posts:
							if post.v==v.id:g.line("%d 时   %s 帮 %s 捎了粮，已等 %d 小时。"%[post.t,post.who,post.name,post.wait],LIGHT,15)
			else:g.note(v.trial.reason)
			if v.get("rankCheck"):
				var check=v.rankCheck
				g.line("试排时，最危险的那个人只得了 %s 分，在 %d 人中排第 %d。"%[String.num(check.score,2),check.n,check.position],CORAL,15)
		elif v.kind=="田作" and v.has("plots"):FieldNotes.compare(self,v)
		elif v.kind=="渔计":Fishing.compare(self,v)
		elif v.kind=="辨路":Wayfinder.compare(self,v)
		elif v.kind=="炉法":
			g.line("工匠会在下一次亲自试炉时检验它。" if v.adopted else "没有改变已失败的做法，沿用原办法。",MINT if v.adopted else CORAL,16)
		elif v.kind=="退路":
			g.line("已经改用新办法" if v.adopted else "没改变亲历过的选择，保留原办法",MINT if v.adopted else CORAL,16)
			g.line("按旧经历回看，%d 种亲历过的处境会改选第一步。没有重写过去的行动。"%v.changes.observed,LIGHT,15)
		elif v.kind=="营建":
			if v.get("votes"):g.line("赞成 %d 人    反对 %d 人"%[v.votes.yes.size(),v.votes.no.size()],MINT)
			g.line("开始试行" if v.adopted else "保留原办法",MINT if v.adopted else CORAL)
			g.line("重看最近的选址记录，%d 次改变了首选。每项工程仍要单独表决。"%v.changes.observed,LIGHT,15)
			small(g.body,"查看营造选址  ›",func():show("营造",0,"选址"),0,0)
		elif v.has("adopted"):g.line("议事后开始施行" if v.adopted else "未施行，保留提案")
		if v.get("loss"):g.line("本人过去的经历，误判与核实代价合计   %d → %d"%v.loss)
		if v.get("changes"):
			var diff=v.changes
			g.line("对照了 %d 种情形，%d 种处理有变。"%[diff.all,diff.changed],MINT,16)
			for example in diff.examples.slice(0,2):
				g.line(("第 %d 时  ·  "%example.t if example.get("t")!=null else "推演  ·  ")+example.get("case",""),GOLD,16)
				g.line("原来  "+example.before,DIM,15)
				g.line("现在  "+example.after,LIGHT,16)
		if v.get("comparison"):contrast(v.comparison)
		if v.get("teacher"):g.line("师从 "+actor_name(v.teacher))
		g.line("改写后",GOLD)
		g.entry(v.code,164,func(_s):pass).editable=false
		if d.get("previous"):
			g.line("改写前   ·   "+d.previous.name,MINT)
			g.entry(d.previous.code,130,func(_s):pass).editable=false
			if v.parent:small(g.body,"追溯上一版",func():show("学法",actor,section,v.parent),0,0)
		if v.t<=d.t and (not guide.has("race") or g.world!=guide.race.methods[trial.run].world):
			small(g.body,"回到第 %d 时"%v.t,func():moment(v.t),0,0)
		return
	if section in ["个人","AI"] and not g.past:
		if actor and d.get("name") and not d.get("hidden"):
			small(g.body,"查看"+str(d.name).left(5)+"的进化记录  ›",func():g.lifeline.open(g,actor),0,2)
		else:
			small(g.body,"进化记录   ·   谁在改进自己的策略  ›",func():g.lifeline.open(g),0,2)
	if section=="个人":
		if actor and d.get("name"):
			Rescue.link(self)
			g.line(d.name+"的判断",GOLD,20)
			if d.get("journey"):
				g.line("沿途判断改变了 %d 次选路"%d.journey.walks,MINT)
				if d.journey.v:small(g.body,"查看行路试运对照  ›",func():show("学法",actor,"个人",d.journey.v),0,0)
			if d.hidden:
				g.note("可以看到他在行动，但具体依据仍是私人经历。")
				small(g.body,"走近这位居民",func():visit_person(actor),0,0)
			else:
				preload("res://sky.gd").personal(self,d)
				SeedTrips.personal(self,d)
				Fishing.personal(self,d)
				Wayfinder.personal(self,d)
				Forge.personal(self,d)
				Rescue.personal(self,d)
				FieldNotes.person(self,d)
				g.note("正在用「%s」"%d.last)
				if d.get("study"):
					var s=d.study
					g.line("当面核实 %d 次    消息失实 %d 次    已用新办法 %d 次"%[s.checks,s.get("misses",0),s.get("uses",0)])
					for m in s.samples.slice(-3):
						g.line("%d 时   传来时有 %d 份粮，到场时有 %d 份。"%[m.t,m.heard,m.seen],MINT if m.ok else CORAL)
						if not m.ok:step_button(m.t,m.p)
					for x in s.get("exams",[]).slice(-2):
						var witnesses=[]
						for obs in x.observations:witnesses.append("%s 见到 %d 份"%[actor_name(obs.by),obs.stock])
						g.line("%d 时  ·  %s核实    %s"%[x.end,x.kind,"可采信" if x.ok else "证据不足"],MINT if x.ok else CORAL,16)
						g.line(" / ".join(witnesses),DIM,15)
				for note in d.get("soil",[]):
					g.line("第 %d 时  ·  田间经验来自%s，共积累 %d 次。"%[note.t,actor_name(note.by) if note.by!=actor else "亲自收获",note.n],DIM,15)
				contrast(d)
				for v in d.versions:
					if v.kind in ["学法","行路","田作","退路","渔计","辨路","炉法"]:version_link(v)
				small(g.body,"人物与行动记录",func():visit_person(actor),0,0)
		else:
			FieldNotes.workers(self,d)
			g.line("谁改变了想法？",GOLD,19)
			g.line("传闻中的粮仓可能早已空了。有人会先去核实，有人愿意多问一个来源，别人也能学走这套办法。")
		if d.subjects.is_empty():g.note("还没有人反复扑空。世界继续时，本地居民会根据亲眼所见修正判断。")
		var seen={}
		for s in d.subjects:
			if seen.has(s.id):continue
			seen[s.id]=true
			var progress="已实践 %d 次"%s.uses if s.has("uses") else "查看公开行动"
			g.button(g.body,"%s   ·   第 %d 时    %s   ›"%[s.name,s.t,progress],func():show("学法",s.id,"个人"))
		if not g.past:g.button(g.body,"发明与工艺传承",func():g.open_panel("工艺传承"))
	elif section=="AI":
		if not g.past:
			var a=g.status.automation
			g.note(("自动 AI 开启" if a.enabled else "本地推演")+"   ·   "+str(a.reason))
			if g.status.model:
				g.button(g.body,"暂停自动 AI" if a.enabled else "开启自动 AI  ·  可能计费",g.toggle_auto)
				g.ai_hint()
		if d.get("circles"):
			g.line("本局由居民相遇后主动发起共研。新办法先交回与会者，谁愿意试由他们自己决定。")
			g.button(g.body,"看提案与试用   ›",func():show("学法",0,"群体"))
			return
		if d.has("journal"):
			var report=d.journal
			g.line("最近可见的专项复盘",GOLD,18)
			g.line("%d 份回复    %d 份采纳    %d 份已用"%[report.n,report.adopted,report.observed],MINT,17)
			if report.n:
				g.line("%d 份有后续结果    ·    估算 ¥%.6f"%[report.reported,report.cost],LIGHT,15)
				if report.unknown:g.line("有 %d 份采纳记录缺少使用记录。"%report.unknown,DIM,14)
				g.note("一次复盘只计一次。采纳后还要等居民遇上相应情况。能看到结果，还需结合对照判断得失。")
		if competitive():g.line("队伍和议会的结果公开。查看个人学习和试制，需要先洞察本人。",DIM,15)
		else:g.line("这里只统计专项复盘。个人生存策略在人物的演化记录中另列。",DIM,15)
		if d.intelligence.is_empty():g.line("当前没有可公开的模型回复。",MINT)
		for x in d.intelligence:
			g.line("%d 时   %s   ·   %s"%[x.t,x.role,"采用" if x.adopted else "未采用"],MINT if x.adopted else CORAL,18)
			g.line("来自第 %d 时的经历    %s    ¥%.6f"%[x.trigger,x.model,x.get("cost",0)],DIM,14)
			if x.get("format"):g.line("格式处理  ·  "+x.format,DIM,14)
			g.note(str(x.reply.get("name","未命名"))+"    "+str(x.get("reason",x.reply.get("why",""))))
			if x.get("practice"):observed(x.practice)
			if x.has("codeVersion"):small(g.body,"对比改写前后  ›",func():show("学法",int(x.id) if x.get("id") else 0,"AI",x.codeVersion),0,0)
			elif x.reply.get("code"):g.entry(x.reply.code,108,func(_s):pass).editable=false
	else:
		var teams=section=="队伍"
		g.line("失利后，队伍可以改派斥候、结伴或重新分配补给。" if teams else "聚落会商议保留种粮、互相接济、改选掌仓者，或者带着物资另立新村。")
		var hits=0
		if not teams and d.get("counters"):
			g.line("仓门前的办法",GOLD,18)
			for depot in d.counters.slice(0,3):
				g.line("库存 %d 份    排队 %d 人    已捎粮 %d 次"%[depot.stock,depot.n,depot.stat.shared],LIGHT,16)
				var bar=g.row(g.body)
				small(bar,"去粮仓",func():visit(depot.p),116,0)
				small(bar,"查看改法 #%d"%depot.v,func():show("学法",actor,"文明",depot.v),0,0)
		for v in d.versions:
			if (v.kind in ["商队","军队"] if teams else v.kind in ["制度","配粮","营建","属地议程"]) and hits<9:
				version_link(v)
				hits+=1
		if hits==0:g.note("目前还没有修订。")
		if teams:
			CampaignNotes.show_notes(self,d)
			g.line("任务回报",GOLD,18)
			for e in d.teams:
				g.line("#%d   %s  ·  %s    %s"%[e.id,clan(e.from),e.kind,"完成" if e.ok else "未完成"],MINT if e.ok else CORAL)
				g.line("%s    %s\n%s"%[actor_name(e.lead),e.received.how,e.report])
				var loss="伤亡不明" if e.get("unconfirmed") else "折损 %d 人"%e.loss
				g.line("接令 %d 人    谢绝 %d 人    %s"%[e.get("members",e.get("before",{})).size(),e.get("refused",[]).size(),loss],LIGHT,15)
				if e.get("orders"):g.line("部署   "+"、".join(e.orders),GOLD,15)
				if e.get("stayed"):g.line(actor_name(e.stayed)+"留在粮仓，负责批准出粮。",MINT,15)
				if e.get("supply"):Keys.receipt(self,e)
				elif e.get("failedOffice"):g.line(actor_name(e.failedOffice)+"随队离开，粮仓无人签批。",CORAL,15)
				if e.get("waits") and e.get("reunions"):
					var pause=e.reunions.back()
					g.line("途中等候 %d 人时，最后一次是%s在%s等%s。"%[e.waits,actor_name(pause.who),address(int(pause.p)),actor_name(pause.get("for"))],LIGHT,15)
				var rr=g.row(g.body)
				small(rr,"出发时",func():moment(e.at),106,0)
				small(rr,"结果",func():moment(e.t),106,0)
				if e.get("revision"):small(rr,"改写",func():show("学法",0,"队伍",e.revision),106,2)
		else:g.button(g.body,"查阅议事与出仓凭据",func():show("营造",0,"议事"))
	if not guide.is_empty() and not g.past:g.button(g.body,"观察版  ·  跳到已发生的案例",func():show("示例"))

func contrast(d):
	if not d.get("before") or not d.get("after"):return
	if d.get("newGroups"):
		var x=d.oldGroups
		var y=d.newGroups
		g.line("陌生传闻  ·  16 组，每组 96 条",GOLD,17)
		g.line("组均误判   %.2f → %.2f"%[x.errors,y.errors],MINT if y.errors<x.errors else CORAL if y.errors>x.errors else LIGHT,19)
		g.line("误战   %.2f → %.2f     漏防   %.2f → %.2f"%[x.wrongWar,y.wrongWar,x.missed,y.missed],LIGHT,16)
		g.line("核实耗时   %.2f → %.2f"%[x.cost,y.cost],LIGHT,16)
		g.line("连续答对八次的组数   %d → %d"%[x.stable,y.stable],DIM,15)
		if x.corrections!=null and y.corrections!=null:g.line("达成前平均纠错   %.2f → %.2f 次"%[x.corrections,y.corrections],DIM,15)
		g.line("每组都清空地点和证人，使用同一批新传闻。结果仅用于对照，未反馈给当事人。",DIM,14)
		return
	g.line("陌生传闻对照  ·  %d 条"%d.after.rounds,GOLD,17)
	for r in [["旧",d.before],["新",d.after]]:
		var x=r[1]
		g.line("%s   误战 %d   漏防 %d   核实耗时 %d"%[r[0],x.wrongWar,x.missed,x.cost],LIGHT)
		g.line("连续答对八次前收到 %d 次纠错"%x.corrections if x.corrections!=null else "未连续答对八次",DIM,14)
	g.line("用相同的新传闻重测，不带旧地点和记忆。这是独立测验，实际战事另见任务回报。",DIM,14)

func version_link(v):
	var b=g.button(g.body,"#%d  %s   %s    ›"%[v.id,clan(v.tribe) if not v.kind in ["学法","行路","田作","退路","渔计","辨路","炉法"] else v.source,v.name],func():show("学法",actor,section,v.id))
	b.clip_text=true
	b.tooltip_text=v.why

var shelf="全部"
const SHELVES=["全部","学艺","河山","生计","争雄","神明"]

func shelf_of(item):
	match item.get("page",""):
		"试运","学法","炉火","岔路","再试","同行","凿冰","远足","回身","回声","余波","重写","试错","再想","种粮","折返","月行","山脚","学堂","渔火":return "学艺"
		"河山","地块","营造","选址实录","旧照","旧瓦":return "河山"
		"仓前","散村","押料","修路","批粮","行价","转口","收竿","行商","扑空之后","互助记":return "生计"
		"前哨":return "争雄"
		"改议":return "争雄"
		"新乡":return "争雄"
		"神殿":return "神明"
	if item.title.begins_with("诸神"):return "神明"
	if item.title.begins_with("石斧"):return "学艺"
	return "争雄"

func exhibit():
	var chapters=guide.get("chapters",[])
	g.line("亲历河谷   ·   %d 篇"%chapters.size(),GOLD,22)
	g.note("这里保存了他们走过的路。可以回看、干预、另开分支。副本关闭即还原，回看 AI 改写不收费。")
	live_case.index(self)
	g.button(g.body,"从头开始  ·  选择三种玩法",func():show("开局"),0,2)
	var bar=g.row(g.body,3)
	for key in SHELVES:
		small(bar,key,func():shelf=key;show("示例"),54,2 if key==shelf else 0)
	var hints={"全部":"先跟阿白看三条岔路，再看看整个部落怎么改主意。","学艺":"同一个人，两次尝试。哪一次失败改变了他的选择？","河山":"路、渡船、田地和房子怎样改变一座聚落？","生计":"仓前的人越来越多。排下去，还是另想办法？","争雄":"有人保住城池，有人丢了粮道。谁能赢得这一代？","神明":"听到了神谕，居民会怎么做？"}
	g.line(hints[shelf],MINT,16)
	var list=chapters
	if shelf in ["全部","学艺","生计"]:
		var pages=["岔路","修路","再试","试运"] if shelf=="全部" else ["岔路","再试"] if shelf=="学艺" else ["修路","批粮"]
		var lead=[]
		for item_page in pages:lead.append_array(chapters.filter(func(i):return i.get("page")==item_page))
		if shelf=="学艺":lead+=chapters.filter(func(i):return i.get("page")=="同行")+chapters.filter(func(i):return i.get("page")=="凿冰")+chapters.filter(func(i):return i.get("page")=="远足")+chapters.filter(func(i):return i.get("page") in ["回身","回声"])
		list=lead+chapters.filter(func(i):return i not in lead)
	for item in list:
		if shelf!="全部" and shelf!=shelf_of(item):continue
		g.button(g.body,item.title+"   ›",func():gallery.open(item),0,2 if item.get("page")==("岔路" if guide.has("forkmeal") else "试运") else 0)
		g.line(item.summary,DIM,15)
	g.line("点左上角世界名，再选「亲历河谷」回到这里。",MINT)

func arrive():
	if not jump is Dictionary:return
	var q=jump
	jump=""
	if q.get("page")=="扑空之后":g.zoom=Rescue.focus(self,int(q.t))
	elif q.get("zoom"):g.zoom=float(q.zoom)
	if q.get("p"):visit(q.p)
	if q.get("page")=="试运":trial.enter(q);return
	if q.get("t")!=null and int(q.t)!=int(g.live.t):
		gallery.seek(q)
	else:show(q.get("page","竞逐"),q.get("actor",0),q.get("tab",""),q.get("version",0))

func draw():
	if not active():return
	if g.page=="同场":parallel.mark(self);return
	if g.page=="行商":Caravans.mark(self);return
	if g.page=="收竿":Tides.mark(self);return
	if g.page=="前哨":Vanguard.mark(self);return
	if g.page=="山脚":Paths.mark(self);return
	if g.page=="月行":Moon.mark(self);return
	if g.page=="折返":Forks.mark(self);return
	if g.page=="种粮":Seeds.mark(self);return
	if g.page=="转口":Customs.mark(self);return
	if g.page=="改议":Reform.mark(self);return
	if g.page=="再想":Reconsider.mark(self);return
	if g.page=="试错":Workshop.mark(self);return
	if g.page=="行价":Entrepot.mark(self);return
	if g.page=="重写":Reforge.mark(self);return
	if g.page=="新乡":Districts.mark(self);return
	if g.page=="余波":Aftermath.mark(self);return
	if g.page=="回声":Retrace.mark(self);return
	if g.page=="回身":Stepback.mark(self);return
	if g.page=="远足":Journeyman.mark(self);return
	if g.page=="凿冰":Icecraft.mark(self);return
	if g.page=="同行":Company.mark(self);return
	if g.page=="批粮":Counters.mark(self);return
	if g.page=="再试":Returning.mark(self);return
	if g.page=="修路":Crossingvote.mark(self);return
	if g.page=="岔路":Forkmeal.mark(self);return
	if g.page=="押料":Stewards.mark(self);return
	if g.page=="渔火":Fishing.mark(self);return
	if g.page=="互助记":Wayside.draw(self);return
	if g.page=="旧瓦":Homes.mark(self);return
	if g.page=="仓钥":Keys.draw(self);return
	if g.page=="学堂":Apprentices.draw(self);return
	if g.page=="河山":Watershed.draw(self);return
	if g.page=="炉火":Forge.draw(self);return
	if g.page=="散村":Recovery.draw(self);return
	if g.page=="扑空之后":Rescue.draw(self);return
	if g.page=="选址实录":SiteNotes.draw(self);return
	if g.page=="试运":trial.draw();return
	if g.page=="营造" and section=="商路":Markets.draw(self,cache)
	if g.page=="营造" and section=="民居":Homes.draw(self)
	if g.page=="地块":atlas_view.draw(g)
	var s=g.state.river
	var side=g.zoom*16
	for route in s.get("channels",[]):
		var course=PackedVector2Array()
		for pos in route:course.append(g.screen(int(pos)))
		if course.size()>1 and g.zoom>=0.45:
			var w=clampf(side*0.17,1.4,6.0)
			g.draw_polyline(course,Color("715536"),w+2)
			g.draw_polyline(course,Color("54e6de"),w)
			g.draw_rect(Rect2(course[0]-Vector2(w,w),Vector2(2*w,2*w)),Color("ffe5a3"))
	for item in s.anchors:
		var p=g.screen(int(item[0]))
		g.draw_rect(Rect2(p-Vector2(15,14),Vector2(30,6)),Color("142735"))
		g.draw_rect(Rect2(p-Vector2(14,13),Vector2(28*float(item[2])/item[3],4)),GOLD)
		if g.zoom>=2.15:
			g.draw_string_outline(g.ui_font,p-Vector2(24,18),item[1],HORIZONTAL_ALIGNMENT_CENTER,48,14,3,Color("142735"))
			g.draw_string(g.ui_font,p-Vector2(24,18),item[1],HORIZONTAL_ALIGNMENT_CENTER,48,14,GOLD)
	for item in s.posts:
		var p=g.screen(int(item[0]))
		g.draw_rect(Rect2(p-Vector2(4,26),Vector2(2,24)),Color("523923"))
		g.draw_rect(Rect2(p-Vector2(2,26),Vector2(16,10)),g.clan_color(item[1]))
	if s.apostle and g.origin.has(int(s.apostle)):
		var p=g.map_view.actor_point(g,int(s.apostle),g.origin[int(s.apostle)])
		g.draw_arc(p-Vector2(0,maxf(10,side*.42)),maxf(4,side*.16),0,TAU,12,GOLD,2)
	if g.page=="预演" and not wish.is_empty():
		var center=g.screen(int(wish.p))
		var radius=(wish.radius+.5)*side
		g.draw_circle(center,radius,Color("ffca5624"))
		g.draw_arc(center,radius,0,TAU,90,GOLD,2)
		for p in wish.targets:g.draw_rect(Rect2(g.screen(int(p))-Vector2.ONE*side*.5,Vector2.ONE*side),CORAL,false,2)
