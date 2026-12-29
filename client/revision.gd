extends RefCounted

# Three columns share the same starting situation. Do not conflate a
# counterfactual trial with an observation from the running village.
static func history(g,v):
	var trial=v.get("revisionTrial")
	if not trial:return
	var linked=trial.get("from","")
	if linked:
		g.line("自行改写    ·    "+linked+" → "+v.v,g.MINT,17)
	else:
		g.line("从失败中找例外",g.GOLD,17)
	g.note("遇到「"+trial.lesson.when+"」先用老办法。已经出发了，仍把手上的事做完。")
	if trial.has("results"):
		g.line("危险时数      原策略  →  草稿  →  修订",g.DIM,15)
		for i in mini(trial.samples.size(),trial.results.size()):
			var s=trial.samples[i]
			var h=trial.results[i]
			var metric="danger"
			var title=s.name
			if s.danger[0]==s.danger[1] and h.danger[1]==s.danger[0]:
				for field in ["hours","low","grain","work"]:
					if s[field][0]!=s[field][1] or h[field][1]!=s[field][0]:
						metric=field
						title+="  ·  "+{"hours":"存活","low":"挨饿","work":"木石","grain":"入仓"}[field]
						break
			var tone=g.MINT if h.gain or s.loss and not h.loss else (g.GOLD if h.loss else g.DIM)
			g.line("%s      %d   →   %d   →   %d"%[title,s[metric][0],s[metric][1],h[metric][1]],tone,15)
	if trial.get("rejected"):g.note("修订未过关   ·   "+trial.rejected)
	elif trial.has("control"):
		var c=trial.control
		g.line("留出复试    %d → %d 小时处于危险"%[c.danger[0],c.danger[1]],g.LIGHT,15)
		g.line("试验都在副本里进行。留出的那场没有参与改写。",g.DIM,15)

static func omissions(g,test):
	if not test:return
	g.line("如果只改一步",g.GOLD,17)
	g.note("在这段经历里，挑了 %d 次决定，各自单独交回本能，再看走完同一段路会怎样。"%int(test.queried))
	var hits=0
	var harm=0
	for sample in test.trials:
		if sample.get("loss",false):harm+=1
		if not sample.get("win",false):continue
		var r=sample.result
		if sample.group:
			g.note("只改一步没拉开差距。再试着把这 %d 次都交回本能，结尾生命 %d，危险 %d 小时。"%[sample.turns.size(),r.hp,r.danger])
		else:
			g.line("第 %d 时　%s → %s"%[sample.turns[0],sample.old,sample.instead],g.MINT,16)
			g.line("结尾生命 %d　危险 %d 时　受伤 %d 点"%[r.hp,r.danger,r.damage],g.DIM,15)
		hits+=1
	if not hits:g.note("没有找到能减少伤害或危险的时机。")
	if harm:g.note("有 %d 次对照变得更危险，不能一律停用旧做法。"%harm)
	g.line("这些结果来自重演。当时实际发生的事保留在原路里。",g.DIM,15)

