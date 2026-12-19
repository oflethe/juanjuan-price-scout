'use client';
import { useRef, useState } from 'react';
import { ScanBarcode, ImageIcon, Loader2 } from 'lucide-react';
import { decodeBarcodeImage, isValidGtin, lookupBarcode, type BarcodeProduct } from '@/lib/barcode';

type State = { kind: 'idle' } | { kind: 'busy'; text: string } | { kind: 'found'; p: BarcodeProduct } | { kind: 'miss'; code?: string; text: string };

/** 搜尋框下方：拍條碼、以圖搜圖（交給 Google 智慧鏡頭）。 */
export default function SearchTools({ onSearch }: { onSearch: (q: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [st, setSt] = useState<State>({ kind: 'idle' });
  async function onFile(f?: File) {
    if (!f) return;
    setSt({ kind: 'busy', text: '辨識條碼中…' });
    const code = await decodeBarcodeImage(f).catch(() => null);
    if (!code) { setSt({ kind: 'miss', text: '照片中讀不到條碼。請對準條碼、拍清楚一點再試。' }); return; }
    if (!isValidGtin(code)) { setSt({ kind: 'miss', code, text: `讀到「${code}」，但不是商品條碼（EAN／UPC）。` }); return; }
    setSt({ kind: 'busy', text: `條碼 ${code}：查詢商品名稱…` });
    const p = await lookupBarcode(code);
    if (!p) { setSt({ kind: 'miss', code, text: `條碼 ${code} 在免費條碼資料庫找不到（台灣商品收錄不完整）。` }); return; }
    setSt({ kind: 'found', p });
    onSearch((p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase()) ? p.brand + ' ' + p.name : p.name).slice(0, 120));
  }
  return <div className="search-tools">
    <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
    <button type="button" onClick={() => file.current?.click()}><ScanBarcode size={17} /> 拍條碼找</button>
    <a href="https://lens.google.com/" target="_blank" rel="noopener noreferrer"><ImageIcon size={17} /> 以圖搜圖</a>
    {st.kind === 'busy' && <span className="tool-msg"><Loader2 size={15} className="spin" /> {st.text}</span>}
    {st.kind === 'found' && <span className="tool-msg">條碼 {st.p.code} → {st.p.name}（{st.p.source}）</span>}
    {st.kind === 'miss' && <span className="tool-msg warn">{st.text}{st.code && <> <a href={'https://www.google.com/search?q=' + encodeURIComponent(st.code)} target="_blank" rel="noopener noreferrer">用 Google 查這個條碼</a>，找到品名後再輸入搜尋。</>}</span>}
  </div>;
}
