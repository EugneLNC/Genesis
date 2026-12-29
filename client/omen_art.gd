extends RefCounted

# Every motion is a function of the committed position and elapsed screen time.
# No world clock, camera movement, timer nodes or simulation RNG are involved.
const DURATION=3.35
const IMPACT=0.52
const FOAM=Color("e4fff7")
const TEAL=Color("78f2df")
const WATER=Color("2caed0")
const DEEP=Color("1b689f")
const HONEY=Color("ffe596")
const FIRE=Color("ff8527")
const RUST=Color("cb4226")
const BASALT=Color("403341")

func play(g,fx,at,span):
	match fx.kind:
		"ford":part(g,fx)
		"spring":pool(g,fx,at)
		"rain":rain(g,fx,at,span)
		"meteor":meteor(g,fx,at,span)
		"glass":shower(g,fx,at,span)

func gem(g,p,d,alpha,bright=false):
	var tone=Color("79eefe") if bright else Color("d8baff")
	box(g,p,4*d,4*d,Color("395478"),alpha)
	box(g,p,2*d,7*d,Color("395478"),alpha)
	box(g,p,3*d,3*d,tone,alpha)
	box(g,p,1.5*d,5*d,tone,alpha)
	box(g,p-Vector2(0,d),d,2.0*d,FOAM,alpha)

func shower(g,fx,center,span):
	var t=fx.age
	var fade=1.0-smoothstep(2.16,3.2,t)
	var u=clampf(g.zoom*.97,1.3,4.7)
	var seed=fx.p*7+int(fx.t)
	var r=(fx.radius+.5)*16.0*g.zoom
	var swell=1.0-pow(1.0-clampf(t/1.58,0,1),1.55)
	if t<1.63:
		for j in 3:
			ring(g,center,r*swell*(.81+.09*j),1.0,1.4*u,Color(["65cff1","d9baff","fffaf6"][j]),(1-smoothstep(.67,1.62,t))*.75,64)
	for i in mini(124,19+int(fx.radius)*11):
		var id=absi(hash(i+seed))
		var phase=fposmod(id*.0000343,1)
		var a=float(id%333)*TAU/333.0
		var depth=sqrt(float((id>>7)%153)/153.0)
		var landing=center+Vector2.from_angle(a)*depth*(r-7)
		var fall=clampf((t-(.08+1.42*phase))/.69,0,1)
		if fall<=0 or fall>=1:continue
		var trail=landing-Vector2(50,203)*pow(1-fall,.93)
		var light=smoothstep(0,.28,fall)*fade
		box(g,trail-Vector2(3,13),2.0,14,Color("c4e0ff"),light*.8)
		gem(g,trail,u*(.5+.61*phase),light,id%2==0)
	var live=fx.detail.get("places",[])+fx.detail.get("fields",[])
	for q in live:
		var p=g.screen(q)
		var pace=clampf(p.distance_to(center)/maxf(r,1),0.0,1.0)
		var rise=smoothstep(.12+pace*.6,.55+pace*.7,t)
		if rise<=0 or fade<=0:continue
		var loc=p+Vector2(4,-5-rise*2)*g.zoom
		box(g,p,13*g.zoom,13*g.zoom,Color("bb99f2"),rise*fade*.25)
		gem(g,loc,1.07*u,rise*fade,int(q)%2==0)
		var spark=(.5+.5*cos((t+float(int(q)%13))*7.25))*rise
		box(g,loc-Vector2(0,3*u),u*7*spark,u,FOAM,spark*fade)
		box(g,loc-Vector2(0,3*u),u,u*7*spark,FOAM,spark*fade)

func box(g,p,w,h,color,a=1.0):
	if a<=0 or w<=0 or h<=0:return
	var size=Vector2(maxf(1,w),maxf(1,h)).round()
	g.draw_rect(Rect2((p-0.5*size).round(),size),Color(color,minf(1,a)))

func ring(g,at,r,depth,unit,tint,a,count=32):
	if a<=0 or r<=0:return
	for i in count:
		var axis=Vector2.from_angle(TAU*i/count)
		var step_length=TAU*r/count
		var pt=at+axis*Vector2(r,r*depth)
		box(g,pt,unit+absf(axis.y)*step_length,unit+absf(axis.x)*step_length*depth,tint,a)

