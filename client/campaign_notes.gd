extends RefCounted

const GOLD=Color("ffda81")
const DIM=Color("b1c9d2")
const MINT=Color("87e2c2")
const CORAL=Color("ffb099")

static func show_council(ui,desk):
	if not desk.get("amendments") and not desk.get("overdue"):
		return
	var g=ui.g
	g.line("军议怎样改令",GOLD,18)
	g.line("先复查本地回报，再看新队是否用上改法。核实仓情或送到军粮都算进展，能否守住还要另看。",DIM,14)
	for item in desk.amendments.slice(0,3):
		var rule=item.edit
		g.line("%s  ·  第 %d 时  ·  %s"%[ui.clan(item.from),item.t,rule.name],GOLD,16)
		for example in rule.samples.slice(-3):
			g.line("#%d 去往%s    %d 时    %s"%[example.id,ui.clan(example.to),example.t,example.what],DIM,14)
		var action="暂停 #%d 这条分工"%rule.cut if rule.get("cut") else "、".join(rule.add)
		g.line("遇到%s，%s。"%[rule.when,action],MINT,15)
		g.line("比较 %d 种条件，排除 %d 种与旧回报冲突的写法。九项判断的 512 种组合中，%d 种会改变分工。"%[rule.tried,rule.blocked,rule.changed],DIM,14)
		if item.follow.is_empty():
			g.line("还没有可以核对的试行。",DIM,14)
		for trial in item.follow.slice(0,2):
			var where="换了目标" if trial.transfer else "原目标"
			var outcome=trial.get("result","等候回报")
			var food="    主队领粮 %d"%trial.grain if trial.has("grain") else ""
			g.line("军令 #%d  ·  %s #%d 去往%s（%s）    %s%s"%[trial.version,trial.kind,trial.id,ui.clan(trial.to),where,outcome,food],CORAL if outcome=="到期未报" else DIM,14)
			if trial.has("used") and not trial.used:
				g.line("军令有变，回报里没有看到新增分工实际用上。",DIM,14)
		var bar=g.row(g.body,5)
		ui.small(bar,"军令 #%d"%item.id,func():ui.show("学法",0,"队伍",item.id),0,2)
		if ui.has_hour(item.t):
			ui.small(bar,"复核时刻",func():ui.moment(item.t),0,0)
		if item.follow and ui.has_hour(item.follow[0].at):
			ui.small(bar,"试行时刻",func():ui.moment(item.follow[0].at),0,0)
	if desk.get("overdue"):
		var missed=[]
		for order in desk.overdue:
			missed.append("%s #%d"%[ui.clan(order.from),order.id])
		g.line("逾期未报    "+"、".join(missed)+"。无人带信，未据此判断伤亡或远方仓情。",CORAL,14)

static func show_notes(ui,d):
	show_council(ui,d.get("armyDesk",{}))
	var rows=[]
	for row in d.get("campaigns",d.get("teams",[])):
		if row.get("campaign"):
			rows.append(row)
	if rows.is_empty():
		return
	var g=ui.g
	g.line("行军复盘",GOLD,18)
	g.line("看哪次失利促成了改法，再核对下一队怎么走、用了多少粮。",DIM,14)
	for row in rows.slice(0,3):
		var c=row.campaign
		g.line("%s  ·  %s #%d    %d 时"%[ui.clan(row.from),row.kind,row.id,row.t],GOLD,16)
		if c.get("trial"):
			var term="在另一个目标试行" if c.trial.transfer else "试行"
			g.line("%s军议 #%d    增加%s"%[term,c.trial.source,"、".join(c.trial.added)],MINT,15)
		if c.get("origins"):
			var methods=[]
			for source in c.origins:
				methods.append("%s（#%d）"%[source.k,source.id])
			g.line("采用的办法与依据   "+"、".join(methods),MINT,15)
		if c.get("route"):
			var r=c.route
			var trace="沿用 #%d 的脚程"%r.source if r.get("source") else "按眼前地形估算"
			g.line("%s    直距 %d 格    预计单程 %d 时"%[trace,r.distance,r.hours],DIM,14)
		if c.get("arrival"):
			g.line("实际单程 %d 时，含跋涉 %d 时、排队 %d 时。"%[c.arrival-c.left,c.get("rest",0),c.get("queue",0)],DIM,14)
		if c.has("packed"):
			g.line("主队领粮 %d    途中分食 %d    驻地用粮 %d    退仓 %d"%[c.packed,c.get("meals",0),c.get("posted",0),c.get("refund",0)],DIM,14)
		if c.get("watch"):
			var post=c.watch
			var place=ui.address(int(post.p))+"  " if post.has("p") else ""
			g.line("粮道    "+place+post.state,DIM,14)
		if c.get("firstTurn"):
			var mark=c.firstTurn
			g.line("第 %d 时参考 #%d 的草图，原先想往 %s，实际走到了 %s 的%s。"%[mark.t,mark.source,ui.address(int(mark.old)),ui.address(int(mark.next)),mark.terrain],MINT,14)
			ui.step_button(mark.t,mark.next,"定位改路处")
		elif c.get("orders",[]).has("借道") and c.get("left"):
			g.line("军令有「借道」，没有记录到因此换路。",DIM,14)
		if c.get("position") and not c.get("screen"):
			var spot=c.position
			g.line("第 %d 时，%s就位于%s，地形掩护 %d%%。"%[spot.t,ui.actor_name(spot.by),spot.terrain,spot.guard],DIM,14)
			ui.step_button(spot.t,spot.p,"定位掩护处")
		var hit=c.get("screen",c.get("blow"))
		if hit:
			var person="同伴借地形掩护" if c.get("screen") else "仓前交锋"
			g.line("%s    第 %d 时，%s在%s损失 %d 点体力。"%[person,hit.t,ui.actor_name(hit.by),hit.terrain,hit.hurt],DIM,14)
			ui.step_button(hit.t,hit.p,"定位交锋处")
		if c.get("action"):
			g.line(c.action,MINT,15)
		if c.get("lesson"):
			g.line(c.lesson,CORAL,15)
		var bar=g.row(g.body,5)
		if c.get("basisAt")!=null and ui.has_hour(c.basisAt):
			ui.small(bar,"复盘时刻",func():ui.moment(c.basisAt),0,0)
		if ui.has_hour(row.at):
			ui.small(bar,"这次集结",func():ui.moment(row.at),0,0)
		if row.get("revision"):
			ui.small(bar,"看改法 #%d"%row.revision,func():ui.show("学法",0,"队伍",row.revision),0,2)
