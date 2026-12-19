// ⚠️ 測試用假資料（FIXTURE）。僅供單元測試，正式頁面不得匯入。商品、價格、網址皆為虛構。
import type { Offer } from '../../lib/price-sources';
export const NOW = Date.parse('2026-12-19T06:00:00.000Z'); // 台灣時間 14:00
const h = (hours: number) => new Date(NOW - hours * 3600000).toISOString();
const base = { source: 'pchome', provider: 'penguin' as const, checkedAt: new Date(NOW).toISOString(), url: 'https://example.com/p/' };
export const fixtureOffers: Record<string, Offer> = {
  discounted: { ...base, id: 'f1', title: '測試牌 抽取式衛生紙 100抽x10包x3串', price: 600, listPrice: 750, updatedAt: h(3), url: base.url + '1' },
  noListPrice: { ...base, id: 'f2', title: '測試牌 抽取式衛生紙 100抽x10包x3串', price: 590, updatedAt: h(5), url: base.url + '2' },
  listBelowPrice: { ...base, id: 'f3', title: '測試牌 抽取式衛生紙 100抽x10包', price: 300, listPrice: 250, updatedAt: h(2), url: base.url + '3' },
  stale: { ...base, id: 'f4', title: '測試牌 抽取式衛生紙 100抽x10包x3串', price: 400, listPrice: 800, updatedAt: h(30), url: base.url + '4' },
  noDate: { ...base, id: 'f5', title: '測試牌 抽取式衛生紙 100抽x10包x3串', price: 399, listPrice: 700, updatedAt: undefined, url: base.url + '5' },
  inflated: { ...base, id: 'f6', title: '測試牌 抽取式衛生紙 100抽x10包x3串', price: 200, listPrice: 2000, updatedAt: h(1), url: base.url + '6' },
  member: { ...base, id: 'f7', title: '測試牌 抽取式衛生紙 100抽x10包x3串', price: 550, listPrice: 700, promoText: '會員獨享價，結帳輸入折價券', updatedAt: h(4), url: base.url + '7' },
  expiredPromo: { ...base, id: 'f8', title: '測試牌 抽取式衛生紙 100抽x10包x3串', price: 500, promoText: '週末限定', promoEnd: h(10), updatedAt: h(2), url: base.url + '8' },
  unclearCount: { ...base, id: 'f9', title: '測試牌 抽取式衛生紙 100抽 箱購 2箱 6串', price: 100, updatedAt: h(2), url: base.url + '9' },
};
