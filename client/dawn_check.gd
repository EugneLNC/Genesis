extends RefCounted
# Drive the real HUD against the private offline simulation. No client fixture.
var g
var failures=[]
func frames(n=3):
	for k in n:await g.get_tree().process_frame

func until(test,seconds=15.0):
	var timeout=Time.get_ticks_msec()+seconds*1000
	while not test.call() and Time.get_ticks_msec()<timeout:
		await frames(1)
	return test.call()

func expect(ok,context):
	if not ok:
		failures.append(context)
		print("CHECK FAILED  ",context)

func shot(name):
	await frames(4)
	await g.capture("dawn-"+name)
	print("DAWN SCREEN ",name,"  ",g.state.t,"  ",g.page,"  ",g.get_viewport_rect().size)

func run(game):
	g=game
	if not await until(func():return g.state.has("river"),30):
		print("Dawn test could not load")
		g.get_tree().quit(2)
		return
	await frames(14)
	await shot("map")
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="letter-play":
		await play_letter()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="wind":
		await breeze()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="daybook":
		await walk()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="show":
		await visit()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="flock":
		await see_flock()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="road":
		await study_road()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="review":
		g.open_panel("编年史")
		expect(await until(func():return not g.book.story.is_empty(),5),"等到纪事")
		if not g.book.story.is_empty():
			await shot("book")
			await review()
			await read_album()
			await read_tale()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	await test_outcomes()
	if OS.get_environment("GENESIS_DAWN_SCOPE")=="decisions":
		await days()
		await rain_episode()
		expect(g.errors.is_empty(),"反馈 "+str(g.errors))
		print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
		g.get_tree().quit(0 if failures.is_empty() else 1)
		return
	g.dawn.home(g)
	await frames(12)
	await screen_show()
	await compare_letters()
	await days()
	g.dawn.home(g)
	await tour()
	if g.past:g.back_live()
	if int(g.world)!=1:
		g.send("open",{"id":1})
		await until(func():return g.world==1,5)
	await frames(12)
	expect(g.settlements.towns.size()>=2,"聚落信息")
	var focal=32896
	if not g.settlements.towns.is_empty():
		var k=g.settlements.towns.keys()[0]
		focal=int(g.settlements.towns[k].p)
		g.settlements.open_town(g,k,focal)
		await shot("village")
		await press("回看这里")
		await location("beat",0)
		expect(g.dawn.shown.get("album",false) and g.album.return_town==k,"聚落回看")
		await press("回聚落")
		await until(func():return g.page=="聚落见闻",4)
		if await press("看聚落今昔"):await shot("earlier")
		g.close_panel()
	g.open_panel("编年史")
	await frames(30)
	await shot("book")
	expect(g.page=="河谷纪事" and not g.book.story.is_empty(),"读到真实纪事")
	if not g.book.story.is_empty():
		await review()
		await read_album()
		await read_tale()
		var chapter=g.book.story.chapters[0]
		g.book.choose(g,chapter.id)
		await shot("chapter")
		g.book.replay(g,chapter)
		expect(await until(func():return g.past and int(g.state.t)==int(chapter.t)),"准确返回转折时刻")
		await shot("then")
		g.back_live()
		await frames(6)
	g.close_panel()
	g.open_panel("演化")
	await frames(30)
	await shot("evolve")
	var study=g.lessons.study
	expect(not study.is_empty() and study.get("work")!=null,"显示发生过的试做")
	if study.get("work"):
		g.lessons.switch(g,"cases")
		await shot("cases")
		var favorite=g.lessons.highlight(study.work.cases)
		expect(favorite!=null,"有同料选择不同的例子")
		if favorite:
			g.lessons.show_example(g,favorite)
			await shot("pair")
			g.lessons.switch(g,"technique")
			await shot("hands")
			g.lessons.switch(g,"compare")
			await shot("compare")
			var experiment=g.lessons.study_forks
			print("DAWN BEGIN BRANCH")
			experiment.start(g)
			print("DAWN WAIT BRANCH",experiment.running)
			var finished=await until(func():return not experiment.running,32.0)
			print("DAWN BRANCH ARRIVED ",finished," ",experiment.elapsed," ",experiment.reason)
			expect(finished and experiment.answer.has("branches"),"三条独立历史")
			await shot("result")
			g.lessons.switch(g,"editions")
			await shot("workshop")
	g.close_panel()
	g.omens.select_spell(g,"rain",5)
	g.omens.jump(g,focal)
	expect(await until(func():return g.omens.readings.has("text")),"能查看甘霖范围")
	await shot("preview")
	var prev=g.state.fid
	g.omens.invoke(g)
	expect(await until(func():return int(g.state.fid)!=int(prev)),"甘霖已施放")
	await g.get_tree().create_timer(0.85).timeout
	await shot("rain")
	await try_ford()
	await rain_episode()
	await glass()
	expect(g.errors.is_empty(),"核心反馈 "+str(g.errors))
	print("DAWN CHECK ",["OK",g.world,g.state.t] if failures.is_empty() else failures)
	g.get_tree().quit(0 if failures.is_empty() else 1)

