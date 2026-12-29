extends RefCounted

# A live index into the existing observation book. We only keep routing
# information on the client, never an old resident's private program.
const GOLD=Color("ffdc85")
const MINT=Color("86e2c9")
const DIM=Color("b3cbd6")
const LIGHT=Color("fff7e0")
const CORAL=Color("ffa886")
const FILTERS={"all":"全部","local":"自修","used":"已用","learning":"学法有变"}
var seq=0
var book={}
var index_key="all"
var index_skip=0
var owner=0
var waiting=0
var walk=preload("res://walk_back.gd").new()

func open(g,id=0,life=0,filter_key="all",skip=0):
	if g.past or not g.rivers.active():return
	if owner!=g.world:
		index_key="all"
		index_skip=0
	g.follow=false
	owner=g.world
	if not id:
		index_key=filter_key
		index_skip=skip
	book={"id":id,"life":life,"filter":filter_key,"skip":skip}
	seq+=1
	waiting=0
	g.page="进化记录"
	g.card.show()
	g.clear_body()
	g.scroll.scroll_vertical=0
	g.busy_label.text="进化记录"
	g.rivers.small(g.body,"‹  返回演化",func():g.rivers.show("学法"),0,0)
	g.line("正在查阅本局的行动与改写…",DIM,16)
	g.send("paths",book.merged({"request":seq}))

func refresh(g):
	if owner!=g.world or book.is_empty():open(g);return
	open(g,book.id,book.life,book.filter,book.skip)

func at_fork(g,d):
	var c=d.adopted.course
	g.follow=false
	owner=g.world
	book={"id":int(d.person),"life":int(d.life),"filter":"all","skip":0}
	g.page="进化记录"
	g.clear_body()
	g.busy_label.text="当时的岔路"
	g.note("回到第 %d 时，核对阿白的脚印…"%c.at)
	g.rivers.small(g.body,"‹  返回实况",func():g.rivers.show("阿白实况"))
	waiting=0
	another(g,{"person":d.person,"life":d.life,"v":c.version,"t":c.begin},c.at)

func probe(g,d,r,period):
	if g.past or g.page!="进化记录" or owner!=g.world:return
	if waiting:
		g.toast("上一次对照还在推演。")
		return
	seq+=1
	waiting=seq
	g.send("practice",{"id":d.id,"life":d.life,"version":r.v,"begin":period.begin,"request":seq})
	g.toast("正在重走当时的路，世界照常运行。")

func receive(g,m):
	if owner!=g.world or g.past or g.page!="进化记录":return
	if m.has("paths") and m.paths.request==seq and m.paths.world==owner:
		draw_book(g,m.paths)
	if m.has("proofError") and waiting and m.proofError.request==waiting:
		waiting=0
		refresh(g)
		g.toast(m.proofError.message)
	if m.has("practice") and waiting and m.practice.request==waiting and m.practice.world==owner:
		waiting=0
		g.notice.hide()
		var v=m.practice
		v.prior=("改向"+v.comparison.tested) if v.comparison.tested else "这一步交还本能"
		v.practice=true
		g.compare_version(v)

func draw_book(g,d):
	var ui=g.rivers
	g.clear_body()
	g.scroll.scroll_vertical=0
	g.busy_label.text="进化记录" if not d.id else d.name+"的进化记录"
	var nav=g.row(g.body)
	if d.id:
		ui.small(nav,"‹  所有居民",func():open(g,0,0,index_key,index_skip),115,0)
		ui.small(nav,"看人物",func():g.select_person(int(d.id)),86,0)
	else:
		ui.small(nav,"‹  返回演化",func():ui.show("学法"),116,0)
		ui.small(nav,"专项复盘",func():ui.show("学法",0,"AI"),98,0)
	ui.small(nav,"刷新",func():refresh(g),72,0)
	if g.status.get("classroom"):ui.small(g.body,"‹  返回阿白实况",func():ui.show("阿白实况"))
	var s=d.overall
	if d.id:
		g.line("%s  #%d  ·  第 %d 次生命"%[d.name,d.id,d.life],GOLD,19)
	else:
		g.line(("已洞察的居民" if d.limited else "本局居民")+"   ·   第 %d 时"%d.t,GOLD,19)
	g.line("写下 %d 版    采纳 %d 版    用过 %d 版"%[s.total,s.adopted,s.used],LIGHT,17)
	g.line("其中自己改写 %d 版，有 %d 版付诸行动。"%[s.local,s.independent],MINT,16)
	var bar=g.row(g.body)
	for key in FILTERS:
		var tab=ui.small(bar,FILTERS[key],func():open(g,d.id,d.life,key),80 if key=="learning" else 62,2 if key==d.section else 0)
		tab.tooltip_text="改过对经历的判断或生成新行动的方法。" if key=="learning" else "筛选下方记录，上方数字仍为全览。"
	if d.items.is_empty():
		if s.total:
			g.note("这个筛选条件下还没有记录。被否决的方案仍能在「全部」里查看。")
		elif d.limited and not d.id:
			g.note("先在地图上点一名居民，花神力洞察他。这里只展示你能了解的这一世。")
		else:
			g.note("还没有个人策略。遇到严重挫折时，开启自动 AI 的居民可以写下第一版。已有的学法在本地也能继续改进。")
		ui.small(g.body,"看日常学习与实践  ›",func():ui.show("学法",d.id,"个人"),0,0)
		return
	if d.id:
		g.line("从最近一次往前读。展开能查代码，有逐时记录时还能只换一步。",DIM,15)
		for r in d.items:edition(g,d,r)
	else:
		g.line("点一位居民看他如何改主意。次数只算行动落实过的版本。",DIM,15)
		for entry in d.items:
			var r=entry.focus
			var b=ui.small(g.body,"%s  #%d    写下 %d 版 · 用过 %d 版   ›"%[entry.name.left(6),entry.id,entry.total,entry.used],func():open(g,entry.id,entry.life,d.section),0,0)
			b.clip_text=true
			b.tooltip_text=entry.name+"的第 %d 次生命"%entry.life
			g.line("%d 时   %s   ·   %s"%[r.t,origin(r),r.status],MINT if r.used else DIM,15)
	if d.count>d.take:
		var more=g.row(g.body)
		if d.skip:ui.small(more,"‹ 更新",func():open(g,d.id,d.life,d.section,d.skip-d.take),83,0)
		g.label(more,"%d–%d / %d"%[d.skip+1,d.skip+d.items.size(),d.count],15,DIM)
		if d.skip+d.take<d.count:ui.small(more,"更早 ›",func():open(g,d.id,d.life,d.section,d.skip+d.take),83,0)

