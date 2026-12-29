extends RefCounted

# Small hand-painted motifs over the existing 16px seasonal ground tiles.
# This atlas is shared by every chunk. A district never needs its own texture.
const SOIL=["1e6196","329ebd","5bcfcc","e5c278","86bc58","3d854e","a69967","736c73","60b84a","56a58b","dbb65d","a8cf66","407c76","987f70","b87842","b2e5ed","519cbb"]
const NAMES=["远洋","河道","浅滩","沙洲","草甸","密林","岩丘","绝峰","冲积沃土","芦泽","旱原","牧草坡","寒松林","矿脊","木桥","冰面","摆渡"]
const DETAIL=["498c3e","296952","b3843d","70a235","215b55","614e57","825238","88cadd","75c4c9"]
const SPARK=["dbeb74","e7bc65","fff19f","fffbd7","abd6c2","f5bc5c","ffd783","f6ffff","d6f6ee"]
var atlas

func _init():
	var img=Image.create(16*8,16*9*4,false,Image.FORMAT_RGBA8)
	for i in 9:
		for q in 4:
			for variant in 8:
				var pos=Vector2i(variant*16,(q*9+i)*16)
				var fill=Color(SOIL[i+8],.27 if q==3 else .52)
				if i==7:fill=Color("b5e4ed")
				if i==8:fill=Color("409fb6")
				if i==6:fill=Color("f2d18d40")
				var shadow=Color(DETAIL[i])
				var bright=Color(SPARK[i])
				if q==3 and i<5:
					shadow=shadow.lerp(Color("a2d3cc"),.54)
					bright=Color("f8ffef")
				img.fill_rect(Rect2i(pos,Vector2i.ONE*16),fill)
				if i==6:continue
				for k in 7:
					var x=1+absi(hash(variant*27+k))%13
					var y=absi(hash(variant*14+k+44))%16
					img.fill_rect(Rect2i(pos+Vector2i(x,y),Vector2i(1+k%2,1)),Color(bright if k%3==1 else shadow,.45))
				var pt=pos+Vector2i(3+(variant*3)%8,4+(variant*7)%9)
				match i:
					0:
						if variant%3:continue
						for h in [-1,1,0]:
							img.fill_rect(Rect2i(pt+Vector2i(h,absi(h)-1),Vector2i(1,2)),shadow)
						img.set_pixelv(pt+Vector2i(0,-2),bright)
					1:
						img.fill_rect(Rect2i(pt+Vector2i(-2,2),Vector2i(6,1)),Color("8ddfc8"))
						for h in [-1,1,3]:
							var stalk=pt+Vector2i(h,1-absi(h))
							img.fill_rect(Rect2i(stalk,Vector2i(1,2+absi(h))),shadow)
							img.fill_rect(Rect2i(stalk+Vector2i.UP*2,Vector2i(1,2)),bright)
					2:
						for k in 3:
							img.fill_rect(Rect2i(pt+Vector2i(k*2-2,k%2),Vector2i(2,1)),Color(shadow,.6))
					3:
						if variant%2==0:continue
						img.fill_rect(Rect2i(pt,Vector2i(1,2)),shadow)
						img.fill_rect(Rect2i(pt+Vector2i.LEFT,Vector2i(3,1)),bright)
						img.set_pixelv(pt,Color("eeb43c"))
					4:
						img.fill_rect(Rect2i(pt,Vector2i(3,1)),shadow)
						img.set_pixelv(pt+Vector2i(1,-1),bright)
					5:
						if variant%3:continue
						for k in 4:
							img.fill_rect(Rect2i(pt+Vector2i(k-2,-k%2),Vector2i(1,2+absi(k%2))),shadow)
						img.set_pixelv(pt+Vector2i(-1,-1),bright)
						img.set_pixelv(pt+Vector2i(1,0),Color("fbe499"))
					7,8:
						for k in 4:
							img.fill_rect(Rect2i(pt+Vector2i(k-1,k if i==7 else 1),Vector2i(2,1)),bright)
	atlas=ImageTexture.create_from_image(img)

func paint(n,at,zone,season,h,overlay):
	if zone>7:
		n.draw_texture_rect_region(atlas,Rect2(at,Vector2.ONE*16),Rect2((h%8)*16,(season*9+zone-8)*16,16,16))
	if overlay:
		n.draw_rect(Rect2(at,Vector2.ONE*16),Color(SOIL[zone],.46))
		n.draw_rect(Rect2(at,Vector2.ONE*16),Color("152e4030"),false,.46)

func draw_pass(g,at,z,p):
	var ferry=g.land.zones[p]==16
	var horizontal=(p>255 and p<65280 and (g.land.cell(p-256)&7)<3) or (p<65535 and (g.land.cell(p+1)&7)>=3)
	g.draw_set_transform(at,0 if horizontal else PI*.5,Vector2.ONE*z)
	if ferry:
		g.draw_rect(Rect2(-7,-2,14,5),Color("583a35"))
		g.draw_rect(Rect2(-6,-1,12,3),Color("d98d46"))
		g.draw_rect(Rect2(-1,-7,1,8),Color("693e31"))
		g.draw_rect(Rect2(0,-6,4,4),Color("fff1bd"))
		g.draw_rect(Rect2(4,-4,1,2),Color("f4d791"))
	else:
		g.draw_rect(Rect2(-9,-5,18,11),Color("623b2a"))
		for i in 6:
			g.draw_rect(Rect2(-9+i*3,-4,2,8),Color("e6a557") if i%2 else Color("ce823e"))
			g.draw_rect(Rect2(-9+i*3,-4,1,8),Color("edbd6b"))
		for y in [-6,4]:
			g.draw_rect(Rect2(-9,y,18,1),Color("fbce79"))
			for x in [-9,6]:
				g.draw_rect(Rect2(x,y-1,3,4),Color("794831"))
				g.draw_rect(Rect2(x,y-2,3,2),Color("ffd486"))
	g.draw_set_transform(Vector2.ZERO)
