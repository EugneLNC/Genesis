extends RefCounted

const TRIALS={
	"空仓":"让记忆里的仓实际断粮，保留居民出发时的旧消息。",
	"干渴":"双方从水分 12 开始，其余条件不变。",
	"伤后":"双方的初始生命至多 35，随后按实际遭遇行动。",
	"远行":"双方放下行粮，清去对房舍和野果位置的记忆。"
}

static func actual(g,v):
	if v.get("returned"):
		var e=v.returned
		g.line("转了一圈，又传回发明人",g.GOLD,17)
		g.note("第 %d 时，%s提起这套老办法。发明人认出了来历，保留当时用的 %s。"%[e.t,e.teacher,"本地本能" if e.current=="root" else e.current])
	var tryout=v.get("opportunity")
	if not tryout:return
	g.line("到手的机会　·　共 %d 小时"%tryout.hours,g.GOLD,18)
	g.note("有 %d 次轮到他做选择。另有 %d 小时没排到，%d 小时在休息或忙别的事。"%[tryout.offered,tryout.skipped,tryout.missed])
	g.line("照做 %d    放手 %d    改主意 %d    受阻 %d"%[tryout.used,tryout.delegated,tryout.overruled,tryout.failed],g.MINT,15)
	if tryout.get("firstUse")!=null:g.note("第 %d 时第一次实际采用。"%tryout.firstUse)
	if tryout.get("status"):g.note(tryout.status)

static func verdict(g,b):
	g.line("他也会改掉自己的判断标准",g.GOLD,18)
	if b.get("origin"):g.note("带着自己在 "+str(b.origin)+" 时留下的判断记录，再试这套办法。")
	for e in b.edits.slice(-3):
		g.note("第 %d 时，%s。原来会%s，现在会%s。"%[e.end,e.cause,e.before.action,e.after.action])
	g.line("记住 %d 段亲历    改判 %d 种处境"%[b.observed,b.changed],g.MINT,15)
	for s in b.clauses.slice(0,2):
		g.note("亲历 %d 次。遇到%s，选择%s，用“%s”复试。"%[s.support,s.when,s.action,s.test])
	if b.tests.is_empty():
		g.note("此后还没遇到能验证这次改判的经历。")
	else:
		var old=0
		var new_count=0
		for x in b.tests:
			old+=int(x.before)
			new_count+=int(x.after)
		g.note("后来 %d 次新旧判断不同，和实际后果相符的从 %d 次变为 %d 次。"%[b.tests.size(),old,new_count])
	g.line("从亲历中学习前",g.DIM,15)
	g.entry(b.initial,84,func(_t):pass).editable=false

