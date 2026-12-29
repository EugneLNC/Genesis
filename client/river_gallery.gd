extends RefCounted

# Offline atlas of real snapshots. Never drives a resident or mutates a save.
const GOLD=Color("ffda81")
const MINT=Color("87e2c2")
const LIGHT=Color("fff5dc")
const DIM=Color("b1c9d2")
var owner
var g
var pending={}

func mount(host):
	owner=host
	g=owner.g

func open(q):
	if g.past:g.back_live()
	owner.jump=q
	if g.world==q.world:owner.arrive()
	else:g.send("open",{"id":int(q.world)})

func seek(q):
	pending=q
	g.send("atTime",{"t":int(q.t)})

func receive(m):
	if pending.is_empty():return
	if m.has("error"):pending={};return
	if not m.has("past") or m.past.t!=pending.t:return
	var q=pending
	pending={}
	if g.world==q.world:
		owner.show(q.get("page","竞逐"),q.get("actor",0),q.get("tab",""),q.get("version",0))

func back():
	if g.past:g.back_live()
	owner.show("示例")

func city():
	var d=owner.guide.city
	g.line("同一片河谷",GOLD,22)
	g.line("同一种子 · 同一镜头 · 期间没有外界干预",MINT,15)
	var here=d.frames[-1]
	var i=0
	for j in d.frames.size():
		var v=d.frames[j]
		if v.t==g.state.t:
			here=v
			i=j
		var caption="第 %d 时    %d 人    %d 栋房舍"%[v.t,v.n,v.homes]
		g.button(g.body,caption,func():photo(v),0,2 if v.t==g.state.t else 0)
	g.line("田舍和粮仓",GOLD,18)
	var last=d.frames[maxi(0,i-1)]
	for term in [["房屋","homes"],["粮仓","stores"],["田地","fields"],["存粮","stock"],["路面","roads"]]:
		var key=term[1]
		var num=int(here.get(key,0))
		var delta=num-int(last.get(key,0))
		g.line("%s     %d    %s"%[term[0],num,"比上一张 %+d"%delta if i else ""],LIGHT)
		owner.bar_chart(num,d.frames[-1].get(key,1),"d4a950")
	g.note("这四张旧照只存下里程碑。切换照片时，视角始终对准同一处草地。房屋和道路数统计整张地图。")
	g.button(g.body,"查看此时的营造记录",func():owner.show("营造"))
	g.button(g.body,"回到观察指南",back)

func photo(v):
	open({"page":"旧照","t":v.t,"p":v.p,"zoom":1.55,"world":v.world})

func school():
	if not owner.guide.has("school"):return
	var changes=owner.guide.school
	if g.world!=changes[0].world:return
	var r=g.row(g.body,4)
	for q in changes:
		owner.small(r,"第 %d 时 · #%d"%[q.t,q.v],func():open({"t":q.t,"world":q.world,"page":"学法","tab":"个人","actor":q.person,"version":q.v,"p":q.point,"zoom":3.2}),162,2 if owner.chosen==q.v else 0)
	for q in changes:
		if q.v!=owner.chosen:continue
		g.line("第 %d 时，阿枫按传闻去找 %d 份存粮，亲眼看到 %d 份。"%[q.missed,q.heard,q.seen],MINT,16)
		g.line("观察副本在这两个时刻分别花 5 点神力洞察。",DIM,14)

func dragons():
	if not owner.guide.has("animals"):return
	var rows=owner.guide.animals
	if g.world!=int(rows[0].world) and g.world!=int(rows[1].world):return
	g.line("六只赤焰龙   ·   对照",GOLD,20)
	var r=g.row(g.body,3)
	for row in rows:
		owner.small(r,"野外捕食" if row.lead=="wild" else "供养至第 60 时",func():open({"page":"神殿","tab":"收支","p":row.p,"zoom":3.15,"world":row.world}),162,2 if row.world==g.world else 0)
		if row.world!=g.world:continue
		var o=row.stats
		g.line("第 132 时   ·   存活 %d 只   ·   新生 %d 只"%[o.alive,o.born],MINT,18)
		g.line("吐焰 %d 次，烧毁 %d 处。累计花费 %.2f 神力。"%[o.flames,o.ruins,o.spent],LIGHT,16)
		var rr=g.row(g.body,3)
		for t in [1,60,132]:
			owner.small(rr,"第 %d 时"%t,func():open({"page":"神殿","tab":"收支","world":row.world,"p":row.p,"t":t,"zoom":3.15}),105,2 if g.state.t==t else 0)
		if g.past:g.line("下方账本只到当前回看时刻。",DIM,14)
	g.line("繁衍、捕猎和损毁都不再收取神力。",DIM,15)

