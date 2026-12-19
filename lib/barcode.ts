// 條碼：驗證（EAN-8 / EAN-13 / UPC-A 檢查碼）與「條碼 → 商品名稱」查詢。
// 名稱來源只用免費、開放的 Open Food Facts 系列資料庫（食品、美妝、一般商品）；台灣商品收錄不完整，查不到就誠實回報。
export function isValidGtin(code: string) {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

export type BarcodeProduct = { code: string; name: string; brand?: string; source: string; url: string };
export const barcodeDatabases = [
  { host: 'world.openfoodfacts.org', name: 'Open Food Facts' },
  { host: 'world.openbeautyfacts.org', name: 'Open Beauty Facts' },
  { host: 'world.openproductsfacts.org', name: 'Open Products Facts' },
];

export function productFromResponse(data: unknown, code: string, db: { host: string; name: string }): BarcodeProduct | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as { status?: number; product?: Record<string, unknown> };
  if (d.status !== 1 || !d.product) return null;
  const p = d.product;
  const str = (v: unknown) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '').trim().slice(0, 120) : '');
  const name = str(p.product_name_zh) || str(p.product_name_zh_tw) || str(p.product_name);
  if (!name) return null;
  const brand = str(p.brands).split(',')[0]?.trim() || undefined;
  return { code, name, brand, source: db.name, url: `https://${db.host}/product/${code}` };
}

export async function lookupBarcode(code: string, fetcher: typeof fetch = fetch): Promise<BarcodeProduct | null> {
  if (!isValidGtin(code)) return null;
  for (const db of barcodeDatabases) {
    try {
      const r = await fetcher(`https://${db.host}/api/v2/product/${code}.json?fields=product_name,product_name_zh,product_name_zh_tw,brands`, { signal: AbortSignal.timeout(7000) });
      if (!r.ok) continue;
      const hit = productFromResponse(await r.json(), code, db);
      if (hit) return hit;
    } catch { /* 下一個資料庫 */ }
  }
  return null;
}

/** 從照片解出條碼：優先用瀏覽器內建 BarcodeDetector，否則載入 ZXing（只在需要時下載）。 */
export async function decodeBarcodeImage(file: Blob): Promise<string | null> {
  type Detector = { detect(src: ImageBitmap): Promise<{ rawValue: string }[]> };
  const BD = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (BD) {
    try {
      const hits = await new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] }).detect(await createImageBitmap(file));
      if (hits[0]?.rawValue) return hits[0].rawValue;
    } catch { /* 改用 ZXing */ }
  }
  const { BrowserMultiFormatReader } = await import('@zxing/browser');
  const url = URL.createObjectURL(file);
  try { return (await new BrowserMultiFormatReader().decodeFromImageUrl(url)).getText(); }
  catch { return null; }
  finally { URL.revokeObjectURL(url); }
}
