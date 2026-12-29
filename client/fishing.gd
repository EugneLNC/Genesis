extends RefCounted

const GOLD=Color("ffdc92")
const MINT=Color("93e2ce")
const LIGHT=Color("fff3dc")
const DIM=Color("b2c6cd")
const CORAL=Color("ffac92")
const Tides=preload("res://tides.gd")

static func show_bank(view,d):
	var g=view.g
	if not d.get("fish") or not d.fish.places.size():return
	if match_story(view):view.small(g.body,"‹  回到阿鱼学捕鱼",func():view.show("渔火"),0,0)
	if Tides.position(view):view.small(g.body,"‹  回到收竿",func():view.show("收竿"),0,0)
	for pool in d.fish.places:
		g.line("%s    %s   ·   鱼群 %d / %d"%[pool.name,view.address(pool.p),pool.n,pool.cap],GOLD,17)
		var text="冬季休渔，开春后鱼群才会增长。" if pool.locked else "捕空了，等上游的鱼游回来。" if pool.n==0 else "每过 %d 小时可补回一尾。"%pool.rate
		if pool.locked and d.fish.get("winter"):
			text="冰面封住，不再补充新鱼。"
			if pool.get("ventUntil")!=null:text="有人凿开了冰面，孔口可用到第 %d 时。"%pool.ventUntil
		g.line("%s  累计捕获 %d 尾。"%[text,pool.caught],DIM,15)
	view.small(g.body,"去岸边看大家怎样学捕鱼   ›",func():view.show("营造",0,"渔事"),0,0)

static func survey(view,d):
	var g=view.g
	var f=d.fish
	g.line("靠水吃饭",GOLD,20)
	if f.get("winter"):winter_survey(view,f.winter)
	g.note("去仓库太远时，有人会在岸边试着捉鱼。木叉和鱼篓费木头，在沙汊和深湾各有长处。捕尽一处鱼群，要多等四天才有鱼回来。")
	if match_story(view):view.small(g.body,"‹  回到阿鱼学捕鱼",func():view.show("渔火"),0,0)
	if Tides.position(view):view.small(g.body,"‹  回到收竿",func():view.show("收竿"),0,0)
	if not f.get("attempts"):
		g.line("还没见谁下水试过。选河岸打开「地块 → 物产」，看看哪儿有鱼。",MINT,16)
		return
	g.line("试捕 %d 次    ·    捉到 %d 尾"%[f.attempts,f.caught],MINT,18)
	g.line("制具用木 %d 份   ·   捕空 %d 次"%[f.wood,f.depleted],LIGHT,16)
	for way in f.methods:
		var line="%s     %d 次尝试，捕到 %d 尾"%[way.name,way.tried,way.caught]
		g.line(line,LIGHT,15)
		view.bar_chart(way.caught,way.tried,"72c9bd")
	g.line("失手后换法 %d 次   ·   观摩 %d 次"%[f.revised,f.watched],MINT,16)
	g.line("看过示范后，自己首次成功 %d 次"%f.repeated,MINT,16)
	g.note("同一人可以学会几种捕法。有人看了几次也学不会。这里按水域和捕法分别记第一次成功。")
	if f.get("practice"):shore_trips(view,f)
	elif f.get("shifts"):
		for e in f.shifts.slice(0,3):
			g.line("第 %d 时    %s  ·  %s"%[e.t,e.name,e.what],MINT,15)
			view.step_button(e.t,e.p)
	g.line("岸边见闻",GOLD,18)
	for e in f.history:
		g.line("第 %d 时     %s   ·   %s"%[e.t,e.name,e.tag],CORAL if e.tag=="失手" else GOLD if e.tag in ["初获","学会"] else MINT,16)
		g.line(e.what+"。",LIGHT,16)
		if e.has("seen") and view.has_hour(e.seen):
			view.small(g.body,"回看第 %d 时的示范  ›"%e.seen,func():view.moment(e.seen,e.get("taughtAt",e.p)),0,0)
		view.step_button(e.t,e.p)

