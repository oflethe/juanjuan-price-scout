// 規格解析與單位價測試。以下品名、價格皆為「計算測試例」，不是實際報價或優惠。
import { strict as assert } from 'node:assert';
import { parseSpec, unitPrice, rankByUnit, detectBrand } from '../lib/unit-spec';

// 衛生紙：100 抽 × 10 包 × 3 串 = 3,000 抽；600 元 → 20 元 / 100 抽
const t1 = parseSpec('測試牌 抽取式衛生紙 100抽x10包x3串', 'tissue-draw')!;
assert.equal(t1.kind, 'draw');
assert.equal(t1.total, 3000);
assert.equal(t1.comparable, true);
assert.match(t1.basis, /100抽 × 10包 × 3串 = 3,000抽/);
assert.equal(unitPrice(600, t1)!.value, 20);
assert.equal(unitPrice(600, t1)!.per, '100抽');

// 全形符號、括號、空白寫法
assert.equal(parseSpec('測試 柔韌抽取式衛生紙（１００抽×１０包）×３串', 'tissue-draw')!.total, 3000);
assert.equal(parseSpec('測試 衛生紙 100抽 * 10包 * 3串/箱', 'tissue-draw')!.total, 3000);
assert.equal(parseSpec('測試 衛生紙 110抽10包6串', 'tissue-draw')!.total, 6600);
// 「共 30 包」與數量鏈一致，不重複乘
const t2 = parseSpec('測試 衛生紙 100抽x10包x3串 共30包', 'tissue-draw')!;
assert.equal(t2.total, 3000);
assert.equal(t2.comparable, true);

// 無法確認入數：只寫抽數，又另外出現兩個不同數量
const unclear = parseSpec('測試 衛生紙 100抽 10包 箱購 2箱 6串', 'tissue-draw')!;
assert.equal(unclear.comparable, false);
assert.equal(unitPrice(500, unclear), null);
// 多個不同抽數 → 不可比較
assert.equal(parseSpec('測試 衛生紙 100抽/120抽 任選', 'tissue-draw')!.comparable, false);
// 沒有抽數 → 不換算
assert.equal(parseSpec('測試 抽取式衛生紙 超值箱購', 'tissue-draw'), null);
// 加購 / 組合 → 不可比較
assert.equal(parseSpec('測試 衛生紙 100抽x10包 + 濕紙巾 80抽', 'tissue-draw')!.comparable, false);

// 「抽」與「張」分開；捲筒與抽取式分開；層數分開
const draw = parseSpec('測試 抽取式衛生紙 雙層 100抽x10包', 'tissue-draw')!;
const sheet = parseSpec('測試 抽取式衛生紙 雙層 200張x10包', 'tissue-draw')!;
const roll = parseSpec('測試 捲筒衛生紙 雙層 270張x12捲x4袋', 'tissue-roll')!;
const triple = parseSpec('測試 抽取式衛生紙 三層 100抽x10包', 'tissue-draw')!;
assert.equal(roll.total, 12960);
assert.equal(draw.ply, 2);
assert.equal(triple.ply, 3);
assert.notEqual(draw.groupKey, sheet.groupKey);
assert.notEqual(sheet.groupKey, roll.groupKey);
assert.notEqual(draw.groupKey, triple.groupKey);
// 補充包 / 盒裝分開
const box = parseSpec('測試 盒裝面紙 雙層 150抽x5盒', 'facial-tissue')!;
const soft = parseSpec('測試 面紙 雙層 軟包 150抽x5包', 'facial-tissue')!;
assert.notEqual(box.groupKey, soft.groupKey);

