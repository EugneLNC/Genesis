extends "res://rivers_checks.gd"
# Only instantiated by --rivers-video. Every image comes from the running
# Godot viewport. No state changes during a historical cut; the first shot is live.
const FPS=12
var folder=""
var number=0
var strip
var index_tag
var words
var shots=[]

func subtitle(tag,description):
	index_tag.text=tag
	words.text=description
	strip.move_to_front()
	await g.get_tree().process_frame
	await g.get_tree().process_frame
	strip.reset_size()
	strip.position=Vector2(720-roundf(strip.size.x*.5),111)
	await g.get_tree().process_frame
	expect(strip.position.x>=292 and strip.position.x+strip.size.x<=1155,"caption fits "+description)

func record(seconds,tag="",caption="",realtime=false):
	if tag!="":await subtitle(tag,caption)
	var frames=roundi(seconds*FPS)
	var info={"at":number,"frames":frames,"world":g.world,"t":g.state.t,"past":g.past,"page":g.page,"caption":words.text,"camera":[g.focus_pt.x,g.focus_pt.y,g.zoom]}
	var start=Time.get_ticks_usec()
	var live=[]
	for i in frames:
		if realtime:
			while Time.get_ticks_usec()-start < i*1000000.0/FPS-14000:await g.get_tree().process_frame
		var image=await g.captured_frame()
		expect(image!=null and image.get_size()==Vector2i(1920,1080),"render size")
		if realtime:
			live.append(image)
			continue
		if image.save_jpg(folder+"/%05d.jpg"%number,.96)!=OK:
			g.shutdown(1)
			return
		number+=1
	info["end"]=g.state.t
	info["durationMs"]=(Time.get_ticks_usec()-start)*.001
	if realtime:
		g.send("pause")
		await until(func():return g.status.paused,"pause live")
		for image in live:
			if image.save_jpg(folder+"/%05d.jpg"%number,.96)!=OK:
				g.shutdown(1)
				return
			number+=1
	shots.append(info)
	print("CUT ",JSON.stringify(info))

func crossing(i,h,seconds,caption):
	var ui=g.rivers
	var race=ui.guide.race
	ui.trial.seek(i,h)
	await until(func():return g.world==race.methods[i].world and g.past and ui.trial.pending<0 and g.page=="试运" and g.state.t==race.t+h,"synchronize cart")
	var record_=ui.trial.current()
	expect(int(g.origin[int(race.id)][0][1])==record_.p,"cart on route")
	await record(seconds,["原路线","AI 初改","AI 再改"][i],caption)
	shots[-1]["cart"]=[i,h,record_.p,record_.bag]