static func shore_trips(ui,f):
	var g=ui.g
	var r=f.practice
	g.line("收手以后",GOLD,19)
	g.line("转去找食 %d 次   ·   真的吃上 %d 次"%[r.turned,r.ate],MINT,16)
	ui.bar_chart(r.ate,r.turned,"72c9bd")
	g.line("没吃上 %d 次   ·   途中改了主意 %d 次"%[r.missedMeal,r.interrupted],DIM,15)
	g.line("折回旧湾 %d 趟   ·   原处得鱼 %d 趟"%[r.revisits,r.returned],LIGHT,16)
	g.line("回访赶路 %d 小时，未获鱼就离开 %d 趟。"%[r.travel,r.unpaid],DIM,15)
	g.line("留下最后一尾 %d 次   ·   后来看见更多鱼 %d 次"%[r.spared,r.regrown],LIGHT,16)
	if r.get("timber"):
		g.line("为做渔具采木 %d 趟   ·   用时 %d 小时"%[r.timber,r.timberHours],MINT,16)
		g.line("采到木料 %d 趟   ·   制具 %d 次   ·   随后得鱼 %d 次"%[r.timberDone,r.timberMade,r.timberFed],DIM,15)
	g.note("亲手捕到过鱼的人，断粮时有可能折回旧湾。路上照样耗时。旧湾可能早就空了，记得的豆子也会被别人先摘走。")
	for e in f.get("shifts",[]).slice(0,4):
		g.line("第 %d 时   %s   ·   %s"%[e.t,e.name,e.tag],CORAL if e.tag in ["没吃上","旧湾未获"] else MINT,16)
		g.line(e.what+"。",LIGHT,15)
		if e.has("from") and e["from"]!=null and e["from"]<e.t and ui.has_hour(e["from"]):
			ui.small(g.body,"回看第 %d 时的起因  ›"%e["from"],func():ui.moment(e["from"],e.get("startP",e.p)),0,0)
		ui.step_button(e.t,e.p)

# Private fishing decisions are attached to the personal page only after
# the same visibility check as the farmer's or the traveller's journal.
static func personal(ui,d):
	if d.get("hidden",false):return
	if d.get("winterSkill"):winter_person(ui,d.winterSkill)
	if d.get("shorePause"):pause_lesson(ui,d.shorePause)
	if d.get("sharing"):sharing(ui,d.sharing)
	var s=d.get("fisher")
	if not s:return
	var g=ui.g
	g.line("打鱼人的打算",GOLD,19)
	g.line("得鱼 %d 次   ·   失手 %d 次   ·   观摩 %d 次"%[s.landed,s.missed,s.watched],MINT,16)
	if s.v:ui.small(g.body,"对比新旧渔计  ›",func():ui.show("学法",d.id,"个人",s.v),0,2)
	if s.get("feedback"):g.line(s.feedback.why,CORAL,15)
	if s.get("roads"):
		var road=s.roads[-1]
		g.line("上趟%s，走了 %d 小时，%s。"%[road.action,road.hours,"拿到了食物" if road.fed else "没拿到食物"],MINT if road.fed else CORAL,15)
		g.note("记住最近八趟的脚程和收获。按眼前路况、同一去处和同类食源分别估时，看哪一种更准。被别的事打断就不拿这趟作凭据。")
	var rows=s.decisions.slice(-3)
	rows.reverse()
	for c in rows:
		g.line("第 %d 时   ·   %s   ·   还剩 %d 尾"%[c.t,c.way,c.left],GOLD,16)
		var place="深湾" if (int(c.i)&1)!=0 else "沙汊"
		g.line("%s   ·   %s   ·   饱食 %d"%[place,c.method,c.food],DIM,15)
		if c.get("estimate"):
			var e=c.estimate
			g.line("当时估计捕到鱼约 %s 小时，%s约 %d 小时。"%[str(e.fish),e.action,e.road],MINT,15)
			g.line("按%s估算。此前在%s用%s试了 %d 次，捕到 %d 尾。"%[e.via,place,c.method,e.priorCasts,e.wins],DIM,15)
			if e.get("plain",e.road)!=e.road:
				g.line("只看眼前要 %d 小时，照过去的脚程改估为 %d 小时。"%[e.plain,e.road],LIGHT,15)
			if e.get("last"):
				g.line("上回%s走了 %d 小时，%s。"%["去这里" if e.last.same else e.action,e.last.hours,"拿到了食物" if e.last.fed else "扑了空"],LIGHT,15)
			if e.prior!=c.way:
				g.line("按旧算法会%s，这回选了%s。"%[e.prior,c.way],GOLD,15)
		if c.observed.size():g.line("、".join(c.observed),DIM,15)
		g.line(c.outcome+"。",CORAL if c.get("won")==false else LIGHT,16)
		ui.step_button(c.t,c.p,"当时的水湾")

