extends RefCounted

# A private copy of the 512² pixel atlas. Only sprites 16..51 are used
# here. Put the original four house parcels and an opaque white swatch
# in the unused first row, leaving all sprite UVs exactly representable.
const Villages=preload("res://village_art.gd")
const Strips=preload("res://batch_strips.gd")
const WHITE=Vector2(72,8)/512.
const LOT=256
var sheet:Texture2D
var regions:Array[PackedVector2Array]=[]
var faces=PackedInt32Array()
var xy=PackedVector2Array()
var uv=PackedVector2Array()
var tint=PackedColorArray()
var target:RID
var colored=false
var white=PackedColorArray([Color.WHITE,Color.WHITE,Color.WHITE,Color.WHITE])
var solid=PackedVector2Array([WHITE,WHITE,WHITE,WHITE])
var ink=PackedColorArray([Color.WHITE])
var bones=PackedInt32Array()
var weights=PackedFloat32Array()

static func image(source:Image)->Image:
	var combined:Image=source.duplicate()
	combined.fill_rect(Rect2i(0,0,64,16),Color.TRANSPARENT)
	for i in Villages.LOTS.size():
		for y in 16:
			for x in 16:
				var code=Villages.LOTS[i][y][x]
				if code!=".":combined.set_pixel(i*16+x,y,Color(Villages.COLORS[code]))
	combined.fill_rect(Rect2i(64,0,16,16),Color.WHITE)
	return combined

func setup(source:Image):
	sheet=ImageTexture.create_from_image(image(source))
	regions.clear()
	for i in LOT+4:
		var at:Vector2=Vector2((i-LOT)*16,0) if i>=LOT else Vector2(i&15,i>>4)*32
		var side:float=16. if i>=LOT else 32.
		regions.append(PackedVector2Array([at/512.,(at+Vector2(side,0))/512.,
			(at+Vector2(side,side))/512.,(at+Vector2(0,side))/512.]))
	faces=Strips.indices(256)

func begin(canvas:RID,with_colors:bool):
	target=canvas
	colored=with_colors
	xy.clear()
	uv.clear()
	tint.clear()

func stamp(at:Vector2,size:Vector2,index:int):
	xy.append(at)
	xy.append(Vector2(at.x+size.x,at.y))
	xy.append(at+size)
	xy.append(Vector2(at.x,at.y+size.y))
	uv.append_array(regions[index])
	if colored:tint.append_array(white)

func bar(at:Vector2,size:Vector2,color:Color):
	xy.append(at)
	xy.append(Vector2(at.x+size.x,at.y))
	xy.append(at+size)
	xy.append(Vector2(at.x,at.y+size.y))
	uv.append_array(solid)
	tint.append(color)
	tint.append(color)
	tint.append(color)
	tint.append(color)

func flush():
	if xy.is_empty():return
	var n:int=xy.size()>>2
	if faces.size()<n*6:faces=Strips.indices(maxi(n,(faces.size()/3)))
	submit(faces.slice(0,6*n))
	xy.clear()
	uv.clear()
	tint.clear()

func submit(indices:PackedInt32Array):
	RenderingServer.canvas_item_add_triangle_array(target,indices,xy,tint if colored else ink,uv,bones,weights,sheet.get_rid())
