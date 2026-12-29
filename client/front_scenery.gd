extends Control
# Frontispiece. Only the fireflies, light along the river and the seal are
# animated. The view never pans, including while a save is being opened.
var art
var sky=0.0
var frame=Rect2()
var calm=false
var dim=false
var glow
var shade
var low
const GOLD=Color("ffda87")
const NIGHT=Color("0a182c")
const GLEAMS=[Vector2(.671,.331),Vector2(.683,.402),Vector2(.61,.485),Vector2(.575,.5),Vector2(.52,.581),Vector2(.62,.587),Vector2(.673,.698),Vector2(.62,.733),Vector2(.551,.75),Vector2(.449,.846)]

func _ready():
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
	var path=ProjectSettings.globalize_path("res://").path_join("../art/morning.png")
	if FileAccess.file_exists(path):
		var image=Image.load_from_file(path)
		if image and not image.is_empty():art=ImageTexture.create_from_image(image)
	shade=gradient(Color("07142ab5"),Color("0a193555"),Color("08172b00"),Vector2(.59,0))
	low=gradient(Color("0d1b30e6"),Color("07152f70"),Color("080c2800"),Vector2(0,-.29))
	resized.connect(queue_redraw)

func gradient(one,two,three,end):
	var tex=GradientTexture2D.new()
	tex.width=512 if end.x!=0 else 1
	tex.height=128 if end.y!=0 else 1
	tex.fill_from=Vector2.ZERO if end.x!=0 else Vector2(0,1)
	tex.fill_to=tex.fill_from+end
	tex.gradient=Gradient.new()
	tex.gradient.offsets=PackedFloat32Array([0,.55,1])
	tex.gradient.colors=PackedColorArray([one,two,three])
	return tex

func _process(dt):
	if calm or not is_visible_in_tree():return
	var prev=int(sky*18)
	sky+=dt
	if prev!=int(sky*18):queue_redraw()

func glint(pt,c,a):
	if a<=0:return
	var p=pt.round()
	draw_rect(Rect2(p-Vector2(5,5),Vector2(12,12)),Color(c,a*.09))
	draw_rect(Rect2(p-Vector2(2,2),Vector2(6,6)),Color(c,a*.37))
	draw_rect(Rect2(p,Vector2(2,2)),Color(c,a))
	if a>.68:
		draw_rect(Rect2(p-Vector2(0,4),Vector2(2,10)),Color(c,(a-.68)*2.7))
		draw_rect(Rect2(p-Vector2(4,0),Vector2(10,2)),Color(c,(a-.68)*2.7))

func _draw():
	draw_rect(Rect2(Vector2.ZERO,size),NIGHT)
	if art:
		var scaled=art.get_size()
		scaled*=maxf(size.x/scaled.x,size.y/scaled.y)
		frame=Rect2((size-scaled)*Vector2(.73,.44),scaled)
		draw_texture_rect(art,frame,false)
		if not calm:
			for i in GLEAMS.size():
				var a=sin(sky*2.5+58*i)
				var p=frame.position+frame.size*GLEAMS[i]
				draw_rect(Rect2(p.round(),Vector2(11,2)),Color(1.0,.98,.78,clampf(a,0,1)*.6))
				glint(p-Vector2(2,0),Color("fffcbd"),a)
	draw_texture_rect(shade,Rect2(Vector2.ZERO,size),false)
	draw_texture_rect(low,Rect2(Vector2.ZERO,size),false)
	if dim:draw_rect(Rect2(Vector2.ZERO,size),Color("03112486"))
	if calm:return
	for i in 36:
		var n=sky/14.0+2.35*i
		var p=size*Vector2(fposmod(i*.411+.024*sin(n*5),1.0),1.-.76*fposmod(.7*n,1.0))
		var opacity=(1-smoothstep(.03,.5,absf(fposmod(.7*n,1.)-.5)))*(.54+.34*sin(n*26.3))
		if p.x>size.x*.46 or p.y>size.y*.82:glint(p,GOLD,opacity)

static func knot(target,p,r,tint):
	p=p.round()
	for i in range(-r+1,r):target.draw_rect(Rect2(p+Vector2(-r+1+absi(i),i),Vector2(2*r-1-absi(i)*2,1)),tint)

static func rule(t,at,width,tint=GOLD):
	var l=width/2
	var center=at+Vector2(l,0)
	for d in [-1,1]:
		t.draw_line(center+Vector2(19*d,0),center+Vector2((l-6)*d,0),Color(tint,.65),1)
		knot(t,center+Vector2((l-4)*d,0),3,tint)
		knot(t,center+Vector2(13*d,0),2,tint)
	knot(t,center,7,tint)
	knot(t,center,4,NIGHT)
	knot(t,center,2,tint)

static func brackets(t,r,c):
	for x in [-1,1]:
		for y in [-1,1]:
			var p=r.get_center()+r.size*.5*Vector2(x,y)
			t.draw_line(p-Vector2(x*4,0),p-Vector2(x*21,0),c,2)
			t.draw_line(p-Vector2(0,y*4),p-Vector2(0,y*21),c,2)
			knot(t,p-Vector2(3*x,3*y),3,c)