const ICE_STROKES=["平击","刻槽","垫木撬"]

static func winter_survey(ui,w):
	var g=ui.g
	g.line("冰面上的生计",GOLD,18)
	if w.tried:
		g.line("凿开 %d 处   ·   试捕 %d 次   ·   吃下 %d 尾"%[w.opened,w.attempts,w.got],MINT,16)
		g.line("耗时 %d 小时，损坏工具 %d 件，失手受伤共 %d 点。"%[w.hours,w.broken,w.damage],LIGHT,15)
		g.line("亲自凿开又吃到鱼的有 %d 人，其中 %d 人仍在世。"%[w.masters,w.living],LIGHT,15)
		if w.heard:g.line("旁观学手法 %d 次，照着做并亲手得鱼 %d 次。"%[w.heard,w.taught],DIM,15)
		if w.lost:g.line("懂这门手艺的人都已离世。后来者只能重新摸索。",CORAL,16)
		elif w.masters and not w.living:g.line("亲手验证过的人都已离世。仍有 %d 人看过或试过。"%(w.watchers+w.experimenting),GOLD,15)
	else:
		g.line("还没人试过凿冰。冬天，做过工具又打过鱼的居民可能回到熟悉的水湾试一试。",DIM,15)
	var proof=[]
	ui.small(g.body,"展开或收起旧案 · 阿夏的第二处水湾",func():
		for item in proof:item.visible=not item.visible
	,0,0)
	proof.append(g.line("开发试验旧档   ·   芦洲水网 4287546",GOLD,16))
	proof.append(g.line("第 543 时，阿夏用短柄石斧平击，伤了手，损失 6 点健康，没凿动冰。她决定有刃时先刻槽。",LIGHT,15))
	proof.append(g.line("第 544 时，她刻槽开了口。第 577 时，换到另一处水湾，她仍用同一把斧头，刻一次槽就凿开了。第 578 时，她用木叉捉到了鱼。",LIGHT,15))
	proof.append(g.line("同一开局，只会平击的阿夏晚一小时得鱼，第 663 时死亡。能换手法的她活到了冬末。完全不试冰的她也活到了冬末。",DIM,15))
	proof.append(g.line("32 个开发世界里，6 个比休渔时少饿死人，2 个反而更多。19 件工具损坏，42 次开孔，居民吃到 38 尾鱼。",DIM,15))
	for item in proof:item.visible=false

static func winter_person(ui,s):
	var g=ui.g
	g.line("试着凿开冰面",GOLD,19)
	if s.get("clue"):
		g.line("第 %d 时   亲眼看见 %d 号用%s开了冰口。"%[s.clue.t,s.clue.by,ICE_STROKES[int(s.clue.style)]],MINT,15)
		g.line("记住了动作。去哪里打鱼，还得自己认路。",DIM,15)
		if s.get("taught"):g.line("沿用 %d 号示范的手法，自己开了口，也吃到了鱼。"%s.taught,MINT,15)
	if s.get("learnt"):g.line("还记得前一生学到的手法，要重新寻找水湾。",DIM,15)
	if s.get("first"):
		g.line("第 %d 时   想起第 %d 时在这里捕过鱼，摸到水面已经结冰。"%[s.first.t,s.first.seen],LIGHT,15)
	if s.get("firstEdit"):
		var e=s.firstEdit
		var injury="，受伤 %d 点"%e.hit if e.hit else ""
		var result="没凿动冰" if not e.chips else "削去 %d 份冰"%e.chips
		g.line("第 %d 时   用%s%s，%s%s。"%[e.t,e.tool,ICE_STROKES[int(e.tried)],result,injury],CORAL if e.hit else LIGHT,16)
		ui.step_button(e.t,e.p,"当时的岸边")
	if s.get("reuse"):
		var r=s.reuse
		g.line("第 %d 时   改用%s，%s。"%[r.t,ICE_STROKES[int(r.style)],"凿开了冰面" if r.opened else "还得继续试"],MINT,15)
	if s.get("transfer"):
		var t=s.transfer
		g.line("第 %d 时   换了个水湾，试着用%s。"%[t.t,ICE_STROKES[int(t.style)]],LIGHT,15)
		if s.get("transferMeal"):g.line("第 %d 时   从这里亲手捕到一尾鱼，吃下了。"%s.transferMeal.t,MINT,15)
		ui.step_button(t.t,t.p,"另一个水湾")
	if s.strokes:
		g.line("敲打 %d 次   ·   开孔 %d 次   ·   吃到冬鱼 %d 尾"%[s.strokes,s.opened,s.supper],MINT,15)
		g.line("损坏工具 %d 件，垫木 %d 份，失手损伤 %d 点。"%[s.broken,s.wood,s.wounds],DIM,15)
	if s.get("firstFish"):ui.step_button(s.firstFish.t,s.firstFish.target,"第一次凿开又得鱼")
	if s.v:
		var extra=[]
		ui.small(g.body,"展开或收起凿冰手法",func():
			for item in extra:item.visible=not item.visible
		,0,0)
		var code="目前   "+s.code
		if s.get("firstEdit"):
			code="起初   "+s.firstEdit.old+"\n首次改法   "+s.firstEdit.code
			if s.firstEdit.code!=s.code:code+="\n目前   "+s.code
		var box=g.entry(code,124,func(_s):pass)
		box.editable=false
		extra.append(box)
		extra.append(g.line("0 平击，1 刻槽，2 垫木撬。edge 有刃，stone 石制，long 长柄，deep 深水，brace 还有垫木。",DIM,15))
		for item in extra:item.visible=false

	if s.get("judgment"):winter_pause(ui,s.judgment)

