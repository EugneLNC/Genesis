extends RefCounted
# Keep the observation attached to the specific delivery. Only real work
# and its direct parent are compared here. Never play a new simulation.
const S=preload("res://path_signs.gd")
var no=0
var chosen=0
var scene={}
var waiting=0

func link(g,q):
	if not q or g.rivers.competitive():return
	if q.get("changed"):
		g.rivers.small(g.body,"新稿后来有人用吗？    ›",func():inspect(g,q),0,2)
	if not q.closed and not g.past:
		var remaining=72-int(q.elapsed)
		var btn=g.rivers.small(g.body,"跟到第三天   ·   再走 %d 小时    ›"%remaining,func():follow(g,q),0,1)
		btn.tooltip_text="继续当前世界，寄出满 72 小时自动停下。"

func follow(g,q):
	if not g.status.paused or g.past or g.futures.watching or g.futures.running or g.status.get("letterEnd"):return
	waiting=int(q.no)
	g.send("watchLetter",{"no":waiting,"fid":int(g.state.fid)})

func accept(g,m):
	if m.has("letterStart") and int(m.world)==g.world:
		var z=m.letterStart
		g.close_panel()
		g.dawn.focus(g,int(z.p),2.6)
		g.toast("让他们再试一试   ·   "+g.book.stamp(z.end)+"停下")
	if m.has("letterStop") and int(m.world)==g.world:
		var z=m.letterStop
		var back=int(z.no)==waiting and not g.past and g.page==""
		waiting=0
		if not back:
			g.toast("观察结束。到「创世」看传书的回音。")
			return
		no=int(z.no)
		if g.notice.visible and not g.notice.get_meta("urgent",false):g.notice.hide()
		g.wind.open(g,null,true)
		g.wind.mode="letter-end"

func latest(g):
	var pages=g.wind.d.get("pages",[])
	for i in pages.size():
		var q=pages[i]
		if int(q.no)!=no:continue
		if q.get("changed"):inspect(g,q)
		else:g.wind.record(g,i)
		return
	g.wind.record(g,0)

func receipts(g,q):
	if g.past:g.back_live()
	for i in g.wind.d.get("pages",[]).size():
		if g.wind.d.pages[i].no==q.no:
			g.wind.record(g,i)
			return
	g.wind.open(g,null,true)

func inspect(g,q,index=0):
	if index<0 or index>=q.changed.size():return
	if g.past:g.back_live()
	no=int(q.no)
	chosen=index
	scene={}
	var c=q.changed[index]
	g.wind.mode="study"
	g.wind.frame(g,"手稿到了别人手里")
	g.dawn.focus(g,int(c.p),2.85,68)
	var count=q.changed.size()
	if count>1:
		var rr=g.row(g.body,6)
		g.rivers.small(rr,"‹  较早",func():inspect(g,q,index-1),93).disabled=index==0
		g.label(rr,"%d / %d"%( [index+1,count] ),16,S.IVORY)
		g.rivers.small(rr,"较晚  ›",func():inspect(g,q,index+1),93).disabled=index==count-1
	g.line("第 %d 稿   →   第 %d 稿"%[q.v,c.v],S.GOLD,22)
	var team="和邻居" if not c.get("size") else "等 %d 人"%c.size
	g.line("传书 %d 小时后，%s%s拿你送来的手稿继续写。"%[c.t-q.at,c.name,team],S.IVORY,17)
	var acts=[]
	if c.get("action"):acts.append("怎样做决定")
	if c.get("teaching"):acts.append("怎样从经历中学习")
	if c.get("example"):acts.append("记下哪些做法")
	if acts:g.line("这次改了"+"、".join(acts)+"。",S.MINT,16)
	if c.get("note"):
		var x=c.note
		g.line("他们谈起过，一次遇到%s，用「%s」保住了 %d%%。"%[x.sign,x.what,x.quality],S.IVORY,16)
	g.line("有人换了做法吗？",S.GOLD,19)
	var work=c.get("work",{})
	var plan=c.get("plan",{})
	if not work and not plan:
		g.line("还没有可以与上一稿对照的行动。写完一份手稿，到真正用上，还要等人愿意试。",S.IVORY,17)
	if work:
		g.line("同一批材料，分别让两份手稿选做法。共比过 %d 次，有 %d 次选得不同。"%[work.n,work.diff],S.IVORY,17)
		if work.diff:
			g.line("多保住一些的有 %d 次，少保住一些的有 %d 次。"%[work.up,work.down],S.MINT,16)
	if plan:
		g.line("另外 %d 次决定要去哪、要做什么，%s。"%[plan.n,"两稿选择都相同" if plan.diff==0 else "两稿有 %d 次不同"%plan.diff],S.IVORY,16)
	var pick=work.get("first")
	if pick:g.button(g.body,"看"+pick.name+"怎么"+pick.act+"    ›",func():replay(g,q,pick),0,2)
	var a=plan.get("first")
	if a:g.button(g.body,"看"+a.name+"的决定    ›",func():replay(g,q,a),0,1)
	if not q.closed:
		g.button(g.body,"跟到第三天   ·   再走 %d 小时"%(72-int(q.elapsed)),func():follow(g,q),0,2)
	g.line("记录到寄出后第 %d 小时。只比较这两稿，无法据此断定整个村子都变好了。"%q.elapsed,S.FADE,15)
	g.rivers.small(g.body,"查看第 %d 稿的原文"%c.v,func():g.rivers.show("学法",0,"群体",int(c.v)),0,0)
	if g.front and g.front.stories.current.get("id")=="letter" and not g.front.stories.roaming:
		if g.front.stories.showing.ready(g.front):
			g.rivers.small(g.body,"‹   回到一天以后的选择",func():g.front.stories.showing.recap(g.front),0,1)
		elif q.closed:
			g.rivers.small(g.body,"读完这一篇，回到标题",g.front.home,0,1)
	back(g,q)

