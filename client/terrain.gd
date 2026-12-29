extends Node2D
const VillageArt=preload("res://village_art.gd")
const Cards=preload("res://batch_cards.gd")
const Walkers=preload("res://batch_walkers.gd")
var walkers:Walkers
const Release=preload("res://batch_release.gd")
var retired=Release.new()
const SPRITES=[-1,-1,28,27,29,30,25,26,31]
var deck:Cards
var lots:Texture2D
var river_art=preload("res://river_art.gd").new()
var zones=PackedByteArray()
var survey_mode=false
var signature=""
var floor_map:Sprite2D
var floor_material:ShaderMaterial
var packed_grid=PackedByteArray()
var grid_image:Image
var grid_texture:ImageTexture
var grid_dirty=false

func build_ground():
	if OS.get_cmdline_user_args().has("tile-cpu") or DisplayServer.get_name()=="headless":return
	var chip=Image.create(17,1,false,Image.FORMAT_RGBA8)
	for i in 17:chip.set_pixel(i,0,Color(river_art.SOIL[i]))
	packed_grid.resize(256*256*4)
	grid_image=Image.create(256,256,false,Image.FORMAT_RGBA8)
	grid_texture=ImageTexture.create_from_image(grid_image)
	floor_material=ShaderMaterial.new()
	floor_material.shader=preload("res://ground.gdshader")
	floor_material.set_shader_parameter("grid",grid_texture)
	floor_material.set_shader_parameter("tiles",atlas)
	floor_material.set_shader_parameter("motifs",river_art.atlas)
	floor_material.set_shader_parameter("swatches",ImageTexture.create_from_image(chip))
	floor_map=Sprite2D.new()
	floor_map.texture=grid_texture
	floor_map.material=floor_material
	floor_map.centered=false
	floor_map.z_index=-1
	floor_map.scale=Vector2(16,16)
	add_child(floor_map)

func write_cell(p:int,k:int):
	var zone=255 if zones.is_empty() else zones[p]
	var variant=absi(hash(p+seed_num*567))%24
	packed_grid.encode_u32(p*4,0xff000000|(variant<<16)|(zone<<8)|k)
	grid_dirty=true

func refresh_ground():
	if not floor_map:return
	floor_material.set_shader_parameter("quarter",maxi(0,season_id))
	floor_material.set_shader_parameter("surveying",survey_mode)
	if grid_dirty:
		grid_image.set_data(256,256,false,Image.FORMAT_RGBA8,packed_grid)
		grid_texture.update(grid_image)
		grid_dirty=false

func surface(encoded,loading=false):
	if signature==encoded:return
	var previous=zones
	signature=encoded
	zones=Marshalls.base64_to_raw(encoded) if encoded else PackedByteArray()
	if zones.size()!=65536:
		zones=PackedByteArray()
		survey_mode=false
	if loading or not photo:return
	if previous.size()==65536 and zones.size()==65536:
		# Most atlas changes are a single ford or an ice front. Compare rows
		# in native code and only invalidate touched chunks on the GPU.
		for y in 256:
			var i=y<<8
			if previous.slice(i,i+256)==zones.slice(i,i+256):continue
			for p in range(i,i+256):
				if previous[p]==zones[p]:continue
				var v=cell(p)
				photo.set_pixel(p&255,y,shade(p,v&7))
				if floor_map:write_cell(p,v&7)
				patch(((p>>4)&15)+(p>>12)*16,1)
				if relief:
					relief_cell(p,v)
					overview_dirty=true
		minimap.update(photo)
		refresh_ground()
		return
	for p in 65536:
		var k=cell(p)&7
		photo.set_pixel(p&255,p>>8,shade(p,k))
		if floor_map:write_cell(p,k)
	refresh_ground()
	for i in 256:patch(i,1)
	minimap.update(photo)
	overview=null
	relief=null
	relief_cursor=0

func shade(p,k):
	return shades[k] if zones.is_empty() else Color(river_art.SOIL[zones[p]])

func survey():
	survey_mode=not survey_mode
	if floor_map:
		refresh_ground()
		return
	for i in 256:patch(i,1)