static func winter_pause(ui,j):
	var g=ui.g
	var r=j.get("note")
	g.line("什么时候收手",GOLD,17)
	if r:
		var c=r.view
		var why="这一击没凿动" if c.x.blocked else "这一击只削下很少的冰"
		g.line("第 %d 时   %s。工具还够用 %d 次，先去别处找吃的。"%[r.t,why,r.wear],LIGHT,15)
		if c.n>0:g.line("手里能用的渔具，过去试了 %d 次，得鱼 %d 次。算上再敲一下，估计还要 %d 小时。"%[c.n,c.landed,c.attempts+1],DIM,15)
		if r.get("recovered"):
			g.line("第 %d 时   饱食有所回升。这顿饭从哪来，还得看当时的记录。"%r.end,MINT,15)
		elif j.get("last") and j.last.t>=r.t and j.last.why=="换路仍饿":
			g.line("第 %d 时   没吃上东西，撤回了让自己停手的判断。"%j.last.t,CORAL,15)
		elif not r.get("end"):
			g.line("还在试另一条路。",DIM,15)
		if r.get("opened"):g.line("第 %d 时   用留下的那件工具在原处凿开了冰面。"%r.opened,MINT,15)
		if r.get("meal"):g.line("第 %d 时   亲手从冰口得鱼，吃下了。"%r.meal,MINT,15)
	else:
		g.line("还记得前生的取舍。重新试过，才知道这次有没有用。",DIM,15)
	var details=[]
	ui.small(g.body,"展开或收起停手条件",func():
		for item in details:item.visible=not item.visible
	,0,0)
	var words="现在   "+j.code
	if j.get("first"):
		words="起初   "+j.first.old+"\n第一次   "+j.first.code
		if j.code!=j.first.code:words+="\n现在   "+j.code
	var box=g.entry(words,122,func(_s):pass)
	box.editable=false
	details.append(box)
	details.append(g.line("true 表示停手。blocked 没凿动，slow 进展少，tight 饱食不够，backup 看见别的食物，last 只余一击，bare 没有渔具。",DIM,15))
	for item in details:item.visible=false

static func pause_trip(ui,row):
	var g=ui.g
	var title="第 %d 时   "%row.t
	if row.returning:
		title+="想起第 %d 时捕过鱼的水湾，往回走。"%row.seen
	elif row.stage>0:
		title+="搁下做了 %d 小时的%s，先去水边。"%[row.stage,row.tool]
	else:
		title+="放下%s的备料，先去水边。"%row.tool
	g.line(title,LIGHT,16)
	var when="第 %d 时"%row.end
	if row.get("meal")!=null:
		var where="就在原来的水湾" if row.returning and row.meal==row.p else "在另一个水湾" if row.meal!=row.p else "在眼前的水湾"
		var tries="失手 %d 次后，"%row.missed if row.missed else ""
		g.line("%s   %s%s抓到鱼，自己吃了。"%[when,tries,where],MINT,16)
	else:
		var work="试了 %d 次，没捕到鱼。"%row.casts if row.casts else "还没能出手。"
		g.line("到第 %d 时，走了 %d 步，%s"%[row.end,row.steps,work],DIM,15)
	ui.step_button(row.t,row.at,"出发的地方")
	if row.get("meal")!=null:ui.step_button(row.end,row.meal,"捕到鱼的水湾")

