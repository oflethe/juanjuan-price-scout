import {fetchIndex} from '@/lib/index-providers';
import {indexes,type IndexId} from '@/lib/price-sources';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const p=new URL(req.url).searchParams,q=p.get('q')?.trim()||'',source=p.get('source');
 if(!q||q.length>120||!indexes.some(x=>x.id===source))return Response.json({error:'查詢參數無效'},{status:400});
 try{return Response.json(await fetchIndex(source as IndexId,q),{headers:{'Cache-Control':'no-store'}})}
 catch{return Response.json({source,status:'unavailable',offers:[],message:'資料來源目前無法連線',checkedAt:new Date().toISOString()},{headers:{'Cache-Control':'no-store'}})}
}
