import { noStore, db, cookie, current } from '../lib/auth.js'
export default async function session(req,res){
 noStore(res)
 res.setHeader('Content-Type','application/json')
 const hash=current(req)
 try{
  if(req.method==='POST' && req.headers['x-safreels']==='logout'){
   if(hash){
    const sql=await db()
    await sql`UPDATE safreels_sessions SET revoked=true WHERE session_hash=${hash}`
   }
   res.setHeader('Set-Cookie',cookie(''))
   return res.end('{}')
  }
  if(req.method!=='GET'){res.writeHead(405);return res.end('{}')}
  if(hash){
   const sql=await db()
   const [row]=await sql`SELECT scope FROM safreels_sessions
    WHERE session_hash=${hash} AND NOT revoked AND expires_at>now()`
   if(row)return res.end(JSON.stringify({active:true,scope:row.scope}))
  }
  res.end('{"active":false}')
 }catch{res.writeHead(503);res.end('{}')}
}
