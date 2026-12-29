extends RefCounted
# Switch which *outcomes* are visible at one decision. Every cell is the
# result from the sandboxed resident program on the original observation.
const S=preload("res://path_signs.gd")
const A=preload("res://intentions.gd")
const ORANGE=Color("ffad8c")
const SKY=Color("9cdaff")
const MUTED=Color("91aabd")
var mask=0
var revealed=false
var choices={}
var item={}
var touched={}

func ready(g):
	return g.page=="学法" and g.card.visible and g.lessons.view=="memories" and choices

func all():
	return choices.variations.size()-1

func begin(g,blank=true):
	var pair=g.choice_lens
	if not pair.answer.get("lessons"):return
	choices=pair.answer.lessons
	item=pair.sample
	if blank:
		mask=0
		revealed=false
		touched={0:true}
	pair.playing=false
	g.lessons.switch(g,"memories")

func mask_at(i):
	return (mask&(1<<i))!=0

func set_mask(g,v,show=false):
	if v<0 or v>all():return
	mask=v
	touched[v]=true
	revealed=revealed or show or touched.size()==choices.variations.size()
	g.lessons.switch(g,"memories")

func flip(g,i):
	if i<0 or i>=item.previous.size():return
	set_mask(g,mask^(1<<i))

func cards(g):
	return Vector2(floorf((g.get_viewport_rect().size.x-383-774)*.5),236)

func tap(g,pt):
	if not ready(g):return false
	var local=pt-cards(g)
	if Rect2(20,72,726,304).has_point(local):
		flip(g,floori((local.y-72)/76))
	return true

func summary(g,x):
	if x.after==null:return "没有测到结果"
	if not x.ok and x.after==0 and x.check in ["wood","stone","bag"] and x.before==0:return "到时仍没攒到"+A.TERMS[x.check]
	return "到时有 "+g.intentions.value(x.check,x.after)

func title(q):
	if not q:return "没能做出选择"
	var label=q.action
	if item.retargeted:
		if q.peer!=null:label+="  找 %d 号"%q.peer
		elif q.target!=null:label+="  %d, %d"%[int(q.target)&255,int(q.target)>>8]
	return label

func synopsis():
	var last=title(choices.variations[-1])
	var exact=choices.minimal
	var complete=not choices.variations.has(null)
	if not complete:return "有的组合没能完成思考。不能判定哪几次经历缺一不可。"
	if exact.size()==1:
		var indices=[]
		for i in item.previous.size():
			if int(exact[0])&(1<<i):indices.append(str(i+1))
		var n=indices.size()
		var count=choices.variations.filter(func(x):return x.destination=="current").size()
		var full=int(count)==(1<<(item.previous.size()-n))
		var phrase="第 "+"、".join(indices)+" 条"
		if full:
			if n==1:return "这次只要能看到"+phrase+"，就会选"+last+"。遮住它，决定就变了。"
			return "这次"+phrase+"缺一不可。一起看就选"+last+"，单看其中任何一条都不够。"
		return "只看"+phrase+"就会选"+last+"。添进别的经历，有时又会改主意。"
	return "共有 %d 种精简组合能让%s选%s。下方列出了每次结果。"%[exact.size(),item.name,last]

