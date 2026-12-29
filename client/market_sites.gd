extends RefCounted

# Runs only when an observer opens the market ledger. The draw call gets two
# already chosen map points, never a scan of the whole world or all villagers.
const GOODS={"stock":"粮","wood":"木","stone":"石"}
const SITES={"plot":"空地","wood":"树木","stone":"石料"}
const INK=Color("122437")
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const CORAL=Color("ffad8d")

static func enter(ui,c):
	ui.focus_clan=int(c.id)
	ui.visit(c.p)
	ui.show("营造",0,"商路",1)

static func entry(ui,c):
	if c.get("attainment"):
		ui.small(ui.g.body,"看"+c.name+"靠什么立足  ›",func():enter(ui,c),0,2)

static func bundle(v):
	var parts=[]
	for k in GOODS:
		if v.get(k,0)>0:parts.append("%d%s"%[v[k],GOODS[k]])
	return "、".join(parts)

static func stock_line(a):
	var grain=a.stock.stock
	var reserve=a.floor.stock
	if grain<reserve:return "主仓有 %d 粮，离留用底线还差 %d 份。"%[grain,reserve-grain]
	var gap=bundle(a.gap)
	return "留用 %d 粮后还余 %d。%s"%[reserve,grain-reserve,("备货还缺"+gap+"。") if gap else "三样货都已备足。"]

static func select_village(ui,s):
	var g=ui.g
	var pick=0
	var selector=g.put(g.body,OptionButton.new())
	selector.add_theme_stylebox_override("normal",g.style("26445a","53778c",8,8))
	for i in s.places.size():
		var a=s.places[i]
		selector.add_item(a.name+"    ·    "+ui.address(a.p))
		if a.id==ui.focus_clan:pick=i
	selector.select(pick)
	selector.item_selected.connect(func(i):enter(ui,s.places[i]))
	var selected=s.places[pick]
	if ui.focus_clan and ui.focus_clan!=selected.id:
		g.line("原聚落没有可查的主仓，现显示"+selected.name+"的账。",DIM,14)
	return selected

static func point(ui,s,p,caption):
	s.erase("highlight")
	s.locator={ "p":p, "label":caption }
	ui.visit(p)
	ui.g.queue_redraw()

static func route(ui,s,row):
	s.highlight=row.m
	var path=row.path
	var center=path[path.size()>>1] if path else row.home
	s.locator={"p":center,"label":"#%d 途经"%row.m}
	ui.visit(center)
	ui.g.queue_redraw()

static func survey(ui,s,a):
	var g=ui.g
	var d=a.site.terrain
	if not d:
		g.line("这份记录缺少地形资料，无法核对仓边资源。",DIM,15)
		return
	var r=g.row(g.body,4)
	var plot=d.spots.get("plot")
	if plot:
		g.line("仓边 %d 格内，%s这块空地本季地形加成 %+.0f。"%[d.radius,plot.land,plot.bonus],LIGHT,15)
	else:g.line("仓边 %d 格内没找到空着的农用地。"%d.radius,DIM,15)
	for k in SITES:
		var cell=d.spots.get(k)
		var text=SITES[k]+" %d"%(cell.n if cell else 0)
		if not cell:
			g.label(r,text,15,DIM)
			continue
		var caption=cell.land+" · "+SITES[k]
		if k=="plot":caption+=" %+.0f"%cell.bonus
		elif cell.bonus>0:caption+=" · 采集进度 +%.1f"%cell.bonus
		ui.small(r,text,func():point(ui,s,cell.p,caption),98,0)
	g.line("点数字定位。按横竖步数统计，不保证可达或归本村所有。",DIM,14)

static func recent(ui,s,a):
	var g=ui.g
	var latest=null
	for k in GOODS:
		var h=a.site.harvest.get(k)
		if h and (not latest or h.t>latest.t):latest={"t":h.t,"land":h.land,"p":h.p,"n":h.qty,"k":k}
	if not latest:
		g.line("近 96 时仓边没有采收记录。地形潜力还不能当作收获。",DIM,15)
		return
	g.line("近 96 时采得 "+bundle(a.units)+"。只算仓边六格内最近 32 笔，未必交仓。",LIGHT,15)
	var caption="第 %d 时    %s采得 %d%s"%[latest.t,latest.land,latest.n,GOODS[latest.k]]
	ui.small(g.body,caption+"  ›",func():point(ui,s,latest.p,caption),0,0)

