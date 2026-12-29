// The original settlers keep their nicknames. Children can share a family
// name without inheriting a database suffix. Neither lineage nor the choices
// made by a resident use this display string as an identifier.
const family='林徐沈唐苏杜陆叶江周贺宋程季顾方闻许陈尹柳夏陶姜白罗楚岳秦易云黎'
const middle='知闻青初向见清如明庭以时小长若安望星景晚怀思予云归晓承雪言从怀山子文念其南沐嘉立昭乐远之秋和永迎新春谷千宁孟冬维灵朝正采含微照锦轻书子宜亦行清'
const ending='棠野秋月川山禾风竹言舟安澜萤桥淮岚盈石岳晖晓谷尘晨松然平雨晴夏云阳宁泽白原枫真林柏海光芒青亭游桐寻雪景溪燕苏沅霜星歌柳锦鹿苗茗茵瑶宁生荷莺泉森朵华露'
const stems=[...new Set(middle)]
const leaves=[...new Set(ending)]
const slots=stems.length*leaves.length
export function familyName(w,id,parents){
 const parent=parents.length?parents[Math.abs(id+w.seed)%parents.length]:null
 const clan=parent&&family.includes(parent.name[0])?parent.name[0]:family[Math.abs((parent?.id||id)+w.seed)%family.length]
 // Both families and syllables are picked independently of the simulation RNG.
 const used=new Set(w.people.filter(x=>x.kind==='human'&&x.name.startsWith(clan)).map(x=>x.name))
 const origin=(id*257+Math.abs(w.seed)*23)%slots
 for(let i=0;i<slots;i++){
  const n=(origin+i)%slots
  const a=stems[n%stems.length],b=leaves[Math.floor(n/stems.length)]
  if(a===b||a===clan||b===clan)continue
  const text=clan+a+b
  if(!used.has(text))return text
 }
 // The people panel still distinguishes homonyms by identifier and lifetime.
 return clan+stems[id%stems.length]+leaves[id%leaves.length]
}