func page(g):
	if not choices:return
	var r=g.rivers
	var n=item.previous.size()
	g.line("哪次经历改变了"+item.name+"？",S.GOLD,19)
	g.line("先遮住前 %d 次尝试的结果，再一条条放回去。每次都让同一个人用当时的办法重新选。"%n,S.IVORY,16)
	for i in n:
		var e=item.previous[i]
		var text=("遮住  " if mask_at(i) else "放回  ")+str(i+1)+"    "+g.book.stamp(e.t)+"    "+e.act
		r.small(g.body,text,func():flip(g,i),0,1 if mask_at(i) else 0)
	var controls=g.row(g.body,4)
	g.dawn.wide(r.small(controls,"全遮住",func():set_mask(g,0),81))
	g.dawn.wide(r.small(controls,"全放回",func():set_mask(g,all()),81))
	g.dawn.wide(r.small(controls,"看验证结果",func():set_mask(g,int(choices.minimal[0]) if choices.minimal else all(),true),107,1))
	if revealed:
		g.line(synopsis(),S.MINT,17)
	else:
		g.line("已经试了 %d / %d 种组合。也可以直接点左边的记录。"%[touched.size(),choices.variations.size()],SKY,16)
	g.button(g.body,"看全遮住和全放回的两条路   ›",func():g.lessons.switch(g,"choice"),0,2)
	var foot=g.row(g.body,5)
	g.dawn.wide(r.small(foot,"‹  换个故事",func():g.lessons.switch(g,"intentions"),121))
	if g.notes_book.cases_here(g):g.dawn.wide(r.small(foot,"看其他分岔",func():g.notes_book.catalog(g),136))
	g.line("只换这一次能读到的结果。保留个性、手稿、其余记忆、周围的人和资源。所有组合都在本机推演，原世界不受影响。",S.FADE,15)
	if revealed:
		for i in choices.variations.size():
			var used=[]
			for j in n:
				if i&(1<<j):used.append(str(j+1))
			var cases="第 "+"、".join(used)+" 条" if used else "全遮住"
			r.small(g.body,cases+"    →    "+title(choices.variations[i]),func():set_mask(g,i),0,1 if i==mask else 0)

func draw(g):
	if not ready(g):return
	face(g)

func face(g):
	var p=cards(g)
	var n=item.previous.size()
	S.slab(g,Rect2(p,Vector2(774,475)),SKY,"112639fc",17)
	g.choice_lens.board.pixel(g,16+int(item.who)%6,p+Vector2(52,39),54)
	S.caption(g,p+Vector2(90,46),408,item.name+"做决定前    ·    "+g.book.stamp(item.t),22,S.IVORY)
	S.caption(g,p+Vector2(524,45),235,"第 %d 份手稿"%item.v,17,SKY)
	for i in n:
		var at=p+Vector2(22,72+76*i)
		var x=item.previous[i]
		var shown=mask_at(i)
		var accent=(S.MINT if x.ok else ORANGE) if shown else MUTED
		var outline=accent if shown else Color("385169")
		S.slab(g,Rect2(at,Vector2(730,69)),outline,"243d50" if shown else "172d3f",9)
		S.caption(g,at+Vector2(0,42),54,str(i+1),19,accent)
		var icon={"wood":"tree","stone":"rock","bag":"bean","food":"bean","deposit":"field"}.get(x.check)
		if icon:
			g.draw_texture_rect(g.lessons.token(icon),Rect2(at+Vector2(52,14),Vector2(42,42)),false,Color.WHITE if shown else Color("a3bac5a1"))
		else:S.caption(g,at+Vector2(44,41),47,"◎",20,accent)
		S.caption(g,at+Vector2(106,28),169,g.book.stamp(x.t),16,S.FADE)
		S.caption(g,at+Vector2(106,54),169,x.act+"   ·   %d 小时"%x.hours,18,S.IVORY if shown else MUTED)
		S.caption(g,at+Vector2(281,28),310,A.TERMS[x.check]+"目标  "+g.intentions.value(x.check,x.goal),16,S.FADE)
		S.caption(g,at+Vector2(281,54),310,summary(g,x),19,accent)
		var tag="看得到" if shown else "已遮住"
		S.caption(g,at+Vector2(605,42),104,tag,18,accent)
	var q=choices.variations[mask]
	var ink=S.GOLD if q and q.destination=="current" else SKY
	var a=p+Vector2(18,386)
	S.slab(g,Rect2(a,Vector2(738,69)),ink,"0c1f30",11)
	var baseline=title(choices.variations[0])
	S.caption(g,a+Vector2(0,44),334,"全遮住    "+baseline,21,SKY)
	S.caption(g,a+Vector2(339,44),53,"›",27,S.FADE)
	S.caption(g,a+Vector2(398,44),326,"现在选    "+title(q),22,ink)