static func history(g,v):
	actual(g,v)
	if v.get("local") is Dictionary and v.local.get("pupil"):
		var student=v.local.pupil
		g.line("师从 #%d　·　另想办法"%student.teacher,g.GOLD,18)
		g.note("第 %d 时学到 %s，只听到了怎么做。该不该信、以后怎么改，都得自己拿主意。"%[student.since,v.local.from])
		if v.get("lesson") is Dictionary:g.note(v.lesson.get("detail",""))
		if v.get("pupilResult"):g.note(v.pupilResult.why)
	var q=v.get("evaluator")
	if not q:return
	if q.get("synonym"):
		g.note("原稿用了“再想”，按“重想”复核了全部 256 种情况。")
		g.entry(q.synonym,70,func(_t):pass).editable=false
	if q.get("writer"):
		var w=q.writer
		g.line("下次再吃亏，自己怎么改",g.GOLD,18)
		g.note("这段程序能写出 %d 种改法。和上次相比，256 种经历里有 %d 种会换一种应对或选择不动。"%[w.count,w.changed])
		if w.get("attempt"):
			var m=w.attempt
			if m.arm<0:g.line("第 %d 时的困境超出了已有改法，重新试走。"%m.at,g.MINT,16)
			else:g.line("第 %d 时的经历触发了第 %d 种改法。"%[m.at,m.arm+1],g.MINT,16)
			if m.get("why"):g.note("没有换用。"+m.why)
			if m.get("next") and not v.get("exhibit") and not v.get("archive"): g.button(g.body,"查看自修记录   ·   "+m.next,func():g.send("version",{"version":m.next}))
		g.entry(w.code,104,func(_t):pass).editable=false
	if q.get("writerError"):
		g.note("新改法没通过。"+q.writerError.reason)
	if v.get("local") is Dictionary and v.local.get("induce"):
		g.note("这次没有现成的分支。只从自己已经走完的路里找需要例外的时机。")
	elif v.get("local") is Dictionary:
		g.line("从亲历中生成的第一稿" if v.get("writerTrial") else "从亲历中生成的行动分支",g.GOLD,16)
		g.entry(v.local.source,106,func(_t):pass).editable=false
	g.line("怎样判断办法有没有用",g.GOLD,18)
	var changed=int(q.changed)
	var inherited=q.get("inheritance")
	if q.get("error"):
		g.line("新验法没有通过检查，沿用原来的判断。"+q.error,g.GOLD,15)
	elif q.get("unchanged"):
		g.note("这一次保留了此前判断成败的办法。")
	elif changed:
		g.note("和%s相比，256 种可能经历里有 %d 种会换一个判断或试验。"%[inherited if inherited else "最初的验法",changed])
	else:g.note("写法有变。同样的经历仍会得到相同判断。")
	var s=q.sample
	if s.actual:
		g.line("再看第 %d 时那次经历"%s.t,g.LIGHT,16)
		g.line("%s · %s   →   %s · %s"%[s.before.action,s.before.test,s.after.action,s.after.test],g.MINT,15)
	if q.get("judgments"):verdict(g,q.judgments)
	if not q.get("history"):
		g.note("还没有实际采用并观察满 12 小时的记录。")
	for item in q.get("history",[]).slice(-3):
		g.line("第 %d 至 %d 时   %s"%[item.begin,item.end,item.action],g.MINT,16)
		g.note("%s。采用此策略的行动有 %d 次。"%[item.detail,item.used])
		if item.get("miss"):
			g.note("这次复查的是放手时机。没有行动，就不记作学会。")
			if item.get("reconsidered"):g.note("第 %d 时也没能解决短缺。这次他决定再试一条路。"%item.previous)
		if item.get("objection"):g.note(item.objection)
		if item.get("localOnly") and item.get("blocked"):g.note(item.blocked+"。")
		elif item.get("localOnly"):g.note("这次只用自己学会的办法重写，不再付费请求。")
		elif item.get("requested"):
			g.note("已经提请复盘，下次会加试「"+item.test+"」。提出请求还要等候机会和额度。")
		elif item.get("blocked"):g.note("没有另行提请。"+item.blocked+"。")
	if q.get("follow"):
		var y=q.follow
		g.line("放下这个主意之后" if v.get("rollback") else "接下来的一天半",g.GOLD,18)
		var what="还没吃上饭"
		if y.get("meal"):what="第 %d 时又吃到了东西，正在%s"%[y.meal.at,y.meal.act]
		g.note("第 %d 至 %d 时，%s。期间低饱食 %d 小时，累计掉血 %d。"%[y.from,y.through,what,y.low,y.hurt])
		if y.get("done"):g.line(y.done,g.MINT,15)
	if changed:
		g.line("此前怎样复核",g.DIM,15)
		g.entry(q.oldCode,92,func(_t):pass).editable=false
	g.line("这次的复核代码",g.LIGHT,15)
	g.entry(q.code,106,func(_t):pass).editable=false
	if q.get("rejected"):
		g.line("未通过的验法",g.GOLD,15)
		g.entry(q.rejected,94,func(_t):pass).editable=false
