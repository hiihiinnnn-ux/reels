import { verify, noStore, db, cookie, current, newSession, digest } from '../lib/auth.js'

export async function exchange(token,old,env,connect=db){
 const claims=verify(token,env)
 const value=newSession()
 const sql=await connect()
 // UNIQUE on replay_hash serializes concurrent opens across serverless workers.
 const rows=await sql`
   WITH expired AS (
    DELETE FROM safreels_sessions WHERE expires_at <= now()
   ), created AS (
    INSERT INTO safreels_sessions (session_hash,replay_hash,scope,role,batch_id,batch_role)
    VALUES (${digest(value)},${claims.replay},${claims.scope},${claims.role},${claims.batch},${claims.batchRole})
    ON CONFLICT (replay_hash) DO NOTHING RETURNING session_hash
   ), profile AS (
    INSERT INTO sr_people(scope,name,handle,avatar,batch)
    SELECT ${claims.scope},${claims.name},${claims.handle},${claims.avatar},${claims.batch}::uuid
    FROM created
    ON CONFLICT(scope) DO UPDATE SET name=excluded.name,handle=excluded.handle,
      avatar=excluded.avatar,batch=excluded.batch,updated=now()
   ), rotated AS (
    UPDATE safreels_sessions SET revoked=true
      WHERE session_hash=${old} AND expires_at>now() AND EXISTS (SELECT 1 FROM created)
   ) SELECT session_hash FROM created`
 if(rows.length!==1)throw new Error('Invalid launch')
 return cookie(value)
}
export async function handleLaunch(req,res,redeem){
 noStore(res)
 try{
  const tokens=new URL(req.url,'https://safreels.invalid').searchParams.getAll('exchange_token')
  if(req.method!=='GET'||tokens.length!==1)throw new Error()
  const result=await redeem(tokens[0],current(req),process.env)
  res.writeHead(303,{'Set-Cookie':result,Location:'/'})
 }catch{
  res.writeHead(303,{'Set-Cookie':cookie(''),Location:'/reopen.html'})
 }
 res.end()
}

export default function launch(req,res){
 return handleLaunch(req,res,exchange)
}
