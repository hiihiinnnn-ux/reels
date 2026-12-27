import {current,db,noStore} from './auth.js'

export function insist(ok,status=400){
 if(!ok)throw Object.assign(new Error('Community request rejected'),{status})
}
export function id(value){
 insist(typeof value==='string'&&/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value))
 return value
}
export function clean(value,n,required=false){
 insist(typeof value==='string'&&value.length<=n)
 const result=value.replace(/[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim()
 insist(!required||result.length>0)
 return result
}
export function checkRequest(req){
 insist(req.method==='POST',405)
 insist(req.headers['x-safreels']==='community'&&/^application\/json\b/i.test(req.headers['content-type']||''),403)
 const origin=req.headers.origin
 insist(!origin||origin==='https://'+req.headers.host||origin==='http://127.0.0.1:4173'&&req.headers.host==='127.0.0.1:4173',403)
}
export async function authorize(req){
 const hash=current(req)
 insist(hash,401)
 const sql=await db()
 const [me]=await sql`SELECT p.id,s.role,s.batch_id AS batch FROM safreels_sessions s JOIN sr_people p ON p.scope=s.scope
  WHERE s.session_hash=${hash} AND NOT s.revoked AND s.expires_at>now()`
 insist(me,401)
 return {sql,me}
}
export async function limit(sql,me,bucket,max,seconds=60){
 const [row]=await sql`INSERT INTO sr_limits(person,bucket,start_at,hits) VALUES(${me.id},${bucket},now(),1)
  ON CONFLICT(person,bucket) DO UPDATE SET
    hits=CASE WHEN sr_limits.start_at < now()-make_interval(secs=>${seconds}) THEN 1 ELSE sr_limits.hits+1 END,
    start_at=CASE WHEN sr_limits.start_at < now()-make_interval(secs=>${seconds}) THEN now() ELSE sr_limits.start_at END
  RETURNING hits`
 insist(row.hits<=max,429)
}
export async function available(sql,me,post){
 const [p]=await sql`SELECT p.id,author,media FROM sr_posts p WHERE id=${id(post)}
   AND NOT EXISTS(SELECT 1 FROM sr_exclusions WHERE viewer=${me.id} AND excluded=p.author)`
 insist(p,404)
 return p
}
export function api(handler){
 return async(req,res)=>{
  noStore(res)
  res.setHeader('Content-Type','application/json')
  try{
   checkRequest(req)
   const {sql,me}=await authorize(req)
   const data=req.body
   insist(data&&typeof data==='object'&&typeof data.action==='string'&&JSON.stringify(data).length<58000)
   const result=await handler(sql,me,data)
   res.end(JSON.stringify(result??{ok:true}))
  }catch(err){
   const status=[400,401,403,404,405,409,429,503].includes(err.status)?err.status:err.code==='23505'?409:500
   if(status===500)console.error('community error',String(err.code||err.name).slice(0,32))
   res.writeHead(status);res.end(JSON.stringify({error:status}))
  }
 }
}
