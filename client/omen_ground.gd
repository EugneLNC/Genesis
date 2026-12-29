extends Node2D

# Kept between the existing ground and its objects. No second terrain state:
# loading a frame, washing the scar away or digging a spring replaces the
# same one-bit mask. Distant overview, inhabitants and roads retain their own
# drawing order. Only the changing mask invalidates this retained draw list.
var code=""
var bits=PackedByteArray()
var sheet:ImageTexture
var cover=Rect2i()
var distant=false
const MAP=Rect2i(0,0,256,256)
const BED=[Color("584446c5"),Color("634b49c5"),Color("674e4ac5"),Color("533f46c5")]
const LIP=[Color("392f3b"),Color("49353d"),Color("835447"),Color("b97a51"),Color("e3a768")]
const CRACK=[
	["......##........",".......#........","........##......",".........##.....","........##......",".......#.....###",".......#...##...","......#####.....",".....##...#.....","....##.....##...","..##........##..","..#..........#..","..#............."],
	["................","................","..##...........#","...##......####.","....###...##....","......####......",".......##.......",".......#........",".......#........","........##......",".........#......","..........##....","...........#...."]
]

func _ready():
	texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	# Four surface variations for each of the 16 combinations of exposed edges.
	var image=Image.create(256,64,false,Image.FORMAT_RGBA8)
	for v in 4:
		for edges in 16:
			for y in 16:
				for x in 16:
					var d=19
					var shade=false
					if edges&1:d=x
					if edges&2:d=mini(d,15-x)
					if edges&4:d=mini(d,y)
					if edges&8:d=mini(d,15-y)
					if ((edges&1) and d==x) or ((edges&4) and d==y):shade=true
					var grain=(x*71+y*31+(x*y)*13+v*73)%97
					var chip=(grain%3 if grain%7==0 else 0)
					var ink=BED[v]
					if d<5+chip:
						var band=clampi(d-chip,0,4)
						ink=LIP[[2,4,2,0,1][band] if shade else [1,3,4,2,1][band]]
					elif y>0 and y<14 and v<2 and CRACK[v][y-1][x]=="#":
						ink=Color("352e39") if grain%9 else Color("b86044")
					elif grain<4:ink=Color("44323d")
					elif grain==9 or grain==20:ink=Color("9f745b")
					image.set_pixel(edges*16+x,v*16+y,ink)
	sheet=ImageTexture.create_from_image(image)

func sync(ground):
	# The free-form sky editor also supports very large strikes. Do not build
	# a 65,536-command display list when only a settlement is on screen.
	var cell=16.0*ground.scale.x
	var corner=(-ground.position/cell).floor()
	var far=((get_viewport_rect().size-ground.position)/cell).ceil()
	var view=Rect2i(Vector2i(corner),Vector2i(far-corner)).intersection(MAP)
	if code==ground.scars and cover.encloses(view) and distant==(cell<10):return
	distant=cell<10
	cover=view.grow(8).intersection(MAP)
	code=ground.scars
	bits=ground.footprint
	queue_redraw()

func marked(p:int):
	return bits[p>>3]&(1<<(p&7))

func _draw():
	if bits.size()!=8192:return
	for i in range(cover.position.y*32,cover.end.y*32):
		if not bits[i]:continue
		var start=(i&31)*8
		if start>=cover.end.x or start+8<=cover.position.x:continue
		if distant and bits[i]==255:
			draw_rect(Rect2(start*16,(i>>5)*16,128,16),BED[1])
			continue
		for j in 8:
			if not (bits[i]&(1<<j)):continue
			var p=i*8+j
			var x=p&255
			var y=p>>8
			var edges=0
			if x==0 or not marked(p-1):edges|=1
			if x==255 or not marked(p+1):edges|=2
			if y==0 or not marked(p-256):edges|=4
			if y==255 or not marked(p+256):edges|=8
			var v=(x*7+y*13+((x*y)>>1))&3
			draw_texture_rect_region(sheet,Rect2(x*16,y*16,16,16),Rect2(edges*16,v*16,16,16))