# A strip is sampled across the river, perpendicular to its current. Restore
# just enough water to cover the new sand first, then draw two opposing wave
# fronts travelling away from that slit. Only the actual sandbar is exposed.
func part(g,fx):
	var path=fx.detail.get("places",[])
	var ends=fx.detail.get("ends",[])
	if ends.size()<2 or path.is_empty():return
	var start=g.screen(ends[0])
	var axis=(g.screen(ends[1])-start).normalized()
	var n=axis.orthogonal()
	var origin=g.screen(fx.p)
	var unit=clampf(g.zoom,1.0,3.7)
	var cell=16*g.zoom
	var length=path.size()*cell
	var slices=clampi(path.size()*8,10,72)
	var width=length/slices
	var visibility=clampf((DURATION-fx.age)*1.25,0,1)
	for i in slices:
		var mid=start+axis*(cell*0.5+width*(i+0.5))
		var delay=0.66*mid.distance_to(origin)/length
		var t=maxf(0,fx.age-delay)
		var open=smoothstep(0.02,1.0,t)
		var wash=clampf((t-0.68)/2.25,0,1)
		var bank=0.5*cell
		var silt=(1-smoothstep(0.46,1.55,t))*0.84
		if silt>0:
			var sand=axis.abs()*(width+1)+n.abs()*cell
			box(g,mid,sand.x,sand.y,Color("a67b50"),silt)
		for sign_value in [-1,1]:
			var v=n*sign_value
			var wave=sin(i*0.63+sign_value+t*3.1)*0.62+sin(i*1.27-t*4.0)*0.43
			var peak=sin(clampf(t/2.52,0,1)*PI)
			var front=maxf(0,bank*open+(cell*1.16)*wash+unit*wave*peak*1.7)
			var cover=maxf(0,bank-front)
			var patch=axis.abs()*(width+1)+v.abs()*(cover+0.9)
			if cover>0:box(g,mid+v*(front+cover*0.5),patch.x,patch.y,WATER)
			var a=visibility*(1-smoothstep(1.28,2.8,t))
			if a<=0:continue
			var crest=front+unit*(2+3.5*peak+wave*peak)
			for band in 4:
				var h=unit*[2.5+3*peak,2+4.8*peak,1.5+2.4*peak,0.9+peak][band]
				var size=axis.abs()*(width+1)+v.abs()*h
				var shade=[DEEP,WATER,TEAL,FOAM][band]
				var offset=crest+[h*0.8,0.0,-h*0.6,-h*1.55][band]
				box(g,mid+v*offset,size.x,size.y,shade,a*(0.78 if band==0 else 1.0))
			var leap=fposmod(t*1.46+i*0.301+0.12*sign_value,1.0)
			if wave>0 and peak>0.05:
				var spray=mid+v*(crest+unit*leap*6)-Vector2(0,unit*peak*leap*(1-leap)*39)
				box(g,spray,2*unit,2*unit,FOAM,a*(1-leap))
			if i%3==0:
				var foam=mid+v*(bank+2*unit+wave*unit)
				box(g,foam,unit*3.0,unit,FOAM,visibility*open)

