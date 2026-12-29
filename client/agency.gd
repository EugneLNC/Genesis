extends RefCounted

# The player sees shared questions, the history of methods, and actual
# decisions. Private inboxes, minds and pending participant lists stay local.
const GOLD=Color("ffda81")
const INK=Color("faf3e2")
const MINT=Color("86e2c4")
const DIM=Color("aec6d1")
const CORAL=Color("ffb698")

static func open(r,id):
	r.show("学法",0,"群体",int(id))

static func method_button(r,m):
	var mark="  ·  "+("改学法" if m.learnChanged else "添经验" if m.get("exampleChanged") else "已试" if m.starts else "待试") if m.id>1 else ""
	var line="第 %d 稿   %s%s   ›"%[m.id,m.get("label",m.title),mark]
	var b=r.g.button(r.g.body,line,func():open(r,m.id))
	b.clip_text=true
	b.tooltip_text="目前 %d 人采用    ·    %d 次改变选择"%[m.live,m.shifted]

static func report(r,row,notes=[]):
	var g=r.g
	if row.notes.is_empty():return
	var lines=notes if notes else row.get("reading",[])
	if lines:
		for x in lines:
			var by="转述" if x.retold else "亲历"
			g.line("%s   ·   %s   %s"%[by,x.topic,x.heading],GOLD if x.retold else MINT,16)
			g.line(x.body,INK,16)
	else:
		g.line("当时只留下了简短的说法，缺少能核对的经过。",DIM,15)
	var tools=g.row(g.body)
	var originals=g.col(g.body,5)
	originals.visible=false
	var expand=r.small(tools,"看当时的记录  ▾",func():originals.visible=not originals.visible,0,0)
	originals.visibility_changed.connect(func():
		if is_instance_valid(expand):expand.text="收起记录  ▴" if originals.visible else "看当时的记录  ▾")
	for n in row.notes:
		g.label(originals,n.question,16,GOLD,true)
		g.label(originals,n.report,15,INK,true)
	r.step_button(row.t,row.p,"见面处   "+r.address(row.p))

static func read(r,a):
	var g=r.g
	if r.chosen:
		if a.get("selected"):
			detail(r,a.selected,a)
		else:
			g.line("这份旧稿已无人持有。",DIM)
			r.small(g.body,"‹  返回群体",func():open(r,0))
		return
	archive(r,a)

static func archive(r,a):
	var g=r.g
	var c=a.counts
	g.line("他们在学什么",GOLD,21)
	if not c.met:
		g.note("大家从「%s」出发。有人愿意谈起自己的见闻，还要碰上同样愿意交流的人，才有机会一起改写办法。"%a.base)
	elif not c.starts:
		g.note("%d 次会面，写下 %d 份新办法。还没有人试用。"%[c.met,c.writes])
	else:
		g.note("%d 位居民中，%d 人正在用衍生办法。\n沿着师承往回看，最深一支传了 %d 代。"%[a.people,a.practiced,a.depth])
	g.line("%d 份见闻    %d 次会面    %d 份新稿"%[c.reports,c.met,c.writes],MINT,16)
	g.line("添经验 %d 份    改判断 %d 份    改学法 %d 份"%[c.get("cases",0),c.get("branches",0),c.learns],INK,15)
	g.line("一份稿可能同时改判断和学法。试过 %d 次，退回 %d 次。"%[c.starts,c.drops],DIM,14)
	if c.paired:
		g.line("相同见闻，%d 次对照中有 %d 次选择不同。"%[c.paired,c.distinct],DIM,15)
	var focus=null
	for m in a.methods:
		if m.shifted:
			focus=m
			break
	if focus:
		g.button(g.body,"第 %d 稿改变了什么    ›"%focus.id,func():open(r,focus.id),0,2)
	elif a.methods.size()>1:
		method_button(r,a.methods[0])
	if a.get("meeting"):
		g.line("%s    ·    %d 人碰面"%[g.book.stamp(a.meeting.t),a.meeting.size],GOLD,18)
		report(r,a.meeting)
	g.line("传授与继承",GOLD,18)
	g.line("成功传信 %d 次，随信递出办法 %d 次。家人留下 %d 份，孩子接受了 %d 份。"%[c.signals,c.shared,c.carried,c.inherit],INK)
	g.line("居民收到 %d 次提议，点头 %d 次。点头后，还得在下一次思考时试用。"%[c.offers,c.accepted])
	g.line("共同研究",GOLD,18)
	g.line("本地学习免费。外部模型收到共研请求后，只根据大家公开的记录提出建议。")
	g.line("已发起 %d 次    已收到 %d 次答复"%[c.requests,c.answers],MINT)
	if a.get("answer"):g.note("第 %d 时   %s"%[a.answer.t,a.answer.result])
	if not g.past:
		r.small(g.body,"外部 AI 及费用    ›",func():r.show("学法",0,"AI"))
	if c.invalid or c.errors:
		g.line("试运行未通过 %d 次，实际思考异常 %d 次。出现异常时继续原来的行动。"%[c.invalid,c.errors],CORAL,15)
	g.line("办法从哪里来",GOLD,18)
	g.line("从新到旧，点开看当时的见闻和试用结果。")
	for m in a.methods:method_button(r,m)
	if c.forgotten:g.line("另有 %d 份长期无人持有的旧稿已离开手册。"%c.forgotten)

