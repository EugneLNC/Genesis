extends RefCounted
# Every observed change in the exhibit has its own start frame. The index
# contains no maps or alternate saves. Open any entry to simulate it again.
const P=preload("res://path_signs.gd")
const WHITE=Color("fff6de")
const GOLD=Color("ffda81")
const GREEN=Color("8ce9c0")
const RED=Color("ffa888")
const BLUE=Color("9edbff")
const GRAY=Color("b1c9d5")
const METRICS=["饱食","口粮","木料","石料","仓粮"]
const KEYS=[0,3,4,5]
var metric=0
var pick=0
var letter=0
var slice_id=0
var from_room=false
var slider
var detail
var hint

func cases_here(g):
	var place=g.dawn.find_room("steps")
	return place and int(place.id)==int(g.world) and g.dawn.guide.get("notebook") and g.dawn.guide.notebook.cases

func samples(g):
	return g.dawn.guide.notebook.cases

func families(g):
	if from_room and cases_here(g):return g.dawn.guide.notebook.families
	return g.lessons.study.get("families",[])

func links(g):
	if cases_here(g):
		var box=g.row(g.body,5)
		g.dawn.wide(g.rivers.small(box,"查 %d 次分岔"%samples(g).size(),func():catalog(g),150,1))
		g.dawn.wide(g.rivers.small(box,"四封信后来呢？",func():letters(g,true),143,1))
	elif g.lessons.study.get("families"):
		g.rivers.small(g.body,"信送到后，谁在沿用？   ›",func():letters(g,false),0,1)

func catalog(g):
	from_room=true
	g.lessons.switch(g,"all-days")

func letters(g,room):
	from_room=room
	var data=families(g)
	if not data:return
	letter=0
	# Start on the line of descent that still has the most readers.
	for i in data.size():
		if data[i].carrying>data[letter].carrying:letter=i
	g.lessons.switch(g,"families")

func value(e):
	if metric==4:return int(e.stock)
	return int(e.delta[KEYS[metric]]) if e.get("delta") else 0

func painted(v):
	return GREEN if v>0 else RED if v<0 else GRAY

func words(v):
	if not v:return "一样多"
	return ("多 " if v>0 else "少 ") + str(absi(v)) + (" 点" if metric==0 else " 份")

func move(g,i):
	var rows=samples(g)
	pick=clampi(i,0,rows.size()-1)
	var e=rows[pick]
	slider.set_value_no_signal(pick)
	var again="改了目标" if e.before==e.after else "本来会"+e.before+"，改成"+e.after
	detail.text="%d / %d    ·    %s    ·    %s"%[pick+1,rows.size(),e.name,g.book.stamp(e.t)]
	hint.text=again+"。一天后"+METRICS[metric]+words(value(e))+"。"
	hint.add_theme_color_override("font_color",painted(value(e)))
	g.queue_redraw()

func choose(g,m):
	metric=m
	g.lessons.switch(g,"all-days")

func extreme(g,signum):
	var entries=samples(g)
	var candidate=0
	for i in entries.size():
		if signum*value(entries[i])>signum*value(entries[candidate]):candidate=i
	move(g,candidate)

func first(g,movie=false):
	metric=0
	pick=24
	var e=samples(g)[pick]
	g.dawn.begin(g,g.dawn.find_room("steps"),[{"t":e.t,"planned":e.id,"cards":true,"movie":movie}],"aim-menu")

func look(g):
	var r=g.dawn.find_room("steps")
	var e=samples(g)[pick]
	g.dawn.begin(g,r,[{"t":e.t,"planned":e.id}],"aim-menu")

func returns(g):
	if from_room:
		var r=g.dawn.find_room("steps")
		g.dawn.begin(g,r,[{"t":r.hour,"fid":r.fid}],"aim-menu")
	else:g.lessons.switch(g,"overview")

