extends RefCounted

const TYPES={
	"steady":["平年","沿用河谷原有的降雨和野果。"],
	"wind":["风雨年","雨带随风移动。山脊挡雨，河湾积水，作物收成取决于一季的旱涝。"],
	"lean":["薄收年","雨势偏弱，野果约余一半，再生慢。考验水渠、草料和各村余粮。"]
}
const MAP={"暴雨":["345ea4","暴"],"有雨":["308dae","雨"],"晴间云":["4b957a","晴"],"干风":["b0542f","干"],"冬歇":["617692","冬"]}
static func choice(ui):
	var g=ui.g
	g.line("这一局的水土",ui.MINT,17)
	var bar=g.row(g.body,4)
	for key in TYPES:
		ui.small(bar,TYPES[key][0],func():ui.rain_mode=key;ui.show("开局"),104,2 if key==ui.rain_mode else 0)
	g.note(TYPES[ui.rain_mode][1])

static func open(ui,d,fill):
	var g=ui.g
	var sky=d.rain
	for where in d.area:
		if where.size()<14 or not where[4]:continue
		var pair=MAP[where[12]]
		fill.append([int(where[0]),Color(pair[0]),pair[1]])
	g.line("%s    %s   ·   %s"%[sky.mode,sky.wind,sky.sky],ui.GOLD,19)
	if sky.lee:g.line("迎风处有山，雨水有些留在了山那头。",ui.MINT,16)
	elif sky.shore:g.line("风掠过水面，这里更容易落雨。",ui.MINT,16)
	else:g.line("这片地没有山脊挡雨。",ui.LIGHT,16)
	if sky.risk:g.note("芦泽和沃土保水，连日暴雨也容易淹田。")
	if sky.get("exposure"):
		var v=sky.exposure
		g.line("这茬庄稼    ·    已生长 %d 小时"%v.hours,ui.GOLD,17)
		g.line("得雨 %d 时    缺水 %d 时    积涝 %d 时"%[v.rain,v.dry,v.flood],ui.LIGHT,16)
		g.line("干风里保住水分 %d 时    收成修正 %+d"%[v.water,sky.delta],ui.MINT,15)
	var whole=sky.whole
	g.line("全境收成    ·    共 %d 茬    %d 份粮"%[whole.fields,whole.ripened],ui.GOLD,17)
	g.line("雨水增收 %d 份    旱涝减收 %d 份"%[whole.bonus,whole.loss],ui.LIGHT,16)
	g.note("深蓝为暴雨，浅蓝为雨，橙色为干风。地块上的麦豆产量是地力估值，成熟时再结整季的账。")

static func personal(ui,d):
	if d.get("shore"):
		var h=d.shore
		ui.g.line("岸边的选择　·　%d 次暂缓探路"%h.times,ui.GOLD,18)
		ui.g.note("第 %d 时，他决定先%s。%s。"%[h.at,h.plan,h.reason])
		ui.small(ui.g.body,"看他改变主意的地方",func():ui.visit(h.from);ui.show("地块"),0,0)
	if d.get("bearing") and d.bearing.get("last"):
		var b=d.bearing
		ui.g.line("我的脚印　·　探路 %d 次"%b.probes,ui.GOLD,18)
		ui.g.note("第 %d 时，%s。两条路预计能多看到 %d 格和 %d 格地方。"%( [b.at,b.last.reason,b.last.unseen,b.last.more] ))
		ui.small(ui.g.body,"去看他犹豫的地方",func():ui.visit(b.last.from);ui.show("地块"),0,0)
	if d.get("junction") and d.junction.get("last"):
		var j=d.junction
		var h=j.last
		ui.g.line("该不该改道",ui.GOLD,18)
		ui.g.note("第 %d 时，眼下想%s，新办法建议%s。%s，决定%s。"%[h.at,h.from,h.to,h.reason,h.plan])
		ui.g.line("改道 %d 次  走老路 %d 次  实用改法 %d 次"%[j.agreed,j.kept,j.applied],ui.MINT,15)
		if j.get("queued") or j.get("reassigned"):
			ui.g.line("另有 %d 趟排队、%d 趟中断，未计入寻路得失。"%[j.get("queued",0),j.get("reassigned",0)],ui.LIGHT,15)
		if j.get("method"):
			for r in j.method.rules:
				ui.g.line("第 %d 时扑空。再遇到%s，试试%s。"%[r.at,r.when,"新路" if r.pick else "老路"],ui.LIGHT,15)
			ui.g.entry(j.method.code,78,func(_s):pass).editable=false
	var book=d.get("rainBook")
	if not book or not book.observations:return
	var g=ui.g
	g.line("在地头学看天",ui.GOLD,18)
	g.line("核过 %d 茬   ·   改写 %d 次   ·   换种 %d 次"%[book.observations.size(),book.v,book.trials],ui.MINT,15)
	if book.get("lastDoubt"):
		var no=book.lastDoubt
		g.note("第 %d 时没有照搬上回的教训。%s。"%[no.t,no.why])
	if book.get("rule"):
		for rule in book.rule.rules:
			g.note("第 %d 时的%s让人记住了教训。再遇到%s，想把%s换成%s。"%[rule.source,rule.proof,rule.condition,"小麦" if rule.from=="wheat" else "豆子","小麦" if rule.to=="wheat" else "豆子"])
		g.entry(book.rule.source,88,func(_s):pass).editable=false
	var seen=book.observations.duplicate()
	seen.reverse()
	for x in seen.slice(0,3):
		ui.small(g.body,"%s    第 %d 时   %s净收 %d 份"%[x.loss if x.loss else "平收",x.t,"小麦" if x.crop=="wheat" else "豆子",x.net],func():ui.visit(x.p);ui.show("地块"),0,0)
