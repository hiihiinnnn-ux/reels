import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac,randomBytes,randomUUID} from 'node:crypto'
import {verify, cookie, current, digest, newSession} from '../lib/auth.js'
import launch,{exchange,handleLaunch} from '../api/launch.js'
import session from '../api/session.js'
import {lastReel,ranked,parseURL,parseLinks,getItem,configure,clips} from '../public/feed.js'

const env={MINI_APP_ID:randomUUID(),MINI_APP_SHARED_SECRET:randomBytes(32).toString('hex')}
const id=randomUUID(),now=Math.floor(Date.now()/1000)
const base={id,sub:id,typ:'mini_app_sso',iss:'alsaf',aud:env.MINI_APP_ID,jti:randomUUID(),
 iat:now,exp:now+60,role:'student',batch_id:null,batch_role:null}
function sign(p={},alg='HS256'){
 const body=[{alg},{...base,...p}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')
 return body+'.'+createHmac('sha256',env.MINI_APP_SHARED_SECRET).update(body).digest('base64url')
}
test('accepts the documented role snapshots without exposing raw identity',()=>{
 for(const role of ['admin','representative','student',null]){
  for(const batch_role of ['student','assistant','representative',null]){
   const result=verify(sign({role,batch_role,batch_id:batch_role?randomUUID():null}),env,now)
   assert.equal(result.role,role);assert.equal(result.batchRole,batch_role)
   assert(!JSON.stringify(result).includes(id))
  }
 }
})
for(const [field,value] of Object.entries({iss:'other',aud:randomUUID(),typ:'service',sub:randomUUID(),jti:'',role:'staff',batch_role:'assistant',batch_id:'invalid',exp:now+61,iat:now+1,nbf:now+20})){
 test('rejects invalid '+field,()=>assert.throws(()=>verify(sign({[field]:value}),env,now)))
}
test('rejects expired, malformed, unsigned and incorrectly signed exchanges',()=>{
 assert.throws(()=>verify(sign(),env,now+60))
 assert.throws(()=>verify(sign(),env,now-10))
 assert.throws(()=>verify(sign(),{...env,MINI_APP_SHARED_SECRET:'wrong'}))
 for(const token of ['',null,sign({},'none'),sign({},'HS512'),'.bad.'])assert.throws(()=>verify(token,env))
})
test('one accepted exchange per token and a distinct secure session cookie',async()=>{
 const seen=new Set()
 const connect=async()=>async(parts,hash,replay)=>{
  if(seen.has(replay))return []
  seen.add(replay);return [{hash}]
 }
 const token=sign(),attempt=()=>exchange(token,null,env,connect)
 const r=await Promise.allSettled([attempt(),attempt()])
 assert.equal(r.filter(x=>x.status==='fulfilled').length,1)
 const v=r.find(x=>x.status==='fulfilled').value
 assert.match(v,/^__Host-safreels=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=5400$/)
 assert(!v.includes(token))
 const raw=newSession()
 assert.equal(current({headers:{cookie:'other=1; '+cookie(raw)}}),digest(raw))
})
function response(){
 return {headers:{},setHeader(k,v){this.headers[k]=v},writeHead(status,h){this.status=status;Object.assign(this.headers,h)},end(body){this.body=body}}
}
test('missing, duplicate and invalid launch tokens redirect safely',async()=>{
 for(const url of ['/launch','/launch?exchange_token=bad','/launch?exchange_token=a&exchange_token=b']){
  const res=response()
  await launch({url,method:'GET',headers:{}},res)
  assert.equal(res.status,303);assert.equal(res.headers.Location,'/reopen.html')
  assert.match(res.headers['Set-Cookie'],/Max-Age=0/)
  assert.match(res.headers['Cache-Control'],/no-store/)
 }
})
test('public catalog exports only validated codes and never tracking parameters',async()=>{
 const res=response()
 process.env.REEL_URLS='https://www.instagram.com/reel/DVWQ6RgGUXy/?igsh=private https://invalid.org/reel/DVWQ6RgGUXy/'
 await session({method:'GET',headers:{}},res)
 delete process.env.REEL_URLS
 assert.deepEqual(JSON.parse(res.body),{active:false,instagram:false,catalog:['DVWQ6RgGUXy']})
})
test('Instagram URL parser enforces the HTTPS host and direct Reel path',()=>{
 for(const u of ['https://instagram.com/reel/DVWQ6RgGUXy','https://m.instagram.com/porsche/reels/DVWQ6RgGUXy/?igsh=abc'])assert.equal(parseURL(u),'DVWQ6RgGUXy')
 for(const u of ['https://instagram.com.example.com/reel/123456789','https://instagram.com@evil.test/reel/123456789','http://instagram.com/reel/123456789','javascript:void(0)','https://www.instagram.com/p/123456789','https://instagram.com/reel/../'])assert.equal(parseURL(u),null)
 assert.equal(getItem('"><script>'),null)
})
test('interest ranking, deduplication, imports and hiding apply together',()=>{
 const state={saved:[],liked:[],hidden:['luna'],topics:['العراق'],imports:[clips[0].id,clips[0].id]}
 const list=ranked(state)
 assert.equal(list[0].topic,'العراق')
 assert.equal(list.length,clips.length)
 assert(!ranked(state).some(x=>x.id==='luna'))
 configure(['DW6MVDDDbh1','<invalid>','ABcd9876xyz','ABcd9876xyz'])
 assert.equal(clips.filter(x=>x.id==='ABcd9876xyz').length,1)
 assert(!clips.some(x=>x.id==='<invalid>'))
})

test('every default entry is an Instagram Reel, even for old preferences',()=>{
 for(const firstIG of [true,false,undefined]){
  const list=ranked({hidden:[],liked:[],saved:[],topics:[],imports:[],firstIG})
  assert.ok(list.length>0)
  assert.ok(list.every(x=>parseURL('https://www.instagram.com/reel/'+x.id+'/')===x.id))
 }
 for(const legacy of ['luna','sunset','aurora','ig'])assert.equal(getItem(legacy),null)
})
test('pasted links are deduplicated and validation rejects mixed invalid input',()=>{
 const a='https://instagram.com/reel/DVWQ6RgGUXy/'
 const b='https://www.instagram.com/reel/DclWWqHo3DV/'
 assert.deepEqual(parseLinks(a+'?igsh=foo\n'+b+'، '+a),['DVWQ6RgGUXy','DclWWqHo3DV'])
 for(const raw of ['',a+' https://invalid.test/',Array(101).fill(b).join(' ')])assert.deepEqual(parseLinks(raw),[])
})

test('successful Alsaf exchange opens the local home without a direct-entry fragment',async()=>{
 const res=response()
 await handleLaunch({url:'/launch?exchange_token=sample',method:'GET',headers:{}},res,async token=>{
  assert.equal(token,'sample')
  return cookie(newSession())
 })
 assert.equal(res.status,303)
 assert.equal(res.headers.Location,'/')
 assert.match(res.headers['Set-Cookie'],/HttpOnly/)
})
test('resume skips hidden items, supports shared links, and resets on clear',()=>{
 const hidden=[clips[0].id]
 assert.equal(lastReel({recent:[],hidden}),undefined)
 assert.equal(lastReel({recent:hidden,hidden}),undefined)
 assert.equal(lastReel({recent:[...hidden,'Aa123456789',clips[1].id],hidden}).id,'Aa123456789')
})