func page(g):
	if not cases_here(g):return
	var r=g.rivers
	var counts=g.dawn.guide.notebook.census
	var rows=samples(g)
	g.line("改了主意之后的一天",GOLD,19)
	g.line("抽查 %d 次决定。能看到过去成败时，有 %d 次换了做法或去处。把这 %d 次各推演一天。"%[counts.sampled,rows.size(),rows.size()],WHITE,16)
	var tabs=g.row(g.body,4)
	for i in METRICS.size():
		g.dawn.wide(r.small(tabs,METRICS[i],func():choose(g,i),54,2 if i==metric else 0))
	var plus=rows.filter(func(e):return value(e)>0).size()
	var minus=rows.filter(func(e):return value(e)<0).size()
	g.line("多了 %d 次   ·   持平 %d 次   ·   少了 %d 次"%[plus,rows.size()-plus-minus,minus],BLUE,17)
	g.line("只遮住这一次思考能看到的几条结果。其他记忆保留，之后照常生活。",GRAY,15)
	detail=g.line("",GOLD,16)
	hint=g.line("",WHITE,16)
	slider=HSlider.new()
	slider.min_value=0
	slider.max_value=rows.size()-1
	slider.step=1
	slider.custom_minimum_size.y=30
	g.body.add_child(slider)
	slider.value_changed.connect(func(v):move(g,int(v)))
	var controls=g.row(g.body,4)
	g.dawn.wide(r.small(controls,"‹",func():move(g,pick-1),38))
	g.dawn.wide(r.small(controls,"增加最多",func():extreme(g,1),96,1))
	g.dawn.wide(r.small(controls,"减少最多",func():extreme(g,-1),96,1))
	g.dawn.wide(r.small(controls,"›",func():move(g,pick+1),38))
	move(g,pick)
	g.button(g.body,"回到他改主意的那一刻   ›",func():look(g),0,2)
	g.line("口粮指随身带的粮，仓粮看整个河谷。多带一份粮可能意味着此刻还没有吃。",GRAY,15)
	var back=g.row(g.body,6)
	g.dawn.wide(r.small(back,"‹  村民的打算",func():returns(g),130))
	g.dawn.wide(r.small(back,"四封信的去向",func():letters(g,true),130))

func family(g):
	var items=families(g)
	if not items:return
	var r=g.rivers
	var m=items[letter]
	var end=items[0].history[-1][0]
	g.line("第 %d 天，谁还在用这封信？"%(int(end/24)+1),GOLD,19)
	var tabs=g.row(g.body,4)
	for i in items.size():
		if i and i%4==0:tabs=g.row(g.body,4)
		var k=items.size()-i-1
		g.dawn.wide(r.small(tabs,"信 %d"%(i+1),func():letter=k;g.lessons.switch(g,"families"),66,2 if k==letter else 0))
	var msg="%d 人碰面后，AI 寄来「%s」。"%[m.size,m.title]
	g.line(msg,WHITE,17)
	g.line(m.idea,GRAY,15)
	g.line("原稿开始试用 %d 次。后来写出 %d 份后续版本，%d 份有人试过。"%[m.starts,m.children,m.tried],BLUE,16)
	if m.carrying:
		g.line("到第 %d 天，有 %d 人拿着原稿或后续版本。其中 %d 人学习时用的代码仍和信里完全一致。"%[int(end/24)+1,m.carrying,m.same],GREEN,16)
	else:g.line("统计结束时，已没有人拿着这一支的办法。",GRAY,16)
	if m.errors:g.line("这一支曾有 %d 次运行出错。出错后的退回不能算作主动拒绝。"%m.errors,RED,16)
	if from_room:
		g.button(g.body,"假如这封信没送到   ›",func():g.ink.sample(g,"steps",int(m.id)),0,2)
	else:g.button(g.body,"假如这封信没送到   ›",func():g.ink.open(g,int(m.id),int(m.t)),0,2)
	var foot=g.row(g.body,6)
	g.dawn.wide(r.small(foot,"‹  村民的打算" if from_room else "‹  回到演化",func():returns(g),112))
	if from_room:g.dawn.wide(r.small(foot,"改主意的那一天",func():catalog(g),139))
	g.line("同一人可以换版本、再试。沿用不代表更好，可从收到信的原时刻另做比较。",GRAY,15)

func box(g):
	return Vector2(floorf((g.get_viewport_rect().size.x-348-824)*.5),232)

func tap(g,screen):
	if g.page!="学法" or not g.card.visible:return false
	var pt=screen-box(g)
	if g.lessons.view=="all-days" and cases_here(g):
		if Rect2(75,107,716,258).has_point(pt):
			move(g,int((pt.x-75)*samples(g).size()/716.0))
		return true
	if g.lessons.view=="families":
		var list=families(g)
		if not list:return false
		var k=int((pt.y-74)/94)
		var low=clampi(int(letter/4)*4,0,maxi(0,list.size()-4))
		if pt.y>74 and pt.x>=0 and pt.x<824 and k>=0 and k<mini(4,list.size()-low):
			letter=low+mini(4,list.size()-low)-k-1
			g.lessons.switch(g,"families")
		return true
	return false

func sheet(g,at,caption,aside):
	P.slab(g,Rect2(at,Vector2(824,480)),BLUE,"102639fb",15)
	P.caption(g,at+Vector2(12,42),800,caption,24,WHITE)
	P.caption(g,at+Vector2(12,70),800,aside,16,GRAY)

func draw(g):
	if g.page!="学法" or not g.card.visible:return
	if g.lessons.view=="all-days" and cases_here(g):dots(g)
	elif g.lessons.view=="families":branches(g)