# Real water gains a shoreline from the terrain renderer. A jet bursts at the
# resolved head, then transmits a ripple through the actual connected pool.
func pool(g,fx,center):
	var t=fx.age
	var unit=clampf(g.zoom,1.1,3.8)
	var cell=16*g.zoom
	var fade=1.0-smoothstep(2.25,DURATION,t)
	var force=smoothstep(0.0,0.33,t)*(1.0-smoothstep(1.1,2.7,t))
	var places=fx.detail.get("places",[])
	for i in places.size():
		var p=g.screen(places[i])
		var local=t-0.11*center.distance_to(p)/cell
		var swell=smoothstep(0.02,0.56,local)
		var height=cell*swell
		box(g,p+Vector2(0,(cell-height)*0.5),cell,height,DEEP,0.68*fade)
		box(g,p,cell,cell,TEAL,(1.0-swell)*0.67)
		if local<=0:continue
		var phase=fposmod(local+i*.17,0.92)/0.92
		var ripple=unit*(1+6*phase)
		var glint=p+Vector2(sin(i)*unit*2,cos(i*1.7)*unit*2)
		box(g,glint-Vector2(0,ripple*.6),ripple*1.2,unit,TEAL,fade*(1-phase))
		box(g,glint+Vector2(0,ripple*.6),ripple,unit,FOAM,fade*(1-phase))
	for i in 3:
		var q=(t-0.39*i)/1.45
		if q<0 or q>=1:continue
		ring(g,center,unit*(2+q*(12+minf(16,places.size()))),.49,unit,FOAM,(1-q)*.9)
	if force>0:
		var height=unit*(24+minf(13,places.size())+2*sin(8*t))*force
		for i in 12:
			var k=i/11.0
			var p=center-Vector2(0,height*k)
			var w=unit*(3+7*(1-k)+1.6*sin(5*k-t*9))*force
			box(g,p,w+2*unit,height/10+unit,DEEP,force*.92)
			box(g,p-Vector2(unit,0),w,height/10+unit,WATER,force)
			box(g,p-Vector2(unit*1.4,0),w*.48,height/10+unit,FOAM,force)
		# Droplets arc back to a square in the pool rather than spraying an
		# unrelated halo over buildings or people around it.
		for i in 24:
			var k=fposmod(t*1.28+i*.371,1)
			if k>t*1.28:continue
			var reach=(g.screen(places[i%places.size()])-center) if places else Vector2.ZERO
			var ul=Vector2.from_angle(i*2.39996)
			var end=reach.limit_length(cell*1.86)+ul*cell*.45
			var p=center+end*k-Vector2(0,height*(.53+.11*(i%6))*4*k*(1-k))
			box(g,p,unit*2.5,unit*3.2,DEEP,force)
			box(g,p-Vector2(0,unit),unit*1.8,unit*2.1,FOAM,force)
			if k>.84:box(g,center+end,unit*5,unit,FOAM,force)
	for q in fx.detail.get("fields",[]):
		var wet=g.screen(q)
		if t>1.0:ring(g,wet,unit*(4+3*sin((t-1)*PI*.54)),.58,unit,TEAL,fade,16)

# An emerging shoot is rooted to the square it affects. Its epicotyl and two
# leaves unfold in place, then reveal the farm or resource underneath.
func sprout(g,at,t,unit,fade,grain=false):
	if t<=0 or fade<=0:return
	var k=smoothstep(0.0,.84,t)
	var root=at+Vector2(0,unit*4)
	var height=unit*(13 if grain else 10)*k
	box(g,root,unit*9*k,unit*2,Color("224b42"),.55*fade)
	box(g,root-Vector2(0,height*.5),unit*3,height,Color("234832"),fade)
	box(g,root-Vector2(0,height*.5),unit,height,Color("c8f36d"),fade)
	for side in [-1,1]:
		var u=smoothstep(.15 if side<0 else .35,.9,t)
		var base=root-Vector2(0,height*.57)
		for j in 3:
			var p=base+Vector2((j+1)*2*side,-(j+1)*(1.6 if side<0 else 1.1))*u*unit
			box(g,p,unit*3.5*u,unit*(5 if j==1 else 4)*u,Color("194837"),fade)
			box(g,p-Vector2(0,.6*unit),unit*2.4*u,unit*(3 if j==1 else 2)*u,Color("94dc4c") if j==1 else Color("d7fa81"),fade)
	if grain:
		for i in 4:
			var husk=root-Vector2((.5-i%2)*unit*2,height+(i-1)*unit*k)
			box(g,husk,2*unit*k,2*unit*k,HONEY if i%2 else Color("e48f25"),fade)

