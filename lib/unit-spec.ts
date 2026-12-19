// 規格解析與單位價格。原則：只採用標題中明確寫出的數字；無法確定就回傳 comparable=false 並寫明原因，不猜入數。
export type UnitKind = 'draw' | 'sheet' | 'piece' | 'ml' | 'g' | 'pod' | 'stick';

export type Spec = {
  kind: UnitKind;
  /** 總量（抽、張、片、ml、g、顆、支）。 */
  total: number;
  /** 計算基礎，例如「100抽 × 10包 × 3串 = 3,000抽」。 */
  basis: string;
  ply?: number;
  form?: string;
  /** 只有 comparable=true 才可以進入單位價排名。 */
  comparable: boolean;
  /** 同組才可以互相比較的分組鍵；包含品項、單位、層數、包裝型態。 */
  groupKey: string;
  groupLabel: string;
  issues: string[];
};

export type UnitPrice = { value: number; per: string; label: string };

const unitText: Record<UnitKind, string> = { draw: '抽', sheet: '張', piece: '片', ml: 'ml', g: 'g', pod: '顆', stick: '支' };
/** 每單位價格的計算單位：每 100 抽 / 100 ml / 每顆… */
const perAmount: Record<UnitKind, number> = { draw: 100, sheet: 100, piece: 100, ml: 100, g: 100, pod: 1, stick: 1 };

/** 每個品項可以使用哪些計量單位。不在清單中的品項（如垃圾袋）不換算。 */
const eligible: Record<string, UnitKind[]> = {
  'tissue-draw': ['draw', 'sheet', 'piece'],
  'tissue-roll': ['sheet'],
  'facial-tissue': ['draw', 'sheet', 'piece'],
  'kitchen-towel': ['sheet', 'draw'],
  'wet-wipes': ['draw', 'piece', 'sheet'],
  'laundry-liquid': ['ml', 'g'],
  'dish-soap': ['ml', 'g'],
  'body-wash': ['ml', 'g'],
  shampoo: ['ml', 'g'],
  'hand-soap': ['ml', 'g'],
  cleaner: ['ml', 'g'],
  toothpaste: ['g', 'ml'],
  'laundry-pods': ['pod'],
  toothbrush: ['stick'],
};
const tissueItems = new Set(['tissue-draw', 'tissue-roll', 'facial-tissue', 'kitchen-towel', 'wet-wipes']);

const PACK = '包|串|袋|瓶|入|罐|捲|卷|組|箱|盒|條|件|桶|提|大包|補充包';
const fmtN = (n: number) => new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 }).format(n);

export function normalizeTitle(title: string) {
  return title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[×✕✖＊*]/g, 'x')
    .replace(/[()（）【】\[\]{}「」]/g, ' ')
    .replace(/公升/g, 'l')
    .replace(/毫升|cc/g, 'ml')
    .replace(/公斤/g, 'kg')
    .replace(/公克|克/g, 'g')
    .replace(/(\d),(\d{3})/g, '$1$2');
}

type Measure = { kind: UnitKind; value: number; start: number; end: number; raw: string };

function measures(t: string, item: string): Measure[] {
  const allowed = eligible[item] || [];
  const out: Measure[] = [];
  const re = /(\d+(?:\.\d+)?)\s*(ml|kg|l|g|pcs|pc|抽|張|片|顆|粒|支|入)(?![a-wyz])/g;
  for (const m of t.matchAll(re)) {
    const n = Number(m[1]);
    let kind: UnitKind | undefined, value = n;
    switch (m[2]) {
      case 'ml': kind = 'ml'; break;
      case 'l': kind = 'ml'; value = n * 1000; break;
      case 'g': kind = 'g'; break;
      case 'kg': kind = 'g'; value = n * 1000; break;
      case '抽': kind = 'draw'; break;
      case '張': kind = 'sheet'; break;
      case '片': case 'pc': case 'pcs': kind = 'piece'; break; // 「100PC」：不確定是抽或張，獨立分組
      case '顆': case '粒': kind = 'pod'; break;
      case '支': kind = 'stick'; break;
      // 「入」只在膠囊、牙刷作為基本單位；其他品項是包裝數量。
      case '入': kind = allowed.includes('pod') ? 'pod' : allowed.includes('stick') ? 'stick' : undefined; break;
    }
    if (kind && allowed.includes(kind) && value > 0) out.push({ kind, value: Math.round(value * 100) / 100, start: m.index!, end: m.index! + m[0].length, raw: m[0] });
  }
  return out;
}