var atlas: Texture2D
var raw: PackedByteArray
var cells: PackedByteArray
var chips = {}
var last = {}
var scars=""
var footprint=PackedByteArray()
var season_id = 0
var seed_num = 0
var minimap: ImageTexture
var photo: Image
var overview: ImageTexture
var relief: Image
var overview_dirty=false
# Only these cells need a decoration over the shader's terrain. Keep rows
# sorted in the original local painting order when units cut / plant trees.
var object_cells:Array[Array]=[]
var building_relief=false
var relief_cursor:int=0
var custom = {}
var repaint = {}
var old_bounds=Rect2i()
var visible_blocks=[]
var shades = [Color("216ea5"),Color("349bb7"),Color("54cbc6"),Color("efcf83"),Color("93c462"),Color("408657"),Color("9ca455"),Color("706e70")]

func _ready():
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	lots=VillageArt.texture()
	var pixels=Image.create_from_data(512,512,false,Image.FORMAT_RGBA8,FileAccess.get_file_as_bytes("res://valley.rgba"))
	atlas=ImageTexture.create_from_image(pixels)
	if not OS.get_cmdline_user_args().has("map-simple"):
		deck=Cards.new()
		deck.setup(pixels)
		if DisplayServer.get_name()!="headless" and OS.get_environment("GENESIS_WALKERS")!="cpu" and Walkers.requested(OS.get_cmdline_user_args()):
			var probe=Walkers.new()
			if probe.setup():walkers=probe

	build_ground()

func patch(id,mask=3):
	if floor_map:
		mask=mask&2
		if not mask:return
	repaint[id]=repaint.get(id,0)|mask

func redraw_layer(id,layer):
	var key=id+layer*256
	if chips.has(key):
		chips[key].queue_redraw()
		return
	var n=Node2D.new()
	n.position=Vector2(id%16,id>>4)*256
	n.z_index=layer-1
	# Largest atlas motif extends eight pixels left and ten up.
	RenderingServer.canvas_item_set_custom_rect(n.get_canvas_item(),true,Rect2(-8,-10,272,274))
	add_child(n)
	n.draw.connect(draw_block.bind(n,id,layer))
	chips[key]=n

func cell(p:int):
	return cells.decode_u16(p*2)

func load_map(s,base):
	repaint.clear()
	raw = Marshalls.base64_to_raw(base)
	cells = raw.duplicate()
	last = {}
	scars=""
	footprint=PackedByteArray()
	seed_num = int(s.seed)
	photo = Image.create(256,256,false,Image.FORMAT_RGB8)
	relief=null
	overview=null
	overview_dirty=false
	relief_cursor=0
	object_cells.clear()
	for i in 256:object_cells.append([])
	for p in 65536:
		var v:int=cell(p)
		var k:int=v&7
		if v>=8 or k==7:object_cells[((p>>4)&15)+(p>>12)*16].append(p)
		photo.set_pixel(p%256,p>>8,shade(p,k))
		if floor_map:write_cell(p,k)
	minimap = ImageTexture.create_from_image(photo)
	for i in 256: patch(i)
	season_id="春夏秋冬".find(s.season)
	custom=s.custom
	update_map(s)

func _process(_dt):
	retired.service()
	if not visible:return
	# Prepaint small portions of the relief while the camera is still near.
	# A direct jump finishes the exact remaining cells in show_overview().
	if building_relief and photo and not overview and relief_cursor<65536:
		detail_relief(2048)
	if repaint.is_empty():return
	var region=Rect2(-position/scale,get_viewport_rect().size/scale).grow(40)
	var bounds=Rect2i(Vector2i((region.position/256).floor()),Vector2i((region.size/256).ceil())+Vector2i.ONE)
	if old_bounds!=bounds:
		old_bounds=bounds
		visible_blocks.clear()
		for y in range(maxi(0,bounds.position.y),mini(16,bounds.end.y)):
			for x in range(maxi(0,bounds.position.x),mini(16,bounds.end.x)):
				visible_blocks.append(y*16+x)
	var refreshed=0
	for id in visible_blocks:
		if not repaint.has(id):continue
		var mask=repaint[id]
		# Draw newly visible tiles immediately, spread seasonal updates.
		if mask&1 and refreshed>=4 and chips.has(id+256):continue
		if mask&1:
			if not floor_map:redraw_layer(id,0)
			refreshed+=1
		if mask&2:redraw_layer(id,1)
		repaint.erase(id)

