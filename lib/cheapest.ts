// 「哪個站最便宜」：每個商家取一筆最低價，依價格排序。只用近 7 天報價與和關鍵字相關的商品。
import { sources, type Offer } from './price-sources';
import { freshness, offerRelevance } from './index-providers';
import { dailyItems, matchesItem, type DailyItem } from './daily-catalog';
import { parseSpec, unitPrice, detectBrand, type Spec, type UnitPrice } from './unit-spec';
import { detectConditions } from './deals';

export type StorePick = {
  storeKey: string;
  storeName: string;
  color: string;
  offer: Offer;
  /** 該商家符合條件的筆數 */
  count: number;
  spec: Spec | null;
  unit: UnitPrice | null;
  /** 品名或促銷文字提到需要券、會員、指定卡、滿額等；資料源本身不提供優惠券資訊。 */
  conditions: string[];
  brand?: string;
};

/** 依查詢字猜日用品品項（用於單位價），猜不到就不算單位價。 */
export function itemForQuery(q: string): DailyItem | undefined {
  return dailyItems.find(i => matchesItem(q, i));
}

export function pickCheapest(offers: Offer[], query: string, opts: { at?: number; excludeConditional?: boolean; by?: 'price' | 'unit' } = {}) {
  const item = itemForQuery(query);
  const rows = offers
    .filter(o => freshness(o, opts.at) === 'fresh' && offerRelevance(o.title, query) >= 3)
    .map(o => {
      const spec = item ? parseSpec(o.title, item.id) : null;
      return { o, spec, unit: unitPrice(o.price, spec), conditions: detectConditions(o.title + ' ' + (o.promoText || '')) };
    })
    .filter(r => !(opts.excludeConditional && r.conditions.length));
  const byUnit = opts.by === 'unit';
  const better = (a: typeof rows[number], b: typeof rows[number]) =>
    byUnit ? ((a.unit?.value ?? Infinity) - (b.unit?.value ?? Infinity)) || a.o.price - b.o.price : a.o.price - b.o.price;
  const best = new Map<string, { row: typeof rows[number]; count: number }>();
  for (const r of rows) {
    const key = r.o.storeName || r.o.source;
    const cur = best.get(key);
    if (!cur) best.set(key, { row: r, count: 1 });
    else { cur.count++; if (better(r, cur.row) < 0) cur.row = r; }
  }
  const picks: StorePick[] = [...best.entries()].map(([storeKey, { row, count }]) => {
    const src = sources.find(s => s.id === row.o.source);
    return { storeKey, storeName: row.o.storeName || src?.name || '其他商家', color: src?.color || '#65748b', offer: row.o, count, spec: row.spec, unit: row.unit, conditions: row.conditions, brand: detectBrand(row.o.title) };
  });
  picks.sort((a, b) => byUnit ? ((a.unit?.value ?? Infinity) - (b.unit?.value ?? Infinity)) || a.offer.price - b.offer.price : a.offer.price - b.offer.price);
  return { picks, item, total: rows.length, unitAvailable: !!item && picks.some(p => p.unit) };
}
