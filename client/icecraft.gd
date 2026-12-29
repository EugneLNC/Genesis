extends RefCounted

# The three switches seek recorded frames at the same hour. No controls here
# prescribe a resident's next action or execute the displayed program.
const GOLD=Color("ffdc88")
const MINT=Color("89edc2")
const SKY=Color("a4dfff")
const FIRE=Color("ffad8b")
const DIM=Color("b6cad5")
const INK=Color("132a3d")
const FIRST=["摸到冰面","第一斧","石斧打滑","水露了出来","一尾鱼","北边的水湾","同一把石斧","谁先吃上鱼","一小时之差","路分开了","冬日最后一刻"]
const NEXT=["看第一斧","再敲一下","看她怎么改","看她试捕","去第二处水湾","看她怎么敲","一小时后","再过一小时","跳到冬末","最后一刻","接着看阿白"]
const LAST=["余下三斧","一下没凿动","只剩最后一击","木斧用尽","没等到开春","再晚一小时"]
const ENDING=["看他怎么敲","看他改法","最后一击","跳到冬末","最后一刻","再看阿夏"]

static func locate(ui):
	var rows=ui.guide.get("icecraft",{}).get("rows",[])
	for j in rows.size():
		var s=rows[j]
		for k in s.runs.size():
			if int(s.runs[k].world)!=int(ui.g.world):continue
			var i=s.at.find_custom(func(t):return int(t)==int(ui.g.state.t))
			if i>=0:return Vector3i(j,k,i)
	return Vector3i(-1,-1,-1)

static func go(ui,j,k,i):
	var r=ui.guide.icecraft.rows[j].runs[k]
	var f=r.frames[i]
	ui.gallery.open({"page":"凿冰","world":r.world,"t":int(f.t),"p":int(f.p),"zoom":4.5})

static func next(ui,z):
	if z.z+1<ui.guide.icecraft.rows[z.x].at.size():go(ui,z.x,z.y,z.z+1)
	else:go(ui,1-z.x,0,0)

static func story(ui):
	var g=ui.g
	var z=locate(ui)
	if z.x<0:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
		return
	var s=ui.guide.icecraft.rows[z.x]
	var r=s.runs[z.y]
	var q=r.frames[z.z]
	var t=int(q.t)
	g.busy_label.text="阿白的最后三击" if z.x else "阿夏的第二处水湾"
	var chapter=2 if z.x else int(t>=576)
	var tabs=g.row(g.body,4)
	for n in 3:
		ui.small(tabs,["阿夏的石斧","第二处水湾","阿白的木斧"][n],func():go(ui,int(n==2),0,5 if n==1 else 0),110,2 if n==chapter else 0)
	var title=LAST[z.z] if z.x else FIRST[z.z]
	if r.mode=="held":title="沿陆地探路" if z.x else "走另一条路"
	elif r.mode=="straight" and t==577:title="冰还没开"
	g.line("第 %d 时　·　%s"%[t,title],GOLD,19)
	g.note(text(z.x,r.mode,t))
	var controls=g.row(g.body,4)
	ui.small(controls,"‹ 上一幕",func():go(ui,z.x,z.y,z.z-1),84,0).disabled=z.z==0
	var forward=ENDING[z.z] if z.x else NEXT[z.z]
	if r.mode=="held" and z.z+1<s.at.size():forward="到第 %d 时"%s.at[z.z+1]
	if r.mode=="straight" and t==543:forward="仍然平击"
	ui.small(controls,forward+"  ›",func():next(ui,z),146,2)
	ui.small(controls,"再看现场",func():go(ui,z.x,z.y,z.z),98,0)
	var tool="斧已用尽" if not q.wear else "斧耐久 %d"%q.wear
	var count="生命 %d　饱食 %.1f　%s"%[q.hp,q.food,tool] if not q.dead else "第 %d 时死于饥饿"%q.ended
	g.line("%s　%s"%[s.name,count],FIRE if q.dead or q.get("hit",0)>0 or q.food<5 else MINT,16)
	g.line("同一时刻　·　换一条路看",DIM,15)
	var paths=g.row(g.body,4)
	for k in s.runs.size():
		ui.small(paths,s.runs[k].label,func():go(ui,z.x,k,z.z),110 if s.runs.size()==3 else 167,2 if k==z.y else 0)
	parallels(g,s,z)
	var extra=g.row(g.body,4)
	ui.small(extra,"看改法",func():lesson(ui,s),94,0).disabled=t<int(s.change.t)
	ui.small(extra,"32 个冬天",func():results(ui),116,0)
	ui.small(extra,"返回图集",ui.gallery.back,118,0)
	g.queue_redraw()

