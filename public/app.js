import {icon} from './icons.js'
import {scene} from './scenes.js'
import {tone} from './audio.js'
import {getItem,parseURL,ranked,all,configure} from './feed.js'

const $=q=>document.querySelector(q)
const media=$('#media'),stage=$('#stage'),sheet=$('#sheet'),panel=$('#panel'),seek=$('#seek')
const action=name=>$('[data-action="'+name+'"]')
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const instagram='https://www.instagram.com/reels/'
const url=id=>'https://www.instagram.com/reel/'+id+'/'
const flags=['saved','liked','hidden','imports','recent','topics']
let state,key,user=false,feed=[],pos=0,item,art,paused=reduce,silent=true,ig=false
let time=0,frame,last=0,timer,loadTimer,tapTimer,toastTimer,changing=false,touch,auto=false,firstIG=false
function restore(){
 state=Object.fromEntries(flags.map(k=>[k,[]]))
 try{
   const data=JSON.parse(localStorage.getItem(key)||'{}')
   for(const k of flags)if(Array.isArray(data[k]))state[k]=data[k].filter(x=>k==='topics'?all.some(c=>c.topic===x):getItem(x)).slice(0,150)
   auto=!!data.auto;firstIG=data.firstIG??user
 }catch{}
}
function persist(){
 try{localStorage.setItem(key,JSON.stringify({...state,auto,firstIG}))}catch{toast('التخزين غير متاح بهالمتصفح')}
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
 for(const [a,k] of [['save','saved'],['like','liked']])action(a).setAttribute('aria-pressed',state[k].includes(item.id))
 action('sound').innerHTML=icon(silent?'mute':'sound')
 action('sound').setAttribute('aria-label',silent?'تشغيل الصوت':'كتم الصوت')
 $('#notice').innerHTML=paused&&art?icon('play'):''
 for(const b of document.querySelectorAll('.tabs button'))b.setAttribute('aria-pressed',ig===(b.dataset.action==='insta'))
 const tab=$('.tabs [aria-pressed=true]')
 $('.tabs i').style.transform='translateX('+(tab.offsetLeft+tab.offsetWidth/2-$('.tabs').offsetWidth+24)+'px)'
}
function tick(now){
 if(!art)return
 if(last && !paused)time+=Math.min(120,now-last)
 last=now
 if(time>=18000){
  time=0
  if(auto&&feed.length>1){move(1);return}
 }
 art.draw(time/1000)
 seek.value=time/18
 seek.style.setProperty('--p',time/180+'%')
 frame=requestAnimationFrame(t=>{if(t-last>=32)tick(t);else frame=requestAnimationFrame(tick)})
}
function play(){
 cancelAnimationFrame(frame);last=0
 const active=art&&!paused&&!document.hidden&&!sheet.open
 if(active)frame=requestAnimationFrame(tick)
 if(art)art.canvas.style.opacity=sheet.open?'.8':'1'
 tone(item?.scene,active&&!silent)
 labels()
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
function show(){
 clearTimeout(tapTimer);tapTimer=null;clearTimeout(loadTimer);cancelAnimationFrame(frame)
 media.replaceChildren()
 item=feed[pos]
 art=null;time=0;last=0;paused=reduce
 $('#burst').replaceChildren()
 const embedded=item.scene===undefined
 stage.classList.toggle('ig',embedded)
 if(embedded){
  $('#ambient').style.background='radial-gradient(ellipse at 58% 40%,#213464,#050815 72%)'
  $('#caption').innerHTML='<div class="ig-bar"><h1>'+item.title+'</h1><button data-action="prev" aria-label="الريل السابق">'+icon('up')+'</button><button data-action="next" aria-label="الريل التالي">'+icon('down')+'</button></div><a href="'+url(item.id)+'" rel="noreferrer">فتح بإنستغرام '+icon('open')+'</a>'
  showEmbed()
  if(!state.recent.some(id=>getItem(id)?.scene===undefined))toast('اسحب من الحافة أو استخدم الأسهم')
 }else{
  art=scene(item.scene)
  $('#ambient').style.background='radial-gradient(ellipse at 50% 43%,'+art.color+',#040812 72%)'
  art.draw(0);media.append(art.canvas)
  $('#caption').innerHTML='<div class="byline"><img src="/mark.svg" alt="">SafReels Studio</div><h1>'+item.title+'</h1><div class="track">'+icon('music')+'<span dir="ltr">'+item.track+'</span> · صوت أصلي</div>'
 }
 remember('recent',item.id)
 history.replaceState(null,'',location.pathname+'#'+item.id)
 play()
}
function rebuild(id){
 let next=ranked(state,ig)
 if(id&&!next.some(x=>x.id===id)&&getItem(id))next.unshift(getItem(id))
 if(!next.length){
   const available=ranked({...state,hidden:[]},ig)
   state.hidden=state.hidden.filter(id=>!available.some(x=>x.id===id));persist()
   next=available
   toast('خلصت المقاطع، رجّعنا قائمة البداية')
 }
 feed=next;pos=Math.max(0,feed.findIndex(x=>x.id===id));show()
}
async function move(delta){
 if(changing||sheet.open||!item)return
 changing=true;clearTimeout(tapTimer)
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
function like(double=false){
 if(!double||!state.liked.includes(item.id))toggle('liked')
 if(state.liked.includes(item.id)){
  $('#burst').innerHTML=icon('heart')
  clearTimeout(timer);timer=setTimeout(()=>$('#burst').replaceChildren(),800)
 }
}
function modal(title,html){
 $('#title').textContent=title;panel.innerHTML=html
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
 play()
}
function row(a,i,t,extra=''){return '<button class="row" data-action="'+a+'">'+icon(i)+t+extra+'</button>'}
function links(list){
 return list.map(x=>row('item:'+x.id,x.scene===undefined?'ig':'play',x.title,'<i>'+x.topic+'</i>')).join('')||'<p>ماكو مقاطع هنا بعد.</p>'
}
const tags=[]
function chips(list,chosen,type){
 return '<div class="chips">'+list.map(x=>'<button data-action="'+type+':'+x+'" class="'+(chosen.includes(x)?'on':'')+'">'+x+'</button>').join('')+'</div>'
}
function library(name='المحفوظات'){
 const map={'المحفوظات':'saved','إعجاب':'liked','روابطي':'imports','السجل':'recent'}
 modal('مكتبتي',chips(Object.keys(map),[name],'lib')+links(state[map[name]].map(getItem))+'<small>محفوظة بهذا الجهاز فقط.</small>')
}
function search(){
 modal('بحث','<input class="field" maxlength="300" type="search" placeholder="عنوان، موضوع، أو رابط ريل" aria-label="بحث"><div id="results"></div>')
 const field=$('input[type=search]')
 function update(){
  const q=field.value.trim(),code=parseURL(q)
  const found=[...new Set([...state.imports,...all.map(x=>x.id)])].map(getItem)
  $('#results').innerHTML=code?links([getItem(code)]):links(found.filter(x=>(x.title+' '+x.topic+' '+(x.track||'')+' '+x.id).toLowerCase().includes(q.toLowerCase())))
 }
 field.oninput=update;update();field.focus()
}
function discover(t='الكل'){
 modal('اكتشف',chips(['الكل',...tags],[t],'tag')+links(all.filter(x=>t==='الكل'||x.topic===t)))
}
function settings(){
 modal('الإعدادات','<p>'+(user?'دخلت عن طريق الصف':'تتصفّح كضيف')+' · التفضيلات تبقى على جهازك</p>'+
 row('topics','compass','خصّص اهتماماتك')+
 row('auto','play','انتقال تلقائي بعد المقاطع الأصلية','<i>'+(auto?'مفعّل':'متوقف')+'</i>')+
 row('firstIG','ig','ابدأ بتبويب إنستغرام','<i>'+(firstIG?'مفعّل':'متوقف')+'</i>')+
 row('instagram','open','حساب إنستغرام')+
 row('hidden','hide','المقاطع المخفية','<i>'+state.hidden.length+'</i>')+
 row('clear','history','مسح بياناتي المحلية')+
 (user?row('logout','back','تسجيل الخروج'):'')+
 '<small>SafReels · تصميم وتطوير علي رائد</small>')
}
function add(){
 modal('أضف ريل','<p>من إنستغرام اختَر مشاركة، بعدها نسخ الرابط. الريل ينضاف إلك وحدك على هذا الجهاز.</p><form><input required class="field" maxlength="500" dir="ltr" placeholder="https://www.instagram.com/reel/…" aria-label="رابط إنستغرام"><small role="alert"></small><button class="cta">'+icon('plus')+'فتح وإضافة لمكتبتي</button></form><small>فقط الريلز العامة اللي صاحبها يسمح بعرضها. عند عرضها يتصل جهازك بإنستغرام.</small>')
 const form=panel.querySelector('form')
 form.onsubmit=e=>{
  e.preventDefault()
  const id=parseURL(form.querySelector('input').value)
  if(!id){form.querySelector('small').textContent='تأكد أن الرابط مباشر ويحتوي على ‎instagram.com/reel/‎';return}
  remember('imports',id);select(id)
 }
}
function select(id){
 if(state.hidden.includes(id))toggle('hidden',id)
 ig=getItem(id).scene===undefined;sheet.close();rebuild(id)
}
function share(){
 const link=location.origin+'/#'+item.id
 modal('مشاركة الريل',row('copy','copy','نسخ رابط الصف')+
 (navigator.share?row('native','send','مشاركة عبر التطبيقات'):'')+
 (item.scene===undefined?row('original','ig','نسخ رابط إنستغرام'):'')+
 '<input class="field" aria-label="رابط المشاركة" readonly dir="ltr" value="'+link+'">')
}
async function copy(text){
 const field=panel.querySelector('input');field.value=text;field.select()
 try{await navigator.clipboard.writeText(text)}
 catch{if(!document.execCommand('copy'))return}
 sheet.close();toast('تم نسخ الرابط')
}
const actions={
 close:()=>sheet.close(),discover,search,add,library,settings,share,
 home:()=>{ig=false;rebuild()},insta:()=>{ig=true;rebuild()},
 next:()=>move(1),prev:()=>move(-1),like:()=>like(),retry:show,
 save:()=>toast(toggle('saved')?'انحفظ بمكتبتك':'انشال من المحفوظات'),
 sound:()=>{silent=!silent;if(!silent)paused=false;play()},
 native:async()=>{try{await navigator.share({title:item.title,url:location.origin+'/#'+item.id});sheet.close()}catch{}},
 copy:()=>copy(location.origin+'/#'+item.id),original:()=>copy(url(item.id)),
 more:()=>modal('خيارات الريل',row('hide','hide','ما يهمني')+row('topics','compass','تخصيص المحتوى')+(art?'':row('refresh','repeat','تحديث المشغّل')+row('instagram','ig','حساب إنستغرام'))),
 refresh:()=>{sheet.close();show()},
 hide:()=>{const next=feed[(pos+1)%feed.length];remember('hidden',item.id);sheet.close();rebuild(next===item?null:next.id)},
 topics:()=>modal('اهتماماتك','<p>اختَر المواضيع اللي تريدها تظهر أولاً بقائمة «إلك». نرتّبها حسب اختيارك وإعجاباتك ومحفوظاتك داخل الصف.</p>'+chips(tags,state.topics,'topic')+'<button class="cta" data-action="apply">عرض المقاطع</button>'),
 apply:()=>{sheet.close();ig=false;const list=ranked(state,false);rebuild(list.find(x=>state.topics.includes(x.topic))?.id)},
 hidden:()=>modal('المقاطع المخفية','<p>اضغط على المقطع حتى ترجّعه.</p>'+links(state.hidden.map(getItem))),
 firstIG:()=>{firstIG=!firstIG;persist();settings()},
 auto:()=>{auto=!auto;persist();settings()},
 instagram:()=>modal('حساب إنستغرام','<p>حتى تشوف اقتراحات حسابك، افتح إنستغرام وسجّل دخولك هناك. الصف ما يستلم كلمة مرورك أو اقتراحات حسابك. داخل الصف نعرض ريلز عامة مختارة.</p><a class="cta" rel="noreferrer" href="'+instagram+'">'+icon('open')+'فتح ريلز إنستغرام</a>'+row('add','plus','إضافة رابط من حسابك')),
 clear:()=>modal('مسح بيانات الجهاز','<p>راح تنحذف المحفوظات والإعجابات والروابط والسجل والتفضيلات المحلية.</p>'+row('erase','history','تأكيد المسح')+row('close','x','تراجع')),
 erase:()=>{localStorage.removeItem(key);restore();sheet.close();ig=false;rebuild();toast('تم المسح')},
 logout:async()=>{const res=await fetch('/api/session',{method:'POST',headers:{'X-SafReels':'logout'}});if(res.ok)location.replace('/')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b||!item||changing)return
 const [a,arg]=b.dataset.action.split(':')
 if(a==='item')select(arg)
 else if(a==='topic'){toggle('topics',arg);actions.topics()}
 else if(a==='lib')library(arg)
 else if(a==='tag')discover(arg)
 else actions[a]?.()
})
sheet.addEventListener('click',e=>{if(e.target!==sheet)return
 const r=sheet.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()})
sheet.addEventListener('close',play)
let sheetStart
sheet.addEventListener('touchstart',e=>{
 sheetStart=sheet.scrollTop===0&&e.target.closest('.heading,.grip')?e.touches[0].clientY:null
},{passive:true})
sheet.addEventListener('touchend',e=>{
 if(sheetStart!=null&&e.changedTouches[0].clientY-sheetStart>56)sheet.close()
 sheetStart=null
},{passive:true})
document.addEventListener('visibilitychange',()=>{if(item)play()})
seek.oninput=()=>{time=Number(seek.value)*18;seek.style.setProperty('--p',seek.value/10+'%');art?.draw(time/1000)}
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
media.addEventListener('click',()=>{
 if(!art||changing)return
 if(tapTimer){clearTimeout(tapTimer);tapTimer=null;like(true)}
 else tapTimer=setTimeout(()=>{tapTimer=null;paused=!paused;play()},235)
})
let wheel=0
window.addEventListener('wheel',e=>{
 if(sheet.open||Math.abs(e.deltaY)<17||performance.now()-wheel<520)return
 wheel=performance.now();move(Math.sign(e.deltaY))
},{passive:true})
window.addEventListener('keydown',e=>{
 if(sheet.open||!item||e.target===seek)return
 if(e.key==='ArrowDown'||e.key==='ArrowUp')move(e.key==='ArrowDown'?1:-1)
 if(e.code==='Space'&&art&&!e.target.closest('button')){e.preventDefault();paused=!paused;play()}
})
async function start(){
 icons()
 const id=location.hash.slice(1)
 if(location.search)history.replaceState(null,'',location.pathname+location.hash)
 try{
  const controller=new AbortController()
  const deadline=setTimeout(()=>controller.abort(),6000)
  const r=await fetch('/api/session',{cache:'no-store',signal:controller.signal})
  clearTimeout(deadline)
  if(!r.ok)throw new Error()
  const s=await r.json()
  user=s.active;key=s.scope;configure(s.catalog)
 }catch{toast('تعذّر التحقق من الجلسة، تتصفّح كضيف')}
 key='safreels:v1:'+(key||'guest')
 restore()
 tags.push(...new Set(all.map(x=>x.topic)))
 const linked=id==='ig'?null:getItem(id)
 ig=linked?linked.scene===undefined:id==='ig'||firstIG
 rebuild(linked?.id)
 document.fonts.ready.then(labels)
 window.addEventListener('resize',labels)
}
start()
