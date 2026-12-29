extends RefCounted
# The automatic visit runs the very same receipt query and fork viewer as
# manual play. A title or a film must never substitute for a missing result.
const S=preload("res://path_signs.gd")
const RATE=15
var stops=[]
var running=false
var index=0
var elapsed=0.0
var in_tour=false
var playing_label
var clock_text
var outcome
var strolling=false
var walked=-1
var brief={}

func offer(g):
	if not g.dawn.guide.get("notebook"):return false
	var list=g.dawn.guide.notebook.cases
	return list.size()>=25 and list[24].t==314 and list[24].name=="阿舟"

func add(stage,scene,point,seconds,title,what,line,extra):
	stops.append({"stage":stage,"scene":scene,"point":point,"frames":int(seconds*RATE),"title":title,"focus":what,"subtitle":line,"note":extra})

func build(g):
	var p=g.choice_lens
	var u=p.answer
	var e=p.sample
	if not offer(g) or not u or not u.get("lessons") or p.length()!=72:return false
	if e.name!="阿舟" or int(e.t)!=314 or int(e.id)!=25 or e.previous.size()!=4:return false
	if e.before!="采石" or e.after!="采木" or u.lessons.minimal.size()!=1 or u.lessons.minimal[0]!=5:return false
	for i in 16:
		if not u.lessons.variations[i] or u.lessons.variations[i].action!=("采木" if (i&5)==5 else "采石"):return false
	for i in [0,2]:
		var r=e.previous[i]
		if r.check!="stone" or r.goal!=1 or r.hours!=6 or r.after!=0:return false
	if not u.ripple or u.ripple.name!="阿竹" or u.ripple.t!=5 or u.ripple.left[1]!="收割" or u.ripple.right[1]!="取种":return false
	if u.goals.filter(func(x):return x and not x.ok and x.t==6 and x.after==0).size()!=2:return false
	if not u.meals[1] or u.meals[1][0].hour!=18 or u.meals[1][0].what!="仓粮" or not u.meals[0] or u.meals[0][0].hour!=30:return false
	var t=u.who.tracks
	for pair in [[24,54,94],[48,75,70],[72,87,88]]:
		if t[0][pair[0]][2]!=pair[1] or t[1][pair[0]][2]!=pair[2]:return false
	var cases=g.notes_book.samples(g)
	var more=cases.filter(func(c):return c.delta and c.delta[0]>0).size()
	var less=cases.filter(func(c):return c.delta and c.delta[0]<0).size()
	var total=g.dawn.guide.notebook.census.sampled
	stops=[]
	var first="一  ·  过去的经历"
	add(first,"map",0,5,"阿舟还会去采石吗？","第 14 天，阿舟站在仓边。最近两次想攒一份石料，六小时过去，他手里都没能留下石料。","两次落空以后，下一步还会一样吗？","这里存着村民自己提出的打算，还有期限一到，真正发生的事。")
	add(first,"cards",0,4,"让他再想一次","同一个人，周围的人和东西也没变。先让他暂时看不到最近四次打算的结果。","四张都遮住，他选了采石。","个性、其他记忆和手里的办法全部保留。")
	add(first,"cards",1,4,"放回第一条","第 11 天，他打算攒一份石料。期限到了，还是零份。","只让他看第一次落空的记录，他仍去采石。","左边列着四次尝试。只有亮起的记录会交给他。")
	add(first,"cards",4,4,"只看最近一次","第 12 天又有一次没攒到石料。现在遮住最早的记录，只给他看这次。","换成近的一次，他也选了采石。","两次都试过了，单独看哪一次都没能改变这一步。")
	add(first,"cards",5,5,"两次放在一起","让同一份居民程序同时读到两次没攒到石料的经历。","这次，他改去采木了。","这里只改他能看到的信息。下一步由他自己选。")
	add(first,"cards",15,5,"还有别的解释吗？","四张记录共有 16 种放法，每一种都重新问过。第 1、3 条同时出现的 4 种，他都选采木。","两条缺一不可。其余十二种组合，他都选采石。","这是阿舟在这一刻的判断。其他人、其他日子可能不同。")
	var second="二  ·  两条路"
	add(second,"road",1,4,"在仓边分开","左边只遮住这一次思考的四条结果。右边保留记录。往后两边都照常学习、生活。","从同一刻分开，左边采石，右边采木。","两边都是本机推演。期间不追加神迹或外来的 AI 回信。")
	add(second,"road",5,4,"阿竹也变了","才过五小时，别人的处境也出现了差别。阿竹在左边忙着收割，右边却在取种。","第 5 小时，阿竹在左边收割，在右边取种。","这是两次推演中最先出现差异的旁人之一。没有给阿竹下指令。")
	add(second,"road",6,4,"改主意就能成功吗？","起初他想在六小时内攒到一份材料。看看两边期限到时的石料和木料。","约定的时间到了。两边都没攒到想要的材料。","想法确实变了，但能不能做到，还得看之后的生活。")
	add(second,"road",18,4,"这一顿饭","右边的阿舟从粮仓取到了粮。另一路上，他还在赶路。","第 18 小时，右边的阿舟先吃上了饭。","地图下方记的是实际取粮。仅仅往粮仓走，不算吃过。")
	add(second,"road",24,5,"假如只看一天","右边饱食 94，左边 54。两边已经有 %d 位其他居民至少一个小时过得不同。"%u.track[24].total,"一天后，他的饱食多了 40 点。","把镜头再往后放。一次结算能说明的事很有限。")
	add(second,"road",48,4,"又过了一天","左边的阿舟在第 30 小时也吃到了东西。到第二天，两边高低换了过来。","两天后，右边的阿舟反而少了 5 点饱食。","三天里两边一直自己做决定，只在开头动过一次能看到的记录。")
	add(second,"road",72,4,"到第三天","左边饱食 87，右边 88。第一天差的 40 点，到这里只剩 1 点。","三天后，两边又接近了。","饱食并不包含他身上还带着的粮。也可以看看仓里和身上各有多少。")
	var third="三  ·  放回整个村庄"
	add(third,"all",24,6,"其他人也会这样吗？","这座村子抽查了 %d 次决定。最近几次成败让人换做法或换去处的有 %d 次。"%[total,cases.size()],"一天后，饱食多了 %d 次，少了 %d 次，持平 %d 次。"%[more,less,cases.size()-more-less],"画面选中的是阿舟。这是增加最多的一例。每根柱都能点开，连没有获益的也可以看。")
	return true