# Compare just this tick. A journey towards a depot is not a meal.
static func outcome(q):
	if q.dead:return "第 %d 时饿死"%q.ended
	if q.get("meal"):return "木叉得鱼一尾"
	if q.has("style"):
		var tool="平击" if q.style==0 else "刻槽"
		if q.get("hit"):return tool+"，伤了手"
		if not q.wear:return tool+"，木斧坏了"
		if q.open:return tool+"，见到水"
		return tool+("，只见裂纹" if q.crack else "，没凿动")
	return {"取粮":"正去取粮","觅食":"寻找食物","探索":"探路","就寝":"睡着了"}.get(q.act,q.act)

static func parallels(g,s,z):
	var box=g.col(g.body,3)
	for k in s.runs.size():
		if k==z.y:continue
		var row=g.row(box,4)
		var run=s.runs[k]
		var f=run.frames[z.z]
		var color={"taught":MINT,"straight":GOLD,"held":SKY}[run.mode]
		var alert=FIRE if f.dead or f.get("hit",0)>0 or f.food==0 else DIM
		g.label(row,run.label,15,color).custom_minimum_size.x=75
		g.label(row,s.name,15,DIM).custom_minimum_size.x=40
		g.label(row,outcome(f),15,alert).custom_minimum_size.x=128
		g.label(row,"生命 %d"%f.hp if f.t>=663 else "饱食 %.1f"%f.food,15,alert)

static func text(j,mode,t):
	if j==1:
		if mode=="held":
			if t==671:return "阿白还活着，生命只剩 4，肚子仍空着。记录到这里为止。我们不知道他能不能撑过下一小时。"
			if t>=670:return "这条路上，阿白晚两小时才饿得见底。他还在找吃的。再往后看一小时。"
			if t==646:return "他把木斧带在身上，没动过它。此刻饱食还剩 1.4，试着凿冰的他已经空腹了。"
			return "不能凿冰时，阿白继续在陆地上找食物。这把木斧还剩三次耐久。"
		match t:
			643:return "另一个冬天。阿白记得这儿出过鱼。手上的木斧只能再用三次，他已经饿了。"
			644:return "第一下平击，冰面纹丝不动。阿白也自己想到了这一招，有刃就刻槽。"
			645:return "斧刃划出一道裂缝，底下还看不到水。木斧只够再敲一次。"
			646:return "木斧坏了，冰还没开。阿白没能下叉。休渔的他呢？"
			670:return "木斧坏了以后，阿白一直没找到吃的。第 670 时，他饿死了。"
			671:return "休渔的阿白也没找到饭。晚两小时才饿到见底，让他勉强活到冬末。点「全冬休渔」看最后一刻。"
	if mode=="held":
		if t<=545:return "如果这一整个冬天不能凿冰，阿夏会往哪里走？这回，她在陆地上找吃的。"
		if t<=579:return "第 556 时，她在野地吃到了豆子。北面的冰还封着，阿夏已经踏上另一条路。"
		return "第 556、603、636 时，她都在野地吃过豆子。整个冬天没凿一块冰，她也活了下来。"
	var flat=mode=="straight"
	match t:
		541:return "第 333 时，阿夏在这里捕过鱼。现在看不见水下。她摸了摸冰，拿起自己做的短柄石斧。"
		542:return "她抡起石斧，平平地砸下去。冰面裂了，还没露出水。"
		543:return "第二斧打滑，伤手 6 点，裂缝没变。这里让她继续用原来的平击。" if flat else "第二斧打滑，伤手 6 点，裂缝没变。阿夏换了主意。下一次，有刃就先刻槽。"
		544:return "仍然平击，第三下也砸开了！单看这个冰口，分不出哪种办法更好。" if flat else "她用斧刃刻出一道槽，水露了出来。如果还用平击呢？点「只会平击」，看同一刻。"
		545:return "木叉带上来一尾鱼。两种办法都在这一刻吃上饭。下一处水湾，还会这么巧吗？"
		576:return "31 小时后，她在北边又找到一处熟悉的水湾。还是那把石斧。她会怎么敲第一下？"
		577:return "这一斧也有裂纹，水还没露出来。点「自己改法」，看另一边的冰。" if flat else "她没再平击。换了地方，有刃就刻槽的办法照样用上了。这回只一下就见到水。"
		578:return "第二下，水才露出来。此时改过手法的阿夏已经吃上鱼了。" if flat else "木叉得鱼一尾。此刻，只会平击的阿夏刚凿开冰面。"
		579:return "她也吃到一尾鱼了。木叉一样，石斧却多磨损了一次。" if flat else "她睡着了。另一边刚吃上饭。换个手法，省了一次挥斧，早吃了一小时。"
		663:return "后来两条路越走越远。只会平击的阿夏在寻找口粮时饿死了。" if flat else "后来她也挨过饿，直到第 654 和 656 时才接连吃到豆子。只会平击的她在这一刻饿死了。"
	return "改过手法的阿夏活到了冬末。完全不凿冰的她也活着。一小时的领先，解释不了整个冬天。"

