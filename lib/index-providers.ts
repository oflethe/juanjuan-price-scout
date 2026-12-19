import {indexes,sources,type IndexId,type Offer,type Result} from './price-sources';
const text=(x:unknown)=>typeof x==='string'?x.replace(/<[^>]*>/g,'').trim().slice(0,350):'';
function url(x:unknown){if(typeof x!=='string')return;try{const u=new URL(x);return u.protocol==='https:'&&!u.password&&!u.username?u.href:undefined}catch{}}
function number(x:unknown){const n=typeof x==='number'?x:typeof x==='string'&&/^\d+(?:\.\d+)?$/.test(x)?Number(x):NaN;return Number.isFinite(n)&&n>0?n:undefined}
function date(x:unknown){if(typeof x!=='string')return;const d=Date.parse(x);return Number.isFinite(d)?new Date(d).toISOString():undefined}
const aliases:Record<string,string>={pchome:'pchome',momo:'momo',official:'official',carrefour:'carrefour',costco:'costco',watsons:'watsons',cosmed:'cosmed',poya:'poya',shopee:'shopee',coupang:'coupang',yahoo:'yahoo',px:'px',pxmart:'px',books:'books'};
// V3：保留資料源可能提供的促銷欄位（欄位名稱依來源而異，未提供時不填）。
const promoKeys=['promo','promotion','promo_text','promotion_text','discount_text','event','campaign','badge','badges','tags','coupon'];
function promoFields(row:Record<string,unknown>){
 const texts:string[]=[];
 for(const k of promoKeys){const v=row[k];
  if(typeof v==='string')texts.push(text(v));
  else if(Array.isArray(v))for(const x of v)if(typeof x==='string')texts.push(text(x));else if(x&&typeof x==='object'){const o=x as unknown as Record<string,unknown>;texts.push(text(o.text??o.name??o.title))}
  else if(v&&typeof v==='object'){const o=v as unknown as Record<string,unknown>;texts.push(text(o.text??o.name??o.title))}
 }
 const promoText=[...new Set(texts.filter(Boolean))].join('；').slice(0,200)||undefined;
 const promoStart=date(row.promo_start??row.start_at??row.starts_at);
 const promoEnd=date(row.promo_end??row.end_at??row.ends_at??row.valid_until);
 return {promoText,promoStart,promoEnd};
}
export function normalizeIndex(data:unknown,id:IndexId,checkedAt=new Date().toISOString()):Result{
 if(!data||typeof data!=='object')throw new Error('非預期資料格式');
 const root=data as Record<string,unknown>,rows=id==='ecpro'?(Array.isArray(root.candidates)?root.candidates:root.offers):root.results;
 if(!Array.isArray(rows))throw new Error('無商品資料陣列');
 const offers:Offer[]=[];
 for(const raw of rows.slice(0,80)){
  if(!raw||typeof raw!=='object')continue;
  const row=raw as Record<string,unknown>,title=text(id==='ecpro'?row.title:row.name),price=number(row.price),link=url(row.url);
  if(!title||!price||!link)continue;
  const store=text(id==='ecpro'?row.channel:row.store).toLowerCase();
  const source=aliases[store]||'official';
  const updatedAt=date(row.updated_at);
  const storeName=source==='official'?(text(row.store_domain)||new URL(link).hostname):sources.find(s=>s.id===source)?.name;
  const image=url(row.image);
  const promo=promoFields(row);
  offers.push({...promo,id:id+':'+(text(row.id)||offers.length),source,storeName,title,price,url:link,image,checkedAt,updatedAt,provider:id,listPrice:number(id==='ecpro'?row.list_price:row.origin_price)});
 }
 return {source:id,status:offers.length?'ok':rows.length?'unavailable':'empty',offers,message:offers.length?'已取得平台資料庫報價':rows.length?'資料無法確認':'無符合資料',checkedAt};
}
export async function fetchIndex(id:IndexId,q:string,signal?:AbortSignal){
 const source=indexes.find(s=>s.id===id);if(!source)throw new Error('未知資料來源');
 const get=async(params:Record<string,string>)=>{const r=await fetch(source.endpoint+'?'+new URLSearchParams(params),{cache:'no-store',headers:{Accept:'application/json'},signal:signal||AbortSignal.timeout(9000)});if(!r.ok)throw new Error('來源 HTTP '+r.status);return normalizeIndex(await r.json(),id)};
 // ECPRO：compare 模式回傳約 20 筆跨通路候選（一般查詢約 10 筆）；失敗或空結果時改用一般查詢。
 if(id==='ecpro'){try{const r=await get({compare:q});if(r.offers.length)return r}catch{/* fallback */}}
 return get({q});
}
export function freshness(o:Offer,at=Date.now()){
 const stamp=o.provider?o.updatedAt:o.checkedAt;
 if(!stamp)return 'unknown' as const;
 const t=Date.parse(stamp);if(!Number.isFinite(t))return 'unknown' as const;
 return at-t<=7*86400000&&t<=at+86400000?'fresh' as const:'old' as const;
}
export function dedupeOffers(offers:Offer[]){
 const seen=new Map<string,Offer>();
 const stamp=(o:Offer)=>Date.parse(o.provider?o.updatedAt||'':o.checkedAt)||0;
 for(const o of offers){
  try{
   const u=new URL(o.url);for(const k of Array.from(u.searchParams.keys()))if(k.startsWith('utm_')||['fbclid','gclid'].includes(k))u.searchParams.delete(k);
   u.hash='';const key=u.hostname.toLowerCase().replace(/^www\./,'')+u.pathname.replace(/\/$/,'')+u.search;
   const prev=seen.get(key);
   if(!prev||stamp(o)>stamp(prev)||(stamp(o)===stamp(prev)&&!o.provider))seen.set(key,{...o,image:o.image||prev?.image});
   else if(!prev.image&&o.image)seen.set(key,{...prev,image:o.image});
  }catch{}
 }
 return [...seen.values()];
}
export function offerRelevance(title:string,q:string){
 const normalized=(v:string)=>v.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');
 const value=normalized(title),full=normalized(q);
 const tokens=q.toLowerCase().split(/[\s　]+/).filter(Boolean).map(normalized);
 const hit=tokens.filter(t=>value.includes(t)).length;
 return (value.includes(full)?15:0)+hit*3-(q.match(/配件|保護套|耳機套|保護殼|防塵|替換|充電盒|case|cover/i)?0:/(保護套|耳機套|保護殼|防塵貼|保護貼|保護膜|空盒|維修|\bcase\b|\bcover\b|耳機專用.*套)/i.test(title)?12:0);
}