func see_flock():
	if not await press("三份口粮"):return
	var sky=g.omens.flock
	var d=g.day_rain
	var f=g.futures
	if not await until(func():return d.data and g.page==d.PAGE and sky.landing.get("source"),22):
		expect(false,"没有进第六天 "+str([g.state.title,g.state.t,g.page,g.errors,sky.landing]))
		return
	expect(g.state.t==120 and sky.donor.stock==12 and sky.n==3,"三座仓库")
	await shot("flock-first")
	await press("阿溪")
	expect(await until(func():return d.chosen==1 and sky.landing.get("source")),"阿溪")
	await press("芦苇仓")
	expect(await until(func():return sky.donor.stock==2 and sky.landing.get("source")),"仓库和份额")
	await shot("flock-small-depot")
	await press("苍松仓")
	expect(await until(func():return sky.donor.stock==1 and sky.landing.get("source")),"最后一份")
	await press("暮石仓")
	expect(await until(func():return sky.donor.stock==12 and sky.landing.get("source")),"换回最初的仓库")
	for j in 2:
		await press("＋")
		expect(await until(func():return sky.landing.get("source")),"多送一份")
	if not await press("阿灯"):return
	expect(await until(func():return d.chosen==0 and sky.landing.get("bundles")==3),"回到阿灯")
	if not await press("让鸿雁送粮"):return
	if not await until(func():return f.watching,50):
		expect(false,"没有开始 "+str([g.page,g.errors,f.reason,f.running]))
		return
	await g.get_tree().create_timer(1.12).timeout
	await shot("flock-flight")
	if not await until(func():return f.last and g.page==f.PAGE and g.status.paused,72):
		expect(false,"没走完一天 "+str([g.state.t,g.page,g.errors]))
		return
	expect(f.last.air.trip.claimed.size()==3 and f.last.lives[0].hungry==0 and f.reads.care.without[0].hungry==24,"阿灯实况")
	expect(f.reads.air.with==f.last.air,"存粮起点实况")
	await shot("flock-end")
	if not await press("阿云吃了"):return
	expect(d.slice_hour==4,"找到第二袋粮")
	await shot("flock-claim")
	if not await press("回到那天清晨"):return
	if not await until(func():return g.page==d.PAGE and g.state.t==120 and d.data and sky.landing.get("source"),25):
		expect(false,"重新选择")
		return
	await press("阿溪")
	expect(await until(func():return d.chosen==1 and sky.landing.get("source")),"试算阿溪")
	if not await press("不送粮"):return
	if not await until(func():return f.last and g.page==f.PAGE and g.status.paused,93):
		expect(false,"旁观一天")
		return
	expect(not f.last.cast and f.last.air.trip==null and f.reads.air.with.trip.claimed[0].packed and f.reads.air.with.trip.claimed[0].name=="阿溪","没送粮，另一边看谁领到")
	await shot("flock-no")
	g.close_panel()
	g.omens.select_spell(g,"rain")
	if not await press("送粮"):return
	if not await until(func():return g.omens.kind=="flock" and g.omens.readings.get("source"),8):
		expect(false,"地图神迹入口 "+str(g.omens.readings))
		return
	await shot("flock-cast")
	if not await press("看看两种未来"):return
	if not await until(func():return not f.running and f.reads and f.reads.get("air") and not f.reads.get("care"),40):
		expect(false,"普通预演 "+str([g.page,g.errors,f.reason]))
		return
	await shot("flock-future")
	if not await press("唤来鸿雁"):return
	expect(await until(func():return f.last and f.last.get("air") and not f.last.get("lives"),31),"普通实况")
	await shot("flock-direct")

func study_road():
	if not await press("六小时的路"):return
	if not await location("beat",9):return
	await shot("road-first")
	for m in [["等回信",123,"letter"],["跟着新办法",177,"tale"],["看谁用了",184,"go"]]:
		if not await press(m[0]):return
		if not await location("beat",m[1]):return
		await shot("road-"+m[2])
	if not await press("3 封信"):return
	await shot("road-letters")
	if not await press("回到讨论"):return
	if not await location("beat",184):return
	await frames(10)
	if not await press("重跑这次讨论"):return
	var q=g.choice_lens
	if not await until(func():return q.ready(g),18):
		await shot("road-missing")
		print("MISSING ",g.page,g.world,g.state.t,g.state.fid,g.dawn.mode,g.dawn.step,g.dawn.pending,g.rivers.request,g.lessons.requested,g.lessons.view,q.reason,q.running)
		expect(false,"进入两种讲法")
		return
	expect(await until(func():return not q.running,60),"看一天的两种讲法")
	if not q.answer:
		expect(false,"试算结果 "+q.reason)
		return
	expect(q.answer.first==8 and q.hour==8 and q.answer.who.name=="陶山光","首次分开")
	await shot("road-split")
	expect(q.now.text.contains("出门探路"),"真实的打算")
	if not await press("如愿了吗"):return
	expect(q.hour==13 and q.now.text.contains("4 格") and q.now.text.contains("觅食"),"核对两个自定的目标")
	await shot("road-goals")
	await press("一天后")
	await shot("road-day")
	if not await press("再看两天"):return
	expect(await until(func():return not q.running,145),"三日后")
	if not q.answer:
		expect(false,"三天的结果 "+q.reason)
		return
	expect(q.answer.track[-1].stored==[55.0,52.0] and q.answer.track[-1].total==25,"三天的账")
	await shot("road-next")
	await press("三天后")
	await shot("road-third")
	if not await press("回到六小时"):return
	if not await location("beat",184):return
	await frames(9)
	if not await press("大家的打算簿"):return
	if not await until(func():return g.lessons.view=="intentions",10):
		print("READING ",g.page,g.rivers.section,g.lessons.view,g.lessons.study.keys(),g.lessons.requested,g.state.t,g.state.fid,g.rivers.request,g.dawn.pending)
		expect(false,"打算簿")
		return
	if not await press("如果只告诉"):return
	await shot("road-list")
	if not await press("第 78 稿"):return
	expect(await until(func():return not q.running and q.answer,58),"从打算簿重算")
	if q.answer:
		expect(int(q.answer.first)==8,"现实入口的首次分开")
		if not await press("换一次讨论"):return
		expect(not q.ready(g) and g.lessons.view=="workshops","收起两条路，回到会面列表")

