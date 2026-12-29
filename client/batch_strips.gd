extends RefCounted

# Thick draw_multiline paths become separate rectangles in the compatibility
# renderer. Roads are axis-aligned, so one indexed array per paint pass gives
# the same butt caps and keeps the shoulder, road and rut layers separate.
# No RenderingServer call or resource creation on the frame reader thread.
var line=PackedVector2Array()
var top=PackedVector2Array()
var base=PackedVector2Array()
var faces=PackedInt32Array()
var tint=PackedColorArray()
var empty_uv=PackedVector2Array()
var edge_tint=PackedColorArray([Color("8a6b45")])

func segment(a:Vector2,b:Vector2):
	line.append(a)
	line.append(b)

static func indices(n:int)->PackedInt32Array:
	var triangles=PackedInt32Array()
	triangles.resize(n*6)
	for i in n:
		var j:int=i*6
		var p:int=i*4
		triangles[j]=p
		triangles[j+1]=p+1
		triangles[j+2]=p+2
		triangles[j+3]=p
		triangles[j+4]=p+2
		triangles[j+5]=p+3
	return triangles

func pack(layout:PackedInt32Array,color:Color,width:float,shoulder:float=0.0):
	var n:int=line.size()>>1
	if not n:return
	tint.append(color)
	var fill=PackedVector2Array()
	var edge=PackedVector2Array()
	fill.resize(n*4)
	if shoulder>0.:edge.resize(n*4)
	faces=layout.slice(0,n*6)
	var x=Vector2(width*.5,0)
	var y=Vector2(0,width*.5)
	var ex=Vector2(shoulder*.5,0)
	var ey=Vector2(0,shoulder*.5)
	var points:PackedVector2Array=line
	for i in n:
		var a:Vector2=points[i*2]
		var b:Vector2=points[i*2+1]
		var side:Vector2=x if a.x==b.x else y
		var j:int=i*4
		fill[j]=a-side
		fill[j+1]=b-side
		fill[j+2]=b+side
		fill[j+3]=a+side
		if shoulder>0.:
			side=ex if a.x==b.x else ey
			edge[j]=a-side
			edge[j+1]=b-side
			edge[j+2]=b+side
			edge[j+3]=a+side
	top=fill
	base=edge

func paint(item:RID,outline:bool):
	var vertices:PackedVector2Array=base if outline else top
	if not vertices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(item,faces,vertices,edge_tint if outline else tint,empty_uv)