func back(g,q):
	var nav=g.row(g.body,5)
	g.dawn.wide(g.rivers.small(nav,"回音簿",func():receipts(g,q),85))
	if g.dawn.active() and g.state.title==g.wind.PAGE:
		g.dawn.wide(g.rivers.small(nav,"回到寄信前",func():g.wind.demo(g),120,1))
	if g.dawn.active():g.dawn.wide(g.rivers.small(nav,"晨光",func():g.dawn.home(g),70))

func replay(g,q,x):
	scene={"x":x,"q":q,"n":chosen,"id":g.world}
	g.dawn.begin(g,{},[{"t":x.t,"p":x.p}],"letter-work")

func show(g):
	if not g.past or not scene or scene.id!=g.world or int(scene.x.t)!=int(g.state.t):return
	var x=scene.x
	var q=scene.q
	g.wind.mode="paper"
	g.wind.frame(g,"第一次换了做法")
	var n=scene.n
	g.dawn.focus(g,int(x.p),3.15,135)
	g.line(g.book.stamp(x.t)+"   ·   "+x.name,S.GOLD,20)
	g.line("这是寄出后第 %d 小时。当时，%s用上了新稿。"%[x.t-q.at,x.name],S.IVORY,17)
	if x.has("field"):
		g.line("把同一批%s交给两份手稿。材料、经验、背包空位和运气都一样。"%x.sign,S.IVORY,17)
		g.line("第 %d 稿会选「%s」。%s这次选了「%s」。"%[q.v,x.before,x.name,x.after],S.MINT,17)
		var diff=x.actual-x.initial
		var amt=x.qty-x.oldQty
		var text="完好率%s。"%("提高了 %d 个百分点"%diff if diff>0 else "降低了 %d 个百分点"%(-diff) if diff<0 else "没变")
		if x.style=="meal":text+="饱食实际增加 %.1f。"%x.qty
		elif amt==0:text+="拿回来的都是 %d 份。"%x.qty
		else:text+="拿回来%s %d 份。"%["多了" if amt>0 else "少了",absi(amt)]
		g.line(text,S.GOLD,18)
	else:
		var what="改了去处" if x.moved else "换了同伴"
		g.line(("在同一处境下，本来会%s。这回改成了%s。"%[x.before,x.after]) if x.before!=x.after else "做的仍是%s。这回%s。"%[x.after,what],S.MINT,18)
	g.line("左边的旧稿只做试算，右边发生的事才写进历史。",S.FADE,15)
	g.button(g.body,"‹  回到新稿的考验",func():inspect(g,q,n),0,1)
	back(g,q)

func draw(g):
	if g.page!=g.wind.PAGE or g.wind.mode!="paper" or not g.past or not scene or int(scene.x.t)!=int(g.state.t):return
	var x=scene.x
	S.duel(g,x)
	S.mark(g,int(x.p),x.name+" · "+x.act,S.GOLD)