/** 解析品名中的規格。回傳 null 代表品項不支援換算或完全沒有規格數字。 */
export function parseSpec(title: string, item: string): Spec | null {
  const allowed = eligible[item];
  if (!allowed) return null;
  const t = normalizeTitle(title);
  const issues: string[] = [];
  const ms = measures(t, item);
  if (!ms.length) return null;

  const distinct = new Map(ms.map(m => [m.kind + ':' + m.value, m]));
  const base = ms[0];
  if (distinct.size > 1) issues.push('標題有多個不同規格（' + [...distinct.values()].map(m => m.raw.replace(/\s/g, '')).join('、') + '），無法確認');

  // 緊接在基本規格後的「x 10包 x 3串」數量鏈。
  const factors: { n: number; unit: string }[] = [];
  let pos = base.end;
  const chain = new RegExp('^\\s*(?:(x|/|\\s)\\s*)?(\\d+)(?![\\d.])\\s*(' + PACK + ')?');
  for (;;) {
    const m = chain.exec(t.slice(pos));
    if (!m) break;
    const hasX = m[1] === 'x' || m[1] === '/';
    if (!m[3] && !hasX) break;
    if (m[3] === undefined && /^\s*(?:x|\/)?\s*\d+\s*(?:ml|kg|l|g|抽|張|片|顆|粒|支|層|cm|mm|m)/.test(t.slice(pos))) break;
    if (m[1] === '/' && !m[3]) break;
    factors.push({ n: Number(m[2]), unit: m[3] || '' });
    pos += m[0].length;
  }
  const chainStart = base.start, chainEnd = pos;
  const chainProduct = factors.reduce((a, f) => a * f.n, 1);

  // 其他獨立出現的數量（例如「2入組」「共30包」）。
  const loose: { n: number; unit: string; total: boolean; gift: boolean }[] = [];
  for (const m of t.matchAll(new RegExp('(共|贈|送|加贈)?\\s*(\\d+)\\s*(' + PACK + ')', 'g'))) {
    const s = m.index!, e = s + m[0].length;
    if (s < chainEnd && e > chainStart) continue;
    if (ms.some(x => s < x.end && e > x.start)) continue;
    const n = Number(m[2]);
    if (n <= 1 && !m[1]) continue;
    loose.push({ n, unit: m[3], total: m[1] === '共', gift: !!m[1] && m[1] !== '共' });
  }
  const gifts = loose.filter(l => l.gift);
  if (gifts.length || /加贈|贈品|送\d/.test(t)) issues.push('含贈品，單位價未計入贈品');
  const counts = loose.filter(l => !l.gift);
  let multiplier = chainProduct;
  if (factors.length) {
    for (const l of counts) {
      const consistent = l.n === chainProduct || factors.some(f => f.n === l.n && (!f.unit || f.unit === l.unit));
      if (!consistent) { issues.push('入數標示不一致（' + l.n + l.unit + '），請手動確認'); break; }
    }
  } else {
    const values = new Set(counts.map(l => l.n));
    if (values.size === 1) multiplier = counts[0].n;
    else if (values.size > 1) issues.push('標題有多個數量（' + counts.map(l => l.n + l.unit).join('、') + '），無法確認入數');
  }
  if (/\+/.test(t) || /買\s*\d*\s*送|一送一/.test(t)) issues.push('組合或加購內容，請手動確認');

  const total = Math.round(base.value * multiplier * 100) / 100;
  const parts = [fmtN(base.value) + unitText[base.kind], ...(factors.length ? factors.map(f => fmtN(f.n) + (f.unit || '')) : multiplier > 1 ? [fmtN(multiplier) + (counts[0]?.unit || '')] : [])];
  const basis = parts.length > 1 ? parts.join(' × ') + ' = ' + fmtN(total) + unitText[base.kind] : '共 ' + fmtN(total) + unitText[base.kind];

  // 合理範圍，避免把型號數字當成規格。
  const limits: Record<UnitKind, [number, number]> = { draw: [10, 50000], sheet: [10, 100000], piece: [5, 20000], ml: [20, 60000], g: [10, 60000], pod: [3, 500], stick: [1, 100] };
  const [lo, hi] = limits[base.kind];
  if (total < lo || total > hi) issues.push('換算總量不在合理範圍，請手動確認');

  let ply: number | undefined, form: string | undefined;
  const tissue = tissueItems.has(item);
  if (tissue) {
    const p = /(單|雙|二|兩|三|四|[1-5])\s*層/.exec(t);
    if (p) ply = ({ 單: 1, 雙: 2, 二: 2, 兩: 2, 三: 3, 四: 4 } as Record<string, number>)[p[1]] ?? Number(p[1]);
    form = /盒裝|盒/.test(t) ? '盒裝' : /補充包|軟包/.test(t) ? '補充包/軟包' : undefined;
  } else if (/補充包|補充瓶|補充袋|補充裝/.test(t)) form = '補充包';

  const groupKey = [item, base.kind, tissue ? 'ply' + (ply ?? '?') : '', tissue ? form || '' : ''].join('|');
  const groupLabel = ['每' + (perAmount[base.kind] === 1 ? '' : perAmount[base.kind]) + unitText[base.kind], tissue ? (ply ? ply + '層' : '層數未標示') : '', tissue && form ? form : ''].filter(Boolean).join('・');

  return { kind: base.kind, total, basis, ply, form, comparable: issues.length === 0, groupKey, groupLabel, issues };
}

