import {api,available,clean,id,insist,limit} from '../lib/community.js'
import {prepare,sign,verifyUpload,cleanup} from '../lib/media.js'
import {parseURL} from '../public/feed.js'

async function profile(sql,me,target){
 const [p]=await sql`SELECT a.*,EXISTS(SELECT FROM sr_edges WHERE actor=${me.id} AND target=a.id AND kind='follow') AS followed
 FROM sr_profiles a WHERE a.id=${target} AND (a.visible OR a.id=${me.id})
 AND NOT EXISTS(SELECT FROM sr_exclusions WHERE viewer=${me.id} AND excluded=a.id)`
 insist(p,404)
 return p
}
async function feed(sql,me,d){
 const mode=d.mode||'forYou'
 insist(['forYou','following','batch','explore','profile','saved','reposts','post','reports'].includes(mode))
 const target=['profile','reposts'].includes(mode)?id(d.target):me.id
 const post=mode==='post'?id(d.post):null
 const query=clean(d.query??'',60).replace(/^@/,'').toLowerCase()
 const skip=d.skip??0
 insist(Number.isSafeInteger(skip)&&skip>=0&&skip<=100000)
 if(mode==='reports')insist(me.role==='admin',403)
 const person=['profile','reposts'].includes(mode)?await profile(sql,me,target):null
 const people=mode==='explore'&&query&&skip===0?await sql`SELECT id,name,avatar,handle FROM sr_people a WHERE visible
   AND (strpos(lower(name),${query})>0 OR strpos(lower(handle),${query})>0)
   AND NOT EXISTS(SELECT FROM sr_exclusions WHERE viewer=${me.id} AND excluded=a.id) LIMIT 20`:[]
 const rows=await sql`WITH options AS (
   SELECT ${me.id}::uuid AS viewer,${mode}::text AS mode,${query}::text AS q,${target}::uuid AS target
 ), entries AS (
   SELECT e.*,o.mode,
   EXISTS(SELECT FROM sr_edges WHERE actor=o.viewer AND target=e.author AND kind='follow') AS followed,
   EXISTS(SELECT FROM sr_marks WHERE person=o.viewer AND post=e.id AND kind='like') AS liked,
   EXISTS(SELECT FROM sr_marks WHERE person=o.viewer AND post=e.id AND kind='save') AS saved,
   EXISTS(SELECT FROM sr_marks WHERE person=o.viewer AND post=e.id AND kind='repost') AS reposted,
   EXISTS(SELECT FROM sr_marks WHERE person=o.viewer AND post=e.id AND kind='watch') AS watched,
   CASE WHEN mode='reports' THEN (SELECT string_agg(reason,' • ') FROM (SELECT reason FROM sr_reports WHERE post=e.id ORDER BY created DESC LIMIT 5) r) END AS reports
   FROM sr_entries e CROSS JOIN options o
   WHERE NOT EXISTS(SELECT FROM sr_exclusions WHERE viewer=o.viewer AND excluded=e.author)
    AND CASE o.mode
      WHEN 'post' THEN e.id=${post}::uuid
      WHEN 'batch' THEN EXISTS(SELECT FROM sr_people WHERE id=e.author AND batch=${me.batch}::uuid)
      WHEN 'profile' THEN e.author=o.target
      WHEN 'reposts' THEN EXISTS(SELECT FROM sr_marks WHERE person=o.target AND post=e.id AND kind='repost')
      WHEN 'explore' THEN strpos(lower(e.caption||' '||e.name||' '||coalesce(e.handle,'')),o.q)>0
      ELSE true END
 )
 SELECT * FROM entries WHERE (mode<>'following' OR followed) AND (mode<>'saved' OR saved)
  AND (mode<>'reports' OR reports IS NOT NULL)
 ORDER BY CASE WHEN mode='forYou' THEN (followed::int*6+least(likes,12)+least(comments,6)-watched::int*9)
  -extract(epoch FROM (now()-created))/21600
  WHEN mode='explore' THEN (likes*2+comments+views*0.25)/(1+extract(epoch FROM (now()-created))/86400)
  ELSE 0 END DESC,created DESC,id LIMIT 19 OFFSET ${skip}`
 return {person,people,more:rows.length>18,posts:rows.slice(0,18).map(({media,...p})=>p)}
}

