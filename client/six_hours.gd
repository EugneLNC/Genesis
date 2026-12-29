extends RefCounted
# Curated moments only. The observations, saved drafts and optional
# counterfactual runs all come from the same anonymous public conversation.
const P=preload("res://path_signs.gd")
const KEY="bankroad"

static func go(g,step=0):
	var r=g.dawn.find_room(KEY)
	if not r or not r.get("road"):return
	var d=r.road
	var writer=d.origin
	var hand=d.reads[0]
	var outcome=d.first
	var answer=d.studied
	var r0=d.basis[0]
	var lines=d.entries
	var where=d.reads.filter(func(x):return x.v==outcome.v and x.t==outcome.t and x.who==outcome.who)
	var mark=where[0].p if where else outcome.p
	var title="六小时的路"
	var parts=[
		{"t":writer.at,"p":writer.p,"chapter":title,"tone":"ffda81","heading":"为什么没带回木头？",
		"text":"两个人凑到一起。有人原想攒 %d 份木料，过了 %d 小时，两手还是空的。"%[r0.goal,r0.hours],
		"aside":"采木的念头一直没变。可有 %d 小时，他还在从一格走到另一格。要是只记下失败，下一回还敢去吗？"%r0.spent.moved,
		"flag":"两个人在这里商量","evidence":[r0]},
		{"t":hand.t,"p":hand.p,"chapter":title,"tone":"93dbff","heading":hand.name+"拿起了斧头",
		"text":"过了 %d 小时，AI 写的信到了。%s是第一个试它的人，这一刻正在采木。"%[writer.t-writer.at,hand.name],
		"aside":"这封信改了以后怎么学。刚换了做法就失败，和根本没腾出手去做，得分开记。遇到后一种情况，可以暂时搁下这个目标。",
		"flag":hand.name+"  ·  第一次试用","paper":writer.v,"letter":true},
		{"t":answer.t,"p":answer.p,"chapter":title,"tone":"ffda81","heading":"又有人把经验带来了",
		"text":"阿枫和陶山光谈起两桩憾事。一个想攒木头，后来忙着入仓。另一个想攒石头，后来歇了下来。",
		"aside":"村民沿用信里的学法，再写了一稿。下次自己挑目标时，会暂时跳过这两项。这个改动就出自村里的讨论。",
		"flag":"阿枫和"+outcome.name,"paper":answer.v,"evidence":lines,"who":outcome.who,"life":outcome.life},
		{"t":outcome.t,"p":mark,"chapter":title,"tone":"8ee5c7","heading":outcome.name+"朝另一头走去",
		"text":"%d 小时后，%s第一次用上了刚才那一稿。他给自己定下了走远一点的打算。"%[outcome.t-answer.t,outcome.name],
		"aside":"把时间拨回讨论前。两边都记得成败。只有一边在改写那一稿时，看不到这几小时怎么过。谁会最先走上不同的路？",
		"who":outcome.who,"life":outcome.life,"flag":outcome.name+"  ·  去探路","paper":outcome.v,"fork":true}]
	g.dawn.begin(g,r,parts,"road")
	if step>0:g.dawn.jump(g,step)

static func split(g):
	var e=g.dawn.room.road.studied
	g.rivers.show("学法",0,"群体")
	g.lessons.requested={"view":int(g.rivers.request),"meeting":e.v,"at":e.t,"demo":true}

static func return_here(g):
	var r=g.dawn.find_room(KEY)
	if r and int(g.world)==int(r.id) and g.dawn.mode=="road" and g.dawn.steps:
		var last=g.dawn.steps.size()-1
		var current=int(r.get("moments",{}).get(str(int(g.dawn.steps[last].t)),0))
		if g.past and current and int(g.state.fid)==current and not g.dawn.pending:
			g.dawn.step=last
			g.dawn.present(g)
		else:g.dawn.jump(g,last)
	else:go(g)

static func panel(g,b):
	if b.get("letter"):
		g.rivers.small(g.body,"看这封真实回信   ›",func():g.dawn.letters(g,g.dawn.room),0,0)
	elif b.get("fork"):
		var d=g.dawn.room.road
		g.rivers.small(g.body,"信到了，但不能改呢？   ›",func():g.ink.gate(g,g.dawn.room,g.dawn.room.study[0]),0,0)
		g.rivers.small(g.body,"看大家的打算簿   ›",func():g.intentions.update(g),0,0)
		g.rivers.small(g.body,"3 封信，后来有几个人试过？   ›",func():aftermath(g),0,0)
		g.line("离线对照，按小时重新推演。随时可以停下。",P.FADE,15)
	else:g.line("下方的格子统计小时数，不表示发生顺序。赶路和采木可以重叠。",P.FADE,15)

