extends RefCounted
# Only freshly reopened copies of the offline scene can enter the day-one
# comparison. Never mix a forecast, a previous visit, a changed starting
# frame, another radius or another manuscript with a witnessed result.
const S=preload("res://path_signs.gd")
var results=[]
var fresh=0
var proof={}
var pair=[]
var replay={}
var spot=0

func reset(g,trial):
	pair=[]
	replay={}
	fresh=int(g.state.fid) if trial else 0
	proof={}

func remember(g,m):
	var f=g.futures
	if not fresh or int(m.world)!=g.world or not m.get("wind") or not m.get("cast") or not g.dawn.active():return
	var q=m.wind
	if int(f.anchor)!=fresh or int(q.at)!=184 or int(q.elapsed)!=24 or int(g.state.t)!=208:return
	var where="落点 %d,%d"%[int(q.p)%256,int(q.p)/256]
	for town in g.wind.d.get("towns",[]):
		if town.p==q.p:where=town.name
	var names=[]
	var why=[]
	for a in q.rows:
		if a.get("parent")!=null:
			var from=q.rows[int(a.parent)].name
			why.append(from+"传给"+a.name)
		elif a.get("tried"):names.append(a.name)
	if q.changed:
		var e=q.changed[0]
		why.push_front(e.name+"等人写下第 %d 稿"%e.v)
	var entry={"p":q.p,"start":q.at,"v":q.v,"title":q.title,"radius":int(f.asked.radius),"town":where,"world":g.world,
		"n":q.n,"learned":q.learned,"passed":q.passed,"changed":q.rewrites,"names":names,"declined":q.declined,
		"why":why,"stock":m.summary.stock,"idle":f.reads.without.stock,"readers":q.readers}
	proof=entry
	var others=[]
	for prev in results:
		if prev.v==q.v and prev.radius==entry.radius:
			if prev.p==q.p:continue
			if not pair:pair=[prev,entry]
		others.append(prev)
	results=[entry]+others.slice(0,7)

func link(g,q):
	if pair and proof and int(q.at)==184 and int(q.p)==int(proof.p) and int(q.v)==int(proof.v):
		g.button(g.body,"同一封信，两处落点    ›",func():compare(g),0,2)
	if q.get("rows") and q.get("passed"):
		g.rivers.small(g.body,"谁又传给了谁？    ›",func():trace(g,q),0,0)

func compare(g):
	if not pair or g.past or g.world!=proof.world:return
	g.wind.mode="villages"
	g.wind.frame(g,"如果当时换个地方")
	var a=pair[0]
	var b=pair[1]
	g.line("《"+a.title+"》",S.GOLD,20)
	g.line("两次都从"+g.book.stamp(a.start)+"出发，半径 %d 格。只换寄往的地方。"%a.radius,S.IVORY,17)
	for j in 2:
		var k=pair[j]
		g.line(k.town+"   ·   "+("上一次" if j==0 else "这一次"),S.BLUE if j==0 else S.GOLD,19)
		var tried=("、".join(k.names)+"试过了。") if k.names else "还没人试过。"
		g.line("%d 人收到，%d 人没采纳。"%[k.n,k.declined]+tried,S.IVORY,16)
		if k.why:g.line("，".join(k.why.slice(0,3))+"。",S.MINT,16)
		else:g.line("当天没人再传，也没人接着写。",S.FADE,16)
	if a.idle==b.idle:
		g.line("不寄时全谷预计存粮 %d 份。寄到两处后，分别是 %d 份和 %d 份。"%[a.idle,a.stock,b.stock],S.IVORY,16)
	g.line("只比送达后的第一天。两个村的选择来自两次独立的实况。",S.FADE,15)
	g.button(g.body,"回到寄信前，再试一次",func():g.wind.demo(g),0,2)
	var nav=g.row(g.body,4)
	g.dawn.wide(g.rivers.small(nav,"回到这次的回音簿",func():g.wind.open(g,null,true),165))
	g.dawn.wide(g.rivers.small(nav,"回到晨光",func():g.dawn.home(g),114))
	var h=g.get_viewport_rect().size
	var x=g.pos_of(a.p)
	var y=g.pos_of(b.p)
	var tour=g.wind.tour.run
	var height=h.y-(733 if tour else 600)
	g.zoom=clampf(minf((h.x-840)/maxf(1,16*absf(x.x-y.x)),height/maxf(1,16*absf(x.y-y.y))),.5,3.1)
	g.follow=false
	g.focus_pt=(x+y)/2+Vector2(143,11 if tour else 68)/(g.zoom*16)
	g.render()

