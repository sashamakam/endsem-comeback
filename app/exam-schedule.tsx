'use client';
import React,{useState} from 'react';
import {ArrowUpRight,BookOpen,CalendarDays,Check,ChevronRight,Plus} from 'lucide-react';

export type ExamSubject={id:string;name:string;color:string;exam_date:string|null};
const displayDate=(date:string,options:Intl.DateTimeFormatOptions)=>new Date(date+'T12:00:00Z').toLocaleDateString('en',{...options,timeZone:'UTC'});
export const daysUntil=(date:string,today:string)=>Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000);
export const examCountdown=(date:string,today:string)=>{const days=daysUntil(date,today);return days===0?'Today':days===1?'Tomorrow':days>1?`In ${days} days`:days===-1?'Yesterday':`${-days} days ago`;};
export const upcomingExams=(subjects:ExamSubject[],today:string)=>subjects.filter(s=>s.exam_date&&s.exam_date>=today).sort((a,b)=>a.exam_date!.localeCompare(b.exam_date!)||a.name.localeCompare(b.name));

export default function ExamSchedule({subjects,today,onEdit,onCreateSubject}:{subjects:ExamSubject[];today:string;onEdit:(id:string)=>void;onCreateSubject:()=>void}){
 const upcoming=upcomingExams(subjects,today),past=subjects.filter(s=>s.exam_date&&s.exam_date<today).sort((a,b)=>b.exam_date!.localeCompare(a.exam_date!)||a.name.localeCompare(b.name)),missing=subjects.filter(s=>!s.exam_date);
 function ExamRow({subject}:{subject:ExamSubject}){const date=subject.exam_date!;return <div className="exam-row"><div className="exam-date-tile" aria-label={displayDate(date,{day:'numeric',month:'long',year:'numeric'})}><strong>{displayDate(date,{day:'numeric'})}</strong><span>{displayDate(date,{month:'short',year:'2-digit'})}</span></div><div className="exam-row-copy"><h3><i className={'dot '+subject.color}/>{subject.name}</h3><p>{displayDate(date,{weekday:'long'})}</p></div><span className={'exam-countdown '+(daysUntil(date,today)<=1&&date>=today?'soon':'')}>{examCountdown(date,today)}</span><button className="button small" aria-label={'Edit exam date for '+subject.name} onClick={()=>onEdit(subject.id)}>Edit date</button></div>;}
 return <div className="exam-schedule"><p className="exam-intro">Add your dates. Your study guide can use them to plan revision.</p>{!subjects.length?<section className="empty-state exam-empty"><CalendarDays size={36}/><h2>Start with a subject</h2><p>Create your subjects, then add their endsem dates.</p><button className="button dark" onClick={onCreateSubject}><Plus size={17}/>Create subject</button></section>:<>
 {upcoming.length>0&&<section className="exam-section"><div className="section-heading"><h2>Upcoming exams</h2><span className="subtle">{upcoming.length} scheduled</span></div>{upcoming.map(subject=><ExamRow key={subject.id} subject={subject}/>)}</section>}
 {missing.length>0&&<section className="exam-section"><div className="section-heading"><h2>{upcoming.length||past.length?'Dates to add':'Your subjects'}</h2></div>{missing.map(subject=><div className="exam-unscheduled" key={subject.id}><BookOpen size={20}/><strong>{subject.name}</strong><button className="button small" aria-label={'Add exam date for '+subject.name} onClick={()=>onEdit(subject.id)}><Plus size={16}/>Add date</button></div>)}</section>}
 {past.length>0&&<details className="past-exams" open={!upcoming.length&&!missing.length}><summary>Past exams <span>{past.length}</span><ChevronRight size={17}/></summary>{past.map(subject=><ExamRow key={subject.id} subject={subject}/>)}</details>}
 </>}</div>;
}

export function NextExam({subjects,today,onOpen}:{subjects:ExamSubject[];today:string;onOpen:()=>void}){
 const next=upcomingExams(subjects,today)[0];if(!next)return null;
 return <button className="next-exam" onClick={onOpen}><CalendarDays size={23}/><span><small>Next endsem · {examCountdown(next.exam_date!,today)}</small><strong>{next.name}<span>{displayDate(next.exam_date!,{day:'numeric',month:'short',year:'numeric'})}</span></strong></span><ArrowUpRight size={18}/></button>;
}

export function ExamDateForm({subjects,initialSubjectId,busy,onSave}:{subjects:ExamSubject[];initialSubjectId:string;busy:boolean;onSave:(id:string,date:string|null)=>Promise<boolean>}){
 const initial=subjects.find(s=>s.id===initialSubjectId)||subjects.find(s=>!s.exam_date)||subjects[0];
 const [subjectId,setSubjectId]=useState(initial?.id||''),[date,setDate]=useState(initial?.exam_date||''),[error,setError]=useState('');
 const selected=subjects.find(s=>s.id===subjectId);
 async function save(value:string|null){setError('');if(!subjectId||value===''){setError('Choose a subject and exam date.');return;}if(!await onSave(subjectId,value))setError('Your exam date couldn’t be saved. Please try again.');}
 return <form className="exam-form" onSubmit={e=>{e.preventDefault();void save(date);}}><label>Subject<select name="subject_id" aria-label="Exam subject" required value={subjectId} disabled={busy} onChange={e=>{setSubjectId(e.target.value);setDate(subjects.find(s=>s.id===e.target.value)?.exam_date||'');setError('');}}>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label htmlFor="endsem-date">Endsem date<input id="endsem-date" name="exam_date" type="date" required value={date} disabled={busy} onChange={e=>setDate(e.target.value)} autoFocus/></label><p className="form-note">{selected?.exam_date?'Save to update this subject’s exam date.':'One endsem date per subject.'} Your study guide sees this date automatically.</p>{error&&<p className="exam-form-error" role="alert">{error}</p>}<div className="modal-actions">{selected?.exam_date&&<button type="button" className="button" disabled={busy} onClick={()=>void save(null)}>Remove date</button>}<button className="button dark" disabled={busy||!subjectId}>{busy?'Saving…':'Save exam date'}<Check size={17}/></button></div></form>;
}
