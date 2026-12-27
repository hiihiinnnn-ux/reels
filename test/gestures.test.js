import test from 'node:test'
import assert from 'node:assert/strict'
import {bindPlayer} from '../public/gestures.js'

function setup(){
 const moves=[]
 let active=false,blocked=false
 const stage=Object.assign(new EventTarget(),{
  setPointerCapture(){},style:{setProperty(){}},
  classList:{toggle(_,enabled){active=enabled},contains(){return active}},
  closest:selector=>selector==='.frame'
 })
 const media={style:{}}
 const button=Object.assign(new EventTarget(),{setAttribute(){}})
 const reset=bindPlayer({stage,media,button,move:d=>moves.push(d),blocked:()=>blocked,reduce:false})
 function send(type,y,x=170,extra={}){
  stage.dispatchEvent(Object.assign(new Event('pointer'+type),{
   pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,...extra
  }))
 }
 return {moves,send,reset,button,media,active:()=>active,block:()=>{blocked=true}}
}
test('swipe from the frame goes forward and back once per gesture',()=>{
 const {send,moves,media,active}=setup()
 send('down',380);send('move',240)
 assert.match(media.style.transform,/-/)
 send('up',170)
 assert.equal(media.style.transform,'')
 send('down',210);send('up',370)
 assert.deepEqual(moves,[1,-1])
 assert.equal(active(),false)
})
test('horizontal drags, cancelled gestures, additional fingers and blocked gestures do not page',()=>{
 const {send,moves,active,block}=setup()
 send('down',300);send('up',235,300)
 send('down',300);send('cancel',270);send('up',90)
 send('down',300);send('down',290,150,{pointerId:2,isPrimary:false});send('up',100)
 send('down',300);send('move',240);send('up',303)
 block();send('down',300);send('up',100)
 assert.deepEqual(moves,[])
 assert.equal(active(),false)
})
test('tapping enables Instagram controls then restores paging, including early return and cleanup',t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const {send,button,reset,active,moves}=setup()
 send('down',300);send('up',301)
 assert.equal(active(),true)
 t.mock.timers.tick(4500)
 assert.equal(active(),false)
 send('down',300);send('up',90)
 assert.deepEqual(moves,[1])
 const click=()=>button.dispatchEvent(new Event('click'))
 click();assert.equal(active(),true)
 click();assert.equal(active(),false)
 click();reset();assert.equal(active(),false)
})
