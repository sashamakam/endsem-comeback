import assert from 'node:assert/strict';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {Miniflare,Log,LogLevel} from 'miniflare';
import {buildProfileStats,addStudyDays} from '../app/lib/profile-stats.ts';
import {focusDayBuckets,isStudyDay} from '../app/lib/study-calendar.ts';

const checks=[],mark=name=>{checks.push(name);console.log('PASS:',name);};
let seed=19371;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
assert.equal(isStudyDay('2026-02-31'),false);assert.equal(isStudyDay('2024-02-29'),true);assert.equal(isStudyDay('2026-11-05extra'),false);
const base={today:'2026-11-05',days:7,goalMinutes:120,daily:[],sessions:{count:0,finished:0,seconds:0},tasks:{total:0,done:0},subjects:[],recent:[],resources:0};
for(let sample=0;sample<1000;sample++){
 const days=sample%2?7:30,daily=Array.from({length:100},()=>({day:addStudyDays(base.today,-Math.floor(random()*800)),seconds:Math.floor(random()*10000)}));
 const subjects=Array.from({length:1+Math.floor(random()*12)},(_,i)=>({id:String(i),name:'Subject '+i,seconds:1+Math.floor(random()*10000)}));
 const stats=buildProfileStats({...base,days,daily,subjects});
 assert.equal(stats.totals.seconds,daily.reduce((n,d)=>n+d.seconds,0));
 assert.equal(stats.period.seconds,stats.chart.reduce((n,d)=>n+d.seconds,0));
 assert.equal(stats.period.seconds,daily.filter(d=>d.day>=stats.period.from&&d.day<=base.today).reduce((n,d)=>n+d.seconds,0));
 assert.equal(stats.subjects.reduce((n,s)=>n+s.share,0),100);
 assert.equal(stats.chart.length,days);assert.equal(stats.chart.at(-1).day,base.today);
 assert.ok(stats.totals.current_streak<=stats.totals.longest_streak);
}
mark('1,000 randomized analytics datasets: totals, chart windows, duplicates, history, streak invariants and percentages');
const zones=['UTC','Asia/Kolkata','America/New_York','Europe/London','Pacific/Auckland','Pacific/Kiritimati'];
for(const zone of zones){const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});for(const date of ['2026-11-05T18:29:50Z','2026-03-08T06:59:50Z','2026-11-01T05:59:50Z','2026-12-31T23:59:50Z','2024-02-29T23:59:50Z'])for(let offset=-20;offset<=20;offset+=4){
 const start=Date.parse(date)/1000+offset,seconds=1+Math.floor(random()*45),expected={};for(let i=0;i<seconds;i++){const day=fmt.format(new Date((start+i)*1000));expected[day]=(expected[day]||0)+1;}assert.deepEqual(focusDayBuckets(start,seconds,zone),expected);
}}
mark('330 timezone/midnight/DST/leap-day credit simulations agree with a per-second reference');
await mkdir('outputs',{recursive:true});
// This isolated test worker is never deployed. Only it accepts synthetic users and time.
const entry=`import {handleStudyRequest} from './app/lib/study-service';import {getAdminStats,isSiteAdmin} from './app/lib/site-admin';export default {async fetch(req,env){qaClock=Number(req.headers.get('x-test-time')||Math.floor(Date.now()/1000));const id=req.headers.get('x-test-user');const user=id?{userId:id,fullName:'QA Student',email:id+'@example.invalid',displayName:'QA'}:null;if(new URL(req.url).pathname==='/api/test-admin'){return isSiteAdmin(user)?Response.json(await getAdminStats(env.DB)):new Response(null,{status:404});}return handleStudyRequest(req,user)}}`;
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'ts'},write:false,bundle:true,format:'esm',platform:'browser',external:['cloudflare:workers']});
await writeFile('outputs/release-test-worker.mjs',`let qaClock=0;\n`+bundle.outputFiles[0].text.replaceAll('Date.now()', '(qaClock * 1000)'));
const mf=new Miniflare({modules:true,scriptPath:'outputs/release-test-worker.mjs',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{ADMIN_EMAIL:'owner@example.invalid'},log:new Log(LogLevel.NONE)});
const origin='http://release.test';let tick=Date.parse('2026-11-05T18:29:50Z')/1000;
const timings=[];
try{
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort())for(const sql of (await readFile('drizzle/'+name,'utf8')).split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run();
 async function call(path,method='GET',body,user='owner',extra={}){
  const start=performance.now();const raw=body instanceof Uint8Array;
  const r=await mf.dispatchFetch(origin+'/api/'+path,{method,headers:{...(user?{'x-test-user':user}:{}),'x-test-time':String(tick),'content-type':raw?'application/pdf':'application/json',...extra},body:body===undefined?undefined:raw?body:JSON.stringify(body)});
  timings.push(performance.now()-start);const type=r.headers.get('content-type')||'';
  return {status:r.status,data:type.includes('json')?await r.json():await r.text()};
 }
 async function ok(...args){const r=await call(...args);assert.equal(r.status,200,JSON.stringify({path:args[0],...r}));return r.data;}
 assert.equal((await call('state','GET',undefined,null)).status,401);
 assert.equal((await call('profile','PATCH',{},'owner',{origin:'https://untrusted.invalid'})).status,403);
 for(const body of [null,[],false,'bad'])assert.equal((await call('profile','PATCH',body)).status,400);
 for(const day of ['2026-02-31','2026-13-01','2026-11-05extra'])assert.equal((await call('tasks','POST',{title:'Bad date',day,minutes:25})).status,400);
 assert.equal((await call('tasks','POST',{title:'Bad list',day:base.today,minutes:25,checklist:[null]})).status,400);
 assert.equal((await call('tasks','POST',{title:'Bad list',day:base.today,minutes:25,checklist:{}})).status,400);
 for(const minutes of [0,-1,121,1.5])assert.equal((await call('focus','POST',{action:'start',minutes})).status,400);
 mark('anonymous access, cross-origin writes, malformed forms, invalid dates and invalid checklists rejected');
 await ok('profile','PATCH',{name:'QA Owner',timezone:'Asia/Kolkata'});
 await ok('subjects','POST',{name:'Digital logic'});let state=await ok('state');const subject=state.subjects[0].id;
 await ok('tasks','POST',{title:'Revise counters',day:base.today,minutes:25,subject_id:subject,checklist:[{id:'step',text:'Solve a problem',done:false}]});
 state=await ok('state');const task=state.tasks[0].id;
 await ok('tasks/'+task,'PATCH',{done:true});await ok('tasks/'+task,'PATCH',{done:false});
 await ok('exam-schedule/'+subject,'PATCH',{exam_date:'2026-11-15'});
 assert.equal((await call('exam-schedule/'+subject,'PATCH',{exam_date:'2026-02-31'})).status,400);
 assert.equal((await ok('state')).subjects[0].exam_date,'2026-11-15');
 for(const [path,body] of [['tasks/'+task,{done:true}],['subjects/'+subject,{name:'Wrong owner'}],['exam-schedule/'+subject,{exam_date:'2026-11-20'}]])assert.equal((await call(path,'PATCH',body,'other')).status,404);
 assert.equal((await call('tasks','POST',{title:'Wrong subject',day:base.today,subject_id:subject,minutes:25},'other')).status,404);
 assert.equal((await ok('state','GET',undefined,'other')).tasks.length,0);
 mark('subject/task/checklist/exam persistence and separate-account ownership');
 await ok('tasks','POST',{title:'Read notes',day:base.today,subject_id:subject});
 const untimed = (await ok('state')).tasks.find(t=>t.title==='Read notes');
 assert.equal(untimed.time,'');
 assert.equal(untimed.minutes,null);
 const untimedPath = 'tasks/'+untimed.id;
 await ok(untimedPath,'PATCH',{time:'14:30',minutes:35});
 await ok(untimedPath,'PATCH',{done:true});
 const scheduled = (await ok('state')).tasks.find(t=>t.id===untimed.id);
 assert.equal(scheduled.time,'14:30');
 assert.equal(scheduled.minutes,35);
 await ok(untimedPath,'PATCH',{time:'',minutes:null});
 const cleared = (await ok('state')).tasks.find(t=>t.id===untimed.id);
 assert.equal(cleared.time,'');
 assert.equal(cleared.minutes,null);
 await ok(untimedPath,'DELETE');
 mark('task scheduling fields stay unset unless provided and can be cleared');
 const starts=await Promise.all(Array.from({length:50},()=>ok('focus','POST',{action:'start',minutes:25,task_id:task,subject_id:'ignored'})));
 const session=starts[0].session;assert.ok(session);assert.equal(new Set(starts.map(s=>s.session.id)).size,1);assert.equal(session.subject_id,subject);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id='owner'").first()).n,1);
 tick+=20;const hearts=await Promise.all(Array.from({length:50},()=>ok('focus','POST',{action:'heartbeat',id:session.id})));
 state=await ok('state');assert.equal(state.session.seconds,20);assert.deepEqual(state.focus.map(d=>({day:d.day,seconds:d.seconds})).sort((a,b)=>a.day.localeCompare(b.day)),[{day:'2026-11-05',seconds:10},{day:'2026-11-06',seconds:10}]);
 await ok('focus','POST',{action:'pause',id:session.id});tick+=120;await ok('focus','POST',{action:'heartbeat',id:session.id});assert.equal((await ok('state')).session.seconds,20);
 await ok('focus','POST',{action:'resume',id:session.id});tick+=10;await ok('focus','POST',{action:'finish',id:session.id});await ok('focus','POST',{action:'finish',id:session.id});state=await ok('state');assert.equal(state.session,null);assert.equal(state.tasks[0].focus_seconds,30);assert.equal(state.subjects[0].focus_seconds,30);assert.equal(state.focus.reduce((n,d)=>n+d.seconds,0),30);
 const stats=await ok('profile-stats?days=7');assert.equal(stats.totals.seconds,30);assert.equal(stats.chart.reduce((n,d)=>n+d.seconds,0),30);assert.equal(stats.subjects[0].seconds,30);assert.equal(stats.totals.sessions,1);assert.match((await ok('profile-export')),/2026-11-05,10/);
 mark('50 duplicate starts and 50 concurrent heartbeats: one session, no double credit, midnight split, pause/resume/finish and chart conservation');
 let s=(await ok('focus','POST',{action:'start',minutes:1})).session;tick+=600;await ok('focus','POST',{action:'heartbeat',id:s.id});assert.equal((await ok('state')).session.seconds,45);tick+=20;await ok('focus','POST',{action:'heartbeat',id:s.id});assert.equal((await ok('state')).session,null);assert.equal((await ok('profile-stats')).totals.seconds,90);
 mark('offline gap capped at 45 seconds and target duration cannot be exceeded');
 await ok('profile','PATCH',{name:'QA Other'},'other');
 assert.equal((await call('leaderboard','PATCH',{hidden:'true'})).status,400);
 assert.equal((await call('leaderboard','PATCH',{hidden:true},null)).status,401);
 for (const range of ['today','week']) assert.equal((await ok('leaderboard?range='+range)).rows[0].self,true);
 await ok('leaderboard','PATCH',{hidden:true});
 await ok('profile','PATCH',{name:'QA Owner'});
 assert.equal((await ok('state')).profile.leaderboard_hidden,1);
 for (const range of ['today','week']) {
  const path='leaderboard?range='+range;
  assert.deepEqual(await ok(path),{rows:[{name:'QA Other',seconds:0,rank:1,self:false}],total:1});
  assert.deepEqual(await ok(path,'GET',undefined,'other'),{rows:[{name:'QA Other',seconds:0,rank:1,self:true}],total:1});
 }
 assert.equal((await ok('profile-stats')).totals.seconds,90);
 assert.equal((await call('test-admin','GET',undefined,null)).status,404);
 assert.equal((await call('test-admin','GET',undefined,'other')).status,404);
 assert.deepEqual(await ok('test-admin'),{accounts:2,onboarded:2,ranked:1,recent_focus:1});
 await ok('leaderboard','PATCH',{hidden:false});
 assert.equal((await ok('leaderboard')).rows[0].self,true);
 assert.equal((await ok('test-admin')).ranked,2);
 mark('leaderboard opt-out survives profile edits, removes rank in both ranges, preserves focus, and can be reversed; admin aggregates are owner-only');
 const pdf=new TextEncoder().encode('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF');
 const uploadId=crypto.randomUUID(),headers={'x-upload-id':uploadId,'x-file-name':encodeURIComponent('QA notes.pdf'),'x-file-size':String(pdf.length),'x-subject-id':subject,'x-resource-kind':'study'};
 await Promise.all(Array.from({length:4},()=>ok('resources/upload','POST',pdf,'owner',headers)));
 state=await ok('state');assert.equal(state.resources.length,1);assert.equal(state.resources[0].id,uploadId);
 assert.equal((await call('resources/'+uploadId+'/file','GET',undefined,'other')).status,404);
 assert.equal((await ok('resources/'+uploadId+'/file')).slice(0,5),'%PDF-');
 assert.equal((await call('resources/upload','POST',new TextEncoder().encode('not a pdf'),'owner',{...headers,'x-upload-id':crypto.randomUUID(),'x-file-size':'9'})).status,400);
 assert.equal((await call('resources/upload','POST',pdf,'owner',{...headers,'x-upload-id':crypto.randomUUID(),'x-file-size':String(21*1024*1024)})).status,400);
 assert.equal((await call('resources/upload','POST',pdf,'other',{...headers,'x-upload-id':crypto.randomUUID()})).status,404);
 assert.equal((await call('resources/upload','POST',pdf,'owner',{...headers,'x-file-name':'different.pdf'})).status,409);
 assert.equal((await mf.getR2Bucket('BUCKET')).list? (await (await mf.getR2Bucket('BUCKET')).list()).objects.length:0,1);
 mark('streaming PDF uploads, simultaneous retry deduplication, validation, private download and losing-object cleanup');
 const resourcePath = 'resources/' + uploadId;
 const original = state.resources[0];
 const newName = "Révision — Unit 2 (Sasha's notes)";
 assert.equal((await call(resourcePath, 'PATCH', {name:newName}, 'other')).status, 404);
 assert.equal((await call(resourcePath, 'PATCH', {name:'   '})).status, 400);
 await ok(resourcePath, 'PATCH', {name:`  ${newName}  `});
 assert.deepEqual((await ok('state')).resources, [{...original,name:newName}]);
 const renamedDownload = await mf.dispatchFetch(origin+'/api/'+resourcePath+'/file', {
  headers:{'x-test-user':'owner','x-test-time':String(tick)}
 });
 assert.equal(renamedDownload.status, 200);
 const filename = renamedDownload.headers.get('content-disposition').split("filename*=UTF-8''")[1];
 assert.equal(decodeURIComponent(filename), newName+'.pdf');
 assert.deepEqual(new Uint8Array(await renamedDownload.arrayBuffer()), pdf);
 mark('PDF rename persists for the owner, preserves file bytes, and updates the Unicode download name');
 const batchIds=Array.from({length:100},()=>crypto.randomUUID()),foreignId=crypto.randomUUID();
 const r2=await mf.getR2Bucket('BUCKET');
 for(const [index,rid] of [...batchIds,foreignId].entries()){
  const owner=rid===foreignId?'other':'owner',key=owner+'/'+rid+'.pdf';
  await r2.put(key,pdf);await db.prepare('INSERT INTO resources (id,user_id,subject_id,name,kind,size,key,created) VALUES (?,?,?,?,?,?,?,?)').bind(rid,owner,subject,'Batch '+index+'.pdf','study',pdf.length,key,tick).run();
 }
 for(const ids of [[],Array(101).fill(batchIds[0]),[null]])assert.equal((await call('resources/delete','POST',{ids})).status,400);
 assert.equal((await call('resources/delete','POST',{ids:[batchIds[0],foreignId]})).status,404);
 assert.ok(await r2.head('owner/'+batchIds[0]+'.pdf'));
 assert.equal((await call('resources/delete','POST',{ids:[batchIds[0]]},'other')).status,404);
 const removed=await ok('resources/delete','POST',{ids:batchIds});assert.equal(removed.deleted_ids.length,100);
 assert.equal((await ok('state')).resources.length,1);assert.ok(await r2.head('other/'+foreignId+'.pdf'));
 assert.equal((await r2.list()).objects.length,2);
 mark('100-PDF bulk deletion: bounded SQL, owner validation before deletion, unselected/foreign files preserved, all selected objects and metadata removed');

 const users=Array.from({length:50},(_,i)=>'load-'+String(i).padStart(2,'0'));const loadStart=performance.now();
 await Promise.all(users.map(async(user,i)=>{
  await ok('profile','PATCH',{name:'QA Student '+i,timezone:'Asia/Kolkata'},user);
  await ok('subjects','POST',{name:'Subject '+i},user);
  const own=await ok('state','GET',undefined,user);assert.equal(own.subjects.length,1);assert.equal(own.resources.length,0);assert.equal(own.tasks.length,0);
  await ok('tasks','POST',{title:'Task '+i,day:base.today,minutes:25,subject_id:own.subjects[0].id},user);
  await ok('focus','POST',{action:'start',minutes:25,subject_id:own.subjects[0].id},user);
 }));
 tick+=15;await Promise.all(users.map(async(user)=>{const own=await ok('state','GET',undefined,user);assert.equal(own.tasks.length,1);const sid=own.session.id;await ok('focus','POST',{action:'heartbeat',id:sid},user);const stats=await ok('profile-stats?days=30','GET',undefined,user);assert.equal(stats.totals.seconds,15);assert.equal(stats.chart.reduce((n,d)=>n+d.seconds,0),15);assert.equal(stats.subjects.length,1);const board=await ok('leaderboard?range=today','GET',undefined,user);assert.equal(board.rows.filter(r=>r.self).length,1);assert.ok(board.rows.every(row=>Object.keys(row).sort().join(',')==='name,rank,seconds,self'));await ok('focus','POST',{action:'finish',id:sid},user);}));
 const loadMs=performance.now()-loadStart;mark('50 simultaneous synthetic users: plans, focus, profile charts, ranking and account isolation');
 await ok('resources/'+uploadId,'DELETE');assert.equal((await ok('state')).resources.length,0);await ok('subjects/'+subject,'DELETE');assert.equal((await ok('state')).tasks.length,0);assert.equal((await ok('profile-stats')).totals.seconds,90);
 mark('deletion cleans up owned resources/tasks while preserving focus history');
 const sorted=timings.slice().sort((a,b)=>a-b);const report={checks,requests:timings.length,status:'passed',syntheticUsers:50,localLoadDurationMs:Math.round(loadMs),localRequestLatencyMs:{median:Math.round(sorted[Math.floor(sorted.length*.5)]),p95:Math.round(sorted[Math.floor(sorted.length*.95)]),max:Math.round(sorted.at(-1))},limit:'Local Miniflare/D1/R2 simulation. This does not measure production quotas, network latency or real-device concurrency.'};
 await writeFile('outputs/release-audit.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await mf.dispose();}
