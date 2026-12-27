import {icon} from './icons.js'
import {parseURL,validId} from './feed.js'

const $=q=>document.querySelector(q)
const view=$('#view'),dialog=$('dialog'),panel=$('#panel')
const esc=x=>String(x??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))
const attr=(key,value)=>value?' '+key+'="'+esc(value)+'"':''
const btn=(act,shape,label='',cls='',aria='')=>'<button data-do="'+act+'" class="'+cls+'"'+attr('aria-label',aria)+'>'+(shape?icon(shape):'')+label+'</button>'
const row=(a,i,l,c='')=>btn(a,i,l,'row '+c)
const here=location.hash.slice(1)
const uuid=s=>/^[a-f0-9-]{36}$/i.test(s)
const messages={400:'تأكد من الرابط أو الملف والبيانات',401:'افتح الخدمة من الصف حتى تدخل بحسابك',403:'ما عندك صلاحية لهالإجراء',404:'المحتوى غير متاح',409:'المنشور موجود من قبل',429:'وصلت للحد، جرّب بوقت ثاني',503:'مساحة الرفع غير متاحة حالياً'}
let me,admin,batch,preview,route,previous,posts=[],selected,epoch=0,more=false,offset=0,loading=false
let observer,active,muted=true,toastTimer,tempUrl,uploading=false
const art='<div class="art" aria-hidden="true"><i><img src="/reels-180.png" alt=""></i></div>'
for(const el of document.querySelectorAll('[data-icon]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
document.addEventListener('error',e=>{if(e.target.matches?.('.avatar img'))e.target.remove()},true)
function notify(text){
 const t=dialog.open?$('#panel [role=alert]'):null
 if(t){t.textContent=text;return}
 $('#toast').textContent=text
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',3100)
}
async function api(action,data={}){
 if(preview)return preview({action,...data})
 const r=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json','X-SafReels':'community'},body:JSON.stringify({action,...data}),cache:'no-store'})
 if(r.status===401){me=null;dialog.close();guest()}
 if(!r.ok)throw Error(messages[r.status]||'تعذّر إكمال الطلب، جرّب مرة ثانية')
 return r.json()
}
function release(){
 if(tempUrl){URL.revokeObjectURL(tempUrl);tempUrl=null}
}
function modal(title,html){
 release()
 active?.querySelector('video')?.pause()
 $('#title').textContent=title
 panel.innerHTML=html+'<div role="alert"></div>'
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
dialog.addEventListener('cancel',e=>{if(uploading)e.preventDefault()})
dialog.addEventListener('close',()=>{
 if(dialog.open)return
 release();panel.replaceChildren()
 if(active?.isConnected&&!active.dataset.paused)play(active)
})
dialog.onclick=e=>{
 if(e.target!==dialog||uploading)return
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
}
function avatar(p){
 return '<span class="avatar">'+esc(Array.from(p.name)[0])+(p.avatar?'<img referrerpolicy="no-referrer" src="'+esc(p.avatar)+'" alt="">':'')+'</span>'
}
function person(p,who=p.author||p.person||p.id){
 return '<button class="author" data-do="person:'+who+'">'+avatar(p)+'<span><b>'+esc(p.name)+'</b>'+(p.handle?'<small>@'+esc(p.handle)+'</small>':'')+'</span></button>'
}
function clear(){
 observer?.disconnect()
 view.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load()})
 active=null;view.replaceChildren();view.scrollTop=0
}
function guest(){
 clear();epoch++
 $('nav').hidden=true
 view.innerHTML='<div class="empty">'+art+'<h1>ريلز الصف</h1><p>شارك لحظاتك ويا طلاب الصف، وتابع شنو ينشرون أصدقاؤك ودفعتك.</p>'+btn('demo','play','جرّب المنصّة','primary')+'<small>للنشر بحسابك افتح ريلز من خدمات الصف</small></div>'
}
function settings(){
 modal('القائمة',(me?row('mine','user','حسابي')+row('blocked','hide','الحسابات المحظورة')+(admin?row('reports','flag','بلاغات الطلاب'):''):'')+
 '<a class="row" href="/library.html">'+icon('history')+'مكتبتي السابقة</a>'+
 (preview?row('exit','x','إنهاء المعاينة'):me?row('logout','back','تسجيل الخروج'):'')+
 '<small>منشوراتك وتفاعلاتك العلنية تظهر لمستخدمي الصف. المحفوظات خاصة بيك.</small>')
}
const pageTitle={explore:'إكسبلور',saved:'المحفوظات',reports:'البلاغات',post:'المنشور'}
function profile(p){
 const own=p.id===me.id
 const follow=btn('follow:'+p.id,'',p.followed?'متابَع':'متابعة',p.followed?'secondary':'primary')
 return '<div class="pad"><div class="line"><h2 dir="auto" class="cut">'+esc(p.handle?'@'+p.handle:p.name)+'</h2>'+btn(own?'settings':'back',own?'settings':'back','','chip',own?'إعدادات':'رجوع')+'</div>'+
 '<div class="stats">'+avatar(p)+'<div><b>'+p.posts+'</b>منشور</div>'+btn('followers:'+p.id,'','<b>'+p.followers+'</b>متابع')+btn('following:'+p.id,'','<b>'+p.following+'</b>يتابع')+'</div>'+
 '<h3>'+esc(p.name)+'</h3><p dir="auto">'+esc(p.bio)+'</p><div class="tools">'+
 (own?btn('bio','settings','تعديل الملف','secondary')+btn('compose','plus','نشر','primary'):follow+btn('block:'+p.id,'hide','حظر','secondary'))+
 '</div></div><div class="tabs">'+btn('person:'+p.id,'grid','المنشورات',route.mode==='profile'?'on':'')+
 btn('reposts:'+p.id,'repeat','إعادة النشر',route.mode==='reposts'?'on':'')+'</div>'
}
const tab=(mode,title)=>btn('tab:'+mode,'',title,mode===route.mode?'on':'')
const paging=()=>more?'<div class="line" style="justify-content:center" id="more">'+btn('more','','عرض المزيد','quiet')+'</div>':''
function poster(p){
 if(p.cover)return '<img class="poster" alt="" loading="lazy" src="'+esc(p.cover)+'">'
 const kind=p.ig==='DclWWqHo3DV'?'':p.ig?['','aurora','orbit','beam'][Array.from(p.ig).reduce((v,c)=>v+c.charCodeAt(0),0)%4]:'beam'
 return kind?'<div class="poster '+kind+'"></div>':'<img class="poster" src="/campus.svg" alt="">'
}
function tile(p){
 return '<button data-do="open:'+p.id+'" class="tile">'+poster(p)+icon(p.ig?'ig':'reels')+'<span>'+esc(p.caption||p.name)+'</span></button>'
}
function reel(p,back=false){
 const mark=(k,i,label,count='',flag=false)=>btn(k+':'+p.id,i,count,'mark '+(flag?'on':''),label)
 return '<article class="reel" data-id="'+p.id+'">'+(p.ig?
  poster(p)+'<div class="igcard">'+icon('ig')+'<p>'+esc(p.caption||'ريل من إنستغرام')+'</p>'+btn('ig:'+p.ig,'play','شوف الريل','secondary')+'</div>':
  '<video playsinline muted loop preload="none"'+attr('poster',p.cover)+'></video>'+btn('play:'+p.id,'play','','tap','تشغيل أو إيقاف')+btn('sound',muted?'mute':'sound','','speaker','الصوت'))+
 '<div class="shade"></div>'+(back?btn('back','back','','back','رجوع'):'')+
 '<div class="caption"><div class="line">'+person(p)+(p.author===me.id?'':btn('follow:'+p.author,'',p.followed?'متابَع':'متابعة','chip'))+'</div>'+
 (!p.ig&&p.caption?'<p dir="auto">'+esc(p.caption)+'</p>':'')+(p.reports?'<p>بلاغات · '+esc(p.reports)+'</p>':'')+'</div>'+
 '<div class="controls">'+mark('like','heart','إعجاب',p.likes,p.liked)+mark('comments','comment','التعليقات',p.comments)+mark('repost','repeat','إعادة النشر','',p.reposted)+mark('save','bookmark','حفظ','',p.saved)+mark('share','send','مشاركة')+mark('options','dots','خيارات')+'</div></article>'
}
function emptyFeed(){
 const labels={following:'تابع طلاب حتى تشوف ريلزاتهم هنا',batch:'بعد ماكو ريلز من دفعتك',forYou:'كن أول من ينشر بالصف'}
 return '<div class="empty">'+art+'<h2>'+labels[route.mode]+'</h2>'+btn(route.mode==='following'?'discover':'compose',route.mode==='following'?'compass':'plus',route.mode==='following'?'اكتشف الحسابات':'انشر ريل','primary')+'</div>'
}
async function source(el){
 const p=posts.find(p=>p.id===el.dataset.id)
 const video=el.querySelector('video')
 if(!video)return
 if(!p.src||p.expiry<Date.now()){
  p.pending??=api('media',{post:p.id}).then(r=>{p.src=r.url;p.expiry=Date.now()+540000}).finally(()=>p.pending=null)
  await p.pending
 }
 if(!el.isConnected)return
 if(video.getAttribute('src')!==p.src)video.src=p.src
 return video
}
async function play(el){
 if(!el||!el.isConnected||document.hidden||dialog.open)return
 const tap=el.querySelector('.tap')
 if(!tap)return
 try{
  const v=await source(el)
  if(!v||active!==el||el.dataset.paused||dialog.open||document.hidden)return
  v.muted=muted
  await v.play()
  if(el!==active||dialog.open){v.pause();return}
  tap.innerHTML=''
  v.ontimeupdate=()=>{if(v.currentTime>2&&active===el)watch(el)}
 }catch(e){
  if(el===active){tap.innerHTML=icon('play');if(e.name!=='NotAllowedError'&&e.name!=='AbortError')notify('ما اشتغل الفيديو، اضغط للمحاولة')}
 }
}
function watch(el){
 if(el.dataset.seen)return
 el.dataset.seen='1'
 api('mark',{post:el.dataset.id,kind:'watch',on:true}).catch(()=>{})
}
function observe(){
 const stream=$('.stream')
 observer=new IntersectionObserver(entries=>{
  for(const e of entries){
   const el=e.target
   if(!el.isConnected)continue
   if(e.intersectionRatio>=.65){
    if(active!==el)active?.querySelector('video')?.pause()
    active=el
    play(el)
    const next=el.nextElementSibling
    if(next)source(next).then(v=>{if(v&&el===active)v.preload='metadata'}).catch(()=>{})
    if(more&&(!next||!next.nextElementSibling))loadMore().catch(e=>notify(e.message))
   }else{
    el.querySelector('video')?.pause()
    if(active===el)active=null
   }
  }
 },{root:stream,threshold:[0,.65]})
 stream.querySelectorAll('.reel').forEach(el=>observer.observe(el))
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)active?.querySelector('video')?.pause()
 else play(active)
})
function stream(back=false,index=0){
 view.innerHTML='<div class="stack">'+(back?'':'<div class="tabs">'+tab('forYou','إلك')+tab('following','أتابعهم')+(batch?tab('batch','دفعتي'):'')+'</div>')+
 (posts.length?'<div class="stream">'+posts.map(p=>reel(p,back)).join('')+'</div>':back?'<p class="center">المنشور غير متاح</p>':emptyFeed())+'</div>'
 if(!posts.length)return
 const list=$('.stream')
 list.scrollTop=list.clientHeight*index
 observe()
}
function grid(data){
 const m=route.mode
 view.innerHTML=(selected?profile(selected):'<div class="pad"><div class="line"><h2>'+pageTitle[m]+'</h2>'+btn('back','back','','chip','رجوع')+'</div>'+
 (m==='explore'?'<form id="search" class="line" style="margin-top:14px"><input class="field" type="search" placeholder="طالب، يوزر أو وصف" maxlength="60" value="'+esc(route.query)+'">'+btn('submitSearch','search','','chip','بحث')+'</form>':'')+'</div>')+
 (data.people.length?'<div class="list">'+data.people.map(p=>person(p)).join('')+'</div>':'')+
 '<div class="grid">'+posts.map(tile).join('')+'</div>'+paging()+
 (posts.length||data.people.length?'':'<p class="center">'+(route.query?'ما لكينا نتائج':m==='saved'?'الريلز اللي تحفظها تظهر هنا':'ماكو منشورات بعد')+'</p>')
 const search=$('#search')
 if(search)search.onsubmit=e=>{e.preventDefault();go('explore',{query:search.querySelector('input').value.trim()})}
}
async function go(mode='forYou',args={}){
 dialog.close()
 if(!me)return guest()
 const token=++epoch
 if(location.hash.startsWith('#post-')&&mode!=='post')history.replaceState(null,'',location.pathname)
 const old=route
 if(old&&mode!==old.mode&&!args.returning)previous=old
 route={mode,...args};delete route.returning
 clear();loading=false;offset=0;more=false;posts=[];selected=null
 const tabName=mode==='explore'?'discover':mode==='saved'?'saved':args.target===me.id?'mine':'home'
 for(const b of document.querySelectorAll('nav button')){
  if(b.dataset.do===tabName)b.setAttribute('aria-current','page')
  else b.removeAttribute('aria-current')
 }
 view.innerHTML='<div class="empty"><img class="loading" src="/reels-180.png" alt="جاري التحميل"></div>'
 try{
  const result=await api('feed',route)
  if(token!==epoch)return
  selected=result.person
  if(selected?.id===me.id)me=selected
  posts=result.posts;more=result.more;offset=posts.length
  if(['following','forYou','batch','post'].includes(mode))stream(mode==='post')
  else grid(result)
 }catch(e){
  if(token===epoch)view.innerHTML='<div class="empty"><p>'+esc(e.message)+'</p>'+btn('home','repeat','إعادة المحاولة','secondary')+'</div>'
 }
}
async function loadMore(){
 if(loading||!more)return
 loading=true
 const token=epoch
 try{
  const data=await api('feed',{...route,skip:offset})
  if(token!==epoch)return
  const add=data.posts.filter(p=>!posts.some(old=>p.id===old.id))
  offset+=data.posts.length;posts.push(...add);more=data.more
  if($('.stream')){
   const list=$('.stream')
   for(const p of add){list.insertAdjacentHTML('beforeend',reel(p,!!route.detail));observer.observe(list.lastElementChild)}
  }else{
   $('.grid').insertAdjacentHTML('beforeend',add.map(tile).join(''))
   if(!more)$('#more')?.remove()
  }
 }finally{if(token===epoch)loading=false}
}
function embed(code){
 if(!validId(code))return
 const url='https://www.instagram.com/reel/'+code+'/'
 modal('ريل إنستغرام','<iframe title="ريل إنستغرام" allow="fullscreen; picture-in-picture" referrerpolicy="strict-origin" src="'+url+'embed/"></iframe><a class="secondary" href="'+url+'" rel="noreferrer">'+icon('open')+'فتح بإنستغرام</a>')
}
async function comments(p){
 const {comments}=await api('comments',{post:p.id})
 modal('التعليقات','<div id="comments">'+(comments.map(c=>'<div class="comment"><div class="line">'+person(c)+
 (admin||me.id===c.person||me.id===p.author?btn('removeComment:'+c.id+':'+p.id,'trash','','chip','حذف التعليق'):'')+'</div><p dir="auto">'+esc(c.body)+'</p></div>').join('')||'<p class="center">اكتب أول تعليق</p>')+'</div>'+
 '<form class="line"><input class="field" aria-label="تعليق" placeholder="اكتب تعليق…" maxlength="360" required><button class="primary" aria-label="نشر التعليق">'+icon('send')+'</button></form>')
 form(async f=>{
  await api('comment',{post:p.id,text:f.querySelector('input').value})
  p.comments++;count(p);await comments(p)
 })
}
function count(p){
 const el=$('[data-do="comments:'+p.id+'"]')
 if(el)el.innerHTML=icon('comment')+p.comments
}
function form(submit){
 const f=panel.querySelector('form')
 f.onsubmit=async e=>{
  e.preventDefault()
  if(f.dataset.busy)return
  f.dataset.busy='1'
  const button=f.querySelector('button[type=submit]')||f.querySelector('button')
  button.disabled=true
  try{await submit(f)}catch(err){notify(err.message)}
  finally{delete f.dataset.busy;button.disabled=false}
 }
}
function textForm(title,placeholder,initial,n,submit){
 modal(title,'<form class="form"><textarea dir="auto" maxlength="'+n+'" placeholder="'+placeholder+'">'+esc(initial)+'</textarea><button class="primary">تأكيد</button></form>')
 form(async f=>submit(f.querySelector('textarea').value))
}
function confirmAction(title,label,submit){
 modal(title,'<form class="form"><button class="secondary danger">'+label+'</button></form>'+btn('close','','تراجع','quiet'))
 form(submit)
}
async function share(p){
 if(preview){notify('النشر التجريبي ما يطلع من المعاينة');return}
 const url=location.origin+'/#post-'+p.id
 try{
  if(navigator.share)await navigator.share({title:'ريلز الصف',url})
  else {await navigator.clipboard.writeText(url);notify('اننسخ رابط المنشور')}
 }catch(e){if(e.name!=='AbortError')modal('رابط المنشور','<input readonly class="field" dir="ltr" value="'+url+'">')}
}
function compose(ig=false){
 modal('منشور جديد','<div class="tabs">'+btn('compose','reels','من جهازك',ig?'':'on')+btn('import','ig','من إنستغرام',ig?'on':'')+'</div>'+
 '<form class="form">'+(ig?'<input class="field" type="url" dir="ltr" placeholder="https://www.instagram.com/reel/…" required maxlength="800" aria-label="رابط الريل"><small>ضيف رابط ريل عام يسمح بالتضمين. يبقى المحتوى باسم صاحبه على إنستغرام.</small>':
 '<label class="upload"><input type="file" hidden accept="video/mp4,video/quicktime,video/webm"><video muted playsinline hidden></video><span>اختَر فيديو من جهازك</span><small>MP4 · MOV · WebM &nbsp; حتى 25 MB</small></label>')+
 '<textarea dir="auto" placeholder="اكتب وصف للريل…" maxlength="600" aria-label="وصف الريل"></textarea>'+
 '<small>'+(preview?'معاينة خاصة بهالجلسة. الفيديو يبقى بجهازك.':'راح يظهر المنشور باسمك لطلاب الصف. انشر بس محتوى مسموح لك تشاركه.')+'</small>'+
 '<button class="primary" type="submit">'+(preview?'جرّب النشر':'نشر للصف')+'</button></form>')
 const input=panel.querySelector('input'),v=panel.querySelector('video')
 if(v)input.onchange=()=>{
  const file=input.files[0]
  if(!file)return
  release()
  tempUrl=URL.createObjectURL(file)
  v.hidden=false;v.src=tempUrl;v.currentTime=.1
  input.parentElement.querySelector('span').textContent='تغيير الفيديو'
  v.onerror=()=>notify('الفيديو ما يشتغل بهالجهاز، جرّب MP4')
 }
 form(async f=>{
  const d={caption:f.querySelector('textarea').value}
  const send=f.querySelector('[type=submit]')
  const original=send.textContent
  try{
   uploading=true
   if(ig){
    d.link=input.value.trim()
    if(!parseURL(d.link))throw Error('تأكد إن الرابط لريل إنستغرام')
   }else{
    const file=input.files[0]
    if(!file||file.size>25*1024*1024||!['video/mp4','video/webm','video/quicktime'].includes(file.type))throw Error('اختَر فيديو مدعوم بحجم لحد 25 MB')
    if(!v.videoWidth||v.readyState<2)throw Error('انتظر ظهور المعاينة أو جرّب فيديو MP4')
    const canvas=document.createElement('canvas')
    canvas.width=210;canvas.height=280
    const scale=Math.max(210/v.videoWidth,280/v.videoHeight)
    const w=v.videoWidth*scale,h=v.videoHeight*scale
    canvas.getContext('2d').drawImage(v,(210-w)/2,(280-h)/2,w,h)
    d.cover=canvas.toDataURL('image/jpeg',.67)
    if(d.cover.length>48000)d.cover=null
    if(preview)d.src=URL.createObjectURL(file)
    else{
     input.disabled=true
     send.textContent='جاري تجهيز الرفع…'
     const upload=await api('upload',{type:file.type,size:file.size})
     await new Promise((resolve,reject)=>{
      const req=new XMLHttpRequest()
      req.open('PUT',upload.url)
      req.timeout=240000
      req.upload.onprogress=e=>{if(e.lengthComputable)send.textContent='جاري الرفع '+Math.round(e.loaded/e.total*100)+'%'}
      req.onload=()=>req.status>=200&&req.status<300?resolve():req.onerror()
      req.onerror=req.ontimeout=()=>reject(Error('تعذّر رفع الفيديو. تأكد من الاتصال وحاول ثانية'))
      req.send(file)
     })
     d.path=upload.path
    }
   }
   send.textContent='جاري النشر…'
   const result=await api('publish',d)
   await go('post',{post:result.id})
   notify(preview?'انضاف بالمعاينة فقط':'اننشر بالصف')
  }finally{uploading=false;send.textContent=original;input.disabled=false}
 })
}
const reload=()=>{const {detail,...args}=route;return go(route.mode,args)}
async function act(a,arg,extra,b){
 const p=posts.find(p=>p.id===arg)
 if(a==='close'){dialog.close();return}
 if(a==='exit'){location.replace('/');return}
 if(a==='demo'){
  const {sandbox}=await import('./preview.js')
  preview=sandbox();$('#preview').hidden=false
  return start()
 }
 if(a==='settings')return settings()
 if(!me){if(a==='home')return guest();if(a==='search'){await act('demo');return act('search')}return act('demo')}
 if(a==='home')return go()
 if(a==='tab')return go(arg)
 if(a==='back'){
  if(route.detail)return reload()
  const to=previous;previous=null
  return to?go(to.mode,{...to,returning:true}):go()
 }
 if(a==='mine')return go('profile',{target:me.id})
 if(a==='person'||a==='reposts')return go(a==='person'?'profile':a,{target:arg})
 if(a==='discover'||a==='search'){await go('explore');if(a==='search')$('#search input')?.focus();return}
 if(a==='submitSearch'){$('#search').requestSubmit();return}
 if(a==='reports'||a==='saved')return go(a)
 if(a==='more')return loadMore()
 if(a==='open'){
  clear();route.detail=true;stream(true,posts.indexOf(p));return
 }
 if(a==='compose'||a==='import')return compose(a==='import')
 if(a==='ig'){watch(b.closest('article'));return embed(arg)}
 if(a==='sound'){
  muted=!muted
  view.querySelectorAll('.speaker').forEach(el=>el.innerHTML=icon(muted?'mute':'sound'))
  const v=active?.querySelector('video')
  if(v){v.muted=muted;delete active.dataset.paused;play(active)}
  return
 }
 if(a==='play'){
  const el=b.closest('article'),video=el.querySelector('video')
  active=el
  if(video.paused){delete el.dataset.paused;await play(el)}
  else{video.pause();el.dataset.paused='1';b.innerHTML=icon('play')}
  return
 }
 if(['like','save','repost'].includes(a)){
  const key={like:'liked',save:'saved',repost:'reposted'}[a]
  const on=!p[key]
  await api('mark',{post:p.id,kind:a,on})
  p[key]=on;b.classList.toggle('on',on)
  if(a==='like'){p.likes+=on?1:-1;b.innerHTML=icon('heart')+p.likes}
  if(a==='repost')notify(on?'انضاف لإعادات النشر':'انشالت إعادة النشر')
  return
 }
 if(a==='share')return share(p)
 if(a==='comments')return comments(p)
 if(a==='removeComment'){
  await api('removeComment',{post:extra,comment:arg})
  const post=posts.find(p=>p.id===extra)
  post.comments--;count(post);return comments(post)
 }
 if(a==='options'){
  modal('خيارات المنشور',
   (p.author!==me.id?row('report:'+arg,'flag','إبلاغ عن المنشور')+row('block:'+p.author,'hide','حظر الحساب'):'')+
   (admin&&p.reports?row('dismiss:'+arg,'check','إغلاق البلاغات'):'')+
   (admin||p.author===me.id?row('delete:'+arg,'trash','حذف المنشور','danger'):''))
  return
 }
 if(a==='delete')return confirmAction('حذف المنشور؟','حذف نهائي',async()=>{await api('delete',{post:arg});await go();notify('انحذف المنشور')})
 if(a==='dismiss'){await api('dismiss',{post:arg});return go('reports')}
 if(a==='report')return textForm('إبلاغ عن المنشور','شنو المشكلة؟','',300,async text=>{
  await api('report',{post:arg,text});dialog.close();notify('وصل البلاغ للإدارة')
 })
 if(a==='bio')return textForm('نبذة عنّي','عرّف الطلاب بنفسك…',me.bio,150,async bio=>{
  await api('bio',{bio});await go('profile',{target:me.id})
 })
 if(a==='follow'){
  const on=!(selected?.id===arg?selected.followed:posts.find(p=>p.author===arg)?.followed)
  await api('follow',{target:arg,on})
  posts.forEach(x=>{if(x.author===arg)x.followed=on})
  if(selected&&!route.detail)return reload()
  view.querySelectorAll('[data-do="follow:'+arg+'"]').forEach(el=>el.textContent=on?'متابَع':'متابعة')
  return
 }
 if(a==='block')return confirmAction('حظر الحساب وإلغاء المتابعة؟','حظر الحساب',async()=>{
  await api('block',{target:arg,on:true});await go();notify('تم الحظر')
 })
 if(a==='unblock'){await api('block',{target:arg,on:false});return act('blocked')}
 if(['followers','following','blocked'].includes(a)){
  const {people}=await api('network',{target:arg||me.id,kind:a})
  modal({followers:'المتابعون',following:'يتابع',blocked:'الحسابات المحظورة'}[a],people.map(x=>a==='blocked'?'<div class="line"><b>'+esc(x.name)+'</b>'+btn('unblock:'+x.id,'','إلغاء الحظر','secondary')+'</div>':person(x)).join('')||'<p class="center">القائمة فارغة</p>')
  return
 }
 if(a==='logout'){
  const r=await fetch('/api/session',{method:'POST',headers:{'X-SafReels':'logout'}})
  if(r.ok)location.replace('/')
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]')
 if(!b||b.dataset.busy||uploading)return
 e.preventDefault()
 const [a,arg,extra]=b.dataset.do.split(':')
 b.dataset.busy='1'
 try{await act(a,arg,extra,b)}catch(err){notify(err.message)}
 finally{delete b.dataset.busy}
})
async function start(){
 try{
  const result=await api('init')
  ;({me,admin,batch}=result)
  $('nav').hidden=false
  await (here.startsWith('post-')&&uuid(here.slice(5))&&!preview?go('post',{post:here.slice(5)}):go())
 }catch(e){guest();if(!e.message.includes('الصف'))notify(e.message)}
}
if(location.search)history.replaceState(null,'',location.pathname+location.hash)
if(here==='preview')act('demo')
else if(['ig','explore','clips','ig-ready','ig-cancel','ig-empty','ig-failed','ig-off'].includes(here)||validId(here)&&!here.startsWith('post-'))location.replace('/library.html#'+here)
else start()
