extends RefCounted
# The gallery follows nine archived instants from a real simulation.
# An arrival on the other side of the valley is visible to the observer,
# never treated as information which the people at the gate already had.
const MINT=Color("87e2c2")
const GOLD=Color("ffda81")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffb099")

static func turn(ui,q):
	ui.gallery.open({"page":"仓前","world":q.world,"p":q.p,"zoom":3.5,"t":q.t})

static func link(ui):
	var archive=ui.guide.get("granary")
	if archive and archive.world==ui.g.world:
		ui.small(ui.g.body,"‹  回到仓门前的队伍",func():ui.show("仓前"),0,0)

static func page(ui):
	var g=ui.g
	var archive=ui.guide.get("granary")
	if not archive or archive.world!=g.world:
		ui.gallery.back()
		return
	var steps=archive.seen
	var selected=0
	for i in range(steps.size()):
		if steps[i].t<=g.state.t:selected=i
	var current=steps[selected]
	if current.t!=g.state.t:
		g.note("当前时间已走出这段实录。可以回看三周里发生的事。")
		g.button(g.body,"回到仓门前",func():turn(ui,steps[0]))
		return
	g.line("仓门前的六十三个人",GOLD,22)
	g.line("第 %d 时    库存 %d 份    排队 %d 人"%[current.t,current.stock,current.q],MINT,16)
	for r in range(3):
		var strip=g.row(g.body,4)
		for j in range(3):
			var i=r*3+j
			var q=steps[i]
			ui.small(strip,q.title,func():turn(ui,q),103,2 if i==selected else 0)
	match selected:
		0:
			g.line("人还在等，粮就在眼前。",GOLD,18)
			g.note("仓门每小时只能接待两人。队里已有 %d 人缺粮，其中 %d 人空着肚子。居民先商量让断粮的人排到前面。"%[current.queued,current.empty])
			g.line("点「初稿」，看模型怎样把事情弄反了。",LIGHT,16)
		1:
			g.line("写的是救急，排的却是反序。",CORAL,18)
			g.note("模型给危险的人扣了分，可仓门先叫得分高的人。拿原来这批人试排，等候缩短了，有人却没能等到。")
		2:
			var x=current.rank
			g.line("第二遍，仍然排反了。",CORAL,18)
			g.note("居民把整条队伍摆出来给模型看。最危急的人拿到 %s 分，在 %d 人里排第 %d。"%[String.num(x.score,2),x.n,x.position])
		3:
			g.line("看过名次，终于改对了。",MINT,18)
			g.note("断粮和虚弱改为加分。身体好、尚有吃食的人可以帮邻居捎一份。先试行，仍按实数扣粮。")
		4:
			g.line("这一回，是居民改了模型。",GOLD,18)
			g.note("队里还有 %d 人缺粮。有人提议，自己也饿过，只要领到粮后还有力气，就能帮别人捎一份。"%current.queued)
		5:
			g.line("新的建议，还是被退了回来。",GOLD,18)
			g.note("同一套新办法在两批人中都让空腹时间变长。掌仓人保留了居民的提议。")
		6:
			var signpost=current.sign
			g.line("最后的粮，够吃多久？",GOLD,18)
			g.note("第 %d 时，掌仓人从账上看出了危险。来过的人在仓前留下别处的粮源。记下的是当时所见，走过去可能只剩空仓。"%signpost.alarm)
			g.button(g.body,"看掌仓人的账和路标",func():ui.visit(current.p);ui.show("地块"))
		7,8:
			results(ui,current)
	if current.get("trial"):
		g.line("试排原来的 %d 人"%archive.total,GOLD,16)
		compare(g,current.trial)
		if current.get("check"):
			g.line("再排第二批 %d 人"%current.check.n,GOLD,16)
			compare(g,current.check)
		g.line("这版开始施行" if current.adopted else "这版未施行",MINT if current.adopted else CORAL,16)
	if selected<7 and current.version:
		g.button(g.body,"查看第 %d 版的规则与代码"%current.version,func():ui.show("学法",0,"文明",current.version))
	if selected<steps.size()-1:
		g.button(g.body,"接着看    "+steps[selected+1].title+"    ›",func():turn(ui,steps[selected+1]),0,2)
	else:
		g.button(g.body,"从仓门口再看一遍",func():turn(ui,steps[0]))
	g.line("九个时刻取自存档。四次模型答复已留存，观看不再计费。",DIM,14)

static func compare(g,experiment):
	var a=experiment.before
	var b=experiment.after
	g.line("死亡 %d → %d 人    空腹 %d → %d 人时"%[a.died,b.died,a.empty,b.empty],LIGHT,16)
	g.line("合计等候 %d → %d 人时   捎粮 %d → %d 次"%[a.wait,b.wait,a.shared,b.shared],DIM,15)

static func results(ui,current):
	var g=ui.g
	var a=current.before
	var b=current.after
	g.line("同一起点，%d 小时以后"%current.h,GOLD,18)
	g.line("左边沿用模型办法，右边由居民接手。两边都有路标，统计开场以来死于饥饿的人。",LIGHT,16)
	for q in [["原队伍",a.cohort,b.cohort],["仓边 22 格",a.near,b.near],["全世界",a.dead,b.dead]]:
		var strip=g.row(g.body)
		g.label(strip,q[0],16,DIM).custom_minimum_size.x=115
		g.label(strip,"%d 人"%q[1],17,LIGHT).custom_minimum_size.x=78
		g.label(strip,"→    %d 人"%q[2],17,MINT if q[2]<q[1] else CORAL)
	g.line("此刻全图仍在挨饿   %d → %d 人"%[a.short,b.short],CORAL if b.short>a.short else MINT,16)
	g.note("人们按路标出发 %d 次，%d 次在目的地领到粮。世界里还有其他聚落，不能把远方的生死都归因于这座仓。"%[b.depart,b.arrivals])
