import {openEntry,reelsURL as instagram} from './entry.js'
import {icon} from './icons.js'
import {getItem,parseURL,parseLinks,ranked,all,configure,validId} from './feed.js'

const $=q=>document.querySelector(q)
const media=$('#media'),stage=$('#stage'),sheet=$('#sheet'),panel=$('#panel')
const action=name=>$('[data-action="'+name+'"]')
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const url=id=>'https://www.instagram.com/reel/'+id+'/'
const flags=['saved','liked','hidden','imports','recent','topics']
let state,key,user=false,feed=[],pos=0,item,canConnect=false
let loadTimer,toastTimer,changing=false,touch
function restore(){
 state=Object.fromEntries(flags.map(k=>[k,[]]))
 try{
   const data=JSON.parse(localStorage.getItem(key)||'{}')
   for(const k of flags)if(Array.isArray(data[k]))state[k]=data[k].filter(x=>k==='topics'?all.some(c=>c.topic===x):getItem(x)).slice(0,150)

 }catch{}
}
function persist(){
 try{localStorage.setItem(key,JSON.stringify(state))}catch{toast('التخزين غير متاح بهالمتصفح')}
}
function remember(k,id){
 state[k]=[id,...state[k].filter(x=>x!==id)].slice(0,150)
 persist()
}
function toast(msg){
 const t=$('#toast');t.textContent=msg;t.className='show'
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',2350)
}
function icons(){
 document.querySelectorAll('[data-icon]').forEach(b=>{b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon));delete b.dataset.icon})
}
function labels(){
 if(!item)return
 action('save').setAttribute('aria-pressed',state.saved.includes(item.id))
}
function showEmbed(){
 media.innerHTML='<div class="frame"><div class="fallback">'+icon('ig')+'<p>جاري فتح الريل…</p></div></div>'
 const f=document.createElement('iframe')
 f.title=item.title;f.referrerPolicy='strict-origin';f.allow='fullscreen; picture-in-picture; encrypted-media'
 f.src=url(item.id)+'embed/'
 const box=$('.frame')
 function fallback(){
  if(!box.isConnected||!f.isConnected)return
  f.remove()
  box.innerHTML='<div class="fallback">'+icon('ig')+'<p>ما كدرنا نعرض الريل هنا. جرّب مرة ثانية أو افتحه بإنستغرام.</p><button class="cta" data-action="retry">إعادة المحاولة</button></div>'
 }
 f.addEventListener('error',fallback)
 f.addEventListener('load',()=>{if(f.isConnected){clearTimeout(loadTimer);box.querySelector('.fallback')?.remove()}})
 loadTimer=setTimeout(fallback,10500)
 box.append(f)
}
function setPlayer(active){
 $('#landing').hidden=active
 stage.hidden=!active
 action(active?'landing':'home').removeAttribute('aria-current')
 action(active?'home':'landing').setAttribute('aria-current','page')
}
function landing(){
 clearTimeout(loadTimer)
 media.replaceChildren()
 item=null
 setPlayer(false)
 history.replaceState(null,'',location.pathname)
}
function show(){
 setPlayer(true)
 clearTimeout(loadTimer)
 item=feed[pos]
 const caption=$('#caption')
 const heading=document.createElement('h1')
 heading.textContent=item.title
 const status=document.createElement('small')
 status.textContent=item.topic+'  ·  '+(pos+1)+' من '+feed.length
 caption.replaceChildren(heading,status)
 showEmbed()
 remember('recent',item.id)
 history.replaceState(null,'',location.pathname+'#'+item.id)
 labels()
}
function rebuild(id){
 let next=ranked(state)
 if(id&&!next.some(x=>x.id===id)&&getItem(id))next.unshift(getItem(id))
 if(!next.length){
   const available=ranked({...state,hidden:[]})
   state.hidden=state.hidden.filter(id=>!available.some(x=>x.id===id));persist()
   next=available
   toast('خلصت المقاطع، رجّعنا قائمة البداية')
 }
 feed=next;pos=Math.max(0,feed.findIndex(x=>x.id===id));show()
}
async function move(delta){
 if(changing||sheet.open||!item)return
 changing=true
 const d=delta*stage.clientHeight
 const layers=[media,$('#caption')]
 const fly=(a,b,dur)=>Promise.all(layers.map(l=>l.animate([
  {transform:'translateY('+a+'px)',opacity:a?.5:1},
  {transform:'translateY('+b+'px)',opacity:b?.5:1}
 ],{duration:reduce?0:dur,easing:'cubic-bezier(.23,.72,.27,1)'}).finished))
 try{
  await fly(0,-d,140)
  pos=(pos+delta+feed.length)%feed.length
  show()
  await fly(d,0,245)
 }finally{changing=false}
}
function toggle(k,id=item.id){
 const active=state[k].includes(id)
 if(active){state[k]=state[k].filter(x=>x!==id);persist()}
 else remember(k,id)
 labels()
 return !active
}
function modal(title,html){
 $('#title').textContent=title;panel.innerHTML=html
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
function row(a,i,t,extra=''){return '<button class="row" data-action="'+a+'">'+icon(i)+t+extra+'</button>'}
function links(list){
 return list.map(x=>row('item:'+x.id,'ig',x.topic==='روابطي'?x.title+' · '+x.id.slice(-5):x.title,'<i>'+x.topic+'</i>')).join('')||'<p>ماكو مقاطع هنا بعد.</p>'
}
const tags=[]
function chips(list,chosen,type){
 return '<div class="chips">'+list.map(x=>'<button data-action="'+type+':'+x+'" class="'+(chosen.includes(x)?'on':'')+'">'+x+'</button>').join('')+'</div>'
}
function library(name='روابطي'){
 const map={'روابطي':'imports','المحفوظات':'saved','الإعجابات':'liked','السجل':'recent'}
 const entries=state[map[name]].map(getItem)
 const intro=name==='روابطي'?row('add','plus','أضف ريل من إنستا'):''
 modal('ريلزاتي',chips(Object.keys(map),[name],'lib')+intro+links(entries)+'<small>القائمة محفوظة على جهازك.</small>')
}
function search(){
 modal('بحث بالمختارات وروابطي','<input class="field" maxlength="300" type="search" placeholder="عنوان، موضوع، أو رابط ريل" aria-label="بحث"><div id="results"></div>')
 const field=$('input[type=search]')
 function update(){
  const q=field.value.trim(),code=parseURL(q)
  const found=[...new Set([...state.imports,...all.map(x=>x.id)])].map(getItem)
  $('#results').innerHTML=code?links([getItem(code)]):links(found.filter(x=>(x.title+' '+x.topic+' '+x.id).toLowerCase().includes(q.toLowerCase())))
 }
 field.oninput=update;update();field.focus()
}
function settings(){
 modal('الإعدادات',
   row('instagram','ig','إنستغرام')+
   row('topics','compass','اهتماماتي')+
   row('privacy','settings','الخصوصية')+
   (user?row('logout','back','تسجيل الخروج'):'')+
   '<small>'+(user?'دخلت عن طريق الصف':'تتصفّح كضيف')+'</small>')
}
function instagramAccount(){
 const connect=canConnect
   ? '<a class="cta" href="/api/instagram?start=1">'+icon('ig')+'ربط حساب احترافي</a><small>نستورد روابط ريلزاتك المنشورة مرّة وحدة بعد موافقتك.</small>'
   : ''
 modal('إنستغرام',
   '<a class="row" rel="noreferrer" href="'+instagram+'">'+icon('reels')+'افتح الريلز</a>'+
   '<small>تسجّل دخولك عند إنستغرام نفسه. الصف ما يستلم كلمة السر أو اقتراحات حسابك.</small>'+
   row('add','plus','أضف روابط إلى ريلزاتي')+connect)
}
function importReels(ids){
 state.imports=[...new Set([...ids,...state.imports])].slice(0,150)
 state.hidden=state.hidden.filter(id=>!ids.includes(id))
 persist()
 select(ids[0])
 toast(ids.length===1?'انضاف إلى ريلزاتي':'انضافت المقاطع إلى ريلزاتي')
}
function add(){
 modal('أضف ريل','<p>انسخ رابط ريل عام من إنستا والصقه هنا. تگدر تضيف أكثر من رابط، كل واحد بسطر.</p><form><textarea required class="field" maxlength="24000" dir="ltr" placeholder="https://www.instagram.com/reel/…" aria-label="روابط إنستغرام"></textarea><small role="alert"></small><button class="cta">'+icon('plus')+'أضف إلى ريلزاتي</button></form>')
 const form=panel.querySelector('form')
 form.onsubmit=e=>{
  e.preventDefault()
  const ids=parseLinks(form.querySelector('textarea').value)
  if(!ids.length){form.querySelector('small').textContent='تأكد أن كل رابط يحتوي على ‎instagram.com/reel/‎ وبحد أقصى 100 رابط.';return}
  importReels(ids)
 }
}
function select(id){
 if(state.hidden.includes(id))toggle('hidden',id)
 sheet.close();rebuild(id)
}
function share(){
 const link=location.origin+'/#'+item.id
 modal('مشاركة الريل',row('copy','copy','نسخ رابط الصف')+
 (navigator.share?row('native','send','مشاركة عبر التطبيقات'):'')+
 row('original','ig','نسخ رابط إنستغرام')+
 '<input class="field" aria-label="رابط المشاركة" readonly dir="ltr" value="'+link+'">')
}
async function copy(text){
 const field=panel.querySelector('input');field.value=text;field.select()
 try{await navigator.clipboard.writeText(text)}
 catch{if(!document.execCommand('copy'))return}
 sheet.close();toast('تم نسخ الرابط')
}
const actions={
 close:()=>sheet.close(),search,add,library,settings,share,
 landing,home:()=>rebuild(),instagram:instagramAccount,
 next:()=>{sheet.close();move(1)},prev:()=>{sheet.close();move(-1)},retry:show,
 save:()=>toast(toggle('saved')?'انحفظ بريلزاتي':'انشال من المحفوظات'),
 like:()=>{const liked=toggle('liked');sheet.close();toast(liked?'عجبك الريل':'انشال إعجابك')},
 native:async()=>{try{await navigator.share({title:item.title,url:location.origin+'/#'+item.id});sheet.close()}catch{}},
 copy:()=>copy(location.origin+'/#'+item.id),original:()=>copy(url(item.id)),
 more:()=>modal('خيارات الريل',
   row('next','reels','الريل التالي')+
   row('prev','history','الريل السابق')+
   row('share','send','مشاركة')+
   row('like','heart',state.liked.includes(item.id)?'إلغاء إعجابي بالصف':'إعجاب بالصف')+
   row('hide','hide','ما يهمني')+
   row('refresh','repeat','إعادة التحميل')+
   '<a class="row" href="'+url(item.id)+'" rel="noreferrer">'+icon('open')+'فتح بإنستغرام</a>'),
 refresh:()=>{sheet.close();show()},
 hide:()=>{const next=feed[(pos+1)%feed.length];remember('hidden',item.id);sheet.close();rebuild(next===item?null:next.id)},
 topics:()=>modal('اهتماماتي','<p>اختَر شنو تحب تشوف أول شي.</p>'+chips(tags,state.topics,'topic')+'<button class="cta" data-action="apply">عرض المقاطع</button>'),
 apply:()=>{sheet.close();const list=ranked(state);rebuild(list.find(x=>state.topics.includes(x.topic))?.id)},
 hidden:()=>modal('المقاطع المخفية','<p>اضغط على المقطع حتى ترجّعه.</p>'+links(state.hidden.map(getItem))),
 privacy:()=>modal('الخصوصية',row('hidden','hide','المقاطع المخفية','<i>'+state.hidden.length+'</i>')+row('clear','history','مسح بياناتي من الجهاز')+'<small>ريلزاتك وإعجاباتك تبقى على جهازك. المقاطع تنعرض من إنستغرام مباشرة.</small>'),
 clear:()=>modal('مسح بيانات الجهاز','<p>راح تنحذف المحفوظات والإعجابات والروابط والسجل والتفضيلات المحلية.</p>'+row('erase','history','تأكيد المسح')+row('close','x','تراجع')),
 erase:()=>{localStorage.removeItem(key);restore();sheet.close();rebuild();toast('تم المسح')},
 logout:async()=>{const res=await fetch('/api/session',{method:'POST',headers:{'X-SafReels':'logout'}});if(res.ok)location.replace('/')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b||!state||changing)return
 if(b===action('landing')&&!item){$('#landing .cta').click();return}
 const [a,arg]=b.dataset.action.split(':')
 if(a==='item')select(arg)
 else if(a==='topic'){toggle('topics',arg);actions.topics()}
 else if(a==='lib')library(arg)
 else actions[a]?.()
})
sheet.addEventListener('click',e=>{if(e.target!==sheet)return
 const r=sheet.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()})
