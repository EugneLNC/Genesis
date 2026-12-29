extends SceneTree

# This creates the actual game scene without a socket, model, or save. Optionally
# accept a recorded public frame to exercise the 13-person warehouse at hour 4053.
const Main=preload("res://main.gd")
const SITE=130+167*256
var g
var capture_dir=""
var errors=[]

func _initialize():
	run.call_deferred()

func check(ok,msg):
	if not ok:
		errors.append(msg)
		push_error(msg)

func fixture():
	var base=PackedByteArray()
	base.resize(65536*2)
	for p in 65536:base.encode_u16(2*p,4)
	var people=[]
	for i in 13:people.append([i+1,SITE,"human","阿禾"+str(i+1),1,"运粮",1,0])
	var f={"t":4053,"title":"仓边","season":"春","seed":750,"people":people,"custom":{},"sites":[],"events":[],"stores":[SITE],
		"changes":{},"society":{"groups":[{"id":1,"p":SITE,"name":"金穗","n":13,"tier":"城市","stock":20}],"nations":[]}}
	f.changes[str(SITE)]=52
	f.changes[str(SITE+2)]=60
	return {"state":f,"base":Marshalls.raw_to_base64(base)}

func screenshot(name):
	await process_frame
	await process_frame
	if capture_dir=="" or DisplayServer.get_name()=="headless":return
	await RenderingServer.frame_post_draw
	var img=root.get_texture().get_image()
	check(img.save_png(capture_dir.path_join("map-"+name+".png"))==OK,"Could not save capture")

func run():
	var args=OS.get_cmdline_user_args()
	# Match the exact value types produced by the real client's JSON decoder.
	var sample=JSON.parse_string(JSON.stringify(fixture()))
	for i in args.size():
		if args[i]=="--frame":sample=JSON.parse_string(FileAccess.get_file_as_string(args[i+1]))
		if args[i]=="--capture":
			capture_dir=args[i+1]
			DirAccess.make_dir_recursive_absolute(capture_dir)
	g=Main.new()
	g.args=[]
	g.listener=true
	root.add_child(g)
	await process_frame
	g.notice.hide()
	g.status={"speed":1,"paused":true,"busy":false,"model":false}
	g.world=3
	g.point=SITE
	g.focus_pt=g.pos_of(SITE)
	var s=sample.state
	var original=JSON.stringify(s)
	g.land.load_map(s,sample.base)
	g.map_widget.texture=g.land.minimap
	g.show_state(s,true)
	g.update_clock()
	var view=g.map_view
	if sample.has("site"):
		await check_recorded(sample)
		check(JSON.stringify(s)==original,"Recorded state changed")
		if errors.is_empty():print("MAP TRANSIT PASS ",s.t," · ",sample.site.queue.size()," actual waiters · ",s.traffic.roads.size()," road cells")
		g.queue_free()
		await process_frame
		quit(0 if errors.is_empty() else 1)
		return
	for band in 3:
		view.set_level(g,band)
		await screenshot(["world","town","close"][band])
		check(view.level(g.zoom)==band,"Wrong scale")
		if band==0:
			check(not g.land.visible and g.land.overview!=null,"Regional map missing")
			if DisplayServer.get_name()!="headless":
				check(view.tags.size()>0,"No settlement labels")
				if view.tags.size():
					var hit=view.tags[0]
					g.pick(hit[0].get_center())
					check(g.page=="聚落见闻" and g.point==hit[1].p,"Settlement marker not interactive")
					g.close_panel()
					g.point=SITE
					g.refresh_coord()
	check(view.occupants[SITE].size()==13,"Expected thirteen residents")
	var expected=view.occupants[SITE].duplicate()
	for i in 13:
		g.pick(g.screen(SITE))
		check(g.page=="此处","Cannot inspect crowd")
		var choices=g.body.get_children().filter(func(n):return n is Button and "  #" in n.text)
		check(choices.size()==13,"Missing resident")
		if choices.size()!=13:break
		choices[i].pressed.emit()
		check(g.page=="人物" and g.selected==expected[i],"Incorrect resident selected")
	g.pick(g.screen(SITE))
	await screenshot("warehouse")
	var stores=g.body.get_children().filter(func(n):return n is Button and n.text=="查看粮仓账本")
	check(stores.size()==1,"Crowded warehouse not selectable")
	if stores:stores[0].pressed.emit()
	check(g.page=="粮仓" and g.point==SITE,"Incorrect building selected")
	g.close_panel()
	check(JSON.stringify(s)==original,"Camera or selections changed the public frame")
	var unoccupied=s.duplicate(true)
	unoccupied.people=[]
	g.show_state(unoccupied,true)
	g.pick(g.screen(SITE))
	check(g.page=="粮仓","Store with no occupants must still open directly")
	g.close_panel()
	g.show_state(s,true)
	g.selected=0
	g.open_panel("引导")
	g.pick(g.screen(SITE))
	var targets=g.body.get_children().filter(func(n):return n is Button and "  #" in n.text)
	check(targets.size()==13,"Missing guidance target")
	if targets.size()==13:
		targets[9].pressed.emit()
		check(g.page=="引导" and g.selected==expected[9],"Wrong recipient")
	g.close_panel()
	var v=s.duplicate(true)
	var roads=[]
	for i in range(-5,6):roads.append([SITE+i,1+(i+5)%3])
	v.traffic={"queues":[[SITE,7,9]],"roads":roads,"sites":[[SITE,"store",2],[SITE-4,"bridge",1]]}
	g.selected=0
	g.show_state(v,true)
	await screenshot("traffic")
	check(view.queues.size()==1 and view.roads.size()==11 and view.sites.size()==2,"Transport not indexed")
	check(view.paths.size()==3 and not view.paths[0].is_empty(),"No road batch")
	if DisplayServer.get_name()!="headless":
		check(view.queue_hits.size()>0,"Waiting line not shown")
		if view.queue_hits.size():
			g.pick(view.queue_hits[0][0].get_center())
			check(g.page=="此处","Queue not inspectable")
	g.close_panel()
	g.past=true
	g.show_state(s,true)
	check(view.queues.is_empty() and view.roads.is_empty(),"Future transport leaked into replay")
	g.pick(g.screen(SITE))
	check(g.page=="此处","Past occupants inaccessible")
	check(g.body.get_children().all(func(n):return not n is Button or not "账本" in n.text),"A past building offered live inventory")
	if errors.is_empty():print("MAP PASS 3 scales, 13/13 occupants, warehouse, traffic, replay and frame invariance")
	g.queue_free()
	await process_frame
	quit(0 if errors.is_empty() else 1)

func check_recorded(sample):
	var s=sample.state
	var site=sample.site
	g.point=int(site.p)
	g.refresh_coord()
	g.notice.hide()
	g.map_view.set_level(g,1)
	await screenshot("observed-town")
	g.map_view.set_level(g,2)
	await screenshot("observed-street")
	check(g.map_view.queues[g.point][1]==site.queue.size(),"Wrong number of waiters")
	g.pick(g.screen(site.p))
	var button=g.body.get_children().filter(func(n):return n is Button and n.text=="排队与收据")
	check(button.size()==1,"Missing service details action")
	if not button:return
	button[0].pressed.emit()
	check(g.page=="通行","Service panel failed")
	g.show_traffic({"t":s.t,"p":site.p,"site":site})
	await screenshot("observed-queue")
	var list=g.body.get_children().filter(func(n):return n is Button and "等了" in n.text)
	check(list.size()==site.queue.size(),"Wrong number of receipt links")
