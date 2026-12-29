extends RefCounted

static func run(g):
	await g.get_tree().create_timer(2.0).timeout
	if g.page!="河谷纪事" or g.status.model or not g.status.paused:return "无独立展示档"
	await g.capture("river")
	if not await g.smoke_press(g.epoch_guide.actor):return "没有找到人物"
	if g.page!="思考记录":return "复盘时间线"
	await g.capture("revisions")
	var record=g.epoch_guide.match
	if not await g.smoke_press("查看 "+record.v):return "没有改写版"
	await g.capture("decision")
	if not await g.smoke_press("同场重试"):return "无法试跑"
	var deadline=Time.get_ticks_msec()+25000
	while not g.body.find_children("*","Button",true,false).any(func(b):return b.text.begins_with("‹ 回到 "+record.v)) and Time.get_ticks_msec()<deadline:
		await g.get_tree().process_frame
	await g.capture("contrast")
	if not await g.smoke_press("‹ 回到 "+record.v):return "无法返回该版"
	if not await g.smoke_press("回看遭遇"):return "没有失败入口"
	deadline=Time.get_ticks_msec()+8000
	while not g.body.find_children("*","Button",true,false).any(func(b):return b.text=="当时的行迹") and Time.get_ticks_msec()<deadline:
		await g.get_tree().process_frame
	if not g.past or g.page!="往昔":return "没有回到事故现场"
	if not await g.smoke_press("当时的行迹"):return "缺少人物见闻"
	deadline=Time.get_ticks_msec()+8000
	while g.body.get_child_count()<=1 and Time.get_ticks_msec()<deadline:await g.get_tree().process_frame
	if g.body.get_child_count()<=1:return "人物见闻为空"
	await g.capture("footsteps")
	g.back_live()
	g.open_panel("河谷纪事")
	if not await g.smoke_press("第 %d 时"%record.t):return "缺少实况"
	if not g.past or g.state.t!=record.t or g.selected!=g.epoch_guide.id:return "未返回实况记录"
	await g.capture("changed")
	g.back_live()
	for item in [["一座粮仓",3,"one"],["两座粮仓",4,"two"],["只剩一份粮",5,"last"],["沿路看",6,"village"]]:
		g.open_panel("河谷纪事")
		if not await g.smoke_press(item[0]):return "缺少地点"
		await g.get_tree().create_timer(.45).timeout
		if g.world!=item[1] or g.page!="通行" or g.body.get_child_count()<=4:return "未打开对应通行记录"
		await g.capture(item[2])
	return ""