func play(host):
	g=host
	var ui=g.rivers
	var data=ui.guide
	expect(g.page=="示例" and data.has("farmer") and data.has("marks"),"requires observation archive")
	folder=g.args[3]+"/reel-"+str(int(Time.get_unix_time_from_system()))
	expect(DirAccess.make_dir_recursive_absolute(folder)==OK,"create capture directory")
	print("CAPTURING ",folder)
	strip=g.panel(Vector2.ZERO,400,124,1,1,15)
	strip.z_index=25
	var line=g.row(strip,20)
	index_tag=g.label(line,"",25,g.GOLD)
	var rule=g.label(line,"│",24,g.DIM)
	rule.modulate.a=.68
	words=g.label(line,"",26,g.LIGHT)
	await browse(chapter("两岸争渡"))
	g.close_panel()
	g.focus_pt=Vector2(128.5,128.5)
	g.zoom=2.03
	g.render()
	g.send("speed")
	g.send("pause")
	await until(func():return not g.status.paused and g.state.t>0,"live world")
	await record(4.5,"河谷纪元","三个文明，一条河。他们会怎样在这里生活？",true)
	await browse(chapter("一片河谷"))
	var start=data.city.frames[0]
	var last=data.city.frames[-1]
	var notes=["最初有 %d 人，%d 栋房舍。"%[start.n,start.homes],"村子沿着河湾长大。","%d 人时，房屋和田地已连成一片。"%data.city.frames[2].n,"第 %d 小时，河谷已有 %d 人。"%[last.t,last.n]]
	for j in data.city.frames.size():
		var v=data.city.frames[j]
		ui.gallery.photo(v)
		await until(func():return g.page=="旧照" and g.state.t==v.t,"settlement year")
		await record(2.25 if j<3 else 3.25,"同一片土地",notes[j])
	await browse(chapter("哪里种粮"))
	press("冲积沃土")
	await until(func():return ui.cache.get("terrain",{}).get("name")=="冲积沃土","alluvium")
	press("农产")
	await delay(.4)
	await record(3.5,"河边种麦","河滩肥沃，遇到春汛却会减产。")
	press("矿脊")
	await until(func():return ui.cache.get("terrain",{}).get("name")=="矿脊","hill")
	press("险要")
	await delay(.4)
	await record(3.5,"换到高处","守军看得更远，也更容易找到掩护。")
	await browse(chapter("阿宁"))
	await until(func():return ui.cache.get("chosen",{}).get("kind")=="田作","sowing")
	press("第 462 时")
	await until(func():return g.past and ui.cache.get("chosen",{}).get("id")==data.farmer.entries[0].version,"first crop")
	await record(3.5,"阿宁的试田","AI 最初的选种办法，换块地试反而多了歉收。")
	press("第 486 时")
	await until(func():return ui.cache.get("chosen",{}).get("id")==data.farmer.entries[-1].version,"next crop")
	press("看同一块地")
	press("留种")
	await delay(.3)
	await record(3.5,"再次试种","再改一次。她还记下了亲手试过的例外。")
	press("汇总")
	await delay(.3)
	await record(4,"换块地看","1008 块试田中，低收从 38 块降到 27 块。")
	await browse(chapter("阿夏"))
	await crossing(0,0,3.5,"同局试运。出发两小时后，桥会被冲断。")
	await crossing(0,1,.75,"他走向最近的那座桥。")
	await crossing(0,2,2,"洪水来了，他丢了整车粮。")
	for h in range(3,12):
		await crossing(0,h,.25 if h<11 else 1.75,"绕到南桥过河，到达时已是空手。")
	await crossing(1,2,3,"只改了一次，他还是没能保住粮。")
	await crossing(2,0,1.25,"再来一次，粮、路和天气都一样。")
	for h in range(1,11):
		await crossing(2,h,.42 if h<10 else 3.5,"他记住了遇险的渡口，提前转向南桥。" if h<10 else "第十小时，三份粮全送到了。")
	press("查看 #")
	await until(func():return g.page=="学法" and ui.cache.get("chosen",{}).get("kind")=="行路","code")
	await record(3,"行路手记","每次失败之后，能回看他究竟改了什么。")
	await browse(chapter("石斧"))
	await record(3,"安排会面","来客跟阿溪做出了石斧。这样就算学会了吗？")
	press("211")
	await until(func():return g.state.t==211 and ui.cache.get("immortal"),"teaching")
	await record(3.5,"手艺过了河","两人都独立用上石斧，传艺才算成功。")
	await browse(chapter("胜负"))
	press("前一小时")
	await until(func():return g.past and g.state.t==data.marks[0].start and not ui.cache.get("winner") and find_button(g.body,"胜出时")!=null,"before win")
	await record(2.75,"一场自主对局","占住据点之后，补给也得跟上。")
	press("胜出时")
	await until(func():return not g.past and g.state.t==data.marks[0].t and ui.cache.get("winner"),"first win")
	await record(3,"一小时后","这场仗决出了一个时代的赢家。")
	await browse(chapter("有些时代"))
	await record(4,"另一条河谷","也有些时代，直到结束都没有霸主。")
	var report=FileAccess.open(folder+"/shots.json",FileAccess.WRITE)
	report.store_string(JSON.stringify({"fps":FPS,"frames":number,"cuts":shots,"checks":passed},"  "))
	report.close()
	print("RIVERS_REEL ",number," ",folder)
	g.shutdown(0)