func review():
	var d=g.book.story.get("review")
	if not d:
		expect(false,"河谷总览")
		return
	expect(int(d.now.food)==178 and int(d.hungry)==1,"河谷粮情")
	var fid=g.state.fid
	if not await press("粮食从哪来"):return
	await shot("receipts")
	var v=g.book.review
	if not v.chart or not is_instance_valid(v.chart):
		expect(false,"逐日粮情")
		return
	var box=v.chart.get_global_rect()
	await g.test_click(box.position+Vector2(box.size.x/6,box.size.y/2))
	await frames(7)
	expect(v.selected==2 and "11 份" in v.here.text,"第 3 天存粮")
	await press("按用途")
	await shot("receipts-more")
	await press("收成入仓")
	await frames(4)
	expect(int(g.point)==34938,"芦苇收成在哪里")
	await press("目录")
	if not await press("谁还饿着"):return
	await shot("villages")
	await press("找暮石")
	await frames(5)
	expect(int(g.point)==31361,"阿阳当时在哪里")
	await shot("hunger")
	await press("1 份")
	await frames(5)
	expect(int(g.point)==32932,"暮石另一座仓")
	await press("目录")
	expect(v.page=="" and int(g.state.fid)==int(fid),"翻账不动时间")

func press(word,root=null):
	await frames(3)
	var target=root if root else g.body
	var labels=[]
	for node in target.find_children("*","Button",true,false):
		if not node.is_visible_in_tree():continue
		labels.append(node.text)
		if node.text.contains(word):
			if not root:
				g.scroll.ensure_control_visible(node)
				await frames(3)
			await g.test_click(node.get_global_rect().get_center())
			return true
	print("ABSENT ",word," among ",labels)
	expect(false,"需要可点的 "+word)
	return false

func location(tag,hour=-1):
	var yes=await until(func():return g.page=="亲历" and g.dawn.display==tag and g.dawn.pending.is_empty() and (hour<0 or int(g.state.t)==hour),4)
	expect(yes,"导览 "+tag+" "+str(hour))
	if not yes:print("DID NOT ARRIVE ",g.page," ",g.world," ",g.state.t," pending ",g.dawn.pending," ",g.errors)
	return yes

func tour():
	if not g.dawn.active():expect(false,"读到封存世界");return
	if not await location("home"):return
	if not await press("跟着阿森"):return
	if not await location("beat",184):return
	await shot("miss")
	for stop in [["去看那次会面",202,"meeting"],["跟着信走",242,"news"],["看这次的收获",248,"harvest"]]:
		if not await press(stop[0]):return
		if not await location("beat",stop[1]):return
		await shot(stop[2])
	if not await press("三种学法"):return
	if not await location("totals",336):return
	await shot("triple")
	await press("另 12")
	if not await location("more"):return
	await shot("fresh")
	await press("学了却吃亏")
	expect(await until(func():return int(g.world)==2 and g.past and g.page=="亲历",5),"切到山村")
	for i in 6:
		if g.dawn.step+1==g.dawn.steps.size():break
		g.dawn.advance(g)
		if not await location("beat"):return
	expect(int(g.state.t)==159,"阿白少补了三点")
	await shot("worse")
	await press("演示目录")
	await press("村庄的兴衰")
	if not await location("beat",0):return
	for h in [144,276,332]:
		await press("继续看村子")
		if not await location("beat",h):return
		await shot("stone"+str(h))
	await press("看全村")
	if not await location("summary",336):return
	await shot("stone")
	await press("更多见闻")
	await shot("index")
	g.dawn.home(g)
	await press("AI 改写")
	if not await location("shelf"):return
	await shot("shelf")
	await new_tracks()
	await press("看回信与代码")
	if not await location("beat",54):return
	await press("下一封")
	if not await location("beat",88):return
	await shot("pro")
	await press("第 18 稿")
	expect(await until(func():return g.lessons.view=="code" and int(g.lessons.script_slot)==18,4),"可查 AI 手稿")
	await shot("procode")
	if not await press("看原文与代码"):return
	await shot("pro-raw")
	if not await press("回到第 18 稿"):return
	g.dawn.jump(g,2)
	if not await location("beat",114):return
	await press("跟着信走")
	if not await location("beat",297):return
	await press("看这次的收获")
	if not await location("beat",307):return
	await shot("proresult")
	await press("三封回信")
	if not await location("letters"):return
	await shot("letters")
	await press("换一座")
	if not await location("beat",9):return
	await press("下一封")
	if not await location("beat",38):return
	await shot("unchanged")
	await press("演示目录")
	await press("三条历史")
	if not await location("totals",336):return
	await press("亲手重跑")
	expect(await until(func():return g.lessons.view=="compare",4),"可玩对照入口")
	if g.past:g.back_live()

func compare_letters():
	if not g.dawn.active():return
	if not await press("亲手做实验"):return
	await shot("mail-menu")
	for reveal in [["赶路人",134,31,"walk"],["田里的新办法",168,38,"add"]]:
		if not await press(reveal[0]):return
		if not await location("forks",reveal[1]):return
		await shot("mail-plan")
		if not await press("一起走过"):return
		if not await until(func():return not g.ink.running,58):
			expect(false,"三种读法及时返回")
			return
		if not g.ink.answer:
			expect(false,"第四条对照 "+str(g.ink.reason))
			return
		var a=g.ink.answer
		print("MAIL ",a.origin," ",a.changed," ",a.rows.map(func(u):return [u.stock,u.people,u.readers,u.generated,u.tried]))
		expect(int(a.origin.v)==int(reveal[2]) and int(a.changed)>0,"收信试读")
		if reveal[2]==31:
			expect(a.rows[0].stock==99 and a.rows[2].stock==102,"赶路人三天后")
			expect(g.ink.hour==5,"走到了第 5 小时")
		else:
			expect(a.rows[1].generated==0 and a.rows[2].generated==2,"继续改写")
		await shot("mail-"+reveal[3])
		if not await press("往后走"):return
		await g.get_tree().create_timer(1.2).timeout
		await press("暂停")
		await press("换人")
		await shot("mail-next"+reveal[3])
		await press("看最后的变化")
		await shot("mail-result"+reveal[3])
		await press("换封信")
		if not await location("letter-list"):return
	await press("演示目录")

