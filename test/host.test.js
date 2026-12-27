import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as flush} from 'node:timers/promises'
import {readFileSync} from 'node:fs'
import {openEntry} from '../public/entry.js'
import {createSafReels} from '../host/safreels.js'

const home='https://reels.elsai.space/'
const reels='https://www.instagram.com/reels/'
const explore='https://www.instagram.com/explore/'
const tap={topLevel:true,userInitiated:true,url:reels}
const launchEvent={url:reels,topLevel:true,afterExchange:true}
function setup(registeredLaunchUrl=home+'launch',present) {
 const opened=[],errors=[]
 const host=createSafReels({registeredLaunchUrl,present:present??(url=>opened.push(url)),onError:()=>errors.push(true)})
 return {host,opened,errors}
}
test('guest page exposes the same two clean native targets without an automatic embed',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
 const section=html.split('<section id="landing"')[1].split('</section>')[0]
 assert.deepEqual([...section.matchAll(/<a [^>]*href="([^"]+)" rel="noreferrer"/g)].map(m=>m[1]),[reels,explore])
 assert.match(html,/<section id="stage"[^>]* hidden>/)
 assert.doesNotMatch(html,/id="arrows"|data-action="(prev|next)"/)
 assert.doesNotMatch(html,/<iframe|http-equiv="refresh"/i)
})
test('host accepts just the first automatic Reels request after the exchange',async()=>{
 const {host,opened}=setup()
 for(const url of [home+'launch?exchange_token=sample',home+'reopen.html',home+'?subject_id=x',home+'#ig-ready',home+'#DclWWqHo3DV']){
  assert.equal(host.intercept({...launchEvent,url}),false)
 }
 assert.equal(host.intercept(launchEvent),true)
 await flush()
 assert.equal(host.intercept(launchEvent),false)
 assert.deepEqual(opened,[reels])
})
test('other services retain the original host navigation policy',async()=>{
 for(const source of ['https://other.example/launch',home+'launch?test',home,undefined]){
  const {host,opened}=setup(source??'')
  assert.equal(host.intercept(launchEvent),false)
  assert.equal(host.intercept(tap),false)
  await flush()
  assert.deepEqual(opened,[])
 }
})
test('only user-tapped top level Reels and Explore routes are consumed',async()=>{
 const {host,opened}=setup()
 for(const url of [reels+'?test',explore+'#test','https://www.instagram.com.evil.test/reels/','https://www.instagram.com@evil.test/reels/','javascript:void(0)','https://www.instagram.com/reel/DclWWqHo3DV/embed/',home]){
  assert.equal(host.intercept({...tap,url}),false)
 }
 for(const event of [{...tap,topLevel:false},{...tap,userInitiated:false},{url:reels}]){
  assert.equal(host.intercept(event),false)
 }
 assert.equal(host.intercept({...tap,url:explore}),true)
 assert.equal(host.intercept(tap),true)
 await flush()
 assert.deepEqual(opened,[explore])
 assert.equal(host.intercept(launchEvent),false)
 assert.equal(host.intercept(tap),true)
 await flush()
 assert.deepEqual(opened,[explore,reels])
})
test('failed in-app presentation allows a manual retry',async()=>{
 let attempts=0
 const {host,errors}=setup(undefined,async()=>{ if(++attempts===1)throw Error() })
 host.intercept(launchEvent)
 await flush()
 assert.deepEqual(errors,[true])
 assert.equal(host.intercept(tap),true)
 await flush()
 assert.equal(attempts,2)
 assert.equal(errors.length,1)
})

test('same-window navigation strips launch data first and cannot repeat on Back',()=>{
 for(const [hash,target] of [['#ig',reels],['#explore',explore]]){
  const events=[]
  const page={
   history:{replaceState(_state,_title,path){events.push(path);page.location.hash=''}},
   location:{pathname:'/',search:'?exchange_token=sample',hash,assign(url){events.push(url)}}
  }
  page.top=page
  assert.equal(openEntry(page),true)
  assert.equal(openEntry(page),false)
  assert.deepEqual(events,['/',target])
 }
})
test('preserve local links, callbacks, home and blocked navigation',()=>{
 const page={history:{replaceState(){}},location:{pathname:'/',assign(){throw Error('blocked')}}}
 page.top=page
 for(const hash of ['','#clips','#ig-ready','#ig-off','#DVWQ6RgGUXy','#https://invalid.example','#ig']){
  page.location.hash=hash
  assert.equal(openEntry(page),false)
 }
})