static func difference(r,d,title):
	if not d:return
	var g=r.g
	g.line(title+"   ·   第 %d 行起"%d.at,GOLD,18)
	if d.before:
		g.line("此前",CORAL,15)
		g.entry(d.before,100,func(_s):pass).editable=false
	if d.after:
		g.line("改成",MINT,15)
		g.entry(d.after,118,func(_s):pass).editable=false

static func detail(r,m,a):
	var g=r.g
	var v=m.get("reading",{})
	var back=g.row(g.body)
	r.small(back,"‹  全部手稿",func():g.lessons.switch(g,"editions"),134,0)
	if m.parent and m.get("from"):r.small(back,"翻到第 %d 稿"%m.parent,func():open(r,m.parent),150,0)
	g.line("第 %d 稿    %s"%[m.id,v.get("title",m.title)],GOLD,20)
	var children=a.methods.filter(func(row):return row.parent==m.id)
	var later=children.filter(func(row):return row.live>0)
	var held="现在 %d 人持有"%m.live if m.live else "已没人拿着这一稿"
	g.line("%s    ·    %s"%[g.book.stamp(m.t),held],MINT,16)
	if not m.live and later:
		var copies=0
		for k in later:copies+=int(k.live)
		g.line("后来又写出 %d 稿，其中 %d 稿还在 %d 人手里。"%[children.size(),later.size(),copies],DIM,15)
	if v:g.line(v.source,INK)
	if m.get("model"):g.line("%s   ·   估算 ¥%.6f"%[m.model.name,m.model.cost],DIM,15)
	if m.id==1 or (m.get("model") and not v.get("inherited")):
		g.line("起初的想法" if m.id==1 else "回信里的提议",DIM,15)
		g.note(m.idea)
	if m.id>1:
		if v.get("changes"):
			var title="和第 %d 稿比，结果如何？"%m.parent
			g.line(title,GOLD,18)
			if v.get("example"):
				var x=v.example
				g.note(x.text)
				if r.has_hour(x.t):r.small(g.body,"回到现场   ·   "+g.book.stamp(x.t)+"    ›",func():r.moment(x.t,x.p),0,0)
			for line in v.changes:g.line(line,MINT,16)
			if v.failed:g.line("另有 %d 次未能对照。"%v.failed,CORAL,15)
			g.line("两份手稿看到的线索相同。旧稿只试算，这一稿实际用过。",DIM,14)
		elif m.starts or m.uses or m.get("results",{}).get("n"):
			g.line("有人试过这份办法。还没有它和上一稿在同样处境下的对照。",MINT,16)
		else:g.line("还没人拿这份办法做过事。",DIM)
		if m.get("error"):g.line("第 %d 时中止    %s"%[m.error.t,m.error.why],CORAL,15)
		if not m.live and later:
			var usable=later.filter(func(row):return row.starts>0)
			var target=usable[0] if usable else later[0]
			r.small(g.body,"接着读第 %d 稿   ·   %s    ›"%[target.id,target.label],func():open(r,target.id),0,0)
		if m.get("canSend") and g.wind.eligible(g):
			r.small(g.body,"借风传出这份手稿    ›",func():g.wind.open(g,m.id),0,2)
	r.small(g.body,"看原文与代码    ›",func():original(r,m),0,0)
	if m.get("evidence"):
		g.line("碰面时谈起了什么？",GOLD,18)
		report(r,m.evidence,v.get("notes",[]))
	if m.id>1:
		g.line("从别的办法换过来时",GOLD,18)
		g.line("接受 %d 次    开始试用 %d 次    退回 %d 次"%[m.accepted,m.starts,m.drops],INK,15)
		if m.paired:
			g.line("各人和自己换稿前的做法比。%d 次对照里，有 %d 次选择不同。"%[m.paired,m.distinct])
		if m.get("first"):
			var k=m.first
			var what="行动没变，换了目标" if k.get("redirected",false) else "改选了「"+k.after+"」"
			g.note("%s，用原先手里的第 %d 稿会选「%s」。翻到这份手稿后，%s。"%[g.book.stamp(k.t),k.from,k.before,what])
			if r.has_hour(k.t):r.small(g.body,"回看这次决定   ›",func():r.moment(k.t,k.get("p")))
		if m.paired:g.line("每人最多看最初六次判断。换稿前各人手里的稿子，可能和写这份时参考的稿子不同。",DIM,14)
	if children:
		g.line("后来又有人接着写",GOLD,18)
		for child in children:method_button(r,child)
	r.small(g.body,"‹  全部手稿",func():g.lessons.switch(g,"editions"))

static func original(r,m):
	var g=r.g
	g.lessons.top(g)
	r.small(g.body,"‹  回到第 %d 稿"%m.id,func():g.lessons.paint(g))
	g.line("第 %d 稿    %s"%[m.id,m.title],GOLD,20)
	var inherited=m.get("reading",{}).get("inherited")
	g.line("沿用上一稿的说明" if inherited else "当时留下的说明",DIM,15)
	g.note(m.idea)
	difference(r,m.get("changes"),"行动判断如何改")
	difference(r,m.get("lesson"),"学习方法如何改")
	g.line("决策程序",GOLD,18)
	g.entry(m.code,194,func(_s):pass).editable=false
	g.line("学习程序",GOLD,18)
	g.entry(m.learn,165,func(_s):pass).editable=false
	r.small(g.body,"‹  回到第 %d 稿"%m.id,func():g.lessons.paint(g))
