import {test} from 'node:test'
import assert from 'node:assert/strict'
import {identity} from '../lib/auth.js'
import {clean,checkRequest} from '../lib/community.js'
import {community} from '../api/community.js'
import {uploadInfo,validVideo} from '../lib/media.js'

test('handles come from the verified identity, never from email or free text',()=>{
 assert.equal(identity({username:'@ali.raed'}).handle,'ali.raed')
 assert.equal(identity({user_name:'ali_1'}).handle,'ali_1')
 assert.equal(identity({email:'private@account'}).handle,null)
 assert.equal(identity({username:'@x<bad>',avatar_url:'javascript:alert(1)'}).avatar,null)
 assert.equal(identity({username:'@x<bad>'}).handle,null)
})
test('require same-origin JSON mutations',()=>{
 const headers={host:'host.test',origin:'https://host.test','content-type':'application/json','x-safreels':'community'}
 checkRequest({method:'POST',headers})
 assert.throws(()=>checkRequest({method:'GET',headers}))
 assert.throws(()=>checkRequest({method:'POST',headers:{...headers,origin:'https://other.test'}}))
 assert.throws(()=>clean('  ',20,true))
})
test('upload restrictions',()=>{
 assert.match(uploadInfo('video/mp4',1500),/^video\/.+\.mp4$/)
 for(const args of [['image/svg+xml',1000],['video/mp4',29e6],['video/mp4',0]])assert.throws(()=>uploadInfo(...args))
 assert(!validVideo(Buffer.from('not a video'),'video/mp4'))
 assert(validVideo(Buffer.from('xxxxftyp'),'video/mp4'))
})
test('a student cannot access reports, delete others posts, view blocked accounts or spoof authors',async()=>{
 const me={id:crypto.randomUUID(),role:'student'}
 const post=crypto.randomUUID(),author=crypto.randomUUID()
 const sql=async texts=>texts.join('').includes('SELECT p.id,author')?[{id:post,author}]:[{hits:1}]
 for(const data of [{action:'feed',mode:'reports'},{action:'delete',post,author:me.id},{action:'dismiss',post}]){
  await assert.rejects(community(sql,me,data),{status:403})
 }
 await assert.rejects(community(async()=>[],me,{action:'media',post}),{status:404})
 await assert.rejects(community(sql,me,{action:'publish',link:'https://instagram.com.evil.org/reel/abc123445/'}),{status:400})
})
import {sandbox} from '../public/preview.js'
import handler from '../api/community.js'

test('guest preview stays isolated with working profiles, publishing, saves and comments',()=>{
 const demo=sandbox()
 const {me}=demo({action:'init'})
 const link='https://www.instagram.com/reel/ABC123XYZab/'
 const {id}=demo({action:'publish',link,caption:'Demo'})
 demo({action:'mark',kind:'save',post:id,on:true})
 demo({action:'comment',post:id,text:'Nice'})
 assert.equal(demo({action:'feed',mode:'profile',target:me.id}).posts[0].ig,'ABC123XYZab')
 assert.equal(demo({action:'feed',mode:'saved'}).posts[0].comments,1)
 assert.equal(demo({action:'comments',post:id}).comments[0].body,'Nice')
 assert.equal(sandbox()({action:'feed',mode:'saved'}).posts.length,0)
})
test('anonymous callers cannot see or publish real data',async()=>{
 for(const action of ['media','feed','init','publish','upload','comment','network']){
  const response={setHeader(){},writeHead(status){this.status=status},end(){}}
  await handler({method:'POST',headers:{'x-safreels':'community','content-type':'application/json'},body:{action}},response)
  assert.equal(response.status,401)
 }
})