static func pause_lesson(ui,s):
	var g=ui.g
	g.line("先找吃的，工具慢慢做",GOLD,19)
	for change in s.lessons:
		if change.kind=="visible":
			g.line("第 %d 时   出去转了一圈，没找到吃的，手上的活也没进展。"%change["from"].t,LIGHT,16)
			g.line("第 %d 时   「下回饿急了，看见有鱼就先试试，做工具的木头留着。」"%change.t,MINT,16)
	if s.lessons.is_empty():
		g.line("保留了前一生的做法，这一生还要自己认路。",DIM,15)
	if s.get("first"):pause_trip(ui,s.first)
	for change in s.lessons:
		if change.kind=="earned":
			g.line("第 %d 时   「这回吃上了。下次没找到吃的，沿原路回来看看。」"%change.t,MINT,16)
	if s.get("firstReturn"):pause_trip(ui,s.firstReturn)
	if s.times:
		g.line("搁下工具 %d 趟   ·   折返 %d 趟   ·   自己捕到并吃下 %d 次"%[s.times,s.returns,s.meals],DIM,15)
	else:
		g.line("还没遇到合适的机会。",DIM,15)
	var extra=[]
	ui.small(g.body,"展开或收起判断依据",func():
		for item in extra:item.visible=not item.visible
	,0,0)
	var source="现在   "+s.code if s.lessons.is_empty() else "起初   "+s.lessons[0].prior
	for c in s.lessons:source+="\n第 %d 时   %s"%[c.t,c.code]
	var box=g.entry(source,126,func(_s):pass)
	box.editable=false
	extra.append(box)
	extra.append(g.line("urgent 表示饱食不足 12。visible 是眼前有鱼且能走到岸边，earned 是本人曾捕到过鱼的旧湾。",DIM,15))
	for item in extra:item.visible=false

static func sharing(ui,s):
	var g=ui.g
	g.line("路上遇到缺粮的人",GOLD,19)
	if s.version:
		g.line("自己改过 %d 次互助的做法"%s.version,MINT,16)
		for change in s.changes.slice(-2):
			g.line("第 %d 时    %s → %s"%[change.t,change.from,change.to],GOLD,16)
			g.note("第 %d 时，%s。以后遇到「%s」时换个做法。"%[change.cause,change.reason,change.when])
			g.note("把新做法套回最近 %d 次经历，改了其中 %d 次判断。没走过的那条路能否成功，还得以后再试。"%[change.tested,change.corrected])
			ui.step_button(change.cause,change.at,"回看这次相遇")
		g.line("改走求助的路 %d 趟    ·    花了 %d 小时    ·    得粮 %d 趟"%[s.attempts,s.walked,s.received],LIGHT,15)
		if s.get("visits"):
			g.line("主动走近 %d 趟    ·    花了 %d 小时    ·    交粮 %d 趟"%[s.visits,s.visitHours,s.delivered],LIGHT,15)
		g.line("改为分粮 %d 次    ·    改为留粮 %d 次"%[s.gave,s.retained],LIGHT,15)
		if s.costly:g.line("分出粮后，自己在下一餐之前断粮 %d 次。"%s.costly,CORAL,15)
		g.note("give 表示自己带粮，near 表示已经走到对方身边。base 是原来的决定。程序返回真时，上前求助、走近对方或分出一份粮。只有当面求助才能交粮。")
		g.entry(s.code,92,func(_s):pass).editable=false
	for row in s.outcomes.slice(-2):
		var when="第 %d 时"%row.t if row.t==row.end else "第 %d 到 %d 时"%[row.t,row.end]
		var effort="    付出 %d 小时"%row.hours if row.get("hours") else ""
		g.line("%s    %s。%s"%[when,row.reason,effort],MINT if row.actual==row.desired else CORAL,15)
		ui.step_button(row.t,row.at,"当时的位置")

static func compare(ui,v):
	var g=ui.g
	var s=v.get("support")
	if not s:return
	g.line("用亲历核对渔计",GOLD,19)
	g.line("改了 %d 次失手时的判断，也改了 %d 次成功时的判断。"%[s.bad,s.good],LIGHT,16)
	if not v.adopted:
		g.line(v.get("reject","保留旧渔计"),CORAL,16)
		return
	var r=v.follow
	g.line("后来真的换了做法 %d 次，其中拿到食物 %d 次。"%[r.done,r.fed],MINT,16)
	g.note("只统计新旧选择不同、已有结果的经历。连续两次没拿到食物，就换回旧办法。")
	if r.has("withdrew"):g.line("第 %d 时已改回旧渔计。"%r.withdrew,CORAL,16)

