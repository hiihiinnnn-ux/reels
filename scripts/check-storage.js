// One-time private storage round trip. No student data, public URLs or real sessions.
import {readFileSync} from 'node:fs'
import {db} from '../lib/auth.js'
import {sign,verifyUpload,uploadInfo} from '../lib/media.js'
import * as blob from '@vercel/blob'

const sdk=JSON.parse(readFileSync('node_modules/@vercel/blob/package.json','utf8'))
console.log('Blob SDK',sdk.version)
if(process.env.VERCEL_ENV==='production'){
 let stage='database',written=false,path
 try{
  const sql=await db()
  await sql`SELECT id FROM sr_people LIMIT 0`
  stage='sign'
  const bytes=Buffer.alloc(128)
  bytes.write('ftyp',4)
  path=uploadInfo('video/mp4',bytes.length)
  const url=await sign(path,'put',{allowedContentTypes:['video/mp4'],maximumSizeInBytes:bytes.length})
  stage='put'
  const response=await fetch(url,{method:'PUT',body:bytes,headers:{'Content-Type':'video/mp4',Origin:'https://reels.elsai.space'}})
  if(!response.ok)throw Object.assign(new Error(),{status:response.status})
  written=true
  stage='read'
  await verifyUpload(async()=>[{bytes:bytes.length,mime:'video/mp4'}],{id:'test'},path)
  console.log('Private media round trip OK')
 }catch(e){
  console.error('Storage probe:',stage,e.name,Number(e.status)||0,typeof blob.issueSignedToken,typeof blob.presignUrl)
  process.exitCode=1
 }finally{
  if(written)await blob.del(path).catch(()=>{console.error('Probe cleanup failed');process.exitCode=1})
 }
}