func read_tale():
	var stories=g.book.paths_for(g)
	expect(not stories.is_empty(),"回放编年史入口")
	if not stories:return
	var saved=[g.world,g.state.t,g.zoom,g.focus_pt,g.point]
	var path=stories[0]
	if not await press(path.title):return
	for j in path.beats.size():
		if not await location("beat",int(path.beats[j].t)):return
		if j==0 or j==path.beats.size()-1:await shot("tale"+str(j))
		await press("回到编年史" if j==path.beats.size()-1 else "接着看")
	var restored=await until(func():return g.page=="河谷纪事" and not g.book.story.is_empty(),5)
	expect(restored and not g.past and saved==[g.world,g.state.t,g.zoom,g.focus_pt,g.point],"读完回到原处")
	print("TALE ",path.title," ",path.beats.size()," ",restored)

func new_tracks():
	for route in [["阿芽收谷",227,"then-grain"],["阿云伐木",308,"then-bark"],["阿阳摘",198,"then-nuts"],["阿岚少",100,"then-loss"],["出门前",250,"then-news"]]:
		if not await press(route[0]):return
		if not await location("beat"):return
		while g.dawn.step+1<g.dawn.steps.size():
			var next=g.dawn.steps[g.dawn.step+1]
			if not await press("看两边的选择" if next.has("check") else "接着看"):return
			if not await location("beat",int(next.t)):return
			if route[0]=="阿芽收谷" and not next.has("check"):await shot("new"+str(int(next.t)))
		expect(int(g.state.t)==route[1],"抵达具体选择"+route[0])
		await shot(route[2])
		if not await press("看其他对照"):return
		if not await location("shelf"):return
	await press("查全部对照")
	await shot("catalog")
	await press("看精选片段")

func try_ford():
	if not g.dawn.active():return
	g.dawn.home(g)
	if not await press("试一场神迹"):return
	if not await location("bank",0):return
	await shot("bank")
	for attempt in [["分水",true,65,"ford"],["甘霖",true,71,"bloom"],["分水",false,18,"stay"]]:
		if not await press(attempt[0]):return
		if not await until(func():return g.futures.reads.has("cases") and g.page=="两种未来",5):
			expect(false,"两种未来 "+g.futures.reason)
			return
		expect(g.state.t==0,"试算不改变世界")
		await shot(attempt[3]+"-ahead")
		await press("跟看 4 小时" if attempt[1] else "不施展")
		if attempt[1]:
			await g.get_tree().create_timer(.8).timeout
			await shot(attempt[3]+"-cast")
		if not await until(func():return g.futures.last.get("seen")!=null and int(g.state.t)==4 and g.status.paused,9):
			expect(false,"实况跟看 "+attempt[3]+str(g.state.t))
			return
		var result=g.futures.last
		print("FORD ",attempt[3]," ",JSON.stringify(result.seen))
		expect(int(result.seen.food)==attempt[2],"阿禾饱食 "+attempt[3])
		await shot(attempt[3]+"-seen")
		if attempt[3]!="stay":
			if not await press("同一起点"):return
			if not await location("bank",0):return

func glass():
	g.dawn.home(g)
	if not await press("下一场琉璃"):return
	if not await press("去河汊"):return
	var arrives=await until(func():return g.omens.kind=="glass" and g.omens.active(g) and g.omens.readings.has("text") and g.state.t==336,6)
	expect(arrives,"河汊的天气")
	await shot("crystal-ready")
	if not arrives:return
	print("RAIN-CELLS ",g.world," ",g.state.t," ",g.omens.readings.text," ",g.point)
	expect(g.point==31350 and g.omens.readings.fields.size()==7,"落点覆盖 7 块田")
	if not await press("降下琉璃雨"):return
	var ok=await until(func():return g.omens.landed and g.crystal.active(g),5)
	expect(ok,"新降的琉璃雨")
	await g.get_tree().create_timer(1.08).timeout
	await shot("crystal-fall")
	if not ok:return
	if not await press("跟看 2 天"):return
	await g.get_tree().create_timer(2.44).timeout
	await shot("crystal-pass")
	if not await until(func():return g.lessons.view=="glass" and g.crystal.chart and g.state.t==384 and g.status.paused,28):
		print("WATCH ERR ",g.state.t," ",g.page," ",g.lessons.view," ",g.crystal.active(g))
		expect(false,"两天后手艺")
		return
	await shot("crystal-two")
	print("RAIN-LESSONS ",g.crystal.chart.stats," ",g.crystal.chart.lessons.map(func(e):return [e.t,e.name,e.kind,e.prior,e.quality]))
	if not await press("看到雨痕消退"):return
	if not await until(func():return g.crystal.chart.get("current")==504 and g.status.paused,45):
		expect(false,"七天后自动停下")
		return
	await shot("crystal-week")
	print("RAIN-WEEK ",g.crystal.chart.stats," ",g.crystal.chart.lessons.map(func(e):return [e.t,e.name,e.kind,e.prior,e.quality]))
	var s=g.crystal.chart.stats
	expect(s.n==80 and s.start==68 and s.q==76 and s.worse==5 and s.better==22,"真实七天同料试算")
	if not await press("阿禾的收割"):return
	if not await location("beat"):return
	while g.dawn.step+1<g.dawn.steps.size():
		g.dawn.advance(g)
		if not await location("beat"):return
	expect(g.state.t==378,"阿禾换手法")
	await shot("crystal-hit")
	if not await press("回到雨后见闻"):return
	expect(await until(func():return not g.past and g.state.t==504 and g.lessons.view=="glass",6),"雨后接着观察")
	g.close_panel()
	await wonders()

