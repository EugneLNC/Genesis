extends RefCounted

# One 16-pixel parcel per existing structure. All houses share a readable
# terracotta roof, the double doors and pale thatch identify a granary.
const COLORS={
	"k":"4a3332","b":"764536","d":"a5613f","w":"cf9561","t":"f7d995","s":"fff0bd",
	"r":"a13c2c","a":"cf5530","o":"f17c39","l":"ffaf51","c":"687885","m":"9b9a86",
	"h":"c1bd9f","y":"edaa34","g":"c37a29","f":"fff09d","x":"182c364d","v":"85af56"
}
const LOTS=[
	[
	"................",
	"...........kkk..",
	"....kkkkkkkcmk..",
	"...kloooaoabck..",
	"..koloaoaoaakk..",
	"..kaooaoaaaarak.",
	".klolaoaoaaarak.",
	"kloaaoaaarraarrk",
	"krrarrarrarrrrbk",
	".kbwwwbwwwbwwbkx",
	".ktsstbtttbktdkx",
	".ktkktbkkkbttdkx",
	".ktwwtbkbkbtwdkx",
	".kttttbkdkbttdkx",
	".kbbbbkkkkbbbbkx",
	"..xxxxxddxxxxxxx"
	],[
	"................",
	".......kk.......",
	"......kllk......",
	".....koloak.....",
	"....kooloaak....",
	"...kllaloaaak...",
	"..klooaaloaaak..",
	".kooaaloaaaraak.",
	"karrarrarrarrrrk",
	".kbbbbbbbbbbbkxx",
	".kwststttttwdkxx",
	".kwkkttbbktwdkxx",
	".kwttttkdktwdkxx",
	"vkwwwwwkkkwwdkxx",
	"vkkbkkkmmmkkkkxx",
	".xxxxxxxxxxxxxx."
	],[
	"..........kkk...",
	"..........kmk...",
	"...kkkkkkkbck...",
	"..klalololookk..",
	"..kolaooloaark..",
	".klolaoaoaaaark.",
	".koaoaoaaaraark.",
	"karrarrarrarrrrk",
	".kbwwwbwwwwwwbkx",
	".ktskttkttkstbkx",
	".kbbbbbbbbbbbbkx",
	".kmbkbhttthkbhkx",
	".khbdbhkckhtthkx",
	".kmbkbhmmhhmhckx",
	".kkmmmkkkkkkkkkx",
	"..xxxxxxxxxxxxxx"
	],[
	".......k........",
	"......kfk.......",
	"...kkkfyfkkkk...",
	"..kffyfyyytyyk..",
	"..kfyyfytyyygk..",
	".kfytyyfygyygbk.",
	"kffyfyyfyyyyyggk",
	"kygyygyygygyggbk",
	"kgggggggggggggbk",
	".kbtttbbbbtttbkx",
	".kbywkbddbkggbkx",
	".kbbbbdbbdbbbbkx",
	".kmdkdbwwbdkdmkx",
	".khhkbddddbkhhkx",
	".kkkmmmmmmmmkkkx",
	"..xxxxxxxxxxxxxx"
	]
]

static func texture():
	var img=Image.create(16*LOTS.size(),16,false,Image.FORMAT_RGBA8)
	for i in LOTS.size():
		for y in 16:
			var line=LOTS[i][y]
			assert(line.length()==16)
			for x in 16:
				if line[x]!=".":img.set_pixel(i*16+x,y,Color(COLORS[line[x]]))
	return ImageTexture.create_from_image(img)

static func sprite(seed,p,granary):
	var i=3 if granary else abs(hash(int(seed)*17+int(p)))%3
	return Rect2(16*i,0,16,16)