/** 純商品單位價（不含運費與折扣，不是實付價）。規格不可比較時回傳 null。 */
export function unitPrice(price: number, spec: Spec | null): UnitPrice | null {
  if (!spec || !spec.comparable || !(price > 0) || !(spec.total > 0)) return null;
  const per = perAmount[spec.kind];
  const value = (price / spec.total) * per;
  const perLabel = (per === 1 ? '' : per) + unitText[spec.kind];
  return { value, per: perLabel, label: 'NT$ ' + fmtN(Math.round(value * 100) / 100) + ' / ' + perLabel };
}

/** 依單位價排序，但只在同一 groupKey 內比較；不可比較者排在最後。 */
export function rankByUnit<T>(rows: T[], get: (row: T) => { spec: Spec | null; unit: UnitPrice | null }) {
  const groups = new Map<string, { label: string; rows: T[] }>();
  const rest: T[] = [];
  for (const r of rows) {
    const { spec, unit } = get(r);
    if (!spec || !unit) { rest.push(r); continue; }
    const g = groups.get(spec.groupKey) || { label: spec.groupLabel, rows: [] };
    g.rows.push(r);
    groups.set(spec.groupKey, g);
  }
  const ordered = [...groups.entries()]
    .map(([key, g]) => ({ key, label: g.label, rows: g.rows.sort((a, b) => get(a).unit!.value - get(b).unit!.value) }))
    .sort((a, b) => b.rows.length - a.rows.length);
  return { groups: ordered, unranked: rest };
}

const brands = ['舒潔', '五月花', '可麗舒', '倍潔雅', '春風', '得意', '蒲公英', '柔情', '情人', '百吉', 'kirkland', '科克蘭', '優活', '康乃馨',
  '白蘭', '一匙靈', '熊寶貝', '莎頌', '毛寶', '橘子工坊', '妙管家', 'attack', 'ariel', 'tide', '洗衣易', '加倍潔', '花王', '獅王', 'lion',
  '泡舒', '沙拉脫', '白鴿', '茶樹莊園', '快樂鳥', '黑人', '好來', 'darlie', '高露潔', 'colgate', '舒酸定', 'sensodyne', '德恩奈', '牙周適',
  '多芬', 'dove', '澎澎', '麗仕', 'lux', '耐斯', '566', '雪芙蘭', '肌研', 'biore', '蜜妮', '專科', '潘婷', 'pantene', '海倫仙度絲', '飛柔', '沙宣', '絲蘊', '施巴', 'sebamed',
  '德國寶', '妮維雅', 'nivea', '屈臣氏', '康是美', '全聯', '家樂福', '歐樂b', 'oral-b', '刷樂', '日本獅王', '小獅王', '滴露', 'dettol', '魔術靈', '威猛先生', '克潮靈', '若琳'];
/** 從品名找已知品牌；找不到回傳 undefined（畫面顯示「品牌未知」）。 */
export function detectBrand(title: string) {
  const t = title.normalize('NFKC').toLowerCase();
  const hit = brands.filter(b => t.includes(b)).sort((a, b) => t.indexOf(a) - t.indexOf(b))[0];
  if (!hit) return undefined;
  const m = title.normalize('NFKC').match(new RegExp(hit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
  return m ? m[0] : hit;
}
