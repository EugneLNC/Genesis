extends RefCounted

# Cache world endpoints, doorways and crowd slots for
# the current ordered section list. Only the camera and animation uniforms
# change on a redraw. Keep text, the selected sprite and its ring in order.
const Strips=preload("res://batch_strips.gd")
const VERTEX="""
shader_type canvas_item;
uniform highp vec2 view_origin;
uniform highp vec4 view_box;
// The CPU rounds a tile offset to float *before* adding the camera origin.
// Uploaded grid offsets prevent fused multiply-add changing half-pixel ties.
uniform highp float tile_axis[256];
uniform highp vec4 body;
uniform highp vec4 flag;
uniform highp vec2 entry[24];
uniform highp float travel;
uniform bool raised_step;
uniform bool settled;

vec2 snap_pixel(vec2 p) {
	return sign(p) * floor(abs(p) + 0.5);
}

void vertex() {
	// Normal lines, text and sprites on this same CanvasItem pass through.
	if (UV.x <= -256.0 && UV.y <= -256.0) {
		ivec2 src = ivec2(VERTEX);
		ivec2 dst = ivec2(-UV) - ivec2(256);
		int part = src.x >> 8;
		int slot = src.y >> 8;
		int actor = dst.y >> 8;
		int corner = part & 3;
		vec2 side = vec2(float(corner == 1 || corner == 2), float(corner >= 2));
		int pose = slot & 15;
		src = src & ivec2(255);
		dst = dst & ivec2(255);
		bool moving = any(notEqual(src, dst));
		vec2 start = view_origin + vec2(tile_axis[src.x], tile_axis[src.y]);
		vec2 end_pos = view_origin + vec2(tile_axis[dst.x], tile_axis[dst.y]);
		vec2 loc = start + (end_pos - start) * travel;
		loc = snap_pixel(loc + entry[pose + (moving ? 12 : 0)]);
		if (part < 4) {
			float bob = moving && raised_step ? body.w : 0.0;
			VERTEX = snap_pixel(loc - body.xy - vec2(0.0,bob)) + side * body.z;
			UV = (vec2(float(actor), 1.0) + side) / 16.0;
		} else {
			VERTEX = loc + flag.xy + side * flag.zw;
			UV = vec2(72.0,8.0) / 512.0;
		}
		if ((slot >= 16 && settled) || any(lessThan(loc, view_box.xy)) || any(greaterThanEqual(loc, view_box.zw))) {
			VERTEX = vec2(-256.0);
		}
	}
}
"""

class DrawList:
	var xy:=PackedVector2Array()
	var uv:=PackedVector2Array()
	var tint:=PackedColorArray()
	var faces:=PackedInt32Array()

class Plan:
	var ids:Array
	var chosen:int
	var split:bool=false
	var first=DrawList.new()
	var last=DrawList.new()

const POSES=[Vector2.ZERO,Vector2(0,5),Vector2(-3.1,0),Vector2(3.1,0),
	Vector2(-3.1,-2.6),Vector2(3.1,-2.6),Vector2(-3.1,2.6),Vector2(3.1,2.6),
	Vector2(-3.1,6),Vector2(3.1,6),Vector2(-3.1,2),Vector2(3.1,2)]
var grid_zoom=-1.0
var axis=PackedFloat32Array()
var offsets=PackedVector2Array()
var material:ShaderMaterial
var bones:=PackedInt32Array()
var weights:=PackedFloat32Array()
var triangles:=PackedInt32Array()
var pair:=PackedVector2Array([Vector2(0,0),Vector2(256,0),Vector2(512,0),Vector2(768,0),
	Vector2(1024,0),Vector2(1280,0),Vector2(1536,0),Vector2(1792,0)])
var sprite:=pair.slice(0,4)
var white:=PackedColorArray([Color.WHITE,Color.WHITE,Color.WHITE,Color.WHITE])
var badges:Array[PackedColorArray]=[]
var counters={"frames":0,"reused":0,"rebuilt":0,"selected":0,"fallback":0}

static func requested(args)->bool:
	if args.has("map-simple") or args.has("walkers-cpu"):return false
	# Normal port/key launch and its isolated scale probe. Film captures,
	# old scenarios, headless checks and other test modes stay unchanged.
	if args.size()==2:return str(args[0]).is_valid_int()
	return args.size()>=7 and args[2]=="scale" and args[6]=="rivers"

func setup()->bool:
	var program=Shader.new()
	program.code=VERTEX
	if program.get_shader_uniform_list().size()<9:
		push_warning("Walker shader unavailable. Keeping the direct painter.")
		return false
	material=ShaderMaterial.new()
	material.shader=program
	grid_zoom=-1.0
	axis.resize(256)
	offsets.resize(24)
	return true

