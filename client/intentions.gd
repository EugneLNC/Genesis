extends RefCounted
# Render observations of a voluntary aim. No aim, branch or answer is written
# to the simulation by these actions. Before / after are positions in history.
const S=preload("res://path_signs.gd")
const GOLD=Color("ffda81")
const IVORY=Color("fff6de")
const MINT=Color("8de5c3")
const SKY=Color("99d8f4")
const FADE=Color("b2c8d0")
const CORAL=Color("ffa988")
const TERMS={"food":"饱食","water":"水分","hp":"体力","bag":"随身的粮食","wood":"木料","stone":"石料","give":"分出去的粮","tell":"送出的信","deposit":"存进仓的粮","walk":"离起点的距离","quality":"材料完好率"}
const UNIT={"food":" 点","water":" 点","hp":" 点","bag":" 份","wood":" 份","stone":" 份","give":" 份","tell":" 封","deposit":" 份","walk":" 格","quality":"%"}
var section=0
var cursor=0
var cache={}
var original={}
var return_to_menu=false

func value(key,n):
	if n==null:return "没测到"
	var num=str(int(n)) if is_equal_approx(float(n),roundf(float(n))) else "%.1f"%n
	return num+UNIT.get(key,"")

func spent_text(x):
	var e=x.get("spent")
	if not e or not e.seen:return ""
	var words="%d 小时里，%d 小时记作「%s」"%( [e.seen,e.same,x.act] )
	if e.other and e.otherHours:words+="，%d 小时在「%s」"%[e.otherHours,e.other]
	words+="。"
	if e.moved:words+="其中有 %d 小时换了位置。"%e.moved
	if e.waiting:words+="排队占了 %d 小时。"%e.waiting
	if not x.ok and e.first and not x.get("ended"):
		words+="第 %d 小时曾达到目标，到期又没守住。"%e.first
	return words

func reply(item):
	return "没等到结果" if item.get("ended") else "没有发生劳作" if item.after==null else "如愿了" if item.ok else "没能做到"

func compare_text(item):
	if item.get("retargeted"):return "同样在"+item.after+"，换了目标"
	return item.before+"  →  "+item.after

func evidence(u):
	var out=[]
	var dup={}
	var people={}
	if not u.get("audits"):return out
	for row in u.audits.get("examples",[]):
		if int(row.t)<u.get("since",0):continue
		var key=row.before+"/"+row.after
		if dup.has(key) or people.has(row.who):continue
		dup[key]=true
		people[row.who]=1
		out.append(row)
	return out

func link(g,u):
	var cases=evidence(u)
	var label="大家给自己定了什么打算？"
	if cases:label=cases[0].name+"改了主意  ·  "+compare_text(cases[0])
	var btn=g.rivers.small(g.body,label+"   ›",func():start(g,u),0,2)
	btn.tooltip_text="过去的目标达成了吗？亲眼验证这些结果有没有改变下一次选择。"

func start(g,u,menu=false,select_id=0):
	cache=u
	if select_id and u.get("audits"):
		cache=u.duplicate(true)
		var all=cache.audits.examples
		for i in all.size():
			if int(all[i].id)==select_id:
				all.push_front(all.pop_at(i))
				break
	cursor=0
	return_to_menu=menu
	section=0 if evidence(u) else 1
	g.lessons.switch(g,"intentions")

func turn(g,kind,n=0):
	section=kind
	cursor=n
	g.lessons.switch(g,"intentions")

func restore(g):
	if g.past and not original.get("past",false):g.back_live()
	if original.get("world",-1)==g.world and original.get("past") and (not g.past or int(g.state.fid)!=original.fid):
		g.dawn.begin(g,{},[{"t":original.t,"p":original.point,"fid":original.fid}],"aim-return")
		return
	finish_return(g)

func finish_return(g):
	if not original:return
	var r=original
	original={}
	if r.world!=g.world:return
	g.lessons.study=r.study
	g.lessons.hour=r.hour
	g.rivers.section="群体"
	g.page="学法"
	g.card.show()
	g.point=r.point
	g.focus_pt=r.loc
	g.zoom=r.scale
	g.refresh_coord()
	g.repaint_tabs()
	g.render()
	g.lessons.switch(g,"intentions")