func rain(g,fx,center,span):
	var t=fx.age
	var unit=clampf(g.zoom,1.1,3.5)
	var height=clampf(span*.73,46,145)
	var force=smoothstep(0,.21,t)*(1-smoothstep(1.32,2.23,t))
	if force>0:
		var count=clampi(24+fx.radius*11,36,138)
		for i in count:
			var dst=center+Vector2.from_angle(i*2.39996)*span*sqrt((i+.35)/count)
			var k=fposmod(i*.377+t*2.43,1.0)
			var pos=dst+Vector2(height*.12,-height)*(1-k)
			if k<.89:
				box(g,pos+Vector2(unit,0),unit*1.3,unit*6,DEEP,force*.9)
				box(g,pos,unit,unit*5,Color("b5f9ff"),force)
				box(g,pos+Vector2(-unit,unit*3),unit,unit*2,FOAM,force)
			else:
				box(g,dst,unit*(3+6*(k-.89)/.11),unit,FOAM,force)
		# One broken rain bank with a lit rim. It disperses laterally as the
		# shoots unfold. No moving icons over the village.
		var breadth=clampf(span*.83,unit*20,unit*102)
		for i in 11:
			var x=(i-5)*.2
			var p=center+Vector2(x*breadth*(1.32-force*.32),-height-unit*(5-3*x*x+3*sin(i*4.3)))
			var h=(12+4*cos(i*1.41)-4*x*x)*unit*force
			var w=breadth*.27
			box(g,p,w,h,Color("335572"),force*.9)
			box(g,p-Vector2(0,h*.2),w*.85,h*.8,Color("759fbd"),force*.95)
			box(g,p-Vector2(w*.14,h*.49),w*.55,h*.46,Color("c3e3e2"),force*.92)
			box(g,p-Vector2(w*.16,h*.71),w*.22,unit,FOAM,force)
	var fade=1-smoothstep(2.03,DURATION,t)
	var fields=fx.detail.get("fields",[])
	var flora=fields+fx.detail.get("pasture",[])+fx.detail.get("places",[])
	var step=maxi(1,ceili(flora.size()/32.0))
	for i in range(0,flora.size(),step):
		var base=g.screen(flora[i])
		var k=t-.64-minf(.88,base.distance_to(center)/span*.88)
		if k<=0:continue
		if k<.68:ring(g,base,unit*9*k/.68,.43,unit,TEAL,1-k/.68,14)
		var crop=fx.detail.get("sample")
		if i<fields.size() and (not crop is Dictionary or crop.p!=flora[i]):continue
		if i>=fields.size()+fx.detail.get("pasture",[]).size():
			# Rain can restore soil around surviving rocks and fragments.
			# Do not paint a new berry bush over a mineral or a former house.
			var obj=g.land.cell(int(flora[i]))>>3
			if obj!=2:
				if obj==0:
					for j in 3:
						var shoot=unit*(3+j%2)*smoothstep(0,.6,k)
						box(g,base+Vector2((j-1)*unit*2,-.5*shoot),unit,shoot,Color("78cc4a"),fade)
				continue
		sprout(g,base,k,unit,fade,i<fields.size() and crop.crop=="wheat")

# A block-cut silhouette for the incoming rock and scattered fragments.
func rock(g,at,d,opacity):
	box(g,at,d,d*.62,BASALT,opacity)
	box(g,at,d*.71,d,BASALT,opacity)
	box(g,at-Vector2(.06,.13)*d,d*.69,d*.48,Color("75515a"),opacity)
	box(g,at-Vector2(.12,.24)*d,d*.39,d*.29,Color("a57c6c"),opacity)
	box(g,at-Vector2(-.18,.18)*d,d*.19,d*.28,Color("3b2c3d"),opacity)
	box(g,at+Vector2(.18,.29)*d,d*.28,d*.14,RUST,opacity)
	box(g,at+Vector2(.10,.23)*d,d*.08,d*.17,FIRE,opacity)

