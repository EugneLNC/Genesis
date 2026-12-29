extends RefCounted
# Three synchronized, hour-by-hour views of the *simulated* village.
# The worker sends tile deltas and body positions from its three games.
const Icon=preload("res://village_art.gd")
const P=preload("res://path_signs.gd")
const GOLD=Color("ffdd84")
const MINT=Color("91ebc5")
const SKY=Color("9cd9ff")
const PAPER=Color("fff4d9")
const INKS=[SKY,GOLD,MINT]
const NAMES=["没交出这封信","照用这份手稿","允许继续改写"]
const CELLS=13
const BLOCK=22
const SIZE=CELLS*BLOCK
var grids=[]
var old=-1
var last={}
var x=0
var y=0

func reset():
	old=-1
	grids=[]
	last={}

func prepare(book,who):
	var data=book.answer
	var tile=data.films[0]
	var side=int(tile.side)
	var p=int(data.origin.p)
	if who:
		var target=int(who.get("walk",who.first))
		var avg=Vector2.ZERO
		var count=0
		for arm in who.tracks:
			var pair=int(arm[target][0])
			if pair<0:continue
			avg+=Vector2(pair&255,pair>>8)
			count+=1
		if count:
			var center=(avg/count).round()
			p=int(center.x)+(int(center.y)<<8)
	x=clampi((p&255)-6-int(tile.x),0,side-CELLS)
	y=clampi((p>>8)-6-int(tile.y),0,side-CELLS)
	last={}

func seek(data,t):
	if t<old:reset()
	if old<0:
		for i in data.films.size():
			var q=PackedInt32Array()
			q.resize(int(data.films[i].side)**2)
			grids.append(q)
	for i in data.films.size():
		var tile=data.films[i]
		for k in range(old+1,t+1):
			var changes=tile.edits[k]
			for j in range(0,changes.size(),2):grids[i][int(changes[j])]=int(changes[j+1])
	old=t

func local(k,side):
	var dx=k%side-x
	var dy=int(k/side)-y
	if dx<0 or dy<0 or dx>=CELLS or dy>=CELLS:return Vector2(-1,-1)
	return Vector2(dx,dy)*BLOCK+Vector2(11,11)

func pixel(g,idx,at,extent,source=32):
	g.draw_texture_rect_region(g.land.atlas,Rect2((at-Vector2.ONE*extent*.5).round(),Vector2.ONE*extent),g.land.region(idx,source))

func landscape(g,idx,at,book):
	var data=book.answer
	var tile=data.films[idx]
	var side=int(tile.side)
	var sid=int((book.hour+data.origin.t)/168)%4
	var objects=[]
	for row in CELLS:
		for col in CELLS:
			var k=(row+y)*side+col+x
			var p=(row+y+int(tile.y))*256+col+x+int(tile.x)
			var v=grids[idx][k]
			var land=v&7
			var object=v>>3
			var h=absi(hash(p+int(data.seed)*567))
			var b=at+Vector2(BLOCK*col,BLOCK*row)
			g.draw_texture_rect_region(g.land.atlas,Rect2(b,Vector2.ONE*BLOCK),g.land.region(64+sid*48+land*6+h%6,16))
			if object>0 or land==7:objects.append([object,p,b,h,land])
	for entry in objects:
		var obj=entry[0]
		var b=entry[2]
		var h=entry[3]
		if obj==6 or obj==7:
			g.draw_texture_rect_region(g.land.lots,Rect2(b,Vector2.ONE*BLOCK),Icon.sprite(int(data.seed),entry[1],obj==6))
		elif obj>=56:
			pixel(g,obj,b+Vector2(11,11),22,16)
		elif obj==12:pixel(g,12,b+Vector2(11,11),25)
		else:
			var icon=36+sid*4+h%4 if obj==1 else g.land.SPRITES[obj]
			if entry[4]==7 and h%5!=0:icon=32+h%4
			if icon>=0:pixel(g,icon,b+Vector2(11,9),35)