static func lesson(ui,s):
	var g=ui.g
	var a=s.change
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到这一刻",func():ui.show("凿冰"),0,0)
	g.line("自己改法　·　第 %d 时　%s的%s"%[a.t,s.name,a.tool],GOLD,19)
	g.note("第二下平击伤了手，还没削掉冰。这一小时受伤 6 点，恢复 1 点，生命从 100 变为 95。" if s.id==18 else "平击一下没凿动，斧头却少了一次耐久。阿白还没受伤，就开始换打法了。")
	g.line("原来　拿到什么都平击",DIM,16)
	g.line(a.old,GOLD,17)
	g.line("后来　有刃就刻槽，没刃仍平击",MINT,16)
	g.line(a.code,MINT,17)
	g.line("edge 代表刃口。0 是平击，1 是刻槽。",DIM,15)
	g.note("他用亲手削下的冰、伤势和木料代价比较平击、刻槽与垫木撬。新办法只是值得一试，能不能打开还得自己动手。" if s.id==20 else "她用亲手削下的冰、伤势和木料代价比较平击、刻槽与垫木撬。改动只看刃口，没写这处水湾的位置。")
	g.line("本地学习　·　三种动作由游戏提供，选择条件随经历改写。",DIM,15)

static func results(ui):
	var g=ui.g
	var a=ui.guide.icecraft.summary
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到这一刻",func():ui.show("凿冰"),0,0)
	g.line("冬捕一定更好吗？",GOLD,20)
	g.note("同样的 %d 个薄收世界，都从第 503 时分开。允许自己试冰后，%d 个世界比休渔时少饿死人，%d 个反而更多。"%[a.worlds,a.fewer,a.more])
	g.line("入冬到冬末　·　共饿死多少人",DIM,15)
	g.line("全冬休渔　 %d 人"%a.held,SKY,16)
	g.line("只会平击　 %d 人"%a.straight,GOLD,16)
	g.line("自己改法　 %d 人"%a.local,MINT,16)
	g.note("大部分差别来自能在冰上试一试。允许自己改手法，只比固定平击少死 1 人。再允许旁观学艺，共 %d 人饿死。"%a.taught)
	g.line("开发对照　·　同一分支里所有人遵守同一规则。两个故事各取一例，不能据此预言其他世界。",DIM,15)
	ui.small(g.body,"看另一个冬天　›　阿白的木斧",func():go(ui,1,0,0),0,0)