func sites():
	if not owner.guide.has("sites") or g.world!=owner.guide.sites.world:return
	var picks=owner.guide.sites.examples
	for row in [["冲积沃土","旱原","芦泽"],["矿脊","密林","木桥"]]:
		var bar=g.row(g.body,4)
		for s in row:
			for x in picks:
				if x.label==s:
					owner.small(bar,s,func():owner.visit(x.p);owner.show("地块"),104,2 if x.p==g.point else 0)


func farmer():
	if not owner.guide.has("farmer"):return
	var farm=owner.guide.farmer
	if g.world!=farm.world:return
	var row=g.row(g.body,4)
	for item in farm.entries:
		var outcome="重新试种" if item.version==farm.entries[-1].version else "放弃初稿"
		owner.small(row,"第 %d 时 · %s"%[item.t,outcome],func():open(item),164,2 if owner.chosen==item.version else 0)
	if owner.chosen==farm.entries[-1].version:
		g.line("第二天，阿宁试了三种办法，只留下一种。",MINT,16)
		g.button(g.body,"看同一块地怎样收成   ›",func():owner.show("试田",0,"抢收"),0,2)
	else:
		g.line("第一轮试收多了一份粮。换了八组天气，几乎没余粮的田反而翻倍。",MINT,16)
	g.line("观察副本在这两个时刻各用 5 点神力洞察。",DIM,14)

func field_course():
	if not owner.guide.has("farmer") or g.world!=owner.guide.farmer.world:
		back()
		return
	var farm=owner.guide.farmer
	var row=g.row(g.body,3)
	for text in ["抢收","留种","沿用","汇总"]:
		owner.small(row,text,func():owner.show("试田",0,text),80,2 if owner.section==text else 0)
	var names=["原来","AI 提案","本人试种后"]
	var tones=["97b1bf","efb760","85d5a6"]
	if owner.section=="汇总":
		g.line("另换天气   ·   1,008 块试田",GOLD,20)
		g.line("三种办法用同一批地。每块都扣掉一份种子。",DIM,15)
		var h=farm.held
		for i in 3:
			var k=[h.old,h.raw,h.merged][i]
			g.line("%s    每季净粮 %.3f"%[names[i],k.rate],Color(tones[i]),17)
			owner.bar_chart(k.rate,12,tones[i])
			g.line("未在冬前收割 %d 块    不足两份 %d 块"%[k.late,k.short],LIGHT,15)
			g.line("合计净粮 %d 份    占田 %d 小时"%[k.net,k.hours],DIM,15)
		g.note("每季按 168 小时折算。早收可以腾地，但只种一次，净粮总数反而少了 %d 份。"%int(h.old.net-h.merged.net))
		var f=farm.follow
		g.line("回到村里   ·   第 %d 至 %d 时"%[f.start,f.end],GOLD,18)
		g.line("两条分支从同一时刻出发。阿宁用新法播了 %d 次，实际改变选种 %d 次。"%[f.sown,f.changed],LIGHT,16)
		g.line("全图累计收获    %d → %d 份"%f.harvest,DIM,16)
	else:
		for s in farm.samples:
			if s.label!=owner.section:continue
			var m="有水渠" if s.canal else ("铺了碎木" if s.mulch else "无渠、无覆田")
			g.line("第 %d 块   ·   %s   ·   %s"%[s.index,s.soil,m],GOLD,18)
			g.line("第 %d 时播种。冬天前还可生长 %d 小时。"%[s.t,503-s.t],DIM,15)
			for i in 3:
				var z=s.rows[i]
				var crop="麦" if z.crop=="wheat" else "豆"
				g.line("%s   ·   种%s   ·   收 %d 份"%[names[i],crop,z.n],Color(tones[i]),18)
				owner.bar_chart(z.hours,288,tones[i])
				g.line("等了 %d 小时   ·   %s   ·   净得 %d 份"%[z.hours,"过冬" if z.over else "冬前收割",z.n-1],LIGHT,15)
			var explain={"抢收":"等麦熟会错过霜期。改种豆能少占田 %d 小时，但这茬少收 %d 份。"%[s.rows[0].hours-s.rows[2].hours,s.rows[0].n-s.rows[2].n],"留种":"这片旱原种豆只够留种。阿宁记住了这个例外，宁可让麦子留在田里过冬。","沿用":"离霜期还远，改种并没有必要。三种办法的选择相同。"}
			g.note(explain[owner.section])
			g.line("横条表示从播种到收成占用的时间。这是另设的试田，原村庄的收成见「汇总」。",DIM,15)
	g.button(g.body,"‹  回到阿宁的选种办法",func():open(farm.entries[-1]))
	g.button(g.body,"回到观察指南",back)

