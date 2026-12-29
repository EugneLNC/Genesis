extends RefCounted

const TINT=[Color("fcd07f"),Color("80ebe1")]
const TITLE=["阿安能一个人走吗","阿苔拐向东边","阿夏走错了吗"]
const NAMES=["阿安","阿苔","阿夏"]
const CROSS=[
	["第一个转弯","往东走","有人过来","能分点粮吗","再走一步","看结局","看看阿苔"],
	["分岔口","两条路","十二小时后","第一顿饭","看结局","再过八时","看看阿夏"],
	["分岔口","两条路","十二小时后","第一顿饭","看结局","再过七时","回到阿安"]]

static func locate(ui):
	for j in 3:
		var s=ui.guide.company.rows[j]
		for k in 2:
			var r=s.runs[k]
			if int(r.world)!=int(ui.g.world):continue
			for n in s.keys.size():
				if int(r.at+s.keys[n])==int(ui.g.state.t):return Vector3i(j,k,n)
	return Vector3i(-1,-1,-1)

static func go(ui,j,k,n):
	var s=ui.guide.company.rows[j]
	var i=int(s.keys[n])
	var r=s.runs[k]
	ui.gallery.open({"page":"同行","world":r.world,"t":int(r.at)+i,"p":r.frames[i].p,"zoom":3.3})

static func story(ui):
	var z=locate(ui)
	var g=ui.g
	if z.x<0:
		ui.small(g.body,"返回亲历河谷",ui.gallery.back)
		return
	var s=ui.guide.company.rows[z.x]
	var i=int(s.keys[z.z])
	g.busy_label.text=TITLE[z.x]
	var tabs=g.row(g.body,4)
	for j in 3:
		ui.small(tabs,["一份口粮","阿苔的路","阿夏的路"][j],func():go(ui,j,0,0),110,2 if j==z.x else 0)
	var step=s.runs[z.y].frames[i]
	var action="饿死了" if step.dead else step.act
	g.line("第 %d 时　·　%s　%s"%[g.state.t,NAMES[z.x],action],ui.GOLD,19)
	g.note(detail(z))
	var controls=g.row(g.body,4)
	ui.small(controls,"‹ 上一幕",func():go(ui,z.x,z.y,z.z-1),93,0).disabled=z.z==0
	var forward=func():
		if z.z==6:go(ui,(z.x+1)%3,0,0)
		else:go(ui,z.x,z.y,z.z+1)
	ui.small(controls,CROSS[z.x][z.z]+"  ›",forward,146,2)
	ui.small(controls,"重看",func():go(ui,z.x,z.y,0),86,0)
	var line=g.row(g.body,4)
	for k in 2:ui.small(line,s.runs[k].title,func():go(ui,z.x,k,z.z),166,2 if k==z.y else 0)
	for k in 2:
		var r=s.runs[k]
		var q=r.frames[i]
		var status="生命 %d　饱食 %d"%( [q.hp,q.food] ) if not q.dead else "第 %d 时饿死"%[r.at+r.death]
		if z.x==0:status+="　余粮 %d"%q.donor.bag
		g.line(r.title+"　"+status,TINT[k],15)
		ui.bar_chart(q.hp,100,TINT[k].to_html(false))
	if z.x==0:g.line("余粮是阿冬还带在身上的口粮。",ui.DIM,14)
	var extras=g.row(g.body,4)
	ui.small(extras,"看他怎么改",func():explain(ui),110,0)
	ui.small(extras,"换个世界",func():compare_worlds(ui),109,0)
	ui.small(extras,"返回图集",ui.gallery.back,106,0)
	g.queue_redraw()