# Replay glyphs are confined to an observed square. A fish is drawn only
# for a confirmed meal. Lines in the ice use the physically recorded cut.
static func patch(g,o,u,x,y,w,h,c):
	var start=(o+Vector2(x,y)*u).round()
	var end=(o+Vector2(x+w,y+h)*u).round()
	g.draw_rect(Rect2(start,end-start),c)

static func ice(g,o,q):
	var u=g.zoom
	patch(g,o,u,-8,-8,16,16,Color("caeff6"))
	patch(g,o,u,-8,-8,16,1,Color("f6ffff"))
	patch(g,o,u,-8,7,16,1,Color("6daec9"))
	for chip in [[-6,-6,4],[0,-4,2],[-4,5,4],[4,4,3],[4,-7,3]]:
		patch(g,o,u,chip[0],chip[1],chip[2],1,Color("f3ffff"))
	if q.open:
		for y in 7:
			var w=[3,5,6,6,6,5,3][y]
			patch(g,o,u,-w,y-3,2*w,1,[Color("8cc0da"),Color("185477"),Color("206386"),Color("247e9b"),Color("2a98ae"),Color("58c3cc"),Color("f3ffff")][y])
		patch(g,o,u,-4,1,2,1,SKY)
		patch(g,o,u,1,-2,2,1,Color("367f97"))
		if q.get("meal"):
			patch(g,o,u,-2,-2,5,3,GOLD)
			patch(g,o,u,-1,-3,3,1,Color("ed8d54"))
			patch(g,o,u,-1,1,3,1,Color("ed8d54"))
			patch(g,o,u,-3,-1,1,1,GOLD)
			patch(g,o,u,-4,-2,1,3,GOLD)
			patch(g,o,u,1,-1,1,1,INK)
	elif q.crack:
		var blue=Color("317690")
		for p in [[-2,-3,3],[-1,-2,3],[0,-1,3],[-1,0,2],[-2,1,2],[-3,2,2],[1,0,2],[2,1,3]]:
			patch(g,o,u,p[0],p[1],p[2],1,blue)
		if q.crack>=3:
			patch(g,o,u,-6,3,4,1,blue)
			patch(g,o,u,4,2,2,1,blue)
	if q.get("style")==1:
		patch(g,o,u,5,-3,1,5,Color("438cb0"))
		patch(g,o,u,6,-4,1,5,Color("faffff"))
	if q.get("hit",0)>0:
		patch(g,o,u,5,-6,1,3,FIRE)
		patch(g,o,u,4,-5,3,1,FIRE)

static func callout(ui,p,label,c,delta,ring):
	var g=ui.g
	var vp=g.get_viewport_rect()
	var edge=g.card.position.x if g.card.visible else vp.end.x
	if p.x<0 or p.x>edge or p.y<0 or p.y>vp.end.y:return
	var at=p+delta
	var half=g.ui_font.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x*.5+14
	at.x=clampf(at.x,half,edge-half-8)
	at.y=clampf(at.y,115,vp.end.y-142)
	var r=g.zoom*6.5
	if ring:
		g.draw_arc(p,r,0,TAU,32,INK,6)
		g.draw_arc(p,r,0,TAU,32,c,3)
	else:
		r=g.zoom*9
	var start=p+(at-p).normalized()*r
	if p.distance_to(at)>r+12:
		g.draw_line(start,at,INK,5)
		g.draw_line(start,at,c,2)
	ui.trial.pin(at,label,c)

static func mark(ui):
	var z=locate(ui)
	if z.x<0:return
	var g=ui.g
	var s=ui.guide.icecraft.rows[z.x]
	var r=s.runs[z.y]
	var q=r.frames[z.z]
	var here=g.screen(int(q.p))
	var tint=[MINT,GOLD,SKY][z.y] if not z.x else [MINT,SKY][z.y]
	if q.food==0:tint=FIRE
	var label=q.act
	if q.dead:
		label="最后的位置"
		tint=FIRE
	elif q.get("hit"):
		label="伤手  −%d"%q.hit
		tint=FIRE
	elif q.get("meal"):
		label="木叉得鱼"
	elif q.has("style"):
		label="平击" if q.style==0 else "刻槽"
		if not q.wear:label="木斧坏了"
	if q.has("bay"):
		var bay=g.screen(int(q.bay))
		ice(g,bay,q)
		var name="冰面封住了"
		if q.open:name="见到水了"
		elif q.crack:name="冰还没开"
		if q.get("meal"):name="吃下一尾"
		callout(ui,bay,name,SKY,Vector2(-98,-68),false)
		if z.x==0 and int(q.t) in [576,577,578]:
			var earlier=g.screen(int(r.frames[0].bay))
			if earlier.distance_to(bay)>145 and earlier.y<g.get_viewport_rect().size.y-108:
				callout(ui,earlier,"先前的水湾",SKY,Vector2(-99,-55),true)
	callout(ui,here,s.name+" · "+label,tint,Vector2(87,-68) if q.has("bay") else Vector2(0,-76),true)

