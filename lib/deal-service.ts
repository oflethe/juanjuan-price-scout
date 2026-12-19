// 每日好價資料層：有限併發、逾時、短 TTL 快取、來源錯誤狀態。
// 快取只存「當時取得的結果」：每筆 offer 的 updatedAt（資料源更新時間）與 checkedAt（抓取時間）原樣保留，不會因快取命中而變新。
import { indexes, type IndexId, type Offer, type Result } from './price-sources';
import { fetchIndex, dedupeOffers } from './index-providers';
import { matchesItem, type DailyItem } from './daily-catalog';

export const CACHE_TTL_MS = 10 * 60 * 1000;
export const MAX_CONCURRENCY = 3;
const STORAGE_PREFIX = 'jj-deals-cache-v1:';

export type SourceState = { provider: IndexId; status: Result['status'] | 'loading'; count: number; message: string; fetchedAt?: string; cached?: boolean };
export type ItemLoad = { item: DailyItem; offers: Offer[]; sources: SourceState[]; loadedAt: string };

type CacheEntry = { result: Result; savedAt: number };
const memory = new Map<string, CacheEntry>();

function readCache(key: string, now: number): CacheEntry | undefined {
  const hit = memory.get(key);
  if (hit && now - hit.savedAt < CACHE_TTL_MS) return hit;
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(STORAGE_PREFIX + key) : null;
    if (raw) {
      const v = JSON.parse(raw) as CacheEntry;
      if (v && typeof v.savedAt === 'number' && now - v.savedAt < CACHE_TTL_MS && v.result && Array.isArray(v.result.offers)) { memory.set(key, v); return v; }
    }
  } catch { /* storage unavailable */ }
}
function writeCache(key: string, entry: CacheEntry) {
  memory.set(key, entry);
  try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry)); } catch { /* quota */ }
}
export function clearDealCache() {
  memory.clear();
  try { if (typeof sessionStorage !== 'undefined') for (const k of Object.keys(sessionStorage)) if (k.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(k); } catch { /* ignore */ }
}

/** 先直接讀公開 API（與 V2 相同），失敗再走同源 /api/index-search。 */
export async function defaultFetcher(provider: IndexId, q: string): Promise<Result> {
  try { return await fetchIndex(provider, q, AbortSignal.timeout(9000)); }
  catch {
    const r = await fetch('/api/index-search?' + new URLSearchParams({ q, source: provider }), { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.json()) as Result;
  }
}

/** 最多 limit 個請求同時進行。 */
export async function runLimited<T>(tasks: (() => Promise<T>)[], limit = MAX_CONCURRENCY): Promise<T[]> {
  const out: T[] = new Array(tasks.length);
  let next = 0;
  const worker = async () => { while (next < tasks.length) { const i = next++; out[i] = await tasks[i](); } };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return out;
}

export async function cachedQuery(provider: IndexId, q: string, opts: { force?: boolean; fetcher?: typeof defaultFetcher; now?: () => number } = {}) {
  const now = opts.now ?? Date.now;
  const key = provider + ':' + q;
  if (!opts.force) { const hit = readCache(key, now()); if (hit) return { result: hit.result, cached: true }; }
  const result = await (opts.fetcher ?? defaultFetcher)(provider, q);
  // 只快取成功或確定為空的結果；失敗不快取，下次會重試。
  if (result.status !== 'unavailable') writeCache(key, { result, savedAt: now() });
  return { result, cached: false };
}

/** 載入多個品項：每個「品項 × 關鍵字 × 資料源」一個任務，以有限併發執行。 */
export async function loadDailyItems(items: DailyItem[], opts: { force?: boolean; fetcher?: typeof defaultFetcher; onItem?: (load: ItemLoad) => void; concurrency?: number } = {}): Promise<ItemLoad[]> {
  const perItem = items.map(item => ({ item, results: [] as { provider: IndexId; result?: Result; cached?: boolean; error?: string }[] }));
  const tasks: (() => Promise<void>)[] = [];
  const done = new Map<string, number>();
  const finish = (idx: number) => {
    const expected = perItem[idx].item.queries.length * indexes.length;
    const n = (done.get(perItem[idx].item.id) || 0) + 1;
    done.set(perItem[idx].item.id, n);
    if (n === expected) opts.onItem?.(summarize(perItem[idx]));
  };
  perItem.forEach((entry, idx) => {
    for (const q of entry.item.queries) for (const src of indexes) tasks.push(async () => {
      try { const { result, cached } = await cachedQuery(src.id, q, opts); entry.results.push({ provider: src.id, result, cached }); }
      catch (e) { entry.results.push({ provider: src.id, error: e instanceof Error ? e.message : '連線失敗' }); }
      finish(idx);
    });
  });
  await runLimited(tasks, opts.concurrency ?? MAX_CONCURRENCY);
  return perItem.map(summarize);
}

function summarize(entry: { item: DailyItem; results: { provider: IndexId; result?: Result; cached?: boolean; error?: string }[] }): ItemLoad {
  const sources: SourceState[] = indexes.map(src => {
    const rs = entry.results.filter(r => r.provider === src.id);
    const ok = rs.filter(r => r.result && r.result.status !== 'unavailable');
    const count = ok.reduce((n, r) => n + r.result!.offers.filter(o => matchesItem(o.title, entry.item)).length, 0);
    if (!ok.length) return { provider: src.id, status: 'unavailable', count: 0, message: '資料來源目前無法連線' };
    return { provider: src.id, status: count ? 'ok' : 'empty', count, message: count ? '已取得報價' : '無符合商品', fetchedAt: ok[0].result!.checkedAt, cached: ok.every(r => r.cached) };
  });
  const offers = dedupeOffers(entry.results.flatMap(r => r.result?.offers ?? [])).filter(o => matchesItem(o.title, entry.item));
  return { item: entry.item, offers, sources, loadedAt: new Date().toISOString() };
}
