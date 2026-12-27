import {enabled} from './instagram.js'
import {parseURL} from '../public/feed.js'
import { noStore, db, cookie, current } from '../lib/auth.js'
export default async function session(req,res){
 noStore(res)
 res.setHeader('Content-Type','application/json')
 const hash=current(req)
 const catalog=(process.env.REEL_URLS||'').split(/[\s,]+/).map(parseURL).filter(Boolean).slice(0,100)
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
   if(row)return res.end(JSON.stringify({active:true,scope:row.scope,catalog,instagram:enabled(process.env)}))
  }
  res.end(JSON.stringify({active:false,catalog,instagram:enabled(process.env)}))
 }catch{res.writeHead(503);res.end('{}')}
}