static func pass_frame(test,j,k,i):
	var g=test.g
	var ui=g.rivers
	var s=ui.guide.icecraft.rows[j]
	var q=s.runs[k].frames[i]
	await test.until(func():return g.page=="凿冰" and locate(ui)==Vector3i(j,k,i),"ice "+str([j,k,i]))
	test.expect(int(g.state.t)==int(q.t) and int(g.point)==int(q.p),"ice camera "+str(q.t))
	test.expect(g.busy_label.text.begins_with(s.name),"heading follows the current resident")
	var peers=g.body.get_children().filter(func(c):return c is VBoxContainer)
	test.expect(peers.size()==1 and peers[0].get_child_count()==s.runs.size()-1,"same-hour comparisons")
	var previous=-1
	for row in peers[0].get_children():
		var name_cell=row.get_child(1)
		test.expect(name_cell.text==s.name and (previous==-1 or previous==name_cell.position.x),"aligned resident names")
		previous=name_cell.position.x
	if not q.dead:
		test.expect(g.origin.has(int(s.id)) and int(g.origin[int(s.id)][0][1])==int(q.p),"resident on the actual bank")
	for cell in [q.p,q.get("bay",q.p)]:
		var at=g.screen(int(cell))
		test.expect(at.x>164 and at.x<g.card.position.x-164 and at.y>160 and at.y<g.get_viewport_rect().size.y-154,"ice marks clear of HUD")
	var b=test.find_button(g.body,"返回图集")
	test.expect(b!=null and b.get_global_rect().end.y<=g.scroll.get_global_rect().end.y+2 and b.get_global_rect().end.x<=g.scroll.get_global_rect().end.x+2,"ice controls fit")

static func walk(test,j,path):
	for change in path:
		test.press(change[0])
		await pass_frame(test,j,change[1],change[2])
		if change.size()>3:await test.g.capture(change[3])

static func check(test):
	var g=test.g
	await test.browse(test.chapter("阿夏的第二处水湾"))
	await pass_frame(test,0,0,0)
	await walk(test,0,[["看第一斧",0,1],["再敲一下",0,2,"ice-slip"]])
	test.press("看改法")
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is Label and c.text=="x => (x.edge) ? 1 : 0"),"replayed real program")
	test.press("‹ 回到这一刻")
	await pass_frame(test,0,0,2)
	await walk(test,0,[["看她怎么改",0,3],["只会平击",1,3],["看她试捕",1,4],["自己改法",0,4],["去第二处",0,5],["看她怎么敲",0,6,"ice-north"],["只会平击",1,6],["一小时后",1,7],["自己改法",0,7],["再过一小时",0,8],["跳到冬末",0,9],["只会平击",1,9],["全冬休渔",2,9],["到第 671",2,10]])
	await walk(test,1,[["接着看阿白",0,0],["看他怎么敲",0,1],["看他改法",0,2],["最后一击",0,3,"ice-wood"],["全冬休渔",1,3],["自己改法",0,3],["跳到冬末",0,4],["最后一刻",0,5],["全冬休渔",1,5]])
	test.press("32 个冬天")
	await test.delay()
	test.press("‹ 回到这一刻")
	await pass_frame(test,1,1,5)
	await walk(test,0,[["再看阿夏",0,0],["第二处水湾",0,5],["‹ 上一幕",0,4]])