func update_map(s,full=false):
	retired.replace(s)
	building_relief=s.get("people",[]).size()>=512
	var force = season_id != "春夏秋冬".find(s.season) or custom != s.custom
	season_id = "春夏秋冬".find(s.season)
	custom = s.custom
	if force:
		for i in 256:patch(i)
	var changes = s.changes
	var dirty = false
	var keys={}
	if not full and s.has("updated"):
		for k in s.updated:keys[k]=true
	else:
		keys=last.duplicate()
		keys.merge(changes)
	if scars!=s.get("scars",""):
		scars=s.get("scars","")
		var fresh=Marshalls.base64_to_raw(scars) if scars!="" else PackedByteArray()
		for i in 8192:
			var bits=(0 if fresh.is_empty() else fresh[i])^(0 if footprint.is_empty() else footprint[i])
			if bits:
				for j in 8:
					if bits&(1<<j):keys[str(i*8+j)]=true
		footprint=fresh
	for k in keys:
		var p = int(k)
		var scar=not footprint.is_empty() and (footprint[p>>3]&(1<<(p&7)))!=0
		var v = int(changes.get(k,6 if scar else raw.decode_u16(p*2)))
		var prev = cell(p)
		if v == prev: continue
		cells.encode_u16(p*2,v)
		if relief and ((prev&7)!=(v&7) or (prev>>3)==1 or (v>>3)==1):
			relief_cell(p,v)
			overview_dirty=true
		var block:int=((p>>4)&15)+(p>>12)*16
		var prior:bool=prev>=8 or (prev&7)==7
		var now:bool=v>=8 or (v&7)==7
		if prior!=now:
			var slots:Array=object_cells[block]
			var slot:int=slots.bsearch(p)
			if now:slots.insert(slot,p)
			else:slots.remove_at(slot)
		var mask:int=1 if (prev&7)!=(v&7) else 0
		if (prev>>3)!=(v>>3) or (prev&7)==7 or (v&7)==7:mask=mask|2
		patch(block,mask)
		if (prev&7)!=(v&7):
			photo.set_pixel(p%256,p>>8,shade(p,v&7))
			if floor_map:write_cell(p,v&7)
			dirty=true
			for q in [p-1,p+1,p-256,p+256]:
				if q>=0 and q<65536: patch(((q>>4)&15)+(q>>12)*16,1)
	last = changes
	if dirty: minimap.update(photo)
	if floor_map and (grid_dirty or force or full):refresh_ground()

# A small relief map keeps an entire continent visible without activating
# every detailed terrain block and every crop animation at once.
func show_overview():
	if not overview:
		if not photo:return
		detail_relief(65536)
		overview=ImageTexture.create_from_image(relief)
	elif overview_dirty:
		overview.update(relief)
	overview_dirty=false

func detail_relief(count:int):
	if not relief:
		relief=photo.duplicate()
		relief.resize(768,768,Image.INTERPOLATE_NEAREST)
		relief_cursor=0
	var until:int=mini(65536,relief_cursor+count)
	var data:PackedByteArray=cells
	for p in range(relief_cursor,until):
		var v:int=data.decode_u16(p*2)
		if (v&7)==7 or (v>>3)==1 or (p*73+(p>>8)*13)%17==0:
			relief_cell(p,v,false)
	relief_cursor=until

