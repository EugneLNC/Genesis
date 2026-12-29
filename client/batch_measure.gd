extends RefCounted

# Only attached by the short performance test. Keep work on the critical
# path to a timestamp and a row. Quantiles are computed after the last frame.
const BANDS=["overview","town","detail"]
const PHASES=["steady","message","state"]
var pre:int=0
var post:int=0
var previous:float=0.
var samples=[]
var missed:int=0

func start(z:float):
	previous=z
	RenderingServer.frame_pre_draw.connect(before)
	RenderingServer.frame_post_draw.connect(after)

func before():pre=Time.get_ticks_usec()
func after():post=Time.get_ticks_usec()

func record(begin:int,end:int,hour:int,z:float,phase:int,moving:bool,person:bool,decode:int,view:int):
	var valid:bool=begin<=pre and pre<=post and post<=end
	if not valid:missed+=1
	samples.append([(end-begin)*.001,hour,z,phase,moving,person,z!=previous,view*.001,decode*.001,
		(pre-begin)*.001 if valid else -1.,(post-pre)*.001 if valid else -1.,(end-post)*.001 if valid else -1.])
	previous=z

static func put(table:Dictionary,k:String,row:Array):
	if not table.has(k):table[k]=[]
	table[k].append(row)

static func p95(data:Array):
	if not data:return null
	data.sort()
	return data[int(.95*data.size())]

static func describe(table:Dictionary):
	for k in table:
		var times=[]
		var view=[]
		var before_draw=[]
		var drawing=[]
		var waiting=[]
		var slow:int=0
		for row in table[k]:
			times.append(row[0])
			if row[0]>33:slow+=1
			view.append(row[7])
			if row[9]<0:continue
			before_draw.append(row[9])
			drawing.append(row[10])
			waiting.append(row[11])
		times.sort()
		var n:int=times.size()
		table[k]=[n,times[n>>1],times[int(n*.95)],times[-1],slow,p95(view),p95(before_draw),p95(drawing),p95(waiting)]
	return table

func finish():
	RenderingServer.frame_pre_draw.disconnect(before)
	RenderingServer.frame_post_draw.disconnect(after)
	var bands={}
	var zooms={}
	var phases={}
	var modes={}
	var cross={}
	for r in samples:
		var band:String=BANDS[2 if r[2]>=2.18 else 1 if r[2]>=.77 else 0]
		var phase:String=PHASES[r[3]]
		put(bands,band,r)
		put(zooms,"%.2f"%r[2],r)
		put(phases,phase,r)
		put(cross,band+"/"+phase,r)
		put(modes,"moving" if r[4] else "rest",r)
		put(modes,"person" if r[5] else "other",r)
		put(modes,"zoom_change" if r[6] else "same_zoom",r)
	samples.sort_custom(func(a,b):return a[0]>b[0])
	var data={"columns":["n","p50","p95","max","over33","view95","beforeDraw95","drawInterval95","afterDraw95"],
		"bands":describe(bands),"zoom":describe(zooms),"phase":describe(phases),
		"mode":describe(modes),"bandPhase":describe(cross),"missedSignals":missed,
		"spikeColumns":["ms","hour","zoom","phase0steady1message2state","moving","person","zoomChange",
			"view","asyncDecode","beforeDraw","drawInterval","afterDraw"],"spikes":samples.slice(0,12)}
	samples=[]
	return data
