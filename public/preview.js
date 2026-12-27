// In-memory walkthrough. No authenticated API calls or student data.
import {parseURL,clips} from './feed.js'
export function sandbox(){
 const people=['حساب المعاينة','نادي التقنية','عدسة بابل'].map((name,i)=>({
  name,id:'demo'+i,handle:['preview','tech_demo','babylon_demo'][i],bio:['جرّب تعديل نبذتك هنا','مشاريع وفعاليات طلابية','من الجامعة للمدينة'][i],
  followers:0,following:0,followed:false,blocked:false
 }))
 const me=people[0]
 const posts=[],comments=[]
 function add(u,d){
  const p={author:u.id,name:u.name,handle:u.handle,id:crypto.randomUUID(),likes:0,comments:0,followed:u.followed,expiry:Infinity,...d}
  posts.unshift(p)
  return {id:p.id}
 }
 for(const [i,u] of [[0,0],[2,1],[1,2]])add(people[u],{ig:clips[i].id,caption:clips[i].title})
 add(people[1],{src:'/loop.mp4',cover:'/loop.jpg',caption:'تجربة رسم ثلاثي الأبعاد بالكود'})
 const byId=id=>people.find(u=>u.id===id)
 return d=>{
  const p=posts.find(p=>p.id===d.post)
  const u=byId(d.target)
  switch(d.action){
   case 'init':return {me,admin:false,batch:true}
   case 'publish':return add(me,{src:d.src,cover:d.cover,ig:d.link?parseURL(d.link):null,caption:d.caption})
   case 'bio':me.bio=d.bio;break
   case 'feed':{
    const q=d.query?.toLowerCase().replace(/^@/,'')||''
    const items=posts.filter(p=>!byId(p.author).blocked)
    const list=items.filter(x=>({
     profile:x.author===d.target,following:x.followed,post:x.id===d.post,
     saved:x.saved||false,reposts:u===me&&!!x.reposted,batch:x.author!=='demo1',
     explore:[x.caption,x.name,x.handle].join(' ').toLowerCase().includes(q)
    }[d.mode]??true))
    if(u)u.posts=items.filter(p=>p.author===u.id).length
    return {person:u,people:q?people.filter(z=>!z.blocked&&(z.name+' '+z.handle).includes(q)):[],posts:list.map(p=>({...p})),more:false}
   }
   case 'network':return {people:people.filter(x=>d.kind==='blocked'?x.blocked:d.kind==='followers'?u.followed&&x===me:u===me&&x.followed)}
   case 'block':u.blocked=d.on;if(!d.on||!u.followed)break;d.on=false
   // fall through
   case 'follow':
    me.following+=d.on?1:-1;u.followers+=d.on?1:-1;u.followed=d.on
    for(const x of posts)if(x.author===u.id)x.followed=d.on
    break
   case 'mark':
    if(d.kind==='like')p.likes+=d.on?1:-1
    p[{repost:'reposted',like:'liked',save:'saved',watch:'watched'}[d.kind]]=d.on
    break
   case 'comment':
    if(!d.text.trim())throw Error('اكتب تعليق')
    comments.unshift({post:p.id,person:me.id,id:crypto.randomUUID(),name:me.name,handle:me.handle,body:d.text})
    p.comments++;break
   case 'comments':return {comments:comments.filter(x=>x.post===p.id)}
   case 'removeComment':comments.splice(comments.findIndex(c=>c.id===d.comment),1);p.comments--;break
   case 'delete':if(p.src)URL.revokeObjectURL(p.src);posts.splice(posts.indexOf(p),1);break
   case 'report':throw Error('البلاغات متاحة بحساب الصف فقط')
  }
 }
}
