const MAX_PDF_SIZE=20*1024*1024;
function fail(message:string,status=400):never{throw Object.assign(new Error(message),{status});}
export async function storePdfUpload(req:Request,userId:string,db:D1Database,bucket:R2Bucket){
 try{return await storePdf(req,userId,db,bucket);}catch(error){
  // Drain a bounded rejected body so HTTP connections can be reused cleanly.
  if(req.body&&!req.bodyUsed){const reader=req.body.getReader();let received=0;try{while(true){const chunk=await reader.read();if(chunk.done)break;received+=chunk.value.byteLength;if(received>MAX_PDF_SIZE){await reader.cancel().catch(()=>{});break;}}}catch{}finally{reader.releaseLock();}}
  throw error;
 }
}
async function storePdf(req:Request,userId:string,db:D1Database,bucket:R2Bucket){
 const uploadId=req.headers.get('x-upload-id')||'';
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(uploadId))fail('Choose this file again and retry.');
 let name='';try{name=decodeURIComponent(req.headers.get('x-file-name')||'').trim();}catch{fail('The filename could not be read.');}
 if(!name||name.length>180||/[\u0000-\u001f\u007f]/.test(name)||!name.toLowerCase().endsWith('.pdf'))fail('Choose a PDF with a filename of up to 180 characters.');
 const size=Number(req.headers.get('x-file-size'));if(!Number.isInteger(size)||size<5||size>MAX_PDF_SIZE)fail('Choose a PDF up to 20 MB.');
 const length=req.headers.get('content-length');if(length!==null&&Number(length)!==size)fail('The file size changed. Choose the file again.');
 const subjectId=req.headers.get('x-subject-id')||'',kind=req.headers.get('x-resource-kind');if(!['study','pyq'].includes(kind||''))fail('Choose Study PDFs or Previous-year questions.');
 const savedStatement=()=>db.prepare('SELECT id,subject_id,name,kind,size,key FROM resources WHERE id=? AND user_id=?').bind(uploadId,userId);
 const getSaved=()=>savedStatement().first<any>();
 // Batch independent checks into one database round trip for every file in the queue.
 const [subjects,savedRows]=await db.batch([db.prepare('SELECT id FROM subjects WHERE id=? AND user_id=?').bind(subjectId,userId),savedStatement()]);
 if(!subjects.results.length)fail('This subject could not be found.',404);
 const matching=(row:any)=>row&&row.subject_id===subjectId&&row.name===name&&row.kind===kind&&row.size===size;
 const existing=savedRows.results[0] as any;if(existing){
  // Finish consuming a repeated request before responding, without retaining its bytes.
  if(req.body){let received=0;await req.body.pipeTo(new WritableStream<Uint8Array>({write(chunk){received+=chunk.byteLength;if(received>MAX_PDF_SIZE)fail('Choose a PDF up to 20 MB.');}}));}
  if(!matching(existing))fail('This upload was already saved with different details. Choose the file again.',409);
  return {ok:true,resource_id:existing.id,already_saved:true};
 }
 if(!req.body)fail('Choose a PDF to upload.');
 const reader=req.body.getReader(),prefix:number[]=[],first:Uint8Array[]=[];
 try{while(prefix.length<5){const chunk=await reader.read();if(chunk.done)break;first.push(chunk.value);for(const byte of chunk.value){prefix.push(byte);if(prefix.length===5)break;}}}catch{await reader.cancel().catch(()=>{});fail('The upload was interrupted. Please retry.');}
 if(String.fromCharCode(...prefix)!=='%PDF-'){await reader.cancel().catch(()=>{});fail('This file does not appear to be a valid PDF.');}
 // A fresh object key per attempt prevents simultaneous retries from overwriting a saved file.
 const key=`${userId}/${uploadId}-${crypto.randomUUID()}.pdf`,fixed=new FixedLengthStream(size),writer=fixed.writable.getWriter();
 const pump=(async()=>{try{for(const chunk of first)await writer.write(chunk);while(true){const chunk=await reader.read();if(chunk.done)break;await writer.write(chunk.value);}await writer.close();}catch(e){await reader.cancel(e).catch(()=>{});await writer.abort(e).catch(()=>{});throw e;}finally{reader.releaseLock();}})();
 let written=false;
 try{
  const saved=bucket.put(key,fixed.readable,{httpMetadata:{contentType:'application/pdf'}}).catch(e=>{void reader.cancel(e).catch(()=>{});void writer.abort(e).catch(()=>{});throw e;});
  const results=await Promise.allSettled([pump,saved]);
  if(results.some(r=>r.status==='rejected')){await bucket.delete(key).catch(()=>{});fail('The upload was interrupted or its size did not match. Please retry.');}
  written=true;
  // Recheck ownership after the transfer, since a subject may be deleted while uploading.
  const [inserted,storedRows]=await db.batch([db.prepare('INSERT INTO resources (id,user_id,subject_id,name,kind,size,key,created) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM subjects WHERE id=? AND user_id=?) ON CONFLICT(id) DO NOTHING').bind(uploadId,userId,subjectId,name,kind,size,key,Math.floor(Date.now()/1000),subjectId,userId),savedStatement()]);
  const row=storedRows.results[0] as any;if(!row){await bucket.delete(key);fail(inserted.meta.changes===0?'The subject changed during upload. Please reopen it and try again.':'This PDF could not be saved.',409);}
  if(row.key!==key)await bucket.delete(key);
  if(!matching(row))fail('This upload was already saved with different details. Choose the file again.',409);
  return {ok:true,resource_id:row.id,already_saved:row.key!==key};
 }catch(e:any){
  // Preserve an acknowledged database row if the connection failed after the insert committed.
  if(written){try{const row=await getSaved();if(matching(row)&&row.key===key)return {ok:true,resource_id:row.id,already_saved:true};if(!row||row.key!==key)await bucket.delete(key);}catch{console.error('PDF upload metadata verification failed; object retained for reconciliation.');}}
  if(e.status)throw e;fail('This PDF couldn’t be saved. Your other uploads are safe; please retry.',503);
 }
}
