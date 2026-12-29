extends RefCounted

# Profile responses arrive while the card is still open. Reuse unchanged
# controls only within one life and view. Never retain their old actions.
class Relay:
	var action:Callable
	var source:WeakRef
	var held=false
	func down():held=true
	func up():held=false
	func dispatch():
		var node=source.get_ref()
		if node and node.is_visible_in_tree() and not node.is_queued_for_deletion() and action.is_valid():
			action.call()

var writing=false
var scope=[]
var cursors={}

func begin(body,key):
	if scope!=key:
		trim(body,0)
		scope=key
	cursors[body]=0
	writing=true

func finish():
	writing=false
	for parent in cursors:trim(parent,cursors[parent])
	cursors.clear()

# A deferred scroll belongs to that exact card, not a new page selected
# by the player before layout finished.
func restore(scroll,body,offset):
	if offset>0 and body.get_child_count():
		restore_same.call_deferred(scroll,body,body.get_child(0),offset)

func restore_same(scroll,body,first,offset):
	if is_instance_valid(first) and first.is_visible_in_tree() and first.get_parent()==body:
		scroll.scroll_vertical=offset

func trim(parent,keep):
	for i in range(parent.get_child_count()-1,keep-1,-1):
		var old=parent.get_child(i)
		parent.remove_child(old)
		old.queue_free()

func take(parent,signature):
	var i=cursors.get(parent,0)
	cursors[parent]=i+1
	if i>=parent.get_child_count():return null
	var node=parent.get_child(i)
	# Don't switch to another action between mouse-down and release.
	if node.get_meta(&"_profile_style",[])==signature and not (node is Button and node.get_meta(&"_profile_action").held):
		return node
	trim(parent,i)
	return null

func row(ui,parent,gap):
	var sig=[&"row",gap]
	var n=take(parent,sig)
	if not n:
		writing=false
		n=ui.row(parent,gap)
		writing=true
		n.set_meta(&"_profile_style",sig)
	cursors[n]=0
	return n

func label(ui,parent,text,size,color,wrap):
	var sig=[&"text",size,color,wrap]
	var n=take(parent,sig)
	if not n:
		writing=false
		n=ui.label(parent,text,size,color,wrap)
		writing=true
		n.set_meta(&"_profile_style",sig)
	elif n.text!=text:n.text=text
	return n

func note(ui,text):
	var sig=[&"note"]
	var n=take(ui.body,sig)
	if not n:
		writing=false
		n=ui.note(text)
		writing=true
		n.set_meta(&"_profile_style",sig)
	elif n.text!=text:n.text=text
	return n

func button(ui,parent,text,fn,width,kind,index):
	var sig=[&"button",width,kind,index]
	var n=take(parent,sig)
	if not n:
		var relay=Relay.new()
		relay.action=fn
		writing=false
		n=ui.button(parent,text,relay.dispatch,width,kind,index)
		writing=true
		relay.source=weakref(n)
		n.button_down.connect(relay.down)
		n.button_up.connect(relay.up)
		n.set_meta(&"_profile_style",sig)
		n.set_meta(&"_profile_action",relay)
	else:
		n.get_meta(&"_profile_action").action=fn
		if n.text!=text:n.text=text
	return n