func wonders():
	for k in ["spring","meteor","rain"]:
		g.omens.select_spell(g,k,4)
		g.omens.jump(g,31350)
		if not await until(func():return g.omens.readings.get("kind")==k and g.omens.readings.has("text"),4):
			print("NO PREVIEW ",k," ",g.omens.readings)
			expect(false,"神迹 "+k)
			return
		print("MIRACLE ",k," ",g.omens.readings.text)
		await shot("pre-"+k)
		g.omens.invoke(g)
		if not await until(func():return g.omens.last.get("kind")==k,4):
			expect(false,"神迹落地 "+k)
			return
		await g.get_tree().create_timer(.95 if k!="rain" else 1.56).timeout
		await shot("cast-"+k)
		if k=="meteor":
			await g.get_tree().create_timer(2.65).timeout
			await shot("after-meteor")

func read_album():
	var camera=g.focus_pt
	var scale=g.zoom
	var last=int(g.state.fid)
	if not await press("从第一天"):return
	await location("beat",0)
	if not g.dawn.shown.get("album"):
		expect(false,"进入河谷变迁")
		return
	await shot("album-first")
	var anchor=g.focus_pt
	if not await press("再过一阵"):return
	await location("beat",48)
	expect(anchor==g.focus_pt and int(g.dawn.shown.stat.stock)==11,"同一机位的缺粮时刻")
	await shot("album-lean")
	await press("再过一阵")
	await location("beat",72)
	await shot("album-home")
	await press(str(g.dawn.steps.size()))
	await location("beat",336)
	expect(int(g.state.fid)==last and anchor==g.focus_pt,"回到同一时刻")
	await shot("album-end")
	await press("回到编年史")
	expect(await until(func():return g.page=="河谷纪事" and not g.book.story.is_empty(),5),"回到编年史目录")
	expect(g.focus_pt==camera and g.zoom==scale and not g.past,"恢复视野")

func visit():
	if not await press("1 分钟"):return
	var d=g.daily
	if not await until(func():return d.active(g),50):
		print("DAILY FAILED ",g.choice_lens.reason," ",g.page," ",g.lessons.view," ",g.errors)
		expect(false,"播放短片")
		return
	await press("暂停")
	expect(not d.running and d.index==0,"已经暂停")
	await shot("visit-0")
	for i in range(1,d.stops.size()):
		if not await press("下一幕"):return
		expect(d.index==i and d.active(g) and not d.running,"看第 %d 场"%i)
		if i in [2,4,5,6,7,9,10,12,13]:await shot("visit-"+str(i))
	await press("上一幕")
	expect(d.index==d.stops.size()-2,"可以回看")
	await press("自己放回")
	await frames(7)
	expect(g.replay_ui.visible and g.choice_lens.memories.ready(g),"重新手动选择")
	g.dawn.home(g)
	await frames(7)
	await location("home")

func test_outcomes():
	if not await press("还会去采石"):return
	var r=g.choice_lens.memories
	if not await until(func():return r.ready(g),24):
		expect(false,"记忆翻牌 "+str([g.page,g.lessons.view,g.choice_lens.reason,g.errors]))
		return
	await shot("cards-start")
	expect(r.item.name=="阿舟" and r.mask==0 and r.choices.variations.size()==16,"确实有 16 种组合")
	if not await press("放回  1"):return
	expect(r.mask==1 and r.choices.variations[r.mask].action=="采石","一次失手")
	await shot("cards-one")
	await g.test_click(r.cards(g)+Vector2(150,258))
	await frames(4)
	expect(r.mask==5 and r.choices.variations[r.mask].action=="采木","点左侧放回第二次经历")
	await shot("cards-two")
	await press("遮住  1")
	expect(r.mask==4 and r.choices.variations[r.mask].action=="采石","遮住早一次")
	await press("看验证结果")
	expect(r.mask==5 and r.revealed,"最小组合")
	await shot("cards-proof")
	await press("全放回")
	expect(r.mask==15,"四条都放回")
	await press("看全遮住和")
	expect(g.lessons.view=="choice","看两条路")
	await shot("cards-fork")
	await press("看邻居")
	expect(g.choice_lens.hour==5 and g.choice_lens.now.text.contains("阿竹"),"阿竹在第 5 小时开始不同")
	await shot("early-ripple")
	await press("下一顿")
	expect(g.choice_lens.hour==18 and g.choice_lens.now.text.contains("粮仓"),"第18小时的仓粮")
	await shot("early-grain")
	await press("再看两天")
	if not await until(func():return g.choice_lens.answer and g.choice_lens.length()==72,35):
		expect(false,"没看到三天 "+str([g.page,g.choice_lens.reason]))
		return
	expect(g.choice_lens.hour==48 and g.choice_lens.changed(48).contains("少了 5"),"第二天的变化")
	await shot("second-dawn")
	await press("三天后")
	expect(g.choice_lens.hour==72 and g.choice_lens.changed(72).contains("多了 1"),"三天结束")
	await shot("third-dawn")
	await press("哪几次经历")
	expect(r.ready(g),"可以往返")
	print("OUTCOMES ",r.item.name,"  ",r.choices.minimal,"  ",r.synopsis())

func screen_show():
	if not await press("连续看"):return
	var theatre=g.theatre
	if not await location("tour"):return
	expect(theatre.at==0 and theatre.run,"连续回看")
	if not await press("暂停"):return
	expect(not theatre.run,"暂停看细节")
	var left=int(g.state.fid)
	await frames(12)
	expect(left==int(g.state.fid),"暂停时不翻页")
	for i in range(1,theatre.reel.size()):
		if not await press("下一幕"):return
		if not await location("tour",theatre.reel[i].beat.t):return
		expect(theatre.at==i and g.dawn.find_room(g.world).key==theatre.reel[i].key,"实况来自正确的存档与时刻")
		if i in [3,5,7,10,14,15]:await shot("tour-"+str(i))
	if not await press("上一幕"):return
	if not await location("tour",theatre.reel[-2].beat.t):return
	await press("演示目录")
	await location("home")

