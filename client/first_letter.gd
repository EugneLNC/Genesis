extends RefCounted
# An optional, offline walkthrough of the ordinary front door. Feed the real
# Godot viewport directly to an encoder. No desktop capture, intermediate
# frame folder, overlay, artificial state, timeline edits or alternate camera.
const FPS=18
var g
var test
var frames=0
var cuts=[]
var io={}
var encoder
var output=""
var good=true

func begin(folder):
	output=folder.path_join("first-letter.partial.mp4")
	if FileAccess.file_exists(output):return false
	var command=PackedStringArray(["-loglevel","error","-nostats","-n","-f","image2pipe","-framerate",str(FPS),"-vcodec","mjpeg","-i","pipe:0","-an",
		"-vf","scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1",
		"-color_primaries","bt709","-color_trc","bt709","-colorspace","bt709",
		"-c:v","libx264","-threads","4","-crf","15","-preset","fast","-movflags","+faststart",output])
	io=OS.execute_with_pipe("ffmpeg.exe",command,true)
	if not io.get("stdio"):return false
	encoder=io.stdio
	return true

func record(tour):
	test=tour
	g=test.g
	if DisplayServer.get_name()=="headless" or not g.front.play_test:return test.expect(false,"需要实际窗口")
	if not begin(g.args[3]):return test.expect(false,"未能启动编码，或目标文件已存在")
	await walk()
	encoder.close()
	var end=Time.get_ticks_msec()+20000
	while OS.is_process_running(io.pid) and Time.get_ticks_msec()<end:
		await g.get_tree().create_timer(.12).timeout
	if not test.expect(good and not OS.is_process_running(io.pid) and FileAccess.file_exists(output),"实机画面合成"):return
	print("FIRST_LETTER ",JSON.stringify({"frames":frames,"fps":FPS,"cuts":cuts}))

func film(scene,seconds,until=null):
	var first=frames
	var stamp=Time.get_ticks_usec()
	var view=g.state.t
	var camera=[g.focus_pt.x,g.focus_pt.y,g.zoom]
	var page=g.front.page if g.front.visible else g.page
	var travelled=0.0
	var last_time=view
	for i in roundi(seconds*FPS):
		if until and until.call():break
		while Time.get_ticks_usec()-stamp<i*1000000.0/FPS-10500:
			await g.get_tree().process_frame
		var img=await g.captured_frame()
		if img==null or img.get_size()!=Vector2i(1920,1080) or not OS.is_process_running(io.pid):
			good=false
			return test.expect(false,"实机录制尺寸与编码")
		if until and until.call():break
		if not g.front.visible:travelled=maxf(travelled,Vector2(camera[0],camera[1]).distance_to(g.focus_pt)+absf(camera[2]-g.zoom))
		last_time=g.state.t
		var bytes=img.save_jpg_to_buffer(.97)
		if bytes.is_empty() or not encoder.store_buffer(bytes):
			good=false
			return test.expect(false,"写入视频")
		frames+=1
	var shot={"section":scene,"first":first,"n":frames-first,"elapsed":(Time.get_ticks_usec()-stamp)/1e6,"world":g.world,"from":view,"to":last_time,"cameraTravel":travelled,"page":page,"past":g.past,"camera":camera}
	cuts.append(shot)
	print("TAKE ",scene," ",shot.from," - ",shot.to," (",shot.n,")")
	return true

func walk():
	var s=g.wind
	var x=g.futures
	if not await film("title",2.4):return
	if not await test.press("河谷故事"):return
	if not await film("shelf",1.9):return
	if not await test.press("一封信"):return
	if not await film("opening",4.5):return
	if not await test.press("从这里开始"):return
	if not await film("loading",1.15,func():return not g.front.visible):return
	if not await test.until(func():return not g.front.visible and s.mode=="setup" and s.d.get("book") and s.d.book.v==78,"真正进入传书",42):return
	await test.frames(8)
	if not await film("map",3.3):return
	if not await test.press("芦苇"):return
	if not await test.until(func():return s.d.p==34938,"芦苇"):return
	await test.frames(6)
	if not await film("deliver",3.2):return
	if not await test.press("送去芦苇"):return
	if not await film("foresight",1.65,func():return x.watching):return
	if not await test.until(func():return x.watching,"新手稿送达",60):return
	await test.frames(4)
	if not await film("following",19.0,func():return x.last):return
	if not await test.until(func():return x.last and g.page=="翌日" and g.state.t==208 and g.status.paused,"一天以后",36):return
	if not test.expect(x.last.wind.rewrites==1 and x.last.wind.readers==2,"实况确认"):return
	await test.frames(5)
	if not await film("tomorrow",5.4):return
	if not await test.press("看收信人走过的"):return
	if not await test.until(func():return s.open_case.get("name")=="阿竹" and s.hour==12,"阿竹的两条路",10):return
	if not test.expect(s.open_case.left[12][1]=="采石" and s.open_case.right[12][1]=="收割","选择真的改变"):return
	await test.frames(5)
	if not await film("choice",4.8):return
	if not await test.press("新稿后来"):return
	if not await test.until(func():return s.mode=="study","新稿的由来"):return
	if not await film("rewrite",3.2):return
	if not await test.press("跟到第三天"):return
	if not await test.until(func():return g.status.get("letterEnd") and not g.status.paused,"继续观察"):return
	await test.frames(4)
	if not await film("days",3.7,func():return g.status.paused):return
	if not await test.until(func():return g.state.t==256 and s.mode=="study" and g.status.paused,"满三天",60):return
	await test.frames(5)
	if not await film("proof",4.6):return
	if not await test.press("看阿棠怎么收割"):return
	if not await test.until(func():return g.past and g.state.t==229 and s.mode=="paper","收割现场",18):return
	if not test.expect(s.after.scene.x.initial==76 and s.after.scene.x.actual==86,"记录确实来自同一次收割"):return
	await test.frames(6)
	await film("harvest",6.8)