func active(g):
	return in_tour and g.card.visible and g.page=="学法" and g.lessons.view=="playback" and g.past

func begin(g):
	if not g.past or not build(g):
		g.lessons.switch(g,"choice")
		g.line("没能核对这段经历。仍可查看本次推演。",S.RED,16)
		return
	var pair=g.choice_lens
	pair.playing=false
	pair.memories.item=pair.sample
	pair.memories.choices=pair.answer.lessons
	g.notes_book.metric=0
	g.notes_book.pick=24
	brief={"focus":g.focus_pt,"zoom":g.zoom,"point":g.point,"world":g.world}
	in_tour=true
	running=true
	g.dawn.focus(g,pair.sample.p,3.8,14)
	g.replay_ui.hide()
	g.notice.hide()
	jump(g,0)

func leave(g):
	if not in_tour:return
	in_tour=false
	running=false
	if g.past:
		g.replay_ui.show()
		if brief and g.world==brief.world:
			g.focus_pt=brief.focus
			g.point=brief.point
			g.zoom=brief.zoom
			g.refresh_coord()
			g.render()
	brief={}

func jump(g,n):
	if n<0 or n>=stops.size():return
	index=n
	elapsed=0
	strolling=false
	walked=-1
	var scene=stops[index]
	var pair=g.choice_lens
	if scene.scene=="cards":pair.memories.mask=scene.point
	elif scene.scene=="road":pair.hour=scene.point
	g.lessons.switch(g,"playback")

func go(g,v):
	running=false
	jump(g,index+v)

func pause(g):
	running=not running
	if index==stops.size()-1 and running:
		jump(g,0)
		return
	playing_label.text="暂停" if running else "继续"
	g.queue_redraw()

func self_test(g):
	leave(g)
	g.choice_lens.memories.begin(g)