async function publish(sql,me,d){
 const caption=clean(d.caption??'',600)
 const ig=d.link?parseURL(d.link):null
 insist(d.link?ig&&!d.path:!!d.path)
 await limit(sql,me,'publish',12,3600)
 const cover=d.cover||null
 if(cover)insist(!ig&&typeof cover==='string'&&cover.length<=48000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(cover))
 if(!ig)await verifyUpload(sql,me,d.path)
 const [row]=await sql`WITH claimed AS (
   UPDATE sr_uploads SET used=true WHERE path=${d.path||null} AND owner_id=${me.id} AND NOT used RETURNING path
 ), inserted AS (
   INSERT INTO sr_posts(author,caption,ig,media,cover)
   SELECT ${me.id},${caption},${ig},(SELECT path FROM claimed),${cover}
   WHERE ${ig}::text IS NOT NULL OR EXISTS(SELECT FROM claimed) RETURNING id
 ), activated AS (
   UPDATE sr_people SET visible=true WHERE id=${me.id} AND EXISTS(SELECT FROM inserted)
 ) SELECT id FROM inserted`
 insist(row,409)
 return row
}
async function network(sql,me,d){
 const target=id(d.target)
 if(d.action==='network'){
  insist(['followers','following','blocked'].includes(d.kind))
  await profile(sql,me,target)
  if(d.kind==='blocked')insist(target===me.id,403)
  const followers=d.kind==='followers'
  const people=await sql`SELECT a.id,a.name,a.avatar,a.handle FROM sr_people a JOIN sr_edges e
   ON a.id=CASE WHEN ${followers} THEN actor ELSE target END
   WHERE (CASE WHEN ${followers} THEN target ELSE actor END)=${target} AND kind=${d.kind==='blocked'?'block':'follow'}
   AND (${d.kind==='blocked'} OR NOT EXISTS(SELECT FROM sr_exclusions WHERE viewer=${me.id} AND excluded=a.id)) ORDER BY a.name LIMIT 200`
  return {people}
 }
 insist(me.id!==target&&typeof d.on==='boolean')
 const kind=d.action
 if(!d.on){
  await sql`DELETE FROM sr_edges WHERE actor=${me.id} AND target=${target} AND kind=${kind}`
  return
 }
 await profile(sql,me,target)
 if(kind==='block'){
  await sql`WITH removed AS (DELETE FROM sr_edges WHERE kind='follow'
   AND ((actor=${me.id} AND target=${target}) OR (actor=${target} AND target=${me.id})))
   INSERT INTO sr_edges VALUES(${me.id},${target},'block') ON CONFLICT DO NOTHING`
 }else{
  await sql`WITH active AS (UPDATE sr_people SET visible=true WHERE id=${me.id})
    INSERT INTO sr_edges VALUES(${me.id},${target},'follow') ON CONFLICT DO NOTHING`
 }
}
export async function community(sql,me,d){
 const a=d.action
 if(a==='init')return {me:await profile(sql,me,me.id),admin:me.role==='admin',batch:!!me.batch}
 if(a==='feed')return feed(sql,me,d)
 if(a==='network')return network(sql,me,d)
 if(a==='media'){
  const p=await available(sql,me,d.post)
  insist(p.media,404)
  return {url:await sign(p.media,'get')}
 }
 if(a==='comments'){
  await available(sql,me,d.post)
  const comments=await sql`SELECT c.id,c.person,c.body,c.created,a.name,a.handle,a.avatar FROM sr_comments c
   JOIN sr_people a ON a.id=c.person WHERE post=${d.post}
   AND NOT EXISTS(SELECT FROM sr_exclusions WHERE viewer=${me.id} AND excluded=c.person)
   ORDER BY c.created DESC LIMIT 100`
  return {comments}
 }
 await limit(sql,me,'write',90)
 if(a==='upload'){
  await cleanup(sql).catch(()=>console.warn('media cleanup deferred'))
  return prepare(sql,me,d)
 }
 if(a==='publish')return publish(sql,me,d)
 if(a==='bio'){
  await sql`UPDATE sr_people SET bio=${clean(d.bio,150)},visible=true WHERE id=${me.id}`
  return
 }
 if(a==='follow'||a==='block')return network(sql,me,d)
 const p=await available(sql,me,d.post)
 const moderate=p.author===me.id||me.role==='admin'
 if(a==='mark'){
  insist(['like','save','watch','repost'].includes(d.kind)&&typeof d.on==='boolean')
  if(d.on){
   await sql`WITH active AS (UPDATE sr_people SET visible=true WHERE id=${me.id} AND ${d.kind==='repost'})
    INSERT INTO sr_marks(person,post,kind) VALUES(${me.id},${p.id},${d.kind}) ON CONFLICT DO NOTHING`
  }else await sql`DELETE FROM sr_marks WHERE person=${me.id} AND post=${p.id} AND kind=${d.kind}`
 }else if(a==='comment'){
  await limit(sql,me,'comment',12)
  await sql`WITH active AS (UPDATE sr_people SET visible=true WHERE id=${me.id})
   INSERT INTO sr_comments(person,post,body) VALUES(${me.id},${p.id},${clean(d.text,360,true)})`
 }else if(a==='removeComment'){
  const rows=await sql`DELETE FROM sr_comments WHERE id=${id(d.comment)} AND post=${p.id} AND (person=${me.id} OR ${moderate}) RETURNING id`
  insist(rows.length,403)
 }else if(a==='report'){
  await sql`INSERT INTO sr_reports(person,post,reason) VALUES(${me.id},${p.id},${clean(d.text,300,true)})
   ON CONFLICT(person,post) DO UPDATE SET reason=excluded.reason`
 }else if(a==='dismiss'){
  insist(me.role==='admin',403)
  await sql`DELETE FROM sr_reports WHERE post=${p.id}`
 }else if(a==='delete'){
  insist(moderate,403)
  await sql`WITH removed AS (DELETE FROM sr_posts WHERE id=${p.id} RETURNING media)
   UPDATE sr_uploads SET used=false WHERE path IN (SELECT media FROM removed)`
  if(p.media){
   try{
    const {del}=await import('@vercel/blob')
    await del(p.media)
   }catch{console.warn('media cleanup deferred')}
  }
 }else insist(false)
}
export default api(community)