static func aftermath(g):
	var r=g.dawn.room
	var d=r.road
	g.dawn.frame(g,"六小时的路  ·  后来","mail-end")
	g.line("一封信可以传开，也可能没人用",P.GOLD,19)
	for i in r.study.size():
		var q=r.study[i]
		var a=d.summary.filter(func(b):return q.id==b.id)[0]
		g.line("%s    ·    %s"%[g.lessons.day(q.at),a.title],P.BLUE,17)
		var words="%d 位收到，"%q.offers
		if not a.starts:words+="这一稿到最后都没人试。"
		else:words+="原稿试用 %d 次。"%a.starts
		if a.children:words+="村民接着写了 %d 稿，%d 稿有人试过。"%[a.children,a.tried]
		g.line(words,P.IVORY,16)
	var n=d.lessons.filter(func(x):return x.changed).size()
	g.note("逐次重算第一封信传下来的 %d 稿。保留成败、遮住过程，%d 稿的代码会不同。拿这些不同的稿子在相同处境下再问一次，%d 次里有 %d 次改了行动或目标。"%[d.lessons.size(),n,d.checked,d.changes])
	g.line("这些差别只出现在"+"和".join(d.people)+"身上。一次改主意也可能让日子更难过。",P.FADE,15)
	g.button(g.body,"‹   回到讨论",func():return_here(g))
	g.rivers.small(g.body,"演示目录",func():g.dawn.home(g))

static func draw(g,b):
	P.mark(g,b.p,b.flag,Color(b.tone),0,32)
	var at=Vector2(roundf((g.get_viewport_rect().size.x-360-580)/2),g.get_viewport_rect().size.y-297)
	var box=Rect2(at,Vector2(580,142))
	P.slab(g,box,Color(b.tone),"0c2335f6")
	if b.get("evidence"):
		for i in b.evidence.size():
			var e=b.evidence[i]
			var y=at.y+18+54*i
			var label="想着"+e.act
			P.caption(g,Vector2(at.x+12,y+20),104,label,17,P.IVORY)
			for j in e.hours:
				var q=Vector2(at.x+133+j*29,y+1)
				var tone=P.GOLD if j<e.spent.same else Color("425c72")
				g.draw_rect(Rect2(q,Vector2(23,23)),tone)
				g.draw_rect(Rect2(q+Vector2(3,2),Vector2(17,3)),tone.lightened(0.24))
			P.caption(g,Vector2(at.x+310,y+20),257,"记作%s %d 小时  ·  %s → %s"%[e.act,e.spent.same,int(e.before),int(e.after)],17,P.IVORY)
			if b.evidence.size()==1:
				P.caption(g,Vector2(at.x+12,y+73),104,"换了位置",17,P.IVORY)
				for j in e.hours:
					g.draw_rect(Rect2(at.x+133+j*29,y+53,23,23),P.BLUE if j<e.spent.moved else Color("425c72"))
				P.caption(g,Vector2(at.x+310,y+73),257,"有 %d 小时位置改变"%e.spent.moved,17,P.BLUE)
		P.caption(g,at+Vector2(0,124),580,"每格一小时    ·    取自当时自愿分享的记录",15,P.FADE)
	else:
		var d=g.dawn.room.road
		var trail=[int(d.studied.v)]
		for i in d.lessons.size():
			var rows=d.lessons.filter(func(x):return int(x.v)==trail[0])
			if not rows:break
			trail.push_front(int(rows[0].parent))
		if b.get("letter"):
			P.caption(g,at+Vector2(0,36),580,"第 %d 稿   ·   来自 DeepSeek 的真实回信"%d.origin.v,20,P.GOLD)
			P.caption(g,at+Vector2(0,78),580,"看过这段经历，再写下次怎么学",22,P.IVORY)
			P.caption(g,at+Vector2(0,115),580,"交给当时参与讨论的两人    ·    各自决定是否试用",16,P.FADE)
		else:
			P.caption(g,at+Vector2(0,34),580,"从第一封信到这次决定",18,P.GOLD)
			for i in trail.size():
				var p=at+Vector2(24+i*110,54)
				P.slab(g,Rect2(p,Vector2(85,42)),P.MINT if i else P.BLUE)
				P.caption(g,p+Vector2(0,28),85,"第 %d 稿"%trail[i],16,P.IVORY)
				if i< trail.size()-1:P.caption(g,p+Vector2(84,29),26,"›",22,P.GOLD)
			P.caption(g,at+Vector2(0,124),580,"左边是回信，后面每一次改写都发生在村里。",16,P.FADE)
