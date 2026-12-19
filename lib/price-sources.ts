export const sources = [
  {id:'shopee',name:'蝦皮購物',short:'蝦',color:'#ec5a32',group:'綜合購物',url:(q:string)=>'https://shopee.tw/search?keyword='+encodeURIComponent(q)},
  {id:'momo',name:'momo 購物網',short:'momo',color:'#cf3170',group:'綜合購物',url:(q:string)=>'https://www.momoshop.com.tw/search/searchShop.jsp?keyword='+encodeURIComponent(q),auto:true},
  {id:'pchome',name:'PChome 24h',short:'PChome',color:'#e34244',group:'綜合購物',url:(q:string)=>'https://24h.pchome.com.tw/search/?q='+encodeURIComponent(q),auto:true},
  {id:'watsons',name:'屈臣氏',short:'W',color:'#009f9c',group:'藥妝美妝',url:(q:string)=>'https://www.watsons.com.tw/search?text='+encodeURIComponent(q),auto:true},
  {id:'cosmed',name:'康是美',short:'COSMED',color:'#1581c6',group:'藥妝美妝',url:(q:string)=>'https://shop.cosmed.com.tw/v2/Search?q='+encodeURIComponent(q),auto:true},
  {id:'poya',name:'寶雅',short:'POYA',color:'#c92b72',group:'藥妝美妝',url:(q:string)=>'https://www.google.com/search?q='+encodeURIComponent('寶雅 '+q)},
  {id:'yahoo',name:'Yahoo 購物',short:'Y!',color:'#652cc4',group:'綜合購物',url:(q:string)=>'https://tw.buy.yahoo.com/search/product?p='+encodeURIComponent(q)},
  {id:'coupang',name:'酷澎',short:'酷澎',color:'#1770dc',group:'綜合購物',url:(q:string)=>'https://www.tw.coupang.com/np/search?q='+encodeURIComponent(q)},
  {id:'carrefour',name:'家樂福',short:'家樂福',color:'#1556aa',group:'生活用品',url:(q:string)=>'https://online.uni-prosperity.com.tw/zh/search?q='+encodeURIComponent(q)},
  {id:'costco',name:'好市多 Costco',short:'COSTCO',color:'#174e96',group:'生活用品',url:(q:string)=>'https://www.costco.com.tw/search?text='+encodeURIComponent(q)},
  {id:'px',name:'全聯',short:'PX',color:'#1574b4',group:'生活用品',url:(q:string)=>'https://www.google.com/search?q='+encodeURIComponent('全聯 全電商 '+q)},
  {id:'books',name:'博客來',short:'博客來',color:'#258c73',group:'綜合購物',url:(q:string)=>'https://search.books.com.tw/search/query/key/'+encodeURIComponent(q)+'/cat/all'},
  {id:'official',name:'品牌官方網站',short:'官網',color:'#65748b',group:'其他',url:(q:string)=>'https://www.google.com/search?q='+encodeURIComponent(q+' 官方商城 台灣')},
];
export type Offer={id:string;source:string;title:string;price:number;url:string;image?:string;checkedAt:string;updatedAt?:string;provider?:IndexId;storeName?:string;listPrice?:number;
 /** V3：資料源若有提供促銷文字／活動期間才填入；沒有就留空，不推測。 */
 promoText?:string;promoStart?:string;promoEnd?:string};
export type Result={source:string;status:'ok'|'empty'|'unavailable';offers:Offer[];message:string;checkedAt:string};

export type IndexId='ecpro'|'penguin';
export const indexes=[{id:'penguin' as const,name:'熱門連鎖比價',url:'https://shop.penguindriver.com/api',endpoint:'https://shop.penguindriver.com/api/search'},{id:'ecpro' as const,name:'ECPRO 電商博士',url:'https://ecpro.tw/ai',endpoint:'https://ecpro.tw/api/v1/products'}];