func trace(g,tile,arm,t,ink,at):
	var previous=Vector2(-1,-1)
	var here=previous
	for i in range(maxi(0,t-8),t+1):
		var pos=int(arm[i][0])
		var k=((pos>>8)-int(tile.y))*int(tile.side)+(pos&255)-int(tile.x)
		here=local(k,int(tile.side)) if pos>=0 and (pos&255)>=int(tile.x) and (pos&255)<int(tile.x+tile.side) else Vector2(-1,-1)
		if here.x>=0 and previous.x>=0 and previous!=here:
			g.draw_line(at+previous,at+here,Color("102639d2"),6)
			g.draw_line(at+previous,at+here,ink,2)
			g.draw_circle(at+previous,3.2,ink)
		previous=here
	return here

func crowd(g,idx,at,book,who):
	var tile=book.answer.films[idx]
	var t=book.hour
	var roll=tile.crowd[t]
	var tone=INKS[idx]
	var hero=int(who.get("id",-1))
	var occupied={}
	for j in range(0,roll.size(),2):
		var n=int(roll[j])
		if n==hero:continue
		var k=int(roll[j+1])
		var a=local(k,int(tile.side))
		if a.x<0:continue
		var count=occupied.get(k,0)
		if count>2:continue
		occupied[k]=count+1
		pixel(g,16+n%6,at+a+Vector2([0,-7,7][count],-3),19)
	if not who:return {}
	var arm=who.tracks[idx]
	var loc=trace(g,tile,arm,t,tone,at)
	var current=arm[t]
	if loc.x>=0:
		g.draw_circle(at+loc,16,Color("1b2e42e2"))
		g.draw_arc(at+loc,15,0,TAU,24,tone,3)
		pixel(g,16+hero%6,at+loc-Vector2(0,1),30)
	return {"pos":loc,"entry":current}

func scene(g,book):
	var data=book.answer
	if not data:return
	var who=book.subject()
	seek(data,book.hour)
	var w=310
	var head=Vector2(roundf((g.get_viewport_rect().size.x-262-(w*3+22))*.5),242)
	var text="同一封信，三条路" if not who else "看"+who.name+"的足迹"
	var cap=Rect2(head+Vector2(154,-47),Vector2(642,39))
	P.slab(g,cap,GOLD)
	P.caption(g,cap.position+Vector2(0,27),cap.size.x,"%s     ·     %s     ·     三边均为试算"%[text,g.book.stamp(data.origin.t+book.hour)],18,PAPER)
	var block=book.hour
	var tally=data.track[block]
	for i in 3:
		var top=head+Vector2((w+11)*i,0)
		var ink=INKS[i]
		P.slab(g,Rect2(top,Vector2(w,493)),ink,"102538fc")
		P.caption(g,top+Vector2(0,32),w,NAMES[i],20,ink)
		var frame=top+Vector2(12,50)
		landscape(g,i,frame,book)
		var v=crowd(g,i,frame,book,who)
		if v:
			var a=v.entry
			var act=a[1]
			if v.pos.x<0 and a[0]>=0:act+="  ·  在图外"
			var flag="饱食 %d   ·   粮 %d   木 %d   石 %d"%[a[2],a[5],a[6],a[7]] if a[0]>=0 else "这一生走到了尽头"
			P.caption(g,top+Vector2(0,365),w,act,20,PAPER)
			P.caption(g,top+Vector2(0,393),w,flag,16,ink)
		else:
			P.caption(g,top+Vector2(0,380),w,"没有观察到个人差异",17,PAPER)
		g.draw_rect(Rect2(top+Vector2(23,405),Vector2(w-46,1)),Color("416075"))
		var a=tally[i]
		P.caption(g,top+Vector2(0,438),w,"河谷  %d 人    ·    存粮 %d 份"%[a.people,a.stock],18,GOLD)
		P.caption(g,top+Vector2(0,470),w,"试过 %d 人    ·    衍生 %d 稿"%[a.readers,a.generated],17,ink)