// 洗衣精：2 L × 2 瓶 = 4,000 ml → 每 100 ml
const l1 = parseSpec('測試 洗衣精 2Lx2瓶', 'laundry-liquid')!;
assert.equal(l1.kind, 'ml');
assert.equal(l1.total, 4000);
assert.equal(unitPrice(400, l1)!.value, 10);
assert.equal(unitPrice(400, l1)!.per, '100ml');
assert.equal(parseSpec('測試 洗衣精 2000ml 2入', 'laundry-liquid')!.total, 4000);
assert.equal(parseSpec('測試 洗衣精 補充包 1.5公斤x6包', 'laundry-liquid')!.total, 9000);
// ml 與 g 不同組，不互相比較
assert.notEqual(parseSpec('測試 洗衣精 1.5kg', 'laundry-liquid')!.groupKey, l1.groupKey);
// 不同容量混合 → 不可比較
assert.equal(parseSpec('測試 洗衣精 2000ml + 補充包 1800ml x2', 'laundry-liquid')!.comparable, false);
// 洗衣膠囊用每顆，不混用 ml
const pods = parseSpec('測試 洗衣膠囊 18顆x3盒', 'laundry-pods')!;
assert.equal(pods.kind, 'pod');
assert.equal(pods.total, 54);
assert.equal(unitPrice(540, pods)!.label, 'NT$ 10 / 顆');
assert.equal(parseSpec('測試 洗衣膠囊 18顆x3盒', 'laundry-liquid'), null);

// 牙膏：140g × 2入 × 3組
assert.equal(parseSpec('測試 牙膏 140gx2入x3組', 'toothpaste')!.total, 840);
// 含贈品：可換算但標示未計入
const gift = parseSpec('測試 牙膏 120g x4 送1支牙刷', 'toothpaste')!;
assert.ok(gift.issues.some(i => i.includes('贈品')));
// 不支援換算的品項
assert.equal(parseSpec('測試 垃圾袋 大 30張', 'trash-bags'), null);

// 排名：只在同組內比較；不可比較者不排名
const rows = [
  { id: 'a', price: 600, spec: t1 },
  { id: 'b', price: 300, spec: parseSpec('測試 衛生紙 100抽x10包', 'tissue-draw') },
  { id: 'c', price: 10, spec: unclear },
  { id: 'd', price: 100, spec: sheet },
  { id: 'e', price: 99, spec: null },
].map(r => ({ ...r, unit: unitPrice(r.price, r.spec) }));
const ranked = rankByUnit(rows, r => r);
const drawGroup = ranked.groups.find(g => g.key === t1.groupKey)!;
assert.deepEqual(drawGroup.rows.map(r => r.id), ['a', 'b']); // 20 元/100抽 < 30 元/100抽
assert.ok(!ranked.groups.some(g => g.rows.some(r => r.id === 'd') && g.rows.some(r => r.id === 'a')));
assert.deepEqual(ranked.unranked.map(r => r.id).sort(), ['c', 'e']);

// 實際資料常見寫法（家樂福 100PC、PChome 括號內規格）。品名為格式範例，價格為計算例。
const pc = parseSpec('測試抽取式衛生紙100PCx24包x3袋', 'tissue-draw')!;
assert.equal(pc.total, 7200);
assert.equal(pc.kind, 'piece');
assert.notEqual(pc.groupKey, t1.groupKey); // PC 不與「抽」混比
assert.equal(parseSpec('測試 抽取式衛生紙(100抽10包6袋/箱)', 'tissue-draw')!.total, 6000);
assert.equal(parseSpec('測試 抽取式衛生紙(86+4抽x10包x3串)', 'tissue-draw')!.comparable, false);
assert.equal(parseSpec('測試 抽取式衛生紙FSC120抽x10', 'tissue-draw')!.total, 1200);
assert.equal(parseSpec('測試 洗衣精補充包-1.8Kg', 'laundry-liquid')!.total, 1800);
assert.equal(parseSpec('測試 牙膏140gx2', 'toothpaste')!.total, 280);
assert.equal(detectBrand('舒潔 抽取式衛生紙'), '舒潔');
assert.equal(detectBrand('無名 衛生紙'), undefined);
console.log('Unit spec parsing, unit price and same-group ranking checks passed.');
