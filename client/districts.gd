extends RefCounted
# A public ballot and the return of its witness are different moments.
const KEYS=["early","late","return","veto"]
const LABELS=["阿鹿出发","晚一轮","再改一次","另建仓"]
const INK=Color("132e41")
const GOLD=Color("ffda81")
const LIGHT=Color("fff5dc")
const MINT=Color("87e2c2")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")

static func locate(ui):
	var d=ui.guide.get("districts")
	if not d:return []
	for i in KEYS.size():
		var run=d.runs[KEYS[i]]
		var t=int(ui.g.state.t)
		if ui.g.world==run.world and run.views.has(str(t)):return [run,i,t]
	return []

static func jump(ui,i,t):
	var run=ui.guide.districts.runs[KEYS[i]]
	var now=run.views[str(int(t))]
	ui.gallery.open({"world":run.world,"page":"新乡","t":int(t),"p":now.here,"zoom":2.3})

static func link(ui):
	if locate(ui):ui.small(ui.g.body,"‹  回到阿鹿带回的答复",func():ui.show("新乡"),0,0)

static func describe(i,t):
	if i==2:
		match t:
			336:return "河岸 750。八票同意迁居。大家知道分仓在哪，眼下却没人能站在仓前点粮。"
			384:return "隔了 48 小时，议案又卡在同一处。暮石改了规矩，没人能在现场作证时，改派人去问。"
			432:return "阿阳领了差事。主仓听说分仓没粮，得等人走到才知道。"
			442:return "阿阳见到的确是空仓。主仓的人还没听到这句话。"
			450:return "阿阳走了八小时才带回答复。第一次往返花了 18 小时。"
			504:return "主仓又派阿阳去问。这个差事到现在已占去他 18 小时。"
			524:return "仓里多出一份粮，仓前却凑不齐表决的人。阿阳动身回家。"
			533:return "两次往返共花去 47 小时。议会把两份回报并排看，决定遇到同样的困难先等新消息。"
			_:return "这次没有再派人。此时沿用上版也能发现空仓，两条路都没有新的差旅开销。"
	if i==3:
		match t:
			336:return "河岸 825。暮石四票赞成，两票反对。谁也没带回可用的分仓地址。"
			384:return "又核办了一次。居民把找仓址放在了重提迁居之前。"
			432:return "条件还不够。建仓要花木石和工粮，主仓得先顾好留在家里的人。"
			552:return "阿川看见一块空地。三人赞成、两人反对，阿白和另外两人一起动工。"
			564:return "仓库落成。花去 5 木、1 石、1 份工粮和 9 人时。阿川干了其中 3 小时。"
			_:return "阿川愿意出工，却不想离开暮石。阿白独自投了赞成票，分仓照旧，新村没有成立。"
	if t==480:return "暮石八人赞成迁居，三人反对。主仓的人记得分仓的位置，眼下却没人能在仓前核实情况。"
	if i==1:
		match t:
			528:return "从这一刻分开。只把主仓议程暂时拨回旧版，居民、粮食和路况完全相同。议会仍可自己再改。"
			576:return "按旧办法又碰了壁。议会凭新一次失利重新作出相同的修改，这次还没派人。"
			589,600,622:return "分仓仍归暮石。隔壁那条路上，阿鹿已经把议案送到了。"
			636:return "阿川在第 624 时受托，十二小时后到仓。阿云这次怕冬粮不够，阿芽却愿意走。两位赞成者带着原仓的 4 份粮立乡。"
			647:return "阿川回到主仓，比阿鹿那封信晚了 47 小时。这趟差事花了 23 小时。"
			668,690,694,696,714,720:return "阿溪和阿芽还在新乡。这里立村晚了 47 小时，先把两座新乡放到相同的村龄再比较。"
			733:return "另一路的村龄已到 144 小时。这里再过 47 小时才到。"
			780:return "村龄 144 小时。仓里暂时没粮，阿溪和阿芽都还在。早立的那座村此时早已散了。"
			829:return "这座新乡成立已有 193 小时。阿溪和阿芽仍是同乡。"
			876:return "村龄 240 小时。仓里还有 3 份粮，从上次近距离结伴算起，已经过了 90 小时。"
			_:return "两人都离开了。自第 786 时起，整整 96 小时没再和同伴会合。晚立的新乡延续了 246 小时。"
	match t:
		528:return "第二次核办仍然落空。暮石改了议程，遇到这种情况先让人带话去。切到「晚一轮」能看到改慢一步的后果。"
		576:return "六人同意走访，两人反对。阿鹿答应去，把议案交给在分仓附近生活的人。"
		589:return "阿鹿到了。阿溪和阿云选择在分仓立乡，沿用仓里的 6 份粮。阿芽没有跟去，仍属暮石。"
		600:return "阿鹿走回主仓，答复比当地的决定晚了 11 小时。这趟差事占去他 24 小时。"
		622:return "新乡第一次同故乡换货。送出 2 份粮，收进 5 份木料。"
		636,647:return "这时另一路也有人立乡。换到「晚一轮」，看看阿云和阿芽各自投给了谁。"
		668:return "第二次换货。两人又送出 2 份粮，换回 3 块石头。"
		690:return "阿溪离开了。自立乡起已过 101 小时，始终没再形成维持归属的同伴联系。阿云还在出差。"
		694:return "故乡开不出余粮。阿云回来后，新乡把求粮改成先等新消息。这时阿溪已经走了。"
		696:return "只剩一人。阿云跟着阿木回了暮石。新乡散了，仓里还剩 5 份粮。"
		714:return "阿溪又遇见阿云，跟着阿云重新加入暮石。新乡消失了，两人都还活着。"
		720:return "看起来晚一点立村更稳。可那座村也年轻了 47 小时，值得再等一等。"
		733:return "村龄 144 小时。这里已经没有居民。点「同村龄」看另一座村满 144 小时的那天。"
		780,829:return "村子从立乡到最后一人离开，一共 107 小时。两人没有因此死去。"
		_:return "早立的新乡延续 107 小时，晚立的延续 246 小时。晚到的信改变了同行者，两座村最终都散了。"

