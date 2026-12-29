extends RefCounted
# No fixed protagonist. A chapter is reconstructed from an observed job, the
# records known at that meeting, and (only if available) its actual transmission.
const THEMES={"self":"自己试出来的","share":"听来的办法","loss":"学了也会吃亏","family":"传到孩子手里","study":"新写的学法","letter":"带到远方"}
const INK="fbf3da"
const SUN="ffda81"
const GREEN="89e4c5"
const RED="ffa487"
const BLUE="9ad8f9"

static func title(x):
	return THEMES.get(x.flavor,"一门手艺")

static func faith(x):
	return "%s的%s"%[x.name,x.sign]

static func difference(x):
	var n=float(x.qty)-float(x.priorQty if x.through else x.expected)
	if absf(n)<.001:return "到手的份量一样。"
	if x.style=="meal":return "饱食"+("多" if n>0 else "少")+"回了 %.1f 点。"%absf(n)
	return ("多" if n>0 else "少")+"收了 %d 份。"%absi(int(n))

static func slip(x):
	return {"field":x.field,"x":x,"person":x.name,"chapter":title(x),"tone":SUN}

static func previous(x):
	var l=x.last
	var b=slip(x)
	b.merge({"t":l.t,"p":l.p,"heading":x.name+"遇上"+x.sign,"face":x.name+"  ·  "+x.kind,
		"text":"上一次，%s用「%s」处理%s，完好率是 %d%%。"%[x.name,l.what,x.sign,l.quality],
		"aside":"下次遇见相似的材料，%s还会用同一个办法吗？"%x.name,
		"what":l.what,"quality":int(l.quality),"flag":"上回实况"})
	b.tone=RED if l.quality<50 else SUN
	return b

static func discussion(x):
	var d=x.discussed
	var b=slip(x)
	var text="%d 个人碰了面。"%d.size
	if d.same>0:text+="他们带来的经历中，有 %d 条提到了%s。"%[d.same,x.sign]
	else:text+="这次分享的记录里，没人提到过这种材料。"
	if d.get("hand"):text+="其中一次用「%s」，完好率达到 %d%%。"%[d.hand,d.quality]
	var aside="大家留下了第 %d 份手稿。"%x.v
	if x.version.learn:aside+="连下次该怎么归纳经验也有了新写法。"
	elif x.version.judge:aside+="他们改了碰到不同情形时做判断的办法。"
	else:aside+="原来的判断方法保留了，添了可以参考的经验。"
	b.merge({"t":d.t,"p":d.p,"heading":"有人试过另一招" if d.get("hand") else "交换各自的见闻",
		"face":"%d 人碰面  ·  第 %d 稿"%[d.size,x.v],"text":text,"aside":aside,"paper":int(x.v)})
	if d.get("hand"):b.merge({"what":d.hand,"quality":int(d.quality),"flag":"会面时分享的一次经验"})
	b.tone=BLUE
	return b

static func handed(x):
	var l=x.via
	var from_person=x.get("who","同伴")
	var family=l.source=="家传"
	var b=slip(x)
	var caption=from_person+"传下的办法" if family else "消息传到了"+x.name+"这里"
	var text="%s从%s那里接到了第 %d 份手稿。"%[x.name,from_person,x.v]
	var wait=int(l.get("at",l.t)-l.t)
	if wait>0:text+="又过了 %d 个小时，%s才决定试试。"%[wait,x.name]
	else:text+=x.name+"当时就决定试试。"
	var aside="这一份来自家人。孩子有自己的经历，也可以放下从家里学来的做法。" if family else "收到消息的人可以试用、搁置，也可以用回原来的做法。"
	b.merge({"t":l.t,"p":l.p,"heading":caption,"face":from_person+"  →  "+x.name,
		"text":text,"aside":aside,"flag":"家传" if family else "传信","paper":int(x.v)})
	b.tone=GREEN
	return b

static func harvest(x):
	var b=slip(x)
	var negative=x.quality<(x.alone if x.through else x.prior)
	var text="%s用「%s」处理%s，完好率是 %d%%。"%[x.name,x.what,x.sign,x.quality]
	text+=("和只凭自己的做法比，" if x.through else "和没经验时比，")+difference(x)
	var aside="把同一批材料交给三种做法。前两栏是试算，只有最后一栏进入了实况。"
	if x.get("last"):aside+="上次是另一批。"
	var heading="这次收得少了" if negative and x.impact else "新招也有失手时" if negative else "这一次，"+x.name+"换了做法" if x.get("last") and x.last.what!=x.what else x.name+"这一回怎么做"
	b.merge({"t":x.t,"p":x.p,"heading":heading,"face":x.name+"  ·  "+x.what,
		"text":text,"aside":aside,"pair":true,"paper":int(x.v)})
	b.tone=RED if negative else GREEN
	return b

static func make(x):
	var list=[]
	if x.get("last"):list.append(previous(x))
	if x.through and x.get("discussed"):list.append(discussion(x))
	if x.through and x.get("via") and x.via.get("from"):list.append(handed(x))
	list.sort_custom(func(a,b):return a.t<b.t)
	list.append(harvest(x))
	return list

static func almanac(room,whens):
	var list=[]
	for t in whens:
		for c in room.choices:
			if int(c.t)!=int(t):continue
			list.append({"t":c.t,"p":c.p,"chapter":room.name,"heading":c.title,"face":c.title,
				"text":c.body,"aside":"","tone":SUN,"event":true})
			break
	return list

# Model-written changes that received no use and unaltered replies are part
# of the same record. Never infer a changed decision from a code diff.
static func replies(room):
	var list=[]
	for rec in room.study:
		var m=rec.get("detail")
		var at=m.get("p") if m else null
		var b={"t":rec.at,"p":at,"chapter":room.name,"heading":"一份没有采用的回信",
			"text":"投递结果是「"+rec.result+"」。","aside":"旧办法留在了村里。","tone":BLUE,"receipt":rec,
			"face":"第 %d 次会面"%rec.n}
		if m and rec.get("fresh")==false:
			b.heading="原来这办法已经有了"
			b.text="收到的提议和村里的第 %d 稿相同。"%m.id
			b.aside="先前的使用次数和收成都属于原稿。"
			b.paper=int(m.id)
		elif m:
			b.paper=int(m.id)
			b.face="第 %d 稿   ·   %d 人商量"%[m.id,rec.size]
			b.heading="他们改了学习的方法" if m.learn else "他们改了做决定的办法"
			b.text="%d 人带着亲身见闻碰面。AI 在第 %d 稿上改写了%s，形成第 %d 稿。"%[rec.size,m.parent,"判断和学习两段程序" if m.learn and m.judge else "归纳经验的程序" if m.learn else "判断的程序",m.id]
			if room.get("post"):b.text+="他们等了 %d 个小时。"%(rec.at-rec.sent)
			if m.result and m.result.n:
				var r=m.result
				b.aside="此后用这份手稿干了 %d 次活。相同材料，按个人经验试算能保住 %.1f%%，实况是 %.1f%%。"%[r.n,float(r.alone)/r.n,float(r.kept)/r.n]
				b.tone=GREEN if r.kept>r.alone else RED if r.kept<r.alone else BLUE
			elif not m.starts:
				b.aside="直到这次观察结束，还没有人试用。新稿也可能就此失传。"
			else:b.aside="记录中有 %d 次试用。还没看到采用它的劳作结果。"%m.starts
		list.append(b)
	return list
