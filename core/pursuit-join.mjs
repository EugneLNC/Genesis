// Two pre-existing guest programs may be assembled into a single editable
// manuscript. This linker supplies plumbing only. It never knows an action,
// metric, condition, place, duration, preferred solution or a resident ID.
// The combined source goes through the usual parse / isolated VM boundary,
// exactly like a full manuscript. Neither argument runs in the host.
const expression=s=>'('+s.trim().replace(/;$/,'')+'\n)'
const start='/*@life*/',end='/*@end-life*/'
export function joinAuthors(first,second){
 if(!first?.learn||!second?.learn||!first.code||!second.code)return second
 for(const x of [first.code,second.code])if(x.includes(start)||x.includes(end))throw Error('手稿段落重复')
 const code=`x=>{
const f=${expression(first.code)};
const d=${start}${expression(second.code)}${end};
const m=x.memory||{},b=f({...x,memory:m.b||{}});
if(x.work)return b;
const {memory:p,...habit}=b;
const z=d({...x,habit,memory:m.d||{}})||{};
return {...habit,...z,memory:{b:p??m.b??{},d:z.memory??m.d??{}}};
}`
 const learn=`u=>{
const f=${expression(first.learn)};
const d=${expression(second.learn)};
const a=f(u),s=a?.code??u.code,l=${JSON.stringify(start)},r=${JSON.stringify(end)};
const i=s.indexOf(l)+l.length,j=s.indexOf(r);
if(i<l.length||j<i)return a;
const b=d({...u,code:s.slice(i+1,j-2)});
if(!b)return a;
return {...b,code:s.slice(0,i)+'('+b.code.trim().replace(/;$/,'')+'\\n)'+s.slice(j)}
}`
 return {title:second.title,idea:second.idea,code,learn}
}
