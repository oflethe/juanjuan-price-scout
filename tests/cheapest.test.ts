// 最便宜商家選取與條碼驗證測試（假資料，價格為計算例）。
import { strict as assert } from 'node:assert';
import { pickCheapest } from '../lib/cheapest';
import { isValidGtin, productFromResponse } from '../lib/barcode';
import type { Offer } from '../lib/price-sources';

const at = Date.parse('2026-12-19T06:00:00Z');
const h = (n: number) => new Date(at - n * 3600000).toISOString();
const o = (id: string, source: string, title: string, price: number, hoursAgo: number | null, extra: Partial<Offer> = {}): Offer =>
  ({ id, source, title, price, url: 'https://example.com/' + id, checkedAt: h(0), updatedAt: hoursAgo === null ? undefined : h(hoursAgo), provider: 'penguin', ...extra });
const offers = [
  o('a', 'pchome', '測試 洗衣精 2000ml', 120, 2),
  o('b', 'pchome', '測試 洗衣精 1000ml', 80, 2),
  o('c', 'momo', '測試 洗衣精 4000ml 會員價', 150, 5),
  o('d', 'carrefour', '測試 洗衣精 2000ml', 70, 300),     // 舊報價 → 不採用
  o('e', 'carrefour', '測試 洗衣精 2000ml', 99, null),    // 無日期 → 不採用
  o('f', 'costco', '洗衣精 專用 量杯', 5, 1, { title: '測試 量杯 配件' }), // 不相關
];
const r = pickCheapest(offers, '洗衣精', { at });
assert.deepEqual(r.picks.map(p => p.storeKey), ['pchome', 'momo']);
assert.equal(r.picks[0].offer.id, 'b');           // 同商家取最低價
assert.equal(r.picks[0].count, 2);
assert.deepEqual(r.picks[1].conditions, ['會員限定']);
// 排除需券／會員價
assert.deepEqual(pickCheapest(offers, '洗衣精', { at, excludeConditional: true }).picks.map(p => p.storeKey), ['pchome']);
// 依單位價：momo 4000ml 150 元 = 3.75/100ml 最便宜；pchome 取 2000ml（6/100ml）而非 1000ml（8/100ml）
const u = pickCheapest(offers, '洗衣精', { at, by: 'unit' });
assert.equal(u.unitAvailable, true);
assert.deepEqual(u.picks.map(p => p.offer.id), ['c', 'a']);
// 非日用品查詢：沒有單位價
assert.equal(pickCheapest([o('x', 'pchome', 'AirPods 4', 4990, 1)], 'AirPods', { at }).unitAvailable, false);

assert.equal(isValidGtin('4710088410019'), false);
assert.equal(isValidGtin('4006381333931'), true);  // 公開範例 EAN-13
assert.equal(isValidGtin('96385074'), true);       // 公開範例 EAN-8
assert.equal(isValidGtin('12345'), false);
assert.deepEqual(productFromResponse({ status: 1, product: { product_name: 'Test', brands: 'Brand A, Brand B' } }, '4006381333931', { host: 'h', name: 'DB' }),
  { code: '4006381333931', name: 'Test', brand: 'Brand A', source: 'DB', url: 'https://h/product/4006381333931' });
assert.equal(productFromResponse({ status: 0 }, '1', { host: 'h', name: 'DB' }), null);
console.log('Cheapest-per-store selection, coupon flags, unit ranking and barcode checks passed.');