func origin(r):
	return (str(r.source)+" → " if r.source else "")+r.v

func edition(g,d,r):
	var ui=g.rivers
	var record=g.row(g.body)
	ui.small(record,origin(r)+"  ›",func():g.send("version",{"version":r.v}),117,2 if r.used else 0)
	g.label(record,"%d 时 · %s"%[r.t,r.status],15,LIGHT if r.adopted else CORAL)
	g.line(("自己动笔" if r.source else "AI 提议")+"  ·  "+r.reason.left(84),GOLD,16)
	if r.change:g.line(r.change.left(63)+("…" if r.change.length()>63 else ""),LIGHT,16)
	if r.get("writer") or r.get("audit"):
		g.line("256 种经历里，改了 %d 种判断、%d 种写法。"%[r.get("audit",0),r.get("writer",0)],MINT,15)
	if r.get("offered"):
		g.line("判断 %d 次    交还本能 %d 次    落实 %d 次"%[r.offered,r.delegated,r.used],LIGHT,15)
	if r.used and r.get("first"):
		g.line("第 %d 时首次用上"%r.first+("，第 %d 时还在用。"%r.last if r.get("last") and r.last>r.first else "。"),DIM,15)
	if r.get("turn"):
		g.line("%d 时   %s → %s   ·   与前一小时相比"%[r.turn.t,r.turn.before,r.turn.after],MINT,15)
	if r.get("stop"):g.line(r.stop,CORAL,15)
	if r.get("wait"):g.line("继续看到第 %d 时，查清后来有没有吃上饭。"%r.wait,GOLD,15)
	if r.get("lastCheck"):
		g.line("%d 时，本人决定%s   ·   %s"%[r.lastCheck.t,r.lastCheck.action,r.lastCheck.detail],MINT,15)
	for s in r.samples:
		g.line("第 %d–%d 时，用过 %d 次，结束时生命 %d、饱食 %d。"%[s.begin+1,s.end,s.used,s.hp,s.food],LIGHT,15)
		var q=g.status.get("classroom")
		if q and q.person==d.id and s.begin==323 and not q.get("startSeen"):
			g.line("这段路出发时没有洞察，不能追溯当时的私人决定。",DIM,15)
		else:ui.small(g.body,"重走这段路  ·  只改一步",func():probe(g,d,r,s),0,2)
	ui.small(g.body,r.v+" 的代码与试跑  ›",func():g.send("version",{"version":r.v}),0,0)

func another(g,v,hour,turn=""):
	if g.past or g.world!=owner or waiting:return
	seq+=1
	waiting=seq
	g.page="进化记录"
	g.send("practice",{"id":v.person,"life":v.life,"version":v.v,"begin":v.t,"request":seq,"at":hour,"turn":turn})
	g.toast("从同一存档再走一次…")

func alternative(g,v):
	var ui=g.rivers
	var s=v.comparison
	var h=int(s.usedAt)
	var i=s.moments.find(s.usedAt)
	ui.small(g.body,"‹  回到"+v.actor+"的进化记录",func():refresh(g),0,0)
	var nav=g.row(g.body)
	if i>0:ui.small(nav,"‹ 前一步",func():another(g,v,s.moments[i-1]),83,0)
	g.label(nav,"第 %d 时  ·  %d/%d"%[h,i+1,s.moments.size()],16,GOLD)
	if i+1<s.moments.size():ui.small(nav,"下一步 ›",func():another(g,v,s.moments[i+1]),84,0)
	if not s.paths.is_empty():
		var bar=g.row(g.body)
		var facts=[]
		var detail=[]
		ui.small(bar,"本能",func():another(g,v,h),61,2 if not s.tested else 0)
		for p in s.paths:
			if p.has("ahead"):detail.append("%s %d/%d"%[p.dir,p.ahead,p.sideExits])
			if p.chosen:
				facts.push_front("当时向"+p.dir+"走进"+p.land)
				continue
			var b2=ui.small(bar,p.dir+" "+p.land.left(2),func():another(g,v,h,p.dir),76,2 if s.tested==p.dir else 0)
			b2.tooltip_text=p.land+"   ·   行走耗时 %.2f"%p.cost
		if facts:g.line(facts[0]+"。选一条当时能看到的路试走。",DIM,15)
		if detail:g.line("直行格数 / 侧出口数   ·   "+"   ".join(detail),MINT,14)
	walk.open(g,v)