func page(g):
	if not cache:return
	var r=g.rivers
	var rows=evidence(cache)
	var list=cache.list.filter(func(x):return x.end>=cache.since)
	if not rows:section=1
	g.line("前几次的成败，能改变下一步吗？",GOLD,19)
	var tabs=g.row(g.body,5)
	if rows:g.dawn.wide(r.small(tabs,"改主意的那一刻",func():turn(g,0),142,2 if section==0 else 0))
	g.dawn.wide(r.small(tabs,"自定的打算",func():turn(g,1),110,2 if section==1 else 0))
	g.notes_book.links(g)
	if cache.get("workshops"):r.small(g.body,"如果只告诉他们成败呢？   ›",func():workshops(g),0,0)
	if section==0:page_compare(g,rows)
	else:page_goals(g,list)
	var footer=g.row(g.body,6)
	g.dawn.wide(r.small(footer,"‹  看整体变化",func():g.lessons.switch(g,"overview"),120,0))
	if g.dawn.active():g.dawn.wide(r.small(footer,"演示目录",func():g.dawn.home(g),104,0))
	elif not g.past:g.dawn.wide(r.small(footer,"更新",func():update(g),84,0))

func workshops(g):
	g.lessons.switch(g,"workshops")

func list_meetings(g):
	g.clear_body()
	g.scroll.scroll_vertical=0
	g.busy_label.text="会面时，他们聊了什么？"
	g.line("同一次讨论，两种讲法",GOLD,19)
	g.note("两边都知道想做什么、做了多久、最后有没有办成。左边改写时缺了一页，看不见那些时间具体花在了哪儿。挑一次讨论，看看谁的选择会变。")
	for v in cache.get("workshops",[]):
		var x=v.duplicate()
		x.meeting=true
		var b=g.button(g.body,"第 %d 稿   ·   %s   ›"%[v.id,"、".join(v.acts)],func():g.choice_lens.start(g,x),0,0)
		b.clip_text=true
		g.line(g.book.stamp(v.t)+"   %d 人交流，%d 段亲历。"%[v.size,v.firsthand],FADE,15)
	g.rivers.small(g.body,"‹   回到打算簿",func():g.lessons.switch(g,"intentions"))

func update(g,planned=0,cards=false,movie=false):
	g.rivers.show("学法",0,"群体")
	g.lessons.requested={"view":int(g.rivers.request),"aims":true,"planned":planned,"cards":cards,"movie":movie}

func page_compare(g,rows):
	var r=g.rivers
	cursor=clampi(cursor,0,rows.size()-1)
	var e=rows[cursor]
	g.line(e.name+"    ·    "+g.book.stamp(e.t),SKY,16)
	g.line(compare_text(e),IVORY,21)
	var line="上次没能达成的打算，也在这次能看到的记录里。" if failure(e) else "这一次，能看到自己最近 %d 次打算的结果。"%e.previous.size()
	g.note(line+"同一个人、同一时刻，把这些结果暂时遮住再问一次，选择就变了。")
	var previous=failure(e)
	if previous and previous.get("spent"):g.line("上次想"+previous.idea+"。"+spent_text(previous),SKY,16)
	var go=g.button(g.body,"跟着"+e.name+"走一回    ›",func():replay(g,proof(e)),0,2)
	go.tooltip_text="从以前的尝试，一直看到决定发生的那一刻"
	if int(e.t)>int(cache.since):
		r.small(g.body,"拿掉哪次经历，会改主意？   ›",func():g.choice_lens.start(g,e,true),0,1)
		r.small(g.body,"两个选择，一天后有何不同？    ›",func():g.choice_lens.start(g,e),0,1)
	if rows.size()>1:
		for k in range(1,mini(rows.size(),4)):
			var index=(k+cursor)%rows.size()
			var x=rows[index]
			r.small(g.body,x.name+"   ·   "+compare_text(x)+"  ›",func():turn(g,0,index),0,0)
	var a=cache.audits
	g.line("抽查 %d 次选择，%d 次因看见记录而改了行动或目标地点。私有记忆和手稿都保留。"%[a.count,a.changed],FADE,15)
	g.line("改变选择不代表过得更好。另一种选择没有真的执行。",FADE,15)

