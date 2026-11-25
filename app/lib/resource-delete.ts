function fail(message:string,status=400):never{throw Object.assign(new Error(message),{status});}

// Every batch is owner-checked before any file is removed. Bounded SQL groups
// keep all statements below D1's parameter limit, even for a 100-file selection.
export async function deleteResources(db:D1Database,bucket:R2Bucket,userId:string,input:unknown){
 if(!input||typeof input!=='object'||!Array.isArray((input as any).ids))fail('Choose the PDFs to delete.');
 const raw=(input as {ids:unknown[]}).ids;
 if(!raw.length||raw.length>100||raw.some(id=>typeof id!=='string'||!id||id.length>160))fail('Choose between 1 and 100 PDFs per batch.');
 const ids=[...new Set(raw as string[])],groups:string[][]=[];
 for(let i=0;i<ids.length;i+=50)groups.push(ids.slice(i,i+50));
 const placeholders=(group:string[])=>group.map(()=>'?').join(',');
 const results=await db.batch(groups.map(group=>db.prepare(`SELECT id,key FROM resources WHERE user_id=? AND id IN (${placeholders(group)})`).bind(userId,...group)));
 const files=results.flatMap(result=>result.results) as {id:string;key:string}[];
 if(files.length!==ids.length)fail('Some PDFs changed or could not be found. Refresh the folder and select them again.',404);
 await bucket.delete(files.map(file=>file.key));
 await db.batch(groups.map(group=>db.prepare(`DELETE FROM resources WHERE user_id=? AND id IN (${placeholders(group)})`).bind(userId,...group)));
 return {ok:true,deleted_ids:files.map(file=>file.id)};
}
