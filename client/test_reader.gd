extends SceneTree

# Real Godot worker, including simultaneous queue draining and reconnects.
const Reader=preload("res://frame_reader.gd")
var reader=Reader.new()
var count=0
var elapsed=0
var failed=false
var total=0
var received=0
var max_wait=0
var pool=[]
var began=0

func check(ok,what):
	if not ok:
		push_error("reader: "+what)
		failed=true
	count+=1

func sample(k,n,delta):
	var people=[]
	for i in range(n):
		people.append([i+1,12000+(i>>2)+k,"human","阿田"+str(i),1,"收割",1,0])
	var changes={"7221":48,"7052":52 if k%2==0 else null}
	if not delta:changes={"7221":48}
	var d={"state":{"changes":changes,"people":people,"t":k,"delta":delta,"farm":{"fields":[[7754,"wheat"]],"pens":[[5532,"hen"]]},"traffic":{"roads":[[7000,2],[7001,2]],"queues":[[7221,21,3]],"sites":[[7221,"store"]]}}}
	if not delta:d["base"]="map"
	var bytes=JSON.stringify(d).to_utf8_buffer()
	match k%3:
		0:return ("!%d:%d:"%[k+10,bytes.size()]+Marshalls.raw_to_base64(bytes.compress(FileAccess.COMPRESSION_ZSTD))).to_ascii_buffer()
		1:return ("~"+Marshalls.raw_to_base64(bytes.compress(FileAccess.COMPRESSION_GZIP))).to_ascii_buffer()
	return bytes

func _initialize():
	for s in ["","!", "!1", "!3:","!3:0:a","!-1:8:a","!a:3:b","!6:999999999:raw","{","[2]","null","{}x",'{"state":false}','{"state":{"changes":{},"people":[[1]]}}','{"state":{"changes":{},"people":[[1,99999,"f","n",1,"act",1]]}}']:
		check(reader.decode(s.to_utf8_buffer()).get("packet_error",false),"bad header/row "+s)
	check(reader.decode(sample(1,2,true)).get("packet_error",false),"orphan delta")
	for i in range(12):
		var people=3000 if i>=9 else (1000 if i>=2 else 80)
		pool.append(sample(i,people,i!=0))
	var args=OS.get_cmdline_user_args()
	total=12*(int(args[0]) if args.size() else 60)
	reader.start()
	call_deferred("exercise")

func exercise():
	began=Time.get_ticks_usec()
	for block in range(total/12):
		if block%3==0:
			for j in range(4):reader.put(pool[2])
			reader.reset()
		for bytes in pool:reader.put(bytes)
		var limit=Time.get_ticks_msec()+24000
		while received<(block+1)*12 and not failed and Time.get_ticks_msec()<limit:
			var batch=reader.messages()
			for m in batch:
				var k=received%12
				check(not m.get("packet_error",false),"broken packet after reset")
				if failed:break
				check(int(m.state.t)==k,"frame order")
				check(int(m.layout[1][1][2])==12000+k,"position")
				check(int(m.layout[1][1][1])==12000+maxi(0,k-1),"previous position")
				check(m.state.changes.has("7052")==((k%2)==0 and k!=0),"tile deletion")
				check(m.layout[0].occupants[12000+k].size()==4,"crowd")
				if k%3==0:check(int(m.state.fid)==k+10,"frame identity")
				# A published frame is owned by the client. Even a malicious
				# edit here must not affect the next delta or its previous point.
				m.layout[1][1][2]=111
				m.state.changes["7052"]=9999
				m.state.changes.erase("7221")
				check(m.layout[0].buildings.has(7221),"retained tile")
				elapsed+=m.decode_us
				max_wait=maxi(max_wait,m.decode_us)
				received+=1
			if batch.is_empty():await process_frame
		check(received==(block+1)*12,"read deadline")
		if failed:break
	reader.stop()
	print("RIVER_READER frames=",received," checks=",count," avg_us=",elapsed/maxi(1,received)," max_us=",max_wait," real_ms=",(Time.get_ticks_usec()-began)/1000.0," failed=",failed)
	quit(1 if failed else 0)