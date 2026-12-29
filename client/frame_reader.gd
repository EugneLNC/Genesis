extends RefCounted

# Only immutable packet data crosses this thread. Godot nodes, cameras, textures,
# button callbacks and the TCP peer always belong to the game thread.
const MapView=preload("res://map_view.gd")
var thread=Thread.new()
var mutex=Mutex.new()
var wake=Semaphore.new()
var incoming=[]
var outgoing=[]
var done=false
var connection=0
var current=-1
var initialized=false
var tiles={}
var last={}

func start():
	thread.start(read_loop)

func stop():
	if not thread.is_started():return
	mutex.lock()
	done=true
	mutex.unlock()
	wake.post()
	thread.wait_to_finish()

func reset():
	# Never splice the last world's deltas into a new TCP stream. Keep the
	# pending wake count consistent: the decoder discards stale work itself.
	mutex.lock()
	connection+=1
	outgoing=[]
	mutex.unlock()

func put(packet):
	mutex.lock()
	incoming.append([connection,packet])
	mutex.unlock()
	wake.post()

func messages():
	mutex.lock()
	var data=outgoing
	outgoing=[]
	mutex.unlock()
	return data

func prepare(snapshot,snap):
	if snapshot.get("delta") and (snap or not initialized):return null
	var origin={}
	var positions={}
	var sections={}
	for a in snapshot.people:
		if not a is Array or a.size()<7 or typeof(a[0]) not in [TYPE_INT,TYPE_FLOAT] or typeof(a[1]) not in [TYPE_INT,TYPE_FLOAT]:return null
		var id=int(a[0])
		var p=int(a[1])
		if id<1 or p<0 or p>=65536 or positions.has(id):return null
		positions[id]=p
		origin[id]=[a,p if snap else last.get(id,p),p]
		var block=(p&255)>>4 | (p>>12)<<4
		if not sections.has(block):sections[block]=[]
		sections[block].append(id)
	if snapshot.get("delta"):
		snapshot.updated=snapshot.changes.keys()
		for key in snapshot.changes:
			var change=snapshot.changes[key]
			if change==null:tiles.erase(key)
			else:tiles[key]=change
		snapshot.changes=tiles.duplicate()
		snapshot.delta=false
	else:
		tiles=snapshot.changes.duplicate()
	var geo=MapView.new()
	geo.update(snapshot)
	last=positions
	initialized=true
	return [geo,origin,sections]

# Keep only numeric positions and tile codes here. Once a layout is
# published, the client owns it, including any attached controls.
func decode(bytes):
	if bytes.is_empty():return {"packet_error":true}
	var fid=0
	if bytes[0]==33:
		var part=bytes.find(58,1)
		if part<2 or part>19:return {"packet_error":true}
		var end=bytes.find(58,part+1)
		if end<=part+1 or end-part>9 or end>=bytes.size()-1:return {"packet_error":true}
		var number=bytes.slice(1,part).get_string_from_ascii()
		var length=bytes.slice(part+1,end).get_string_from_ascii()
		if not number.is_valid_int() or not length.is_valid_int():return {"packet_error":true}
		var expected=int(length)
		fid=int(number)
		if fid<0 or expected<=0 or expected>64*1024*1024:return {"packet_error":true}
		var raw=Marshalls.base64_to_raw(bytes.slice(end+1).get_string_from_ascii())
		if raw.is_empty():return {"packet_error":true}
		bytes=raw.decompress(expected,FileAccess.COMPRESSION_ZSTD)
		if bytes.size()!=expected:return {"packet_error":true}
	elif bytes[0]==126:
		var payload=Marshalls.base64_to_raw(bytes.get_string_from_ascii().substr(1))
		if payload.is_empty():return {"packet_error":true}
		bytes=payload.decompress_dynamic(64*1024*1024,FileAccess.COMPRESSION_GZIP)
	if bytes.is_empty():return {"packet_error":true}
	var parser=JSON.new()
	if parser.parse(bytes.get_string_from_utf8())!=OK:return {"packet_error":true}
	var msg=parser.data
	if not msg is Dictionary:return {"packet_error":true}
	if msg.has("state"):
		if not msg.state is Dictionary or not msg.state.get("people") is Array or not msg.state.get("changes") is Dictionary:return {"packet_error":true}
		if fid>0:msg.state.fid=fid
		msg.layout=prepare(msg.state,msg.has("base"))
		if msg.layout==null:return {"packet_error":true}
	return msg

func read_loop():
	while true:
		wake.wait()
		mutex.lock()
		if done:
			mutex.unlock()
			break
		var task=incoming.pop_front()
		var expected=connection
		mutex.unlock()
		if task[0]!=expected:continue
		if current!=expected:
			tiles={}
			last={}
			initialized=false
			current=expected
		var now=Time.get_ticks_usec()
		var msg=decode(task[1])
		msg.decode_us=Time.get_ticks_usec()-now
		mutex.lock()
		if expected==connection:outgoing.append(msg)
		mutex.unlock()
