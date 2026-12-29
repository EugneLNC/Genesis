extends RefCounted

# When the map changes, freeing thousands of nested JSON values all at
# once can stall the main thread. Retain a few shallow slices of the old
# rows, then drop only our references between draws. No writes to a frame,
# no thread hand-off, and at most one old set regardless of packet rate.
var current={}
var rows=[]

func hold(data:Array,size:int):
	for start in range(0,data.size(),size):
		rows.append(data.slice(start,start+size))

func replace(snapshot:Dictionary):
	if is_same(current,snapshot):return
	if not current.is_empty():
		rows.clear()
		var society=current.get("society")
		if society:
			hold(society.get("pairs",[]),128)
			hold(society.get("groups",[]),48)
			hold(society.get("parties",[]),64)
		var traffic=current.get("traffic")
		if traffic:hold(traffic.get("roads",[]),768)
		hold(current.people,384)
		rows.append(current.changes)
	current=snapshot if snapshot.get("people",[]).size()>=512 else {}

func service():
	if rows.is_empty():return
	var budget:int=Time.get_ticks_usec()+1900
	while not rows.is_empty():
		rows.pop_back()
		if Time.get_ticks_usec()>=budget:break