static func episode(ui,r,label,i,t,active):
	ui.small(r,label,func():jump(ui,i,t),80,2 if active else 0)

static func story(ui):
	var g=ui.g
	var c=locate(ui)
	if not c:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var run=c[0]
	var i=c[1]
	var t=c[2]
	var now=run.views[str(t)]
	g.line(run.name,GOLD,22)
	var r=g.row(g.body,4)
	for n in KEYS.size():
		var at=t if i<2 and n<2 else int(ui.guide.districts.runs[KEYS[n]].hours[0])
		episode(ui,r,LABELS[n],n,at,i==n)
	var h=run.hours
	var j=0
	while j<h.size()-1 and int(h[j])<t:j+=1
	r=g.row(g.body,4)
	var prev=ui.small(r,"‹ 上一刻",func():jump(ui,i,h[max(0,j-1)]),103,0)
	var restart=ui.small(r,"第 %d 时"%t,func():jump(ui,i,h[0]),106,0)
	var next=ui.small(r,"下一刻 ›",func():jump(ui,i,h[min(h.size()-1,j+1)]),103,2)
	if prev:prev.disabled=j==0
	if restart:restart.tooltip_text="回到本段开头"
	if next:next.disabled=j==h.size()-1
	r=g.row(g.body,4)
	if i<2:
		episode(ui,r,"改议程",i,528 if i==0 else 576,t==(528 if i==0 else 576))
		episode(ui,r,"投票",i,589 if i==0 else 636,t==(589 if i==0 else 636))
		episode(ui,r,"同村龄",i,780 if i==1 else 733,t==(733 if i==0 else 780))
		episode(ui,r,"尾声",i,882,t==882)
	elif i==2:
		for n in 4:
			var target=[384,450,533,600][n]
			episode(ui,r,["初改","第一封","第二封","后续"][n],i,target,t==target)
	else:
		for n in 4:
			var target=[384,552,564,576][n]
			episode(ui,r,["报址","动工","落成","表决"][n],i,target,t==target)
	g.note(describe(i,t))
	if i<2:
		if now.start:
			var elapsed=int(now.end if now.end else t)-int(now.start)
			var stage="散村" if now.end else "立村"
			g.line("%s · %d 小时    %d 人    仓中 %d 粮"%[stage,elapsed,now.members,now.inventory],MINT if now.members else CORAL,16)
			if t==733 or t==780 or t==829 or t==876:
				var age=144 if t<829 else 240
				g.line("同为 %d 小时    阿鹿一路 0 人    阿川一路 2 人"%age,LIGHT,15)
				ui.small(g.body,"切到另一边的第 %d 小时"%age,func():jump(ui,1-i,(636 if i==0 else 589)+age),0,0)
			if t>=882:g.line("到村龄 480 小时，两个聚落都已无人。",DIM,15)
		else:g.line("暮石分仓    第 %d 时还有 %d 份粮"%[t,now.inventory],LIGHT,16)
	if now.messenger:g.line("%s   ·   %s    回信还在路上"%[now.messenger,now.stage] if now.stage=="回程" else "%s   ·   %s"%[now.messenger,now.stage],MINT,16)
	if now.votes and (i>=2 or t<=now.start+12):
		g.line("仓前投票",GOLD,16)
		for vote in now.votes:
			g.line("%s   %s    %s"%[vote.name,"同意" if vote.yes else "反对",vote.why],MINT if vote.yes else CORAL,15)
	elif i==3 and now.work:
		g.line("%s    已投入 %d 工时"%[now.work,now.labor],MINT,16)
	elif i==2:g.line("议会记录    "+str(now.summary),DIM,15)
	ui.small(g.body,"看生效的议程  #%d  ›"%now.version,func():ui.show("学法",0,"文明",int(now.version)),0,2)
	if i<2:g.note("河岸 763。两条路只在第 528 时换过一次生效议程。人物照常投票，议会仍能继续改写。")
	else:g.note("河岸 %d。这里是另一座世界，记录的是当地议会自己的经历。"%(750 if i==2 else 825))
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.queue_redraw()