# Match Godot's single-precision Vector2 arithmetic in both draw paths.
# In particular two residents share a doorway exactly at y=374.5 at 0.77x.
func coordinates(z:float,t:float):
	if z!=grid_zoom:
		grid_zoom=z
		var scale:float=Vector2(z,0).x
		for i in 256:axis[i]=(16*i+8)*scale
		for i in 12:offsets[i]=POSES[i]*z
		var unit:float=z*.51
		var shift:=Vector2(16,18)*unit
		var bar:=Vector2(-3,6)*unit
		material.set_shader_parameter("tile_axis",axis)
		material.set_shader_parameter("body",Vector4(shift.x,shift.y,roundf(32*unit),unit))
		material.set_shader_parameter("flag",Vector4(bar.x,bar.y,6*unit,maxf(1.,unit)))
	for i in 12:offsets[12+i]=offsets[i]*t
	material.set_shader_parameter("entry",offsets)

func available(g,view,ids:Array)->bool:
	return (g.land.deck and g.zoom>=view.REGION and g.zoom<view.DETAIL
		and ids.size()>=192 and ids.size()<8192 and g.origin.size()>=512
		and view.only_humans and g.state.has("river") and not g.past and not g.civic_overlay
		and g.page in ["","人物"] and not g.state.get("species") and not g.state.get("scene")
		and (not g.material or g.material==material))

func plan_for(g,view,ids:Array)->Plan:
	var prev:Plan=view.walk_plan
	var chosen:int=g.selected
	if prev and is_same(prev.ids,ids) and prev.chosen==chosen:
		counters.reused+=1
		return prev
	counters.rebuilt+=1
	var plan=Plan.new()
	plan.ids=ids
	plan.chosen=chosen
	var list:DrawList=plan.first
	var who:Dictionary=g.origin
	var colors:Array=g.CLAN_COLORS
	if badges.is_empty():
		for color:Color in colors:
			badges.append(PackedColorArray([Color.WHITE,Color.WHITE,Color.WHITE,Color.WHITE,color,color,color,color]))
	var cells:Dictionary=view.cells
	var doors:Dictionary=view.buildings
	var at:=Transform2D.IDENTITY
	var pair_uv:=PackedVector2Array()
	var sprite_uv:=PackedVector2Array()
	pair_uv.resize(8)
	sprite_uv.resize(4)
	for id:int in ids:
		if id==chosen:
			plan.split=true
			list=plan.last
			continue
		var row:Array=who[id]
		var start:int=row[1]
		var end:int=row[2]
		var door:bool=doors.has(end)
		var slot:int=1 if door else 0
		var layout=cells.get(id)
		if layout:
			var index:int=layout[0]
			if index>=2 and start==end:continue
			slot=(8 if door else 4 if layout[1]>2 else 2)+(index&3)
			if index>=2:slot+=16
		# Integral values keep all tile, corner and pose bits exact. UVs
		# outside the ordinary atlas mark just these vertices for decoding.
		var dest:=Vector2(-256-(end&255),-256-(end>>8)-((id%6)<<8))
		var x:float=start&255
		var y:float=(start>>8)+(slot<<8)
		var clan:int=row[0][4]
		at.origin=Vector2(x,y)
		if clan>0:
			pair_uv.fill(dest)
			list.xy.append_array(at*pair)
			list.uv.append_array(pair_uv)
			list.tint.append_array(badges[(clan-1)%colors.size()])
		else:
			sprite_uv.fill(dest)
			list.xy.append_array(at*sprite)
			list.uv.append_array(sprite_uv)
			list.tint.append_array(white)
	for part:DrawList in [plan.first,plan.last]:
		var n:int=part.xy.size()>>2
		if n*6>triangles.size():triangles=Strips.indices(maxi(n,mini(8191,g.origin.size())*2))
		part.faces=triangles.slice(0,n*6)
	view.walk_plan=plan
	return plan

func submit(g,list:DrawList):
	if list.xy.is_empty():return
	RenderingServer.canvas_item_add_triangle_array(g.get_canvas_item(),list.faces,list.xy,list.tint,list.uv,bones,weights,g.land.deck.sheet.get_rid())

func present(g,view,plan:Plan,box:Rect2):
	submit(g,plan.first)
	if plan.split:
		var row:Array=g.origin[plan.chosen]
		var loc:Vector2=view.actor_point(g,plan.chosen,row)
		if box.has_point(loc):
			counters.selected+=1
			view.individual(g,plan.chosen,row,loc)
		submit(g,plan.last)

func draw(g,view,box:Rect2,ids:Array)->bool:
	if not material or not available(g,view,ids):
		counters.fallback+=1
		if g.material==material:g.material=null
		return false
	if g.material!=material:g.material=material
	material.set_shader_parameter("view_origin",g.land.position)
	material.set_shader_parameter("view_box",Vector4(box.position.x,box.position.y,box.end.x,box.end.y))
	coordinates(g.zoom,g.motion)
	material.set_shader_parameter("travel",g.motion)
	material.set_shader_parameter("raised_step",g.motion>.2 and g.motion<.65)
	material.set_shader_parameter("settled",g.motion>=.7)
	counters.frames+=1
	present(g,view,plan_for(g,view,ids),box)
	return true
