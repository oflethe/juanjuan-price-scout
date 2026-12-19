// 實際查詢檢查：用真實公開 API 跑 V3 每日好價流程，輸出各品項筆數、來源、時效分級與單位價可解析比例。
// 用法：NODE_USE_ENV_PROXY=1 npx tsx scripts/check-daily-live.ts [品項id...]
import { dailyItems, coreItems } from '../lib/daily-catalog';
import { loadDailyItems } from '../lib/deal-service';
import { classifyDeal, sourceUpdated } from '../lib/deals';
const ids = process.argv.slice(2);
const items = ids.length ? dailyItems.filter(i => ids.includes(i.id)) : coreItems;
const now = Date.now();
console.log('執行時間', new Date(now).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' }), '(Asia/Taipei)');
const loads = await loadDailyItems(items, { force: true });
for (const l of loads) {
  const rows = l.offers.map(o => classifyDeal(o, l.item, now, 24));
  const tiers = { confirmed: 0, conditional: 0, reference: 0, pending: 0 } as Record<string, number>;
  rows.forEach(r => tiers[r.tier]++);
  const in48 = l.offers.map(o => classifyDeal(o, l.item, now, 48)).filter(r => r.tier !== 'pending').length;
  const in7d = l.offers.map(o => classifyDeal(o, l.item, now, 168)).filter(r => r.tier !== 'pending').length;
  const stores = [...new Set(l.offers.map(o => o.storeName || o.source))].join('、');
  const times = l.offers.map(o => sourceUpdated(o)).filter(Boolean).sort();
  console.log(`\n■ ${l.item.name}（查詢：${l.item.queries.join('、')}）`);
  console.log('  來源：' + l.sources.map(s => `${s.provider}=${s.status}/${s.count}筆（相關）`).join('，'));
  console.log(`  相關商品去重後 ${l.offers.length} 筆；24h：已確認 ${tiers.confirmed}、條件式 ${tiers.conditional}、參考 ${tiers.reference}、待確認 ${tiers.pending}；48h 內 ${in48}、7 天內 ${in7d}`);
  console.log(`  可換算單位價 ${rows.filter(r => r.unit).length}/${rows.length}；商家：${stores || '—'}`);
  if (times.length) console.log(`  資料源更新時間範圍：${times[0]} ～ ${times[times.length - 1]}`);
  for (const r of rows.slice(0, 40)) console.log(`   - [${r.tier}] ${r.offer.storeName || r.offer.source} NT$${r.offer.price}${r.offer.listPrice && r.offer.listPrice > r.offer.price ? ' (原價' + r.offer.listPrice + ')' : ''} ${r.unit ? r.unit.label : '—'} | ${r.offer.title.slice(0, 60)}${r.spec && !r.unit ? ' ⟶ ' + r.spec.issues[0] : ''}`);
}
