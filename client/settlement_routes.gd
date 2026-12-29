extends RefCounted

# A map cue is a view of one real actor or expedition at one recorded hour.
# No queues or tracking data are persisted in the world, or across a seek.
const INK=Color("142b3e")
const GOLD=Color("ffda85")
const MINT=Color("98efc3")
const CORAL=Color("ff987c")
const STEPS={"N":Vector2.UP,"E":Vector2.RIGHT,"S":Vector2.DOWN,"W":Vector2.LEFT}
const JOBS=["试制工具","制作工具","传授手艺","验证手艺","试炼山铜","采木","采石","搭圈舍"]
const FIELD=["开垦","播种","收割","喂养牲畜","拾蛋","覆田","捕鱼"]
const GOODS={"stock":"粮食","wood":"木料","stone":"石料","copper":"铜料"}
const ENVOY=["议和","结盟","议约","传令","求援","投降"]

static func actor(g,who,life,clan):
	if not who or not g.origin.has(who):return []
	var person=g.origin[who][0]
	if person.size()<=6 or person[2]!="human" or int(person[4])!=clan or int(person[6])!=life:return []
	return person

static func doing(person):
	var who=str(person[3])
	var parts=str(person[5]).split(" · ",false)
	if parts.size()>1:
		match parts[1]:
			"回程":return who+"在返乡的路上。"
			"去程":return who+"还在去"+parts[0]+"的路上。"
			"集结":return who+"正在和同伴会合。"
			"交锋":return who+"正与对方交锋。"
			"据守":return who+"正留在当地驻守。"
		if parts[0]=="排队":return who+"正在"+parts[1]+"排队。"
		if parts[0]=="施工":return who+"正在"+parts[1]+"。"
	return who+"正在"+parts[0]+"。" if parts else who+"仍在这片河谷。"

static func cue(g,clan,p,who,life,steps):
	var a=actor(g,who,life,clan)
	if not a or int(a[1])!=p:return {}
	return {"t":int(g.state.t),"owner":clan,"p":p,"who":who,"life":life,"name":str(a[3]),
		"steps":steps,"target":-1,"start":-1,"left":-1,"party":0,"tone":MINT}

static func work(g,id,d):
	if not d.has("a") or not d.has("w"):return {}
	var a=d.a
	var w=d.w
	var carry=w.size()==5
	var v=cue(g,id,int(a[2]),int(w[0]),int(w[1]),w[2] if carry else "")
	if not v:return {}
	var task=a[0]
	var how=task
	v.icon="craft" if task in JOBS else "sprout" if task in FIELD else ""
	v.tone=GOLD if task in JOBS else MINT
	if carry:
		v.icon="sack"
		v.target=int(w[4])
		how="送粮回仓"
		v.story="%s正带着%d份粮食去粮仓，还没有入账。"%[v.name,w[3]]
	else:
		v.story="%s正在%s。"%[v.name,task]
		if int(a[1])>1:v.story+="此刻族里还有%d人也在做这件事。"%(int(a[1])-1)
	v.title=how
	v.caption=v.name.left(3)+" "+how
	return v

static func contents(cargo):
	var list=[]
	for kind in GOODS:
		var amount=int(cargo.get(kind,0))
		if amount>0:list.append("%d份%s"%[amount,GOODS[kind]])
	return "、".join(list)