func page(g):
	g.busy_label.text="两次落空以后"
	var d=stops[index]
	g.clear_body()
	g.scroll.scroll_vertical=0
	g.line("%s    ·    %02d / %02d"%[d.stage,index+1,stops.size()],S.MINT,17)
	g.line(d.title,S.GOLD,24)
	g.note(d.focus)
	g.line(d.note,S.IVORY,17)
	if d.scene=="road":
		var q=g.choice_lens
		q.chart(g)
		var t=q.hour
		q.trace.mouse_filter=Control.MOUSE_FILTER_IGNORE
		clock_text=g.line(g.book.stamp(q.answer.origin.t+t)+"    ·    第 %d 小时"%t,S.MINT,16)
		outcome=g.line(q.changed(t) if t>=24 else "",S.IVORY,16)
	elif d.scene=="cards":
		var r=g.choice_lens.memories
		var chosen=[]
		for i in r.item.previous.size():
			if r.mask_at(i):chosen.append(str(i+1))
		g.line("只看第 "+"、".join(chosen)+" 条" if chosen else "暂时全部遮住",S.BLUE,17)
		g.line("他选了"+r.title(r.choices.variations[r.mask]),S.GOLD,21)
	else:
		g.line("点「查全部」后可选任意一根柱。" if d.scene=="all" else "芦州水网    ·    村民的真实记录",S.BLUE,16)
	var row=g.row(g.body,5)
	var last=index+1==stops.size()
	var b=g.rivers
	var prev=b.small(row,"‹ 上一幕",func():go(g,-1),86)
	prev.disabled=index==0
	g.dawn.wide(prev)
	playing_label=b.small(row,"从头看" if last else "暂停" if running else "继续",func():
		if last:
			running=true
			jump(g,0)
		else:pause(g),86,2)
	g.dawn.wide(playing_label)
	if not last:g.dawn.wide(b.small(row,"下一幕 ›",func():go(g,1),86))
	if last:g.button(g.body,"查全部 %d 次分岔    ›"%g.notes_book.samples(g).size(),func():
		leave(g)
		g.notes_book.catalog(g),0,2)
	g.button(g.body,"自己放回几次经历    ›",func():self_test(g))
	b.small(g.body,"‹  演示目录",func():
		leave(g)
		g.dawn.home(g),0,0)
	g.line("使用封存的游戏记录与本机推演，随时可以暂停。",S.FADE,15)
	g.queue_redraw()

func roll(g,frame):
	if index+1>=stops.size():return
	var d=stops[index]
	var h=stops[index+1]
	if d.scene!="road" or h.scene!="road":return
	var count=int(h.point-d.point)
	if count<2:return
	var slots=mini(28,count*4)
	var tick=int(frame)-(int(d.frames)-slots)
	if tick<0:return
	strolling=true
	var t=int(d.point)+clampi(int(float(tick)*count/slots),0,count-1)
	if walked==t:return
	walked=t
	var q=g.choice_lens
	q.hour=t
	clock_text.text=g.book.stamp(q.answer.origin.t+t)+"    ·    第 %d 小时"%t
	outcome.text=q.changed(t)
	q.trace.queue_redraw()
	g.queue_redraw()

func clock(g,dt):
	if not in_tour:return
	if not active(g):
		leave(g)
		return
	if not running or g.theatre.recording:return
	elapsed+=dt*RATE
	roll(g,elapsed)
	if elapsed>=stops[index].frames:
		if index+1==stops.size():running=false
		else:jump(g,index+1)

func draw(g):
	if not active(g):return
	var d=stops[index]
	if d.scene=="cards":g.choice_lens.memories.face(g)
	elif d.scene=="road":g.choice_lens.draw_fork(g)
	elif d.scene=="all":g.notes_book.dots(g)
	elif d.scene=="map":
		S.mark(g,g.choice_lens.sample.p,"阿舟做决定的地方",S.GOLD,0,32)
	var h=g.get_viewport_rect().size
	var pos=Vector2(floorf((h.x-386-812)*.5),h.y-142)
	S.slab(g,Rect2(pos,Vector2(812,91)),S.GOLD,"112639fd",15)
	var talk="同一片河谷    ·    两边各自往前走    ·    第 %d 小时"%walked if strolling else d.subtitle
	S.caption(g,pos+Vector2(2,49),808,talk,23 if talk.length()<=32 else 20,S.IVORY)
	for i in stops.size():
		var dx=549.0/stops.size()
		var tone=S.GOLD if i==index else S.MINT if i<index else Color("485e72")
		g.draw_rect(Rect2((pos+Vector2(132+i*dx,68)).round(),Vector2(floorf(dx)-4,5)),tone)

func capture(g,folder):
	g.notes_book.first(g,true)
	var limit=Time.get_ticks_msec()+90000
	while not active(g) and not g.errors and Time.get_ticks_msec()<limit:
		await g.get_tree().process_frame
	if not active(g):
		print("TOUR DECISIONS NOT READY ",g.errors," ",g.choice_lens.reason)
		g.get_tree().quit(2)
		return
	var count=0
	for i in stops.size():
		jump(g,i)
		for j in 4:await g.get_tree().process_frame
		var d=stops[i]
		print("TOUR MOMENT ",i," steps ",int(g.state.t)," ",d.title," ",count)
		for k in int(d.frames):
			roll(g,k)
			var image=await g.captured_frame()
			var path=folder+"/%05d.jpg"%count
			if g.errors or not active(g) or not image or image.get_size()!=Vector2i(1920,1080) or FileAccess.file_exists(path) or image.save_jpg(path,.98)!=OK:
				print("TOUR DECISIONS INTERRUPTED ",i," ",count)
				g.get_tree().quit(2)
				return
			count+=1
	print("TOUR DONE ",count," ",stops.size())
	g.get_tree().quit()