const INK=Color("102337")
const SIDES={"kept":"记得失手","lost":"忘掉这一次"}

static func match_story(ui):
	var d=ui.guide.get("angler")
	if not d:return []
	var t=int(ui.g.state.t)
	for h in d.starts:
		var s=d.scenes[str(int(h))]
		for key in SIDES:
			if ui.g.world==s.worlds[key] and s.views[key].has(str(t)):return [s,key,s.views[key][str(t)],int(h)]
	return []

static func jump(ui,side,start,step):
	var story=ui.guide.angler.scenes[str(start)]
	ui.gallery.open({"page":"渔火","world":story.worlds[side],"p":story.p,"zoom":4,"t":start+step})

static func story(ui):
	var g=ui.g
	var v=match_story(ui)
	if not v:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var s=v[0]
	var key=v[1]
	var a=v[2]
	var start=v[3]
	var i=int(a.t)-start
	var t=str(int(a.t))
	g.line("阿鱼学捕鱼",GOLD,22)
	g.line("芦洲水网   ·   深湾 "+ui.address(s.p),MINT,16)
	var scenes=g.row(g.body,4)
	for begin in [56,84]:
		ui.small(scenes,"一  ·  徒手扑空" if begin==56 else "二  ·  木叉失手",func():jump(ui,key,begin,0),158,2 if start==begin else 0)
	var sides=g.row(g.body,4)
	for k in SIDES:ui.small(sides,SIDES[k],func():jump(ui,k,start,i),158,2 if k==key else 0)
	var times=g.row(g.body,4)
	for j in 4:
		ui.small(times,"%d 时"%(start+j),func():jump(ui,key,start,j),77,2 if j==i else 0)
	var name="木叉" if start==56 else "鱼篓"
	var item="光靠双手" if start==56 else "木叉"
	var note="水面一动，鱼从手边溜走了。%s这一次没能帮阿鱼填饱肚子。"%item
	if i==1:note="阿鱼停下来，用了 %d 份木料做%s。"%[1 if start==56 else 2,name] if key=="kept" else "阿鱼又用原来的办法试了一次。这回还是空手。"
	if i==2:note="这一小时，两边的饱食相差 38。阿鱼一边已经吃上了鱼，另一边刚做好%s。"%name
	if i==3:note="另一边也捉到了鱼。她凭那次失败早吃了一小时，眼下两边的饱食又相同了。"
	g.note(note)
	g.line("第 %d 时   ·   %s"%[a.t,a.act],GOLD,18)
	g.line(a.text+"。",LIGHT,16)
	for side in SIDES:
		var b=s.views[side][t]
		g.line("%s    %s"%[SIDES[side],b.act],MINT if key==side else DIM,16)
		ui.bar_chart(b.food,100,"69c9ac" if side=="kept" else "e6a556")
		g.line("饱食 %.1f    木料 %d    水里还剩 %d 尾"%[b.food,b.wood,b.fish],LIGHT,15)
	ui.small(g.body,"看看这处水湾的物产  ›",func():ui.atlas_view.mode="物产";ui.visit(s.p);ui.show("地块"),0,0)
	ui.small(g.body,"返回亲历河谷",ui.gallery.back,0,0)
	g.line("种子 750。每一段只改变阿鱼是否记住了刚才的失手。时间、工具磨损和岸边的鱼群都照旧。",DIM,14)
	g.queue_redraw()

static func mark(ui):
	var g=ui.g
	var v=match_story(ui)
	if not v:return
	var a=v[2]
	for pair in [[a.where,"阿鱼",GOLD],[v[0].p,"深湾  %d 尾"%a.fish,MINT]]:
		var at=g.screen(int(pair[0]))
		if not g.get_viewport_rect().has_point(at):continue
		var dest=at-Vector2(82,54) if pair[0]==a.where else at+Vector2(85,55)
		g.draw_arc(at,6*g.zoom,0,TAU,32,INK,4)
		g.draw_arc(at,6*g.zoom,0,TAU,32,pair[2],2)
		g.draw_line(at+(dest-at).normalized()*6*g.zoom,dest,pair[2],2)
		ui.trial.pin(dest,pair[1],pair[2])
