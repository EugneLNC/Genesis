extends RefCounted

const NAMES={"粮":"谢仓礼","渡":"守渡礼","灯":"传灯礼"}
const LIGHT=Color("fff5dc")
const MINT=Color("87e2c2")
const DIM=Color("b1c9d2")
const GOLD=Color("ffda81")

static func testimony(ui,x):
	var hours=[]
	for p in x.practice:hours.append(str(int(p.t)))
	var mentor=x.get("teacher")
	var origin="听"+ui.actor_name(mentor.id)+"讲过后，" if mentor else ""
	return "%s%s在第 %s 时，三次搁下手里的活，行%s。"%[ui.actor_name(x.id),origin,"、".join(hours),NAMES[x.kName]]

static func text(ui,parent,s,ink=DIM):
	ui.g.label(parent,s,15,ink,true)

static func link(ui,row,s,t,p):
	if ui.has_hour(t):
		ui.small(row,s,func():ui.moment(t,p),0,0)
	else:
		ui.small(row,"定位"+s,func():ui.visit(p),0,0)

static func witness(ui,parent,x):
	var a=x.source
	var what=str(a.what)
	if a.k=="粮":
		if a.get("wait",0)>0:what="排了 %d 小时队才%s"%[a.wait,a.what]
		elif a.get("prior")!=null:what="又来公仓"+a.what
	text(ui,parent,"第 %d 时，%s%s，后来在公仓旁行起%s。"%[a.t,ui.actor_name(a.who),what,NAMES[x.kName]],LIGHT)
	text(ui,parent,testimony(ui,x),MINT)
	var jobs=[]
	for q in x.practice:jobs.append(q.work)
	text(ui,parent,"三次各让出一小时，依次搁下"+"、".join(jobs)+"。")
	var row=ui.g.row(parent)
	link(ui,row,"缘起",a.t,a.p)
	for i in x.practice.size():
		var q=x.practice[i]
		link(ui,row,["初次","再次","三次"][i],q.t,q.p)

static func revision(ui,parent,v):
	var fails=[]
	for q in v.failures:
		fails.append("第 %d 时%s说“%s”"%[q.t,ui.actor_name(q.listener),q.answer])
	text(ui,parent,"、".join(fails)+"。")
	text(ui,parent,"第 %d 时，%s的邀约从“%s”改为“%s”。"%[v.t,NAMES[v.k],v.prior,v.next],LIGHT)
	text(ui,parent,"改后谈过 %d 次，%d 人次愿再想想，后来有 %d 人次亲自行礼。"%[v.attempts,v.agreed,v.returned])
	if v.get("ended"):text(ui,parent,v.reason+"，已撤回。",GOLD)
	var row=ui.g.row(parent)
	for i in v.failures.size():
		var q=v.failures[i]
		link(ui,row,"第 %d 时谢绝"%q.t,q.t,q.p)

static func details(ui,parent,f):
	text(ui,parent,"同一时代三次行礼，每次相隔至少 48 小时。超过 144 小时没再来，暂时除名。神祭与民礼按人合计，只有神祭会给神明带来追随者。")
	if f.hours==0:
		text(ui,parent,"本地还没有人腾出工夫行民礼。公仓往来、过桥或重温家乡的河灯节，都可能让人想出新礼俗。")
		return
	text(ui,parent,"历来行礼 %d 次，讲述 %d 次，听者主动发问 %d 次。双方合计 %d 人时。"%[f.rites,f.declined+f.accepted,f.listeners,f.hours],LIGHT)
	if f.get("proof"):
		witness(ui,parent,f.proof)
	elif f.receipts.size():
		var e=f.receipts.back()
		var how="行%s，本时代已做过 %d 次"%[e.action,e.get("n",0)]
		if e.get("listener"):how=e.action+"，"+ui.actor_name(e.listener)+"回答“"+e.answer+"”"
		text(ui,parent,"第 %d 时，%s放下%s，%s。"%[e.t,ui.actor_name(e.by),e.work,how],MINT)
		link(ui,parent,"看这次相遇" if e.get("listener") else "看这次行礼",e.t,e.p)
	if f.versions.size():
		var v=f.versions.front()
		for q in f.versions:
			if q.returned>0:v=q
		revision(ui,parent,v)
		if f.versions.back().id!=v.id:
			var last=f.versions.back()
			text(ui,parent,"后来第 %d 时，%s改为“%s”。%s"%[last.t,NAMES[last.k],last.next,last.reason+"，已撤回。" if last.get("ended") else "仍在尝试。"])
	if f.get("student"):
		var p=f.student
		var a=p.teacher
		var meet="放下"+a.question+"，主动去问" if a.get("question") else "听"
		text(ui,parent,"第 %d 时，%s%s%s。第 %d 时，自己停下%s，行了一回%s。"%[a.t,ui.actor_name(p.by),meet,ui.actor_name(a.id),p.t,p.work,NAMES[p.k]],MINT)
		var row=ui.g.row(parent)
		link(ui,row,"看当面交谈",a.t,a.p)
		link(ui,row,"看后来行礼",p.t,p.p)

static func show(ui,c):
	if not c.has("lay"):return
	var f=c.lay
	var row=ui.g.row(ui.g.body)
	var pane=ui.g.col(ui.g.body)
	pane.hide()
	var title="信俗来历   ·   民礼 %d 人   神祭 %d 人"%[f.devout,f.divine]
	ui.small(row,title+"   ﹀",func():
		if pane.get_child_count()==0:details(ui,pane,f)
		pane.visible=not pane.visible
		row.get_child(0).text=title+("   ︿" if pane.visible else "   ﹀")
	,0,0)
