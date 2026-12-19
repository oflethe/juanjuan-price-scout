// 每日特惠分級。核心原則：沒有證據就不叫「特惠」，舊資料不進今日排行。
import type { Offer } from './price-sources';
import type { DailyItem } from './daily-catalog';
import { detectBrand, parseSpec, unitPrice, type Spec, type UnitPrice } from './unit-spec';

/**
 * confirmed   已確認優惠：時效內，且有大於現價的同商品原價，或資料源明確提供的促銷資訊（無附加條件）。
 * conditional 條件式優惠：有折扣/促銷，但需會員、指定卡、優惠券、滿額、組合等條件。
 * reference   近期參考價：時效內，但沒有原價或促銷證據；不標折扣。
 * pending     待確認：更新時間不明、超過時效、活動過期或原價可疑；預設不列入今日排行。
 */
export type Tier = 'confirmed' | 'conditional' | 'reference' | 'pending';
export const tierOrder: Tier[] = ['confirmed', 'conditional', 'reference', 'pending'];
export const tierLabel: Record<Tier, string> = { confirmed: '已確認優惠', conditional: '條件式優惠', reference: '近期參考價', pending: '待確認' };

/** 時效範圍（小時）：預設 24 小時，可切 48 小時、7 天。 */
export type WindowHours = 24 | 48 | 168;
export const windowLabel: Record<WindowHours, string> = { 24: '24 小時內', 48: '48 小時內', 168: '7 天內' };

export type DealRow = {
  offer: Offer;
  item: DailyItem;
  tier: Tier;
  reasons: string[];
  conditions: string[];
  discount?: { pct: number; save: number };
  spec: Spec | null;
  unit: UnitPrice | null;
  brand?: string;
  ageHours?: number;
};

/** 可信折扣上限：原價比現價高出太多（> 70% off）多為虛高原價，不採用。 */
export const MAX_DISCOUNT = 0.7;
export const MIN_DISCOUNT = 0.01;

const conditionRules: [RegExp, string][] = [
  [/會員|vip|卡友|點數/i, '會員限定'],
  [/信用卡|指定卡|刷卡|銀行/, '指定信用卡'],
  [/折價券|優惠券|折扣碼|領券|coupon|序號/i, '需優惠券'],
  [/滿\s*\d+|滿額|滿千|滿百/, '滿額條件'],
  [/任選\s*\d+\s*(件|入|組|個)|第二件|第2件|多件優惠|組合價|搭配購|加購價/, '組合／多件條件'],
  [/app\s*(限定|專屬)|app價/i, 'App 限定'],
  [/運費|免運門檻|滿額免運/, '運費條件'],
];
export function detectConditions(text: string) {
  return conditionRules.filter(([re]) => re.test(text)).map(([, label]) => label);
}

/** 取得資料源報價更新時間（不是抓取時間）。 */
export const sourceUpdated = (o: Offer) => (o.provider ? o.updatedAt : o.checkedAt);

export function classifyDeal(offer: Offer, item: DailyItem, now = Date.now(), windowHours: WindowHours = 24): DealRow {
  const reasons: string[] = [];
  const spec = parseSpec(offer.title, item.id);
  const unit = unitPrice(offer.price, spec);
  const brand = detectBrand(offer.title);
  const promoConditions = offer.promoText ? detectConditions(offer.promoText) : [];
  const titleConditions = detectConditions(offer.title);
  const conditions = [...new Set([...promoConditions, ...titleConditions])];
  const base = { offer, item, spec, unit, brand, conditions };

  const stamp = sourceUpdated(offer);
  const t = stamp ? Date.parse(stamp) : NaN;
  if (!Number.isFinite(t)) return { ...base, tier: 'pending', reasons: ['資料源未提供更新時間'] };
  const ageHours = (now - t) / 3600000;
  if (ageHours < -24) return { ...base, ageHours, tier: 'pending', reasons: ['更新時間異常（晚於現在）'] };
  if (ageHours > windowHours) return { ...base, ageHours, tier: 'pending', reasons: ['超過' + windowLabel[windowHours] + '未更新'] };

  if (offer.promoEnd && Date.parse(offer.promoEnd) < now) return { ...base, ageHours, tier: 'pending', reasons: ['活動已過期'] };
  if (offer.promoStart && Date.parse(offer.promoStart) > now) return { ...base, ageHours, tier: 'pending', reasons: ['活動尚未開始'] };

  let discount: DealRow['discount'];
  if (offer.listPrice && offer.listPrice > offer.price) {
    const pct = 1 - offer.price / offer.listPrice;
    if (pct > MAX_DISCOUNT) reasons.push('原價差距過大（' + Math.round(pct * 100) + '% off），未採用為折扣');
    else if (pct >= MIN_DISCOUNT) discount = { pct, save: offer.listPrice - offer.price };
  }
  const hasPromo = !!offer.promoText;
  if (discount || hasPromo) {
    // 促銷有附加條件（資料源促銷文字或品名提及）→ 條件式；不能宣稱人人可得。
    if (conditions.length) return { ...base, ageHours, discount, tier: 'conditional', reasons };
    return { ...base, ageHours, discount, tier: 'confirmed', reasons };
  }
  return { ...base, ageHours, tier: 'reference', reasons };
}

export type SortKey = 'recommended' | 'price' | 'unit' | 'newest' | 'store';
export function sortDeals(rows: DealRow[], key: SortKey) {
  const time = (r: DealRow) => Date.parse(sourceUpdated(r.offer) || '') || 0;
  const copy = [...rows];
  switch (key) {
    case 'price': return copy.sort((a, b) => a.offer.price - b.offer.price);
    case 'newest': return copy.sort((a, b) => time(b) - time(a));
    case 'store': return copy.sort((a, b) => (a.offer.storeName || a.offer.source).localeCompare(b.offer.storeName || b.offer.source, 'zh-Hant') || a.offer.price - b.offer.price);
    case 'unit': // 不同組不互比；這裡只讓有單位價者在前，實際分組顯示由 rankByUnit 處理
      return copy.sort((a, b) => (a.unit ? 0 : 1) - (b.unit ? 0 : 1) || (a.spec?.groupKey || '').localeCompare(b.spec?.groupKey || '') || (a.unit?.value ?? 0) - (b.unit?.value ?? 0));
    default:
      return copy.sort((a, b) => tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier) || (b.discount?.pct ?? 0) - (a.discount?.pct ?? 0) || time(b) - time(a));
  }
}
