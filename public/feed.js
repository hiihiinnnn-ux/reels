// Editorial links only. No downloaded media, Instagram profiles or cached embed responses.
export const originals = [
 ['luna','تحت ضوء القمر','Midnight Tide'],
 ['sunset','آخر ضوء قبل الليل','Afterglow'],
 ['aurora','لما تتلوّن السما','Polar Lights']
].map(([id,title,track],scene)=>({id,title,track,scene,topic:'فن'}))
export const clips=[
 ['DeVEHA1O-Pi','أضواء الشمال من الفضاء','فضاء'],
 ['DVWQ6RgGUXy','بورشه في اليابان','سيارات'],
 ['DclWWqHo3DV','رحلة إلى بابل','العراق'],
 ['DW6MVDDDbh1','هاكاثون جامعات برشلونة','تقنية'],
 ['DHxYNUioP-G','من غرائب الطبيعة بالعراق','العراق'],
 ['Cp0OtrtI42O','لامبورغيني بثلاثة أبعاد','سيارات'],
 ['CmrNTnIL1sA','بورشه 911 بتصميم Blender','تقنية']
].map(([id,title,topic])=>({id,title,topic}))
export const all=[...originals,...clips]
export const validId=id=>typeof id==='string' && /^[\w-]{5,24}$/.test(id)
export function getItem(id) {
 return all.find(x=>x.id===id)||(validId(id)?{id,title:'ريل من إنستغرام',topic:'روابطي'}:null)
}
export function parseURL(raw){
 try{
  const u=new URL(raw.trim())
  if(u.protocol!=='https:'||!['instagram.com','www.instagram.com','m.instagram.com'].includes(u.hostname)||u.port||u.username||u.password)return null
  return u.pathname.match(/^\/(?:[\w.]+\/)?reels?\/([\w-]{5,24})\/?$/)?.[1]||null
 }catch{return null}
}
export function ranked({hidden,liked,saved,topics,imports},instagram=false){
 const weights=new Map()
 for(const id of [...liked,...saved]){
  const item=getItem(id)
  if(item)weights.set(item.topic,1+(weights.get(item.topic)||0))
 }
 const scores=x=>(topics.includes(x.topic)?5:0)+(weights.get(x.topic)||0)
 const sorted=[...new Set([...imports,...clips.map(x=>x.id)])].map(getItem).filter(Boolean)
 sorted.sort((a,b)=>scores(b)-scores(a))
 const result=instagram?sorted:[originals[0],...sorted.slice(0,2),originals[1],...sorted.slice(2,5),originals[2],...sorted.slice(5)]
 return result.filter(x=>!hidden.includes(x.id))
}