static func detail(z):
	if z.x==0:
		return [
			"阿安把饿肚子的十二小时又走了一遍。改道能救他，还是路上碰到的人救了他？",
			"他转向南边。两次试走都选这条路。只在第二次，让他一路不向路人要粮。",
			"他一直在找没走过又好走的地方。饱食见底，两次试走掉了同样多的血。",
			"阿冬还有一份干粮。两条路都快到阿冬身边了。阿冬会答应吗？",
			"他没开口。粮还在阿冬手里。点「照常求助」回到同一刻。" if z.y else "两条路走到了同一格。这一次他开了口，阿冬把最后一份干粮给了他。",
			"阿安转向北边。要是只晚开口一次，他现在也能拿到粮。这里他一直忍住没问。" if z.y else "肚子里有了吃的，阿安接着向东走。另一条路上的他还在掉血。",
			"照常求助剩 77 点生命。一路没开口只剩 52，和没改道一样。下一个人该怎样学？"
		][z.z]
	var summer=z.x==2
	if z.z==0:return "山口的阿夏也快断粮了。让她试试阿安的两种办法。她不知道阿苔去了哪里。" if summer else "把阿安改过的程序传给阿苔。照学就能改路。加上条件，要先看到信得过的人。"
	if z.z==1:
		return "身旁没有人。照学往西，先看身边就往南。相隔一步，后面会怎样？" if summer else "他没看见同伴。直接照学就往南，先看身边便往东。留意脚下的两条线。"
	if z.z==2:return "还没人分粮，路已经越走越远。切换两条路，看看他们正走向哪里。"
	if z.z==3:return "试用结束。两边都放下了学来的办法，饱食都只剩 4。没人能回到之前的路口。"
	if z.z==4:return "照学的阿夏吃上了东西。另一条路上的她还在赶路。" if summer else "往东的阿苔自己找到了吃的。往南的他仍然空着肚子。"
	if summer:return "先看身边的阿夏在第 95 时饿死。照学的她还活着。多想一步也有可能错失机会。"
	return "照学的阿苔在第 123 时饿死。先看身边的他活了下来。换成阿夏，结果恰好相反。"

static func subpage(ui):
	var g=ui.g
	g.clear_body()
	g.scroll.scroll_vertical=0
	ui.small(g.body,"‹ 回到路口",func():ui.show("同行"))
	return g

static func explain(ui):
	var g=subpage(ui)
	var d=ui.guide.company
	g.line("他漏算了一份干粮",ui.GOLD,19)
	g.note("起初看起来是阿安换对了路。重新试了一次，有三次机会求助，他都没问。原来走新路最管用的，是能遇见愿意帮忙的人。")
	g.line("照常求助　77　　一直不问　52",ui.MINT,17)
	g.note("这段路上他做了 %d 次探路决定，每次都看得到信得过的人。于是他给自己的新办法加上一条。"%d.scope.steps)
	g.line("看不见可求助的人，就先不改道。",ui.GOLD,16)
	g.note("改动同时写进当下行动和下次重想的程序。只用眼前的人与信任，没记下阿冬的名字和位置。这是在相同旧局上的新版复演。")
	for item in [["以前的行动",d.old],["加了条件的行动",d.action],["后来怎样改写",d.writer]]:
		g.line(item[0],ui.MINT,16)
		g.entry(item[1],110,func(_s):pass).editable=false

static func totals(g,items,tint):
	var bar=g.row(g.body,6)
	for j in 4:
		var cell=g.label(bar,str(items[j]),16,tint)
		cell.custom_minimum_size.x=[107,50,86,72][j]
		if j:cell.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT

