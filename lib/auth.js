import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto'

const uuid = v => typeof v==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v)
const decode = part => JSON.parse(Buffer.from(part,'base64url').toString('utf8'))
const mac = (key,value)=>createHmac('sha256',key).update(value).digest()
export const digest = value => createHash('sha256').update(value).digest('hex')
function ensure(ok){if(!ok)throw new Error('Invalid launch')}
export function identity(p){
 const clean=(v,n)=>typeof v==='string'?v.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,n):''
 const name=clean(p.name,80)||'طالب الصف'
 const value=p.username??p.user_name??p.userName??p.handle
 const handle=typeof value==='string'&&/^@?[\p{L}\p{M}\d_.-]{1,50}$/u.test(value)?value.replace(/^@/,''):null
 let avatar=null
 try{
  const u=new URL(p.avatar_url)
  if(u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1024)avatar=u.href
 }catch{}
 return {name,handle,avatar}
}
export function verify(token,env,now=Math.floor(Date.now()/1000)){
 const secret=env.MINI_APP_SHARED_SECRET
 ensure(uuid(env.MINI_APP_ID)&&secret&&typeof token==='string'&&token.length<=8192)
 const parts=token.split('.')
 ensure(parts.length===3&&parts.every(x=>/^[A-Za-z0-9_-]+$/.test(x)))
 const [h,b,s]=parts
 const header=decode(h)
 ensure(header.alg==='HS256'&&!header.crit)
 const sig=Buffer.from(s,'base64url'),expected=mac(secret,h+'.'+b)
 ensure(sig.length===expected.length&&timingSafeEqual(sig,expected))
 const p=decode(b)
 ensure(p.typ==='mini_app_sso'&&p.iss==='alsaf'&&p.aud===env.MINI_APP_ID)
 ensure(uuid(p.id)&&p.sub===p.id&&typeof p.jti==='string'&&p.jti.trim().length>0&&p.jti.length<=256)
 ensure(Number.isSafeInteger(p.iat)&&Number.isSafeInteger(p.exp)&&p.exp===p.iat+60&&p.iat<=now+5&&p.exp>now)
 ensure(p.nbf===undefined||(Number.isSafeInteger(p.nbf)&&p.nbf<=now+5))
 ensure([null,'admin','representative','student'].includes(p.role))
 ensure([null,'representative','assistant','student'].includes(p.batch_role))
 ensure(p.batch_id===null? p.batch_role===null:uuid(p.batch_id))
 const scope=mac(secret,'safreels:device:v1:'+p.aud+':'+p.sub).toString('hex')
 return {...identity(p),replay:digest(p.aud+':'+p.jti),scope,role:p.role,batch:p.batch_id,batchRole:p.batch_role}
}
export const name='__Host-safreels'
export const newSession=()=>randomBytes(32).toString('hex')
export const cookie=value=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?5400:0)
export function current(req){
 const value=(req.headers.cookie||'').split(/;\s*/).find(s=>s.startsWith(name+'='))?.slice(name.length+1)
 return /^[0-9a-f]{64}$/.test(value||'')?digest(value):null
}
export function noStore(res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Referrer-Policy','no-referrer')
}
export async function db(){
 const {neon}=await import('@neondatabase/serverless')
 return neon(process.env.DATABASE_URL)
}