func trace(g,q,index=0):
	var people=q.rows.filter(func(u):return u.get("parent")!=null)
	if index<0 or index>=people.size():return
	spot=index
	replay={"list":people,"page":q,"world":g.world}
	g.dawn.begin(g,{},[{"t":people[index].t,"p":people[index].p}],"letter-tie")

func show(g):
	if not g.past or not replay or replay.world!=g.world:return
	var q=replay.page
	var count=replay.list.size()
	var row=replay.list[spot]
	if int(row.t)!=int(g.state.t):return
	var first=q.rows[int(row.parent)]
	g.wind.mode="tie"
	g.wind.frame(g,"另一双手   ·   %d / %d"%[spot+1,count])
	g.dawn.focus(g,int(row.p),3.1,74)
	var name=first.name
	g.line(g.book.stamp(row.t)+"   ·   "+row.source,S.MINT,17)
	g.line(name+"把手稿递给了"+row.name,S.GOLD,20)
	g.line("第 %d 小时，%s试着用它来%s。又过了 %d 小时，%s收到了同一份办法。"%[first.tried-q.at,name,first.act,row.t-first.tried,row.name],S.IVORY,17)
	if row.get("tried"):
		g.line("%s在第 %d 小时也试了，选了「%s」。"%[row.name,row.tried-q.at,row.act],S.MINT,17)
	elif row.state=="未读":g.line("到记录结束，%s还没读。"%row.name,S.FADE,16)
	else:g.line("到记录结束，"+row.name+"的回音是「"+row.state+"」。",S.FADE,16)
	if count>1:
		var nav=g.row(g.body,5)
		g.rivers.small(nav,"‹  前一次",func():trace(g,q,spot-1),105).disabled=spot==0
		g.rivers.small(nav,"后一次  ›",func():trace(g,q,spot+1),105,2).disabled=spot==count-1
	g.rivers.small(g.body,"回到回音簿",func():g.wind.after.receipts(g,q))
	if pair:g.button(g.body,"同一封信，两处落点    ›",func():g.back_live();compare(g),0,2)

func draw(g):
	if g.page!=g.wind.PAGE:return
	if g.wind.mode=="tie" and g.past and replay:
		var row=replay.list[spot]
		var from=replay.page.rows[int(row.parent)]
		S.mark(g,int(row.p),from.name+"   →   "+row.name,S.GOLD)
		return
	if g.wind.mode!="villages" or g.past or pair.size()!=2:return
	var h=g.get_viewport_rect().size
	var width=622
	var pos=Vector2(floorf((h.x-width-245)/2),h.y-314)
	var near=g.screen(pair[0].p).distance_to(g.screen(pair[1].p))<165
	for i in 2:
		var k=pair[i]
		var ink=S.BLUE if not i else S.GOLD
		S.mark(g,int(k.p),k.town,ink,60*(2*i-1) if near else 0)
		var p=pos+Vector2(i*320,0)
		S.slab(g,Rect2(p,Vector2(302,166)),ink,"0f2639fa" if not i else "143842fa")
		S.caption(g,p+Vector2(0,33),302,k.town+"   ·   "+str(int(k.n))+" 人收到",20,ink)
		for j in 3:
			var v=[k.readers,k.passed,k.changed][j]
			var y=58+40*j
			S.caption(g,p+Vector2(5,y+9),95,["试过","转传","改写"][j],17,S.IVORY)
			for r in 6:
				var loc=p+Vector2(108+20*r,y+2)
				g.draw_circle(loc,7,ink if r<int(v) else Color("43606b"))
			S.caption(g,p+Vector2(224,y+9),76,str(int(v))+(" 人" if j==0 else " 次"),18,S.IVORY)