static func writer(g,v):
	var r=v.get("writerTrial")
	if not r:return
	g.line("这次连改法也改了" if r.get("from") else "第一稿哪里吃亏",g.GOLD,18)
	g.line("重走第 %d 时起的十二小时"%r.origin,g.MINT,15)
	g.note(r.why)
	g.line("结束时      生命     饱食     木石    入仓",g.DIM,15)
	var show=func(title,x,color):
		g.line("%s     %d        %d        %d        %d"%[title,x.hp,x.food,x.work,x.delivered],color,15)
	show.call("当时",r.prior,g.LIGHT)
	show.call("初稿",r.draft,g.GOLD)
	if r.draft.get("withdrawn"):
		g.note("第 %d 时，亲自试过后放弃了初稿。低饱食 %d 小时。"%[r.draft.withdrawn.at,r.draft.withdrawn.get("low",0)])
	omissions(g,r.get("omissions"))
	for j in r.trials.size():
		var q=r.trials[j]
		if q.get("actual"):
			show.call("方案 %d"%(j+1),q.actual,g.MINT if j==r.get("selected",-1) else g.LIGHT)
			if q.get("discarded"):g.note(q.discarded+"。")
		else:g.note("方案 %d 没跑完。%s"%[j+1,q.get("error","")])
	if r.has("selected"):
		var q=r.trials[int(r.selected)]
		g.note("选出方案 %d 复试。%s。%s"%[r.selected+1,q.why,q.summary])
		g.line("256 种经历里有 %d 种会换一种改法。"%q.changed,g.MINT,15)
	if r.get("meal"):
		var meal=r.meal
		g.line("若一路都不开口求粮",g.GOLD,18)
		g.note("第 %d 时有人给了干粮。再走一遍，当事人沿途不再求粮，其他人照常行动。"%meal.at)
		if meal.get("without"):
			var no=meal.without
			g.line("原路生命 %d　改路 %d　获赠时 %d"%[no.before.hp,no.after.hp,meal.asked.hp],g.LIGHT,15)
		if meal.get("independent"):g.note("即使没开口，改路仍能降低风险。")
		elif meal.get("applied"):
			g.note("好处来自相遇。%d 次探路都能看见可求助的人。把「%s」写进了行动和下次改写的条件。"%[meal.company.steps,meal.company.condition])
	if r.get("later"):
		var y=r.later
		if y.get("observed"):
			var facts=y.observed
			g.line("等到下一顿 · 回看 "+str(facts.version),g.GOLD,18)
			g.note("头 12 小时里看不出差别。停用后又看了 36 小时，低饱食 %d 小时，累计失血 %d。"%[facts.low,facts.hurt])
			if facts.get("meal"):g.note("第 %d 时，终于吃上了东西。"%facts.meal)
		g.line("再跟三十六小时",g.GOLD,18)
		g.note("两条路都还没吃上饭。保持原来的停用规则，再看先前选的路会把人带到哪里。这里显示副本推演。")
		if y.get("before"):
			tail(g,"原来",y.before,g.LIGHT)
			tail(g,"本能",y.neutral,g.LIGHT)
		for j in y.runs.size():
			var x=y.runs[j]
			g.note(x.summary)
			if x.get("actual"):tail(g,"第 %d 路"%(j+1),x.actual,g.MINT if j==y.get("selected",-1) else g.LIGHT)
			if x.get("error"):g.note(x.error)
		if y.get("fork"):
			var b=y.fork
			g.line("第 %d 时 · 只换这一步"%b.at,g.GOLD,17)
			g.note("从走%s改走%s。行走耗时 %.2f → %.2f。"%[b.from,b.to,b.cost[0],b.cost[1]])
			g.line("两天里失血 %d → %d"%[b.old.loss,b.one.loss],g.LIGHT,16)
			for other in b.ties:
				g.note("另一个看起来一样好走的方向，"+("没能活下来。" if other.dead else "走完失血 %d。"%other.loss))
			if b.get("uncertain"):g.note("只凭路况还看不出哪边有吃的。下次遇到同样的岔路，谨慎试一次。")
		if y.get("shift"):
			g.line("若晚一小时再出发",g.GOLD,17)
			tail(g,"原来",y.shift.before,g.LIGHT)
			tail(g,"改后",y.shift.after,g.MINT)
			if y.has("selected"):g.entry(y.runs[int(y.selected)].learn,104,func(_s):pass).editable=false
	if r.get("rejected"):g.note("没能采用。"+r.rejected)
	elif r.get("control"):
		var c=r.control
		g.line("留出复试   ·   %d 时起，危险 %d → %d 小时。"%[c.at,c.before.danger,c.after.danger],g.LIGHT,15)
		if c.after.uses==0:g.note("这场留出复试里没用上新行动。")

static func tail(g,key,r,color):
	var meal="没吃上饭"
	if r.get("meal"):meal="%d 时后吃上饭"%r.meal
	g.line("%s　%s　生命 %d　危险 %d 时"%[key,meal,r.hp,r.danger],color,15)
