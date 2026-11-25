import {isStudyDay} from './study-calendar';
function fail(message:string,status=400):never{throw Object.assign(new Error(message),{status});}

export function examDate(value:unknown):string|null{
 if(value===null)return null;
 if(!isStudyDay(value))fail('Choose a valid exam date.');
 return value;
}

// The website and chat agent share this record; only supplied fields change.
export async function saveSubjectContext(db:D1Database,userId:string,subjectId:unknown,input:Record<string,unknown>){
 if(typeof subjectId!=='string'||!subjectId||subjectId.length>160)fail('Choose a subject.');
 if(!await db.prepare('SELECT id FROM subjects WHERE id=? AND user_id=?').bind(subjectId,userId).first())fail('This subject could not be found.',404);
 const fields:string[]=[];let exam:string|null=null,syllabus='',weak:string[]=[];
 if(input.exam_date!==undefined){exam=examDate(input.exam_date);fields.push('exam_date');}
 if(input.syllabus!==undefined){if(typeof input.syllabus!=='string'||input.syllabus.length>8000)fail('Use a syllabus of up to 8,000 characters.');syllabus=input.syllabus.trim();fields.push('syllabus');}
 if(input.weak_topics!==undefined){
  if(!Array.isArray(input.weak_topics)||input.weak_topics.length>30)fail('Use up to 30 weak topics.');
  weak=input.weak_topics.map(value=>{if(typeof value!=='string'||!value.trim()||value.length>120)fail('Use a topic name of 1 to 120 characters.');return value.trim();});fields.push('weak_topics');
 }
 if(!fields.length)fail('Supply subject context to save.');
 // Field names come from the fixed allowlist above, never from user input.
 const changes=fields.map(field=>field+'=excluded.'+field).concat('updated=excluded.updated').join(',');
 await db.prepare(`INSERT INTO subject_context (user_id,subject_id,exam_date,syllabus,weak_topics,updated) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM subjects WHERE id=? AND user_id=?) ON CONFLICT(user_id,subject_id) DO UPDATE SET ${changes}`).bind(userId,subjectId,exam,syllabus,JSON.stringify(weak),Math.floor(Date.now()/1000),subjectId,userId).run();
 const saved=await db.prepare('SELECT subject_id,exam_date,syllabus,weak_topics FROM subject_context WHERE user_id=? AND subject_id=? AND EXISTS (SELECT 1 FROM subjects WHERE id=? AND user_id=?)').bind(userId,subjectId,subjectId,userId).first<any>();
 if(!saved)fail('This subject changed. Refresh and try again.',409);
 return {saved:true,subject_id:saved.subject_id,exam_date:saved.exam_date,syllabus:saved.syllabus,weak_topics:JSON.parse(saved.weak_topics)};
}
