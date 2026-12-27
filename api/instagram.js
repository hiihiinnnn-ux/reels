import {current, newSession, noStore, digest} from '../lib/auth.js'
import {parseURL, validId} from '../public/feed.js'

const origin = 'https://reels.elsai.space'
const redirect = origin + '/api/instagram'
const flow = '__Host-reels-flow'
const pending = '__Host-reels-import'
const write = (name, value, ttl) =>
  name+'='+value+'; Max-Age='+ttl+'; Path=/; Secure; HttpOnly; SameSite=Lax'

function read(req, name) {
  const pair = (req.headers.cookie||'').split(/;\s*/).find(v=>v.startsWith(name+'='))
  return pair?.slice(name.length+1)||''
}

export const enabled = env => /^\d+$/.test(env.INSTAGRAM_APP_ID||'') && !!env.INSTAGRAM_APP_SECRET

export function authorizeURL(state,env) {
  const params = new URLSearchParams({
    client_id:env.INSTAGRAM_APP_ID,redirect_uri:redirect,
    response_type:'code',scope:'instagram_business_basic',state
  })
  return 'https://www.instagram.com/oauth/authorize?'+params
}

export async function recentReels(code,env,request=fetch) {
  const form = new FormData()
  form.set('client_id',env.INSTAGRAM_APP_ID)
  form.set('client_secret',env.INSTAGRAM_APP_SECRET)
  form.set('grant_type','authorization_code')
  form.set('redirect_uri',redirect)
  form.set('code',code)
  const options = {redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)}
  const exchange = await request('https://api.instagram.com/oauth/access_token',{
    ...options, method:'POST',body:form
  })
  if(!exchange.ok)throw new Error('Authorization failed')
  const token = await exchange.json()
  if(typeof token.access_token!=='string'||!token.access_token)throw new Error('Missing token')
  // Use /me to avoid converting a provider's large numeric ID through a JS number.
  const result = await request('https://graph.instagram.com/v27.0/me/media?fields=media_product_type,permalink&limit=50',{
    ...options, headers:{Authorization:'Bearer '+token.access_token}
  })
  if(!result.ok)throw new Error('Cannot load media')
  const {data}=await result.json()
  if(!Array.isArray(data))throw new Error('Missing media')
  return [...new Set(data.filter(x=>x.media_product_type==='REELS')
    .map(x=>parseURL(x.permalink)).filter(Boolean))].slice(0,50)
}

// Keep the state and the short-lived import in the browser that initiated the
// request. Neither the provider token nor the authorization code goes to JS.
export default async function instagram(req,res){
  noStore(res)
  const back=(status,cookies=[])=>{
    if(cookies.length)res.setHeader('Set-Cookie',cookies)
    res.writeHead(303,{Location:'/#ig-'+status})
    res.end()
  }
  const env=process.env
  const params=new URL(req.url,origin).searchParams
  const session=current(req)||'guest'
  const clearFlow=write(flow,'',0)
  const clearPending=write(pending,'',0)
  if(req.method==='POST'){
    if(req.headers['x-safreels']!=='import'||req.headers.origin!==origin){
      res.writeHead(403);return res.end()
    }
    const [scope,...ids]=read(req,pending).split('.')
    res.setHeader('Set-Cookie',clearPending)
    res.setHeader('Content-Type','application/json')
    const valid=scope===session && ids.length>0 && ids.length<=50 && ids.every(validId)
    return res.end(JSON.stringify({ids:valid?ids:[]}))
  }
  if(req.method!=='GET'){res.writeHead(405);return res.end()}
  if(!enabled(env)||req.headers.host!==new URL(origin).host)return back('off')
  if(params.get('start')==='1'){
    if(req.headers['sec-fetch-site']!=='same-origin')return back('failed')
    const state=newSession()
    res.setHeader('Set-Cookie',[write(flow,digest(session+':'+state),600),clearPending])
    res.writeHead(303,{Location:authorizeURL(state,env)})
    return res.end()
  }
  const state=params.get('state')
  if(!/^[a-f0-9]{64}$/.test(state||'') || read(req,flow)!==digest(session+':'+state))return back('failed')
  const code=params.get('code')
  if(!code||params.has('error'))return back('cancel',[clearFlow])
  try{
    const ids=await recentReels(code,env)
    if(!ids.length)return back('empty',[clearFlow])
    return back('ready',[clearFlow,write(pending,[session,...ids].join('.'),90)])
  }catch{
    return back('failed',[clearFlow,clearPending])
  }
}
