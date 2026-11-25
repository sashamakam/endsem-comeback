'use client';
import React,{useEffect,useId,useRef,useState} from 'react';
import {ArrowUpRight,CheckCheck,FileText,FolderOpen,LoaderCircle,Pencil,Trash2,Upload,X} from 'lucide-react';
import type {Resource} from './lib/study-types';

type Props={resources:Resource[];kind:string;onUpload:()=>void;onDelete:(id:string)=>void;onRename:(resource:Resource)=>void;onChanged:()=>Promise<unknown>;onNotice:(message:string)=>void};
export default function ResourceLibrary({resources,kind,onUpload,onDelete,onRename,onChanged,onNotice}:Props){
 const [selecting,setSelecting]=useState(false),[selected,setSelected]=useState(new Set<string>()),[confirming,setConfirming]=useState(false),[deleting,setDeleting]=useState(false),[error,setError]=useState(''),[removed,setRemoved]=useState(0);
 const dialog=useRef<HTMLDialogElement>(null),allBox=useRef<HTMLInputElement>(null),active=useRef(false),title=useId();
 useEffect(()=>{const ids=new Set(resources.map(r=>r.id));setSelected(old=>{const next=new Set([...old].filter(id=>ids.has(id)));return next.size===old.size?old:next;});},[resources]);
 useEffect(()=>{if(confirming)dialog.current?.showModal();},[confirming]);
 useEffect(()=>{if(selecting)allBox.current?.focus({preventScroll:true});},[selecting]);
 useEffect(()=>{if(allBox.current)allBox.current.indeterminate=selected.size>0&&selected.size<resources.length;},[selected,resources.length,selecting]);
 function toggle(id:string){setSelected(old=>{const next=new Set(old);if(next.has(id))next.delete(id);else next.add(id);return next;});}
 function cancelSelection(){setSelecting(false);setSelected(new Set());setError('');}
 async function removeSelected(){
  if(active.current||!selected.size)return;active.current=true;setDeleting(true);setError('');setRemoved(0);
  const ids=[...selected];let deleted=0;
  try{
   for(let offset=0;offset<ids.length;offset+=100){
    const response=await fetch('/api/resources/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:ids.slice(offset,offset+100)})});
    const result=await response.json() as {error?:string;deleted_ids?:string[]};if(!response.ok)throw new Error(result.error||'These PDFs could not be deleted.');if(!Array.isArray(result.deleted_ids))throw new Error('The deletion could not be confirmed. Refresh the folder before retrying.');
    const done=new Set<string>(result.deleted_ids);deleted+=done.size;setRemoved(deleted);setSelected(old=>new Set([...old].filter(id=>!done.has(id))));
   }
   setConfirming(false);setSelecting(false);onNotice(`${deleted} ${deleted===1?'PDF':'PDFs'} deleted.`);
  }catch(e:any){setError((deleted?`${deleted} PDFs were deleted. `:'')+(e.message||'Please try again.'));}
  finally{
   try{await onChanged();}catch{onNotice('Refresh your subject to see which PDFs remain before trying again.');}
   active.current=false;setDeleting(false);
  }
 }
 const chosen=resources.filter(r=>selected.has(r.id));
 return <section className={'panel resource-panel resource-library '+(selecting?'is-selecting':'')}>
  {resources.length>0&&<div className="resource-library-tools">{selecting?<><label className="resource-select-all"><input ref={allBox} type="checkbox" checked={selected.size===resources.length&&resources.length>0} disabled={deleting} onChange={e=>setSelected(e.target.checked?new Set(resources.map(r=>r.id)):new Set())}/><span>Select all</span></label><span className="resource-selection-count" aria-live="polite">{selected.size} selected</span><div><button className="button danger small" disabled={!selected.size||deleting} onClick={()=>{setError('');setConfirming(true);}}><Trash2 size={15}/>Delete selected</button><button className="icon-button" aria-label="Cancel PDF selection" disabled={deleting} onClick={cancelSelection}><X size={18}/></button></div></>:<><span className="resource-library-caption">{resources.length} {resources.length===1?'PDF':'PDFs'} in this folder</span><button className="button small" onClick={()=>setSelecting(true)}><CheckCheck size={17}/>Select PDFs</button></>}</div>}
  {resources.length?resources.map(r=><div className={'resource-row '+(selected.has(r.id)?'is-selected':'')} key={r.id}>{selecting?<label className="resource-select-file"><input type="checkbox" aria-label={'Select '+r.name} checked={selected.has(r.id)} disabled={deleting} onChange={()=>toggle(r.id)}/></label>:<span className={'file-icon '+(r.kind==='pyq'?'lilac':'sage')}><FileText size={24}/><small>PDF</small></span>}{selecting?<button className="resource-name" disabled={deleting} onClick={()=>toggle(r.id)}><strong>{r.name}</strong><span>{(r.size/1024/1024).toFixed(2)} MB</span></button>:<a className="resource-name" href={'/api/resources/'+r.id+'/file'} target="_blank" rel="noreferrer"><strong>{r.name}</strong><span>{(r.size/1024/1024).toFixed(2)} MB <b>·</b> Added {new Date(r.created*1000).toLocaleDateString('en',{month:'short',day:'numeric'})}</span></a>}{!selecting&&<><a className="icon-button" aria-label={'Open '+r.name} href={'/api/resources/'+r.id+'/file'} target="_blank" rel="noreferrer"><ArrowUpRight size={19}/></a><button className="icon-button" aria-label={'Rename '+r.name} title="Rename PDF" onClick={()=>onRename(r)}><Pencil size={17}/></button><button className="icon-button" aria-label={'Delete '+r.name} onClick={()=>onDelete(r.id)}><Trash2 size={17}/></button></>}</div>):<div className="empty-state"><FolderOpen size={40}/><h3>{kind==='pyq'?'No past papers yet.':'No study PDFs yet.'}</h3><p>PDF files up to 20 MB each.</p><button className="button dark" onClick={onUpload}><Upload size={16}/>Upload PDFs</button></div>}
  {confirming&&<dialog ref={dialog} className="modal bulk-delete-modal" aria-labelledby={title} onCancel={e=>{if(deleting)e.preventDefault();else setConfirming(false);}} onClick={e=>{if(e.target===e.currentTarget&&!deleting)setConfirming(false);}}><div className="modal-head"><h2 id={title}>{deleting?'Deleting PDFs…':`Delete ${selected.size} ${selected.size===1?'PDF':'PDFs'}?`}</h2><button className="icon-button" aria-label="Close delete confirmation" disabled={deleting} onClick={()=>setConfirming(false)}><X size={20}/></button></div><p className="form-note">These files will be permanently removed from this subject. This can’t be undone.</p><ul className="bulk-delete-files">{chosen.slice(0,5).map(r=><li key={r.id}><FileText size={16}/>{r.name}</li>)}{chosen.length>5&&<li>and {chosen.length-5} more PDFs</li>}</ul>{error&&<p role="alert" className="bulk-delete-error">{error}</p>}{deleting&&<p className="form-note" role="status">Deleting PDFs… {removed} removed. Keep this page open.</p>}<div className="modal-actions"><button className="button" disabled={deleting} onClick={()=>setConfirming(false)}>Keep files</button><button className="button danger" disabled={deleting||!selected.size} onClick={()=>void removeSelected()}>{deleting?<LoaderCircle size={17} className="upload-spinner"/>:<Trash2 size={17}/>} {deleting?'Deleting…':`Delete ${selected.size} ${selected.size===1?'PDF':'PDFs'}`}</button></div></dialog>}
 </section>;
}