func page_goals(g,rows):
	var r=g.rivers
	var n=int(cache.done)
	g.note("大家自己定下目标和期限。已有 %d 次到了约定的时刻，%d 次如愿，%d 次落空，%d 次没有结果。"%[n,cache.met,cache.short,cache.unknown])
	if not rows:
		g.line("等他们走完第一段路。",SKY,16)
		return
	var group={}
	if cache.fields.size()>1:
		var tab=g.row(g.body,6)
		for f in cache.fields:
			var d=f.check
			group[d]=true
			var j=group.size()-1
			r.small(tab,TERMS[d].left(3),func():turn(g,1,j),77,2 if j==cursor else 0)
			if group.size()%4==0 and group.size()<cache.fields.size():tab=g.row(g.body,6)
	var arr=rows
	if group and cursor<group.size():
		var check=group.keys()[cursor]
		arr=rows.filter(func(e):return e.check==check)
	if not arr:
		g.line("最近的经历里还没有这一类。",FADE,16)
	for x in arr.slice(0,4):
		var caption=x.name+"    ·    "+TERMS[x.check]+"   "+value(x.check,x.goal)
		var b=r.small(g.body,caption+"   ›",func():replay(g,story(x)),0,0)
		b.add_theme_color_override("font_color",MINT if x.ok else CORAL if x.after!=null else FADE)
		g.line("换了做法   ·   "+reply(x) if x.get("earlier") else g.book.stamp(x.end)+"   ·   "+reply(x),FADE,15)
		if x.get("spent"):g.line(spent_text(x),IVORY,15)
	g.line("目标难度各不相同。"+("居民主动拿出了 %d 条结果，愿意和别人讨论。"%cache.shared if cache.get("shared") else "还没有人拿出自己的结果与人讨论。"),FADE,15)

func failure(e):
	for i in e.previous.size():
		var x=e.previous[e.previous.size()-i-1]
		if not x.ok and x.after!=null:return x
	return {}

func goal_text(x):
	return "%d 小时后，希望%s至少达到 %s。"%[x.hours,TERMS[x.check],value(x.check,x.goal)]

func scene(who,x,after):
	var key=x.check
	var label=TERMS[key]
	var p=x.place if after else x.p
	var t=x.end if after else x.t
	var heading=who.name+"的打算"
	var line="“"+x.idea+"”"
	var aside=goal_text(x)+"起初选择了「"+x.act+"」。"
	var tone=GOLD
	if after:
		heading=who.name+"这次"+reply(x)
		line=goal_text(x)
		if x.after!=null:line+="到时再看，"+label+"是 "+value(key,x.after)+"。"
		else:line+="这次没能验收。"
		aside="从「"+x.act+"」开始。" if x.act==x.last or not x.last else "一开始选了「"+x.act+"」，到这一刻正在「"+x.last+"」。"
		if x.get("spent"):aside=spent_text(x)
		if x.get("ended"):aside="这个人没能活到约定的时候。"
		tone=FADE if x.after==null else MINT if x.ok else CORAL
	return {"t":t,"p":p,"kind":"result" if after else "aim","heading":heading,"chapter":"自己定的打算","text":line,"aside":aside,
		"face":who.name+"   ·   "+(x.last if after and x.last else x.act),"tone":tone.to_html(),"paper":x.v,
		"who":who.who,"life":who.life,"goal":x}

