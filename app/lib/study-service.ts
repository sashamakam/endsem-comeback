import type { ChatGPTUser } from '../chatgpt-auth';
import { env } from 'cloudflare:workers';
import { buildProfileStats } from './profile-stats';
import { storePdfUpload } from './pdf-upload';
import { saveSubjectContext } from './subject-context';
import { deleteResources } from './resource-delete';
import { isStudyDay, studyDay as dayKey, focusDayBuckets } from './study-calendar';
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
function fail(message:string,status=400):never{throw Object.assign(new Error(message),{status});}
const id=()=>crypto.randomUUID();
const now=()=>Math.floor(Date.now()/1000);
const str=(x:unknown,max=160)=>typeof x==='string'?x.trim().slice(0,max):'';
function validDay(x:unknown){if(!isStudyDay(x))fail('Choose a valid date.');return x;}
export async function handleStudyRequest(req:Request,user:ChatGPTUser|null){
 try{
  if(!user)return json({error:'Sign in to save your study space.'},401);
  if(!env.DB||!env.BUCKET)return json({error:'Your study space is getting ready. Please try again shortly.'},503);
  const db=env.DB,bucket=env.BUCKET,uid=user.userId;
  const url=new URL(req.url),path=url.pathname.replace(/^\/api\//,'').split('/'),method=req.method;
  if(method!=='GET'&&req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return json({error:'Request origin is not allowed.'},403);
  const rawUpload=path[0]==='resources'&&path[1]==='upload'&&method==='POST';
  // An owned subject already has a profile; uploading does not need to load or rewrite it.
  if(rawUpload)return json(await storePdfUpload(req,uid,db,bucket));
  await db.prepare('INSERT INTO profiles (id,name,created) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING').bind(uid,user.fullName?.split(' ')[0]||'Student '+uid.slice(-4),now()).run();
  const profile:any=await db.prepare('SELECT * FROM profiles WHERE id=?').bind(uid).first();
  const owned=async(table:string,item:string)=>{const row=await db.prepare(`SELECT * FROM ${table} WHERE id=? AND user_id=?`).bind(item,uid).first();if(!row)fail('This item could not be found.',404);return row as any;};
  const checkSubject=async(s:unknown)=>{if(s)await owned('subjects',str(s));return str(s)||null;};
  let data:any={};
  if(!rawUpload&&!['GET','DELETE'].includes(method)&&!req.headers.get('content-type')?.includes('multipart/form-data')){if(Number(req.headers.get('content-length')||0)>50000)fail('This request is too large.');const raw=await req.text();if(raw.length>50000)fail('This request is too large.');try{data=JSON.parse(raw);}catch{fail('Please send valid form data.');}if(!data||typeof data!=='object'||Array.isArray(data))fail('Please send valid form data.');}
  if(path[0]==='state'&&method==='GET'){
   const results=await db.batch([
    db.prepare('SELECT subjects.*,ctx.exam_date,COALESCE((SELECT SUM(seconds) FROM sessions WHERE sessions.user_id=subjects.user_id AND sessions.subject_id=subjects.id),0) AS focus_seconds FROM subjects LEFT JOIN subject_context ctx ON ctx.subject_id=subjects.id AND ctx.user_id=subjects.user_id WHERE subjects.user_id=? ORDER BY subjects.created').bind(uid),
    db.prepare('SELECT tasks.*,COALESCE((SELECT SUM(seconds) FROM sessions WHERE sessions.user_id=tasks.user_id AND sessions.task_id=tasks.id),0) AS focus_seconds FROM tasks WHERE user_id=? ORDER BY day,time,created').bind(uid),
    db.prepare('SELECT id,subject_id,name,kind,size,created FROM resources WHERE user_id=? ORDER BY created DESC').bind(uid),
    db.prepare('SELECT day,seconds FROM focus_daily WHERE user_id=? ORDER BY day DESC LIMIT 370').bind(uid),
    db.prepare("SELECT * FROM sessions WHERE user_id=? AND status IN ('running','paused') ORDER BY created DESC LIMIT 1").bind(uid),
   ]);
   return json({profile,subjects:results[0].results,tasks:results[1].results.map((t:any)=>({...t,minutes:t.minutes===0?null:t.minutes,checklist:JSON.parse(t.checklist)})),resources:results[2].results,focus:results[3].results,session:results[4].results[0]||null,today:dayKey(now(),profile.timezone),server_now:now()});
  }
  if(path[0]==='profile-stats'&&method==='GET'){
   const days=url.searchParams.get('days')==='30'?30:7;
   const [daily,sessions,tasks,subjects,recent,resources]=await db.batch([
    db.prepare('SELECT day,seconds FROM focus_daily WHERE user_id=? ORDER BY day').bind(uid),
    db.prepare("SELECT COUNT(*) AS count,COALESCE(SUM(CASE WHEN status='finished' THEN 1 ELSE 0 END),0) AS finished,COALESCE(SUM(seconds),0) AS seconds FROM sessions WHERE user_id=? AND seconds>0").bind(uid),
    db.prepare('SELECT COUNT(*) AS total,COALESCE(SUM(done),0) AS done FROM tasks WHERE user_id=?').bind(uid),
    db.prepare("SELECT CASE WHEN sub.id IS NULL THEN NULL ELSE sub.id END AS id,CASE WHEN s.subject_id IS NULL THEN 'General study' WHEN sub.id IS NULL THEN 'Archived subjects' ELSE sub.name END AS name,SUM(s.seconds) AS seconds FROM sessions s LEFT JOIN subjects sub ON sub.id=s.subject_id AND sub.user_id=s.user_id WHERE s.user_id=? AND s.seconds>0 GROUP BY CASE WHEN s.subject_id IS NULL THEN '' WHEN sub.id IS NULL THEN 'archived' ELSE sub.id END ORDER BY seconds DESC").bind(uid),
    db.prepare("SELECT s.id,s.created,s.last_tick,s.seconds,s.status,COALESCE(sub.name,CASE WHEN s.subject_id IS NULL THEN 'General study' ELSE 'Archived subject' END) AS subject_name,t.title AS task_title FROM sessions s LEFT JOIN subjects sub ON sub.id=s.subject_id AND sub.user_id=s.user_id LEFT JOIN tasks t ON t.id=s.task_id AND t.user_id=s.user_id WHERE s.user_id=? AND s.seconds>0 ORDER BY s.created DESC,s.id DESC LIMIT 6").bind(uid),
    db.prepare('SELECT COUNT(*) AS count FROM resources WHERE user_id=?').bind(uid),
   ]);
   return json(buildProfileStats({today:dayKey(now(),profile.timezone),days,goalMinutes:profile.goal,daily:daily.results as any,sessions:sessions.results[0] as any,tasks:tasks.results[0] as any,subjects:subjects.results as any,recent:recent.results as Record<string,unknown>[],resources:Number((resources.results[0] as any)?.count||0)}));
  }
  if(path[0]==='profile-export'&&method==='GET'){
   const rows=await db.prepare('SELECT day,seconds FROM focus_daily WHERE user_id=? ORDER BY day').bind(uid).all();
   const csv='date,focus_seconds,focus_hours\r\n'+rows.results.map((r:any)=>`${r.day},${r.seconds},${(r.seconds/3600).toFixed(4)}`).join('\r\n');
   return new Response(csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="endsem-focus-log.csv"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(path[0]==='profile'&&method==='PATCH'){
   const name=data.name===undefined?profile.name:typeof data.name==='string'?data.name.trim():'';if(!name||name.length>40||/[\u0000-\u001f\u007f]/.test(name))fail('Enter a name between 1 and 40 characters.');
   const tz=str(data.timezone||profile.timezone,80);try{new Intl.DateTimeFormat('en',{timeZone:tz}).format();}catch{fail('Choose a valid time zone.');}
   const goal=Math.round(Number(data.goal??profile.goal));if(!Number.isFinite(goal)||goal<15||goal>720)fail('Choose a daily goal between 15 and 720 minutes.');
   await db.prepare('UPDATE profiles SET name=?,timezone=?,goal=?,onboarded=? WHERE id=?').bind(name,tz,goal,data.name===undefined?profile.onboarded:1,uid).run();return json({ok:true});
  }
  if(path[0]==='exam-schedule'&&path[1]&&method==='PATCH'){
   if(!Object.prototype.hasOwnProperty.call(data,'exam_date')||Object.keys(data).some(key=>key!=='exam_date'))fail('Supply an exam date or clear it.');
   return json(await saveSubjectContext(db,uid,path[1],{exam_date:data.exam_date}));
  }
  if(path[0]==='subjects'){
   if(method==='POST'){
    const name=str(data.name,60);if(!name)fail('Give your subject a name.');
    const colors=['sage','lilac','peach','blue','yellow'],color=colors.includes(data.color)?data.color:'sage';
    await db.prepare('INSERT INTO subjects (id,user_id,name,color,icon,created) VALUES (?,?,?,?,?,?)').bind(id(),uid,name,color,['book','code','flask','calculator','globe','pen'].includes(data.icon)?data.icon:'book',now()).run();return json({ok:true});
   }
   if(method==='PATCH'){
    const s=await owned('subjects',path[1]);if(!str(data.name,60))fail('Give your subject a name.');await db.prepare('UPDATE subjects SET name=? WHERE id=? AND user_id=?').bind(str(data.name,60),s.id,uid).run();return json({ok:true});
   }
   if(method==='DELETE'){
    await owned('subjects',path[1]);const files=await db.prepare('SELECT key FROM resources WHERE subject_id=? AND user_id=?').bind(path[1],uid).all();
    for(const f of files.results)await bucket.delete(String(f.key));
    await db.batch([db.prepare('DELETE FROM resources WHERE subject_id=? AND user_id=?').bind(path[1],uid),db.prepare('DELETE FROM tasks WHERE subject_id=? AND user_id=?').bind(path[1],uid),db.prepare('DELETE FROM subject_context WHERE subject_id=? AND user_id=?').bind(path[1],uid),db.prepare('DELETE FROM learning_progress WHERE subject_id=? AND user_id=?').bind(path[1],uid),db.prepare('DELETE FROM subjects WHERE id=? AND user_id=?').bind(path[1],uid)]);return json({ok:true});
   }
  }
  if(path[0]==='tasks'){
   if(method==='POST'||method==='PATCH'){
    const old:any=method==='PATCH'?await owned('tasks',path[1]):{};
    const title=str(data.title??old.title,180);if(!title)fail('What would you like to study?');
    const day=validDay(data.day??old.day),time=str(data.time??old.time??'',5);
    if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail('Choose a valid start time.');
    // Zero represents an unset duration in the existing non-null database column.
    const requestedMinutes = data.minutes === undefined ? old.minutes || null : data.minutes;
    const minutes = requestedMinutes === null ? 0 : Number(requestedMinutes);
    if (requestedMinutes !== null && (!Number.isInteger(minutes) || minutes < 5 || minutes > 600)) {
     fail('Choose a duration from 5 to 600 minutes.');
    }
    const subject=await checkSubject(data.subject_id===undefined?old.subject_id:data.subject_id);
    const list=data.checklist??(old.checklist?JSON.parse(old.checklist):[]);
    if(!Array.isArray(list)||list.length>30)fail('Use up to 30 checklist items.');if(list.some((item:any)=>!item||typeof item!=='object'||Array.isArray(item)||typeof item.text!=='string'))fail('Each checklist item needs text.');
    const checklist=JSON.stringify(list.map((x:any)=>({id:str(x.id,80)||id(),text:str(x.text,200),done:!!x.done})).filter((x:any)=>x.text));
    if(method==='POST')await db.prepare('INSERT INTO tasks (id,user_id,subject_id,title,day,time,minutes,done,checklist,created) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id(),uid,subject,title,day,time,minutes,0,checklist,now()).run();
    else await db.prepare('UPDATE tasks SET subject_id=?,title=?,day=?,time=?,minutes=?,done=?,checklist=? WHERE id=? AND user_id=?').bind(subject,title,day,time,minutes,Number(data.done===undefined?!!old.done:!!data.done),checklist,old.id,uid).run();
    return json({ok:true});
   }
   if(method==='DELETE'){await owned('tasks',path[1]);await db.prepare('DELETE FROM tasks WHERE id=? AND user_id=?').bind(path[1],uid).run();return json({ok:true});}
  }
  if(path[0]==='resources'){
   if(path[1]==='delete'&&method==='POST')return json(await deleteResources(db,bucket,uid,data));
   if (method === 'PATCH' && path.length === 2 && path[1]) {
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    if (!name || name.length > 180 || /[\u0000-\u001f\u007f-\u009f]/.test(name)) {
     fail('Enter a PDF name from 1 to 180 characters without control characters.');
    }
    const renamed = await db.prepare('UPDATE resources SET name=? WHERE id=? AND user_id=? RETURNING id')
     .bind(name, path[1], uid).first();
    if (!renamed) fail('This item could not be found.', 404);
    return json({ok:true});
   }
   if(method==='POST'){
    if(Number(req.headers.get('content-length')||0)>21*1024*1024)fail('Please choose a PDF smaller than 20 MB.');
    const form=await req.formData(),file=form.get('file');
    if(!(file instanceof File)||file.size===0||file.size>20*1024*1024)fail('Choose a PDF between 1 byte and 20 MB.');
    if(!file.name.toLowerCase().endsWith('.pdf')||await file.slice(0,5).text()!=='%PDF-')fail('This file does not appear to be a valid PDF.');
    const subject=await checkSubject(form.get('subject_id'));if(!subject)fail('Choose a subject first.');
    const kind=form.get('kind')==='pyq'?'pyq':'study',rid=id(),key=`${uid}/${rid}.pdf`;
    await bucket.put(key,file.stream(),{httpMetadata:{contentType:'application/pdf'}});
    try{await db.prepare('INSERT INTO resources (id,user_id,subject_id,name,kind,size,key,created) VALUES (?,?,?,?,?,?,?,?)').bind(rid,uid,subject,str(file.name,180),kind,file.size,key,now()).run();}catch(e){await bucket.delete(key);throw e;}
    return json({ok:true});
   }
   const file:any=await owned('resources',path[1]);
   if(method==='GET'&&path[2]==='file'){
    const object=await bucket.get(file.key);if(!object)fail('This file is no longer available.',404);
    const name = String(file.name).replace(/[\\/]/g, '_').toWellFormed();
    const filename = /\.pdf$/i.test(name) ? name : name + '.pdf';
    const fallback = filename.replace(/[^a-zA-Z0-9._ -]/g, '_');
    const encoded = encodeURIComponent(filename).replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase());
    return new Response(object.body,{headers:{'Content-Type':'application/pdf','Content-Disposition':`inline; filename="${fallback}"; filename*=UTF-8''${encoded}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
   }
   if(method==='DELETE'){await bucket.delete(file.key);await db.prepare('DELETE FROM resources WHERE id=? AND user_id=?').bind(file.id,uid).run();return json({ok:true});}
  }
  if(path[0]==='focus'){
   let s:any=await db.prepare("SELECT * FROM sessions WHERE user_id=? AND status IN ('running','paused') ORDER BY created DESC LIMIT 1").bind(uid).first();
   const tick=now();
   if(method==='POST'&&data.action==='start'){
    if(s)return json({session:s});
    const minutes=Number(data.minutes??25);if(!Number.isInteger(minutes)||minutes<1||minutes>120)fail('Choose a focus session from 1 to 120 whole minutes.');const target=minutes*60;
    const task=data.task_id?await owned('tasks',str(data.task_id)):null;
    const subjectId=await checkSubject(task?task.subject_id:data.subject_id);
    const sid=id();await db.prepare('INSERT INTO sessions (id,user_id,subject_id,task_id,status,target,seconds,last_tick,created) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(sid,uid,subjectId,task?.id||null,'running',target,0,tick,tick).run();
    return json({session:await db.prepare("SELECT * FROM sessions WHERE user_id=? AND status IN ('running','paused') ORDER BY created DESC LIMIT 1").bind(uid).first()});
   }
   if(method==='POST'&&s){
    if(data.id!==s.id)fail('The active session changed. Please refresh.',409);
    const action=data.action;if(!['heartbeat','pause','resume','finish'].includes(action))fail('Unknown focus action.');
    const seconds=s.status==='running'?Math.max(0,Math.min(tick-s.last_tick,45,s.target-s.seconds)):0;
    const total=s.seconds+seconds,status=action==='finish'||total>=s.target?'finished':action==='pause'?'paused':action==='resume'?'running':s.status;
    const buckets=focusDayBuckets(s.last_tick,seconds,profile.timezone);
    const statements=Object.entries(buckets).map(([d,n])=>db.prepare('INSERT INTO focus_daily (user_id,day,seconds) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM sessions WHERE id=? AND last_tick=? AND seconds=? AND status=?) ON CONFLICT(user_id,day) DO UPDATE SET seconds=seconds+excluded.seconds').bind(uid,d,n,s.id,s.last_tick,s.seconds,s.status));
    statements.push(db.prepare('UPDATE sessions SET status=?,seconds=?,last_tick=? WHERE id=? AND user_id=? AND last_tick=? AND seconds=? AND status=?').bind(status,total,Math.max(tick,s.last_tick),s.id,uid,s.last_tick,s.seconds,s.status));
    await db.batch(statements);
    return json({session:await db.prepare('SELECT * FROM sessions WHERE id=? AND user_id=?').bind(s.id,uid).first()});
   }
   return json({session:null});
  }
  if(path[0]==='leaderboard'&&path.length===1&&method==='PATCH'){
   if(typeof data.hidden!=='boolean')fail('Choose whether to hide from the leaderboard.');
   await db.prepare('UPDATE profiles SET leaderboard_hidden=? WHERE id=?').bind(Number(data.hidden),uid).run();
   return json({ok:true});
  }
  if(path[0]==='leaderboard'&&method==='GET'){
   const range=url.searchParams.get('range')==='today'?'today':'week',today=dayKey(now(),profile.timezone);
   const from=range==='today'?today:new Date(Date.parse(today+'T12:00:00Z')-6*86400000).toISOString().slice(0,10);
   // Filter hidden profiles before calculating ranks or the participant count.
   // Include the caller's actual rank even when they are outside the first 100 rows.
   const rows=await db.prepare('WITH totals AS (SELECT p.id,p.name,p.created,COALESCE(SUM(f.seconds),0) AS seconds FROM profiles p LEFT JOIN focus_daily f ON f.user_id=p.id AND f.day>=? AND f.day<=? WHERE p.onboarded=1 AND p.leaderboard_hidden=0 GROUP BY p.id,p.name,p.created), ranked AS (SELECT id,name,seconds,ROW_NUMBER() OVER (ORDER BY seconds DESC,created ASC,id ASC) AS rank,COUNT(*) OVER () AS total FROM totals) SELECT * FROM ranked WHERE rank<=100 OR id=? ORDER BY rank').bind(from,today,uid).all();
   return json({rows:rows.results.map((x:any)=>({name:x.name,seconds:x.seconds,rank:x.rank,self:x.id===uid})),total:Number((rows.results[0] as any)?.total||0)});
  }
  return json({error:'This action could not be found.'},404);
 }catch(e:any){console.error('Study API:',e.message);return json({error:e.status?e.message:'Something went wrong. Your saved work is safe; please try again.'},e.status||500);}
}