func meteor(g,fx,center,span):
	var t=fx.age
	var unit=clampf(.73*g.zoom+.09*fx.radius,1.5,4.0)
	var d=unit*clampf(8+fx.radius*1.55,9,21)
	if t<IMPACT:
		var k=t/IMPACT
		var velocity=Vector2(.54,-1.0)
		var ball=center+velocity*(1-k*k)*g.get_viewport_rect().size.y*.53
		ring(g,center,d*(2.3-1.95*k),.55,unit,Color("ffd481"),.94)
		box(g,center,d*(1+k),d*.46,Color("442a37"),k*.7)
		for i in range(21,-1,-1):
			var progress=i/22.0
			var at=ball+velocity*d*.29*i
			var thin=1-progress
			box(g,at,d*1.54*thin,d*1.36*thin,RUST,thin)
			box(g,at,d*.98*thin,d*1.05*thin,FIRE,thin)
			box(g,at,d*.65*thin,d*.62*thin,Color("fff4a5"),thin)
			var side=1 if i%2 else -1
			box(g,at+Vector2(side*d*(.8+.18*sin(i*3.2)),0),unit*3,unit*(3+i%7),FIRE,thin)
		rock(g,ball,d,1)
		return
	var u=t-IMPACT
	# A pressure wave and outward spray. Flash is confined to the strike,
	# never to the viewport, even when the damage radius exceeds the view.
	if u<.76:
		var k=u/.76
		var edge=(1-pow(1-k,3))*span
		ring(g,center,edge,1.0,unit*2.8,RUST,(1-k)*.9,66)
		ring(g,center,edge+unit*1.7,1.0,unit*1.25,HONEY,1-k,66)
		box(g,center,d*(2.5+k),d*.39,Color("fffac1"),1-k)
		box(g,center,d*.46,d*(2.7+k),HONEY,1-k)
	for i in 34:
		var k=u/(.56+.12*(i%8))
		if k>=1:continue
		var start=Vector2.from_angle(i*2.39996)
		var at=center+start*k*span*(.56+(i%6)*.096)
		at.y-=unit*(13+i%9)*4*k*(1-k)
		if i%4==0:rock(g,at,unit*(4+i%3),1-k)
		else:
			box(g,at,unit*3.4,unit*3.4,RUST,1-k)
			box(g,at,unit*1.8,unit*1.8,HONEY,1-k)
	# Staggered columns, each with a foot in the scar, cooling into ash.
	# No screenspace flame symbols or animation surviving a camera switch.
	var strength=1-smoothstep(.6,2.13,u)
	var fade=1-smoothstep(2.05,DURATION-IMPACT,u)
	var columns=clampi(10+fx.radius*3,13,34)
	for i in columns:
		var k=i/float(columns)
		var base=center+Vector2.from_angle(i*2.39996)*sqrt(k)*span*.88
		var age=u-.36*k
		if age<0:continue
		var smoke=clampf((age-.3)/2.1,0,1)
		var billow=unit*(3+smoke*(8+i%7))
		var puff=base+Vector2(unit*7*smoke,-unit*(23+i%23)*smoke)
		var opacity=sin(smoke*PI)*.72
		box(g,puff,billow,billow*.67,Color("443746"),opacity)
		box(g,puff-Vector2(.14,.21)*billow,billow*.66,billow*.85,Color("60505a"),opacity)
		box(g,puff-Vector2(.23,.45)*billow,billow*.46,billow*.34,Color("987570"),opacity)
		if strength>0:
			var width=minf(span*.28,unit*(8+i%6))*strength
			var height=unit*(11+i%13+5*sin(9*u+i))*strength*(1.43-.45*k)
			var waver=sin(age*7+i*2.1)*width*.22
			for j in 4:
				var level=j*.25
				var at=base+Vector2(level*waver,-level*height)
				box(g,at,width*(1-level),height*.38,RUST,strength)
				box(g,at-Vector2(0,height*.08),width*(1-level)*.61,height*.36,FIRE,strength)
				if j<2:box(g,at,width*.33,height*.31,HONEY,strength)
		var blink=sin(age*6+i)*.36+.64
		box(g,base,unit*4,unit*1.6,RUST,fade)
		box(g,base-Vector2(0,unit),unit*2.6,unit,HONEY,fade*blink)
		var lift=fposmod(age*.72+i*.33,1)
		box(g,base+Vector2(unit*5*lift,-unit*19*lift),unit*1.7,unit*2.6,FIRE,fade*(1-lift))