func proof(e):
	var scenes=[]
	var older=failure(e)
	if not older and e.previous:older=e.previous[-1]
	if older:
		if older.end>older.t:scenes.append(scene(e,older,false))
		scenes.append(scene(e,older,true))
	var t="这一次，"+e.name+"选了「"+e.after+"」。把最近 %d 次打算的结果遮住，同一刻会选「%s」。"%[e.previous.size(),e.before]
	if e.retargeted:t=e.name+"要去"+e.after+"。遮住此前的结果，还是这件事，却换了目标。"
	var choice={"t":e.t,"p":e.p,"chapter":"这次换了主意","heading":e.name+"看过记录之后","face":e.name+"   ·   "+e.after,
		"text":t,"aside":"刚才只看了其中一次经历。这组对照拿掉了整份结果记录，私有记忆仍在。不能单独归功于某一回。",
		"kind":"decision","who":e.who,"life":e.life,"tone":MINT.to_html(),"paper":e.v,"decision":e}
	if e.previous.size()==1:choice.aside="两边的处境、可选行动、机会和记忆相同。只有右边的决定进入了实况。"
	if e.get("plan"):choice.aside+="\n接下来，"+goal_text(e.plan)
	scenes.append(choice)
	if e.get("result"):scenes.append(scene(e,e.result,true))
	return scenes

func story(x):
	var plan=[]
	var earlier=x.get("earlier")
	if earlier:plan.append(scene(x,earlier,true))
	var start=scene(x,x,false)
	if earlier:
		start.heading=x.name+"这回换了办法"
		start.aside+="上次从「"+earlier.act+"」起步。前后处境不同。"
	elif x.get("meeting"):
		start.aside+="这份手稿出自 %d 人的会面，当时有人分享过打算的成败。"%x.meeting.n
	plan.append(start)
	plan.append(scene(x,x,true))
	return plan

func replay(g,list):
	var path=list.filter(func(e):return int(e.t)>=cache.since and g.rivers.has_hour(int(e.t)))
	if not path:
		g.toast("这段见闻发生在本局的起点之前。")
		return
	original={"hour":g.lessons.hour,"study":g.lessons.study,"world":g.world,"past":g.past,"fid":int(g.state.fid),"t":int(g.state.t),"loc":g.focus_pt,"point":g.point,"scale":g.zoom}
	g.dawn.begin(g,{},path,"intention")

func focus(g,b):
	var item=g.origin.get(int(b.who))
	if item and int(item[0][6])==int(b.life):b.p=int(item[0][1])
	return b.p

func draw(g,b):
	var w=g.get_viewport_rect().size
	var pos=Vector2(floorf((w.x-356-596)/2),w.y-302)
	S.mark(g,b.p,b.face,Color(b.tone),0,35)
	if b.kind=="decision":
		var a=b.decision
		for i in 2:
			var pt=pos+Vector2(301*i,14)
			var ink=MINT if i else SKY
			S.slab(g,Rect2(pt,Vector2(294,134)),ink)
			S.caption(g,pt+Vector2(0,36),294,"看过结果   ·   实况" if i else "暂时遮住结果   ·   试算",18,ink)
			S.caption(g,pt+Vector2(0,82),294,a.after if i else a.before,26,IVORY)
			S.caption(g,pt+Vector2(0,115),294,("新目标" if i else "原目标") if a.retargeted else "实际选择" if i else "没有真的执行",16,FADE)
		return
	var x=b.goal
	var key=x.check
	var start=b.kind=="aim"
	var ink=Color(b.tone)
	S.slab(g,Rect2(pos,Vector2(596,156)),ink)
	S.caption(g,pos+Vector2(0,34),596,TERMS[key]+"     /     "+str(int(x.hours))+" 小时的打算",19,GOLD)
	for k in 3:
		var at=pos+Vector2(k*194+7,50)
		if k:g.draw_rect(Rect2(at,Vector2(1,90)),Color("436178"))
		S.caption(g,at+Vector2(0,27),194,["当时","想达到","后来"][k],17,SKY if k==0 else GOLD if k==1 else ink)
		var v="等结果" if k==2 and start else value(key,[x.before,x.goal,x.after][k])
		if k==0 and key=="quality":v="未试"
		S.caption(g,at+Vector2(0,70),194,v,25,ink if k==2 else IVORY)
