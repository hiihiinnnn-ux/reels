import test from 'node:test'
import assert from 'node:assert/strict'
import instagram, {enabled, authorizeURL, recentReels} from '../api/instagram.js'
import {randomBytes} from 'node:crypto'

const origin='https://reels.elsai.space'
const env={INSTAGRAM_APP_ID:'12345678',INSTAGRAM_APP_SECRET:randomBytes(32).toString('hex')}
const code='test-code'
function response(){
 return {headers:{},setHeader(k,v){this.headers[k]=v},writeHead(status,h){this.status=status;Object.assign(this.headers,h)},end(body){this.body=body}}
}
test('Instagram Login only requests basic access and uses a fixed callback',()=>{
 assert.equal(enabled({}),false)
 assert.equal(enabled(env),true)
 const url=new URL(authorizeURL('state-value',env))
 assert.equal(url.origin,'https://www.instagram.com')
 assert.equal(url.searchParams.get('scope'),'instagram_business_basic')
 assert.equal(url.searchParams.get('redirect_uri'),origin+'/api/instagram')
 assert.equal(url.searchParams.get('state'),'state-value')
 assert.ok(!url.href.includes(env.INSTAGRAM_APP_SECRET))
})
test('only public-format reel IDs are returned from a simulated professional account',async()=>{
 const token=randomBytes(16).toString('hex')
 const reel={media_product_type:'REELS',permalink:'https://www.instagram.com/reel/DclWWqHo3DV/?abc=1'}
 const ids=await recentReels(code,env,async(url,opts)=>{
  if(opts.method==='POST'){
   assert.equal(url,'https://api.instagram.com/oauth/access_token')
   assert.equal(opts.body.get('code'),code)
   return Response.json({access_token:token})
  }
  assert.equal(opts.headers.Authorization,'Bearer '+token)
  assert.ok(!url.includes(token))
  return Response.json({data:[reel,reel,{...reel,media_product_type:'FEED'},{...reel,permalink:'https://other.example/reel/DclWWqHo3DV/'}]})
 })
 assert.deepEqual(ids,['DclWWqHo3DV'])
})
test('missing consent and provider errors do not echo confidential values',async()=>{
 await assert.rejects(recentReels(code,env,async()=>new Response(env.INSTAGRAM_APP_SECRET,{status:400})),/^Error: Authorization failed$/)
})
test('callback checks origin, state and session, then clears temporary flow cookie',async()=>{
 Object.assign(process.env,env)
 const headers={host:'reels.elsai.space','sec-fetch-site':'same-origin'}
 const start=response()
 await instagram({method:'GET',headers,url:'/api/instagram?start=1'},start)
 const state=new URL(start.headers.Location).searchParams.get('state')
 const cookie=start.headers['Set-Cookie'][0].split(';')[0]
 for(const [value,stored,expected] of [[state,cookie,'cancel'],['wrong',cookie,'failed'],[state,'','failed'],[state,cookie+'; __Host-safreels='+'a'.repeat(64),'failed']]){
  const res=response()
  await instagram({method:'GET',headers:{...headers,cookie:stored},url:'/api/instagram?error=denied&state='+value},res)
  assert.equal(res.headers.Location,'/#ig-'+expected)
  assert.ok(!JSON.stringify(res).includes(env.INSTAGRAM_APP_SECRET))
 }
})
test('temporary Reel list requires a same-origin reader and is cleared after use',async()=>{
 for(const requestOrigin of [origin,'https://other.example']){
  const res=response()
  await instagram({method:'POST',url:'/api/instagram',headers:{origin:requestOrigin,'x-safreels':'import',cookie:'__Host-reels-import=guest.DVWQ6RgGUXy'}},res)
  if(requestOrigin!==origin){assert.equal(res.status,403);continue}
  assert.deepEqual(JSON.parse(res.body).ids,['DVWQ6RgGUXy'])
  assert.match(res.headers['Set-Cookie'],/Max-Age=0/)
 }
})