func days():
	g.dawn.home(g)
	await frames(6)
	var place=g.dawn.find_room("steps")
	if not place:expect(false,"没有读到居民打算");return
	if not await press("吃过亏"):return
	var opened=await until(func():return g.world==place.id and g.page=="学法" and g.lessons.view=="intentions",12)
	if not opened:
		expect(false,"进入各自打算 "+str([g.page,g.lessons.view,g.errors]))
		return
	var fid=int(g.state.fid)
	await shot("aims")
	if not await press("自定的打算"):return
	await shot("goals")
	if not await press("改主意的那一刻"):return
	if not await press("跟着"):return
	if not await location("beat"):return
	await shot("ask")
	var n=0
	while n<6 and g.dawn.shown.get("kind")!="decision":
		g.dawn.jump(g,g.dawn.step+1)
		if not await location("beat"):return
		n+=1
	expect(g.dawn.shown.get("kind")=="decision","试过后改主意")
	await shot("choice")
	if not await press("打算簿"):return
	if not await until(func():return g.page=="学法" and g.lessons.view=="intentions" and int(g.state.fid)==fid,7):
		expect(false,"按时刻回到居民打算")
		return
	if not await press("两个选择"):return
	var pair=g.choice_lens
	var ok=await until(func():return not pair.running and (pair.answer or pair.reason),32)
	if not ok or not pair.answer:
		expect(false,"分岔推算 "+str([pair.reason,pair.running,g.page,g.errors]))
		return
	await shot("fork-first")
	expect(pair.hour==1 and pair.answer.who.tracks[1].size()==25,"展示未来 24 小时")
	await press("往后走")
	expect(await until(func():return pair.hour>1,3),"地图开始播放")
	await press("暂停")
	await press("一天后")
	expect(pair.hour==24,"一天后的两条路")
	await shot("fork-last")
	await press("最初")
	expect(pair.hour==0 and pair.answer.who.tracks[0][0]==pair.answer.who.tracks[1][0],"两边从同一时刻开始")
	await press("换一段经历")
	expect(int(g.state.fid)==fid and g.lessons.view=="intentions","对照没有动原来的存档")
	print("DAYS ",[pair.answer.who.name,pair.sample.t,pair.changed(),pair.answer.track[24]])

	if not await press("查 112"):return
	await shot("table")
	if not await press("增加最多"):return
	expect(g.notes_book.pick==24,"#25 阿舟")
	await shot("aboard")
	if not await press("回到他改"):return
	if not await until(func():return g.page=="学法" and g.lessons.view=="intentions" and int(g.state.t)==314,6):
		expect(false,"回到阿舟第 314 小时")
		print("WRONG TIME ",g.page," ",g.lessons.view," ",g.state.t," ",g.errors)
		return
	await shot("aboard-then")
	if not await press("两个选择"):return
	if not await until(func():return not pair.running and pair.answer and pair.answer.who.name=="阿舟",12):
		expect(false,"阿舟的选择 "+str([g.page,pair.reason,g.errors]))
		return
	await press("一天后")
	await shot("exemplar")
	if not await press("回到全部对照"):return
	if not await press("四封信"):return
	await shot("waves")
	if not await press("信 1"):return
	await shot("wave-errors")
	expect(g.notes_book.families(g)[g.notes_book.letter].errors==37,"保留实测错误")
	await press("村民的打算")
	expect(await until(func():return int(g.state.fid)==fid and g.lessons.view=="intentions",6),"回到打算簿")

func rain_episode():
	g.dawn.home(g)
	await frames(8)
	if not await press("雨落谁家"):return
	var d=g.day_rain
	var f=g.futures
	if not await until(func():return g.page==d.PAGE and d.data and d.data.list.size()==3,10):
		expect(false,"山口见闻 "+str([g.page,g.errors,g.status.paused,g.world]))
		return
	await shot("mercy")
	expect(d.data.list[0].who.name=="阿青" and d.data.list[1].who.name=="阿川","山口的两位居民")
	await press("阿川")
	expect(d.where==d.data.list[1].who.p and d.chosen==1,"改选甘霖落点")
	await press("阿青")
	if not await press("在这里降雨"):return
	if not await until(func():return f.watching,15):
		expect(false,"没能开始看雨 "+str([g.page,g.errors,f.reason,f.running]))
		return
	await frames(33)
	await shot("mercy-live")
	if not await until(func():return f.last and g.page==f.PAGE and g.status.paused,40):
		expect(false,"没有走完这一天 "+str([g.page,g.state.t,g.errors,g.status.paused,f.watching]))
		return
	expect(int(g.state.t)==360 and f.last.cast,"降雨后的实况到了 360 小时")
	if not f.last.get("lives"):
		expect(false,"没找到山口的生活记录")
		return
	await shot("mercy-end")
	await press("实况首餐")
	expect(d.slice_hour==1 and d.first_meal(f.last.lives[0]).what=="雨后新生的野果","第一小时采到野果")
	await shot("first-bite")
	await press("试算首餐")
	expect(d.slice_hour==11 and d.first_meal(f.reads.care.without[0]).what=="仓粮","十一小时才从仓里取到粮")
	await shot("later-bite")
	var rect=d.timebar.get_global_rect()
	await g.test_click(rect.position+Vector2(59+(rect.size.x-62)*.57,16))
	await frames(3)
	expect(d.slice_hour==14,"点中时间格")
	await press("全天")
	expect(d.slice_hour==24,"看完整的一天")
	expect(f.last.lives[0].low==0 and f.reads.care.without[0].low==10,"阿青少挨了十个小时的饿")
	expect(f.last.lives[1].low==5 and f.reads.care.without[1].low==5,"阿川没有受到影响")
	if not await press("阿川"):return
	expect(d.watching==1,"雨后还能换人")
	await shot("mercy-neighbour")
	if not await press("同一个清晨"):return
	if not await until(func():return g.page==d.PAGE and d.data and int(d.data.t)==336,10):expect(false,"回到同一清晨");return
	if not await press("不出手"):return
	if not await until(func():return f.last and not f.last.cast and g.page==f.PAGE and g.status.paused and int(g.state.t)==360,40):
		expect(false,"无雨实况 "+str([g.page,g.state.t,g.errors,g.status.paused,f.watching]))
		return
	expect(f.last.lives[0].low==10 and f.reads.care.with[0].low==0,"选择旁观，两边互换")
	await shot("no-mercy")
	g.dawn.home(g)

