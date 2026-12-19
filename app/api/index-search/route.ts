import {fetchIndex} from '@/lib/index-providers';
import {indexes,type IndexId,type Result} from '@/lib/price-sources';
export const dynamic='force-dynamic';
// V3：Worker isolate 內的短 TTL 快取，降低重複查詢對公開 API 的負擔。
// 快取的是當時結果；每筆報價的 updatedAt（資料源更新）與 checkedAt（抓取時間）原樣保留。
const TTL=10*60*1000,MAX=200,cache=new Map<string,{at:number;data:Result}>();
export async function GET(req:Request){
 const p=new URL(req.url).searchParams,q=p.get('q')?.trim()||'',source=p.get('source');
 if(!q||q.length>120||!indexes.some(x=>x.id===source))return Response.json({error:'查詢參數無效'},{status:400});
 const key=source+':'+q,hit=cache.get(key);
 if(hit&&Date.now()-hit.at<TTL)return Response.json({...hit.data,cached:true},{headers:{'Cache-Control':'no-store'}});
 try{
  const data=await fetchIndex(source as IndexId,q);
  if(cache.size>=MAX)cache.delete(cache.keys().next().value!);
  cache.set(key,{at:Date.now(),data});
  return Response.json(data,{headers:{'Cache-Control':'no-store'}});
 }
 catch{return Response.json({source,status:'unavailable',offers:[],message:'資料來源目前無法連線',checkedAt:new Date().toISOString()},{headers:{'Cache-Control':'no-store'}})}
}