let sheetStart
sheet.addEventListener('touchstart',e=>{
 sheetStart=sheet.scrollTop===0&&e.target.closest('.heading,.grip')?e.touches[0].clientY:null
},{passive:true})
sheet.addEventListener('touchend',e=>{
 if(sheetStart!=null&&e.changedTouches[0].clientY-sheetStart>56)sheet.close()
 sheetStart=null
},{passive:true})
stage.addEventListener('touchstart',e=>{
 touch=e.touches.length===1&&!e.target.closest('input,button,a')?e.touches[0]:null
},{passive:true})
stage.addEventListener('touchmove',e=>{
 if(!touch||changing||reduce)return
 const distance=e.touches[0].clientY-touch.clientY
 if(Math.abs(distance)>8)media.style.transform='translateY('+Math.max(-100,Math.min(100,distance*.44))+'px)'
},{passive:true})
stage.addEventListener('touchend',e=>{
 media.style.transform=''
 if(!touch)return
 const y=touch.clientY-e.changedTouches[0].clientY,x=touch.clientX-e.changedTouches[0].clientX
 touch=null
 if(Math.abs(y)>44&&Math.abs(y)>Math.abs(x)){e.preventDefault();move(Math.sign(y))}
},{passive:false})
stage.addEventListener('touchcancel',()=>{touch=null;media.style.transform=''})
let wheel=0
window.addEventListener('wheel',e=>{
 if(!item||sheet.open||Math.abs(e.deltaY)<17||performance.now()-wheel<520)return
 wheel=performance.now();move(Math.sign(e.deltaY))
},{passive:true})
window.addEventListener('keydown',e=>{
 if(sheet.open||!item)return
 if(e.key==='ArrowDown'||e.key==='ArrowUp')move(e.key==='ArrowDown'?1:-1)
})
async function finishImport(){
 try{
  const res=await fetch('/api/instagram',{method:'POST',headers:{'X-SafReels':'import'},cache:'no-store'})
  if(res.ok){
   const {ids}=await res.json()
   if(Array.isArray(ids)&&ids.length&&ids.every(validId)){importReels(ids);return}
  }
 }catch{}
 toast('تعذّر استيراد الريلز، جرّب إضافة روابطها')
}
async function start(){
 icons()
 openEntry(window)
 const id=location.hash.slice(1)
 if(location.search)history.replaceState(null,'',location.pathname+location.hash)
 try{
  const controller=new AbortController()
  const deadline=setTimeout(()=>controller.abort(),6000)
  const r=await fetch('/api/session',{cache:'no-store',signal:controller.signal})
  clearTimeout(deadline)
  if(!r.ok)throw new Error()
  const s=await r.json()
  user=s.active;key=s.scope;canConnect=s.instagram===true;configure(s.catalog)
 }catch{toast('تعذّر التحقق من الجلسة، تتصفّح كضيف')}
 key='safreels:v1:'+(key||'guest')
 restore()
 tags.push(...new Set(all.map(x=>x.topic)))
 if(id==='ig-ready'){
  await finishImport()
  if(item)return
 }
 const messages={
  'ig-cancel':'تم إلغاء الربط',
  'ig-failed':'تعذّر الربط. جرّب بنفس المتصفح أو أضف روابطك.',
  'ig-empty':'ما لكينا ريلز عامة ضمن آخر منشوراتك',
  'ig-off':'الربط المباشر بعده ما تفعّل'
 }
 const reserved=Object.hasOwn(messages,id)||id==='ig-ready'
 if(!reserved&&(id==='clips'||getItem(id)))rebuild(getItem(id)?.id)
 else landing()
 if(Object.hasOwn(messages,id))toast(messages[id])
}
start()