func teaching():
	if not owner.guide.has("transfer"):return
	var lesson=owner.guide.transfer
	var q=null
	for z in lesson.cases:
		if z.world==g.world:q=z
	if q==null:return
	g.line("阿溪的"+lesson.name+"   ·   受控会面",GOLD,18)
	var r=g.row(g.body,4)
	for z in lesson.cases:
		owner.small(r,z.title,func():transfer(z,z.rows[-1]),162,2 if g.world==z.world else 0)
	var timeline=g.row(g.body,3)
	var stage=null
	for mark in q.rows:
		if mark.t==g.state.t:stage=mark
		owner.small(timeline,"%d"%mark.t,func():transfer(q,mark),62,2 if mark.t==g.state.t else 0)
	if stage:
		for pupil in stage.pupils:
			if int(pupil.id) not in [int(q.ids.front()),int(q.ids.back())]:continue
			var detail="来旁听"
			if pupil.get("watch"):detail="观摩中"
			if pupil.get("made"):detail="做出石斧 #%d，尚未用过"%pupil.made
			if pupil.get("use"):detail="第 %d 时独立用上石斧"%pupil.use
			g.line("%s    %s   ·   %s"%[owner.clan(pupil.tribe),pupil.name,detail],MINT if pupil.get("use") else LIGHT,15)
		g.line("已独立实践的外乡社群     %d / 2"%stage.count,GOLD,16)
		owner.bar_chart(stage.count,2,"88d8b3")
	g.line("两组都安排了相识的来客。每人带一木一石，自己决定是否学，能不能做，何时用。",DIM,15)

func transfer(q,stage):
	open({"page":"竞逐","tab":"诸神","world":q.world,"p":owner.guide.transfer.p,"zoom":3.2,"t":stage.t})

func honours(d):
	if not owner.guide.has("marks"):return
	var active=null
	for k in owner.guide.marks:
		if g.world==k.world:active=k
	if not active or g.state.t<active.start or g.state.t>active.t:return
	var titles=["军事","经济","科技","外交","文化","信仰","信众","神格","传艺"]
	var bar
	for i in owner.guide.marks.size():
		var q=owner.guide.marks[i]
		if i%3==0:bar=g.row(g.body,3)
		owner.small(bar,titles[i],func():open(q),106,2 if active.world==q.world else 0)
	var row=g.row(g.body,3)
	var prev=active.duplicate()
	prev.t=active.start
	owner.small(row,"前一小时   %d"%prev.t,func():open(prev),163,2 if g.state.t==prev.t else 0)
	owner.small(row,"胜出时   %d"%active.t,func():open(active),163,2 if g.state.t==active.t else 0)
	if g.state.t==prev.t:
		g.line("第 %d 号河谷   ·   %s   ·   尚未达标"%[active.seed,active.name],GOLD,17)
		var list=d.pantheon if active.god else d.worlds
		for nation in list:
			if nation.id!=active.id:continue
			for q in nation.progress:
				if q.name==active.via:
					owner.progress_rows([q])
		g.line("可从这里另开分支，改变接下来的结果。",DIM,15)
	else:
		g.line("第 %d 号河谷   ·   %s   ·   %s"%[active.seed,active.name,active.via],GOLD,17)
