import { sources, type Offer, type Result } from '@/lib/price-sources';
export const dynamic='force-dynamic';
const now=()=>new Date().toISOString();
const num=(val:unknown)=>typeof val==='number'?val:typeof val==='string'&&/^\d[\d,]*(\.\d+)?$/.test(val.trim())?Number(val.replace(/,/g,'')):NaN;
const clean=(v:unknown)=>typeof v==='string'?v.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim().slice(0,350):'';
function checkedUrl(v:unknown, base:string, host?:string){
  if(typeof v!=='string'||!v.trim())return '';
  try{const u=new URL(v,base);return u.protocol==='https:'&&(!host||u.hostname===host||u.hostname.endsWith('.'+host))?u.href:''}catch{return ''}
}
async function get(url:string, accept:string) {
  const r=await fetch(url,{headers:{Accept:accept,'Accept-Language':'zh-TW,zh;q=0.9'},cache:'no-store',signal:AbortSignal.timeout(7500)});
  if(!r.ok)throw Error('HTTP '+r.status);
  return r;
}
async function pchome(q:string):Promise<Offer[]> {
  for(const version of ['4.3','3.3']) {
    try{
      const url='https://ecshweb.pchome.com.tw/search/v'+version+'/all/results?'+new URLSearchParams({q,page:'1',sort:'rnk'});
      const data:any=await (await get(url,'application/json')).json();
      if(!Array.isArray(data.prods))continue;
      const checkedAt=now();
      return data.prods.slice(0,24).flatMap((x:any)=>{
        const id=clean(x.Id||x.id), title=clean(x.name||x.Name), price=num(x.price?.P??x.price??x.Price?.P);
        if(!/^[A-Za-z0-9-]+$/.test(id)||!title||!Number.isFinite(price)||price<=0)return [];
        const image=checkedUrl(x.picB||x.picS,'https://cs-e.ecimg.tw');
        return [{id:'pchome-'+id,source:'pchome',title,price,url:'https://24h.pchome.com.tw/prod/'+id,image:image||undefined,checkedAt}];
      });
    }catch{/* try the earlier public endpoint */}
  }
  throw Error('公開搜尋資料暫時無法取得');
}
// Structured product data exposed by the retailer. No speculative sale-price parsing.
async function structured(id:string,q:string):Promise<Offer[]>{
  const source=sources.find(x=>x.id===id)!;
  const url=source.url(q);
  const r=await get(url,'text/html,application/xhtml+xml');
  const html=await r.text();
  if(html.length>8_000_000)throw Error('搜尋資料過大');
  const host=new URL(url).hostname.replace(/^www\./,'');
  const result:Offer[]=[];const seen=new Set<string>();const checkedAt=now();
  let hasProduct=false;
  const walk=(x:any)=>{
    if(!x||typeof x!=='object'||result.length>=24)return;
    if(Array.isArray(x)){x.forEach(walk);return;}
    if([x['@type']].flat().includes('Product')){
      hasProduct=true;
      const title=clean(x.name), image=checkedUrl(Array.isArray(x.image)?x.image[0]:x.image?.url??x.image,url);
      for(const o of [x.offers].flat().filter(Boolean)){
        if([o['@type']].flat().includes('AggregateOffer'))continue;
        if(o.priceCurrency!=='TWD'&&o.priceCurrency!=='NTD')continue;
        const price=num(o.price),link=checkedUrl(o.url||x.url||x['@id'],url,host);
        if(title&&link&&Number.isFinite(price)&&price>0&&!seen.has(link+'|'+price)){
          seen.add(link+'|'+price);result.push({id:id+'-'+result.length,source:id,title,price,url:link,image:image||undefined,checkedAt});
        }
      }
    }
    for(const v of Object.values(x))if(v&&typeof v==='object')walk(v);
  };
  for(const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{walk(JSON.parse(m[1]))}catch{}
  }
  if(!result.length)throw Error(hasProduct?'未找到可確認的商品售價':'平台未開放可讀取的即時價格');
  return result;
}
export async function GET(request:Request) {
  const q=new URL(request.url).searchParams.get('q')?.trim()||'';
  const requested = new URL(request.url).searchParams.get('source');
  if(!q||q.length>120)return Response.json({error:'請輸入 1–120 字的商品名稱'},{status:400});
  const ids=sources.filter(s=>s.auto&&(!requested||s.id===requested)).map(s=>s.id);
  const results=await Promise.all(ids.map(async(source):Promise<Result>=>{
    try{const offers=source==='pchome'?await pchome(q):await structured(source,q);
      return {source,status:offers.length?'ok':'empty',offers,message:offers.length?'已取得公開價格':'未找到商品',checkedAt:now()};
    }catch(e){return{source,status:'unavailable',offers:[],message:'暫時無法取得公開價格，請前往賣場確認',checkedAt:now()}}
  }));
  return Response.json({query:q,results},{headers:{'Cache-Control':'no-store'}});
}