static func mark(ui):
	var c=locate(ui)
	if not c:return
	var g=ui.g
	var run=c[0]
	var t=c[2]
	var now=run.views[str(t)]
	var trace=PackedVector2Array()
	var unit=-1
	for s in run.path:
		if s[0]>t:break
		if int(s[1])!=unit:
			unit=int(s[1])
			trace=PackedVector2Array()
		var pos=g.screen(int(s[2]))
		if trace.is_empty() or trace[-1]!=pos:trace.append(pos)
	var home=g.screen(int(now.home))
	if trace.size()>1:
		if not now.unit and now.heard:trace.append(home)
		g.draw_polyline(trace,INK,6,true)
		g.draw_polyline(trace,MINT,3,true)
	ui.trial.pin(home+Vector2(-62,-32),"主仓",GOLD)
	if now.site:
		var site=g.screen(int(now.site))
		var label="新乡" if now.members else "旧址" if now.end else "仓址" if now.work=="备料" else "分仓"
		g.draw_arc(site,g.zoom*6+4,0,TAU,32,GOLD,2.5)
		ui.trial.pin(site+Vector2(48,25),label,GOLD)
	if now.messenger:
		var here=g.screen(int(now.here))
		g.draw_arc(here,g.zoom*6+9,0,TAU,32,MINT,3)
		ui.trial.pin(here+Vector2(0,-52),now.messenger,MINT)

static func check(test):
	var g=test.g
	var ui=g.rivers
	await test.browse(test.chapter("阿鹿带回的答复"))
	test.expect(g.page=="新乡" and g.state.t==480,"capital vote")
	test.press("改议程")
	await test.until(func():return g.page=="新乡" and g.state.t==528,"district rule learned")
	test.press("看生效的议程")
	await test.until(func():return g.page=="学法" and test.find_button(g.body,"‹  回到阿鹿带回的答复")!=null,"district comparison")
	test.expect(ui.cache.chosen.id==34,"local procedure version")
	test.press("‹  回到阿鹿带回的答复")
	test.press("投票")
	await test.until(func():return g.page=="新乡" and g.state.t==589,"first district ballot")
	test.press("晚一轮")
	await test.until(func():return g.page=="新乡" and g.world==ui.guide.districts.runs.late.world and g.state.t==589,"matched clock")
	test.press("投票")
	await test.until(func():return g.page=="新乡" and g.state.t==636,"second district ballot")
	test.press("同村龄")
	await test.until(func():return g.page=="新乡" and g.state.t==780,"same age")
	test.press("切到另一边的第")
	await test.until(func():return g.page=="新乡" and g.state.t==733,"same age alternative")
	test.press("尾声")
	await test.until(func():return g.page=="新乡" and g.state.t==882,"later loss")
	test.press("再改一次")
	await test.until(func():return g.page=="新乡" and g.state.t==336,"second policy")
	test.press("第二封")
	await test.until(func():return g.page=="新乡" and g.state.t==533,"second letter")
	test.press("另建仓")
	await test.until(func():return g.page=="新乡" and g.state.t==336,"construction")
	test.press("表决")
	await test.until(func():return g.page=="新乡" and g.state.t==576,"veto")