func dots(g):
	var at=box(g)
	var rows=samples(g)
	var x=rows[pick]
	var title="记录带来的差别   ·   一天后的"+METRICS[metric]
	var desc="每根柱是一次改主意。绿柱比没看记录时多，橙柱比没看时少。点一下看那一天。"
	sheet(g,at,title,desc)
	var step=716.0/rows.size()
	var mid=at+Vector2(75,233)
	var peak=1
	for e in rows:peak=maxi(peak,absi(value(e)))
	var scale=104.0/peak
	for layer in [-1,0,1]:
		var col=RED if layer<0 else GREEN if layer>0 else GRAY
		var text="多 %d"%peak if layer>0 else "少 %d"%peak if layer<0 else "相同"
		var pos=mid-Vector2(0,layer*104)
		g.draw_line(pos,pos+Vector2(716,0),Color("48647a"),1.0)
		g.draw_string(g.ui_font,pos-Vector2(59,-5),text,HORIZONTAL_ALIGNMENT_LEFT,58,15,col)
	for i in rows.size():
		var xval=mid+Vector2((i+.5)*step,0)
		var delta=value(rows[i])
		var bar=absf(float(delta)*scale)
		var pos=xval-Vector2(step*.37,bar if delta>0 else 0)
		if i==pick:
			g.draw_rect(Rect2((xval-Vector2(5,115)).round(),Vector2(10,230)),Color("ffc45838"))
			g.draw_line(xval-Vector2(0,112),xval+Vector2(0,112),GOLD,1)
			g.draw_circle(xval-Vector2(0,delta*scale),5,GOLD)
		g.draw_rect(Rect2(pos.round(),Vector2(maxf(1,floorf(step*.74)),maxf(bar,2))),painted(delta))
	var d1=rows[0].t
	var d2=rows[-1].t
	P.caption(g,at+Vector2(12,373),128,"第 %d 天"%(int(d1/24)+1),16,GRAY)
	P.caption(g,at+Vector2(680,373),144,"第 %d 天"%(int(d2/24)+1),16,GRAY)
	P.caption(g,at+Vector2(12,412),800,"%s    ·    %s    ·    %s → %s    ·    %s%s"%[g.book.stamp(x.t),x.name,x.before,x.after,METRICS[metric],words(value(x))],20,GOLD)
	P.caption(g,at+Vector2(12,449),800,"原有居民里，另有 %d 人至少一小时的行动、位置、体力或物资出现差别。"%x.others if x.others else "这一天，其他老住户的行动、位置、身体和储备都没看出不同。",17,GRAY)

func branches(g):
	var items=families(g)
	if not items:return
	var at=box(g)
	var low=clampi(int(letter/4)*4,0,maxi(0,items.size()-4))
	var count=mini(4,items.size()-low)
	var show=items.slice(low,low+count)
	show.reverse()
	var first=int(show[0].t)
	var end=first+1
	var hi=1
	for x in show:
		first=mini(first,int(x.t))
		for p in x.history:
			hi=maxi(hi,int(p[1]))
			end=maxi(end,int(p[0]))
	sheet(g,at,"AI 写下学法，村民又改了几代","金点是回信，绿线画出持有原稿或后续版本的人数，每天清晨统计。")
	for i in show.size():
		var x=show[i]
		var pos=at+Vector2(17,81+i*94)
		var is_chosen=x.id==items[letter].id
		var ink=GOLD if is_chosen else GRAY
		if is_chosen:g.draw_style_box(g.style("213e55","947548",9,0),Rect2(pos,Vector2(790,88)))
		var day="第 %d 天"%(1+int(x.t/24))
		P.caption(g,pos+Vector2(0,34),175,day+"    ·    信 %d"%(items.size()-low-count+i+1),16,ink)
		P.caption(g,pos+Vector2(0,63),175,x.title.left(10),16,WHITE)
		var prev=pos+Vector2(185+407.0*(x.t-first)/(end-first),69)
		g.draw_line(pos+Vector2(185,69),pos+Vector2(595,69),Color("506a78"),1)
		var origin=prev
		for point in x.history:
			var p=pos+Vector2(185+407.0*(point[0]-first)/(end-first),69-52.0*point[1]/hi)
			if p!=prev:g.draw_line(prev.round(),p.round(),GREEN,2)
			g.draw_rect(Rect2(p.round()-Vector2(2,2),Vector2(4,4)),GREEN)
			prev=p
		g.draw_circle(origin,5,GOLD)
		P.caption(g,pos+Vector2(602,34),181,"%d 份稿子有人试"%x.tried,16,GRAY)
		P.caption(g,pos+Vector2(602,63),181,"最后   %d 人"%x.carrying,19,ink)
	P.caption(g,at+Vector2(12,467),800,"从第 %d 天到第 %d 天    ·    原稿和后续版本合并计数，同一个人只算一次。"%[1+int(first/24),1+int(end/24)],15,GRAY)