func walk():
	var walk_day=g.daybook
	var start=g.live.fid
	if not await press("过去一天"):return
	if not await location("daybook",312):return
	expect(walk_day.playing and walk_day.tape.cast[0].name=="阿竹","沿阿竹真实行踪播放")
	var camera=g.focus_pt
	if not await press("暂停"):return
	await shot("walk-first")
	if not await press("最难忘"):return
	if not await location("daybook",323):return
	expect(not walk_day.playing and walk_day.path[11].p==35196 and g.focus_pt==camera,"同镜头看到试验失手")
	await shot("walk-wheat")
	if not await press("看结果"):return
	if not await location("daybook",336):return
	expect(walk_day.path[-1].drop==7 and g.focus_pt==camera,"三趟送粮固定镜头")
	await shot("walk-end")
	var where=Vector2(walk_day.at_x(6),walk_day.chart.position.y+63)
	await g.test_click(where)
	if not await location("daybook",318):return
	if not await press("阿夏"):return
	if not await location("daybook",312):return
	expect(walk_day.playing and walk_day.tape.cast[walk_day.cast].id==18,"换人回看")
	if not await until(func():return g.state.t>312,6):expect(false,"行踪自动接续");return
	await shot("walk-other")
	if not await press("跟回今天"):return
	expect(not g.past and not walk_day.playing and g.live.fid==start,"演示世界原样")
	await g.test_click(g.rivers.head.get_global_rect().get_center())
	if not await location("daybook",312):return
	if not await press("最难忘"):return
	if not await location("daybook",323):return
	if not await press("读这件事"):return
	if not await until(func():return g.page=="河谷纪事" and not g.book.story.is_empty(),8):expect(false,"找到试验纪事");return
	expect(g.book.pin==40 and g.state.t==323,"读当时的收割")
	await shot("walk-record")
	g.back_live()
	await frames(4)
	g.open_panel("编年史")
	if not await until(func():return not g.book.story.is_empty(),6):expect(false,"编年史入口");return
	if not await press("看过去一天"):return
	if not await location("daybook",312):return
	g.back_live()
	await frames(3)
	g.select_person(17)
	await frames(34)
	if not await press("回看阿阳"):return
	if not await location("daybook",312):return
	expect(walk_day.tape.cast[0].id==17 and walk_day.tape.cast[0].life==1,"阿阳的生命")
	if not await press("看结果"):return
	if not await location("daybook",336):return
	await shot("walk-supply")
	if not await press("看谁还饿"):return
	expect(await until(func():return not g.past and g.day_rain.birds and not g.day_rain.waiting,8),"回实况打开放粮")
	await shot("walk-call")
	expect(g.state.fid==start,"观察不改变世界")