static func compare_worlds(ui,which=1):
	var g=subpage(ui)
	g.line("换个世界，还能管用吗？",ui.GOLD,19)
	var tabs=g.row(g.body,6)
	for j in [1,0]:
		ui.small(tabs,["原来 60 个世界","另找 80 个世界"][j],func():compare_worlds(ui,j),166,2 if j==which else 0)
	var block=ui.guide.company.stats[which]
	g.line("各走 48 小时　·　共 %d 组"%block.n,ui.MINT,16)
	totals(g,["办法","死亡","危险时数","失血"],ui.DIM)
	for k in [0,2,3]:
		var r=block.results[k]
		totals(g,[["凭自己","","照学 V17","先看身边"][k],int(r[0]),int(r[1]),int(r[2])],ui.LIGHT if not k else TINT[k-2])
	g.note("从照学改为先看身边，%d 组转危为安，也有 %d 组从存活变成死亡。"%[block.flips[0],block.flips[2]])
	g.note("低饱食、缺水或生命过低，同一小时只记一次。死后不计。同一个人可能在两个时刻入选。")
	g.note("阿苔与阿夏来自前一批。另一批 80 个世界在试验前已选定。")

static func mark(ui):
	var z=locate(ui)
	if z.x<0:return
	var s=ui.guide.company.rows[z.x]
	var g=ui.g
	var i=int(s.keys[z.z])
	var current=s.runs[z.y].frames[i]
	var pt=g.screen(int(current.p))
	for k in [1-z.y,z.y]:
		var r=s.runs[k]
		var p=g.screen(int(r.frames[i].p))
		for j in range(1,i+1):
			if r.frames[j-1].dead:break
			var a=g.screen(int(r.frames[j-1].p))
			var b=g.screen(int(r.frames[j].p))
			if a!=b:
				g.draw_line(a,b,Color(0.05,0.12,0.16,0.72 if k==z.y else 0.52),6 if k==z.y else 5)
				g.draw_line(a,b,Color(TINT[k],0.96 if k==z.y else 0.73),3.5 if k==z.y else 2.5)
		g.draw_arc(p,19 if k==z.y else 23,0,TAU,24,TINT[k],2.5)
		if k!=z.y and p.distance_to(pt)>33:
			ui.trial.pin(p+Vector2(0,52),r.title+" · "+("饿死" if r.frames[i].dead else r.frames[i].act),TINT[k])
	var shift=-54
	if z.x==0 and i in [7,8,9]:
		var her=g.screen(int(current.donor.p))
		if current.gift:g.draw_line(her,pt,ui.MINT,3)
		g.draw_arc(her,17,0,TAU,24,ui.GOLD,2)
		shift=64 if her.y<=pt.y else -57
		ui.trial.pin(her+Vector2(0,-48 if shift>0 else 55),"阿冬 · 余粮 %d"%current.donor.bag,ui.GOLD)
	ui.trial.pin(pt+Vector2(0,shift),NAMES[z.x]+" · "+s.runs[z.y].title,TINT[z.y])

static func check(test):
	var g=test.g
	var d=g.rivers.guide.company
	await test.browse(test.chapter("阿安能一个人走吗"))
	for j in 3:
		var s=d.rows[j]
		for n in s.keys.size():
			if n==0 and j>0:test.press(CROSS[j-1].back())
			elif n>0:test.press(CROSS[j][n-1])
			var first=true
			for k in [0,1,0]:
				if not first:test.press(s.runs[k].title)
				first=false
				await test.until(func():return g.page=="同行" and locate(g.rivers)==Vector3i(j,k,n),"同行"+str([j,k,n]))
				test.expect(int(g.point)==int(s.runs[k].frames[int(s.keys[n])].p),"对照位置")
				if k==1 and n==4:await g.capture(["alone","tai-fork","xia-fork"][j])
				if k==0 and n==4 and j==0:await g.capture("company-gift")
	test.press("看他怎么改")
	await test.delay()
	await g.capture("company-rules")
	test.press("‹ 回到路口")
	await test.delay()
	test.press("换个世界")
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is Label and c.text.contains("152 组")),"默认看另选的世界")
	await g.capture("company-trials")
	test.press("原来 60 个世界")
	await test.delay()
	test.expect(g.body.get_children().any(func(c):return c is Label and c.text.contains("120 组")),"回来核对旧世界")
	test.press("另找 80 个世界")
	await test.delay()
	test.press("‹ 回到路口")
	await test.delay()
