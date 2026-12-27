import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
const types={html:'text/html',css:'text/css',png:'image/png',svg:'image/svg+xml',jpg:'image/jpeg',mp4:'video/mp4',js:'text/javascript'}
http.createServer(async(req,res)=>{
 try{
  const route=new URL(req.url,'http://localhost').pathname
  if(['/launch','/api/launch','/api/community','/api/session','/api/instagram'].includes(route)){
   if(route==='/api/community'){
    let body=''
    for await(const chunk of req)body+=chunk
    req.body=JSON.parse(body||'{}')
   }
   const handler=await import('./api/'+route.split('/').at(-1)+'.js')
   return await handler.default(req,res)
  }
  const name=route==='/'?'index.html':path.basename(route)
  const file=await fs.readFile('./public/'+name)
  res.setHeader('Content-Type',types[name.split('.').pop()]||'text/plain');res.end(file)
 }catch{res.writeHead(404);res.end()}
}).listen(4173,'127.0.0.1')
