import {strict as assert} from 'node:assert';
import {normalizeIndex,dedupeOffers,freshness,offerRelevance} from '../lib/index-providers';
const at='2026-12-19T14:00:00.000Z';
const e=normalizeIndex({offers:[{id:'a',channel:'momo',title:'測試商品',price:240,list_price:300,url:'https://www.momoshop.com.tw/goods/GoodsDetail.jsp?i_code=1',updated_at:'2026-12-05T10:00:00Z'},{title:'invalid',price:10,url:'javascript:alert(1)'},{title:'invalid price',price:-4,url:'https://example.com/'}]},'ecpro',at);
assert.equal(e.offers.length,1);
assert.equal(e.offers[0].source,'momo');
assert.equal(e.offers[0].listPrice,300);
assert.equal(freshness(e.offers[0],Date.parse(at)),'old');
const p=normalizeIndex({results:[{id:'b',store:'pchome',name:'測試商品',price:99,url:'https://24h.pchome.com.tw/prod/abc',updated_at:'2026-12-19T12:00:00Z'},{id:'c',store:'costco',name:'測試商品',price:110,url:'https://www.costco.com.tw/p/123'}]},'penguin',at);
assert.equal(p.offers[0].source,'pchome');
assert.equal(freshness(p.offers[0],Date.parse(at)),'fresh');
assert.equal(freshness(p.offers[1],Date.parse(at)),'unknown');
assert.equal(dedupeOffers([p.offers[0],{...p.offers[0],id:'prior',url:p.offers[0].url+'?utm_source=test',price:10,updatedAt:'2026-12-01T12:00:00Z'}])[0].price,99);
assert.ok(offerRelevance('Apple AirPods 5','AirPods')>offerRelevance('AirPods Case','AirPods'));
assert.equal(normalizeIndex({offers:[]},'ecpro',at).status,'empty');
// ECPRO compare 模式：candidates 陣列
assert.equal(normalizeIndex({candidates:[{id:'z',channel:'momo',title:'候選商品',price:50,url:'https://www.momoshop.com.tw/goods/GoodsDetail.jsp?i_code=2',updated_at:'2026-12-19T10:00:00Z'}],by_channel:{}},'ecpro',at).offers[0].source,'momo');
assert.throws(()=>normalizeIndex({error:'not available'},'ecpro',at));
console.log('Index normalization, price validation, freshness, deduplication and relevance checks passed.');