static func procedure(ui,before,after,topic):
	if not after:return
	var g=ui.g
	var line=g.row(g.body,4)
	var label=g.line("原先\n"+(before if before else "没有附加安排")+"\n\n后来\n"+after,DIM,14)
	if label is Label:
		label.visible=false
		ui.small(line,"展开或收起"+topic+"程序",func():label.visible=not label.visible,0,0)

static func changed_route(ui,s,x):
	var g=ui.g
	var branch=x.action=="另仓装车"
	var who=x.get("name","商队")
	g.line("%s  #%d   ·   %s"%[who,x.m,"改去分仓领货" if branch else "换个柜台议价"],GOLD,16)
	var reason="没能在主仓领到货" if branch else x.why
	var why="第 %d 时，#%d %s。"%[x.proofTime,x.proof,reason]
	if branch:
		why+="%s 在第 %d 时见到分仓有 %d %s，第 %d 时把消息带回。"%[x.get("witness","乡亲"),x.seen,x.proofQty,GOODS[x.payment],x.heard]
	else:
		why+="带着 #%d 的价单，去%s的另一座仓。"%[x.next.proof,ui.clan(x.to)]
	g.line(why,LIGHT,15)
	var sign="支持 %d，反对 %d。预计这趟结余 %+.2f。"%[x.support,x.opposed,x.next.net]
	g.line(sign,DIM,14)
	var settled=x.get("result")
	if settled:
		var actual="第 %d 时回仓，带回 %d%s。花 %d 人时、%d 干粮，按当时估价结余 %+.2f。"%[settled.t,settled.got,GOODS[x.want],settled.hours,settled.food,settled.net]
		g.line(actual,MINT if settled.net>0 else CORAL,15)
	elif x.get("status"):g.line("这趟%s，没有到货凭据。"%x.status,CORAL,15)
	elif x.get("confirmed"):g.line("第 %d 时装了 %d%s，还没交回回执。"%[x.confirmed.t,x.confirmed.qty,GOODS[x.payment]],DIM,14)
	else:g.line("已经改议，还没有领货凭据。",DIM,14)
	var r=g.row(g.body,4)
	if branch:ui.small(r,"看分仓",func():point(ui,s,x.load,"#%d 装货处"%x.m),98,0)
	else:ui.small(r,"原柜台",func():point(ui,s,x.previous.p,"#%d 原议柜台"%x.m),98,0)
	ui.small(r,"去议价处",func():point(ui,s,x.p,"#%d 议价处"%x.m),110,0)
	if ui.has_hour(x.t):ui.small(r,"回看改议",func():ui.moment(x.t,x.home),110,0)
	procedure(ui,x.get("before"),x.get("after"),"改议")

static func sign_office(ui,s,x):
	var g=ui.g
	g.line("为何 #%d 仓里有粮却领不到？"%x.m,GOLD,16)
	g.line("第 %d 时，仓里有 %d 粮，要留 %d 粮。掌仓人%s也在商队，不能给自己签字。"%[x.t,x.stock,x.kept,x.name],LIGHT,15)
	if x.v:
		g.line("这次白跑后，商队改了分工。下次掌仓人愿意出发，也请他留下批粮。",MINT,15)
		procedure(ui,x.get("before"),x.get("after"),"分工")
	if x.get("scout"):
		var scout=x.scout
		g.line("第 %d 时，#%d 留下%s，%s先去探路。这次没有带货。"%[scout.t,scout.m,scout.clerk,scout.name],DIM,14)
	var follow=x.get("next")
	if follow:
		g.line("第 %d 时，#%d 由%s带队，掌仓人%s留下。"%[follow.t,follow.m,follow.name,follow.clerk],LIGHT,15)
		if follow.get("loaded"):
			var phrase="留下批了" if follow.loaded.signed else "商队领走"
			if follow.loaded.signed:phrase=follow.clerk+phrase
			var actual="%s %d %s。"%[phrase,follow.loaded.n,GOODS[follow.payment]]
			if follow.get("returned"):
				var y=follow.returned
				actual+="第 %d 时带回 %d %s，共用 %d 人时。"%[y.t,y.got,GOODS[follow.want],y.hours]
			else:actual+="还没有回执。"
			g.line(actual,DIM,14)
		elif follow.get("refused"):g.line(follow.refused,CORAL,14)
	elif x.v:g.line("还没有运货的队伍实际采用这项分工。",DIM,14)
	var r=g.row(g.body,4)
	if ui.has_hour(x.t):ui.small(r,"看领粮受阻",func():ui.moment(x.t,x.at),128,0)
	else:ui.small(r,"定位粮仓",func():point(ui,s,x.at,"#%d 受阻处"%x.m),120,0)
	if follow and ui.has_hour(follow.t):
		ui.small(r,"看后来分工",func():ui.moment(follow.t,x.home),128,0)