func relief_cell(p,v,restore=true):
	var x=(p&255)*3
	var y=(p>>8)*3
	var terrain=v&7
	var base=shade(p,terrain)
	if restore:relief.fill_rect(Rect2i(x,y,3,3),base)
	if terrain==7 and abs(hash(p+seed_num))%4==0:
		relief.set_pixel(x+1,y,Color("fff0cd"))
		relief.set_pixel(x,y+1,Color("d5c59e"))
		relief.set_pixel(x,y+2,Color("ad9c86"))
		relief.set_pixel(x+1,y+1,Color("a49b89"))
		relief.set_pixel(x+2,y+2,Color("505462"))
	elif (v>>3)==1:
		relief.set_pixel(x+1,y,Color("6d9950"))
		relief.set_pixel(x+1,y+1,Color("276544"))
		relief.set_pixel(x+2,y+2,base.darkened(.2))
	elif (p*73+int(p/256)*13)%17==0:
		relief.set_pixel(x+1,y+1,base.lightened(.14))
		relief.set_pixel(x+2,y+1,base.lightened(.14))

func region(index:int,size=32):
	return Rect2(Vector2(index%16,index>>4)*32,Vector2.ONE*size)

func parcel(p:int,granary:bool)->int:
	return Cards.LOT+(3 if granary else absi(hash(seed_num*17+p))%3)

func objects(n,id:int):
	var data:PackedByteArray=cells
	var salt:int=seed_num*567
	deck.begin(n.get_canvas_item(),false)
	for p:int in object_cells[id]:
		var val:int=data.decode_u16(p*2)
		var obj:int=val>>3
		var high:bool=(val&7)==7
		if obj>8:continue
		var at=Vector2(p&15,(p>>8)&15)*16
		if obj==6 or obj==7:
			deck.stamp(at,Vector2(16,16),parcel(p,obj==6))
			continue
		var h:int=absi(hash(p+salt))
		var idx:int=36+4*season_id+h%4 if obj==1 else SPRITES[obj]
		if high and h%5!=0:idx=32+h%4
		if idx>=0:deck.stamp(at-Vector2(8,10),Vector2(32,32),idx)
	deck.flush()

func draw_block(n,id,layer):
	if layer==1 and deck and custom.is_empty():
		objects(n,id)
		return
	var origin = (id%16)*16+(id>>4)*4096
	for i in 256:
		var p = origin+(i&15)+(i>>4)*256
		var at = Vector2(i&15,i>>4)*16
		var val = cell(p)
		var kind = val&7
		var obj = val>>3
		if layer==1 and obj==0 and kind!=7:continue
		var h = abs(hash(p+seed_num*567))
		if layer==0:
			n.draw_texture_rect_region(atlas,Rect2(at,Vector2(16,16)),region(64+season_id*48+kind*6+h%6,16))
			if not zones.is_empty():river_art.paint(n,at,zones[p],season_id,h,survey_mode)
			if kind<3:
				for d in [1,-1,-256,256]:
					if p+d<0 or p+d>=65536 or (cell(p+d)&7)<3: continue
					var side = abs(d)==1
					for j in 4:
						var depth = 2+(h+j*5)%3
						var off = 16-depth if d>0 else 0
						n.draw_rect(Rect2(at+(Vector2(off,j*4) if side else Vector2(j*4,off)),Vector2(depth,4) if side else Vector2(4,depth)),Color("70dad5"))
						var edge = off if d>0 else depth-1
						n.draw_rect(Rect2(at+(Vector2(edge,j*4) if side else Vector2(j*4,edge)),Vector2(1,4) if side else Vector2(4,1)),Color("c5f6e4"))
			continue
		if obj==6 or obj==7:
			n.draw_texture_rect_region(lots,Rect2(at,Vector2.ONE*16),VillageArt.sprite(seed_num,p,obj==6))
			continue
		if obj>8:
			var v = custom.get("r"+str(obj-8))
			if v:
				var colors=[Color.TRANSPARENT,Color("352d45"),Color(v.color),Color("fff3cc")]
				for y in 8:
					for x in 8:
						var ch=v.pixels[y][x]
						if ch!=".":n.draw_rect(Rect2(at+Vector2(4+x,5+y),Vector2.ONE),colors[int(ch)])
			continue
		var idx = [-1,36+4*season_id+h%4,28,27,29,30,25,26,31][obj]
		if kind==7 and h%5!=0: idx=32+h%4
		if idx>=0:n.draw_texture_rect_region(atlas,Rect2(at-Vector2(8,10),Vector2(32,32)),region(idx))
