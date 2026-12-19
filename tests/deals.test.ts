// 優惠分級、時效、排名與資料層測試（使用 tests/fixtures 假資料）。
import { strict as assert } from 'node:assert';
import { classifyDeal, sortDeals } from '../lib/deals';
import { rankByUnit } from '../lib/unit-spec';
import { dailyItems, itemsForGroup, matchesItem, coreItems } from '../lib/daily-catalog';
import { runLimited, loadDailyItems, cachedQuery, clearDealCache } from '../lib/deal-service';
import { NOW, fixtureOffers as F } from './fixtures/daily-offers';
import type { Result } from '../lib/price-sources';

const tissue = dailyItems.find(i => i.id === 'tissue-draw')!;
const c = (k: keyof typeof F, w: 24 | 48 | 168 = 24) => classifyDeal(F[k], tissue, NOW, w);

// 已確認優惠：時效內 + 原價 > 現價
const d = c('discounted');
assert.equal(d.tier, 'confirmed');
assert.equal(d.discount!.save, 150);
assert.equal(Math.round(d.discount!.pct * 100), 20);
assert.equal(d.unit!.value, 20); // 600 / 3000 抽 × 100
// 沒原價 → 近期參考價，不標折扣
assert.equal(c('noListPrice').tier, 'reference');
assert.equal(c('noListPrice').discount, undefined);
// 原價低於現價 → 不算折扣
assert.equal(c('listBelowPrice').tier, 'reference');
assert.equal(c('listBelowPrice').discount, undefined);
// 過期更新 → 待確認（24h）；切到 48h 則可列入
assert.equal(c('stale').tier, 'pending');
assert.equal(c('stale', 48).tier, 'confirmed');
// 無更新時間 → 待確認
assert.equal(c('noDate').tier, 'pending');
// 虛高原價 → 不採用折扣
assert.equal(c('inflated').tier, 'reference');
assert.equal(c('inflated').discount, undefined);
// 會員 / 折價券 → 條件式
const m = c('member');
assert.equal(m.tier, 'conditional');
assert.ok(m.conditions.includes('會員限定') && m.conditions.includes('需優惠券'));
// 活動已過期 → 待確認
assert.equal(c('expiredPromo').tier, 'pending');
// 入數不明 → 沒有單位價，不進排名
assert.equal(c('unclearCount').unit, null);

// 推薦排序：已確認在最前
const all = (Object.keys(F) as (keyof typeof F)[]).map(k => c(k));
assert.equal(sortDeals(all, 'recommended')[0].tier, 'confirmed');
// 便宜但入數不明（unclearCount 100 元）不能排到單位價第一
const ranked = rankByUnit(all.filter(r => r.tier !== 'pending'), r => r);
assert.ok(ranked.unranked.some(r => r.offer.id === 'f9'));
assert.ok(!ranked.groups.flatMap(g => g.rows).some(r => r.offer.id === 'f9'));
// 不同規格（100抽x10包 vs x3串）同組但依單位價排序正確
const top = ranked.groups[0].rows.map(r => r.unit!.value);
assert.deepEqual(top, [...top].sort((a, b) => a - b));

// 分類設定
assert.equal(itemsForGroup('全部').length, coreItems.length);
assert.deepEqual(coreItems.map(i => i.name).sort(), ['抽取式衛生紙', '沐浴乳', '洗碗精', '洗衣精', '牙膏'].sort());
assert.ok(!matchesItem('不鏽鋼衛生紙架', tissue));
assert.ok(!matchesItem('測試 捲筒衛生紙 270張x12捲', tissue));
assert.ok(matchesItem('測試 抽取式衛生紙 100抽', tissue));
assert.ok(!matchesItem('【客製禮品】廣告雙邊抽衛生紙', tissue));
assert.ok(matchesItem('招財貓掛式衛生紙 抽取式', tissue));
const paste = dailyItems.find(i => i.id === 'toothpaste')!;
assert.ok(!matchesItem('CIAO 清潔牙膏18g', paste));
assert.ok(!matchesItem('旅行超值5件組(牙刷X1+牙膏X1)', paste));
// 「6款任選」是口味選擇，不是多件條件
const variant = classifyDeal({ ...F.discounted, title: '測試 洗衣精1650g(6款任選)' }, dailyItems.find(i => i.id === 'laundry-liquid')!, NOW);
assert.equal(variant.tier, 'confirmed');
assert.deepEqual(variant.conditions, []);

// 有限併發
let active = 0, peak = 0;
await runLimited(Array.from({ length: 10 }, () => async () => { active++; peak = Math.max(peak, active); await new Promise(r => setTimeout(r, 5)); active--; }), 3);
assert.equal(peak, 3);

// 快取：命中時保留原始 updatedAt / checkedAt；失敗不快取；來源失效時保留其他來源
clearDealCache();
let calls = 0;
const original: Result = { source: 'penguin', status: 'ok', offers: [F.noListPrice], message: '', checkedAt: '2026-12-19T05:00:00.000Z' };
const fetcher = async (p: 'penguin' | 'ecpro'): Promise<Result> => { calls++; if (p === 'ecpro') throw new Error('down'); return original; };
const first = await cachedQuery('penguin', 'x', { fetcher });
const second = await cachedQuery('penguin', 'x', { fetcher, now: () => Date.now() + 60000 });
assert.equal(second.cached, true);
assert.equal(second.result.offers[0].updatedAt, F.noListPrice.updatedAt);
assert.equal(second.result.checkedAt, original.checkedAt);
assert.equal(calls, 1);
assert.equal(first.cached, false);
const expired = await cachedQuery('penguin', 'x', { fetcher, now: () => Date.now() + 11 * 60000 });
assert.equal(expired.cached, false);
clearDealCache();
const [load] = await loadDailyItems([tissue], { fetcher });
assert.equal(load.sources.find(s => s.provider === 'ecpro')!.status, 'unavailable');
assert.equal(load.sources.find(s => s.provider === 'penguin')!.status, 'ok');
assert.equal(load.offers.length, 1);
console.log('Deal tiers, freshness windows, ranking guards, catalog, concurrency and cache checks passed.');