func breeze():
	var s=g.wind
	var f=g.futures
	if not await press("借风传书"):return
	if not await until(func():return g.page==s.PAGE and s.mode=="setup" and s.d.get("book"),20):
		expect(false,"读到第 78 稿")
		await shot("wind-missing")
		return
	expect(s.d.book.v==78 and s.target==34938 and s.d.drop.n==6,"陶山光的手稿给芦苇")
	await shot("wind-first")
	if not await press("换一份"):return
	await shot("wind-book")
	if not await press("回到落点"):return
	if not await press("暮石"):return
	expect(await until(func():return s.d.p==32650),"选暮石")
	await shot("wind-east")
	if not await press("芦苇"):return
	expect(await until(func():return s.d.p==34938),"回到芦苇")
	if not await press("只预演"):return
	if not await until(func():return s.showing(g),60):
		expect(false,"试算结束 "+f.reason)
		await shot("wind-stopped")
		return
	expect(g.state.t==184 and not g.state.river.get("wind") and s.open_case.name=="阿竹","不改变世界")
	await shot("wind-plan")
	if not await press("送信，跟看"):return
	if not await until(func():return f.watching,10):
		expect(false,"选择送信")
		await shot("wind-stopped")
		return
	await frames(45)
	expect(not f.reason and not f.choosing,"送信带来的存档变化不会中断跟看")
	await shot("wind-flight")
	if not await until(func():return s.showing(g) and f.last,60):
		expect(false,"实况观察结束")
		await shot("wind-stopped")
		return
	expect(f.last.wind.rewrites==1 and g.state.t==208 and f.last.wind.readers==2,"真实第 89 稿")
	expect(s.open_case.name=="阿竹" and s.hour==12,"阿竹最早分歧之一")
	expect(s.open_case.left[12][1]=="采石" and s.open_case.right[12][1]=="收割","实况和推演分开")
	await shot("wind-adapt")
	if not await press("播放足迹"):return
	expect(await until(func():return s.hour>=2,5),"足迹播放")
	if not await press("阿鱼"):return
	expect(s.open_case.name=="阿鱼" and s.open_case.x.state=="未采纳","看到未采纳的一天")
	await shot("wind-refuse")
	if not await press("回音簿"):return
	expect(await until(func():return g.page==s.PAGE and s.d.get("pages") and s.mode=="records",5),"传书回音")
	await shot("wind-record")
	if not await press("新稿后来"):return
	expect(s.mode=="study" and g.state.t==208,"一天后的手稿还没试过")
	await shot("wind-study")
	if not await press("跟到第三天"):return
	if not await until(func():return g.state.t==256 and s.mode=="study" and s.d.get("t")==256 and g.status.paused,60):
		expect(false,"传书后第三天暂停并读回实况")
		await shot("wind-later-stop")
		return
	await shot("wind-later")
	expect(s.d.pages[0].changed[0].work.n==7,"没改动作的对照也计入")
	if not await press("看阿棠怎么收割"):return
	if not await until(func():return g.past and g.state.t==229 and s.mode=="paper",10):
		expect(false,"看到第 229 小时阿棠的收割")
		return
	expect(s.after.scene.x.initial==76 and s.after.scene.x.actual==86,"同一批材料，保住的多了一些")
	await shot("wind-knife")
	if not await press("回到新稿"):return
	expect(not g.past and g.state.t==256 and s.mode=="study","回到第三天")
	if not await press("回音簿"):return
	if not await press("新稿后来"):return
	if not await press("查看第 89 稿"):return
	if not await until(func():return g.lessons.view=="code" and int(g.lessons.script_slot)==89 and g.page=="学法",8):
		expect(false,"点开共同续写手稿")
		return
	var drafted=g.lessons.study.selected
	expect("阿棠" in drafted.reading.example.text and drafted.reading.inherited,"手稿首屏看懂实际收割")
	await shot("wind-draft")
	if not await press("看当时的记录"):return
	await shot("wind-first-hand")
	if not await press("收起记录"):return
	if not await press("看原文与代码"):return
	await shot("wind-draft-raw")
	if not await press("回到第 89 稿"):return
	if not await press("接着读第 105 稿"):return
	if not await until(func():return int(g.lessons.script_slot)==105 and g.lessons.study.selected.id==105,8):
		expect(false,"手稿有人继续写")
		return
	expect(g.lessons.study.selected.canSend,"有持稿人可以借风传书")
	if g.lessons.study.selected.canSend:
		if not await press("借风传出这份手稿"):return
		expect(await until(func():return g.page==s.PAGE and s.mode=="setup" and s.d.get("book") and s.d.book.v==105,8),"刚读的那份手稿可以直接寄")
		await shot("wind-draft-send")
	g.dawn.home(g)
	g.open_panel("创世")
	if not await press("借风传书"):return
	expect(await until(func():return g.page==s.PAGE and s.d.get("book") and s.mode=="setup",5),"日常创世入口")
	await shot("wind-daily")
	g.dawn.home(g)
	if not await press("借风传书"):return
	if not await until(func():return g.state.t==184 and g.page==s.PAGE and s.d.get("book") and s.mode=="setup",18):
		expect(false,"第二次打开旧信")
		return
	if not await press("苍松"):return
	expect(await until(func():return s.d.p==31350),"换到苍松")
	if not await press("先旁观"):return
	if not await until(func():return s.showing(g) and f.last,88):
		expect(false,"实况旁观结束")
		await shot("wind-stopped")
		return
	expect(not f.last.cast and f.reads.wind.passed==2 and not g.state.river.get("wind"),"未送信的分支与转传")
	await shot("wind-after")
	expect(s.villages.results.size()==1 and not s.villages.pair,"旁观和试算不写入平行对照")
	s.demo(g)
	if not await until(func():return g.page==s.PAGE and s.mode=="setup" and s.d.get("book") and g.state.t==184,18):
		expect(false,"从同一个傍晚重新开始")
		return
	if not await press("苍松"):return
	expect(await until(func():return s.d.p==31350),"苍松接信")
	if not await press("送去苍松"):return
	if not await until(func():return s.showing(g) and f.last and f.last.cast,80):
		expect(false,"苍松实寄")
		return
	expect(s.villages.pair.size()==2,"两次实寄")
	if not await press("谁又传给"):return
	expect(await until(func():return g.past and s.mode=="tie" and g.state.t==205),"阿禾第一次转传")
	await shot("wind-relay")
	if not await press("后一次"):return
	expect(await until(func():return g.past and s.mode=="tie" and s.villages.spot==1),"夏安游收信")
	await shot("wind-family")
	if not await press("两处落点"):return
	expect(s.mode=="villages" and not g.past and g.state.t==208 and s.villages.pair[0].changed==1 and s.villages.pair[1].passed==2,"各自的第一天")
	await shot("wind-both")

func play_letter():
	var tour=g.wind.tour
	g.pick(g.dawn.news.hit.get_center())
	if not await until(func():return g.daybook.active(g) and g.past,10):
		expect(false,"从首页地图走到阿竹身边")
		return
	expect(g.daybook.tape.cast[0].name=="阿竹","首页锁定报道当事人")
	g.dawn.home(g)
	await frames(6)
	if not await press("看两座村"):return
	if not await until(func():return tour.run and tour.moments==1 and tour.rate>0,18):
		expect(false,"离线讲述开场")
		return
	var key=InputEventKey.new()
	key.pressed=true
	key.keycode=KEY_SPACE
	g.get_viewport().push_input(key)
	await frames(3)
	var rate=tour.rate
	await frames(9)
	expect(tour.held and tour.rate==rate,"暂停讲述")
	await shot("narrator-pause")
	key.keycode=KEY_ESCAPE
	g.get_viewport().push_input(key)
	expect(await until(func():return not tour.run,6),"退出讲述")
	expect(g.status.paused and g.state.t==184 and not g.state.river.get("wind"),"停止后不偷偷寄信")
	g.dawn.home(g)
	await frames(6)
	if not await press("看两座村"):return
	await frames(4)
	if not await until(func():return not tour.run,173):
		expect(false,"讲述未完成")
		return
	expect(tour.moments==17 and g.wind.mode=="villages" and g.state.t==208,"两村实测结尾")
	await shot("narrator-end")
	if not await press("再试一次"):return
	expect(await until(func():return g.wind.mode=="setup" and g.state.t==184 and g.status.paused,20),"玩家接手")
