extends SceneTree
# Headless-only driver. Nothing in the shipped scene uses this channel.
# Packets include the real line terminator, compression and fragmented reads.
class Channel:
	var path:String
	var index=0
	var data=PackedByteArray()
	var offset=0
	func _init(folder):
		path=folder
	func get_status():
		return StreamPeerTCP.STATUS_CONNECTED
	func poll():pass
	func disconnect_from_host():pass
	func get_available_bytes():
		if offset>=data.size():
			var next=path.path_join(str(index)+".packet")
			if not FileAccess.file_exists(next):return 0
			data=FileAccess.get_file_as_bytes(next)
			if data.is_empty() or data[-1]!=10:
				data=PackedByteArray()
				offset=0
				return 0
			index+=1
			offset=0
		return mini(data.size()-offset,63731)
	func get_data(n):
		offset+=n
		return [OK,data.slice(offset-n,offset)]
	func put_data(bytes):
		print("TOUR_CMD ",bytes.get_string_from_utf8().strip_edges())
		return OK

class Valley:
	extends "res://main.gd"
	func connect_core():
		reader.reset()
		peer=Channel.new(args[1])
		online=true

func _initialize():
	var argv=OS.get_cmdline_user_args()
	if DisplayServer.get_name()!="headless" or argv.size()!=4 or argv[0]!="tour" or argv[2]!="rivers":
		quit(2)
		return
	var valley=Valley.new()
	valley.name="Valley"
	root.add_child.call_deferred(valley)