static func mission(g,m,d,origin,other):
	var owner=int(m.from)
	var q=d.get("q",[])
	var verified=q.size()==5 and q[0]==m.id
	var v=cue(g,owner,int(m.p),int(q[1]),int(q[2]),q[4]) if verified else {}
	# Old recordings know where a group stood but cannot identify its leader.
	# Keep the public mission. Do not select a person based on a shared name.
	if not v:
		v={"t":int(g.state.t),"owner":owner,"p":int(m.p),"who":0,"life":0,"name":"",
			"steps":"","left":-1}
	else:v.left=int(q[3])
	v.start=int(m.home)
	v.party=int(m.id)
	var kind=m.kind
	var returning=m.stage=="回程"
	var occupied=m.stage in ["交锋","协防","据守"]
	var armed=kind in ["出征","袭仓","驰援","守粮道"]
	var envoy=kind in ENVOY
	var grain=m.cargo.get("stock",0)>0
	var goods=contents(m.cargo)
	v.target=-1 if occupied else int(m.target)
	v.tone=CORAL if armed and kind!="驰援" else GOLD if grain or envoy else MINT
	v.icon="war" if armed else "sack" if grain else "letter" if envoy else "scout" if kind=="探路" else "cart"
	var home=origin.left(3)
	var far=other.left(3)
	var lead=v.name if v.name else origin+"的队伍"
	if v.name and m.names.size()>1:lead+="一行"
	var carrying="带着"+goods if goods else ""
	if returning:
		var suffix="带粮回" if grain else "带木料回" if m.cargo.get("wood") else "带石料回" if m.cargo.get("stone") else ""
		v.caption=suffix+home if suffix else home+("使者" if envoy else kind+"队")+"返乡"
		v.title=kind+"归途"
		v.story=lead+"正把"+goods+"带回"+origin+"，到仓库才算入账。" if goods else lead+"在回"+origin+"的路上。"
	elif occupied:
		v.caption=home+" "+m.stage
		v.title=kind+" · "+m.stage
		v.story=lead+"正在"+other+"一带"+m.stage+"。"
	else:
		var verb={"出征":"进攻","袭仓":"袭击粮仓","议约":"商议约定","结盟":"商议结盟","传令":"传令","迁居":"迁居","请粮":"借调粮食"}.get(kind,kind)
		v.caption=home+" → "+far+" "+kind
		v.title=kind+"途中"
		v.story=lead+carrying+"从"+origin+"出发，正去"+other+verb+"。"
		if kind=="出征":v.story=lead+"正从"+origin+"向"+other+"进军。"
		elif kind=="驰援":v.story=lead+"正从"+origin+"赶去支援"+other+"。"
		elif kind=="守粮道":v.story=lead+"正在为"+origin+"守护粮道。"
		elif kind=="传令":v.story=lead+"正去前线传递消息。"
	return v

static func position(g,v):
	if not v.who or not g.origin.has(v.who):return g.screen(v.p).round()
	var row=g.origin[v.who]
	return g.map_view.actor_point(g,v.who,row)

static func visible(at,view,taken):
	if not view.has_point(at):return false
	for zone in taken:
		if zone.has_point(at):return false
	return true

static func mark(g,v,at,view,taken):
	if not v.steps and v.target<0:return
	var hue=g.clan_color(v.owner)
	var pos=g.screen(v.p)
	var pair=pos
	var stride=16.0*g.zoom
	# Paired prints are in the gaps between cells, away from actors' faces.
	# Each is a single recorded move. The arrow only points at the destination.
	if stride>=20:
		for i in mini(v.steps.length(),5):
			var dir=STEPS.get(v.steps[i])
			if dir==null:break
			var prior=pair+dir*stride
			var here=at if i==0 else pair
			var center=prior.lerp(here,.5).round()
			if not view.has_point(center):break
			var distance=here.distance_to(prior)
			if distance>stride*1.4:break
			if distance>17 and visible(center,view,taken):
				var alpha=1.0-i*.15
				var foot=dir.orthogonal()*2+dir*2
				for step in [center-foot,center+foot]:
					g.draw_rect(Rect2(step-Vector2(2,2),Vector2(4,4)),Color(INK,alpha*.78))
					g.draw_rect(Rect2(step-Vector2(1,1),Vector2(2,2)),Color(hue,alpha))
			pair=prior
	if v.target<0 or v.target==v.p:return
	var delta=g.screen(v.target)-at
	if delta.length()<14:return
	var dir=delta.normalized()
	var tip=(at+dir*maxf(11,5.6*g.zoom)).round()
	if not visible(tip,view,taken):return
	var rear=tip-dir*5
	for point in [rear+dir.orthogonal()*4,rear-dir.orthogonal()*4]:
		g.draw_line(point.round(),tip,INK,4)
		g.draw_line(point.round(),tip,hue,2)
