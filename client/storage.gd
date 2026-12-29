extends RefCounted

# A panel owns its timer. Closing or switching worlds must not keep polling.
var summary
var details
var recent
var progress
var hint
var buttons={}
var scope=""
var world=0

func amount(value):
	var n=abs(float(value))
	if n>=1000000000:return "%.2f GB"%(n/1000000000.0)
	if n>=1000000:return "%.1f MB"%(n/1000000.0)
	if n>=1000:return "%.1f kB"%(n/1000.0)
	return "%d B"%int(n)

func watch(ui):
	scope=ui.page
	world=ui.world
	summary=ui.note("正在读取存档占用…")
	details=ui.line("",ui.DIM,14)
	var timer=ui.put(summary,Timer.new())
	timer.wait_time=5.0
	timer.timeout.connect(func():
		if ui.page!=scope or not summary.is_visible_in_tree() or ui.world!=world:
			timer.stop()
			return
		ui.send("storage"))
	timer.start()
	ui.send("storage")

func panel(ui):
	watch(ui)
	recent=ui.line("",ui.MINT,16)
	progress=ui.line("",ui.GOLD,16)
	progress.visible=false
	var cap=ui.integer_field("新增上限（MB）",0,0,1000000,func(_n):pass)
	ui.line("0 为不限。到量后保存并暂停，采样和最后一次保存可能略超。",ui.DIM,14)
	hint=ui.line("",ui.GOLD,15)
	hint.visible=false
	buttons={}
	for mins in [5,30,60,180]:
		buttons[mins]=ui.button(ui.body,"演化 %d 分钟"%mins,func():
			cap.apply()
			ui.invoke("idle",{"minutes":mins,"addedMB":int(cap.value)})
			ui.close_panel())
	ui.button(ui.body,"停止并暂停",func():ui.invoke("idle",{"minutes":0});ui.close_panel())
	ui.line("关闭窗口后本机继续运行，需保持唤醒。时间到或需要你做决定时暂停。",ui.DIM,14)
	ui.line("已开启自动 AI，剩余额度约 ¥%.3f"%ui.status.budget.auto if ui.status.automation.enabled else "本地观察，不自动调用模型",ui.DIM,14)

func update(ui,data):
	if world!=int(data.world) or ui.world!=world or ui.page!=scope:return
	if not is_instance_valid(summary) or not summary.is_inside_tree():return
	var idle=scope=="挂机"
	if data.get("unavailable"):
		summary.text="内存世界，不写入磁盘" if data.get("memory") else "暂时无法读取存档大小"
		details.text="容量上限请使用 0。"
		if idle:
			recent.text="暂时无法估算新增量"
			progress.visible=false;hint.visible=false
			for mins in buttons:buttons[mins].text="演化 %d 分钟"%mins
		return
	var caption="本次临时存档" if data.temporary else "所有世界存档"
	var room="   ·   可用 "+amount(data.free) if data.free!=null else ""
	summary.text=caption+" "+amount(data.bytes)+room
	details.text="含临时日志 "+amount(data.logs)+("。不计原图集、项目和录像。" if data.temporary else "。不计项目和录像。")
	if not idle:return
	var sign="增加" if data.growth>=0 else "减少"
	var observed="近 %d 游戏时%s %s。"%[int(data.hours),sign,amount(data.growth)] if data.hours>0 else ""
	var basis="按近期增速" if data.measured else "按相近人口样本"
	recent.text=observed+basis+"，每分钟约 "+amount(data.perMinute)+"。人口变化会影响估算。"
	var remaining=int(ui.status.get("idle",0))/1000.0-Time.get_unix_time_from_system()
	progress.visible=remaining>0.0
	if progress.visible:
		progress.text="挂机中，约余 %d 分钟"%int(ceil(remaining/60.0))
		if data.added!=null:progress.text+=" · 已增 "+amount(data.added)
		if data.limit>0:progress.text+=" / "+amount(data.limit)
	var low=false
	for mins in buttons:
		var extra=mins*data.perMinute
		buttons[mins].text="演化 %d 分钟    预计 +%s"%[mins,amount(extra)]
		if data.free!=null and extra>=data.free:low=true
	hint.visible=low
	if low:hint.text="部分时长可能超过可用空间，建议缩短时间或设置上限。"
