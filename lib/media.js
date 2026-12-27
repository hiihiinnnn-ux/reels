import {insist,limit} from './community.js'
import {randomUUID} from 'node:crypto'

export const formats={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'}
export function uploadInfo(type,size){
 insist(typeof type==='string'&&Object.hasOwn(formats,type)&&Number.isSafeInteger(size)&&size>=64&&size<=25*1024*1024)
 return 'video/'+randomUUID()+'.'+formats[type]
}
export async function sign(pathname,operation,limits={}){
 const {issueSignedToken,presignUrl}=await import('@vercel/blob')
 const validUntil=Date.now()+600000
 const token=await issueSignedToken({pathname,operations:[operation],validUntil,...limits})
 const {presignedUrl}=await presignUrl(token,{operation,pathname,access:'private',validUntil,...limits,
   ...(operation==='put'?{allowOverwrite:false,addRandomSuffix:false}:{})})
 return presignedUrl
}
export async function prepare(sql,me,d){
 const path=uploadInfo(d.type,d.size)
 await limit(sql,me,'upload',6,86400)
 const [budget]=await sql`SELECT coalesce(sum(bytes),0)::int AS total FROM sr_uploads WHERE used OR created>now()-interval '1 hour'`
 insist(budget.total+d.size<=850*1024*1024,503)
 const url=await sign(path,'put',{allowedContentTypes:[d.type],maximumSizeInBytes:d.size})
 await sql`INSERT INTO sr_uploads(path,owner_id,mime,bytes) VALUES(${path},${me.id},${d.type},${d.size})`
 return {path,url}
}
export function validVideo(data,mime){
 return mime==='video/webm'?data.subarray(0,4).toString('hex')==='1a45dfa3':data.subarray(4,8).toString()==='ftyp'
}
export async function verifyUpload(sql,me,path){
 insist(typeof path==='string'&&path.length<=90)
 const [item]=await sql`SELECT * FROM sr_uploads WHERE path=${path} AND owner_id=${me.id} AND NOT used AND created>now()-interval '30 minutes'`
 insist(item,404)
 const result=await fetch(await sign(path,'get'),{headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(10000)})
 const length=Number(result.headers.get('content-range')?.split('/')[1]||result.headers.get('content-length'))
 insist(result.ok&&length===item.bytes)
 const reader=result.body.getReader()
 let start=Buffer.alloc(0)
 try{
  while(start.length<12){
   const part=await reader.read()
   if(part.done)break
   start=Buffer.concat([start,Buffer.from(part.value.slice(0,32))])
  }
 }finally{await reader.cancel()}
 insist(validVideo(start,item.mime))
}
export async function cleanup(sql){
 const expired=await sql`SELECT path FROM sr_uploads WHERE NOT used AND created<now()-interval '1 hour' LIMIT 20`
 if(!expired.length)return
 const {del}=await import('@vercel/blob')
 await del(expired.map(r=>r.path))
 for(const {path} of expired)await sql`DELETE FROM sr_uploads WHERE path=${path} AND NOT used`
}
