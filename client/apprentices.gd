extends RefCounted

const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
const INK=Color("153247")
const NAMES={"heard":"使徒传达","silent":"传话中断"}
const STEPS=["托付","观斧","观锤","成斧","用斧","成锤","用锤","换代"]

# Only observation, fabrication and completed work appear in the public record.
static func journal(ui,d):
	var g=ui.g
	var s=d.school
	g.line("工匠与学徒",GOLD,20)
	g.line("观摩 %d 次   ·   做出 %d 件   ·   用上 %d 件"%[s.visits,s.made,s.used],MINT,16)
	g.note("神谕传到工匠耳边，工匠还得愿意示范。外乡后辈亲自做出工具，用它采回木石，才算一次异地传承。")
	if not g.past:ui.small(g.body,"去神殿请工匠授艺  ›",func():ui.show("神殿",0,"传话"),0,0)
	var here=find_case(ui)
	if here:ui.small(g.body,"‹  回到两名学徒",func():ui.show("学堂"),0,0)
	elif ui.guide.has("visit"):ui.small(g.body,"重看弦月与两名学徒",func():move(ui,"heard",809),0,0)
	if s.notes.is_empty():
		g.line("尚无人看过神谕促成的示范。把授艺地点选在外乡学徒常去的地方，再看看工匠有没有出发。",DIM)
		return
	g.line("各时代共见证 %d 次异地传承"%s.foreign,GOLD,17)
	g.line("下方只列最近的记录。同一位后辈或同一聚落，每个时代只为同一神明作证一次。",DIM,14)
	var shown=0
	for e in s.notes:
		g.line("%d 时    %s    ·    %s"%[e.t,e.name,e.kind],GOLD if e.kind=="异地传承" else LIGHT,17)
		var patron="晨星" if int(e.by)==1 else "弦月"
		g.line("%s  %s    →    %s  %s"%[ui.clan(e.from),e.master,ui.clan(e.home),e.name],DIM,15)
		g.line("%s #%d   ·   第 %d 代向第 %d 代学习"%[e.tool,e.serial,e.young,e.old],MINT,15)
		if e.kind=="异地传承":g.line("第 %d 时看过示范，本次为%s作证。"%[e.when,patron],LIGHT,15)
		if ui.guide.is_empty() or here and e.t>=ui.guide.visit["from"]:ui.step_button(e.t,e.p,"地点  "+ui.address(e.p))
		else:ui.small(g.body,"在地图上看  "+ui.address(e.p),func():ui.visit(e.p),0,0)
		shown+=1
		if shown>=16:break

static func find_case(ui):
	var d=ui.guide.get("visit")
	if d:
		for k in NAMES:
			var t=str(int(ui.g.state.t))
			if ui.g.world==d.worlds[k] and d.views[k].has(t):return [d,k,d.views[k][t]]
	return []

static func move(ui,k,t):
	var d=ui.guide.visit
	ui.gallery.open({"page":"学堂","world":d.worlds[k],"p":d.p,"zoom":3.1,"t":int(t)})

static func story(k,a):
	var t=int(a.t)
	if t==792:return "弦月选了阿初，请他转告工匠去外乡教人。两边花了同样的神力，只有这一句话能否传出去的区别。"
	if k=="silent":
		if t<852:return "阿初的消息没能送到。两位年轻人仍在各自谋生，这一次也就没机会跟着两位工匠学艺。"
		return "阿舟44也有了石斧，阿鱼45拿着木斧。这里没有那次示范的见证。他们自己取得的成果，不能记在弦月名下。"
	match t:
		809:return "阿舟44在近处看见了阿舟的短柄石斧。他还得自己备木取石，把看过的做法试出来。"
		816:return "阿鱼45也赶上了这场示范。这次看到的是另一位工匠手里的长柄石锤。"
		832:return "短柄石斧做好了。师傅给人看的那把是 119 号，阿舟44手里这一把是他新做的 141 号。"
		833:return "阿舟44用上了新斧。第一处外乡聚落有了传人，另一处还在等。"
		852:return "阿鱼45做成了 146 号长柄石锤。它还没带回任何东西。"
		854:return "这次石锤带回了木料。两处聚落都有了能自己做、自己用的后辈。弦月赢下了这一时代的跨文明影响胜利。"
		_:return "道路时代结束，河谷进入农耕时代。两件工具都还在，上一时代的胜利留在了史书里。"

static func page(ui):
	var g=ui.g
	var v=find_case(ui)
	if not v:
		ui.small(g.body,"回到亲历河谷",ui.gallery.back)
		return
	var d=v[0]
	var k=v[1]
	var a=v[2]
	var t=int(a.t)
	g.line("弦月与两名学徒",GOLD,22)
	g.line("第 %d 时    ·    %s    ·    %s"%[t,a.age,NAMES[k]],MINT,16)
	var bar=g.row(g.body,4)
	for side in NAMES:
		ui.small(bar,NAMES[side],func():move(ui,side,t),157,2 if k==side else 0)
	var r
	for j in d.ticks.size():
		if j%4==0:r=g.row(g.body,4)
		var hour=int(d.ticks[j])
		ui.small(r,STEPS[j]+" "+str(hour),func():move(ui,k,hour),79,2 if t==hour else 0)
	g.note(story(k,a))
	g.line("同一小时",GOLD,17)
	for side in NAMES:
		var row=d.views[side][str(t)]
		g.line("%s    听到 %d    观摩 %d    传承 %d"%[NAMES[side],row.people,row.visitors,row.settled],MINT if k==side else DIM,16)
	g.line("只计这一次传话带来的结果。",DIM,14)
	for b in a.subjects:
		var header=g.row(g.body,4)
		ui.small(header,"%s  ·  %s    %s  ›"%[ui.clan(b.n),b.name,b.act],func():ui.visit(b.p),0,0)
		if b.path:
			var line=b.path[0]
			g.line("第 %d 时看过%s的%s"%[line[0],line[3],line[4]],LIGHT,15)
		if b.held:g.line("手持%s #%d    已用 %d 次"%[b.held,b.serial,b.worked],MINT,15)
		else:g.line("手上还没有工具",DIM,15)
	if a.won:g.line(("上一时代" if t==864 else "本时代")+"    弦月  ·  "+a.won,GOLD,17)
	var links=g.row(g.body,4)
	ui.small(links,"查看授艺记录",func():ui.show("学法",0,"传艺"),157,0)
	ui.small(links,"返回亲历河谷",ui.gallery.back,157,0)
	g.line("两边都从第 792 小时出发。传话中断时，仅移去使徒待传的这条消息。种子 %d。"%d.seed,DIM,14)
	g.queue_redraw()

static func draw(ui):
	var g=ui.g
	var v=find_case(ui)
	if not v:return
	var entries=v[2].subjects
	for i in entries.size():
		var a=entries[i]
		var at=g.screen(int(a.p))
		var color=MINT if i else GOLD
		var pin=at+Vector2(78,54) if i else at-Vector2(78,54)
		var bounds=g.get_viewport_rect().size
		pin.x=clampf(pin.x,80,bounds.x-80)
		pin.y=clampf(pin.y,26,bounds.y-26)
		var label=a.name+" · "+(a.stage if a.stage else a.act)
		g.draw_arc(at,6*g.zoom+i*4,0,TAU,32,INK,4)
		g.draw_arc(at,6*g.zoom+i*4,0,TAU,32,color,2)
		g.draw_line(at+(pin-at).normalized()*6*g.zoom,pin,color,2)
		ui.trial.pin(pin,label,color)