static func account(ui,s,a):
	var g=ui.g
	var sale=a.site.turn
	var trip=a.site.shipment
	if not trip and not sale:
		g.line("最近 12 笔商队回执里，暂无这座仓发出的货。",DIM,15)
		return
	if trip:
		for row in s.rows:
			if row.m!=trip.m:continue
			g.line("第 %d 时    #%d 去%s    花了 %d 人时"%[row.t,row.m,ui.clan(row.to),row.hours],GOLD,16)
			if row.got:
				g.line("带出 %d%s，退回 %d，换回 %d%s。净用干粮 %d。"%[row.sent,GOODS[row.payment],row.returned,row.got,GOODS[row.want],row.rations],LIGHT,15)
				var z=trip.get("receipt")
				if z:
					var when=("第 %d 时起用了 %d 份"%[z.first,z.used]) if z.used else "还没有用货凭据"
					g.line("%s，仍在仓 %d，经济计分量 %d。"%[when,z.held,z.eligible],MINT,15)
				else:g.line("可查入仓量，缺少这批货的领用记录。",DIM,14)
			else:g.line("%s。%s"%[row.status,row.report],CORAL,15)
			var r=g.row(g.body,4)
			if row.path:ui.small(r,"追这条路",func():route(ui,s,row),124,0)
			if ui.has_hour(row.t):ui.small(r,"回看结单",func():ui.moment(row.t,row.home),124,0)
			break
	if sale:
		var balance="估计余" if sale.late else "结余"
		var result="%s %+.2f"%[balance,sale.profit]
		g.line("第 %d 时    #%d 转卖    %s"%[sale.t,sale.m,result],MINT if sale.profit>0 else CORAL,16)
		if sale.get("plan")!=null:
			g.line("原想收 %d%s，预估 %+.2f。带回 %d%s。"%[sale.expected,GOODS[sale.payment],sale.plan,sale.received,GOODS[sale.payment]],LIGHT,15)
		g.line("按接单时本地估值，回货 %.2f，扣进货 %.2f、工时 %.2f 和干粮 %.2f。"%[sale.income,sale.price,sale.workCost,sale.foodCost],LIGHT,15)
		if sale.late:g.line("没有按时回报，按领出的货估损。",CORAL,14)
		if sale.get("pathTo")!=null:
			ui.small(g.body,"看接货方"+ui.clan(sale.client),func():point(ui,s,sale.pathTo,ui.clan(sale.client)+" · 转卖约定地"),0,0)

static func show(ui,s):
	if not s.places or not s.places[0].has("site"):return null
	var a=select_village(ui,s)
	var g=ui.g
	s.homeMarker={"p":a.p,"name":a.name}
	g.line(stock_line(a),CORAL if a.stock.stock<a.floor.stock else MINT,16)
	survey(ui,s,a)
	recent(ui,s,a)
	var r=g.row(g.body,4)
	ui.small(r,"回主仓",func():point(ui,s,a.p,a.name+"主仓"),93,0)
	ui.small(r,"查选中地块",func():inspect(ui,s),115,0)
	ui.small(r,"看竞逐",func():compete(ui,a),93,0)
	if a.get("terminal"):changed_route(ui,s,a.terminal)
	if a.get("office"):sign_office(ui,s,a.office)
	account(ui,s,a)
	g.line("再看这座仓的明细",GOLD,17)
	return a

static func compete(ui,a):
	ui.focus_clan=int(a.id)
	ui.show("竞逐")

static func inspect(ui,s):
	var p=s.get("locator",s.homeMarker).p
	ui.visit(p)
	ui.show("地块")

static func pin(g,p,text,tone,taken):
	var at=g.screen(int(p))
	if not g.get_viewport_rect().has_point(at):return
	var size=clampf(g.zoom*7,7,26)
	g.draw_arc(at,size,0,TAU,28,INK,5)
	g.draw_arc(at,size,0,TAU,28,tone,2)
	g.map_tag(at-Vector2(0,36),text,tone,taken)

static func draw(ui,s):
	if not s.has("homeMarker") or s.has("highlight"):return false
	var home=s.homeMarker
	var seen=[]
	var tag=s.get("locator")
	if tag:pin(ui.g,tag.p,tag.label,GOLD,seen)
	if not tag or tag.p!=home.p:pin(ui.g,home.p,home.name+"主仓",MINT,seen)
	return true
