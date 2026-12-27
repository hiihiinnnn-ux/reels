// Instagram handles events in its own document. Keep the frame mounted during
// the short interaction window so playback survives the return to swipe mode.
export function bindPlayer({stage,media,button,move,blocked,reduce}){
 const duration=4500
 stage.style.setProperty('--interaction-duration',duration+'ms')
 let timer,drag,offset=0
 function interact(on){
  clearTimeout(timer)
  stage.classList.toggle('interactive',on)
  button.textContent=on?'رجّع السحب':'تفاعل'
  button.setAttribute('aria-pressed',String(on))
  button.setAttribute('aria-label',on?'رجّع السحب':'تفعيل أزرار إنستغرام مؤقتاً')
  if(on)timer=setTimeout(()=>interact(false),duration)
 }
 function cancel(){
  drag=null
  offset=0
  media.style.transform=''
 }
 function reset(){
  cancel()
  interact(false)
 }
 function toggle(){
  if(blocked()||button.hidden)return
  interact(!stage.classList.contains('interactive'))
 }
 button.addEventListener('click',toggle)
 stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||drag){cancel();return}
  if(blocked()||e.button!==0||e.target.closest('input,button,a,iframe'))return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,frame:!!e.target.closest('.frame'),moved:false}
  stage.setPointerCapture(e.pointerId)
 })
 stage.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return
  const dy=e.clientY-drag.y,dx=e.clientX-drag.x
  if(Math.max(Math.abs(dx),Math.abs(dy))>9)drag.moved=true
  if(!reduce&&drag.moved&&Math.abs(dy)>Math.abs(dx)){
   offset=Math.max(-100,Math.min(100,dy*.44))
   media.style.transform='translateY('+offset+'px)'
  }
 })
 stage.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return
  const {x,y,time,frame,moved}=drag
  const dy=y-e.clientY,dx=x-e.clientX,elapsed=e.timeStamp-time,start=offset
  cancel()
  if(blocked())return
  if(Math.abs(dy)>(elapsed<250?28:44)&&Math.abs(dy)>Math.abs(dx)*1.2){
   move(Math.sign(dy),start)
  }else if(frame&&!moved&&Math.hypot(dx,dy)<10&&elapsed<500){
   toggle()
  }
 })
 for(const type of ['pointercancel','lostpointercapture']){
  stage.addEventListener(type,e=>{if(drag?.id===e.pointerId)cancel()})
 }
 return reset
}
