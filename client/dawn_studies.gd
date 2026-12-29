extends RefCounted
# Select which local history to read. All numbers, steps and outcomes come
# from the archived encounters and the live game's observer.
const INK=Color("fff3de")
const MINT=Color("90e5c2")
const GOLD=Color("ffdd81")
const BLUE=Color("a6daff")
const FADE=Color("b4cdd8")
const RED=Color("ffab95")

static func card(g,title,desc,callback,highlight=false):
	var bt=g.rivers.small(g.body,title+"   ›",callback,0,2 if highlight else 0)
	bt.tooltip_text=desc
	return bt

static func find(g,key,version,kind="parent",act=""):
	var r=g.dawn.find_room(key)
	for f in r.get("paths",[]):
		var x=f.case
		if int(x.v)==version and x.kind==kind and (act=="" or x.act==act):return f
	return {}

static func episode(g,key,v,topic,kind="parent",act="",first=false):
	var f=find(g,key,v,kind,act)
	if not f:return
	var r=g.dawn.find_room(key)
	var x=f.case
	var b=card(g,topic,r.name+"   "+f.label,func():g.dawn.practical(g,f,r),first)
	if x.has("field"):g.dawn.image(b,g.lessons.token(x.field))
	if x.get("change",0)<0:b.add_theme_color_override("font_color",RED)

static func shelf(g):
	g.dawn.frame(g,"AI 学会了怎样学？","shelf")
	g.line("一封信，三次碰面",GOLD,20)
	g.line("AI 写回了一套新学法。沿着其中一支往下看，村里人自己又写了三稿。",INK,17)
	episode(g,"red",52,"阿芽收谷  ·  第二次碰面以后","parent","收割",true)
	episode(g,"red",67,"阿云伐木  ·  这次用上了新见闻","parent","伐木")
	g.line("只换学习的方法，结果会怎样？",GOLD,18)
	var nav=g.row(g.body,6)
	for spec in [["salt",40,"阿阳摘豆荚"],["meeting",22,"阿岚少收了谷"]]:
		var f=find(g,spec[0],spec[1],"writer")
		if not f:continue
		var r=g.dawn.find_room(spec[0])
		var b=g.rivers.small(nav,spec[2]+"  ›",func():g.dawn.practical(g,f,r),140,0)
		if f.case.change<0:b.add_theme_color_override("font_color",RED)
		g.dawn.wide(b)
	episode(g,"air",31,"出门前，阿栗改了主意","parent","运粮入仓")
	var links=g.row(g.body,5)
	g.dawn.wide(g.rivers.small(links,"看回信与代码",func():g.dawn.research(g),140,0))
	g.dawn.wide(g.rivers.small(links,"查全部对照",func():catalog(g),135,0))
	g.rivers.small(g.body,"‹   演示目录",func():g.dawn.home(g))
	g.line("据实际变化选出的片段。原始答复会在当时的世界里重放，离线可看。",FADE,15)

static func catalog(g):
	g.dawn.frame(g,"每一封回信的去向","catalog")
	g.rivers.small(g.body,"‹   看精选片段",func():shelf(g))
	for r in g.dawn.guide.rooms:
		if not r.get("study"):continue
		g.line(r.name,GOLD,19)
		g.line("%d 封回信  ·  "%r.study.size()+("等待时世界照常运行" if r.get("post") else "等待时世界暂停"),FADE,15)
		var links=g.row(g.body,6)
		g.dawn.wide(g.rivers.small(links,"逐封看",func():g.dawn.research(g,r.key),90,0))
		g.dawn.wide(g.rivers.small(links,"看结果",func():g.dawn.letters(g,r),90,0))
		if r.get("paths"):g.dawn.wide(g.rivers.small(links,"看对照",func():list(g,r.paths,r),89,0))
		else:g.line("留存的同场对照中，没有选出不同手法。",FADE,15)

static func list(g,rows,r={}):
	g.dawn.frame(g,r.get("name","实况与另一种选择"),"proofs")
	if g.dawn.active() and r:
		var nav=g.row(g.body,5)
		g.dawn.wide(g.rivers.small(nav,"‹   精选片段",func():shelf(g),120,0))
		g.dawn.wide(g.rivers.small(nav,"看原始回信",func():g.dawn.letters(g,r),117,0))
	else:
		g.rivers.small(g.body,"‹  回到来信",func():
			if g.past:g.back_live()
			g.rivers.show("学法",0,"群体")
			g.lessons.switch(g,"mail"),118,0)
	g.line("他们在哪一步走了不同的路？",GOLD,19)
	g.line("每一次比较都保留当事人的经历。可以看到当时的选择，也能回到它的来处。",FADE,16)
	for f in rows:
		var x=f.case
		var ink=RED if x.get("change",0)<0 else MINT if x.get("change",0)>0 else BLUE
		var b=card(g,f.label,g.book.stamp(x.t),func():g.dawn.practical(g,f,r,rows))
		if x.has("field"):g.dawn.image(b,g.lessons.token(x.field))
		var tip="换学法" if x.kind=="writer" else "第 %d 稿"%x.compare
		g.line("%s会选%s，实况选了%s。"%[tip,x.before,x.after] if x.before!=x.after else "行动相同，目标变了。",ink,16)
	if not rows:g.line("还没有留下不同的选择。",FADE,16)

static func parent_result(g,m):
	var u=m.get("parentTest")
	if u and u.n:
		var h="整段观察里，和上一稿逐次比"
		g.line(h,BLUE,16)
		g.line("第 %d 稿和第 %d 稿做了 %d 次同料比较。%d 次换了手法，%d 次保留得更多，%d 次更少。"%[m.id,m.parent,u.n,u.changed,u.up,u.down],INK,16)
	var n=m.get("intentTest")
	if n and n.n:
		g.line("日常选择也比较了 %d 次，%d 次改变了行动或目标。"%[n.n,n.changed],FADE,15)
	if m.get("generated"):g.line("这套学法后来又写出了 %d 份手稿。"%m.generated,MINT,16)
